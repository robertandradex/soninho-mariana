import { useState, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useBebe } from '../contexts/BebeContext'
import { Moon, Sun, Clock } from 'lucide-react'

export default function SleepButton() {
  const { sonoAtual, registrarDormiu, registrarAcordou, bebeAtivo } = useBebe()
  const [loading, setLoading] = useState(false)
  const [feedback, setFeedback] = useState('')
  const executandoRef = useRef(false) // guard síncrono anti-duplo-clique

  const dormindo = sonoAtual !== null

  const handlePress = async () => {
    // Guard síncrono: bloqueia antes mesmo do re-render
    if (executandoRef.current || loading) return
    executandoRef.current = true
    setLoading(true)
    setFeedback('')

    try {
      if (dormindo) {
        await registrarAcordou()
        setFeedback('Acordou! ☀️')
      } else {
        await registrarDormiu()
        setFeedback('Dormindo... 🌙')
      }
    } catch (err) {
      setFeedback('Erro ao registrar. Tente novamente.')
      console.error(err)
    } finally {
      executandoRef.current = false
      setLoading(false)
      setTimeout(() => setFeedback(''), 2500)
    }
  }

  return (
    <div className="sleep-button-wrapper">
      {/* Botão principal */}
      <motion.button
        id="btn-dormiu-acordou"
        className={`sleep-button ${dormindo ? 'sleep-button-acordar' : 'sleep-button-dormir'}`}
        onClick={handlePress}
        disabled={loading || !bebeAtivo}
        whileTap={{ scale: 0.93 }}
        whileHover={{ scale: 1.04 }}
        aria-label={dormindo ? 'Registrar que o bebê acordou' : 'Registrar que o bebê dormiu'}
      >
        {/* Pulso de fundo quando dormindo */}
        {dormindo && (
          <>
            <motion.span
              className="sleep-button-pulse"
              animate={{ scale: [1, 1.4, 1], opacity: [0.4, 0, 0.4] }}
              transition={{ duration: 2.5, repeat: Infinity, ease: 'easeInOut' }}
            />
            <motion.span
              className="sleep-button-pulse sleep-button-pulse-2"
              animate={{ scale: [1, 1.6, 1], opacity: [0.2, 0, 0.2] }}
              transition={{ duration: 2.5, repeat: Infinity, ease: 'easeInOut', delay: 0.8 }}
            />
          </>
        )}

        {loading ? (
          <span className="auth-spinner sleep-button-spinner" />
        ) : dormindo ? (
          <>
            <Sun size={32} />
            <span>Bebê acordou</span>
          </>
        ) : (
          <>
            <Moon size={32} />
            <span>Bebê dormiu</span>
          </>
        )}
      </motion.button>

      {/* Estado atual */}
      <p className="sleep-button-status">
        {dormindo
          ? `Dormindo desde ${new Date(sonoAtual!.inicio).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
          : 'Acordada agora'}
      </p>

      {/* Atalho para registrar retroativo ou ajustar horário caso tenha esquecido */}
      <button
        type="button"
        className="sleep-button-manual-link"
        onClick={() => {
          if (dormindo && sonoAtual) {
            window.dispatchEvent(
              new CustomEvent('mariana-abrir-acao', {
                detail: { acao: 'sono-ajustar' },
              })
            )
          } else {
            window.dispatchEvent(
              new CustomEvent('mariana-abrir-acao', {
                detail: { acao: 'soneca' },
              })
            )
          }
        }}
        title="Definir horário de início ou término manualmente"
      >
        <Clock size={13} style={{ marginRight: '5px', verticalAlign: '-1px' }} />
        {dormindo
          ? 'Ajustar horário deste sono'
          : 'Esqueceu de marcar? Registrar horário passado'}
      </button>

      {/* Toast de feedback */}
      <AnimatePresence>
        {feedback && (
          <motion.div
            className="sleep-button-toast"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            role="status"
          >
            {feedback}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
