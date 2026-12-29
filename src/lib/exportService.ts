import { supabase } from './supabase'
import type { Bebe, RegistroSono, RegistroAmamentacao, RegistroFralda, RegistroOrdenha, DocumentoBebe, RegistroConsulta } from '../types'
import type { RegistroMedida } from './medidasService'
import { buscarMedidas } from './medidasService'
import { buscarConsultas } from './consultasService'

export interface EventoAgendaExport {
  id: string
  tipo: string
  titulo: string
  data_hora: string
  local: string | null
  observacao: string | null
  concluido: boolean
}

export interface VacinaRefExport {
  id: number
  nome: string
  sigla: string | null
  semanas_ideal: number
  descricao: string | null
  dose: number
}

export interface VacinaRegExport {
  id: string
  vacina_ref_id: number
  tomada_em: string
}

export interface DadosCompletosBebe {
  bebe: Bebe
  sono: RegistroSono[]
  amamentacao: RegistroAmamentacao[]
  fraldas: RegistroFralda[]
  ordenha: RegistroOrdenha[]
  medidas: RegistroMedida[]
  vacinasRef: VacinaRefExport[]
  vacinasReg: VacinaRegExport[]
  agenda: EventoAgendaExport[]
  documentos: DocumentoBebe[]
  consultas?: RegistroConsulta[]
  periodoDias?: number // se undefined, todo o histórico
}

export interface MedidaEvolucao {
  id: string
  data: string
  idadeDias: number
  idadeFormatada: string
  pesoKg: number | null
  ganhoTotalG: number | null
  ganhoDiaG: number | null
  alturaCm: number | null
  perimetroCefalicoCm: number | null
  observacao?: string | null
}

export interface RelatorioPediatrico {
  bebeNome: string
  dataNascimento: string
  idadeFormatada: string
  idadeSemanas: number
  genero: string
  aleitamento: string
  periodoTexto: string
  diasConsiderados: number

  // Métricas de Sono
  sono: {
    totalHorasDiaMedio: number
    horasNoturnasDiaMedio: number
    horasSonecaDiaMedio: number
    sonecasPorDiaMedio: number
    duracaoMediaSonecaMin: number
    despertaresNoturnosMedio: number
    totalRegistros: number
  }

  // Métricas de Alimentação
  alimentacao: {
    mamadasPorDiaMedio: number
    duracaoMediaPeitoMin: number
    volumeMedioMamadeiraMl: number
    totalMamadas: number
    predominancia: string
  }

  // Métricas de Eliminação
  eliminacoes: {
    xixisPorDiaMedio: number
    cocosPorDiaMedio: number
    totalFraldas: number
  }

  // Crescimento e Ganho Ponderal
  crescimento: {
    pesoAtualKg: number | null
    alturaAtualCm: number | null
    perimetroAtualCm: number | null
    ganhoPonderalRecenteGdia: number | null
    historicoMedidas: MedidaEvolucao[]
  }

  // Vacinas
  vacinas: {
    tomadas: { nome: string; tomadaEm: string; dose: number }[]
    pendentesIdade: { nome: string; semanasIdeal: number; dose: number }[]
  }

  // Exames & Documentos
  documentos: {
    titulo: string
    categoria: string
    data: string
    medico?: string | null
    observacoes?: string | null
  }[]

  // Consultas da Agenda
  consultas: {
    titulo: string
    dataHora: string
    local?: string | null
    concluido: boolean
  }[]
}

/**
 * Calcula a idade de forma descritiva e precisa:
 * Ex: "4 meses e 12 dias (19 semanas)"
 */
