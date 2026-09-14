export interface InfoAcao {
  id: string
  titulo: string
  icone: string
  bg: string
  corBorda: string
  corTexto: string
}

export const TODAS_ACOES: Record<string, InfoAcao> = {
  fralda: {
    id: 'fralda',
    titulo: 'Troca de Fralda',
    icone: '🩲',
    bg: 'rgba(244, 114, 182, 0.14)',
    corBorda: 'rgba(244, 114, 182, 0.4)',
    corTexto: '#fbcfe8',
  },
  amamentacao: {
    id: 'amamentacao',
    titulo: 'Amamentação',
    icone: '🤱',
    bg: 'rgba(52, 211, 153, 0.14)',
    corBorda: 'rgba(52, 211, 153, 0.4)',
    corTexto: '#6ee7b7',
  },
  mamadeira: {
    id: 'mamadeira',
    titulo: 'Mamadeira',
    icone: '🍼',
    bg: 'rgba(56, 189, 248, 0.14)',
    corBorda: 'rgba(56, 189, 248, 0.4)',
    corTexto: '#7dd3fc',
  },
  soneca: {
    id: 'soneca',
    titulo: 'Soneca',
    icone: '⛅',
    bg: 'rgba(167, 139, 250, 0.14)',
    corBorda: 'rgba(167, 139, 250, 0.4)',
    corTexto: '#c4b5fd',
  },
  acordou: {
    id: 'acordou',
    titulo: 'Acordou',
    icone: '☀️',
    bg: 'rgba(251, 191, 36, 0.14)',
    corBorda: 'rgba(251, 191, 36, 0.4)',
    corTexto: '#fbbf24',
  },
  ordenha: {
    id: 'ordenha',
    titulo: 'Ordenha',
    icone: '🥛',
    bg: 'rgba(129, 140, 248, 0.14)',
    corBorda: 'rgba(129, 140, 248, 0.4)',
    corTexto: '#a5b4fc',
  },
  crescimento: {
    id: 'crescimento',
    titulo: 'Peso & Altura',
    icone: '📏',
    bg: 'rgba(236, 72, 153, 0.14)',
    corBorda: 'rgba(236, 72, 153, 0.4)',
    corTexto: '#f472b6',
  },
  lembrete: {
    id: 'lembrete',
    titulo: 'Lembretes',
    icone: '⏰',
    bg: 'rgba(168, 85, 247, 0.14)',
    corBorda: 'rgba(168, 85, 247, 0.4)',
    corTexto: '#c084fc',
  },
  medicamento: {
    id: 'medicamento',
    titulo: 'Medicamento',
    icone: '💊',
    bg: 'rgba(74, 222, 128, 0.14)',
    corBorda: 'rgba(74, 222, 128, 0.4)',
    corTexto: '#86efac',
  },
  temperatura: {
    id: 'temperatura',
    titulo: 'Temperatura',
    icone: '🌡️',
    bg: 'rgba(248, 113, 113, 0.14)',
    corBorda: 'rgba(248, 113, 113, 0.4)',
    corTexto: '#fca5a5',
  },
}

const STORAGE_KEY = 'mariana_frequencia_acoes'

export function registrarUsoAcao(idAcao: string): void {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const map: Record<string, number> = raw ? JSON.parse(raw) : {}
    map[idAcao] = (map[idAcao] || 0) + 1
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map))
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
