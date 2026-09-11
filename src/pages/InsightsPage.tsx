import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import BottomNav from '../components/BottomNav'
import SaltosPage from './SaltosPage'
import PadroesSono from '../components/PadroesSono'
import RelatorioSemanal from '../components/RelatorioSemanal'

type Aba = 'desenvolvimento' | 'padroes' | 'semana'

export default function InsightsPage() {
  const [aba, setAba] = useState<Aba>('desenvolvimento')

  return (
    <div className="app-shell">
      <div className="page-content">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>

          <h1 className="page-titulo">Insights</h1>

          {/* Abas */}
          <div className="historico-abas historico-abas-scroll" style={{ marginBottom: '1.25rem' }}>
            {([
              { id: 'desenvolvimento', label: '🌱 Desenvolvimento' },
              { id: 'padroes',        label: '📊 Padrões de Sono' },
              { id: 'semana',         label: '📅 Semana' },
            ] as { id: Aba; label: string }[]).map((a) => (
              <button
                key={a.id}
                id={`btn-insights-${a.id}`}
                className={`historico-aba-btn ${aba === a.id ? 'historico-aba-ativa' : ''}`}
                onClick={() => setAba(a.id)}
              >
                {a.label}
              </button>
            ))}
          </div>

          {/* Conteúdo */}
          <AnimatePresence mode="wait">
            <motion.div
              key={aba}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2 }}
            >
              {aba === 'desenvolvimento' ? (
                <SaltosPage />
              ) : aba === 'semana' ? (
                <RelatorioSemanal />
              ) : (
                <PadroesSono />
              )}
            </motion.div>
          </AnimatePresence>

        </motion.div>
      </div>
      <BottomNav />
    </div>
  )
}
