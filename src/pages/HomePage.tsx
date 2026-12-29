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
import Icone, { type NomeIcone } from '../components/Icone'
import { dispararAberturaAcao } from '../utils/frequenciaAcoes'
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

function formatarDuracao(minutos: number): string {
  const total = Math.max(0, Math.round(minutos))
  if (total < 60) return `${total} min`
  const h = Math.floor(total / 60)
  const m = total % 60
  return m > 0 ? `${h}h ${m}m` : `${h}h`
}

function horaCurta(iso: string): string {
  return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', hour12: false })
}

function inicioDoDia(deslocamentoDias = 0): Date {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() + deslocamentoDias)
  return d
}

// Minutos de sono dentro da janela [janelaInicio, janelaFim], somando os
// registros fechados e, se houver, o sono em andamento (recortados na janela,
// para sono que atravessa a meia-noite contar só a parte do dia).
function minutosSonoNaJanela(
  sonos: RegistroSono[],
  sonoAtual: RegistroSono | null,
  janelaInicio: Date,
  janelaFim: Date
): number {
  const ini = janelaInicio.getTime()
  const fim = janelaFim.getTime()
  let total = 0
  const somar = (inicioIso: string, fimIso: string | null) => {
    const a = Math.max(new Date(inicioIso).getTime(), ini)
    const b = Math.min(fimIso ? new Date(fimIso).getTime() : Date.now(), fim)
    if (b > a) total += (b - a) / 60_000
  }
  sonos.forEach((s) => somar(s.inicio, s.fim))
  if (sonoAtual) somar(sonoAtual.inicio, null)
  return total
}

function contarNaJanela(horariosIso: string[], janelaInicio: Date, janelaFim: Date): number {
  const ini = janelaInicio.getTime()
  const fim = janelaFim.getTime()
  return horariosIso.filter((h) => {
    const t = new Date(h).getTime()
    return t >= ini && t < fim
  }).length
}

interface ItemLinhaTempo {
  chave: string
  icone: NomeIcone
  titulo: string
  sub?: string
  horario: string
}

const ACOES_RAPIDAS: { id: string; rotulo: string; icone: NomeIcone }[] = [
  { id: 'amamentacao', rotulo: 'Mamada', icone: 'baby' },
  { id: 'fralda', rotulo: 'Fralda', icone: 'drop' },
  { id: 'medicamento', rotulo: 'Remédio', icone: 'pill' },
  { id: 'temperatura', rotulo: 'Temperatura', icone: 'thermometer' },
]

