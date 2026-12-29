import type { Bebe, RegistroSono, EventoTimeline } from '../types'

export interface JanelaVigiliaFaixa {
  min: number
  max: number
  ideal: number
  sonoEstimadoCicloMin: number
}

// Tabela oficial SBP / AAP de Janelas de Vigília por faixa etária
export function obterJanelaVigilia(idadeSemanas: number): JanelaVigiliaFaixa {
  if (idadeSemanas <= 4) {
    // 0 a 4 semanas (Recém-nascido)
    return { min: 40, max: 60, ideal: 50, sonoEstimadoCicloMin: 90 }
  }
  if (idadeSemanas <= 8) {
    // 4 a 8 semanas (1 a 2 meses)
    return { min: 50, max: 75, ideal: 60, sonoEstimadoCicloMin: 85 }
  }
  if (idadeSemanas <= 12) {
    // 8 a 12 semanas (2 a 3 meses)
    return { min: 60, max: 90, ideal: 75, sonoEstimadoCicloMin: 75 }
  }
  if (idadeSemanas <= 16) {
    // 3 a 4 meses
    return { min: 75, max: 105, ideal: 90, sonoEstimadoCicloMin: 75 }
  }
  if (idadeSemanas <= 24) {
    // 4 a 6 meses
    return { min: 90, max: 135, ideal: 110, sonoEstimadoCicloMin: 70 }
  }
  if (idadeSemanas <= 36) {
    // 6 a 9 meses
    return { min: 120, max: 165, ideal: 140, sonoEstimadoCicloMin: 75 }
  }
  if (idadeSemanas <= 52) {
    // 9 a 12 meses
    return { min: 150, max: 210, ideal: 180, sonoEstimadoCicloMin: 80 }
  }
  return { min: 180, max: 270, ideal: 220, sonoEstimadoCicloMin: 90 }
}

export function calcularIdadeSemanas(dataNascIso: string, ref = new Date()): number {
  const dNasc = new Date(dataNascIso).getTime()
  const diffMs = ref.getTime() - dNasc
  return Math.max(0, diffMs / (1000 * 60 * 60 * 24 * 7))
}

export interface CicloProjetado {
  horaInicio: string
  horaFim: string
  duracaoMin: number
  tipo: 'soneca' | 'noite' | 'despertar'
  titulo: string
  subtitulo: string
  icone: string
}

export interface CalibracaoInfo {
  calibradoComHistorico: boolean
  qtdRegistros: number
  motivoAjuste?: string
  diferencaMin?: number
}

export interface PrevisaoSonoDinamica {
  idadeSemanas: number
  ehRecemNascido: boolean // <= 10 semanas
  ehNoite: boolean
  dormindo: boolean
  janela: JanelaVigiliaFaixa
  minutosAcordada: number
  tempoAcordadaFormatado: string
  horaAcordouStr: string
  proximoSonoAlvo: Date
  /** Quando dormindo: hora estimada de acordar; null se acordada */
  horaPrevistaAcordar: Date | null
  proximoSonoHoraStr: string
  minutosAteProximoSono: number
  tempoAteProximoSonoStr: string
  progressoJanelaPct: number
  faseSweetSpot: 'calmo' | 'sweetspot' | 'limite' | 'sobrecansaço'
  faseLabel: string
  faseCor: string
  labelChip: string
  iconeChip: string
  valorChip: string
  mensagemDestaque: string
  dicaAcolhedora: string
  ciclosProjetados: CicloProjetado[]
  timelineAdaptada: EventoTimeline[]
  calibracaoInfo?: CalibracaoInfo
}

function obterNomeCiclo(data: Date, tipo: 'soneca' | 'noite'): string {
  const h = data.getHours()
  if (tipo === 'noite' || h >= 20 || h < 6) {
    if (h >= 0 && h < 6) return 'Madrugada'
    return 'Sono Noturno'
  }
  if (h >= 6 && h < 11) return 'Soneca Manhã'
  if (h >= 11 && h < 15) return 'Soneca Tarde'
  if (h >= 15 && h < 19) return 'Soneca Fim Tarde'
  return 'Sonequinha'
}

