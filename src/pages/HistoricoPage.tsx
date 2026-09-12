import { useEffect, useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { supabase } from '../lib/supabase'
import { useBebe } from '../contexts/BebeContext'
import { useAuth } from '../contexts/AuthContext'
import { useRealtimeSync } from '../hooks/useRealtimeSync'
import type { RegistroSono, RegistroAmamentacao, RegistroFralda, RegistroOrdenha } from '../types'
import BottomNav from '../components/BottomNav'
import RegistroModal from '../components/RegistroModal'
import type { TipoModal } from '../components/RegistroModal'
import { Moon, Sun, Clock, Pencil, Baby, RefreshCw, Droplets, Wifi } from 'lucide-react'

type Aba = 'sono' | 'alimentacao' | 'fralda' | 'ordenha'

const ABAS: { id: Aba; label: string }[] = [
  { id: 'sono',        label: '🌙 Sono'       },
  { id: 'alimentacao', label: '🍼 Alimentação' },
  { id: 'fralda',      label: '💧 Fralda'      },
  { id: 'ordenha',     label: '🤱 Ordenha'     },
]

const FRALDA_LABEL: Record<string, string> = { xixi: '💛 Xixi', coco: '💩 Cocô', ambos: '💛💩 Ambos' }
const LADO_LABEL: Record<string, string>   = { esquerdo: 'Esq.', direito: 'Dir.', ambos: 'Ambos' }

function formatarDuracao(inicio: string, fim: string) {
  const diff = Math.round((new Date(fim).getTime() - new Date(inicio).getTime()) / 60000)
  const h = Math.floor(diff / 60), m = diff % 60
  return h > 0 ? `${h}h ${m}min` : `${m}min`
}

function formatHora(iso: string) {
  return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
}

function formatData(iso: string) {
  return new Date(iso).toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' })
}

export default function HistoricoPage() {
  const { bebeAtivo } = useBebe()
  const { user } = useAuth()
  const [aba, setAba]             = useState<Aba>('sono')
  const [registrosSono, setRegistrosSono]     = useState<RegistroSono[]>([])
  const [registrosAlim, setRegistrosAlim]     = useState<RegistroAmamentacao[]>([])
  const [registrosFralda, setRegistrosFralda] = useState<RegistroFralda[]>([])
  const [registrosOrdenha, setRegistrosOrdenha] = useState<RegistroOrdenha[]>([])
  const [loading, setLoading]       = useState(true)
  const [modalConfig, setModalConfig] = useState<TipoModal | null>(null)
  const [avisandoSync, setAvisandoSync] = useState(false)

  const buscarSono = useCallback(async () => {
    if (!bebeAtivo) return
    setLoading(true)
    const { data } = await supabase.from('sono').select('*')
      .eq('bebe_id', bebeAtivo.id).not('fim', 'is', null)
      .order('inicio', { ascending: false }).limit(50)

    // Remove qualquer registro duplicado (mesmo minuto de início e fim)
    const vistos = new Set<string>()
    const unicos: RegistroSono[] = []
    for (const item of (data ?? [])) {
      const chave = `${item.inicio?.slice(0, 16)}_${item.fim?.slice(0, 16)}`
      if (!vistos.has(chave)) {
        vistos.add(chave)
        unicos.push(item)
      }
    }

    setRegistrosSono(unicos)
    setLoading(false)
  }, [bebeAtivo])

  const buscarAlimentacao = useCallback(async () => {
    if (!bebeAtivo) return
    setLoading(true)
    const { data } = await supabase.from('amamentacao').select('*')
      .eq('bebe_id', bebeAtivo.id).order('horario', { ascending: false }).limit(50)
    setRegistrosAlim(data ?? [])
    setLoading(false)
  }, [bebeAtivo])

  const buscarFralda = useCallback(async () => {
    if (!bebeAtivo) return
    setLoading(true)
    const { data } = await supabase.from('fraldas').select('*')
      .eq('bebe_id', bebeAtivo.id).order('horario', { ascending: false }).limit(50)
    setRegistrosFralda(data ?? [])
    setLoading(false)
  }, [bebeAtivo])

  const buscarOrdenha = useCallback(async () => {
    if (!bebeAtivo) return
    setLoading(true)
    const { data } = await supabase.from('ordenha').select('*')
      .eq('bebe_id', bebeAtivo.id).order('horario', { ascending: false }).limit(50)
    setRegistrosOrdenha(data ?? [])
    setLoading(false)
  }, [bebeAtivo])

  useRealtimeSync({
    bebeId: bebeAtivo?.id,
    tabelas: ['sono', 'amamentacao', 'fraldas', 'ordenha'],
    userId: user?.id,
    onChange: () => {
      if (aba === 'sono')        buscarSono()
      if (aba === 'alimentacao') buscarAlimentacao()
      if (aba === 'fralda')      buscarFralda()
      if (aba === 'ordenha')     buscarOrdenha()
    },
    onOutroUsuario: () => {
      setAvisandoSync(true)
      setTimeout(() => setAvisandoSync(false), 3000)
    },
  })

  const buscarAba = useCallback(() => {
    if (aba === 'sono')        buscarSono()
    else if (aba === 'alimentacao') buscarAlimentacao()
    else if (aba === 'fralda') buscarFralda()
    else                       buscarOrdenha()
  }, [aba, buscarSono, buscarAlimentacao, buscarFralda, buscarOrdenha])

  useEffect(() => {
    buscarAba()
    document.addEventListener('visibilitychange', buscarAba)
    return () => document.removeEventListener('visibilitychange', buscarAba)
  }, [buscarAba])

  const aoSalvar = () => { setModalConfig(null); buscarAba() }

  return (
    <div className="app-shell">
      <div className="page-content">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>

          {/* Título + refresh + toast de sync */}
          <div className="page-titulo-row">
            <h1 className="page-titulo">Histórico</h1>
            <AnimatePresence>
              {avisandoSync && (
                <motion.span className="rt-toast"
                  initial={{ opacity:0, x:10 }} animate={{ opacity:1, x:0 }}
                  exit={{ opacity:0 }} transition={{ duration:0.25 }}>
                  <Wifi size={12}/> Sincronizado
                </motion.span>
              )}
            </AnimatePresence>
            <button id="btn-refresh-historico" className="historico-refresh-btn"
              onClick={buscarAba} disabled={loading}>
              <RefreshCw size={16} className={loading ? 'spinning' : ''} />
            </button>
          </div>

          {/* Abas — scroll horizontal para caber 4 */}
          <div className="historico-abas historico-abas-scroll">
            {ABAS.map((a) => (
              <button key={a.id} id={`btn-aba-${a.id}`}
                className={`historico-aba-btn ${aba === a.id ? 'historico-aba-ativa' : ''}`}
                onClick={() => setAba(a.id)}
              >
                {a.label}
              </button>
            ))}
          </div>

          {/* Conteúdo */}
          <AnimatePresence mode="wait">
            <motion.div key={aba}
              initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.2 }}
            >
              {loading ? (
                <div className="historico-loading">
                  {[...Array(5)].map((_, i) => <div key={i} className="historico-skeleton" />)}
                </div>
              ) : (

                /* ============ SONO ============ */
                aba === 'sono' ? (
                  registrosSono.length === 0 ? (
                    <div className="historico-vazio"><Moon size={40} /><p>Nenhum sono registrado ainda.</p></div>
                  ) : (
                    <div className="historico-lista">
                      {registrosSono.map((r, i) => (
                        <motion.div key={r.id} className="historico-item"
                          initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: i * 0.03 }}
                        >
                          <div className="historico-item-icone">
                            {r.tipo === 'noite' ? <Moon size={18} /> : <Sun size={18} />}
                          </div>
                          <div className="historico-item-info">
                            <p className="historico-item-horario">
                              {formatHora(r.inicio)} → {r.fim ? formatHora(r.fim) : '...'}
                            </p>
                            <p className="historico-item-data">
                              {formatData(r.inicio)}{r.onde ? ` · ${r.onde}` : ''}
                            </p>
                          </div>
                          <div className="historico-item-direita">
                            {r.fim && (
                              <span className="historico-item-duracao">
                                <Clock size={11} /> {formatarDuracao(r.inicio, r.fim)}
                              </span>
                            )}
                            <button id={`btn-editar-sono-${r.id}`} className="historico-btn-editar"
                              onClick={() => setModalConfig({ modo: 'editar', categoria: 'sono', registro: r })}>
                              <Pencil size={13} />
                            </button>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  )

                /* ============ ALIMENTAÇÃO ============ */
                ) : aba === 'alimentacao' ? (
                  registrosAlim.length === 0 ? (
                    <div className="historico-vazio"><Baby size={40} /><p>Nenhuma alimentação registrada.</p></div>
                  ) : (
                    <div className="historico-lista">
                      {registrosAlim.map((r, i) => {
                        const ehPeito = r.tipo === 'peito'
                        return (
                          <motion.div key={r.id} className="historico-item"
                            initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: i * 0.03 }}
                          >
                            <div className="historico-item-icone">{ehPeito ? '🤱' : '🍼'}</div>
                            <div className="historico-item-info">
                              <p className="historico-item-horario">{formatHora(r.horario)}</p>
                              <p className="historico-item-data">
                                {formatData(r.horario)}
                                {ehPeito
                                  ? [r.lado && ` · ${r.lado}`, r.duracao_min && ` · ${r.duracao_min}min`].filter(Boolean).join('')
                                  : [r.volume_ml && ` · ${r.volume_ml}ml`, r.origem && ` · ${r.origem}`].filter(Boolean).join('')}
                              </p>
                            </div>
                            <div className="historico-item-direita">
                              <span className={`historico-badge ${ehPeito ? 'historico-badge-rosa' : 'historico-badge-azul'}`}>
                                {ehPeito ? 'peito' : r.origem ?? 'mamadeira'}
                              </span>
                              <button id={`btn-editar-alim-${r.id}`} className="historico-btn-editar"
                                onClick={() => setModalConfig({ modo: 'editar', categoria: 'amamentacao', registro: r })}>
                                <Pencil size={13} />
                              </button>
                            </div>
                          </motion.div>
                        )
                      })}
                    </div>
                  )

                /* ============ FRALDA ============ */
                ) : aba === 'fralda' ? (
                  registrosFralda.length === 0 ? (
                    <div className="historico-vazio">
                      <Droplets size={40} />
                      <p>Nenhuma fralda registrada.</p>
                      <p style={{ fontSize: '0.78rem' }}>Use o card 💧 na Home para registrar.</p>
                    </div>
                  ) : (
                    <div className="historico-lista">
                      {registrosFralda.map((r, i) => (
                        <motion.div key={r.id} className="historico-item"
                          initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: i * 0.03 }}
                        >
                          <div className="historico-item-icone" style={{ fontSize: '1.2rem' }}>
                            {r.tipo === 'xixi' ? '💛' : r.tipo === 'coco' ? '💩' : '💛💩'}
                          </div>
                          <div className="historico-item-info">
                            <p className="historico-item-horario">{formatHora(r.horario)}</p>
                            <p className="historico-item-data">{formatData(r.horario)}</p>
                          </div>
                          <div className="historico-item-direita">
                            <span className="historico-badge historico-badge-verde">
                              {FRALDA_LABEL[r.tipo]}
                            </span>
                            <button id={`btn-editar-fralda-${r.id}`} className="historico-btn-editar"
                              onClick={() => setModalConfig({ modo: 'editar', categoria: 'fralda', registro: r })}>
                              <Pencil size={13} />
                            </button>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  )

                /* ============ ORDENHA ============ */
                ) : (
                  registrosOrdenha.length === 0 ? (
                    <div className="historico-vazio">
                      <span style={{ fontSize: '2.5rem' }}>🤱</span>
                      <p>Nenhuma ordenha registrada.</p>
                      <p style={{ fontSize: '0.78rem' }}>Use o card 🤱 na Home para registrar.</p>
                    </div>
                  ) : (
                    <div className="historico-lista">
                      {registrosOrdenha.map((r, i) => (
                        <motion.div key={r.id} className="historico-item"
                          initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: i * 0.03 }}
                        >
                          <div className="historico-item-icone" style={{ fontSize: '1.2rem' }}>🤱</div>
                          <div className="historico-item-info">
                            <p className="historico-item-horario">{formatHora(r.horario)}</p>
                            <p className="historico-item-data">
                              {formatData(r.horario)}
                              {r.lado ? ` · ${LADO_LABEL[r.lado]}` : ''}
                              {r.duracao_min ? ` · ${r.duracao_min}min` : ''}
                            </p>
                          </div>
                          <div className="historico-item-direita">
                            {r.volume_ml && (
                              <span className="historico-badge historico-badge-roxo">
                                {r.volume_ml}ml
                              </span>
                            )}
                            <button id={`btn-editar-ordenha-${r.id}`} className="historico-btn-editar"
                              onClick={() => setModalConfig({ modo: 'editar', categoria: 'ordenha', registro: r })}>
                              <Pencil size={13} />
                            </button>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  )
                )
              )}
            </motion.div>
          </AnimatePresence>

        </motion.div>
      </div>

      <AnimatePresence>
        {modalConfig && (
          <RegistroModal config={modalConfig} onFechar={() => setModalConfig(null)} onSalvo={aoSalvar} />
        )}
      </AnimatePresence>

      <BottomNav />
    </div>
  )
}