export function calcularIdadeDetalhada(dataNascIso: string, dataReferencia = new Date()): {
  anos: number
  meses: number
  dias: number
  semanas: number
  textoCurto: string
  textoCompleto: string
} {
  const nasc = new Date(dataNascIso)
  const ref = new Date(dataReferencia)

  const diffMs = Math.max(0, ref.getTime() - nasc.getTime())
  const totalDias = Math.floor(diffMs / (24 * 3600 * 1000))
  const semanas = Math.floor(totalDias / 7)

  let anos = ref.getFullYear() - nasc.getFullYear()
  let meses = ref.getMonth() - nasc.getMonth()
  let dias = ref.getDate() - nasc.getDate()

  if (dias < 0) {
    const ultimoDiaMesAnterior = new Date(ref.getFullYear(), ref.getMonth(), 0).getDate()
    dias += ultimoDiaMesAnterior
    meses -= 1
  }

  if (meses < 0) {
    anos -= 1
    meses += 12
  }

  let textoCurto = ''
  if (anos > 0) {
    textoCurto = `${anos} ano${anos > 1 ? 's' : ''}${meses > 0 ? ` e ${meses} m` : ''}`
  } else if (meses > 0) {
    textoCurto = `${meses} ${meses === 1 ? 'mês' : 'meses'}${dias > 0 ? ` e ${dias} d` : ''}`
  } else if (semanas > 0) {
    textoCurto = `${semanas} semana${semanas > 1 ? 's' : ''}`
  } else {
    textoCurto = `${totalDias} dia${totalDias !== 1 ? 's' : ''}`
  }

  let textoCompleto = ''
  if (anos > 0) {
    textoCompleto = `${anos} ano${anos > 1 ? 's' : ''}, ${meses} ${meses === 1 ? 'mês' : 'meses'} e ${dias} dias`
  } else if (meses > 0) {
    textoCompleto = `${meses} ${meses === 1 ? 'mês' : 'meses'} e ${dias} dias (${semanas} semanas)`
  } else {
    textoCompleto = `${totalDias} dias (${semanas} semanas)`
  }

  return { anos, meses, dias, semanas, textoCurto, textoCompleto }
}

/**
 * Busca todos os registros do bebê no Supabase de forma paralela e resiliente
 */
export async function buscarTodosDadosBebe(
  bebeId: string,
  diasLimite?: number,
  bebeAtivoParam?: Bebe | null
): Promise<DadosCompletosBebe | null> {
  try {
    let bebe: Bebe | null = bebeAtivoParam ?? null
    if (!bebe) {
      const { data: bData } = await supabase.from('bebes').select('*').eq('id', bebeId).single()
      bebe = bData
    }
    if (!bebe) return null

    let filtroDataMinimaIso: string | null = null
    if (diasLimite && diasLimite > 0) {
      const limite = new Date()
      limite.setDate(limite.getDate() - diasLimite)
      limite.setHours(0, 0, 0, 0)
      filtroDataMinimaIso = limite.toISOString()
    }

    // Queries paralelas
    const qSono = supabase.from('sono').select('*').eq('bebe_id', bebeId).order('inicio', { ascending: false })
    const qAlim = supabase.from('amamentacao').select('*').eq('bebe_id', bebeId).order('horario', { ascending: false })
    const qFraldas = supabase.from('fraldas').select('*').eq('bebe_id', bebeId).order('horario', { ascending: false })
    const qOrdenha = supabase.from('ordenha').select('*').eq('bebe_id', bebeId).order('horario', { ascending: false })
    const qAgenda = supabase.from('agenda').select('*').eq('bebe_id', bebeId).order('data_hora', { ascending: false })
    const qDocs = supabase.from('documentos').select('*').eq('bebe_id', bebeId).order('data_documento', { ascending: false })
    const qVacRef = supabase.from('vacinas_referencia').select('*').order('semanas_ideal', { ascending: true })
    const qVacReg = supabase.from('vacinas_registradas').select('*').eq('bebe_id', bebeId)

    if (filtroDataMinimaIso) {
      qSono.gte('inicio', filtroDataMinimaIso)
      qAlim.gte('horario', filtroDataMinimaIso)
      qFraldas.gte('horario', filtroDataMinimaIso)
      qOrdenha.gte('horario', filtroDataMinimaIso)
    }

    const [
      { data: dSono },
      { data: dAlim },
      { data: dFraldas },
      { data: dOrdenha },
      { data: dAgenda },
      { data: dDocs },
      { data: dVacRef },
      { data: dVacReg },
      medidas,
      consultas,
    ] = await Promise.all([
      qSono,
      qAlim,
      qFraldas,
      qOrdenha,
      qAgenda,
      qDocs,
      qVacRef,
      qVacReg,
      buscarMedidas(bebeId, bebe),
      buscarConsultas(bebeId),
    ])

    return {
      bebe,
      sono: (dSono ?? []) as RegistroSono[],
      amamentacao: (dAlim ?? []) as RegistroAmamentacao[],
      fraldas: (dFraldas ?? []) as RegistroFralda[],
      ordenha: (dOrdenha ?? []) as RegistroOrdenha[],
      medidas: medidas ?? [],
      vacinasRef: (dVacRef ?? []) as VacinaRefExport[],
      vacinasReg: (dVacReg ?? []) as VacinaRegExport[],
      agenda: (dAgenda ?? []) as EventoAgendaExport[],
      documentos: (dDocs ?? []) as DocumentoBebe[],
      consultas: consultas ?? [],
      periodoDias: diasLimite,
    }
  } catch (err) {
    console.error('Erro ao buscar dados completos do bebê para exportação:', err)
    return null
  }
}