export interface PadraoPessoal {
  /** Duração típica de soneca (min) por período do dia: manhã / meio-dia / tarde */
  sonecaPorSlot: Record<'manha' | 'meio' | 'tarde', number | null>
  sonecaGeral: number | null
  /** Duração típica do 1º bloco da noite e dos blocos seguintes (min) */
  noitePrimeiroBloco: number | null
  noiteBlocosSeguintes: number | null
  /** Janela de vigília típica por período em que ela acordou */
  janelaPorSlot: Record<'manha' | 'meio' | 'tarde', number | null>
  qtdSonecas: number
  qtdNoite: number
  /** Janela de vigília típica por posição no dia: [após acordar da noite, após 1ª soneca, 2ª, 3ª, 4ª+] */
  janelaPorIndice: (number | null)[]
  /** Horário típico de dormir à noite (minutos desde 00:00) */
  horaDormirNoiteMin: number | null
  /** Quantidade típica de sonecas por dia */
  sonecasPorDia: number | null
}

export type Slot = 'manha' | 'meio' | 'tarde'

export function slotDoHorario(d: Date): Slot {
  const h = d.getHours() + d.getMinutes() / 60
  if (h < 11) return 'manha'
  if (h < 15) return 'meio'
  return 'tarde'
}

function ehSonoNoturno(s: RegistroSono): boolean {
  const h = new Date(s.inicio).getHours()
  return s.tipo === 'noite' || h >= 19 || h < 5
}

/** Mediana ponderada por recência (mais recente pesa mais). valores[0] = mais antigo. */
function medianaRecente(valores: number[]): number | null {
  if (valores.length === 0) return null
  // Remove outliers (> 1.6x mediana simples) antes de ponderar
  const ord = [...valores].sort((a, b) => a - b)
  const med = ord[Math.floor(ord.length / 2)]
  const filtrados = valores.filter((v) => v <= med * 1.6 && v >= med * 0.4)
  const base = filtrados.length >= 2 ? filtrados : valores
  // Média ponderada com peso crescente (último = maior)
  let soma = 0
  let pesos = 0
  base.forEach((v, i) => {
    const w = 1 + (i / Math.max(1, base.length - 1)) * 1.5
    soma += v * w
    pesos += w
  })
  return Math.round(soma / pesos)
}

export function aprenderPadraoPessoal(historicoSonos?: RegistroSono[]): PadraoPessoal {
  const vazio: PadraoPessoal = {
    sonecaPorSlot: { manha: null, meio: null, tarde: null },
    sonecaGeral: null,
    noitePrimeiroBloco: null,
    noiteBlocosSeguintes: null,
    janelaPorSlot: { manha: null, meio: null, tarde: null },
    qtdSonecas: 0,
    qtdNoite: 0,
    janelaPorIndice: [null, null, null, null, null],
    horaDormirNoiteMin: null,
    sonecasPorDia: null,
  }
  if (!historicoSonos || historicoSonos.length === 0) return vazio

  const sonos = historicoSonos
    .filter((s) => s.inicio && s.fim)
    .sort((a, b) => new Date(a.inicio).getTime() - new Date(b.inicio).getTime())

  const soneca: Record<Slot, number[]> = { manha: [], meio: [], tarde: [] }
  const sonecaTodas: number[] = []
  const noitePrimeiro: number[] = []
  const noiteDemais: number[] = []
  const janela: Record<Slot, number[]> = { manha: [], meio: [], tarde: [] }
  const janelaIdx: number[][] = [[], [], [], [], []]
  const horasDormir: number[] = []
  const sonecasPorDiaMap = new Map<string, number>()

  let ultimaNoiteDia = ''
  let idxNap = 0 // sonecas já feitas desde que acordou da noite
  sonos.forEach((s, i) => {
    const ini = new Date(s.inicio)
    const fim = new Date(s.fim!)
    const dur = Math.round((fim.getTime() - ini.getTime()) / 60_000)
    if (dur < 10) return

    if (ehSonoNoturno(s)) {
      idxNap = 0
      if (dur > 14 * 60) return
      // "Dia da noite": noites que começam depois da meia-noite pertencem ao dia anterior
      const ref = new Date(ini)
      if (ref.getHours() < 12) ref.setDate(ref.getDate() - 1)
      const chave = ref.toDateString()
      if (chave !== ultimaNoiteDia) {
        noitePrimeiro.push(dur)
        ultimaNoiteDia = chave
        const hIni = ini.getHours()
        if (hIni >= 17) horasDormir.push(hIni * 60 + ini.getMinutes())
      } else {
        noiteDemais.push(dur)
      }
    } else if (dur <= 200) {
      soneca[slotDoHorario(ini)].push(dur)
      sonecaTodas.push(dur)
      idxNap++
      const dia = ini.toDateString()
      sonecasPorDiaMap.set(dia, (sonecasPorDiaMap.get(dia) ?? 0) + 1)
    }

    // Janela de vigília: do fim deste sono até o início do próximo (somente diurno)
    const prox = sonos[i + 1]
    if (prox && !ehSonoNoturno(prox) && fim.getHours() >= 5 && fim.getHours() < 19) {
      const j = Math.round((new Date(prox.inicio).getTime() - fim.getTime()) / 60_000)
      if (j >= 25 && j <= 210) {
        janela[slotDoHorario(fim)].push(j)
        janelaIdx[Math.min(4, idxNap)].push(j)
      }
    }
  })

  // Dias completos de sonecas (ignora hoje, que ainda está em andamento)
  const hojeStr = new Date().toDateString()
  const diasCompletos = [...sonecasPorDiaMap.entries()].filter(([d]) => d !== hojeStr).map(([, n]) => n)

  return {
    sonecaPorSlot: {
      manha: soneca.manha.length >= 2 ? medianaRecente(soneca.manha) : null,
      meio: soneca.meio.length >= 2 ? medianaRecente(soneca.meio) : null,
      tarde: soneca.tarde.length >= 2 ? medianaRecente(soneca.tarde) : null,
    },
    sonecaGeral: sonecaTodas.length >= 2 ? medianaRecente(sonecaTodas) : null,
    noitePrimeiroBloco: noitePrimeiro.length >= 2 ? medianaRecente(noitePrimeiro) : null,
    noiteBlocosSeguintes: noiteDemais.length >= 2 ? medianaRecente(noiteDemais) : null,
    janelaPorSlot: {
      manha: janela.manha.length >= 2 ? medianaRecente(janela.manha) : null,
      meio: janela.meio.length >= 2 ? medianaRecente(janela.meio) : null,
      tarde: janela.tarde.length >= 2 ? medianaRecente(janela.tarde) : null,
    },
    qtdSonecas: sonecaTodas.length,
    qtdNoite: noitePrimeiro.length + noiteDemais.length,
    janelaPorIndice: janelaIdx.map((l) => (l.length >= 2 ? medianaRecente(l) : null)),
    horaDormirNoiteMin: horasDormir.length >= 3 ? medianaRecente(horasDormir) : null,
    sonecasPorDia:
      diasCompletos.length >= 3
        ? Math.round(diasCompletos.reduce((a, b) => a + b, 0) / diasCompletos.length)
        : null,
  }
}

