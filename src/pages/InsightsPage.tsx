import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import BottomNav from '../components/BottomNav'
import SaltosPage from './SaltosPage'
import PadroesSono from '../components/PadroesSono'
import RelatorioSemanal from '../components/RelatorioSemanal'

type Aba = 'semanas_magicas' | 'padroes' | 'semana'

export default function InsightsPage() {
  const [aba, setAba] = useState<Aba>('semanas_magicas')

  return (
    <div className="app-shell napper-app-shell">
      <div className="page-content napper-home">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
          {/* Header das Semanas Mágicas */}
          <div className="napper-trends-header" style={{ marginBottom: '1rem' }}>
            <h1 className="napper-trends-title">As Semanas Mágicas ✨</h1>
            <p className="napper-trends-desc">
              Saltos de desenvolvimento, marcos e o que esperar do sono da Mariana
            </p>
          </div>

          {/* Abas Deslizantes Estilo Napper */}
          <div className="napper-tabs-scroll" style={{ marginBottom: '1.25rem' }}>
            {[
              { id: 'semanas_magicas', label: 'Semanas Mágicas', icon: '✨' },
              { id: 'padroes', label: 'Padrões de Sono', icon: '📈' },
              { id: 'semana', label: 'Relatório Semanal', icon: '📅' },
            ].map((a) => (
              <button
                key={a.id}
                id={`btn-insights-${a.id}`}
                className={`napper-tab-pill ${aba === a.id ? 'napper-tab-pill-ativo' : ''}`}
                onClick={() => setAba(a.id as Aba)}
              >
                <span className="napper-tab-ico">{a.icon}</span>
                <span>{a.label}</span>
              </button>
            ))}
          </div>

          {/* Conteúdo Dinâmico */}
          <AnimatePresence mode="wait">
            <motion.div
              key={aba}
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.2 }}
            >
              {aba === 'semanas_magicas' ? (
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