/**
 * Calcula o relatório pediátrico com métricas consolidadas
 */
export function calcularRelatorioPediatrico(dados: DadosCompletosBebe): RelatorioPediatrico {
  const { bebe, sono, amamentacao, fraldas, medidas, vacinasRef, vacinasReg, agenda, documentos, periodoDias } = dados

  const idadeObj = calcularIdadeDetalhada(bebe.data_nascimento)

  // Determina quantidade de dias analisados
  let diasConsiderados = periodoDias ?? 30
  if (!periodoDias) {
    // Se todo o histórico, calcula desde o primeiro registro ou nascimento
    const datas = [
      new Date(bebe.data_nascimento).getTime(),
      ...sono.map((s) => new Date(s.inicio).getTime()),
      ...amamentacao.map((a) => new Date(a.horario).getTime()),
    ]
    const minTimestamp = Math.min(...datas)
    const diffDias = Math.ceil((Date.now() - minTimestamp) / (24 * 3600 * 1000))
    diasConsiderados = Math.max(diffDias, 1)
  }
  const divisorDias = Math.max(diasConsiderados, 1)

  // 1. SONO
  let totalMinutosSono = 0
  let minutosNoturnos = 0
  let minutosSonecas = 0
  let totalSonecas = 0
  let despertaresNoturnosCount = 0

  sono.forEach((s) => {
    if (!s.fim) return
    const ini = new Date(s.inicio).getTime()
    const fim = new Date(s.fim).getTime()
    const durMin = Math.max(0, Math.round((fim - ini) / 60000))

    totalMinutosSono += durMin
    if (s.tipo === 'noite') {
      minutosNoturnos += durMin
      if (s.como_acordou || durMin < 90) {
        despertaresNoturnosCount++
      }
    } else {
      minutosSonecas += durMin
      totalSonecas++
    }
  })

  const totalHorasDiaMedio = Number((totalMinutosSono / 60 / divisorDias).toFixed(1))
  const horasNoturnasDiaMedio = Number((minutosNoturnos / 60 / divisorDias).toFixed(1))
  const horasSonecaDiaMedio = Number((minutosSonecas / 60 / divisorDias).toFixed(1))
  const sonecasPorDiaMedio = Number((totalSonecas / divisorDias).toFixed(1))
  const duracaoMediaSonecaMin = totalSonecas > 0 ? Math.round(minutosSonecas / totalSonecas) : 0
  const despertaresNoturnosMedio = Number((despertaresNoturnosCount / divisorDias).toFixed(1))

  // 2. ALIMENTAÇÃO
  const totalMamadas = amamentacao.length
  let totalDuracaoPeito = 0
  let countPeito = 0
  let totalVolumeMamadeira = 0
  let countMamadeira = 0

  amamentacao.forEach((a) => {
    if (a.tipo === 'peito') {
      countPeito++
      if (a.duracao_min) totalDuracaoPeito += a.duracao_min
    } else if (a.tipo === 'mamadeira') {
      countMamadeira++
      if (a.volume_ml) totalVolumeMamadeira += a.volume_ml
    }
  })

  const mamadasPorDiaMedio = Number((totalMamadas / divisorDias).toFixed(1))
  const duracaoMediaPeitoMin = countPeito > 0 ? Math.round(totalDuracaoPeito / countPeito) : 0
  const volumeMedioMamadeiraMl = countMamadeira > 0 ? Math.round(totalVolumeMamadeira / countMamadeira) : 0

  let predominanciaAlim = bebe.aleitamento ?? 'Misto'
  if (countPeito > 0 && countMamadeira === 0) predominanciaAlim = 'Peito exclusivo'
  else if (countMamadeira > 0 && countPeito === 0) predominanciaAlim = 'Fórmula/Mamadeira'
  else if (countPeito > 0 && countMamadeira > 0) predominanciaAlim = 'Aleitamento misto'

  // 3. ELIMINAÇÕES
  let countXixi = 0
  let countCoco = 0

  fraldas.forEach((f) => {
    if (f.tipo === 'xixi' || f.tipo === 'ambos') countXixi++
    if (f.tipo === 'coco' || f.tipo === 'ambos') countCoco++
  })

  const xixisPorDiaMedio = Number((countXixi / divisorDias).toFixed(1))
  const cocosPorDiaMedio = Number((countCoco / divisorDias).toFixed(1))

  // 4. MEDIDAS & GANHO PONDERAL
  const medidasOrdenadas = [...medidas].sort((a, b) => new Date(a.data).getTime() - new Date(b.data).getTime())

  const historicoMedidas: MedidaEvolucao[] = []
  let ganhoPonderalRecenteGdia: number | null = null

  const nascimentoMs = new Date(bebe.data_nascimento).getTime()

  for (let i = 0; i < medidasOrdenadas.length; i++) {
    const med = medidasOrdenadas[i]
    const dataMs = new Date(med.data).getTime()
    const idadeDias = Math.max(0, Math.floor((dataMs - nascimentoMs) / (24 * 3600 * 1000)))
    const idadeDesc = calcularIdadeDetalhada(bebe.data_nascimento, new Date(med.data)).textoCurto

    let ganhoTotalG: number | null = null
    let ganhoDiaG: number | null = null

    if (i > 0) {
      const medAnterior = medidasOrdenadas[i - 1]
      const anteriorMs = new Date(medAnterior.data).getTime()
      const diffDias = Math.max(1, Math.round((dataMs - anteriorMs) / (24 * 3600 * 1000)))

      if (med.peso_kg && medAnterior.peso_kg) {
        ganhoTotalG = Math.round((med.peso_kg - medAnterior.peso_kg) * 1000)
        ganhoDiaG = Number((ganhoTotalG / diffDias).toFixed(1))
      }
    }

    historicoMedidas.push({
      id: med.id,
      data: med.data,
      idadeDias,
      idadeFormatada: idadeDesc,
      pesoKg: med.peso_kg ?? null,
      ganhoTotalG,
      ganhoDiaG,
      alturaCm: med.altura_cm ?? null,
      perimetroCefalicoCm: med.perimetro_cefalico_cm ?? null,
      observacao: med.observacao,
    })
  }

  // Último ganho ponderal registrado
  const ultimasComGanho = historicoMedidas.filter((m) => m.ganhoDiaG !== null)
  if (ultimasComGanho.length > 0) {
    ganhoPonderalRecenteGdia = ultimasComGanho[ultimasComGanho.length - 1].ganhoDiaG
  }

  const ultimaMedida = historicoMedidas[historicoMedidas.length - 1]
  const pesoAtualKg = ultimaMedida?.pesoKg ?? bebe.peso_kg ?? null
  const alturaAtualCm = ultimaMedida?.alturaCm ?? bebe.altura_cm ?? null
  const perimetroAtualCm = ultimaMedida?.perimetroCefalicoCm ?? null

  // 5. VACINAS
  const tomadas: { nome: string; tomadaEm: string; dose: number }[] = []
  const pendentesIdade: { nome: string; semanasIdeal: number; dose: number }[] = []

  const semanaBebe = idadeObj.semanas

  vacinasRef.forEach((ref) => {
    const reg = vacinasReg.find((r) => r.vacina_ref_id === ref.id)
    if (reg) {
      tomadas.push({
        nome: ref.nome,
        tomadaEm: reg.tomada_em,
        dose: ref.dose,
      })
    } else if (ref.semanas_ideal <= semanaBebe) {
      pendentesIdade.push({
        nome: ref.nome,
        semanasIdeal: ref.semanas_ideal,
        dose: ref.dose,
      })
    }
  })

  // 6. DOCUMENTOS / EXAMES RECENTES
  const docsResumo = documentos.map((d) => ({
    titulo: d.titulo,
    categoria: d.categoria,
    data: d.data_documento,
    medico: d.medico_clinica,
    observacoes: d.observacoes,
  }))

  // 7. CONSULTAS RECENTES
  const consultasResumo = agenda.map((a) => ({
    titulo: a.titulo,
    dataHora: a.data_hora,
    local: a.local,
    concluido: a.concluido,
  }))

  const periodoTexto = periodoDias ? `Últimos ${periodoDias} dias` : 'Todo o histórico de registros'

  return {
    bebeNome: bebe.nome,
    dataNascimento: bebe.data_nascimento,
    idadeFormatada: idadeObj.textoCompleto,
    idadeSemanas: idadeObj.semanas,
    genero: bebe.genero ? (bebe.genero === 'menina' ? 'Menina' : 'Menino') : 'Não informado',
    aleitamento: predominanciaAlim,
    periodoTexto,
    diasConsiderados,
    sono: {
      totalHorasDiaMedio,
      horasNoturnasDiaMedio,
      horasSonecaDiaMedio,
      sonecasPorDiaMedio,
      duracaoMediaSonecaMin,
      despertaresNoturnosMedio,
      totalRegistros: sono.length,
    },
    alimentacao: {
      mamadasPorDiaMedio,
      duracaoMediaPeitoMin,
      volumeMedioMamadeiraMl,
      totalMamadas,
      predominancia: predominanciaAlim,
    },
    eliminacoes: {
      xixisPorDiaMedio,
      cocosPorDiaMedio,
      totalFraldas: fraldas.length,
    },
    crescimento: {
      pesoAtualKg,
      alturaAtualCm,
      perimetroAtualCm,
      ganhoPonderalRecenteGdia,
      historicoMedidas,
    },
    vacinas: {
      tomadas,
      pendentesIdade,
    },
    documentos: docsResumo,
    consultas: consultasResumo,
  }
}

