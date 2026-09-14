import { useEffect, useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { supabase } from '../lib/supabase'
import { useBebe } from '../contexts/BebeContext'
import { useAuth } from '../contexts/AuthContext'
import type { EventoTimeline, RespostaPrever, RegistroFralda, RegistroAmamentacao } from '../types'
import CircadianClock from '../components/CircadianClock'
import SleepButton from '../components/SleepButton'
import LembretesCardHome from '../components/LembretesCardHome'
import AcoesMaisAcessadas from '../components/AcoesMaisAcessadas'
import BottomNav from '../components/BottomNav'
import { useNotificacoes } from '../hooks/useNotificacoes'
import { usePushSubscription } from '../hooks/usePushSubscription'
import { Moon, Sun, Clock, Bell } from 'lucide-react'

function tempoDecorrido(isoInicio: string): string {
  const diff = Math.floor((Date.now() - new Date(isoInicio).getTime()) / 60_000)
  if (diff < 0) {
    if (diff >= -2) return '< 1 min'
    return 'recente'
  }
  if (diff < 1) return '< 1 min'
  if (diff < 60) return `${diff} min`
  const h = Math.floor(diff / 60)
  const m = diff % 60
  return m > 0 ? `${h}h ${m}m` : `${h}h`
}

function minutosAte(horaStr: string): string {
  const [h, m] = horaStr.split(':').map(Number)
  const agora = new Date()
  const destino = new Date()
  destino.setHours(h, m, 0, 0)
  if (destino.getTime() < agora.getTime()) {
    // Se já passou hoje, calcula para amanhã
    destino.setDate(destino.getDate() + 1)
  }
  const diffMin = Math.round((destino.getTime() - agora.getTime()) / 60_000)
  if (diffMin <= 1) return 'agora'
  if (diffMin < 60) return `em ${diffMin}m`
  const horas = Math.floor(diffMin / 60)
  const minutos = diffMin % 60
  return minutos > 0 ? `em ${horas}h ${minutos}m` : `em ${horas}h`
}

export default function HomePage() {
  const { bebeAtivo, sonoAtual, ultimoSono, previsaoVersion, carregandoBebe, realtimeConectado } = useBebe()
  const { perfil, user } = useAuth()
  const { permissao, pedirPermissao, agendarSoneca, agendarLembretes } = useNotificacoes()

  // Subscreve ao Web Push quando permissão for granted
  usePushSubscription({ bebeId: bebeAtivo?.id, userId: user?.id })

  const [timeline, setTimeline] = useState<EventoTimeline[]>([])
  const [loadingPrevisao, setLoadingPrevisao] = useState(true)
  const [ultimaFralda, setUltimaFralda] = useState<RegistroFralda | null>(null)
  const [ultimaAlim, setUltimaAlim] = useState<RegistroAmamentacao | null>(null)
  const [, setTick] = useState(0)

  // Atualiza contadores a cada 30 segundos
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 30_000)
    return () => clearInterval(id)
  }, [])

  // Carrega previsão do motor de sono
  const carregarPrevisao = useCallback(async () => {
    if (!bebeAtivo) return
    setLoadingPrevisao(true)
    try {
      const { data } = await supabase.functions.invoke<RespostaPrever>('motor-sono', {
        body: { acao: 'prever', bebe_id: bebeAtivo.id },
      })
      if (data) {
        setTimeline(data.timeline)
        if (bebeAtivo) agendarSoneca(data.timeline, bebeAtivo.nome)
      }
    } catch {
      /* silencioso */
    } finally {
      setLoadingPrevisao(false)
    }
  }, [bebeAtivo, agendarSoneca])

  // Carrega última fralda e última mamada para a faixa de status rápido do Napper
  const carregarStatusRecente = useCallback(async () => {
    if (!bebeAtivo) return

    const ateAgora = new Date(Date.now() + 60_000).toISOString()

    const { data: fralda } = await supabase
      .from('fraldas')
      .select('*')
      .eq('bebe_id', bebeAtivo.id)
      .lte('horario', ateAgora)
      .order('horario', { ascending: false })
      .limit(1)
      .maybeSingle()
    if (fralda) setUltimaFralda(fralda)

    const { data: alim } = await supabase
      .from('amamentacao')
      .select('*')
      .eq('bebe_id', bebeAtivo.id)
      .lte('horario', ateAgora)
      .order('horario', { ascending: false })
      .limit(1)
      .maybeSingle()
    if (alim) setUltimaAlim(alim)
  }, [bebeAtivo])

  useEffect(() => {
    carregarPrevisao()
    carregarStatusRecente()
  }, [carregarPrevisao, carregarStatusRecente, previsaoVersion])

  // Próxima soneca
  const proximaSoneca = timeline.find(
    (e): e is Extract<EventoTimeline, { evento: 'soneca' }> => e.evento === 'soneca'
  )
  const horaDormir = timeline.find(
    (e): e is Extract<EventoTimeline, { evento: 'hora_de_dormir_prevista' }> =>
      e.evento === 'hora_de_dormir_prevista'
  )

  const nome = perfil?.nome?.split(' ')[0] ?? ''
    const horaAgora = new Date().getHours()
  const ehNoite = horaAgora >= 20 || horaAgora < 6

  // Saudação acolhedora contextual estilo Napper (Print 2 & 3)
  const saudacaoTexto = ehNoite
    ? 'Modo Noite • Soninho tranquilo e profundo'
    : 'Modo Dia • Sonecas e desenvolvimento a todo vapor!'

  return (
    <div className="app-shell napper-app-shell">
      <div className="home-v2 napper-home">
        {/* 1. Header do App com status Realtime */}
        <motion.header
          className="home-v2-header napper-header"
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
          <div>
            <p className="home-v2-saudacao">Olá{nome ? `, ${nome}` : ''} ✨</p>
            <h1 className="home-v2-titulo">
              {carregandoBebe ? '...' : bebeAtivo?.nome ?? 'Mariana'}
            </h1>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            {realtimeConectado && (
              <span className="rt-live-dot" title="Sincronizado em tempo real">
                <span className="rt-live-pulse" />
                AO VIVO
              </span>
            )}
            <div className="home-avatar">
              <span>👶</span>
            </div>
          </div>
        </motion.header>

        {/* 2. Banner Contextual do Napper (Print 2 & 3) */}
        <motion.div
          className={`napper-greeting-card ${ehNoite ? 'napper-night-card' : 'napper-day-card'}`}
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
        >
          <span className="napper-greeting-icon">{ehNoite ? '🌙' : '☀️'}</span>
          <div>
            <h4 className="napper-greeting-title">
              {ehNoite ? 'Boa Noite!' : 'Bom Dia, flor do dia!'}
            </h4>
            <p className="napper-greeting-desc">{saudacaoTexto}</p>
          </div>
        </motion.div>

        {/* Banner de notificações (se não concedido ainda) */}
        <AnimatePresence>
          {permissao === 'default' && (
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
        </AnimatePresence>

        {/* 3. O CÍRCULO CIRCADIANO GRANDÃO ESTILO NAPPER */}
        <motion.div
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, delay: 0.15 }}
        >
          <CircadianClock
            timeline={timeline}
            sonoAtual={sonoAtual}
            ultimoSono={ultimoSono}
          />
        </motion.div>

        {/* 4. FAIXA DE STATUS RÁPIDO DO NAPPER (Print 2) */}
        <motion.div
          className="napper-status-strip"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.2 }}
        >
          {/* Chip 1: Acordou */}
          <div className="napper-status-chip">
            <span className="napper-chip-ico">☀️</span>
            <div className="napper-chip-content">
              <span className="napper-chip-label">Acordou</span>
              <span className="napper-chip-val">
                {ultimoSono?.fim ? tempoDecorrido(ultimoSono.fim) : '< 1 min'}
              </span>
            </div>
          </div>

          {/* Chip 2: Próxima Soneca */}
          <div className="napper-status-chip">
            <span className="napper-chip-ico">⛅</span>
            <div className="napper-chip-content">
              <span className="napper-chip-label">Próx. Soneca</span>
              <span className="napper-chip-val">
                {proximaSoneca ? minutosAte(proximaSoneca.horaInicioPrevista) : 'A definir'}
              </span>
            </div>
          </div>

          {/* Chip 3: Última Fralda */}
          <div className="napper-status-chip">
            <span className="napper-chip-ico">🩲</span>
            <div className="napper-chip-content">
              <span className="napper-chip-label">Fralda</span>
              <span className="napper-chip-val">
                {ultimaFralda ? tempoDecorrido(ultimaFralda.horario) : 'Hoje'}
              </span>
            </div>
          </div>

          {/* Chip 4: Última Mamada */}
          <div className="napper-status-chip">
            <span className="napper-chip-ico">🍼</span>
            <div className="napper-chip-content">
              <span className="napper-chip-label">Mamada</span>
              <span className="napper-chip-val">
                {ultimaAlim ? tempoDecorrido(ultimaAlim.horario) : 'Hoje'}
              </span>
            </div>
          </div>
        </motion.div>

        {/* 5. BOTÃO PRINCIPAL DE AÇÃO DE SONO (1-TAP TOGGLE) */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.25 }}
        >
          <SleepButton />
        </motion.div>

        {/* 6. TIMELINE DE PREVISÃO DA ROTINA */}
        {timeline.length > 0 && !loadingPrevisao && (
          <motion.div
            className="home-v2-timeline napper-timeline-card"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
          >
            <div className="napper-timeline-header">
              <Clock size={14} className="tl-icon-sun" />
              <span>Rotina Prevista para Hoje</span>
            </div>

            <div className="napper-timeline-items">
              {timeline.slice(0, 5).map((ev, i) => (
                <div key={i} className="home-v2-tl-item">
                  {ev.evento === 'acordou' && (
                    <>
                      <Sun size={12} className="tl-icon-sun" />
                      <span className="tl-hora">{ev.hora}</span>
                      <span className="tl-label">Acordou</span>
                    </>
                  )}
                  {ev.evento === 'soneca' && (
                    <>
                      <Moon size={12} className="tl-icon-moon" />
                      <span className="tl-hora">{ev.horaInicioPrevista}</span>
                      <span className="tl-label">
                        Soneca ~{ev.duracaoPrevistaMin}min
                      </span>
                    </>
                  )}
                  {ev.evento === 'hora_de_dormir_prevista' && (
                    <>
                      <Moon size={12} className="tl-icon-bed" />
                      <span className="tl-hora">{ev.hora}</span>
                      <span className="tl-label">Hora de dormir da noite</span>
                    </>
                  )}
                </div>
              ))}
            </div>

            {horaDormir && (
              <div className="home-v2-dormir-noite">
                <span>🌅</span>
                <span>
                  Hora ideal para dormir: <strong>{horaDormir.hora}</strong>
                </span>
              </div>
            )}
          </motion.div>
        )}

        {/* 7. LEMBRETES DIÁRIOS (HORÁRIO FIXO + CHECKLIST) */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.35 }}
        >
          <LembretesCardHome
            onAgendarNotificacoes={(lembretes) => {
              if (bebeAtivo) agendarLembretes(lembretes, bebeAtivo.nome)
            }}
          />
        </motion.div>

        {/* 8. FUNÇÕES MAIS ACESSADAS (DINÂMICO PELO CASAL) */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.4 }}
        >
          <AcoesMaisAcessadas
            onAbrirTodas={() => {
              window.dispatchEvent(
                new CustomEvent('mariana-abrir-acao', {
                  detail: { acao: 'abrir-drawer' },
                })
              )
            }}
          />
        </motion.div>

        <div style={{ height: '5.5rem' }} />
      </div>

      {/* Navegação Inferior com FAB central do Napper */}
      <BottomNav />
    </div>
  )
}
