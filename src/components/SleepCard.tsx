import { useEffect, useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { supabase } from '../lib/supabase'
import { useBebe } from '../contexts/BebeContext'
import type { EventoTimeline, RespostaPrever } from '../types'
import { RefreshCw, Moon, Sun, Clock, Star } from 'lucide-react'

export default function SleepCard() {
  const { bebeAtivo, previsaoVersion } = useBebe()
  const [timeline, setTimeline] = useState<EventoTimeline[]>([])
  const [idadeSemanas, setIdadeSemanas] = useState<number>(0)
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState('')

  const carregarPrevisao = useCallback(async () => {
    if (!bebeAtivo) return
    setLoading(true)
    setErro('')

    try {
      const { data, error } = await supabase.functions.invoke<RespostaPrever>('motor-sono', {
        body: { acao: 'prever', bebe_id: bebeAtivo.id },
      })

      if (error) throw error
      if (data) {
        setTimeline(data.timeline)
        setIdadeSemanas(data.idadeSemanas)
      }
    } catch (err: unknown) {
      console.error('motor-sono prever:', err)
      setErro('Não foi possível carregar a previsão.')
    } finally {
      setLoading(false)
    }
  }, [bebeAtivo])

  // Recarrega sempre que previsaoVersion muda (disparado pelo BebeContext após cada ação)
  // Isso garante que o card se atualiza automaticamente após o botão de dormiu/acordou
  useEffect(() => {
    carregarPrevisao()
  }, [carregarPrevisao, previsaoVersion])

  // Próxima soneca prevista
  const proximaSoneca = timeline.find(
    (e): e is Extract<EventoTimeline, { evento: 'soneca' }> => e.evento === 'soneca',
  )

  const horaDormir = timeline.find(
    (e): e is Extract<EventoTimeline, { evento: 'hora_de_dormir_prevista' }> =>
      e.evento === 'hora_de_dormir_prevista',
  )

  const mesesIdade = Math.floor(idadeSemanas / 4.33)

  return (
    <div className="sleep-card">
      {/* Header */}
      <div className="sleep-card-header">
        <div>
          <p className="sleep-card-label">Próxima soneca</p>
          <p className="sleep-card-sub">
            {bebeAtivo?.nome} · {mesesIdade > 0 ? `${mesesIdade} meses` : `${Math.round(idadeSemanas)} semanas`}
          </p>
        </div>
        <button
          id="btn-refresh-previsao"
          onClick={carregarPrevisao}
          className="sleep-card-refresh"
          aria-label="Atualizar previsão"
          disabled={loading}
        >
          <RefreshCw size={16} className={loading ? 'spinning' : ''} />
        </button>
      </div>

      <AnimatePresence mode="wait">
        {loading ? (
          <motion.div
            key="loading"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="sleep-card-loading"
          >
            <div className="sleep-card-pulse" />
            <div className="sleep-card-pulse sleep-card-pulse-2" />
          </motion.div>
        ) : erro ? (
          <motion.div key="erro" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="sleep-card-erro">
            <p>{erro}</p>
            <button onClick={carregarPrevisao} className="sleep-card-retry">Tentar novamente</button>
          </motion.div>
        ) : proximaSoneca ? (
          <motion.div
            key="previsao"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="sleep-card-previsao"
          >
            {/* Horário em destaque */}
            <div className="sleep-card-horario-destaque">
              <Moon className="sleep-card-moon" />
              <span className="sleep-card-hora">{proximaSoneca.horaInicioPrevista}</span>
            </div>

            <p className="sleep-card-duracao">
              ~{proximaSoneca.duracaoPrevistaMin} min de soneca
            </p>

            {/* Badge de confiança */}
            <div className={`sleep-card-confianca sleep-card-confianca-${proximaSoneca.fonte}`}>
              <Star size={12} />
              <span>
                {proximaSoneca.confiancaPercentual}% confiança
                {proximaSoneca.fonte === 'tabela_padrao' && ' · padrão por idade'}
                {proximaSoneca.fonte === 'misto' && ' · aprendendo'}
                {proximaSoneca.fonte === 'padrao_pessoal' && ' · personalizado!'}
              </span>
            </div>

            {/* Mini-timeline do dia */}
            <div className="sleep-card-timeline">
              {timeline.slice(0, 6).map((evento, i) => (
                <div key={i} className="sleep-card-timeline-item">
                  {evento.evento === 'acordou' && (
                    <>
                      <Sun size={12} className="sleep-card-timeline-icon acordou" />
                      <span className="sleep-card-timeline-hora">{evento.hora}</span>
                      <span className="sleep-card-timeline-label">Acordou</span>
                    </>
                  )}
                  {evento.evento === 'soneca' && (
                    <>
                      <Moon size={12} className="sleep-card-timeline-icon soneca" />
                      <span className="sleep-card-timeline-hora">{evento.horaInicioPrevista}</span>
                      <span className="sleep-card-timeline-label">Soneca ~{evento.duracaoPrevistaMin}min</span>
                    </>
                  )}
                  {evento.evento === 'hora_de_dormir_prevista' && (
                    <>
                      <Moon size={12} className="sleep-card-timeline-icon dormir" />
                      <span className="sleep-card-timeline-hora">{evento.hora}</span>
                      <span className="sleep-card-timeline-label">Hora de dormir</span>
                    </>
                  )}
                </div>
              ))}
            </div>
          </motion.div>
        ) : (
          <motion.div key="vazio" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="sleep-card-vazio">
            <Clock size={32} />
            <p>Registre quando {bebeAtivo?.nome} acordou para ver a previsão.</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Hora de dormir à noite */}
      {horaDormir && !loading && (
        <div className="sleep-card-horario-noite">
          <Moon size={14} />
          <span>Hora de dormir prevista: <strong>{horaDormir.hora}</strong></span>
        </div>
      )}
    </div>
  )
}
