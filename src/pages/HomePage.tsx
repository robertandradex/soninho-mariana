import { useEffect, useState, useCallback, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { supabase } from '../lib/supabase'
import { useBebe } from '../contexts/BebeContext'
import { useAuth } from '../contexts/AuthContext'
import type { EventoTimeline, RespostaPrever, RegistroFralda, RegistroAmamentacao, RegistroSono } from '../types'
import CircadianClock from '../components/CircadianClock'
import SleepButton from '../components/SleepButton'
import LembretesCardHome from '../components/LembretesCardHome'
import AcoesMaisAcessadas from '../components/AcoesMaisAcessadas'
import SweetSpotCard from '../components/SweetSpotCard'
import { calcularPrevisaoDinamica } from '../lib/motorSonoDinamico'
import { preverProximaMamada } from '../lib/motorFome'
import { planejarDia } from '../lib/motorPlanoDia'
import PlanoDoDiaCard from '../components/PlanoDoDiaCard'
import BottomNav from '../components/BottomNav'
import { useNotificacoes } from '../hooks/useNotificacoes'
import { usePushSubscription } from '../hooks/usePushSubscription'
import { useCuidadores } from '../hooks/useCuidadores'
import { Bell, Settings } from 'lucide-react'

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



export default function HomePage() {
  const navigate = useNavigate()
  const { bebeAtivo, sonoAtual, ultimoSono, previsaoVersion, carregandoBebe, realtimeConectado } = useBebe()
  const { perfil, user } = useAuth()
  const { permissao, pedirPermissao, agendarSoneca, agendarLembretes } = useNotificacoes()

  // Subscreve ao Web Push quando permissão for granted
  usePushSubscription({ bebeId: bebeAtivo?.id, userId: user?.id })

  const [, setTimeline] = useState<EventoTimeline[]>([])
  const [, setLoadingPrevisao] = useState(true)
  const [ultimaFralda, setUltimaFralda] = useState<RegistroFralda | null>(null)
  const [ultimaAlim, setUltimaAlim] = useState<RegistroAmamentacao | null>(null)

  const { obterInfoAutor } = useCuidadores(bebeAtivo?.id)

  const autorSono = ultimoSono?.registrado_por ? obterInfoAutor(ultimoSono.registrado_por) : null
  const autorFralda = ultimaFralda?.registrado_por ? obterInfoAutor(ultimaFralda.registrado_por) : null
  const autorAlim = ultimaAlim?.registrado_por ? obterInfoAutor(ultimaAlim.registrado_por) : null

  const [historicoSonos, setHistoricoSonos] = useState<RegistroSono[]>([])
  const [historicoMamadas, setHistoricoMamadas] = useState<RegistroAmamentacao[]>([])

  const [tick, setTick] = useState(0)

  const handleAgendarLembretes = useCallback(
    (lembretes: any[]) => {
      if (bebeAtivo) agendarLembretes(lembretes, bebeAtivo.nome)
    },
    [bebeAtivo, agendarLembretes]
  )

  // Previsão dinâmica adaptativa (Histórico da Mariana + Ritmo Circadiano + Última Soneca)
  const previsaoDinamica = useMemo(() => {
    return calcularPrevisaoDinamica({
      bebeAtivo,
      sonoAtual,
      ultimoSono,
      historicoSonos,
    })
  }, [bebeAtivo, sonoAtual, ultimoSono, historicoSonos, tick])

  // Previsão de fome (intervalo real entre mamadas) e plano do dia (sonecas + hora de dormir + mamadas)
  const previsaoFome = useMemo(() => {
    if (!bebeAtivo) return null
    return preverProximaMamada({
      mamadas: historicoMamadas,
      idadeSemanas: previsaoDinamica.idadeSemanas,
    })
  }, [bebeAtivo, historicoMamadas, previsaoDinamica.idadeSemanas, tick])

  const planoDoDia = useMemo(() => {
    if (!bebeAtivo) return null
    return planejarDia({
      idadeSemanas: previsaoDinamica.idadeSemanas,
      sonoAtual,
      ultimoSono,
      historicoSonos,
      previsao: previsaoDinamica,
      fome: previsaoFome,
    })
  }, [bebeAtivo, sonoAtual, ultimoSono, historicoSonos, previsaoDinamica, previsaoFome])

  // Atualiza contadores a cada 30 segundos
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 30_000)
    return () => clearInterval(id)
  }, [])

  const bebeAtivoId = bebeAtivo?.id
  const bebeAtivoNome = bebeAtivo?.nome

  // Carrega previsão do motor de sono apenas se notificações estiverem ativas
  // (a previsão visual da Home é calculada localmente pelo motorSonoDinamico)
  const carregarPrevisao = useCallback(async () => {
    if (!bebeAtivoId || !bebeAtivoNome || permissao !== 'granted') {
      setLoadingPrevisao(false)
      return
    }
    setLoadingPrevisao(true)
    try {
      const { data } = await supabase.functions.invoke<RespostaPrever>('motor-sono', {
        body: { acao: 'prever', bebe_id: bebeAtivoId },
      })
      if (data) {
        setTimeline(data.timeline)
        agendarSoneca(data.timeline, bebeAtivoNome)
      }
    } catch {
      /* silencioso */
    } finally {
      setLoadingPrevisao(false)
    }
  }, [bebeAtivoId, bebeAtivoNome, permissao, agendarSoneca])

  // Carrega última fralda, mamadas e sonos recentes (em paralelo) para calibrar previsões
  const carregarStatusRecente = useCallback(async () => {
    if (!bebeAtivoId) return

    const ateAgora = new Date(Date.now() + 60_000).toISOString()

    // Janela de 14 dias: aprende intervalo de fome e padrão de sono da bebê
    const corte = new Date()
    corte.setDate(corte.getDate() - 14)
    const corteIso = corte.toISOString()

    try {
      const [fraldaRes, mamadasRes, sonosRes] = await Promise.all([
        supabase
          .from('fraldas')
          .select('*')
          .eq('bebe_id', bebeAtivoId)
          .lte('horario', ateAgora)
          .order('horario', { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabase
          .from('amamentacao')
          .select('*')
          .eq('bebe_id', bebeAtivoId)
          .gte('horario', corteIso)
          .lte('horario', ateAgora)
          .order('horario', { ascending: false })
          .limit(300),
        supabase
          .from('sono')
          .select('*')
          .eq('bebe_id', bebeAtivoId)
          .gte('inicio', corteIso)
          .not('fim', 'is', null)
          .lte('fim', ateAgora)
          .order('inicio', { ascending: false })
          .limit(150),
      ])

      if (fraldaRes.data) setUltimaFralda(fraldaRes.data)
      if (mamadasRes.data) {
        setHistoricoMamadas(mamadasRes.data)
        if (mamadasRes.data.length > 0) setUltimaAlim(mamadasRes.data[0])
      }
      if (sonosRes.data) setHistoricoSonos(sonosRes.data)
    } catch (err) {
      console.warn('Falha ao carregar status recente:', err)
    }
  }, [bebeAtivoId])

  useEffect(() => {
    carregarPrevisao()
    carregarStatusRecente()
  }, [carregarPrevisao, carregarStatusRecente, previsaoVersion])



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
            <button
              id="btn-abrir-perfil-config"
              className="home-avatar-btn"
              onClick={() => navigate('/perfil')}
              title="Configurações e Perfil do Bebê"
              aria-label="Abrir configurações e perfil do bebê"
            >
              <span className="home-avatar-emoji">👶</span>
              <span className="home-avatar-gear" title="Configurações">
                <Settings size={11} />
              </span>
            </button>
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
            timeline={previsaoDinamica.timelineAdaptada}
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
              {autorSono && (
                <span className="napper-chip-sub-autor">por {autorSono.textoBadge}</span>
              )}
            </div>
          </div>

          {/* Chip 2: Próximo Sono / Soneca / Previsão Acordar */}
          <div className="napper-status-chip">
            <span className="napper-chip-ico">{previsaoDinamica.iconeChip}</span>
            <div className="napper-chip-content">
              <span className="napper-chip-label">{previsaoDinamica.labelChip}</span>
              <span className="napper-chip-val">{previsaoDinamica.valorChip}</span>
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
              {autorFralda && (
                <span className="napper-chip-sub-autor">por {autorFralda.textoBadge}</span>
              )}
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
              {previsaoFome && (
                <span className="napper-chip-sub-autor">próx. ~{previsaoFome.proximaHoraStr}</span>
              )}
              {autorAlim && (
                <span className="napper-chip-sub-autor">por {autorAlim.textoBadge}</span>
              )}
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

        {/* 6. SWEETSPOT & RITMO DE SONO ADAPTATIVO */}
        <SweetSpotCard previsao={previsaoDinamica} />

        {/* 6.1 PREVISÕES DO DIA: SONECAS, HORA DE DORMIR E MAMADAS */}
        {planoDoDia && <PlanoDoDiaCard plano={planoDoDia} fome={previsaoFome} />}

        {/* 7. LEMBRETES DIÁRIOS (HORÁRIO FIXO + CHECKLIST) */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.35 }}
        >
          <LembretesCardHome onAgendarNotificacoes={handleAgendarLembretes} />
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
