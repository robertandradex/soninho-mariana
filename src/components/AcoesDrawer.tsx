import { motion, AnimatePresence } from 'framer-motion'
import { X } from 'lucide-react'
import { registrarUsoAcao } from '../utils/frequenciaAcoes'

export type AcaoNapper =
  | 'acordou'
  | 'soneca'
  | 'noite'
  | 'despertar_noturno'
  | 'mamadeira'
  | 'amamentacao'
  | 'ordenha'
  | 'solidos'
  | 'fralda'
  | 'temperatura'
  | 'medicamento'
  | 'crescimento'
  | 'consulta'
  | 'lembrete'
  | 'documento'

interface AcoesDrawerProps {
  aberto: boolean
  onFechar: () => void
  onSelecionarAcao: (acao: AcaoNapper) => void
  dormindo: boolean
  tempoEstadoStr: string
}

interface ItemGrid {
  id: AcaoNapper
  titulo: string
  subtitulo?: string
  icone: string
  bg: string
  corBorda: string
  corTexto: string
}

export default function AcoesDrawer({
  aberto,
  onFechar,
  onSelecionarAcao,
  dormindo,
  tempoEstadoStr,
}: AcoesDrawerProps) {
  const ITENS: ItemGrid[] = [
    {
      id: 'acordou',
      titulo: 'Acordou',
      subtitulo: dormindo ? 'Finalizar sono' : tempoEstadoStr,
      icone: '☀️',
      bg: 'rgba(251, 191, 36, 0.12)',
      corBorda: 'rgba(251, 191, 36, 0.35)',
      corTexto: '#fbbf24',
    },
    {
      id: 'soneca',
      titulo: 'Soneca',
      subtitulo: 'Horário, duração ou agora',
      icone: '⛅',
      bg: 'rgba(167, 139, 250, 0.14)',
      corBorda: 'rgba(167, 139, 250, 0.4)',
      corTexto: '#c4b5fd',
    },
    {
      id: 'noite',
      titulo: 'Hora de dormir',
      subtitulo: 'Sono noturno completo',
      icone: '🌅',
      bg: 'rgba(249, 115, 22, 0.12)',
      corBorda: 'rgba(249, 115, 22, 0.35)',
      corTexto: '#fdba74',
    },
    {
      id: 'despertar_noturno',
      titulo: 'Despertar noturno',
      subtitulo: 'Acordada de madrugada',
      icone: '⛈️',
      bg: 'rgba(99, 102, 241, 0.14)',
      corBorda: 'rgba(99, 102, 241, 0.35)',
      corTexto: '#a5b4fc',
    },
    {
      id: 'mamadeira',
      titulo: 'Mamadeira',
      subtitulo: 'Fórmula ou materno',
      icone: '🍼',
      bg: 'rgba(56, 189, 248, 0.12)',
      corBorda: 'rgba(56, 189, 248, 0.35)',
      corTexto: '#7dd3fc',
    },
    {
      id: 'amamentacao',
      titulo: 'Amamentação',
      subtitulo: 'Peito esq. ou dir.',
      icone: '🤱',
      bg: 'rgba(52, 211, 153, 0.12)',
      corBorda: 'rgba(52, 211, 153, 0.35)',
      corTexto: '#6ee7b7',
    },
    {
      id: 'ordenha',
      titulo: 'Ordenha',
      subtitulo: 'Extração de leite',
      icone: '🥛',
      bg: 'rgba(129, 140, 248, 0.12)',
      corBorda: 'rgba(129, 140, 248, 0.35)',
      corTexto: '#a5b4fc',
    },
    {
      id: 'solidos',
      titulo: 'Sólidos',
      subtitulo: 'Papinha / comidinha',
      icone: '🥣',
      bg: 'rgba(251, 146, 60, 0.12)',
      corBorda: 'rgba(251, 146, 60, 0.35)',
      corTexto: '#fed7aa',
    },
    {
      id: 'fralda',
      titulo: 'Troca de fralda',
      subtitulo: 'Xixi, cocô ou mista',
      icone: '🩲',
      bg: 'rgba(244, 114, 182, 0.12)',
      corBorda: 'rgba(244, 114, 182, 0.35)',
      corTexto: '#fbcfe8',
    },
    {
      id: 'temperatura',
      titulo: 'Temperatura',
      subtitulo: 'Febre e medição',
      icone: '🌡️',
      bg: 'rgba(248, 113, 113, 0.12)',
      corBorda: 'rgba(248, 113, 113, 0.35)',
      corTexto: '#fca5a5',
    },
    {
      id: 'medicamento',
      titulo: 'Medicamento',
      subtitulo: 'Remédios e vitaminas',
      icone: '💊',
      bg: 'rgba(74, 222, 128, 0.12)',
      corBorda: 'rgba(74, 222, 128, 0.35)',
      corTexto: '#86efac',
    },
    {
      id: 'crescimento',
      titulo: 'Peso & Altura',
      subtitulo: 'Curva SBP/OMS',
      icone: '📏',
      bg: 'rgba(236, 72, 153, 0.12)',
      corBorda: 'rgba(236, 72, 153, 0.35)',
      corTexto: '#f472b6',
    },
    {
      id: 'consulta',
      titulo: 'Consulta Médica',
      subtitulo: 'Rotina ou emergência',
      icone: '🩺',
      bg: 'rgba(56, 189, 248, 0.12)',
      corBorda: 'rgba(56, 189, 248, 0.35)',
      corTexto: '#38bdf8',
    },
    {
      id: 'lembrete',
      titulo: 'Lembretes',
      subtitulo: 'Agendar rotina',
      icone: '⏰',
      bg: 'rgba(168, 85, 247, 0.12)',
      corBorda: 'rgba(168, 85, 247, 0.35)',
      corTexto: '#c084fc',
    },
    {
      id: 'documento',
      titulo: 'Exame / Doc',
      subtitulo: 'Upload de arquivo',
      icone: '📑',
      bg: 'rgba(59, 130, 246, 0.12)',
      corBorda: 'rgba(59, 130, 246, 0.35)',
      corTexto: '#60a5fa',
    },
  ]

  return (
    <AnimatePresence>
      {aberto && (
        <div className="napper-drawer-root">
          {/* Backdrop escuro com blur */}
          <motion.div
            className="napper-drawer-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onFechar}
          />

          {/* Sheet deslizante do rodapé */}
          <motion.div
            className="napper-drawer-sheet"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 300 }}
          >
            {/* Puxador táctil estilo iOS/Napper */}
            <div className="napper-drawer-drag-handle" />

            {/* Cabeçalho do Drawer */}
            <div className="napper-drawer-header">
              <div>
                <h3 className="napper-drawer-title">Registrar Atividade</h3>
                <p className="napper-drawer-subtitle">
                  O que a Mariana está fazendo agora?
                </p>
              </div>
              <button
                className="napper-drawer-close"
                onClick={onFechar}
                aria-label="Fechar menu"
              >
                <X size={20} />
              </button>
            </div>

            {/* Grid 3x4 das atividades (estilo Print 7 do Napper) */}
            <div className="napper-grid-acoes">
              {ITENS.map((item) => (
                <motion.button
                  key={item.id}
                  className="napper-acao-card"
                  style={{
                    backgroundColor: item.bg,
                    borderColor: item.corBorda,
                  }}
                  whileTap={{ scale: 0.94 }}
                  onClick={() => {
                    registrarUsoAcao(item.id)
                    onSelecionarAcao(item.id)
                    onFechar()
                  }}
                >
                  <div className="napper-acao-icon-box">
                    <span className="napper-acao-emoji">{item.icone}</span>
                  </div>
                  <span
                    className="napper-acao-title"
                    style={{ color: item.corTexto }}
                  >
                    {item.titulo}
                  </span>
                  {item.subtitulo && (
                    <span className="napper-acao-sub">{item.subtitulo}</span>
                  )}
                </motion.button>
              ))}
            </div>

            <div style={{ height: 'calc(env(safe-area-inset-bottom, 1rem) + 0.5rem)' }} />
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