/**
 * Formata um resumo conciso e completo em texto para envio rápido no WhatsApp do pediatra
 */
export function gerarTextoWhatsApp(relatorio: RelatorioPediatrico): string {
  const { bebeNome, dataNascimento, idadeFormatada, periodoTexto, sono, alimentacao, eliminacoes, crescimento, vacinas, documentos } = relatorio

  const dataNascFormatada = new Date(dataNascimento).toLocaleDateString('pt-BR')

  let txt = `📋 *RELATÓRIO PEDIÁTRICO — ${bebeNome.toUpperCase()}*\n`
  txt += `🗓️ Idade: ${idadeFormatada} (Nascimento: ${dataNascFormatada})\n`
  txt += `📊 Período analisado: ${periodoTexto}\n\n`

  txt += `🌙 *SONO & ROTINA:*\n`
  txt += `• Sono total: ~${sono.totalHorasDiaMedio}h por dia\n`
  txt += `• Noturno: ~${sono.horasNoturnasDiaMedio}h | Sonecas: ~${sono.horasSonecaDiaMedio}h (${sono.sonecasPorDiaMedio} sonecas/dia)\n`
  txt += `• Duração média da soneca: ${sono.duracaoMediaSonecaMin} min\n`
  if (sono.despertaresNoturnosMedio > 0) {
    txt += `• Despertares noturnos médios: ~${sono.despertaresNoturnosMedio} por noite\n`
  }
  txt += `\n`

  txt += `🤱 *ALIMENTAÇÃO:*\n`
  txt += `• Rotina: ${alimentacao.predominancia}\n`
  txt += `• Frequência: ~${alimentacao.mamadasPorDiaMedio} mamadas/dia\n`
  if (alimentacao.duracaoMediaPeitoMin > 0) {
    txt += `• Tempo médio no peito: ~${alimentacao.duracaoMediaPeitoMin} min\n`
  }
  if (alimentacao.volumeMedioMamadeiraMl > 0) {
    txt += `• Volume médio mamadeira: ~${alimentacao.volumeMedioMamadeiraMl} ml\n`
  }
  txt += `\n`

  txt += `🧷 *FRALDAS & ELIMINAÇÕES:*\n`
  txt += `• Xixi: ~${eliminacoes.xixisPorDiaMedio} trocas/dia\n`
  txt += `• Cocô: ~${eliminacoes.cocosPorDiaMedio} trocas/dia\n\n`

  txt += `⚖️ *EVOLUÇÃO DO CRESCIMENTO:*\n`
  if (crescimento.pesoAtualKg) txt += `• Peso atual: ${crescimento.pesoAtualKg} kg\n`
  if (crescimento.alturaAtualCm) txt += `• Altura atual: ${crescimento.alturaAtualCm} cm\n`
  if (crescimento.perimetroAtualCm) txt += `• Perímetro cefálico: ${crescimento.perimetroAtualCm} cm\n`
  if (crescimento.ganhoPonderalRecenteGdia !== null) {
    const sinal = crescimento.ganhoPonderalRecenteGdia >= 0 ? '+' : ''
    txt += `• Ganho ponderal recente: ${sinal}${crescimento.ganhoPonderalRecenteGdia} g/dia\n`
  }
  txt += `\n`

  if (vacinas.pendentesIdade.length > 0) {
    txt += `💉 *VACINAS PREVISTAS PARA A IDADE:*\n`
    vacinas.pendentesIdade.slice(0, 3).forEach((v) => {
      txt += `• ${v.nome} (dose ${v.dose})\n`
    })
    txt += `\n`
  }

  if (documentos.length > 0) {
    txt += `📑 *ÚLTIMOS EXAMES & LAUDOS ANEXADOS:*\n`
    documentos.slice(0, 3).forEach((d) => {
      const dt = new Date(d.data).toLocaleDateString('pt-BR')
      txt += `• ${d.titulo} (${dt}) ${d.medico ? `- ${d.medico}` : ''}\n`
    })
    txt += `\n`
  }

  txt += `_Gerado pelo App Mariana Sono_ ✨`
  return txt
}