/**
 * Posição da janela atual no dia: 0 = acordou da noite, 1 = após a 1ª soneca, etc.
 * Conta as sonecas concluídas depois do último sono noturno.
 */
export function indiceJanelaAtual(historicoSonos: RegistroSono[] | undefined, ultimoSono: RegistroSono | null): number {
  if (ultimoSono && ehSonoNoturno(ultimoSono)) return 0
  const lista = [...(historicoSonos ?? [])]
  if (ultimoSono && !lista.some((s) => s.id === ultimoSono.id)) lista.push(ultimoSono)
  const sonos = lista
    .filter((s) => s.inicio && s.fim)
    .sort((a, b) => new Date(a.inicio).getTime() - new Date(b.inicio).getTime())
  let n = 0
  for (const s of sonos) {
    const dur = Math.round((new Date(s.fim!).getTime() - new Date(s.inicio).getTime()) / 60_000)
    if (ehSonoNoturno(s)) n = 0
    else if (dur >= 10 && dur <= 200) n++
  }
  // Teto 4: sem sono noturno registrado no histórico, a contagem atravessaria
  // dias e o rótulo viraria "41ª janela do dia". A janela pessoal já usa min(4, n).
  return Math.min(4, n)
}

/** Duração esperada do sono em andamento, usando o padrão pessoal. */
export function duracaoEsperadaSono(params: {
  inicio: Date
  padrao: PadraoPessoal
  idadeSemanas: number
  sonoEstimadoBase: number
}): number {
  const { inicio, padrao, idadeSemanas, sonoEstimadoBase } = params
  const h = inicio.getHours()
  const noite = h >= 19 || h < 5
  if (noite) {
    const primeiro = h >= 18 // começa à noite: 1º bloco
    // Padrões de referência por idade quando não há histórico
    const refPrimeiro = idadeSemanas <= 8 ? 180 : idadeSemanas <= 16 ? 270 : 360
    const refDemais = idadeSemanas <= 8 ? 120 : idadeSemanas <= 16 ? 150 : 210
    const pessoal = primeiro ? padrao.noitePrimeiroBloco : padrao.noiteBlocosSeguintes
    return pessoal ?? (primeiro ? refPrimeiro : refDemais)
  }
  return padrao.sonecaPorSlot[slotDoHorario(inicio)] ?? padrao.sonecaGeral ?? sonoEstimadoBase
}

