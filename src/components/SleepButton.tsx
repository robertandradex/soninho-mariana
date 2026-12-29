import { useState, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useBebe } from '../contexts/BebeContext'
import Icone from './Icone'

export default function SleepButton() {
  const { sonoAtual, registrarDormiu, registrarAcordou, bebeAtivo } = useBebe()
  const [loading, setLoading] = useState(false)
  const [feedback, setFeedback] = useState('')
  // Erro persistente: não some sozinho e o "Tentar de novo" repete a MESMA
  // ação que falhou (dormiu ou acordou), mesmo se o estado já tiver mudado.
  const [erro, setErro] = useState<{ acao: 'dormiu' | 'acordou' } | null>(null)
  const executandoRef = useRef(false) // guard síncrono anti-duplo-clique

  const dormindo = sonoAtual !== null

  const executar = async (acao: 'dormiu' | 'acordou') => {
    // Guard síncrono: bloqueia antes mesmo do re-render
    if (executandoRef.current || loading) return
    executandoRef.current = true
    setLoading(true)
    setFeedback('')
    setErro(null)

    try {
      if (acao === 'acordou') {
        await registrarAcordou()
        setFeedback('Acordou agora — salvo')
      } else {
        await registrarDormiu()
        setFeedback('Dormiu agora — salvo')
      }
      setTimeout(() => setFeedback(''), 3500)
    } catch (err) {
      console.error(err)
      setErro({ acao })
    } finally {
      executandoRef.current = false
      setLoading(false)
    }
  }

  const handlePress = () => executar(dormindo ? 'acordou' : 'dormiu')

  return (
    <div className="sleep-button-wrapper">
      {/* Botão principal: faixa larga tocável com uma mão */}
      <motion.button
        id="btn-dormiu-acordou"
        className={`sleep-button ${dormindo ? 'sleep-button-acordar' : 'sleep-button-dormir'}`}
        onClick={handlePress}
        disabled={loading || !bebeAtivo}
        whileTap={{ scale: 0.98 }}
        aria-label={dormindo ? 'Registrar que o bebê acordou agora' : 'Registrar que o bebê dormiu agora'}
      >
        {loading ? (
          <>
            <span className="auth-spinner sleep-button-spinner" />
            <span>Salvando…</span>
          </>
        ) : dormindo ? (
          <>
            <Icone nome="sun" tamanho={30} />
            <span>Acordou agora</span>
          </>
        ) : (
          <>
            <Icone nome="moon" tamanho={30} />
            <span>Dormiu agora</span>
          </>
        )}
      </motion.button>

      {/* Estado atual */}
      <p className="sleep-button-status">
        {dormindo
          ? `Dormindo desde ${new Date(sonoAtual!.inicio).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', hour12: false })}`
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
        <Icone nome="clock" tamanho={18} />
        {dormindo
          ? 'Ajustar horário deste sono'
          : 'Esqueceu de marcar? Registrar horário passado'}
      </button>

      {/* Toast de sucesso (sem emoji) */}
      <AnimatePresence>
        {feedback && (
          <motion.div
            className="sleep-button-toast"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            role="status"
          >
            <Icone nome="check" tamanho={20} />
            {feedback}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Falha persistente: fica na tela até tentar de novo dar certo.
          Pendente nunca finge sincronizado. */}
      {erro && (
        <div className="rm-toast-erro" role="alert">
          <p>
            Não foi possível salvar que ela {erro.acao === 'dormiu' ? 'dormiu' : 'acordou'}.
            O registro ainda não foi sincronizado.
          </p>
          <button
            type="button"
            className="rm-btn-tentar"
            onClick={() => executar(erro.acao)}
            disabled={loading}
          >
            <Icone nome="arrow-counter-clockwise" tamanho={20} />
            Tentar de novo
          </button>
        </div>
      )}
    </div>
  )
}