export default function HomePage() {
  const navigate = useNavigate()
  const { bebeAtivo, sonoAtual, ultimoSono, previsaoVersion, carregandoBebe, realtimeConectado, recarregarBebe } = useBebe()
  const { perfil, user } = useAuth()
  const { permissao, pedirPermissao, agendarSoneca, agendarLembretes } = useNotificacoes()

  // Subscreve ao Web Push quando permissão for granted
  usePushSubscription({ bebeId: bebeAtivo?.id, userId: user?.id })

  const [, setTimeline] = useState<EventoTimeline[]>([])
  const [, setLoadingPrevisao] = useState(true)
  const [ultimaFralda, setUltimaFralda] = useState<RegistroFralda | null>(null)
  const [ultimaAlim, setUltimaAlim] = useState<RegistroAmamentacao | null>(null)
  const [fraldasHoje, setFraldasHoje] = useState<RegistroFralda[]>([])
  const [ontemAberto, setOntemAberto] = useState(false)
  const [tentandoReconectar, setTentandoReconectar] = useState(false)

  const { obterInfoAutor } = useCuidadores(bebeAtivo?.id)

  const autorSono = ultimoSono?.registrado_por ? obterInfoAutor(ultimoSono.registrado_por) : null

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

  // Carrega última fralda, fraldas de hoje, mamadas e sonos recentes (em
  // paralelo) para calibrar previsões e montar resumo/linha do tempo
  const carregarStatusRecente = useCallback(async () => {
    if (!bebeAtivoId) return

    const ateAgora = new Date(Date.now() + 60_000).toISOString()

    // Janela de 14 dias: aprende intervalo de fome e padrão de sono da bebê
    const corte = new Date()
    corte.setDate(corte.getDate() - 14)
    const corteIso = corte.toISOString()
    const hojeIso = inicioDoDia(0).toISOString()

    try {
      const [fraldaRes, fraldasHojeRes, mamadasRes, sonosRes] = await Promise.all([
        supabase
          .from('fraldas')
          .select('*')
          .eq('bebe_id', bebeAtivoId)
          .lte('horario', ateAgora)
          .order('horario', { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabase
          .from('fraldas')
          .select('*')
          .eq('bebe_id', bebeAtivoId)
          .gte('horario', hojeIso)
          .lte('horario', ateAgora)
          .order('horario', { ascending: false })
          .limit(50),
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
      if (fraldasHojeRes.data) setFraldasHoje(fraldasHojeRes.data)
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

  // Resumo de hoje / ontem e linha do tempo (recalcula a cada tick de 30s)
  const resumo = useMemo(() => {
    void tick
    const hojeIni = inicioDoDia(0)
    const amanhaIni = inicioDoDia(1)
    const ontemIni = inicioDoDia(-1)
    return {
      sonoHojeMin: minutosSonoNaJanela(historicoSonos, sonoAtual, hojeIni, amanhaIni),
      mamadasHoje: contarNaJanela(historicoMamadas.map((m) => m.horario), hojeIni, amanhaIni),
      fraldasHoje: fraldasHoje.length,
      sonoOntemMin: minutosSonoNaJanela(historicoSonos, null, ontemIni, hojeIni),
      mamadasOntem: contarNaJanela(historicoMamadas.map((m) => m.horario), ontemIni, hojeIni),
    }
  }, [historicoSonos, historicoMamadas, fraldasHoje, sonoAtual, tick])

  const linhaTempoHoje = useMemo<ItemLinhaTempo[]>(() => {
    const hojeIni = inicioDoDia(0).getTime()
    const itens: ItemLinhaTempo[] = []
    const dentroDeHoje = (iso: string) => new Date(iso).getTime() >= hojeIni

    historicoSonos.forEach((s) => {
      if (dentroDeHoje(s.inicio)) {
        itens.push({
          chave: `sono-inicio-${s.id}`,
          icone: 'moon',
          titulo: 'Dormiu',
          sub: s.tipo === 'noite' ? 'Sono da noite' : 'Soneca',
          horario: s.inicio,
        })
      }
      if (s.fim && dentroDeHoje(s.fim)) {
        itens.push({
          chave: `sono-fim-${s.id}`,
          icone: 'sun',
          titulo: 'Acordou',
          sub: `Dormiu ${formatarDuracao((new Date(s.fim).getTime() - new Date(s.inicio).getTime()) / 60_000)}`,
          horario: s.fim,
        })
      }
    })
    if (sonoAtual && dentroDeHoje(sonoAtual.inicio)) {
      itens.push({
        chave: `sono-atual-${sonoAtual.id}`,
        icone: 'moon',
        titulo: 'Dormiu',
        sub: 'Dormindo agora',
        horario: sonoAtual.inicio,
      })
    }
    historicoMamadas.forEach((m) => {
      if (!dentroDeHoje(m.horario)) return
      const detalhe =
        m.tipo === 'peito'
          ? m.lado === 'esquerdo'
            ? 'Peito esquerdo'
            : m.lado === 'direito'
              ? 'Peito direito'
              : m.lado === 'ambos'
                ? 'Os dois lados'
                : 'Peito'
          : m.tipo === 'mamadeira'
            ? m.volume_ml
              ? `Mamadeira · ${m.volume_ml} ml`
              : 'Mamadeira'
            : 'Sólidos'
      itens.push({
        chave: `mamada-${m.id}`,
        icone: 'baby',
        titulo: 'Mamada',
        sub: m.duracao_min ? `${detalhe} · ${m.duracao_min} min` : detalhe,
        horario: m.horario,
      })
    })
    fraldasHoje.forEach((f) => {
      itens.push({
        chave: `fralda-${f.id}`,
        icone: 'drop',
        titulo: 'Fralda',
        sub: f.tipo === 'xixi' ? 'Xixi' : f.tipo === 'coco' ? 'Cocô' : 'Xixi e cocô',
        horario: f.horario,
      })
    })
    // Últimos registros conhecidos, caso as listas de hoje ainda não tenham chegado
    if (itens.length === 0 && ultimaAlim && dentroDeHoje(ultimaAlim.horario)) {
      itens.push({ chave: `mamada-${ultimaAlim.id}`, icone: 'baby', titulo: 'Mamada', horario: ultimaAlim.horario })
    }
    if (itens.length === 0 && ultimaFralda && dentroDeHoje(ultimaFralda.horario)) {
      itens.push({ chave: `fralda-${ultimaFralda.id}`, icone: 'drop', titulo: 'Fralda', horario: ultimaFralda.horario })
    }

    return itens
      .sort((a, b) => new Date(b.horario).getTime() - new Date(a.horario).getTime())
      .slice(0, 8)
  }, [historicoSonos, historicoMamadas, fraldasHoje, sonoAtual, ultimaAlim, ultimaFralda])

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

  return (
    <div className="app-shell napper-app-shell">
      <div className="home-v2 napper-home">
        {/* 1. Header: nome + perfil */}
        <motion.header
          className="home-v2-header napper-header"
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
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
          /* Esqueleto enquanto o bebê/estado carrega */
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
            {/* 2. Sincronização com verdade de estado */}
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
                  transition={{ duration: 0.25 }}
                >
                  <Bell size={16} className="notif-banner-icon" />
                  <span>Ativar avisos de soneca</span>
                  <span className="notif-banner-cta">Ativar</span>
                </motion.button>
              )}
            </AnimatePresence>

            {/* 3. Estado primeiro: tempo grande */}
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
                {previsaoDinamica.labelChip && previsaoDinamica.valorChip
                  ? ` · ${previsaoDinamica.labelChip}: ${previsaoDinamica.valorChip}`
                  : ''}
              </p>
              {!dormindo && autorSono && (
                <p className="rm-estado-autor">Registrado por {autorSono.textoBadge}</p>
              )}
              {ultimaAlim && (
                <p className="rm-estado-autor">
                  Última mamada há {tempoDecorrido(ultimaAlim.horario)}
                  {previsaoFome ? ` · próxima ~${previsaoFome.proximaHoraStr}` : ''}
                </p>
              )}
              {ultimaFralda && (
                <p className="rm-estado-autor">
                  Última fralda há {tempoDecorrido(ultimaFralda.horario)}
                </p>
              )}
            </section>

            {/* 4. Ação principal gigante logo abaixo do estado */}
            <SleepButton />

            {/* 5. Grade rápida 2x2 */}
            <div className="rm-grade-rapida">
              {ACOES_RAPIDAS.map((acao) => (
                <button
                  key={acao.id}
                  type="button"
                  className="rm-acao-rapida"
                  onClick={() => dispararAberturaAcao(acao.id)}
                >
                  <Icone nome={acao.icone} tamanho={26} />
                  {acao.rotulo}
                </button>
              ))}
            </div>

            {/* 6. Resumo do dia em 3 números */}
            <section className="rm-resumo" aria-label="Resumo de hoje">
              <div className="rm-resumo-item">
                <span className="rm-resumo-num">{formatarDuracao(resumo.sonoHojeMin)}</span>
                <span className="rm-resumo-rotulo">de sono hoje</span>
              </div>
              <div className="rm-resumo-item">
                <span className="rm-resumo-num">{resumo.mamadasHoje}</span>
                <span className="rm-resumo-rotulo">mamadas hoje</span>
              </div>
              <div className="rm-resumo-item">
                <span className="rm-resumo-num">{resumo.fraldasHoje}</span>
                <span className="rm-resumo-rotulo">fraldas hoje</span>
              </div>
            </section>

            {/* 7. Linha do tempo de hoje */}
            <section aria-label="Registros de hoje">
              <h2 className="rm-secao-titulo">Hoje</h2>
              <div className="rm-linha-tempo">
                {linhaTempoHoje.length === 0 ? (
                  <p className="rm-vazio">Nenhum registro hoje ainda.</p>
                ) : (
                  linhaTempoHoje.map((item) => (
                    <div className="rm-lt-item" key={item.chave}>
                      <span className="rm-lt-icone">
                        <Icone nome={item.icone} tamanho={22} />
                      </span>
                      <div className="rm-lt-texto">
                        <p className="rm-lt-titulo">{item.titulo}</p>
                        {item.sub && <p className="rm-lt-sub">{item.sub}</p>}
                      </div>
                      <span className="rm-lt-hora">{horaCurta(item.horario)}</span>
                    </div>
                  ))
                )}
              </div>
            </section>

            {/* 8. Ontem em sanfona */}
            <div className={`rm-sanfona ${ontemAberto ? 'aberta' : ''}`}>
              <button
                type="button"
                className="rm-sanfona-btn"
                aria-expanded={ontemAberto}
                onClick={() => setOntemAberto((v) => !v)}
              >
                Ontem
                {!ontemAberto && (
                  <span className="rm-sanfona-resumo">
                    Sono {formatarDuracao(resumo.sonoOntemMin)} · {resumo.mamadasOntem} mamadas
                  </span>
                )}
                <Icone nome="caret-down" tamanho={22} />
              </button>
              <div className="rm-sanfona-corpo">
                <div className="rm-sanfona-interno">
                  <p>
                    Sono: <strong>{formatarDuracao(resumo.sonoOntemMin)}</strong>
                  </p>
                  <p>
                    Mamadas: <strong>{resumo.mamadasOntem}</strong>
                  </p>
                </div>
              </div>
            </div>

            {/* 9. Depois da ação: previsão e detalhe (nada removido) */}
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.35 }}
            >
              <CircadianClock
                timeline={previsaoDinamica.timelineAdaptada}
                sonoAtual={sonoAtual}
                ultimoSono={ultimoSono}
              />
            </motion.div>

            <SweetSpotCard previsao={previsaoDinamica} />

            {planoDoDia && <PlanoDoDiaCard plano={planoDoDia} fome={previsaoFome} />}

            <LembretesCardHome onAgendarNotificacoes={handleAgendarLembretes} />

            <AcoesMaisAcessadas
              onAbrirTodas={() => {
                window.dispatchEvent(
                  new CustomEvent('mariana-abrir-acao', {
                    detail: { acao: 'abrir-drawer' },
                  })
                )
              }}
            />
          </>
        )}

        <div style={{ height: '5.5rem' }} />
      </div>

      {/* Navegação inferior com Registrar central */}
      <BottomNav />
    </div>
  )
}
