import { useEffect, useState, useCallback, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { supabase } from '../lib/supabase'
import { useBebe } from '../contexts/BebeContext'
import { useAuth } from '../contexts/AuthContext'
import type { RespostaPrever, RegistroFralda, RegistroAmamentacao, RegistroSono } from '../types'
import SleepButton from '../components/SleepButton'
import UltimosUsados from '../components/UltimosUsados'
import Icone, { type NomeIcone } from '../components/Icone'
import { dispararAberturaAcao } from '../utils/frequenciaAcoes'
import { calcularPrevisaoDinamica } from '../lib/motorSonoDinamico'
import { preverProximaMamada } from '../lib/motorFome'
import BottomNav from '../components/BottomNav'
import { useNotificacoes } from '../hooks/useNotificacoes'
import { usePushSubscription } from '../hooks/usePushSubscription'
import { useCuidadores } from '../hooks/useCuidadores'
import { Bell, Settings } from 'lucide-react'

function tempoDecorrido(isoInicio: string): string {
  const diff = Math.floor((Date.now() - new Date(isoInicio).getTime()) / 60_000)
  if (diff < 1) return '< 1 min'
  if (diff < 60) return `${diff} min`
  const h = Math.floor(diff / 60)
  const m = diff % 60
  return m > 0 ? `${h}h ${m}m` : `${h}h`
}

function horaCurta(iso: string): string {
  return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', hour12: false })
}

function horaDe(d: Date): string {
  return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', hour12: false })
}

/** "em 40 min" / "em 1h20" / "agora" / "passou há 25 min" */
function textoAte(minutos: number): string {
  if (minutos <= -1) return `passou há ${tempoDecorrido(new Date(Date.now() + minutos * 60_000).toISOString())}`
  if (minutos <= 1) return 'agora'
  if (minutos < 60) return `em ${minutos} min`
  const h = Math.floor(minutos / 60)
  const m = minutos % 60
  return m > 0 ? `em ${h}h${String(m).padStart(2, '0')}` : `em ${h}h`
}

function fmtIntervalo(min: number): string {
  const h = Math.floor(min / 60)
  const m = min % 60
  if (h === 0) return `${m} min`
  return m > 0 ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`
}

export default function HomePage() {
  const navigate = useNavigate()
  const { bebeAtivo, sonoAtual, ultimoSono, previsaoVersion, carregandoBebe, realtimeConectado, recarregarBebe } = useBebe()
  const { perfil, user } = useAuth()
  const { permissao, pedirPermissao, agendarSoneca } = useNotificacoes()

  // Subscreve ao Web Push quando permissão for granted
  usePushSubscription({ bebeId: bebeAtivo?.id, userId: user?.id })

  const [ultimaFralda, setUltimaFralda] = useState<RegistroFralda | null>(null)
  const [ultimaAlim, setUltimaAlim] = useState<RegistroAmamentacao | null>(null)
  const [tentandoReconectar, setTentandoReconectar] = useState(false)
  const [historicoSonos, setHistoricoSonos] = useState<RegistroSono[]>([])
  const [historicoMamadas, setHistoricoMamadas] = useState<RegistroAmamentacao[]>([])
  const [tick, setTick] = useState(0)

  const { obterInfoAutor } = useCuidadores(bebeAtivo?.id)
  const autorSono = ultimoSono?.registrado_por ? obterInfoAutor(ultimoSono.registrado_por) : null

  // Previsão de soneca (janela de vigília pessoal + tabela da idade)
  const previsaoDinamica = useMemo(() => {
    return calcularPrevisaoDinamica({ bebeAtivo, sonoAtual, ultimoSono, historicoSonos })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bebeAtivo, sonoAtual, ultimoSono, historicoSonos, tick])

  // Previsão de mamada (intervalo real entre mamadas)
  const previsaoFome = useMemo(() => {
    if (!bebeAtivo) return null
    return preverProximaMamada({ mamadas: historicoMamadas, idadeSemanas: previsaoDinamica.idadeSemanas })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bebeAtivo, historicoMamadas, previsaoDinamica.idadeSemanas, tick])

  // Atualiza contadores a cada 30 segundos
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 30_000)
    return () => clearInterval(id)
  }, [])

  const bebeAtivoId = bebeAtivo?.id
  const bebeAtivoNome = bebeAtivo?.nome

  // Agenda aviso de soneca (a previsão visual é calculada localmente)
  const carregarPrevisao = useCallback(async () => {
    if (!bebeAtivoId || !bebeAtivoNome || permissao !== 'granted') return
    try {
      const { data } = await supabase.functions.invoke<RespostaPrever>('motor-sono', {
        body: { acao: 'prever', bebe_id: bebeAtivoId },
      })
      if (data) agendarSoneca(data.timeline, bebeAtivoNome)
    } catch {
      /* silencioso */
    }
  }, [bebeAtivoId, bebeAtivoNome, permissao, agendarSoneca])

  // Última fralda + 14 dias de mamadas/sonos para as previsões
  const carregarStatusRecente = useCallback(async () => {
    if (!bebeAtivoId) return
    const ateAgora = new Date(Date.now() + 60_000).toISOString()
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
  const dormindo = sonoAtual !== null
  const estadoDesdeIso = dormindo ? sonoAtual!.inicio : ultimoSono?.fim ?? null

  const tentarReconectar = async () => {
    if (tentandoReconectar) return
    setTentandoReconectar(true)
    try {
      await recarregarBebe()
      await carregarStatusRecente()
    } finally {
      setTentandoReconectar(false)
    }
  }

  // Mamada rápida abre no tipo da última mamada (mamadeira/peito)
  const acaoMamada = ultimaAlim?.tipo === 'mamadeira' ? 'mamadeira' : 'amamentacao'

  const botoesRapidos: { id: string; rotulo: string; icone: NomeIcone; acao: string }[] = [
    { id: 'mamada', rotulo: 'Mamada', icone: 'baby', acao: acaoMamada },
    {
      id: 'sono',
      rotulo: 'Sono',
      icone: 'moon',
      acao: dormindo ? 'sono-ajustar' : 'soneca',
    },
    { id: 'fralda', rotulo: 'Fralda', icone: 'drop', acao: 'fralda' },
  ]

  return (
    <div className="app-shell napper-app-shell">
      <div className="home-v2 napper-home home-limpa">
        <motion.header
          className="home-v2-header napper-header"
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
        >
          <div>
            <p className="home-v2-saudacao">Olá{nome ? `, ${nome}` : ''}</p>
            <h1 className="home-v2-titulo">
              {carregandoBebe ? 'Carregando…' : bebeAtivo?.nome ?? 'Mariana'}
            </h1>
          </div>
          <button
            id="btn-abrir-perfil-config"
            className="home-avatar-btn"
            onClick={() => navigate('/perfil')}
            title="Configurações e Perfil do Bebê"
            aria-label="Abrir configurações e perfil do bebê"
          >
            <span className="home-avatar-emoji">
              <Icone nome="baby" tamanho={28} />
            </span>
            <span className="home-avatar-gear" title="Configurações">
              <Settings size={11} />
            </span>
          </button>
        </motion.header>

        {carregandoBebe ? (
          <div aria-busy="true" aria-label="Carregando">
            <div className="skel">
              <div className="skel-bar skel-bar-curta" />
              <div className="skel-bar skel-bar-grande" />
              <div className="skel-bar" />
            </div>
            <div className="skel" style={{ marginTop: '0.65rem' }}>
              <div className="skel-bar skel-bar-grande" />
              <div className="skel-bar" />
            </div>
          </div>
        ) : (
          <>
            {realtimeConectado ? (
              <p className="rm-sync-linha" role="status">
                <Icone nome="cloud-check" tamanho={20} />
                Salvo · os dois responsáveis veem
              </p>
            ) : (
              <div className="rm-banner-falha" role="alert">
                <div className="rm-banner-falha-topo">
                  <Icone nome="warning" tamanho={22} />
                  Sem conexão em tempo real
                </div>
                <p>
                  O que você registrar agora pode demorar a aparecer para o outro
                  responsável. Nada aqui está marcado como sincronizado sem estar.
                </p>
                <button
                  type="button"
                  className="rm-btn-tentar"
                  onClick={tentarReconectar}
                  disabled={tentandoReconectar}
                >
                  <Icone nome="arrow-counter-clockwise" tamanho={20} />
                  {tentandoReconectar ? 'Tentando…' : 'Tentar de novo'}
                </button>
              </div>
            )}

            <AnimatePresence>
              {permissao === 'default' && (
                <motion.button
                  id="btn-ativar-notificacoes"
                  className="notif-banner"
                  onClick={pedirPermissao}
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }}
                >
                  <Bell size={16} className="notif-banner-icon" />
                  <span>Ativar avisos de soneca</span>
                  <span className="notif-banner-cta">Ativar</span>
                </motion.button>
              )}
            </AnimatePresence>

            {/* Estado — widget de um número só (BoardUI/WWV Para SaaS):
                rótulo pequeno, tempo dominante, um fato curto embaixo */}
            <section className="rm-estado" aria-label="Estado atual">
              <p className="rm-estado-rotulo">
                <Icone nome={dormindo ? 'moon' : 'sun'} tamanho={20} />
                {dormindo ? 'Dormindo há' : 'Acordada há'}
              </p>
              <p className="rm-estado-tempo">
                {estadoDesdeIso ? tempoDecorrido(estadoDesdeIso) : '—'}
              </p>
              <p className="rm-estado-desde">
                {estadoDesdeIso
                  ? `${dormindo ? 'Dormiu' : 'Acordou'} às ${horaCurta(estadoDesdeIso)}`
                  : 'Sem registro de sono ainda'}
              </p>
              {!dormindo && autorSono && (
                <p className="rm-estado-autor">Registrado por {autorSono.textoBadge}</p>
              )}

              {/* Os outros dois tempos que eles olham direto, em número
                  grande no mesmo cartão: mamou há quanto, fralda há quanto.
                  Leitura em dois segundos, sem trazer histórico pra Home. */}
              <div className="rm-tempos">
                <div className="rm-tempo">
                  <p className="rm-tempo-rotulo">
                    <Icone nome="baby" tamanho={18} />
                    Mamou há
                  </p>
                  <p className="rm-tempo-valor">
                    {ultimaAlim ? tempoDecorrido(ultimaAlim.horario) : '—'}
                  </p>
                  <p className="rm-tempo-sub">
                    {ultimaAlim ? `última às ${horaCurta(ultimaAlim.horario)}` : 'sem registro'}
                  </p>
                </div>
                <div className="rm-tempo">
                  <p className="rm-tempo-rotulo">
                    <Icone nome="drop" tamanho={18} />
                    Fralda há
                  </p>
                  <p className="rm-tempo-valor">
                    {ultimaFralda ? tempoDecorrido(ultimaFralda.horario) : '—'}
                  </p>
                  <p className="rm-tempo-sub">
                    {ultimaFralda ? `última às ${horaCurta(ultimaFralda.horario)}` : 'sem registro'}
                  </p>
                </div>
              </div>
            </section>

            {/* Dormiu agora / Acordou agora */}
            <SleepButton />

            {/* Previsões: dois stat-tiles lado a lado (BoardUI), hora grande,
                base curta embaixo. Detalhe mora em Insights > Previsões. */}
            <section className="rm-previsoes" aria-label="Próximas previsões">
              <div className="rm-previsao">
                <p className="rm-previsao-rotulo">
                  <Icone nome="baby" tamanho={18} />
                  Próxima mamada
                </p>
                <p className="rm-previsao-hora">
                  {previsaoFome ? `~${previsaoFome.proximaHoraStr}` : '—'}
                </p>
                <p className="rm-previsao-sub">
                  {previsaoFome
                    ? `${textoAte(previsaoFome.minutosAte)} · ${
                        previsaoFome.amostras >= 3
                          ? `intervalo habitual ~${fmtIntervalo(previsaoFome.intervaloMin)}`
                          : 'estimativa pela idade'
                      }`
                    : 'Registre uma mamada para prever'}
                </p>
              </div>

              <div className="rm-previsao">
                <p className="rm-previsao-rotulo">
                  <Icone nome="moon" tamanho={18} />
                  Próxima soneca
                </p>
                <p className="rm-previsao-hora">~{previsaoDinamica.proximoSonoHoraStr}</p>
                <p className="rm-previsao-sub">
                  {dormindo && previsaoDinamica.horaPrevistaAcordar
                    ? `acorda ~${horaDe(previsaoDinamica.horaPrevistaAcordar)} · janela habitual ~${fmtIntervalo(previsaoDinamica.janela.ideal)}`
                    : `${textoAte(previsaoDinamica.minutosAteProximoSono)} · ${
                        previsaoDinamica.calibracaoInfo?.calibradoComHistorico
                          ? `janela habitual ~${fmtIntervalo(previsaoDinamica.janela.ideal)}`
                          : `janela pela idade ~${fmtIntervalo(previsaoDinamica.janela.ideal)}`
                      }`}
                </p>
              </div>
            </section>

            {/* Botões rápidos */}
            <div className="rm-grade-rapida rm-grade-3">
              {botoesRapidos.map((botao) => (
                <button
                  key={botao.id}
                  type="button"
                  className="rm-acao-rapida rm-acao-rapida-coluna"
                  onClick={() => dispararAberturaAcao(botao.acao)}
                >
                  <Icone nome={botao.icone} tamanho={28} />
                  <span>{botao.rotulo}</span>
                </button>
              ))}
            </div>

            {/* Últimos botões utilizados */}
            <UltimosUsados excluir={['amamentacao', 'mamadeira', 'soneca', 'fralda', 'acordou', 'sono-ajustar']} />
          </>
        )}

        <div style={{ height: '5.5rem' }} />
      </div>

      <BottomNav />
    </div>
  )
}
