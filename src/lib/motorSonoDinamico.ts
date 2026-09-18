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

export function calcularPrevisaoDinamica(params: {
  bebeAtivo: Bebe | null
  sonoAtual: RegistroSono | null
  ultimoSono: RegistroSono | null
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
  const janela = obterJanelaVigilia(idadeSemanas)

  // 1. Momento em que acordou (ou começou a dormir)
  let horarioAcordou = agora
  if (!dormindo && params.ultimoSono?.fim) {
    horarioAcordou = new Date(params.ultimoSono.fim)
  } else if (dormindo && params.sonoAtual?.inicio) {
    horarioAcordou = new Date(params.sonoAtual.inicio)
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
  const horaAcordouStr = horarioAcordou.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })

  // 2. Próximo sono alvo baseado na Janela de Vigília
  const proximoSonoAlvo = new Date(horarioAcordou.getTime() + janela.ideal * 60_000)
  const proximoSonoHoraStr = proximoSonoAlvo.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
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
  let iconeChip = '⛅'
  let valorChip = tempoAteProximoSonoStr

  if (dormindo) {
    labelChip = 'Previsão Acordar'
    iconeChip = ehNoite ? '🌙' : '☀️'
    const duracaoEsperada = ehNoite ? 120 : janela.sonoEstimadoCicloMin
    const horaPrevistaAcordar = new Date(new Date(params.sonoAtual!.inicio).getTime() + duracaoEsperada * 60_000)
    valorChip = `~${horaPrevistaAcordar.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
  } else if (minutosAcordada >= janela.ideal) {
    labelChip = 'Hora de Ninar'
    iconeChip = '✨'
    valorChip = 'Agora'
  } else if (ehNoite) {
    labelChip = 'Voltar a dormir'
    iconeChip = '🌙'
    valorChip = tempoAteProximoSonoStr
  } else {
    labelChip = 'Próx. Soneca'
    iconeChip = '⛅'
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
    const duracaoEsperada = ehNoite ? 120 : janela.sonoEstimadoCicloMin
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
    const ehCicloNoite = horaC >= 20 || horaC < 6
    const duracaoSonoMin = ehCicloNoite
      ? (ehRecemNascido ? 120 : 180)
      : janela.sonoEstimadoCicloMin

    const fimSono = new Date(cursorTempo.getTime() + duracaoSonoMin * 60_000)

    const strIni = cursorTempo.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    const strFim = fimSono.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })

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
      icone: ehCicloNoite ? '🌙' : '⛅',
    })

    // Próxima vigília após acordar
    cursorTempo = new Date(fimSono.getTime() + janela.ideal * 60_000)
  }

  // 6. Timeline compatível para os arcos do CircadianClock
  const timelineAdaptada: EventoTimeline[] = []
  timelineAdaptada.push({ evento: 'acordou', hora: horaAcordouStr })

  ciclosProjetados.forEach((c) => {
    timelineAdaptada.push({
      evento: 'soneca',
      horaInicioPrevista: c.horaInicio,
      duracaoPrevistaMin: c.duracaoMin,
      confiancaPercentual: 85,
      fonte: 'padrao_pessoal',
    })
  })

  timelineAdaptada.push({
    evento: 'hora_de_dormir_prevista',
    hora: '20:00',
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
  }
}