/** Janela de vigília pessoal: média entre o padrão do horário e o da posição no dia (quando existem). */
export function janelaPessoalPara(padrao: PadraoPessoal, acordouEm: Date, indice: number): number | null {
  const porSlot = padrao.janelaPorSlot[slotDoHorario(acordouEm)]
  const porIdx = padrao.janelaPorIndice[Math.min(4, Math.max(0, indice))]
  if (porSlot !== null && porIdx !== null) return Math.round((porSlot + porIdx) / 2)
  return porIdx ?? porSlot
}

/**
 * Calibra a janela ideal adaptativa cruzando:
 * 0. Padrão REAL aprendido (mediana ponderada por recência, por período do dia).
 *    Quando há dados suficientes, ele domina e os multiplicadores genéricos são ignorados.
 * 1. Linha de base médica da idade (SBP / AAP)
 * 2. Média real das janelas de vigília e duração de sonos da Mariana (últimos dias)
 * 3. Duração da soneca anterior (soneca curta acelera cansaço; longa estende)
 * 4. Período do dia (janela matinal mais curta; vespertina com cansaço acumulado)
 */
function calibrarJanelaAdaptativa(params: {
  idadeSemanas: number
  ultimoSono: RegistroSono | null
  historicoSonos?: RegistroSono[]
  padrao: PadraoPessoal
  agora: Date
}): {
  janelaCalibrada: JanelaVigiliaFaixa
  calibracaoInfo: CalibracaoInfo
} {
  const { idadeSemanas, ultimoSono, historicoSonos, padrao, agora } = params
  const baseline = obterJanelaVigilia(idadeSemanas)

  let ideal = baseline.ideal
  let sonoEstimado = baseline.sonoEstimadoCicloMin
  let motivoAjuste = ''
  let calibradoComHistorico = false
  let qtdRegistros = 0

  // 0. Padrão real: cruza o horário em que ela acordou com a posição no dia (1ª, 2ª, 3ª janela)
  const refAcordou = ultimoSono?.fim ? new Date(ultimoSono.fim) : agora
  const indiceAtual = indiceJanelaAtual(historicoSonos, ultimoSono)
  const janelaPessoalSlot = janelaPessoalPara(padrao, refAcordou, indiceAtual)
  let usouPadraoPorSlot = false
  if (janelaPessoalSlot !== null) {
    const blended = Math.round(janelaPessoalSlot * 0.85 + baseline.ideal * 0.15)
    ideal = Math.min(Math.round(baseline.max * 1.4), Math.max(Math.round(baseline.min * 0.7), blended))
    usouPadraoPorSlot = true
    calibradoComHistorico = true
    qtdRegistros = padrao.qtdSonecas
    motivoAjuste = `Padrão real da Mariana (${indiceAtual === 0 ? '1ª janela do dia' : `${indiceAtual + 1}ª janela do dia`}: ~${janelaPessoalSlot} min acordada)`
  }

  // 1. Média Pessoal geral (fallback quando não há padrão por período)
  if (!usouPadraoPorSlot && historicoSonos && historicoSonos.length >= 2) {
    const sonosValidos = [...historicoSonos]
      .filter((s) => s.inicio && s.fim)
      .sort((a, b) => new Date(a.inicio).getTime() - new Date(b.inicio).getTime())

    const janelasReais: number[] = []
    const duracoesSonecas: number[] = []

    for (let i = 0; i < sonosValidos.length - 1; i++) {
      const atual = sonosValidos[i]
      const proximo = sonosValidos[i + 1]
      const durVigiliaMin = Math.round(
        (new Date(proximo.inicio).getTime() - new Date(atual.fim!).getTime()) / 60_000
      )
      if (durVigiliaMin >= 25 && durVigiliaMin <= 190) {
        janelasReais.push(durVigiliaMin)
      }

      const durSonoMin = Math.round(
        (new Date(atual.fim!).getTime() - new Date(atual.inicio).getTime()) / 60_000
      )
      if (durSonoMin >= 20 && durSonoMin <= 180) {
        duracoesSonecas.push(durSonoMin)
      }
    }

    if (janelasReais.length >= 2) {
      qtdRegistros = janelasReais.length
      const mediaJanelas = Math.round(
        janelasReais.reduce((acc, v) => acc + v, 0) / janelasReais.length
      )

      // Peso proporcional aos dados:
      // 2 a 3 registros: 30% Mariana, 70% Tabela médica
      // 4 a 6 registros: 50% Mariana, 50% Tabela médica
      // 7+ registros: 70% Mariana, 30% Tabela médica
      const pesoPessoal = janelasReais.length >= 7 ? 0.7 : janelasReais.length >= 4 ? 0.5 : 0.3
      const blended = Math.round(ideal * (1 - pesoPessoal) + mediaJanelas * pesoPessoal)

      // Limites de segurança pediátrica
      ideal = Math.min(baseline.max, Math.max(baseline.min, blended))
      calibradoComHistorico = true
    }

    if (duracoesSonecas.length >= 2) {
      const mediaDur = Math.round(
        duracoesSonecas.reduce((acc, v) => acc + v, 0) / duracoesSonecas.length
      )
      sonoEstimado = Math.min(120, Math.max(45, mediaDur))
    }
  }

  // 2. Ajuste Pelo Período Circadiano do Dia (somente sem padrão real: o padrão já embute isso)
  const hora = agora.getHours()
  if (usouPadraoPorSlot) {
    // sem multiplicador genérico
  } else if (hora >= 6 && hora < 10) {
    // Primeira janela da manhã: bebês cansam mais rápido após o despertar matinal
    ideal = Math.max(baseline.min, Math.round(ideal * 0.9))
    motivoAjuste = 'Janela matinal (~10% mais curta)'
  } else if (hora >= 16 && hora < 20) {
    // Fim da tarde: cansaço cumulativo diurno
    ideal = Math.max(baseline.min, Math.round(ideal * 0.93))
    motivoAjuste = 'Fim de tarde (preparação preventiva do sono)'
  } else if (hora >= 20 || hora < 6) {
    // Madrugada: rotina rápida
    ideal = Math.min(ideal, Math.max(35, baseline.min))
    motivoAjuste = 'Madrugada (retorno breve ao sono)'
  }

  // 3. Ajuste Pela Duração da Soneca Anterior
  if (ultimoSono && ultimoSono.inicio && ultimoSono.fim) {
    const duracaoUltimoMin = Math.round(
      (new Date(ultimoSono.fim).getTime() - new Date(ultimoSono.inicio).getTime()) / 60_000
    )

    if (duracaoUltimoMin > 0 && duracaoUltimoMin <= 35) {
      // Soneca curta: cansaço residual não aliviado, janela menor
      ideal = Math.max(baseline.min - 5, ideal - (usouPadraoPorSlot ? 5 : 10))
      motivoAjuste = `Soneca anterior foi rápida (${duracaoUltimoMin}m) · Mariana vai cansar mais cedo`
    } else if (duracaoUltimoMin >= 95) {
      // Soneca longa: corpo totalmente restaurado
      ideal = Math.min(Math.round(baseline.max * 1.4), ideal + (usouPadraoPorSlot ? 4 : 8))
      motivoAjuste = `Soneca anterior foi profunda (${Math.round(duracaoUltimoMin / 60)}h) · Bateria cheia`
    }
  }

  const dif = ideal - baseline.ideal

  return {
    janelaCalibrada: {
      min: baseline.min,
      max: baseline.max,
      ideal,
      sonoEstimadoCicloMin: sonoEstimado,
    },
    calibracaoInfo: {
      calibradoComHistorico,
      qtdRegistros,
      motivoAjuste: motivoAjuste || undefined,
      diferencaMin: dif !== 0 ? dif : undefined,
    },
  }
}

