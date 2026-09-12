import { useEffect, useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { supabase } from '../lib/supabase'
import { useBebe } from '../contexts/BebeContext'
import { useAuth } from '../contexts/AuthContext'
import type { EventoTimeline, RespostaPrever } from '../types'
import CircadianClock from '../components/CircadianClock'
import SleepButton from '../components/SleepButton'
import QuickCards from '../components/QuickCards'
import BottomNav from '../components/BottomNav'
import { useNotificacoes } from '../hooks/useNotificacoes'
import { usePushSubscription } from '../hooks/usePushSubscription'
import { Moon, Sun, Clock, Bell } from 'lucide-react'

function tempoDecorrido(isoInicio: string): string {
  const diff = Math.floor((Date.now() - new Date(isoInicio).getTime()) / 60_000)
  if (diff < 1) return 'agora mesmo'
  if (diff < 60) return `${diff} min`
  const h = Math.floor(diff / 60), m = diff % 60
  return m > 0 ? `${h}h ${m}min` : `${h}h`
}

export default function HomePage() {
  const { bebeAtivo, sonoAtual, previsaoVersion, carregandoBebe, realtimeConectado } = useBebe()
  const { perfil, user } = useAuth()
  const { permissao, pedirPermissao, agendarSoneca } = useNotificacoes()

  // Subscreve ao Web Push quando permissão for granted
  usePushSubscription({ bebeId: bebeAtivo?.id, userId: user?.id })
  const [timeline, setTimeline] = useState<EventoTimeline[]>([])
  const [loadingPrevisao, setLoadingPrevisao] = useState(true)
  const [tick, setTick] = useState(0)

  // Atualiza o contador de tempo a cada minuto
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 60_000)
    return () => clearInterval(id)
  }, [])

  const carregarPrevisao = useCallback(async () => {
    if (!bebeAtivo) return
    setLoadingPrevisao(true)
    try {
      const { data } = await supabase.functions.invoke<RespostaPrever>('motor-sono', {
        body: { acao: 'prever', bebe_id: bebeAtivo.id },
      })
      if (data) {
        setTimeline(data.timeline)
        // Agenda notificações sempre que a previsão atualizar
        if (bebeAtivo) agendarSoneca(data.timeline, bebeAtivo.nome)
      }
    } catch { /* silencioso */ }
    finally { setLoadingPrevisao(false) }
  }, [bebeAtivo])

  useEffect(() => { carregarPrevisao() }, [carregarPrevisao, previsaoVersion])

  // Próxima soneca
  const proximaSoneca = timeline.find(
    (e): e is Extract<EventoTimeline, { evento: 'soneca' }> => e.evento === 'soneca'
  )
  const horaDormir = timeline.find(
    (e): e is Extract<EventoTimeline, { evento: 'hora_de_dormir_prevista' }> =>
      e.evento === 'hora_de_dormir_prevista'
  )

  const nome = perfil?.nome?.split(' ')[0] ?? ''
  const dormindo = !!sonoAtual

  // Mostra banner de notificação apenas se ainda não foi respondido
  const mostrarBannerNotif = permissao === 'default'

  return (
    <div className="app-shell">
      <div className="home-v2">

        {/* ── Header compacto */}
        <motion.header
          className="home-v2-header"
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
          <div>
            <p className="home-v2-saudacao">Olá{nome ? `, ${nome}` : ''}! 👋</p>
            <h1 className="home-v2-titulo">
              {carregandoBebe ? '...' : bebeAtivo?.nome ?? 'Bem-vinda'}
            </h1>
          </div>
          <div style={{ display:'flex', alignItems:'center', gap:'0.5rem' }}>
            {realtimeConectado && (
              <span className="rt-live-dot" title="Sincronizado em tempo real">
                <span className="rt-live-pulse"/>
                LIVE
              </span>
            )}
            <div className="home-avatar"><span>👶</span></div>
          </div>
        </motion.header>

        {/* ── Banner de notificações */}
        <AnimatePresence>
          {mostrarBannerNotif && (
            <motion.button
              id="btn-ativar-notificacoes"
              className="notif-banner"
              onClick={pedirPermissao}
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.3 }}
            >
              <Bell size={15} className="notif-banner-icon" />
              <span>Ativar avisos de soneca</span>
              <span className="notif-banner-cta">Ativar</span>
            </motion.button>
          )}
          {permissao === 'granted' && (
            <motion.div className="notif-ok"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              key="ok">
              <Bell size={13} /> Notificações ativas
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Relógio circadiano */}
        <motion.div
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.1 }}
        >
          <CircadianClock timeline={timeline} sonoAtual={sonoAtual} />
        </motion.div>

        {/* ── Card de estado atual */}
        <motion.div
          className="home-v2-estado"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.2 }}
        >
          <AnimatePresence mode="wait">
            {dormindo && sonoAtual ? (
              <motion.div key="dormindo"
                className="home-v2-estado-inner home-v2-dormindo"
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              >
                <div className="home-v2-estado-left">
                  <Moon size={16} className="home-v2-estado-icon" />
                  <div>
                    <p className="home-v2-estado-titulo">Dormindo</p>
                    <p className="home-v2-estado-sub">
                      há <strong>{tempoDecorrido(sonoAtual.inicio)}</strong>
                      {tick > -1 /* força re-render */ && null}
                    </p>
                  </div>
                </div>
                {proximaSoneca && (
                  <div className="home-v2-prox">
                    <p className="home-v2-prox-label">Acorda ~</p>
                    <p className="home-v2-prox-hora">
                      {(() => {
                        const [h, m] = proximaSoneca.horaInicioPrevista.split(':').map(Number)
                        const fim = new Date()
                        fim.setHours(h, m + proximaSoneca.duracaoPrevistaMin)
                        return fim.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
                      })()}
                    </p>
                  </div>
                )}
              </motion.div>
            ) : (
              <motion.div key="acordada"
                className="home-v2-estado-inner home-v2-acordada"
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              >
                <div className="home-v2-estado-left">
                  <Sun size={16} className="home-v2-estado-icon" />
                  <div>
                    <p className="home-v2-estado-titulo">Acordada</p>
                    {sonoAtual === null && !carregandoBebe && (
                      <p className="home-v2-estado-sub">registre quando dormiu</p>
                    )}
                  </div>
                </div>
                {proximaSoneca && !loadingPrevisao && (
                  <div className="home-v2-prox">
                    <p className="home-v2-prox-label">Próx. soneca</p>
                    <p className="home-v2-prox-hora">{proximaSoneca.horaInicioPrevista}</p>
                    <p className="home-v2-prox-dur">~{proximaSoneca.duracaoPrevistaMin}min</p>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        {/* ── Mini-timeline de hoje */}
        {timeline.length > 0 && !loadingPrevisao && (
          <motion.div
            className="home-v2-timeline"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.35 }}
          >
            {timeline.slice(0, 5).map((ev, i) => (
              <div key={i} className="home-v2-tl-item">
                {ev.evento === 'acordou' && (
                  <><Sun size={11} className="tl-icon-sun" />
                    <span className="tl-hora">{ev.hora}</span>
                    <span className="tl-label">Acordou</span></>
                )}
                {ev.evento === 'soneca' && (
                  <><Moon size={11} className="tl-icon-moon" />
                    <span className="tl-hora">{ev.horaInicioPrevista}</span>
                    <span className="tl-label">Soneca ~{ev.duracaoPrevistaMin}min</span></>
                )}
                {ev.evento === 'hora_de_dormir_prevista' && (
                  <><Moon size={11} className="tl-icon-bed" />
                    <span className="tl-hora">{ev.hora}</span>
                    <span className="tl-label">Hora de dormir</span></>
                )}
              </div>
            ))}
            {horaDormir && (
              <div className="home-v2-dormir-noite">
                <Clock size={12} />
                Hora de dormir: <strong>{horaDormir.hora}</strong>
              </div>
            )}
          </motion.div>
        )}

        {/* ── Botão dormiu/acordou */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.3 }}
        >
          <SleepButton />
        </motion.div>

        {/* ── QuickCards */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.4 }}
        >
          <p className="home-section-label">Registro rápido</p>
          <QuickCards />
        </motion.div>

        <div style={{ height: '1rem' }} />
      </div>
      <BottomNav />
    </div>
  )
}

