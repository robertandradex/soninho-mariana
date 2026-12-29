import { motion, AnimatePresence } from 'framer-motion'
import Icone, { type NomeIcone } from './Icone'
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
  icone: NomeIcone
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
      icone: 'sun',
      bg: '#211d18',
      corBorda: '#40382c',
      corTexto: '#f3ede4',
    },
    {
      id: 'soneca',
      titulo: 'Soneca',
      subtitulo: 'Horário, duração ou agora',
      icone: 'moon',
      bg: '#211d18',
      corBorda: '#40382c',
      corTexto: '#f3ede4',
    },
    {
      id: 'noite',
      titulo: 'Hora de dormir',
      subtitulo: 'Sono noturno completo',
      icone: 'moon',
      bg: '#211d18',
      corBorda: '#40382c',
      corTexto: '#f3ede4',
    },
    {
      id: 'despertar_noturno',
      titulo: 'Despertar noturno',
      subtitulo: 'Acordada de madrugada',
      icone: 'clock',
      bg: '#211d18',
      corBorda: '#40382c',
      corTexto: '#f3ede4',
    },
    {
      id: 'mamadeira',
      titulo: 'Mamadeira',
      subtitulo: 'Fórmula ou materno',
      icone: 'drop',
      bg: '#211d18',
      corBorda: '#40382c',
      corTexto: '#f3ede4',
    },
    {
      id: 'amamentacao',
      titulo: 'Amamentação',
      subtitulo: 'Peito esq. ou dir.',
      icone: 'baby',
      bg: '#211d18',
      corBorda: '#40382c',
      corTexto: '#f3ede4',
    },
    {
      id: 'ordenha',
      titulo: 'Ordenha',
      subtitulo: 'Extração de leite',
      icone: 'drop',
      bg: '#211d18',
      corBorda: '#40382c',
      corTexto: '#f3ede4',
    },
    {
      id: 'solidos',
      titulo: 'Sólidos',
      subtitulo: 'Papinha / comidinha',
      icone: 'baby',
      bg: '#211d18',
      corBorda: '#40382c',
      corTexto: '#f3ede4',
    },
    {
      id: 'fralda',
      titulo: 'Troca de fralda',
      subtitulo: 'Xixi, cocô ou mista',
      icone: 'baby',
      bg: '#211d18',
      corBorda: '#40382c',
      corTexto: '#f3ede4',
    },
    {
      id: 'temperatura',
      titulo: 'Temperatura',
      subtitulo: 'Febre e medição',
      icone: 'thermometer',
      bg: '#211d18',
      corBorda: '#40382c',
      corTexto: '#f3ede4',
    },
    {
      id: 'medicamento',
      titulo: 'Medicamento',
      subtitulo: 'Remédios e vitaminas',
      icone: 'pill',
      bg: '#211d18',
      corBorda: '#40382c',
      corTexto: '#f3ede4',
    },
    {
      id: 'crescimento',
      titulo: 'Peso & Altura',
      subtitulo: 'Curva SBP/OMS',
      icone: 'chart-bar',
      bg: '#211d18',
      corBorda: '#40382c',
      corTexto: '#f3ede4',
    },
    {
      id: 'consulta',
      titulo: 'Consulta Médica',
      subtitulo: 'Rotina ou emergência',
      icone: 'calendar-dots',
      bg: '#211d18',
      corBorda: '#40382c',
      corTexto: '#f3ede4',
    },
    {
      id: 'lembrete',
      titulo: 'Lembretes',
      subtitulo: 'Agendar rotina',
      icone: 'clock',
      bg: '#211d18',
      corBorda: '#40382c',
      corTexto: '#f3ede4',
    },
    {
      id: 'documento',
      titulo: 'Exame / Doc',
      subtitulo: 'Upload de arquivo',
      icone: 'calendar-dots',
      bg: '#211d18',
      corBorda: '#40382c',
      corTexto: '#f3ede4',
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
                <Icone nome="x" tamanho={22} />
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
                    <Icone nome={item.icone} tamanho={26} />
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
