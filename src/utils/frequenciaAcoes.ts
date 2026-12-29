import type { NomeIcone } from '../components/Icone'

export interface InfoAcao {
  id: string
  titulo: string
  icone: NomeIcone
  bg: string
  corBorda: string
  corTexto: string
}

export const TODAS_ACOES: Record<string, InfoAcao> = {
  fralda: {
    id: 'fralda',
    titulo: 'Fralda',
    icone: 'drop',
    bg: '#2a251e',
    corBorda: '#40382c',
    corTexto: '#f3ede4',
  },
  amamentacao: {
    id: 'amamentacao',
    titulo: 'Mamada',
    icone: 'baby',
    bg: '#2a251e',
    corBorda: '#40382c',
    corTexto: '#f3ede4',
  },
  mamadeira: {
    id: 'mamadeira',
    titulo: 'Mamadeira',
    icone: 'drop',
    bg: '#2a251e',
    corBorda: '#40382c',
    corTexto: '#f3ede4',
  },
  soneca: {
    id: 'soneca',
    titulo: 'Soneca',
    icone: 'moon',
    bg: '#2a251e',
    corBorda: '#40382c',
    corTexto: '#f3ede4',
  },
  acordou: {
    id: 'acordou',
    titulo: 'Acordou',
    icone: 'sun',
    bg: '#2a251e',
    corBorda: '#40382c',
    corTexto: '#f3ede4',
  },
  ordenha: {
    id: 'ordenha',
    titulo: 'Ordenha',
    icone: 'drop',
    bg: '#2a251e',
    corBorda: '#40382c',
    corTexto: '#f3ede4',
  },
  crescimento: {
    id: 'crescimento',
    titulo: 'Peso & Altura',
    icone: 'chart-bar',
    bg: '#2a251e',
    corBorda: '#40382c',
    corTexto: '#f3ede4',
  },
  lembrete: {
    id: 'lembrete',
    titulo: 'Lembretes',
    icone: 'clock',
    bg: '#2a251e',
    corBorda: '#40382c',
    corTexto: '#f3ede4',
  },
  medicamento: {
    id: 'medicamento',
    titulo: 'Remédio',
    icone: 'pill',
    bg: '#2a251e',
    corBorda: '#40382c',
    corTexto: '#f3ede4',
  },
  noite: {
    id: 'noite',
    titulo: 'Hora de dormir',
    icone: 'moon',
    bg: '#2a251e',
    corBorda: '#40382c',
    corTexto: '#f3ede4',
  },
  despertar_noturno: {
    id: 'despertar_noturno',
    titulo: 'Despertar',
    icone: 'clock',
    bg: '#2a251e',
    corBorda: '#40382c',
    corTexto: '#f3ede4',
  },
  solidos: {
    id: 'solidos',
    titulo: 'Sólidos',
    icone: 'baby',
    bg: '#2a251e',
    corBorda: '#40382c',
    corTexto: '#f3ede4',
  },
  consulta: {
    id: 'consulta',
    titulo: 'Consulta',
    icone: 'calendar-dots',
    bg: '#2a251e',
    corBorda: '#40382c',
    corTexto: '#f3ede4',
  },
  documento: {
    id: 'documento',
    titulo: 'Documento',
    icone: 'calendar-dots',
    bg: '#2a251e',
    corBorda: '#40382c',
    corTexto: '#f3ede4',
  },
  temperatura: {
    id: 'temperatura',
    titulo: 'Temperatura',
    icone: 'thermometer',
    bg: '#2a251e',
    corBorda: '#40382c',
    corTexto: '#f3ede4',
  },
}

const STORAGE_KEY = 'mariana_frequencia_acoes'
// Ordem de recência dos botões usados (só ids de ação, nenhum dado do bebê)
const RECENTES_KEY = 'mariana_acoes_recentes'

export function registrarUsoAcao(idAcao: string): void {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const map: Record<string, number> = raw ? JSON.parse(raw) : {}
    map[idAcao] = (map[idAcao] || 0) + 1
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map))
    const recentesRaw = localStorage.getItem(RECENTES_KEY)
    const recentes: string[] = recentesRaw ? JSON.parse(recentesRaw) : []
    const novaOrdem = [idAcao, ...recentes.filter((id) => id !== idAcao)].slice(0, 12)
    localStorage.setItem(RECENTES_KEY, JSON.stringify(novaOrdem))
    window.dispatchEvent(new CustomEvent('mariana-frequencia-atualizada'))
  } catch (e) {
    console.error('Erro ao registrar frequencia de acao', e)
  }
}

export function obterMaisAcessadas(limite = 4): { acoes: InfoAcao[]; totalUsos: number } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const map: Record<string, number> = raw ? JSON.parse(raw) : {}
    const totalUsos = Object.values(map).reduce((acc, v) => acc + v, 0)

    const ordenadas = Object.entries(map)
      .sort((a, b) => b[1] - a[1])
      .map(([id]) => TODAS_ACOES[id])
      .filter(Boolean)

    return {
      acoes: ordenadas.slice(0, limite),
      totalUsos,
    }
  } catch {
    return { acoes: [], totalUsos: 0 }
  }
}

export function dispararAberturaAcao(idAcao: string): void {
  registrarUsoAcao(idAcao)
  window.dispatchEvent(new CustomEvent('mariana-abrir-acao', { detail: { acao: idAcao } }))
}

/**
 * Últimos botões utilizados, do mais recente para o mais antigo.
 * Sem recência gravada (primeiro uso desta versão), cai para os mais
 * frequentes já contados — a origem volta junto para o rótulo ser honesto.
 */
export function obterUltimasUtilizadas(
  limite = 4,
  excluir: string[] = []
): { acoes: InfoAcao[]; origem: 'recentes' | 'frequentes' | 'nenhuma' } {
  try {
    const raw = localStorage.getItem(RECENTES_KEY)
    const recentes: string[] = raw ? JSON.parse(raw) : []
    const daRecencia = recentes
      .filter((id) => !excluir.includes(id))
      .map((id) => TODAS_ACOES[id])
      .filter(Boolean)
    if (daRecencia.length > 0) return { acoes: daRecencia.slice(0, limite), origem: 'recentes' }

    const { acoes } = obterMaisAcessadas(12)
    const dasFrequentes = acoes.filter((a) => !excluir.includes(a.id))
    if (dasFrequentes.length > 0) return { acoes: dasFrequentes.slice(0, limite), origem: 'frequentes' }
    return { acoes: [], origem: 'nenhuma' }
  } catch {
    return { acoes: [], origem: 'nenhuma' }
  }
}
