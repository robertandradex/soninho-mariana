import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { CalendarClock, Sparkles, ChartLine, CalendarRange } from 'lucide-react'
import BottomNav from '../components/BottomNav'
import SaltosPage from './SaltosPage'
import PadroesSono from '../components/PadroesSono'
import RelatorioSemanal from '../components/RelatorioSemanal'
import PrevisoesInsights from '../components/PrevisoesInsights'

type Aba = 'previsoes' | 'semanas_magicas' | 'padroes' | 'semana'

const ABAS: { id: Aba; label: string; Icone: typeof CalendarClock }[] = [
  { id: 'previsoes', label: 'Previsões', Icone: CalendarClock },
  { id: 'semanas_magicas', label: 'Semanas Mágicas', Icone: Sparkles },
  { id: 'padroes', label: 'Padrões de Sono', Icone: ChartLine },
  { id: 'semana', label: 'Relatório Semanal', Icone: CalendarRange },
]

export default function InsightsPage() {
  const [aba, setAba] = useState<Aba>('previsoes')

  return (
    <div className="app-shell napper-app-shell">
      <div className="page-content napper-home">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
        >
          <div className="napper-trends-header" style={{ marginBottom: '1rem' }}>
            <h1 className="napper-trends-title">Insights</h1>
            <p className="napper-trends-desc">
              Previsões do dia, saltos de desenvolvimento e padrões de sono
            </p>
          </div>

          <div className="napper-tabs-scroll" style={{ marginBottom: '1.25rem' }} role="tablist">
            {ABAS.map(({ id, label, Icone }) => (
              <button
                key={id}
                id={`btn-insights-${id}`}
                role="tab"
                aria-selected={aba === id}
                className={`napper-tab-pill ${aba === id ? 'napper-tab-pill-ativo' : ''}`}
                onClick={() => setAba(id)}
              >
                <span className="napper-tab-ico">
                  <Icone size={18} />
                </span>
                <span>{label}</span>
              </button>
            ))}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={aba}
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.18 }}
            >
              {aba === 'previsoes' ? (
                <PrevisoesInsights />
              ) : aba === 'semanas_magicas' ? (
                <SaltosPage />
              ) : aba === 'semana' ? (
                <RelatorioSemanal />
              ) : (
                <PadroesSono />
              )}
            </motion.div>
          </AnimatePresence>
        </motion.div>
        <div style={{ height: '5.5rem' }} />
      </div>

      <BottomNav />
    </div>
  )
}
