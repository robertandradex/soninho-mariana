import { useState, useEffect, useCallback, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Clock, Plus, CheckCircle2, Circle, ChevronDown, Sparkles, Check, Pill, Sun, Droplets, Milk, Bell } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useBebe } from '../contexts/BebeContext'
import { useAuth } from '../contexts/AuthContext'
import { useRealtimeSync } from '../hooks/useRealtimeSync'
import LembreteModal, { type LembreteItem } from './LembreteModal'
import {
  extrairInfoConclusao,
  alternarConclusaoLembrete,
  limparDescricaoLembrete,
  toLocalDateKey,
} from '../lib/lembretesService'

interface LembretesCardHomeProps {
  onAgendarNotificacoes?: (lembretes: LembreteItem[]) => void
}

function getHojeLocalKey(): string {
  return toLocalDateKey(new Date())
}

function IconeTitulo({ titulo }: { titulo: string }) {
  const t = titulo.toLowerCase()
  if (t.includes('vitamina') || t.includes('remedio') || t.includes('remédio') || t.includes('paracetamol') || t.includes('dipirona'))
    return <Pill size={18} />
  if (t.includes('sol')) return <Sun size={18} />
  if (t.includes('banho') || t.includes('higiene')) return <Droplets size={18} />
  if (t.includes('ordenha') || t.includes('leite')) return <Milk size={18} />
  return <Bell size={18} />
}

function formatarHora(dataHoraIso: string): string {
  try {
    const d = new Date(dataHoraIso)
    return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', hour12: false })
  } catch {
    return '10:00'
  }
}

