import type { RegistroAmamentacao } from '../types'

export type ConfiancaFome = 'alta' | 'media' | 'baixa'

export interface PrevisaoFome {
  /** Próxima mamada estimada */
  proximaHora: Date
  proximaHoraStr: string
  /** Faixa provável (± minutos) */
  margemMin: number
  /** Minutos até a próxima mamada (negativo = já passou do esperado) */
  minutosAte: number
  /** Intervalo típico usado (min) */
  intervaloMin: number
  /** Minutos desde a última mamada */
  minutosDesdeUltima: number
  ultimaHoraStr: string
  status: 'tranquilo' | 'chegando' | 'agora' | 'atrasada'
  statusLabel: string
  cor: string
  confianca: ConfiancaFome
  amostras: number
  dica: string
  /** Próximas mamadas projetadas (inclui a primeira) */
  projecao: Date[]
}

function hhmm(d: Date): string {
  return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', hour12: false })
}

type SlotFome = 'manha' | 'tarde' | 'noite' | 'madrugada'

function slotFome(d: Date): SlotFome {
  const h = d.getHours()
  if (h >= 6 && h < 11) return 'manha'
  if (h >= 11 && h < 17) return 'tarde'
  if (h >= 17 && h < 21) return 'noite'
  return 'madrugada'
}

/** Intervalo de referência por idade quando ainda não há histórico suficiente */
function intervaloReferencia(idadeSemanas: number, slot: SlotFome): number {
  const base = idadeSemanas <= 8 ? 150 : idadeSemanas <= 16 ? 180 : idadeSemanas <= 26 ? 210 : 240
  // De noite/madrugada os intervalos costumam ser maiores
  return slot === 'madrugada' ? Math.round(base * 1.3) : base
}

function mediaRecente(valores: number[]): number {
  // valores em ordem cronológica (último = mais recente); remove outliers e pondera
  const ord = [...valores].sort((a, b) => a - b)
  const med = ord[Math.floor(ord.length / 2)]
  const ok = valores.filter((v) => v >= med * 0.5 && v <= med * 1.6)
  const base = ok.length >= 2 ? ok : valores
  let soma = 0
  let pesos = 0
  base.forEach((v, i) => {
    const w = 1 + (i / Math.max(1, base.length - 1)) * 1.5
    soma += v * w
    pesos += w
  })
  return Math.round(soma / pesos)
}

function desvio(valores: number[]): number {
  if (valores.length < 2) return 40
  // Mesmo filtro de outliers da média: um intervalo fora da curva (ex.: noite
  // longa sem registro) não pode inflar a margem de todas as previsões.
  const ord = [...valores].sort((a, b) => a - b)
  const med = ord[Math.floor(ord.length / 2)]
  const ok = valores.filter((v) => v >= med * 0.5 && v <= med * 1.6)
  const base = ok.length >= 2 ? ok : valores
  const m = base.reduce((a, b) => a + b, 0) / base.length
  return Math.sqrt(base.reduce((a, v) => a + (v - m) ** 2, 0) / base.length)
}

/**
 * Prevê a próxima mamada aprendendo o intervalo REAL entre mamadas
 * (agrupando mamadas coladas, separando por período do dia).
 */