/**
 * Exporta todos os dados em uma planilha CSV com UTF-8 BOM compatível com Microsoft Excel
 */
export function exportarCSV(dados: DadosCompletosBebe, nomeBebe: string): void {
  const { sono, amamentacao, fraldas, medidas, vacinasReg, vacinasRef, agenda, documentos, consultas = [] } = dados

  const vacMap = new Map<number, VacinaRefExport>()
  vacinasRef.forEach((v) => vacMap.set(v.id, v))

  interface LinhaCSV {
    dataHora: string
    categoria: string
    tipo: string
    duracaoQtd: string
    detalhes: string
    observacao: string
  }

  const linhas: LinhaCSV[] = []

  // Sono
  sono.forEach((s) => {
    const ini = new Date(s.inicio)
    let durStr = ''
    if (s.fim) {
      const min = Math.round((new Date(s.fim).getTime() - ini.getTime()) / 60000)
      durStr = `${min} min`
    } else {
      durStr = 'Em andamento'
    }

    linhas.push({
      dataHora: s.inicio,
      categoria: 'Sono',
      tipo: s.tipo === 'noite' ? 'Sono Noturno' : 'Soneca',
      duracaoQtd: durStr,
      detalhes: [s.onde ? `Onde: ${s.onde}` : '', s.humor ? `Humor: ${s.humor}` : '', s.como_acordou ? `Acordou: ${s.como_acordou}` : '']
        .filter(Boolean)
        .join(' | '),
      observacao: s.observacao ?? '',
    })
  })

  // Amamentação
  amamentacao.forEach((a) => {
    let durOuVol = ''
    if (a.tipo === 'peito' && a.duracao_min) durOuVol = `${a.duracao_min} min`
    else if (a.tipo === 'mamadeira' && a.volume_ml) durOuVol = `${a.volume_ml} ml`

    linhas.push({
      dataHora: a.horario,
      categoria: 'Alimentação',
      tipo: a.tipo === 'peito' ? 'Peito' : 'Mamadeira',
      duracaoQtd: durOuVol,
      detalhes: [a.lado ? `Lado: ${a.lado}` : '', a.origem ? `Origem: ${a.origem}` : ''].filter(Boolean).join(' | '),
      observacao: '',
    })
  })

  // Fraldas
  fraldas.forEach((f) => {
    linhas.push({
      dataHora: f.horario,
      categoria: 'Fralda',
      tipo: f.tipo === 'ambos' ? 'Xixi e Cocô' : f.tipo === 'xixi' ? 'Xixi' : 'Cocô',
      duracaoQtd: '1 troca',
      detalhes: '',
      observacao: f.observacao ?? '',
    })
  })

  // Medidas
  medidas.forEach((m) => {
    const det = [
      m.peso_kg ? `Peso: ${m.peso_kg} kg` : '',
      m.altura_cm ? `Altura: ${m.altura_cm} cm` : '',
      m.perimetro_cefalico_cm ? `PC: ${m.perimetro_cefalico_cm} cm` : '',
    ]
      .filter(Boolean)
      .join(' | ')

    linhas.push({
      dataHora: `${m.data}T00:00:00`,
      categoria: 'Crescimento',
      tipo: 'Medição Física',
      duracaoQtd: m.peso_kg ? `${m.peso_kg} kg` : '',
      detalhes: det,
      observacao: m.observacao ?? '',
    })
  })

  // Vacinas
  vacinasReg.forEach((vr) => {
    const ref = vacMap.get(vr.vacina_ref_id)
    linhas.push({
      dataHora: `${vr.tomada_em}T00:00:00`,
      categoria: 'Vacinação',
      tipo: ref ? `${ref.nome} (dose ${ref.dose})` : 'Vacina',
      duracaoQtd: 'Aplicada',
      detalhes: ref?.descricao ?? '',
      observacao: '',
    })
  })

  // Agenda
  agenda.forEach((ag) => {
    linhas.push({
      dataHora: ag.data_hora,
      categoria: 'Agenda',
      tipo: ag.tipo ?? 'Compromisso',
      duracaoQtd: ag.concluido ? 'Concluído' : 'Pendente',
      detalhes: [ag.titulo, ag.local ? `Local: ${ag.local}` : ''].filter(Boolean).join(' | '),
      observacao: ag.observacao ?? '',
    })
  })

  // Documentos
  documentos.forEach((doc) => {
    linhas.push({
      dataHora: `${doc.data_documento}T00:00:00`,
      categoria: 'Documentos & Exames',
      tipo: doc.categoria,
      duracaoQtd: '1 anexo',
      detalhes: [doc.titulo, doc.medico_clinica ? `Dr(a): ${doc.medico_clinica}` : ''].filter(Boolean).join(' | '),
      observacao: doc.observacoes ?? '',
    })
  })

  // Consultas Médicas
  consultas.forEach((c) => {
    linhas.push({
      dataHora: c.data_hora,
      categoria: 'Consulta Médica',
      tipo: c.tipo === 'emergencia' ? 'Emergência / PS' : 'Consulta Pediátrica',
      duracaoQtd: [c.peso_kg ? `${c.peso_kg} kg` : null, c.altura_cm ? `${c.altura_cm} cm` : null].filter(Boolean).join(' • ') || 'Realizada',
      detalhes: [c.titulo, c.medico_clinica ? `Dr(a): ${c.medico_clinica}` : null, c.diagnostico ? `Diagnóstico: ${c.diagnostico}` : null].filter(Boolean).join(' | '),
      observacao: c.observacoes ?? '',
    })
  })

  // Ordena todas as linhas por data descrescente
  linhas.sort((a, b) => new Date(b.dataHora).getTime() - new Date(a.dataHora).getTime())

  // Monta CSV com delimitador ';' padrão Brasil
  const escapeCsv = (val: string) => `"${(val ?? '').replace(/"/g, '""')}"`

  const cabecalho = ['Data', 'Hora', 'Categoria', 'Tipo / Evento', 'Duração / Qtd', 'Detalhes', 'Observações']
  const csvLinhas: string[] = [cabecalho.map(escapeCsv).join(';')]

  linhas.forEach((l) => {
    const d = new Date(l.dataHora)
    const dataStr = isNaN(d.getTime()) ? l.dataHora : d.toLocaleDateString('pt-BR')
    const horaStr = isNaN(d.getTime()) ? '' : d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', hour12: false })

    csvLinhas.push([
      escapeCsv(dataStr),
      escapeCsv(horaStr),
      escapeCsv(l.categoria),
      escapeCsv(l.tipo),
      escapeCsv(l.duracaoQtd),
      escapeCsv(l.detalhes),
      escapeCsv(l.observacao),
    ].join(';'))
  })

  const csvString = '\uFEFF' + csvLinhas.join('\r\n')
  const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)

  const sanitizarNome = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '_')
  const dataHoje = new Date().toISOString().slice(0, 10)

  const a = document.createElement('a')
  a.href = url
  a.download = `dados_${sanitizarNome(nomeBebe)}_${dataHoje}.csv`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

/**
 * Exporta o JSON completo com todos os dados brutos e estruturados do bebê
 */
export function exportarJSON(dados: DadosCompletosBebe, nomeBebe: string): void {
  const payload = {
    versaoExport: '1.0',
    exportadoEm: new Date().toISOString(),
    ...dados,
  }

  const jsonString = JSON.stringify(payload, null, 2)
  const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8;' })
  const url = URL.createObjectURL(blob)

  const sanitizarNome = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '_')
  const dataHoje = new Date().toISOString().slice(0, 10)

  const a = document.createElement('a')
  a.href = url
  a.download = `backup_completo_${sanitizarNome(nomeBebe)}_${dataHoje}.json`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