export default function LembretesCardHome({ onAgendarNotificacoes }: LembretesCardHomeProps) {
  const { bebeAtivo } = useBebe()
  const { user, perfil } = useAuth()
  const [lembretes, setLembretes] = useState<LembreteItem[]>([])
  const [loading, setLoading] = useState(true)
  const [modalAberto, setModalAberto] = useState(false)
  const [lembreteParaEditar, setLembreteParaEditar] = useState<LembreteItem | null>(null)

  // Data local do dia atual (YYYY-MM-DD)
  const [hojeKey, setHojeKey] = useState<string>(getHojeLocalKey)

  // Controle de expansão dos itens concluídos
  const [mostrarConcluidos, setMostrarConcluidos] = useState(false)

  // Referência estável para onAgendarNotificacoes para evitar loops
  const onAgendarRef = useRef(onAgendarNotificacoes)
  useEffect(() => {
    onAgendarRef.current = onAgendarNotificacoes
  }, [onAgendarNotificacoes])

  // Atualiza data local na virada do dia ou quando o app volta do background
  useEffect(() => {
    const checarViradaDia = () => {
      const novaData = getHojeLocalKey()
      setHojeKey((antiga) => (antiga !== novaData ? novaData : antiga))
    }

    document.addEventListener('visibilitychange', checarViradaDia)
    window.addEventListener('focus', checarViradaDia)
    const interval = setInterval(checarViradaDia, 60_000)

    return () => {
      document.removeEventListener('visibilitychange', checarViradaDia)
      window.removeEventListener('focus', checarViradaDia)
      clearInterval(interval)
    }
  }, [])

  const buscarLembretes = useCallback(async (silencioso = false) => {
    if (!bebeAtivo) return
    if (!silencioso && lembretes.length === 0) {
      setLoading(true)
    }
    try {
      const { data } = await supabase
        .from('lembretes')
        .select('*')
        .eq('bebe_id', bebeAtivo.id)
        .eq('ativo', true)
        .order('data_hora', { ascending: true })

      const lista = (data as LembreteItem[]) || []
      setLembretes(lista)
      onAgendarRef.current?.(lista)
    } catch {
      /* silencioso */
    } finally {
      setLoading(false)
    }
  }, [bebeAtivo, lembretes.length])

  useEffect(() => {
    buscarLembretes()
  }, [buscarLembretes])

  const handleRealtimeChange = useCallback(() => {
    buscarLembretes(true)
  }, [buscarLembretes])

  // Escuta alterações em tempo real no Supabase da tabela lembretes
  useRealtimeSync({
    bebeId: bebeAtivo?.id,
    tabelas: ['lembretes'],
    userId: user?.id,
    onChange: handleRealtimeChange,
  })

  // Alterna status de conclusão salvando no banco para ambos os pais verem em tempo real
  const alternarConclusao = async (l: LembreteItem, e: React.MouseEvent) => {
    e.stopPropagation()
    const info = extrairInfoConclusao(l, hojeKey)
    const marcarComoFeito = !info.concluidoHoje

    const agoraIso = new Date().toISOString()
    const usuarioNome = perfil?.nome || user?.user_metadata?.nome || 'Responsável'

    // Atualização otimista imediata na interface
    setLembretes((prev) =>
      prev.map((item) => {
        if (item.id === l.id) {
          const cleanDesc = limparDescricaoLembrete(item.descricao)
          return {
            ...item,
            ultima_conclusao: marcarComoFeito ? agoraIso : null,
            concluido_por_nome: marcarComoFeito ? usuarioNome : null,
            descricao: marcarComoFeito
              ? (cleanDesc ? `${cleanDesc}\n[CONCLUIDO:${agoraIso}:${usuarioNome}:${user?.id || ''}]` : `[CONCLUIDO:${agoraIso}:${usuarioNome}:${user?.id || ''}]`)
              : (cleanDesc || null),
          }
        }
        return item
      })
    )

    // Persiste e sincroniza via Supabase Realtime
    await alternarConclusaoLembrete({
      lembrete: l,
      marcarComoFeito,
      usuarioNome,
      usuarioId: user?.id,
      hojeKey,
    })
  }

  // Divide entre pendentes para hoje e já concluídos hoje
  const pendentes = lembretes.filter((l) => !extrairInfoConclusao(l, hojeKey).concluidoHoje)
  const concluidos = lembretes.filter((l) => extrairInfoConclusao(l, hojeKey).concluidoHoje)

  return (
    <div className="napper-lembretes-card">
      <div className="lembretes-head">
        <div className="lembretes-head-left">
          <span className="lembretes-head-icon"><Clock size={20} /></span>
          <div>
            <h4 className="lembretes-head-title">Lembretes Diários</h4>
            <p className="lembretes-head-sub">Rotina e cuidados com {bebeAtivo?.nome || 'o bebê'}</p>
          </div>
        </div>

        <button
          id="btn-adicionar-lembrete-home"
          className="lembretes-btn-add"
          onClick={() => {
            setLembreteParaEditar(null)
            setModalAberto(true)
          }}
          title="Novo Lembrete"
        >
          <Plus size={16} /> Novo
        </button>
      </div>

      {loading && lembretes.length === 0 ? (
        <div style={{ padding: '0.75rem 0' }}>
          <div className="historico-skeleton" style={{ height: '44px', borderRadius: '12px' }} />
        </div>
      ) : lembretes.length === 0 ? (
        <div
          className="lembretes-vazio-card"
          onClick={() => {
            setLembreteParaEditar(null)
            setModalAberto(true)
          }}
        >
          <span className="lembretes-vazio-icon"><Pill size={22} /></span>
          <div>
            <p className="lembretes-vazio-title">Nenhum lembrete cadastrado</p>
            <p className="lembretes-vazio-desc">Toque para agendar (ex: Vitamina D às 10h todo dia)</p>
          </div>
        </div>
      ) : (
        <div className="lembretes-lista">
          {/* Se todos foram concluídos hoje, mostra card de celebração */}
          {pendentes.length === 0 && concluidos.length > 0 && (
            <motion.div
              className="lembretes-concluidos-banner"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.3 }}
            >
              <Sparkles size={20} className="text-emerald-400" />
              <div>
                <p className="lembretes-concluidos-title">Tudo pronto por hoje!</p>
                <p className="lembretes-concluidos-sub">
                  Todos os cuidados do dia foram realizados. Amanhã os lembretes reaparecem aqui.
                </p>
              </div>
            </motion.div>
          )}

          {/* Lembretes Pendentes de Hoje */}
          <AnimatePresence>
            {pendentes.map((l) => {
              const horaFormatada = formatarHora(l.data_hora)
              const descLimpa = limparDescricaoLembrete(l.descricao)

              return (
                <motion.div
                  key={l.id}
                  className="lembrete-item"
                  onClick={() => {
                    setLembreteParaEditar(l)
                    setModalAberto(true)
                  }}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.9, height: 0, margin: 0 }}
                  transition={{ duration: 0.25 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <button
                    type="button"
                    className="lembrete-checkbox"
                    onClick={(e) => alternarConclusao(l, e)}
                    aria-label="Marcar como feito"
                    title="Marcar como feito hoje"
                  >
                    <Circle size={22} />
                  </button>

                  <div className="lembrete-info">
                    <div className="lembrete-linha-superior">
                      <span className="lembrete-emoji"><IconeTitulo titulo={l.titulo} /></span>
                      <span className="lembrete-titulo">{l.titulo}</span>
                    </div>

                    <div className="lembrete-linha-sub">
                      <span className="lembrete-hora-tag">
                        <Clock size={11} /> {horaFormatada}
                      </span>
                      {l.recorrencia === 'diaria' && (
                        <span className="lembrete-rec-tag">Todo dia</span>
                      )}
                      {descLimpa && (
                        <span className="lembrete-nota-preview">• {descLimpa}</span>
                      )}
                    </div>
                  </div>

                  <span className="lembrete-acao-marcar">Marcar feito</span>
                </motion.div>
              )
            })}
          </AnimatePresence>

          {/* Seção de Concluídos Hoje (Recolhida / Expansível) */}
          {concluidos.length > 0 && (
            <div className="lembretes-concluidos-area">
              <button
                type="button"
                className="lembretes-concluidos-toggle"
                onClick={() => setMostrarConcluidos((v) => !v)}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Check size={14} className="text-emerald-400" />
                  <span>
                    {concluidos.length} {concluidos.length === 1 ? 'concluído hoje' : 'concluídos hoje'}
                  </span>
                </div>
                <ChevronDown
                  size={14}
                  style={{
                    transform: mostrarConcluidos ? 'rotate(180deg)' : 'none',
                    transition: 'transform 0.2s',
                  }}
                />
              </button>

              <AnimatePresence>
                {mostrarConcluidos && (
                  <motion.div
                    className="lembretes-concluidos-lista"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.2 }}
                  >
                    {concluidos.map((l) => {
                      const horaFormatada = formatarHora(l.data_hora)
                              const info = extrairInfoConclusao(l, hojeKey)
                      const descLimpa = limparDescricaoLembrete(l.descricao)

                      return (
                        <div
                          key={l.id}
                          className="lembrete-item lembrete-item-feito"
                          onClick={() => {
                            setLembreteParaEditar(l)
                            setModalAberto(true)
                          }}
                        >
                          <button
                            type="button"
                            className="lembrete-checkbox lembrete-checkbox-checked"
                            onClick={(e) => alternarConclusao(l, e)}
                            title="Desmarcar"
                          >
                            <CheckCircle2 size={20} />
                          </button>

                          <div className="lembrete-info">
                            <div className="lembrete-linha-superior">
                              <span className="lembrete-emoji"><IconeTitulo titulo={l.titulo} /></span>
                              <span className="lembrete-titulo lembrete-titulo-feito">
                                {l.titulo}
                              </span>
                            </div>

                            <div className="lembrete-linha-sub">
                              <span className="lembrete-hora-tag">
                                <Clock size={11} /> {horaFormatada}
                              </span>
                              {l.recorrencia === 'diaria' && (
                                <span className="lembrete-rec-tag">Todo dia</span>
                              )}
                              {descLimpa && (
                                <span className="lembrete-nota-preview">• {descLimpa}</span>
                              )}
                            </div>
                          </div>

                          <span className="lembrete-badge-feito">
                            {info.horaFormatada ? `Feito às ${info.horaFormatada}` : 'Feito hoje'}
                            {info.concluidoPorNome ? ` por ${info.concluidoPorNome}` : ''} ✓
                          </span>
                        </div>
                      )
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>
      )}

      {/* Modal de Criar / Editar Lembrete */}
      <AnimatePresence>
        {modalAberto && (
          <LembreteModal
            onFechar={() => setModalAberto(false)}
            onSalvo={() => {
              setModalAberto(false)
              buscarLembretes(true)
            }}
            lembreteEdicao={lembreteParaEditar}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