export function preverProximaMamada(params: {
  mamadas: RegistroAmamentacao[]
  idadeSemanas: number
  agora?: Date
}): PrevisaoFome | null {
  const agora = params.agora ?? new Date()

  // Só leite (peito/mamadeira). Papinha não entra no intervalo de fome de leite.
  const leite = params.mamadas
    .filter((m) => m.tipo !== 'solidos')
    .map((m) => new Date(m.horario))
    .filter((d) => d.getTime() <= agora.getTime() + 60_000)
    .sort((a, b) => a.getTime() - b.getTime())

  if (leite.length === 0) return null

  // Agrupa mamadas com menos de 25 min entre si (ex.: peito esquerdo + direito, complemento)
  const inicios: Date[] = []
  for (const d of leite) {
    const ult = inicios[inicios.length - 1]
    if (!ult || d.getTime() - ult.getTime() > 25 * 60_000) inicios.push(d)
  }

  const ultima = inicios[inicios.length - 1]
  const slotUltima = slotFome(ultima)

  // Intervalos entre mamadas (min), guardando o período da mamada anterior
  const porSlot: Record<SlotFome, number[]> = { manha: [], tarde: [], noite: [], madrugada: [] }
  const todos: number[] = []
  for (let i = 0; i < inicios.length - 1; i++) {
    const gap = Math.round((inicios[i + 1].getTime() - inicios[i].getTime()) / 60_000)
    if (gap < 40 || gap > 420) continue
    porSlot[slotFome(inicios[i])].push(gap)
    todos.push(gap)
  }

  const usarSlot = porSlot[slotUltima].length >= 3
  const amostrasBase = usarSlot ? porSlot[slotUltima] : todos
  const temHistorico = amostrasBase.length >= 3
  const intervaloPessoal = temHistorico ? mediaRecente(amostrasBase) : null
  const intervaloMin = intervaloPessoal ?? intervaloReferencia(params.idadeSemanas, slotUltima)

  const dp = desvio(amostrasBase)
  const margemMin = Math.round(Math.min(45, Math.max(15, dp * 0.8)))
  const confianca: ConfiancaFome =
    amostrasBase.length >= 10 && dp < 35 ? 'alta' : amostrasBase.length >= 5 ? 'media' : 'baixa'

  const proximaHora = new Date(ultima.getTime() + intervaloMin * 60_000)
  const minutosAte = Math.round((proximaHora.getTime() - agora.getTime()) / 60_000)
  const minutosDesdeUltima = Math.round((agora.getTime() - ultima.getTime()) / 60_000)

  let status: PrevisaoFome['status'] = 'tranquilo'
  let statusLabel = 'Barriguinha cheia'
  let cor = '#38bdf8'
  let dica = `Costuma mamar a cada ~${Math.floor(intervaloMin / 60)}h${intervaloMin % 60 ? String(intervaloMin % 60).padStart(2, '0') : ''}.`

  if (minutosAte <= -margemMin) {
    status = 'atrasada'
    statusLabel = 'Já passou da hora'
    cor = '#f59e0b'
    dica = 'Passou do intervalo habitual: ofereça a mamada ou veja se ela está dando sinais de fome.'
  } else if (minutosAte <= 5) {
    status = 'agora'
    statusLabel = 'Hora de mamar'
    cor = '#34d399'
    dica = 'Sinais de fome: levar a mão à boca, procurar o peito, chupar a língua. Ofereça antes do choro.'
  } else if (minutosAte <= 30) {
    status = 'chegando'
    statusLabel = 'Fome chegando'
    cor = '#a78bfa'
    dica = 'Fique de olho nos sinais de fome nos próximos minutos.'
  }

  // Projeção das próximas mamadas (cada uma usa o intervalo do período da anterior)
  const projecao: Date[] = []
  let cursor = proximaHora
  if (cursor.getTime() < agora.getTime()) cursor = new Date(agora.getTime() + 5 * 60_000)
  for (let i = 0; i < 6; i++) {
    projecao.push(cursor)
    const s = slotFome(cursor)
    const lista = porSlot[s].length >= 3 ? porSlot[s] : todos
    const iv = lista.length >= 3 ? mediaRecente(lista) : intervaloReferencia(params.idadeSemanas, s)
    cursor = new Date(cursor.getTime() + iv * 60_000)
  }

  return {
    proximaHora,
    proximaHoraStr: hhmm(proximaHora),
    margemMin,
    minutosAte,
    intervaloMin,
    minutosDesdeUltima,
    ultimaHoraStr: hhmm(ultima),
    status,
    statusLabel,
    cor,
    confianca,
    amostras: amostrasBase.length,
    dica,
    projecao,
  }
}
