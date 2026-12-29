import { useEffect, useState, useCallback, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { supabase } from '../lib/supabase'
import { useBebe } from '../contexts/BebeContext'
import { useRealtimeSync } from '../hooks/useRealtimeSync'
import type { RegistroSono, RegistroAmamentacao, RegistroFralda, RegistroOrdenha } from '../types'
import BottomNav from '../components/BottomNav'
import CurvaCrescimento from '../components/CurvaCrescimento'
import RegistroModal from '../components/RegistroModal'
import MedidaModal from '../components/MedidaModal'
import ConsultaModal from '../components/ConsultaModal'
import DocumentoViewerModal from '../components/DocumentoViewerModal'
import TemperaturaModal from '../components/TemperaturaModal'
import MedicamentoModal from '../components/MedicamentoModal'
import { buscarMedidas, type RegistroMedida } from '../lib/medidasService'
import { buscarConsultas, excluirConsulta, TIPOS_CONSULTA_CONFIG, type RegistroConsulta, type TipoConsulta } from '../lib/consultasService'
import { buscarTemperaturas, buscarMedicamentos, classificarTemperatura, type RegistroTemperatura, type RegistroMedicamento } from '../lib/saudeService'
import type { TipoModal } from '../components/RegistroModal'
import { Pencil, RefreshCw, Clock, User, Plus, Paperclip, Stethoscope, Trash2, Eye, FileText, ScrollText, Ruler, ChartColumn, CloudSun, Timer, Moon, Milk, Droplets, Thermometer, Pill } from 'lucide-react'
import { useCuidadores } from '../hooks/useCuidadores'


function toLocalDateKey(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
type AbaNapper =
  | 'registros'
  | 'consultas'
  | 'crescimento'
  | 'resumo'
  | 'sonecas'
  | 'vigilia'
  | 'noite'
  | 'alimentacao'
  | 'fraldas'

const ABAS: { id: AbaNapper; label: string; Icone: typeof ScrollText }[] = [
  { id: 'registros', label: 'Histórico', Icone: ScrollText },
  { id: 'consultas', label: 'Consultas', Icone: Stethoscope },
  { id: 'crescimento', label: 'Crescimento', Icone: Ruler },
  { id: 'resumo', label: 'Resumo', Icone: ChartColumn },
  { id: 'sonecas', label: 'Sonecas', Icone: CloudSun },
  { id: 'vigilia', label: 'Janelas', Icone: Timer },
  { id: 'noite', label: 'Noite', Icone: Moon },
  { id: 'alimentacao', label: 'Alimentação', Icone: Milk },
  { id: 'fraldas', label: 'Fraldas', Icone: Droplets },
]

function formatarMinutosEmHoras(totalMin: number): string {
  if (totalMin < 1) return '0 min'
  const h = Math.floor(totalMin / 60)
  const m = Math.round(totalMin % 60)
  return h > 0 ? (m > 0 ? `${h}h ${m}m` : `${h}h`) : `${m}m`
}

function formatHora(iso: string) {
  return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', hour12: false })
}



export default function HistoricoPage() {
  const { bebeAtivo, recarregarBebe } = useBebe()
  const { obterInfoAutor } = useCuidadores()

  const [abaAtiva, setAbaAtiva] = useState<AbaNapper>('registros')
  const [diasFiltro, setDiasFiltro] = useState<number>(7)

  const [registrosSono, setRegistrosSono] = useState<RegistroSono[]>([])
  const [registrosAlim, setRegistrosAlim] = useState<RegistroAmamentacao[]>([])
  const [registrosFralda, setRegistrosFralda] = useState<RegistroFralda[]>([])
  const [, setRegistrosOrdenha] = useState<RegistroOrdenha[]>([])
  const [registrosMedidas, setRegistrosMedidas] = useState<RegistroMedida[]>([])
  const [registrosConsultas, setRegistrosConsultas] = useState<RegistroConsulta[]>([])
  const [registrosTemperaturas, setRegistrosTemperaturas] = useState<RegistroTemperatura[]>([])
  const [registrosMedicamentos, setRegistrosMedicamentos] = useState<RegistroMedicamento[]>([])
  const [loading, setLoading] = useState(true)
  const [modalConfig, setModalConfig] = useState<TipoModal | null>(null)
  const [medidaModalParaEditar, setMedidaModalParaEditar] = useState<RegistroMedida | null>(null)
  const [consultaModalParaEditar, setConsultaModalParaEditar] = useState<RegistroConsulta | null>(null)
  const [consultaModalCriarAberto, setConsultaModalCriarAberto] = useState(false)
  const [temperaturaModalParaEditar, setTemperaturaModalParaEditar] = useState<RegistroTemperatura | null>(null)
  const [medicamentoModalParaEditar, setMedicamentoModalParaEditar] = useState<RegistroMedicamento | null>(null)
  const [documentoParaVisualizar, setDocumentoParaVisualizar] = useState<any | null>(null)
  const [avisandoSync, setAvisandoSync] = useState(false)

  // Sub-filtro para a aba de registros detalhados
  const [filtroCategoria, setFiltroCategoria] = useState<'todos' | 'sono' | 'alim' | 'fralda' | 'saude' | 'medida' | 'consulta'>('todos')

  // Carrega todos os registros
  const buscarDados = useCallback(async () => {
    if (!bebeAtivo) return
    setLoading(true)

    // Data de corte para o filtro de dias
    const corte = new Date()
    corte.setDate(corte.getDate() - diasFiltro)
    const corteIso = corte.toISOString()

    // 1. Sono
    const { data: sonos } = await supabase
      .from('sono')
      .select('*')
      .eq('bebe_id', bebeAtivo.id)
      .gte('inicio', corteIso)
      .order('inicio', { ascending: false })

    // Deduplica registros idênticos
    const vistos = new Set<string>()
    const sonoUnico: RegistroSono[] = []
    for (const item of sonos ?? []) {
      const chave = `${item.inicio?.slice(0, 16)}_${item.fim?.slice(0, 16)}`
      if (!vistos.has(chave)) {
        vistos.add(chave)
        sonoUnico.push(item)
      }
    }
    setRegistrosSono(sonoUnico)

    // 2. Alimentação
    const { data: alims } = await supabase
      .from('amamentacao')
      .select('*')
      .eq('bebe_id', bebeAtivo.id)
      .gte('horario', corteIso)
      .order('horario', { ascending: false })
    setRegistrosAlim(alims ?? [])

    // 3. Fraldas
    const { data: fraldas } = await supabase
      .from('fraldas')
      .select('*')
      .eq('bebe_id', bebeAtivo.id)
      .gte('horario', corteIso)
      .order('horario', { ascending: false })
    setRegistrosFralda(fraldas ?? [])

    // 4. Ordenha
    const { data: ordenhas } = await supabase
      .from('ordenha')
      .select('*')
      .eq('bebe_id', bebeAtivo.id)
      .gte('horario', corteIso)
      .order('horario', { ascending: false })
    setRegistrosOrdenha(ordenhas ?? [])

    // 5. Medidas (Crescimento)
    const meds = await buscarMedidas(bebeAtivo.id, bebeAtivo)
    setRegistrosMedidas(meds)

    // 6. Consultas Médicas (Periódicas e Emergências)
    const cons = await buscarConsultas(bebeAtivo.id)
    setRegistrosConsultas(cons)

    // 7. Saúde (Temperaturas e Medicamentos)
    const temps = await buscarTemperaturas(bebeAtivo.id)
    setRegistrosTemperaturas(temps)
    const medsSaude = await buscarMedicamentos(bebeAtivo.id)
    setRegistrosMedicamentos(medsSaude)

    setLoading(false)
  }, [bebeAtivo, diasFiltro])

  useEffect(() => {
    buscarDados()
  }, [buscarDados])

  // Sincronização em tempo real quando o parceiro adicionar/editar
  useRealtimeSync({
    bebeId: bebeAtivo?.id,
    tabelas: ['sono', 'amamentacao', 'fraldas', 'ordenha', 'medidas', 'consultas', 'temperaturas', 'medicamentos'],
    onChange: () => {
      setAvisandoSync(true)
      buscarDados()
      setTimeout(() => setAvisandoSync(false), 2000)
    },
  })

  // =========================================================================
  // CÁLCULOS ESTATÍSTICOS (ESTILO NAPPER)
  // =========================================================================
  const estatisticas = useMemo(() => {
    // 1. Mapeamento de dias no fuso local
    const diasMap: Record<
      string,
      {
        totalMin: number
        diurnoMin: number
        noturnoMin: number
        sonecasCount: number
        noitesCount: number
      }
    > = {}

    for (let i = 0; i < diasFiltro; i++) {
      const d = new Date()
      d.setDate(d.getDate() - i)
      const k = toLocalDateKey(d)
      diasMap[k] = {
        totalMin: 0,
        diurnoMin: 0,
        noturnoMin: 0,
        sonecasCount: 0,
        noitesCount: 0,
      }
    }

    let totalGeralMin = 0
    let totalDiurnoMin = 0
    let totalNoturnoMin = 0
    let totalSonecas = 0

    registrosSono.forEach((s) => {
      if (!s.fim) return
      const duracaoMin = Math.max(
        0,
        Math.round((new Date(s.fim).getTime() - new Date(s.inicio).getTime()) / 60_000)
      )
      const dInicio = new Date(s.inicio)
      const dia = toLocalDateKey(dInicio)
      const horaLocal = dInicio.getHours()

      // Classifica como sono noturno se marcado explicitamente como 'noite'
      // OU se iniciou entre 20h e 07h da manhã (critério pediátrico de sono da noite)
      const ehNoite = s.tipo === 'noite' || (horaLocal >= 20 || horaLocal < 7)

      totalGeralMin += duracaoMin

      if (ehNoite) {
        totalNoturnoMin += duracaoMin
        if (diasMap[dia]) {
          diasMap[dia].noturnoMin += duracaoMin
          diasMap[dia].totalMin += duracaoMin
          diasMap[dia].noitesCount++
        }
      } else {
        totalDiurnoMin += duracaoMin
        totalSonecas++
        if (diasMap[dia]) {
          diasMap[dia].diurnoMin += duracaoMin
          diasMap[dia].totalMin += duracaoMin
          diasMap[dia].sonecasCount++
        }
      }
    })

    // Calcula os dias reais com uso do app para não diluir por dias vazios antes da instalação
    const todasDatas = [
      ...registrosSono.map((s) => new Date(s.inicio).getTime()),
      ...registrosFralda.map((f) => new Date(f.horario).getTime()),
      ...registrosAlim.map((a) => new Date(a.horario).getTime()),
    ].filter(Boolean)

    const diasComDados = Object.values(diasMap).filter((d) => d.totalMin > 0).length || 1
    let diasValidos = diasFiltro
    if (todasDatas.length > 0) {
      const menorData = Math.min(...todasDatas)
      const diasDesdePrimeiro = Math.max(1, Math.ceil((Date.now() - menorData) / (24 * 3600 * 1000)))
      diasValidos = Math.min(diasFiltro, Math.max(diasComDados, diasDesdePrimeiro))
    }

    const noitesComSono = Object.values(diasMap).filter((d) => d.noturnoMin > 0).length || 1
    const diasComSoneca = Object.values(diasMap).filter((d) => d.diurnoMin > 0).length || 1

    const mediaTotalDiariaMin = Math.round(totalGeralMin / diasValidos)
    const mediaDiurnoDiariaMin = Math.round(totalDiurnoMin / diasComSoneca)
    const mediaNoturnoPorNoiteMin = Math.round(totalNoturnoMin / noitesComSono)
    const mediaSonecasPorDia = (totalSonecas / diasComSoneca).toFixed(1)
    const mediaDuracaoSonecaMin =
      totalSonecas > 0 ? Math.round(totalDiurnoMin / totalSonecas) : 0

    // Porcentagens para o Donut
    const totalSoma = totalDiurnoMin + totalNoturnoMin || 1
    const pctNoturno = Math.round((totalNoturnoMin / totalSoma) * 100)
    const pctDiurno = 100 - pctNoturno

    // Janelas Reais de Vigília entre sonos
    const janelasMin: number[] = []
    const sonosOrdenados = [...registrosSono]
      .filter((s) => s.fim)
      .sort((a, b) => new Date(a.inicio).getTime() - new Date(b.inicio).getTime())

    for (let i = 0; i < sonosOrdenados.length - 1; i++) {
      const sAtual = sonosOrdenados[i]
      const sProx = sonosOrdenados[i + 1]
      const fimAtual = new Date(sAtual.fim!).getTime()
      const inicioProx = new Date(sProx.inicio).getTime()
      const diffMin = Math.round((inicioProx - fimAtual) / 60_000)
      if (diffMin >= 10 && diffMin <= 300) {
        janelasMin.push(diffMin)
      }
    }
    const mediaJanelaVigiliaMin =
      janelasMin.length > 0
        ? Math.round(janelasMin.reduce((a, b) => a + b, 0) / janelasMin.length)
        : 90
    const mediaTempoAcordadaMin = Math.max(0, 1440 - mediaTotalDiariaMin)

    // 2. Fraldas
    const fraldasTotal = registrosFralda.length
    const fraldasXixi = registrosFralda.filter((f) => f.tipo === 'xixi').length
    const fraldasCoco = registrosFralda.filter((f) => f.tipo === 'coco').length
    const fraldasAmbos = registrosFralda.filter((f) => f.tipo === 'ambos').length
    const mediaFraldasDia = (fraldasTotal / diasValidos).toFixed(1)

    // 3. Alimentação
    const alimTotal = registrosAlim.length
    const alimMamadeira = registrosAlim.filter((a) => a.tipo === 'mamadeira')
    const alimPeito = registrosAlim.filter((a) => a.tipo === 'peito')
    const totalMl = alimMamadeira.reduce((acc, cur) => acc + (cur.volume_ml || 0), 0)
    const totalPeitoMin = alimPeito.reduce((acc, cur) => acc + (cur.duracao_min || 0), 0)
    const mediaMamadasDia = (alimTotal / diasValidos).toFixed(1)

    return {
      diasMap,
      mediaTotalDiariaMin,
      mediaDiurnoDiariaMin,
      mediaNoturnoDiariaMin: mediaNoturnoPorNoiteMin,
      mediaNoturnoPorNoiteMin,
      mediaSonecasPorDia,
      mediaDuracaoSonecaMin,
      mediaJanelaVigiliaMin,
      mediaTempoAcordadaMin,
      pctDiurno,
      pctNoturno,
      totalDiurnoMin,
      totalNoturnoMin,
      fraldasTotal,
      fraldasXixi,
      fraldasCoco,
      fraldasAmbos,
      mediaFraldasDia,
      alimTotal,
      totalMl,
      totalPeitoMin,
      mediaMamadasDia,
    }
  }, [registrosSono, registrosFralda, registrosAlim, diasFiltro])

  // Array dos últimos dias para desenhar as barras
  // -------------------------------------------------------------------------
  // TIMELINE UNIFICADA E AGRUPADA POR DIA (ESTILO NAPPER / APPLE HEALTH)
  // -------------------------------------------------------------------------
  type EventoHistorico = {
    id: string
    categoria: 'sono' | 'amamentacao' | 'fralda' | 'medida' | 'consulta' | 'temperatura' | 'medicamento'
    horario: string
    titulo: string
    subtitulo: string
    horarioFormatado: string
    duracaoStr: string
    emAndamento?: boolean
    tags: string[]
    observacao?: string | null
    iconClass: string
    cardClass: string
    metricClass: string
    registroOriginal: any
    autor?: string
    ehVoce?: boolean
    documentoUrl?: string | null
    documentoNome?: string | null
    documentoTipo?: string | null
  }

  const timelineEventos = useMemo<EventoHistorico[]>(() => {
    const lista: EventoHistorico[] = []
    const corte = new Date()
    corte.setDate(corte.getDate() - diasFiltro)

    if (filtroCategoria === 'todos' || filtroCategoria === 'sono') {
      registrosSono.forEach((s) => {
        const emAndamento = !s.fim
        const durMin = s.fim
          ? Math.max(0, Math.round((new Date(s.fim).getTime() - new Date(s.inicio).getTime()) / 60_000))
          : 0
        const duracaoStr = emAndamento ? 'Em andamento' : formatarMinutosEmHoras(durMin)
        const dInicio = new Date(s.inicio)
        const horaLocal = dInicio.getHours()
        const ehNoite = s.tipo === 'noite' || (horaLocal >= 20 || horaLocal < 7)

        const tags: string[] = []
        if (s.como) tags.push(s.como === 'berco' ? 'Berço' : s.como === 'colo' ? 'Colo' : s.como)
        if (s.humor) {
          const humorMap: Record<string, string> = { bom_humor: 'Bom humor', mau_humor: 'Inquieto', calmo: 'Calmo' }
          if (humorMap[s.humor]) tags.push(humorMap[s.humor])
        }

        const infoAutor = obterInfoAutor(s.registrado_por)

        lista.push({
          id: s.id,
          categoria: 'sono',
          horario: s.inicio,
          titulo: ehNoite ? 'Sono da Noite' : 'Soneca Diurna',
          subtitulo: s.onde ? `No ${s.onde}` : ehNoite ? 'Descanso noturno' : 'Soneca do dia',
          horarioFormatado: s.fim
            ? `${formatHora(s.inicio)} às ${formatHora(s.fim)}`
            : `${formatHora(s.inicio)} (em andamento)`,
          duracaoStr,
          emAndamento,
          tags,
          observacao: s.observacao,
          iconClass: ehNoite ? 'historico-card-icon-noite' : 'historico-card-icon-soneca',
          cardClass: ehNoite ? 'historico-card-sono-noite' : 'historico-card-sono-soneca',
          metricClass: emAndamento ? 'historico-metric-ongoing' : ehNoite ? 'historico-metric-noite' : 'historico-metric-soneca',
          registroOriginal: s,
          autor: infoAutor.textoBadge,
          ehVoce: infoAutor.ehVoce,
        })
      })
    }

    if (filtroCategoria === 'todos' || filtroCategoria === 'alim') {
      registrosAlim.forEach((a) => {
        const infoAutor = obterInfoAutor(a.registrado_por)

        if (a.tipo === 'solidos') {
          const partes = (a.origem || '').split(':')
          const subRefeicao = partes[1] || 'comidinha'
          const subAceite = partes[2] || ''
          const subNota = partes.slice(3).join(':') || ''
          const labelRefeicao = subRefeicao === 'frutas' ? 'Papinha Doce (Frutas)' : subRefeicao === 'salgada' ? 'Papinha Salgada' : subRefeicao === 'blw' ? 'BLW / Pedaços' : 'Lanchinho'
          const labelAceite = subAceite === 'tudo' ? 'Comeu tudo' : subAceite === 'boa_parte' ? 'Boa parte' : subAceite === 'pouco' ? 'Pouco' : subAceite === 'recusou' ? 'Recusou' : ''

          lista.push({
            id: a.id,
            categoria: 'amamentacao',
            horario: a.horario,
            titulo: `Sólidos • ${labelRefeicao}`,
            subtitulo: [labelAceite, subNota].filter(Boolean).join(' • ') || 'Alimentação Sólida',
            horarioFormatado: formatHora(a.horario),
            duracaoStr: labelAceite || 'Papinha',
            tags: ['Sólidos', labelRefeicao].filter(Boolean),
            observacao: subNota || undefined,
            iconClass: 'historico-card-icon-alim-mamadeira',
            cardClass: 'historico-card-alim',
            metricClass: 'historico-metric-alim',
            registroOriginal: a,
            autor: infoAutor.textoBadge,
            ehVoce: infoAutor.ehVoce,
          })
          return
        }

        const tags: string[] = []
        if (a.tipo === 'peito') {
          if (a.lado) tags.push(`Lado ${a.lado}`)
        } else {
          if (a.origem) tags.push(a.origem === 'formula' ? 'Fórmula' : 'Leite Materno')
        }

        let duracaoStr = ''
        if (a.tipo === 'peito') {
          duracaoStr = a.duracao_min ? `${a.duracao_min} min` : 'Peito'
        } else {
          duracaoStr = a.volume_ml ? `${a.volume_ml} ml` : 'Mamadeira'
        }

        lista.push({
          id: a.id,
          categoria: 'amamentacao',
          horario: a.horario,
          titulo: a.tipo === 'peito' ? 'Amamentação no Peito' : 'Mamadeira',
          subtitulo: a.tipo === 'peito'
            ? [a.lado ? `Lado ${a.lado}` : null, a.duracao_min ? `${a.duracao_min}min` : null].filter(Boolean).join(' • ') || 'Amamentação'
            : [a.volume_ml ? `${a.volume_ml}ml` : null, a.origem === 'formula' ? 'Fórmula' : a.origem].filter(Boolean).join(' • ') || 'Mamadeira',
          horarioFormatado: formatHora(a.horario),
          duracaoStr,
          tags,
          observacao: undefined,
          iconClass: a.tipo === 'peito' ? 'historico-card-icon-alim-peito' : 'historico-card-icon-alim-mamadeira',
          cardClass: 'historico-card-alim',
          metricClass: 'historico-metric-alim',
          registroOriginal: a,
          autor: infoAutor.textoBadge,
          ehVoce: infoAutor.ehVoce,
        })
      })
    }

    if (filtroCategoria === 'todos' || filtroCategoria === 'fralda') {
      registrosFralda.forEach((f) => {
        const tipoLabel = f.tipo === 'xixi' ? 'Xixi' : f.tipo === 'coco' ? 'Cocô' : 'Mista (Xixi + Cocô)'
        const duracaoStr = f.tipo === 'xixi' ? ' Molhada' : f.tipo === 'coco' ? ' Suja' : ' Mista'

        const infoAutor = obterInfoAutor(f.registrado_por)

        lista.push({
          id: f.id,
          categoria: 'fralda',
          horario: f.horario,
          titulo: `Troca de Fralda (${tipoLabel})`,
          subtitulo: f.tipo === 'xixi' ? 'Fralda de xixi' : f.tipo === 'coco' ? 'Fralda de cocô' : 'Fralda mista',
          horarioFormatado: formatHora(f.horario),
          duracaoStr,
          tags: [tipoLabel],
          observacao: f.observacao,
          iconClass: 'historico-card-icon-fralda',
          cardClass: 'historico-card-fralda',
          metricClass: 'historico-metric-fralda',
          registroOriginal: f,
          autor: infoAutor.textoBadge,
          ehVoce: infoAutor.ehVoce,
        })
      })
    }

    if (filtroCategoria === 'todos' || filtroCategoria === 'medida') {
      registrosMedidas.forEach((m) => {
        const d = new Date(m.data + 'T12:00:00')
        if (d.getTime() < corte.getTime() && filtroCategoria !== 'medida') return

        const tags: string[] = []
        if (m.peso_kg) tags.push(` ${m.peso_kg} kg`)
        if (m.altura_cm) tags.push(` ${m.altura_cm} cm`)
        if (m.perimetro_cefalico_cm) tags.push(` ${m.perimetro_cefalico_cm} cm`)

        const infoAutor = m.registrado_por ? obterInfoAutor(m.registrado_por) : null

        lista.push({
          id: m.id,
          categoria: 'medida',
          horario: `${m.data}T12:00:00`,
          titulo: 'Medição de Peso & Altura',
          subtitulo: m.observacao || 'Curva de Crescimento SBP / OMS',
          horarioFormatado: new Date(m.data + 'T12:00:00').toLocaleDateString('pt-BR'),
          duracaoStr: m.peso_kg ? `${m.peso_kg} kg` : (m.altura_cm ? `${m.altura_cm} cm` : 'Medição'),
          tags,
          observacao: m.observacao,
          iconClass: 'historico-card-icon-medida',
          cardClass: 'historico-card-medida',
          metricClass: 'historico-metric-medida',
          registroOriginal: m,
          autor: infoAutor?.textoBadge,
          ehVoce: infoAutor?.ehVoce,
        })
      })
    }

    if (filtroCategoria === 'todos' || filtroCategoria === 'consulta') {
      registrosConsultas.forEach((c) => {
        const d = new Date(c.data_hora)
        if (d.getTime() < corte.getTime() && filtroCategoria !== 'consulta') return

        const ehEmergencia = c.tipo === 'emergencia'
        const cfg = TIPOS_CONSULTA_CONFIG[c.tipo as TipoConsulta] || TIPOS_CONSULTA_CONFIG.periodica

        const tags: string[] = [cfg.label]
        if (c.motivo) tags.push(c.motivo)
        if (c.peso_kg) tags.push(` ${c.peso_kg} kg`)
        if (c.documento_url) tags.push(' Anexo')

        const infoAutor = c.registrado_por ? obterInfoAutor(c.registrado_por) : null

        lista.push({
          id: c.id,
          categoria: 'consulta',
          horario: c.data_hora,
          titulo: c.titulo,
          subtitulo: [c.medico_clinica, c.diagnostico ? `Parecer: ${c.diagnostico}` : null].filter(Boolean).join(' • ') || cfg.descricao,
          horarioFormatado: `${new Date(c.data_hora).toLocaleDateString('pt-BR')} às ${formatHora(c.data_hora)}`,
          duracaoStr: ehEmergencia ? ' Emergência' : ' Consulta',
          tags,
          observacao: c.observacoes || c.diagnostico,
          iconClass: ehEmergencia ? 'historico-card-icon-emergencia' : 'historico-card-icon-consulta',
          cardClass: ehEmergencia ? 'historico-card-emergencia' : 'historico-card-consulta',
          metricClass: ehEmergencia ? 'historico-metric-emergencia' : 'historico-metric-consulta',
          registroOriginal: c,
          autor: infoAutor?.textoBadge,
          ehVoce: infoAutor?.ehVoce,
          documentoUrl: c.documento_url,
          documentoNome: c.documento_nome,
          documentoTipo: c.documento_tipo,
        })
      })
    }

    if (filtroCategoria === 'todos' || filtroCategoria === 'saude') {
      registrosTemperaturas.forEach((t) => {
        const d = new Date(t.horario)
        if (d.getTime() < corte.getTime() && filtroCategoria !== 'saude') return

        const status = classificarTemperatura(t.temperatura)
        const tags: string[] = [status.label, t.metodo ? `Medição ${t.metodo}` : 'Axilar']
        if (t.medicamento_administrado) tags.push(` ${t.medicamento_administrado}`)

        const infoAutor = t.registrado_por ? obterInfoAutor(t.registrado_por) : null

        lista.push({
          id: t.id,
          categoria: 'temperatura',
          horario: t.horario,
          titulo: `Temperatura • ${t.temperatura.toFixed(1).replace('.', ',')}°C`,
          subtitulo: t.observacao || status.descricao,
          horarioFormatado: `${new Date(t.horario).toLocaleDateString('pt-BR')} às ${formatHora(t.horario)}`,
          duracaoStr: `${t.temperatura.toFixed(1).replace('.', ',')}°C`,
          tags,
          observacao: t.observacao,
          iconClass: 'historico-card-icon-emergencia',
          cardClass: 'historico-card-emergencia',
          metricClass: 'historico-metric-emergencia',
          registroOriginal: t,
          autor: infoAutor?.textoBadge,
          ehVoce: infoAutor?.ehVoce,
        })
      })

      registrosMedicamentos.forEach((m) => {
        const d = new Date(m.horario)
        if (d.getTime() < corte.getTime() && filtroCategoria !== 'saude') return

        const tags: string[] = [m.dosagem, m.via ? `Via ${m.via}` : 'Oral']
        if (m.motivo) tags.push(m.motivo)

        const infoAutor = m.registrado_por ? obterInfoAutor(m.registrado_por) : null

        lista.push({
          id: m.id,
          categoria: 'medicamento',
          horario: m.horario,
          titulo: `Medicamento • ${m.nome}`,
          subtitulo: [m.dosagem, m.motivo, m.observacao].filter(Boolean).join(' • ') || 'Dose administrada',
          horarioFormatado: `${new Date(m.horario).toLocaleDateString('pt-BR')} às ${formatHora(m.horario)}`,
          duracaoStr: m.dosagem,
          tags,
          observacao: m.observacao,
          iconClass: 'historico-card-icon-consulta',
          cardClass: 'historico-card-consulta',
          metricClass: 'historico-metric-consulta',
          registroOriginal: m,
          autor: infoAutor?.textoBadge,
          ehVoce: infoAutor?.ehVoce,
        })
      })
    }

    lista.sort((a, b) => new Date(b.horario).getTime() - new Date(a.horario).getTime())
    return lista
  }, [registrosSono, registrosAlim, registrosFralda, registrosMedidas, registrosConsultas, registrosTemperaturas, registrosMedicamentos, filtroCategoria, diasFiltro, obterInfoAutor])

  const gruposPorDia = useMemo(() => {
    const grupos: Record<string, { diaFormatado: string; eventos: EventoHistorico[] }> = {}
    const hojeStr = toLocalDateKey(new Date())
    const ontem = new Date()
    ontem.setDate(ontem.getDate() - 1)
    const ontemStr = toLocalDateKey(ontem)

    timelineEventos.forEach((ev) => {
      const d = new Date(ev.horario)
      const key = toLocalDateKey(d)
      if (!grupos[key]) {
        let label = d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'short' })
        label = label.charAt(0).toUpperCase() + label.slice(1)
        if (key === hojeStr) label = `Hoje • ${d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })}`
        else if (key === ontemStr) label = `Ontem • ${d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })}`

        grupos[key] = { diaFormatado: label, eventos: [] }
      }
      grupos[key].eventos.push(ev)
    })

    return Object.entries(grupos).sort(([a], [b]) => b.localeCompare(a))
  }, [timelineEventos])

  const listaDiasGrafico = useMemo(() => {
    return Object.entries(estatisticas.diasMap)
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-7)
      .map(([diaStr, dados]) => {
        const d = new Date(diaStr + 'T12:00:00')
        const diaSemana = d.toLocaleDateString('pt-BR', { weekday: 'short' }).slice(0, 3)
        return {
          diaStr,
          label: diaSemana,
          horasTotal: (dados.totalMin / 60).toFixed(1),
          diurnoMin: dados.diurnoMin,
          noturnoMin: dados.noturnoMin,
          totalMin: dados.totalMin,
        }
      })
  }, [estatisticas.diasMap])

  const maxHorasBarra = useMemo(() => {
    const maxVal = Math.max(...listaDiasGrafico.map((d) => d.totalMin / 60), 16)
    return maxVal || 16
  }, [listaDiasGrafico])

  return (
    <div className="app-shell napper-app-shell">
      <div className="historico-page napper-historico">
        {/* 1. Header do Painel de Tendências */}
        <div className="napper-trends-header">
          <div className="napper-trends-title-row">
            <div>
              <h1 className="napper-trends-title">Histórico</h1>
              <p className="napper-trends-desc">
                Padrões de sono e atividades da {bebeAtivo?.nome ?? 'Mariana'}
              </p>
            </div>
            {avisandoSync && (
              <span className="napper-sync-badge">
                <RefreshCw size={12} className="spin" /> Atualizado
              </span>
            )}
          </div>

          {/* Filtro de Período (7 dias, 14 dias, 30 dias) */}
          <div className="napper-filter-row">
            <div className="napper-filter-btn-group">
              <button
                className={`napper-filter-btn ${diasFiltro === 7 ? 'active' : ''}`}
                onClick={() => setDiasFiltro(7)}
              >
                7 dias
              </button>
              <button
                className={`napper-filter-btn ${diasFiltro === 14 ? 'active' : ''}`}
                onClick={() => setDiasFiltro(14)}
              >
                14 dias
              </button>
              <button
                className={`napper-filter-btn ${diasFiltro === 30 ? 'active' : ''}`}
                onClick={() => setDiasFiltro(30)}
              >
                30 dias
              </button>
            </div>
          </div>

          {/* Abas Deslizantes (Estilo Napper Prints 9 a 14) */}
          <div className="napper-tabs-scroll">
            {ABAS.map((a) => (
              <button
                key={a.id}
                className={`napper-tab-pill ${abaAtiva === a.id ? 'napper-tab-pill-ativo' : ''}`}
                onClick={() => setAbaAtiva(a.id)}
              >
                <span className="napper-tab-ico"><a.Icone size={18} /></span>
                <span>{a.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* 2. Conteúdo Dinâmico por Aba */}
        {loading ? (
          <div className="historico-loading">
            <span className="auth-spinner" />
            <p>Calculando tendências...</p>
          </div>
        ) : (
          <div className="napper-trends-body">
            {/* ========================================================
                ABA: CONSULTAS MÉDICAS & HISTÓRICO DE SAÚDE
                ======================================================== */}
            {abaAtiva === 'consultas' && (
              <div className="napper-tab-content consultas-dashboard">
                {/* Header com botão de Nova Consulta */}
                <div className="consultas-header-card">
                  <div className="consultas-header-info">
                    <h3>
                      <Stethoscope size={19} style={{ color: '#38bdf8' }} /> Consultas & Saúde
                    </h3>
                    <p>Acompanhamento médico, puericultura e prontos-socorros</p>
                  </div>

                  <button
                    id="btn-nova-consulta-historico"
                    className="consultas-btn-nova"
                    onClick={() => setConsultaModalCriarAberto(true)}
                  >
                    <Plus size={16} /> Nova Consulta
                  </button>
                </div>

                {/* Grid de Estatísticas Rápidas */}
                <div className="consultas-stats-grid">
                  <div className="consultas-stat-card">
                    <span className="consultas-stat-val">{registrosConsultas.length}</span>
                    <span className="consultas-stat-lbl">Total</span>
                  </div>
                  <div className="consultas-stat-card">
                    <span className="consultas-stat-val" style={{ color: '#38bdf8' }}>
                      {registrosConsultas.filter((c) => c.tipo === 'periodica').length}
                    </span>
                    <span className="consultas-stat-lbl">Rotina</span>
                  </div>
                  <div className="consultas-stat-card">
                    <span className="consultas-stat-val" style={{ color: '#f87171' }}>
                      {registrosConsultas.filter((c) => c.tipo === 'emergencia').length}
                    </span>
                    <span className="consultas-stat-lbl">Emergência</span>
                  </div>
                  <div className="consultas-stat-card">
                    <span className="consultas-stat-val" style={{ color: '#34d399' }}>
                      {registrosConsultas.filter((c) => c.documento_url).length}
                    </span>
                    <span className="consultas-stat-lbl">Com Anexo</span>
                  </div>
                </div>

                {/* Lista de Consultas */}
                <div className="consultas-lista">
                  {registrosConsultas.length === 0 ? (
                    <div className="historico-vazio-card" style={{ padding: '2.5rem 1.5rem' }}>
                      <span className="vazio-emoji"><Stethoscope size={36} /></span>
                      <h4>Nenhuma consulta registrada</h4>
                      <p>Cadastre as consultas de rotina (puericultura) ou idas ao pronto-socorro com fotos de receitas e exames.</p>
                      <button
                        className="btn-primary"
                        style={{ marginTop: '0.85rem' }}
                        onClick={() => setConsultaModalCriarAberto(true)}
                      >
                        <Plus size={16} /> Registrar Primeira Consulta
                      </button>
                    </div>
                  ) : (
                    registrosConsultas.map((c) => {
                      const cfg = TIPOS_CONSULTA_CONFIG[c.tipo as TipoConsulta] || TIPOS_CONSULTA_CONFIG.periodica
                      const dataFormatada = new Date(c.data_hora).toLocaleDateString('pt-BR', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })
                      const horaFormatada = formatHora(c.data_hora)

                      return (
                        <motion.div
                          key={c.id}
                          className={`consulta-card-item consulta-card-${c.tipo}`}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                        >
                          <div className="consulta-top-bar">
                            <div className="consulta-tit-wrap">
                              <h4 className="consulta-tit">{c.titulo}</h4>
                              <div className="consulta-sub-info">
                                <span>
                                  <Clock size={12} /> {dataFormatada} às {horaFormatada}
                                </span>
                                {c.medico_clinica && (
                                  <span>
                                    <Stethoscope size={12} /> {c.medico_clinica}
                                  </span>
                                )}
                              </div>
                            </div>

                            <span
                              className="consulta-badge-tipo"
                              style={{
                                color: cfg.corBadge,
                                backgroundColor: cfg.bgBadge,
                                border: `1px solid ${cfg.corBadge}40`,
                              }}
                            >
                              <span>{cfg.label}</span>
                            </span>
                          </div>

                          {/* Motivo ou Parecer */}
                          {(c.motivo || c.diagnostico) && (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', fontSize: '0.76rem' }}>
                              {c.motivo && (
                                <span style={{ color: '#94a3b8' }}>
                                  Motivo: <strong style={{ color: '#e2e8f0' }}>{c.motivo}</strong>
                                </span>
                              )}
                              {c.motivo && c.diagnostico && <span>•</span>}
                              {c.diagnostico && (
                                <span style={{ color: '#94a3b8' }}>
                                  Parecer: <strong style={{ color: '#bae6fd' }}>{c.diagnostico}</strong>
                                </span>
                              )}
                            </div>
                          )}

                          {/* Observações */}
                          {c.observacoes && (
                            <div className="consulta-obs-box">
                              <p> &ldquo;{c.observacoes}&rdquo;</p>
                            </div>
                          )}

                          {/* Medidas aferidas */}
                          {(c.peso_kg || c.altura_cm || c.perimetro_cefalico_cm) && (
                            <div className="consulta-medidas-row">
                              {c.peso_kg && <span className="chip-medida"> {c.peso_kg} kg</span>}
                              {c.altura_cm && <span className="chip-medida"> {c.altura_cm} cm</span>}
                              {c.perimetro_cefalico_cm && (
                                <span className="chip-medida"> {c.perimetro_cefalico_cm} cm</span>
                              )}
                            </div>
                          )}

                          {/* Anexo de Documento / Exame */}
                          {c.documento_url && (
                            <div className="consulta-doc-anexo">
                              <div className="consulta-doc-left">
                                <FileText size={16} />
                                <span className="consulta-doc-name">{c.documento_nome || 'Documento Anexado'}</span>
                              </div>
                              <button
                                type="button"
                                className="consulta-btn-ver-doc"
                                onClick={() =>
                                  setDocumentoParaVisualizar({
                                    id: c.documento_id || 'doc-consulta',
                                    bebe_id: bebeAtivo?.id || '',
                                    titulo: c.titulo,
                                    categoria: c.tipo === 'emergencia' ? 'atestado' : 'relatorio',
                                    data_documento: c.data_hora.split('T')[0],
                                    medico_clinica: c.medico_clinica || null,
                                    observacoes: c.observacoes || null,
                                    arquivo_url: c.documento_url!,
                                    arquivo_path: '',
                                    arquivo_nome: c.documento_nome || 'anexo_consulta',
                                    arquivo_tipo: c.documento_tipo || null,
                                    criado_em: c.data_hora,
                                  })
                                }
                              >
                                <Eye size={13} />
                                <span>Ver Anexo</span>
                              </button>
                            </div>
                          )}

                          {/* Ações: Editar e Excluir */}
                          <div className="consulta-card-acoes">
                            <button
                              className="btn-edit-medida"
                              onClick={() => setConsultaModalParaEditar(c)}
                            >
                              <Pencil size={13} />
                              <span>Editar</span>
                            </button>
                            <button
                              className="btn-trash-medida"
                              onClick={async () => {
                                if (bebeAtivo && window.confirm('Deseja excluir esta consulta?')) {
                                  await excluirConsulta(c.id, bebeAtivo.id)
                                  buscarDados()
                                }
                              }}
                              title="Excluir consulta"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </motion.div>
                      )
                    })
                  )}
                </div>
              </div>
            )}

            {/* ========================================================
                ABA: CRESCIMENTO (Curva SBP / OMS e Medições)
                ======================================================== */}
            {abaAtiva === 'crescimento' && (
              <div className="napper-tab-content">
                <CurvaCrescimento />
              </div>
            )}

            {abaAtiva === 'resumo' && (
              <div className="napper-tab-content">
                {/* Card 1: Sono Total Diário + Gráfico de Barras */}
                <div className="napper-trend-card">
                  <div className="trend-card-head">
                    <div>
                      <span className="trend-card-label">Sono Total Médio</span>
                      <h2 className="trend-card-hero">
                        {formatarMinutosEmHoras(estatisticas.mediaTotalDiariaMin)}
                        <span className="trend-card-unit">/ dia</span>
                      </h2>
                    </div>
                    <span className="trend-card-icon"><Moon size={22} /></span>
                  </div>

                  {/* Gráfico de Barras dos Dias */}
                  <div className="napper-chart-bars">
                    {listaDiasGrafico.map((d, i) => {
                      const alturaPct = Math.min(100, Math.round((d.totalMin / 60 / maxHorasBarra) * 100))
                      return (
                        <div key={i} className="napper-bar-col">
                          <span className="napper-bar-val">{d.horasTotal}h</span>
                          <div className="napper-bar-track">
                            <motion.div
                              className="napper-bar-fill"
                              initial={{ height: 0 }}
                              animate={{ height: `${alturaPct}%` }}
                              transition={{ duration: 0.6, delay: i * 0.08 }}
                            />
                          </div>
                          <span className="napper-bar-label">{d.label}</span>
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* Card 2: Distribuição Total do Sono (Donut Chart Napper Print 9) */}
                <div className="napper-trend-card">
                  <div className="trend-card-head">
                    <div>
                      <span className="trend-card-label">Distribuição do Sono</span>
                      <h3 className="trend-card-title">Diurno vs. Noturno</h3>
                    </div>
                    <span className="trend-card-icon"><CloudSun size={22} /></span>
                  </div>

                  <div className="napper-donut-container">
                    <svg viewBox="0 0 160 160" className="napper-donut-svg">
                      {/* Trilha de fundo (Sono noturno) */}
                      <circle
                        cx="80"
                        cy="80"
                        r="60"
                        fill="none"
                        stroke="#4338ca"
                        strokeWidth="18"
                        opacity="0.85"
                      />
                      {/* Arco frontal (Sono diurno) */}
                      <circle
                        cx="80"
                        cy="80"
                        r="60"
                        fill="none"
                        stroke="#a78bfa"
                        strokeWidth="18"
                        strokeDasharray={`${(estatisticas.pctDiurno * 377) / 100} 377`}
                        strokeDashoffset="0"
                        strokeLinecap="round"
                        transform="rotate(-90 80 80)"
                      />
                    </svg>

                    <div className="napper-donut-legend-center">
                      <span className="donut-center-pct">{estatisticas.pctNoturno}%</span>
                      <span className="donut-center-sub">Noturno</span>
                    </div>
                  </div>

                  <div className="napper-donut-legend-chips">
                    <div className="donut-chip">
                      <span className="donut-dot dot-night" />
                      <div>
                        <span className="donut-chip-name">Sono Noturno ({estatisticas.pctNoturno}%)</span>
                        <span className="donut-chip-val">
                          Média {formatarMinutosEmHoras(estatisticas.mediaNoturnoDiariaMin)}
                        </span>
                      </div>
                    </div>

                    <div className="donut-chip">
                      <span className="donut-dot dot-nap" />
                      <div>
                        <span className="donut-chip-name">Sonecas do Dia ({estatisticas.pctDiurno}%)</span>
                        <span className="donut-chip-val">
                          Média {formatarMinutosEmHoras(estatisticas.mediaDiurnoDiariaMin)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ========================================================
                ABA 2: SONECAS (Print 10)
                ======================================================== */}
            {abaAtiva === 'sonecas' && (
              <div className="napper-tab-content">
                <div className="napper-trend-card">
                  <span className="trend-card-label">Sonecas por Dia</span>
                  <h2 className="trend-card-hero">
                    {estatisticas.mediaSonecasPorDia}
                    <span className="trend-card-unit">sonecas / dia</span>
                  </h2>
                  <p className="trend-card-sub">
                    Duração média de cada soneca:{' '}
                    <strong>{formatarMinutosEmHoras(estatisticas.mediaDuracaoSonecaMin)}</strong>
                  </p>
                </div>

                <div className="napper-trend-card">
                  <span className="trend-card-label">Sono Diurno Total</span>
                  <h2 className="trend-card-hero">
                    {formatarMinutosEmHoras(estatisticas.mediaDiurnoDiariaMin)}
                    <span className="trend-card-unit">/ dia</span>
                  </h2>
                  <p className="trend-card-sub">
                    Mariana costuma fazer sonecas distribuídas ao longo da manhã e da tarde.
                  </p>
                </div>
              </div>
            )}

            {/* ========================================================
                ABA 3: JANELAS DE VIGÍLIA (Prints 11 e 12)
                ======================================================== */}
            {abaAtiva === 'vigilia' && (
              <div className="napper-tab-content">
                <div className="napper-trend-card">
                  <span className="trend-card-label">Janela Média de Vigília</span>
                  <h2 className="trend-card-hero">
                    ~{formatarMinutosEmHoras(estatisticas.mediaJanelaVigiliaMin)}
                    <span className="trend-card-unit">entre sonecas</span>
                  </h2>
                  <p className="trend-card-sub">
                    Tempo ideal que a Mariana fica bem acordada sem entrar em cansaço excessivo.
                  </p>
                </div>

                <div className="napper-trend-card">
                  <span className="trend-card-label">Tempo Total Acordada</span>
                  <h2 className="trend-card-hero">
                    {formatarMinutosEmHoras(estatisticas.mediaTempoAcordadaMin)}
                    <span className="trend-card-unit">/ dia</span>
                  </h2>
                </div>
              </div>
            )}

            {/* ========================================================
                ABA 4: SONO NOTURNO (Print 13)
                ======================================================== */}
            {abaAtiva === 'noite' && (
              <div className="napper-tab-content">
                <div className="napper-trend-card">
                  <span className="trend-card-label">Duração Noturna Média</span>
                  <h2 className="trend-card-hero">
                    {formatarMinutosEmHoras(estatisticas.mediaNoturnoDiariaMin)}
                    <span className="trend-card-unit">por noite</span>
                  </h2>
                </div>

                <div className="napper-trend-card">
                  <span className="trend-card-label">Despertares Noturnos</span>
                  <h2 className="trend-card-hero">
                    1 a 2
                    <span className="trend-card-unit">acordadas / noite</span>
                  </h2>
                  <p className="trend-card-sub">
                    Use o menu (+) &quot;Despertar Noturno&quot; para registrar mamadas ou trocas na madrugada.
                  </p>
                </div>
              </div>
            )}

            {/* ========================================================
                ABA 5: ALIMENTAÇÃO (Print 14)
                ======================================================== */}
            {abaAtiva === 'alimentacao' && (
              <div className="napper-tab-content">
                <div className="napper-trend-card">
                  <span className="trend-card-label">Média Diária</span>
                  <h2 className="trend-card-hero">
                    {estatisticas.mediaMamadasDia}
                    <span className="trend-card-unit">mamadas / dia</span>
                  </h2>
                  <p className="trend-card-sub">
                    Total registrado no período: <strong>{estatisticas.alimTotal} alimentações</strong>
                  </p>
                </div>

                {estatisticas.totalMl > 0 && (
                  <div className="napper-trend-card">
                    <span className="trend-card-label">Volume de Mamadeira</span>
                    <h2 className="trend-card-hero">
                      {estatisticas.totalMl}
                      <span className="trend-card-unit">ml no total</span>
                    </h2>
                  </div>
                )}
              </div>
            )}

            {/* ========================================================
                ABA 6: FRALDAS (Print 15)
                ======================================================== */}
            {abaAtiva === 'fraldas' && (
              <div className="napper-tab-content">
                <div className="napper-trend-card">
                  <span className="trend-card-label">Trocas Diárias</span>
                  <h2 className="trend-card-hero">
                    {estatisticas.mediaFraldasDia}
                    <span className="trend-card-unit">trocas / dia</span>
                  </h2>
                </div>

                <div className="napper-trend-card">
                  <span className="trend-card-label">Conteúdo das Fraldas</span>
                  <div className="napper-chips-grid-3" style={{ marginTop: '0.75rem' }}>
                    <div className="napper-mini-stat">
                      <span className="napper-mini-stat-num">{estatisticas.fraldasXixi}</span>
                      <span className="napper-mini-stat-label"> Xixi</span>
                    </div>
                    <div className="napper-mini-stat">
                      <span className="napper-mini-stat-num">{estatisticas.fraldasCoco}</span>
                      <span className="napper-mini-stat-label"> Cocô</span>
                    </div>
                    <div className="napper-mini-stat">
                      <span className="napper-mini-stat-num">{estatisticas.fraldasAmbos}</span>
                      <span className="napper-mini-stat-label"> Mista</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ========================================================
                ABA 7: HISTÓRICO DETALHADO (LISTA DE CARDS)
                ======================================================== */}
            {abaAtiva === 'registros' && (
              <div className="napper-tab-content">
                {/* Filtro rápido por tipo de registro com contador dinâmico */}
                <div className="historico-filter-chips">
                  {[
                    { id: 'todos', label: 'Todos', count: registrosSono.length + registrosAlim.length + registrosFralda.length + registrosMedidas.length + registrosConsultas.length + registrosTemperaturas.length + registrosMedicamentos.length },
                    { id: 'sono', label: ' Sono', count: registrosSono.length },
                    { id: 'alim', label: ' Alimentação', count: registrosAlim.length },
                    { id: 'fralda', label: ' Fraldas', count: registrosFralda.length },
                    { id: 'saude', label: ' Saúde & Febre', count: registrosTemperaturas.length + registrosMedicamentos.length },
                    { id: 'medida', label: ' Medidas', count: registrosMedidas.length },
                    { id: 'consulta', label: ' Consultas', count: registrosConsultas.length },
                  ].map((f) => (
                    <button
                      key={f.id}
                      className={`historico-filter-chip ${filtroCategoria === f.id ? 'active' : ''}`}
                      onClick={() => setFiltroCategoria(f.id as any)}
                    >
                      <span>{f.label}</span>
                      <span className="filter-count-badge">{f.count}</span>
                    </button>
                  ))}
                </div>

                {/* Linha do tempo agrupada por dia */}
                <div className="historico-timeline-wrap">
                  {gruposPorDia.length === 0 ? (
                    <div className="historico-vazio-card">
                      <span className="vazio-emoji"><ScrollText size={36} /></span>
                      <h4>Nenhuma atividade registrada</h4>
                      <p>Não encontramos registros para este filtro no período de {diasFiltro} dias.</p>
                    </div>
                  ) : (
                    gruposPorDia.map(([diaKey, grupo]) => (
                      <div key={diaKey} className="historico-day-group">
                        <div className="historico-day-header">
                          <span className="historico-day-title">
                             {grupo.diaFormatado}
                          </span>
                          <span className="historico-day-badge">
                            {grupo.eventos.length} {grupo.eventos.length === 1 ? 'atividade' : 'atividades'}
                          </span>
                        </div>

                        <div className="historico-cards-list">
                          {grupo.eventos.map((ev) => (
                            <motion.div
                              key={ev.id}
                              className={`historico-card-item ${ev.cardClass}`}
                              onClick={() => {
                                if (ev.categoria === 'medida') {
                                  setMedidaModalParaEditar(ev.registroOriginal)
                                } else if (ev.categoria === 'consulta') {
                                  setConsultaModalParaEditar(ev.registroOriginal)
                                } else if (ev.categoria === 'temperatura') {
                                  setTemperaturaModalParaEditar(ev.registroOriginal)
                                } else if (ev.categoria === 'medicamento') {
                                  setMedicamentoModalParaEditar(ev.registroOriginal)
                                } else {
                                  setModalConfig({ modo: 'editar', categoria: ev.categoria, registro: ev.registroOriginal })
                                }
                              }}
                              whileHover={{ scale: 1.01, y: -2 }}
                              whileTap={{ scale: 0.98 }}
                            >
                              <div className={`historico-card-icon-wrap ${ev.iconClass}`}>
                                {ev.categoria === 'sono' ? <Moon size={20} />
                                  : ev.categoria === 'amamentacao' ? <Milk size={20} />
                                  : ev.categoria === 'fralda' ? <Droplets size={20} />
                                  : ev.categoria === 'medida' ? <Ruler size={20} />
                                  : ev.categoria === 'temperatura' ? <Thermometer size={20} />
                                  : ev.categoria === 'medicamento' ? <Pill size={20} />
                                  : <Stethoscope size={20} />}
                              </div>

                              <div className="historico-card-body">
                                <div className="historico-card-top-row">
                                  <span className="historico-card-title">{ev.titulo}</span>
                                  {ev.tags.map((t, idx) => (
                                    <span key={idx} className="historico-card-tag">{t}</span>
                                  ))}
                                </div>

                                <div className="historico-card-time-row">
                                  <Clock size={13} className="historico-clock-icon" />
                                  <span>{ev.horarioFormatado}</span>
                                  {ev.autor && (
                                    <span
                                      className={`historico-card-autor-badge ${ev.ehVoce ? 'autor-badge-voce' : 'autor-badge-outro'}`}
                                      title={`Registrado por ${ev.autor}`}
                                    >
                                      <User size={10} />
                                      <span>{ev.autor}</span>
                                    </span>
                                  )}
                                </div>

                                {ev.subtitulo && ev.categoria === 'consulta' && (
                                  <p style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                                    {ev.subtitulo}
                                  </p>
                                )}

                                {ev.observacao && (
                                  <p className="historico-card-obs" title={ev.observacao}>
                                     &ldquo;{ev.observacao}&rdquo;
                                  </p>
                                )}

                                {ev.documentoUrl && (
                                  <button
                                    type="button"
                                    className="historico-doc-chip"
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      setDocumentoParaVisualizar({
                                        id: ev.registroOriginal?.documento_id || 'doc-consulta',
                                        bebe_id: bebeAtivo?.id || '',
                                        titulo: ev.titulo,
                                        categoria: ev.registroOriginal?.tipo === 'emergencia' ? 'atestado' : 'relatorio',
                                        data_documento: ev.horario.split('T')[0],
                                        medico_clinica: ev.registroOriginal?.medico_clinica || null,
                                        observacoes: ev.observacao || null,
                                        arquivo_url: ev.documentoUrl,
                                        arquivo_path: '',
                                        arquivo_nome: ev.documentoNome || 'documento',
                                        arquivo_tipo: ev.documentoTipo || null,
                                        criado_em: ev.horario,
                                      })
                                    }}
                                  >
                                    <Paperclip size={12} />
                                    <span>{ev.documentoNome || 'Ver documento anexado'}</span>
                                  </button>
                                )}
                              </div>

                              <div className="historico-card-right">
                                <span className={`historico-metric-pill ${ev.metricClass}`}>
                                  {ev.emAndamento && <span className="historico-ongoing-dot" />}
                                  {ev.duracaoStr}
                                </span>
                                <span className="historico-edit-indicator">
                                  <Pencil size={12} /> Editar
                                </span>
                              </div>
                            </motion.div>
                          ))}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        <div style={{ height: '5.5rem' }} />
      </div>

      {/* Modal de Edição de Registros Gerais (Sono, Mamada, Fralda) */}
      {modalConfig && (
        <RegistroModal
          config={modalConfig}
          onFechar={() => setModalConfig(null)}
          onSalvo={() => {
            setModalConfig(null)
            buscarDados()
            recarregarBebe()
          }}
        />
      )}

      {/* Modal de Edição de Medidas e Peso Passados */}
      <AnimatePresence>
        {medidaModalParaEditar && (
          <MedidaModal
            medidaEdicao={medidaModalParaEditar}
            onFechar={() => setMedidaModalParaEditar(null)}
            onSalvo={() => {
              setMedidaModalParaEditar(null)
              buscarDados()
              recarregarBebe()
            }}
          />
        )}
      </AnimatePresence>

      {/* Modal de Consulta Médica (Criar ou Editar) */}
      <AnimatePresence>
        {(consultaModalParaEditar || consultaModalCriarAberto) && (
          <ConsultaModal
            consultaEdicao={consultaModalParaEditar}
            onFechar={() => {
              setConsultaModalParaEditar(null)
              setConsultaModalCriarAberto(false)
            }}
            onSalvo={() => {
              setConsultaModalParaEditar(null)
              setConsultaModalCriarAberto(false)
              buscarDados()
              recarregarBebe()
            }}
          />
        )}
      </AnimatePresence>

      {/* Modal Visualizador de Documento Anexo */}
      {documentoParaVisualizar && (
        <DocumentoViewerModal
          documento={documentoParaVisualizar}
          onFechar={() => setDocumentoParaVisualizar(null)}
        />
      )}

      {/* Modal de Temperatura (Editar) */}
      <AnimatePresence>
        {temperaturaModalParaEditar && (
          <TemperaturaModal
            temperaturaEdicao={temperaturaModalParaEditar}
            onFechar={() => setTemperaturaModalParaEditar(null)}
            onSalvo={() => {
              setTemperaturaModalParaEditar(null)
              buscarDados()
              recarregarBebe()
            }}
          />
        )}
      </AnimatePresence>

      {/* Modal de Medicamento (Editar) */}
      <AnimatePresence>
        {medicamentoModalParaEditar && (
          <MedicamentoModal
            medicamentoEdicao={medicamentoModalParaEditar}
            onFechar={() => setMedicamentoModalParaEditar(null)}
            onSalvo={() => {
              setMedicamentoModalParaEditar(null)
              buscarDados()
              recarregarBebe()
            }}
          />
        )}
      </AnimatePresence>

      {/* Barra Inferior com Central FAB (+) */}
      <BottomNav />
    </div>
  )
}