export function calcularPrevisaoDinamica(params: {
  bebeAtivo: Bebe | null
  sonoAtual: RegistroSono | null
  ultimoSono: RegistroSono | null
  historicoSonos?: RegistroSono[]
  horaAgora?: Date
}): PrevisaoSonoDinamica {
  const agora = params.horaAgora ?? new Date()
  const horaNum = agora.getHours()
  const ehNoite = horaNum >= 20 || horaNum < 6
  const dormindo = params.sonoAtual !== null

  const idadeSemanas = params.bebeAtivo?.data_nascimento
    ? calcularIdadeSemanas(params.bebeAtivo.data_nascimento, agora)
    : 4.0

  const ehRecemNascido = idadeSemanas <= 10

  // Padrão real aprendido do histórico (sonecas por período, blocos da noite, janelas)
  const padrao = aprenderPadraoPessoal(params.historicoSonos)

  // Calibração adaptativa com histórico real + biologia circadiana + última soneca
  const { janelaCalibrada: janela, calibracaoInfo } = calibrarJanelaAdaptativa({
    idadeSemanas,
    ultimoSono: params.ultimoSono,
    historicoSonos: params.historicoSonos,
    padrao,
    agora,
  })

  // 1. Momento em que acordou (ou começou a dormir)
  const limiteFuturoMs = agora.getTime() + 2 * 60_000
  let horarioAcordou = agora
  if (!dormindo && params.ultimoSono?.fim) {
    const dFim = new Date(params.ultimoSono.fim)
    if (dFim.getTime() <= limiteFuturoMs) {
      horarioAcordou = dFim
    }
  } else if (dormindo && params.sonoAtual?.inicio) {
    const dIni = new Date(params.sonoAtual.inicio)
    if (dIni.getTime() <= limiteFuturoMs) {
      horarioAcordou = dIni
    }
  }

  let minutosAcordadaBrutos = dormindo
    ? 0
    : Math.max(0, Math.round((agora.getTime() - horarioAcordou.getTime()) / 60_000))

  // Proteção: se passou de 2h30 acordada sem registro de sono (para recém-nascido),
  // provavelmente houve uma soneca não lançada no app.
  const provavelSonecaNaoLancada = !dormindo && minutosAcordadaBrutos > (ehRecemNascido ? 150 : 240)
  const minutosAcordada = provavelSonecaNaoLancada ? janela.ideal : minutosAcordadaBrutos

  const formatarTempo = (min: number) => {
    if (min < 1) return '< 1 min'
    if (min < 60) return `${min} min`
    const h = Math.floor(min / 60)
    const m = min % 60
    return m > 0 ? `${h}h ${m}m` : `${h}h`
  }

  const tempoAcordadaFormatado = formatarTempo(minutosAcordada)
  const horaAcordouStr = horarioAcordou.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', hour12: false })

  // 2. Próximo sono alvo baseado na Janela de Vigília.
  // Dormindo: a próxima soneca só existe depois de acordar — alvo =
  // acordar previsto + janela. (Antes era início do sono + janela, que
  // caía no meio do sono em andamento.)
  let horaPrevistaAcordar: Date | null = null
  if (dormindo && params.sonoAtual) {
    const duracaoEsperada = duracaoEsperadaSono({
      inicio: new Date(params.sonoAtual.inicio),
      padrao,
      idadeSemanas,
      sonoEstimadoBase: janela.sonoEstimadoCicloMin,
    })
    horaPrevistaAcordar = new Date(new Date(params.sonoAtual.inicio).getTime() + duracaoEsperada * 60_000)
    if (horaPrevistaAcordar.getTime() < agora.getTime()) {
      horaPrevistaAcordar = new Date(agora.getTime() + 10 * 60_000)
    }
  }
  const proximoSonoAlvo = horaPrevistaAcordar
    ? new Date(horaPrevistaAcordar.getTime() + janela.ideal * 60_000)
    : new Date(horarioAcordou.getTime() + janela.ideal * 60_000)
  const proximoSonoHoraStr = proximoSonoAlvo.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', hour12: false })
  const minutosAteProximoSono = Math.round((proximoSonoAlvo.getTime() - agora.getTime()) / 60_000)

  let tempoAteProximoSonoStr = ''
  if (minutosAteProximoSono > 1) {
    tempoAteProximoSonoStr = `em ${minutosAteProximoSono}m`
  } else if (minutosAteProximoSono >= -10) {
    tempoAteProximoSonoStr = 'Ninar agora'
  } else {
    tempoAteProximoSonoStr = 'Ninar urgente'
  }

  // 3. Fase do SweetSpot
  const progressoJanelaPct = Math.min(100, Math.round((minutosAcordada / janela.ideal) * 100))
  let faseSweetSpot: 'calmo' | 'sweetspot' | 'limite' | 'sobrecansaço' = 'calmo'
  let faseLabel = 'Alerta Calmo'
  let faseCor = '#38bdf8'
  let mensagemDestaque = ''
  let dicaAcolhedora = ''

  if (dormindo) {
    faseLabel = 'Dormindo'
    faseCor = '#a78bfa'
    const duracaoAtualMin = Math.max(0, Math.round((agora.getTime() - new Date(params.sonoAtual!.inicio).getTime()) / 60_000))
    mensagemDestaque = `Mariana está dormindo há ${formatarTempo(duracaoAtualMin)}.`
    dicaAcolhedora = ehNoite
      ? 'Ambiente em penumbra e silencioso para favorecer ciclos profundos de descanso.'
      : 'Soneca do dia em andamento. Aproveite para descansar também!'
  } else if (provavelSonecaNaoLancada) {
    faseSweetSpot = 'sweetspot'
    faseLabel = 'Hora de Ninar'
    faseCor = '#34d399'
    mensagemDestaque = `Faz bastante tempo desde o último registro. Mariana já deve estar no ponto para a próxima soneca.`
    dicaAcolhedora = `Janela média para ${idadeSemanas.toFixed(0)} semanas: ${janela.min} a ${janela.max} min acordada.`
  } else {
    if (minutosAcordada < janela.min * 0.75) {
      faseSweetSpot = 'calmo'
      faseLabel = 'Alerta Calmo'
      faseCor = '#38bdf8'
      mensagemDestaque = ehNoite
        ? `Mariana acordou às ${horaAcordouStr}. Momento ideal para mamada ou troca na penumbra.`
        : `Mariana acordou às ${horaAcordouStr}. Ótimo momento para mamar e interagir na calma.`
      dicaAcolhedora = `Janela recomendada para ${idadeSemanas.toFixed(0)} semanas: ${janela.min} a ${janela.max} min acordada.`
    } else if (minutosAcordada <= janela.max) {
      faseSweetSpot = 'sweetspot'
      faseLabel = 'SweetSpot Ideal'
      faseCor = '#34d399'
      if (agora.getTime() >= proximoSonoAlvo.getTime()) {
        mensagemDestaque = `Hora de Ninar! Mariana completou ${minutosAcordada} min acordada (hora ideal: ~${proximoSonoHoraStr}). Inicie o ritual agora.`
      } else {
        mensagemDestaque = `SweetSpot se aproximando! Janela ideal para Mariana adormecer é por volta das ${proximoSonoHoraStr}.`
      }
      dicaAcolhedora = ehNoite
        ? 'Penumbra, ruído branco suave e colo facilitam o retorno tranquilo ao sono.'
        : 'Sinais de sono: olhar fixo, bocejo ou esfregar o rosto. Prepare o bercinho ou colo.'
    } else if (minutosAcordada <= janela.max + 15) {
      faseSweetSpot = 'limite'
      faseLabel = 'Janela Limite'
      faseCor = '#f59e0b'
      mensagemDestaque = `Mariana está acordada há ${minutosAcordada} min (limite da janela para ${idadeSemanas.toFixed(0)} semanas).`
      dicaAcolhedora = 'Comece a ninar a bebê agora para evitar que ela entre em sobrecansaço e lute contra o sono.'
    } else {
      faseSweetSpot = 'sobrecansaço'
      faseLabel = 'Sobrecansaço'
      faseCor = '#ef4444'
      mensagemDestaque = `Mariana passou de ${janela.max} min acordada. Bebês pequenos cansam rápido e ficam irritados.`
      dicaAcolhedora = 'Sobrecansaço libera cortisol. Reduza estímulos, escureça o quarto e ninhe com paciência.'
    }
  }

  // 4. Labels dos Chips Rápidos da Home
  let labelChip = 'Próx. Soneca'
  let iconeChip = 'moon'
  let valorChip = tempoAteProximoSonoStr

  if (dormindo) {
    labelChip = 'Previsão Acordar'
    iconeChip = ehNoite ? 'moon' : 'sun'
    valorChip = `~${horaPrevistaAcordar!.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', hour12: false })}`
  } else if (minutosAcordada >= janela.ideal) {
    labelChip = 'Hora de Ninar'
    iconeChip = 'moon'
    valorChip = 'Agora'
  } else if (ehNoite) {
    labelChip = 'Voltar a dormir'
    iconeChip = 'moon'
    valorChip = tempoAteProximoSonoStr
  } else {
    labelChip = 'Próx. Soneca'
    iconeChip = 'moon'
    valorChip = tempoAteProximoSonoStr
  }

  // 5. Projeção Realista dos Próximos Ciclos (Nunca no passado!)
  const ciclosProjetados: CicloProjetado[] = []
  
  // Ponto de partida da projeção:
  // Se está dormindo, parte do momento previsto de acordar (no futuro).
  // Se está acordada, NUNCA parte do passado: se a hora ideal já passou,
  // parte de AGORA + 5 minutos (tempo de ninar e adormecer).
  let cursorTempo: Date
  if (dormindo) {
    const duracaoEsperada = duracaoEsperadaSono({
      inicio: new Date(params.sonoAtual!.inicio),
      padrao,
      idadeSemanas,
      sonoEstimadoBase: janela.sonoEstimadoCicloMin,
    })
    const previsaoFim = new Date(new Date(params.sonoAtual!.inicio).getTime() + duracaoEsperada * 60_000)
    cursorTempo = previsaoFim.getTime() > agora.getTime()
      ? previsaoFim
      : new Date(agora.getTime() + 10 * 60_000)
  } else {
    // Se ainda está antes da hora ideal, usa a hora ideal; se já passou, usa agora + 5min
    cursorTempo = proximoSonoAlvo.getTime() > agora.getTime()
      ? proximoSonoAlvo
      : new Date(agora.getTime() + 5 * 60_000)
  }

  for (let i = 1; i <= 3; i++) {
    const horaC = cursorTempo.getHours()
    const ehCicloNoite = horaC >= 19 || horaC < 5
    const duracaoSonoMin = duracaoEsperadaSono({
      inicio: cursorTempo,
      padrao,
      idadeSemanas,
      sonoEstimadoBase: janela.sonoEstimadoCicloMin,
    })

    const fimSono = new Date(cursorTempo.getTime() + duracaoSonoMin * 60_000)

    const strIni = cursorTempo.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', hour12: false })
    const strFim = fimSono.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', hour12: false })

    const tipoCiclo: 'soneca' | 'noite' = ehCicloNoite ? 'noite' : 'soneca'
    const nomeAmigavel = obterNomeCiclo(cursorTempo, tipoCiclo)
    const duracaoHoras = (duracaoSonoMin / 60).toFixed(1).replace('.0', '')

    ciclosProjetados.push({
      horaInicio: strIni,
      horaFim: strFim,
      duracaoMin: duracaoSonoMin,
      tipo: tipoCiclo,
      titulo: nomeAmigavel,
      subtitulo: `~${duracaoHoras}h soninho (acorda ~${strFim})`,
      icone: ehCicloNoite ? 'moon' : 'sun',
    })

    // Próxima vigília após acordar (usa a janela real daquele período do dia, se conhecida)
    const janelaProx = padrao.janelaPorSlot[slotDoHorario(fimSono)] ?? janela.ideal
    cursorTempo = new Date(fimSono.getTime() + janelaProx * 60_000)
  }

  // 6. Timeline compatível para os arcos do CircadianClock
  const timelineAdaptada: EventoTimeline[] = []
  timelineAdaptada.push({ evento: 'acordou', hora: horaAcordouStr })

  // Confiança honesta: cresce com o histórico real, sem número fixo inventado
  const confiancaPercentual =
    padrao.qtdSonecas >= 20 ? 80 : padrao.qtdSonecas >= 8 ? 65 : padrao.qtdSonecas >= 3 ? 50 : 35
  ciclosProjetados.forEach((c) => {
    timelineAdaptada.push({
      evento: 'soneca',
      horaInicioPrevista: c.horaInicio,
      duracaoPrevistaMin: c.duracaoMin,
      confiancaPercentual,
      fonte: padrao.qtdSonecas >= 3 ? 'padrao_pessoal' : 'tabela_padrao',
    })
  })

  // Hora de dormir: a habitual dela quando conhecida; senão a referência da
  // idade (mesma regra do plano do dia). Antes era '20:00' fixo.
  const hDormirMin = padrao.horaDormirNoiteMin ?? (idadeSemanas <= 8 ? 21 * 60 : 20 * 60 + 30)
  timelineAdaptada.push({
    evento: 'hora_de_dormir_prevista',
    hora: `${String(Math.floor(hDormirMin / 60)).padStart(2, '0')}:${String(hDormirMin % 60).padStart(2, '0')}`,
  })

  return {
    idadeSemanas,
    ehRecemNascido,
    ehNoite,
    dormindo,
    janela,
    minutosAcordada,
    tempoAcordadaFormatado,
    horaAcordouStr,
    proximoSonoAlvo,
    horaPrevistaAcordar,
    proximoSonoHoraStr,
    minutosAteProximoSono,
    tempoAteProximoSonoStr,
    progressoJanelaPct,
    faseSweetSpot,
    faseLabel,
    faseCor,
    labelChip,
    iconeChip,
    valorChip,
    mensagemDestaque,
    dicaAcolhedora,
    ciclosProjetados,
    timelineAdaptada,
    calibracaoInfo,
  }
}
