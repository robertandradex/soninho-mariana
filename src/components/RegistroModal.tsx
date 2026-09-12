import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { supabase } from '../lib/supabase'
import { useBebe } from '../contexts/BebeContext'
import { useAuth } from '../contexts/AuthContext'
import type { RegistroSono, RegistroAmamentacao, RegistroFralda, RegistroOrdenha } from '../types'
import { X, Check, Trash2, Clock } from 'lucide-react'

// -----------------------------------------------------------------------
// Tipos suportados pelo modal
// -----------------------------------------------------------------------
export type TipoModal =
  | { modo: 'criar'; categoria: 'alimentacao' | 'fralda' | 'ordenha' }
  | { modo: 'editar'; categoria: 'sono';        registro: RegistroSono }
  | { modo: 'editar'; categoria: 'amamentacao'; registro: RegistroAmamentacao }
  | { modo: 'editar'; categoria: 'fralda';      registro: RegistroFralda }
  | { modo: 'editar'; categoria: 'ordenha';     registro: RegistroOrdenha }

interface RegistroModalProps {
  config: TipoModal
  onFechar: () => void
  onSalvo: () => void
}

// Converte Date para string no formato datetime-local
function toDatetimeLocal(d: Date) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function toLocalDatetime(iso: string) {
  return toDatetimeLocal(new Date(iso))
}

export default function RegistroModal({ config, onFechar, onSalvo }: RegistroModalProps) {
  const { bebeAtivo } = useBebe()
  const { user } = useAuth()
  const [loading, setLoading] = useState(false)
  const [confirmandoDelete, setConfirmandoDelete] = useState(false)
  const [sucesso, setSucesso] = useState('')

  // --- tipo de alimentação (quando criar) ---
  const [tipoAlim, setTipoAlim] = useState<'mamadeira' | 'peito'>('mamadeira')

  // --- campos de amamentação (peito) ---
  const [lado, setLado] = useState<'esquerdo' | 'direito' | 'ambos'>('esquerdo')
  const [duracaoMin, setDuracaoMin] = useState('')

  // --- campos de mamadeira ---
  const [volumeMl, setVolumeMl] = useState('')
  const [origemMamadeira, setOrigemMamadeira] = useState<'formula' | 'ordenhado'>('formula')

  // --- horário do registro (alimentação e fralda) ---
  const [horario, setHorario] = useState(toDatetimeLocal(new Date()))

  // --- campos de fralda ---
  const [tipoFralda, setTipoFralda] = useState<'xixi' | 'coco' | 'ambos'>('xixi')

  // --- campos de ordenha ---
  const [ordVolume, setOrdVolume] = useState('')
  const [ordLado, setOrdLado]     = useState<'esquerdo' | 'direito' | 'ambos'>('ambos')
  const [ordDuracao, setOrdDuracao] = useState('')

  // --- campos de sono (edição) ---
  const [sonoInicio, setSonoInicio] = useState('')
  const [sonoFim, setSonoFim] = useState('')
  const [sonoTipo, setSonoTipo] = useState<'soneca' | 'noite'>('soneca')
  const [sonoOnde, setSonoOnde] = useState('')

  // Preenche campos ao editar
  useEffect(() => {
    if (config.modo === 'editar') {
      if (config.categoria === 'sono') {
        const r = config.registro
        setSonoInicio(toLocalDatetime(r.inicio))
        setSonoFim(r.fim ? toLocalDatetime(r.fim) : '')
        setSonoTipo(r.tipo)
        setSonoOnde(r.onde ?? '')
      }
      if (config.categoria === 'amamentacao') {
        const r = config.registro
        setTipoAlim(r.tipo === 'peito' ? 'peito' : 'mamadeira')
        setLado((r.lado as 'esquerdo' | 'direito' | 'ambos') ?? 'esquerdo')
        setDuracaoMin(r.duracao_min?.toString() ?? '')
        setVolumeMl(r.volume_ml?.toString() ?? '')
        setOrigemMamadeira((r.origem as 'formula' | 'ordenhado') ?? 'formula')
        setHorario(toLocalDatetime(r.horario))
      }
      if (config.categoria === 'fralda') {
        const r = config.registro
        setTipoFralda(r.tipo)
        setHorario(toLocalDatetime(r.horario))
      }
      if (config.categoria === 'ordenha') {
        const r = config.registro
        setOrdVolume(r.volume_ml?.toString() ?? '')
        setOrdLado((r.lado as 'esquerdo' | 'direito' | 'ambos') ?? 'ambos')
        setOrdDuracao(r.duracao_min?.toString() ?? '')
        setHorario(toLocalDatetime(r.horario))
      }
    }
    // Reseta horário para agora ao abrir modal de criar
    if (config.modo === 'criar') {
      setHorario(toDatetimeLocal(new Date()))
    }
  }, [config])

  const titulo = () => {
    if (config.modo === 'criar') {
      if (config.categoria === 'alimentacao') return '🍼 Registrar Alimentação'
      if (config.categoria === 'fralda')      return '💧 Registrar Fralda'
      if (config.categoria === 'ordenha')     return '🤱 Registrar Ordenha'
    }
    if (config.modo === 'editar') {
      if (config.categoria === 'sono')        return '🌙 Editar Sono'
      if (config.categoria === 'amamentacao') return '✏️ Editar Alimentação'
      if (config.categoria === 'fralda')      return '✏️ Editar Fralda'
      if (config.categoria === 'ordenha')     return '✏️ Editar Ordenha'
    }
    return 'Registro'
  }

  const salvar = async () => {
    if (!bebeAtivo || !user) return
    setLoading(true)

    try {
      const horarioISO = new Date(horario).toISOString()

      if (config.modo === 'criar') {
        if (config.categoria === 'alimentacao') {
          await supabase.from('amamentacao').insert({
            bebe_id: bebeAtivo.id,
            tipo: tipoAlim,
            lado: tipoAlim === 'peito' ? lado : null,
            duracao_min: tipoAlim === 'peito' && duracaoMin ? parseInt(duracaoMin) : null,
            volume_ml: tipoAlim === 'mamadeira' && volumeMl ? parseFloat(volumeMl) : null,
            origem: tipoAlim === 'mamadeira' ? origemMamadeira : null,
            horario: horarioISO,
            registrado_por: user.id,
          })
        }
        if (config.categoria === 'fralda') {
          await supabase.from('fraldas').insert({
            bebe_id: bebeAtivo.id,
            tipo: tipoFralda,
            horario: horarioISO,
            registrado_por: user.id,
          })
        }
        if (config.categoria === 'ordenha') {
          await supabase.from('ordenha').insert({
            bebe_id: bebeAtivo.id,
            volume_ml: ordVolume ? parseFloat(ordVolume) : null,
            lado: ordLado,
            duracao_min: ordDuracao ? parseInt(ordDuracao) : null,
            horario: horarioISO,
            registrado_por: user.id,
          })
        }
      }

      if (config.modo === 'editar') {
        if (config.categoria === 'sono') {
          await supabase.from('sono').update({
            inicio: new Date(sonoInicio).toISOString(),
            fim: sonoFim ? new Date(sonoFim).toISOString() : null,
            tipo: sonoTipo,
            onde: sonoOnde || null,
          }).eq('id', config.registro.id)
        }
        if (config.categoria === 'fralda') {
          await supabase.from('fraldas').update({
            tipo: tipoFralda,
            horario: new Date(horario).toISOString(),
          }).eq('id', config.registro.id)
        }
        if (config.categoria === 'ordenha') {
          await supabase.from('ordenha').update({
            volume_ml: ordVolume ? parseFloat(ordVolume) : null,
            lado: ordLado,
            duracao_min: ordDuracao ? parseInt(ordDuracao) : null,
            horario: new Date(horario).toISOString(),
          }).eq('id', config.registro.id)
        }
      }

      setSucesso('Salvo! ✓')
      setTimeout(() => { onSalvo(); onFechar() }, 900)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const deletar = async () => {
    if (config.modo !== 'editar') return
    setLoading(true)
    try {
      const tabela = config.categoria === 'sono' ? 'sono'
        : config.categoria === 'amamentacao' ? 'amamentacao'
        : config.categoria === 'fralda'      ? 'fraldas'
        : 'ordenha'
      await supabase.from(tabela).delete().eq('id', config.registro.id)
      onSalvo()
      onFechar()
    } finally {
      setLoading(false)
    }
  }

  return (
    <motion.div
      className="modal-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onFechar}
    >
      <motion.div
        className="modal-card"
        initial={{ opacity: 0, y: 60, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 60, scale: 0.95 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h3 className="modal-titulo">{titulo()}</h3>
          <button id="btn-fechar-modal" onClick={onFechar} className="modal-fechar">
            <X size={20} />
          </button>
        </div>

        {sucesso ? (
          <div className="modal-sucesso">
            <Check size={32} />
            <p>{sucesso}</p>
          </div>
        ) : (
          <>
            <div className="modal-form">

            {/* ============ ALIMENTAÇÃO ============ */}
            {(config.modo === 'criar'
              ? config.categoria === 'alimentacao'
              : config.categoria === 'amamentacao') && (
              <>
                {/* Seletor de tipo */}
                <label className="modal-label">Tipo</label>
                <div className="modal-chips">
                  {([
                    { v: 'mamadeira' as const, label: '🍼 Mamadeira' },
                    { v: 'peito'    as const, label: '🤱 Peito'     },
                  ]).map(({ v, label }) => (
                    <button
                      key={v}
                      id={`btn-tipo-alim-${v}`}
                      className={`ob-chip ${tipoAlim === v ? 'ob-chip-ativo' : ''}`}
                      onClick={() => setTipoAlim(v)}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* Campos de MAMADEIRA */}
                {tipoAlim === 'mamadeira' && (
                  <>
                    <label className="modal-label">Volume (ml)</label>
                    <input
                      id="input-volume-mamadeira"
                      type="number" min="10" max="300" step="5"
                      placeholder="ex: 120"
                      value={volumeMl}
                      onChange={(e) => setVolumeMl(e.target.value)}
                      className="ob-input"
                    />
                    <label className="modal-label">Origem do leite</label>
                    <div className="modal-chips">
                      {([
                        { v: 'formula'  as const, label: '🧴 Fórmula'  },
                        { v: 'ordenhado' as const, label: '🤱 Ordenhado' },
                      ]).map(({ v, label }) => (
                        <button
                          key={v}
                          id={`btn-origem-${v}`}
                          className={`ob-chip ${origemMamadeira === v ? 'ob-chip-ativo' : ''}`}
                          onClick={() => setOrigemMamadeira(v)}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </>
                )}

                {/* Campos de PEITO */}
                {tipoAlim === 'peito' && (
                  <>
                    <label className="modal-label">Lado</label>
                    <div className="modal-chips">
                      {([
                        { v: 'esquerdo' as const, label: '◀ Esquerdo' },
                        { v: 'direito'  as const, label: 'Direito ▶'  },
                        { v: 'ambos'    as const, label: '⬛ Ambos'   },
                      ]).map(({ v, label }) => (
                        <button
                          key={v}
                          id={`btn-lado-${v}`}
                          className={`ob-chip ${lado === v ? 'ob-chip-ativo' : ''}`}
                          onClick={() => setLado(v)}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <label className="modal-label">Duração (min, opcional)</label>
                    <input
                      id="input-duracao-amamentacao"
                      type="number" min="1" max="60"
                      placeholder="ex: 15"
                      value={duracaoMin}
                      onChange={(e) => setDuracaoMin(e.target.value)}
                      className="ob-input"
                    />
                  </>
                )}

                {/* Campo de horário — pré-preenchido com agora, editável */}
                <label className="modal-label">
                  <Clock size={12} style={{ display: 'inline', marginRight: 4 }} />
                  Horário
                </label>
                <input
                  id="input-horario-alim"
                  type="datetime-local"
                  value={horario}
                  onChange={(e) => setHorario(e.target.value)}
                  className="ob-input ob-input-time-edit"
                />
                <p className="modal-hint">Ajuste se o registro for de alguns minutos atrás</p>
              </>
            )}

            {/* ============ FRALDA criar ============ */}
            {(config.modo === 'criar' && config.categoria === 'fralda' ||
              config.modo === 'editar' && config.categoria === 'fralda') && (
              <>
                <label className="modal-label">Tipo</label>
                <div className="modal-chips">
                  {([
                    { v: 'xixi'  as const, label: '💛 Xixi'  },
                    { v: 'coco'  as const, label: '💩 Cocô'  },
                    { v: 'ambos' as const, label: '💛💩 Ambos' },
                  ]).map(({ v, label }) => (
                    <button
                      key={v}
                      id={`btn-fralda-${v}`}
                      className={`ob-chip ${tipoFralda === v ? 'ob-chip-ativo' : ''}`}
                      onClick={() => setTipoFralda(v)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <label className="modal-label">
                  <Clock size={12} style={{ display: 'inline', marginRight: 4 }} />
                  Horário
                </label>
                <input
                  id="input-horario-fralda"
                  type="datetime-local"
                  value={horario}
                  onChange={(e) => setHorario(e.target.value)}
                  className="ob-input ob-input-time-edit"
                />
                <p className="modal-hint">Ajuste se a troca foi alguns minutos atrás</p>
              </>
            )}

            {/* ============ ORDENHA criar/editar ============ */}
            {(config.modo === 'criar' && config.categoria === 'ordenha' ||
              config.modo === 'editar' && config.categoria === 'ordenha') && (
              <>
                <label className="modal-label">Volume ordenhado (ml, opcional)</label>
                <input
                  id="input-ord-volume"
                  type="number" min="10" max="500" step="5"
                  placeholder="ex: 80"
                  value={ordVolume}
                  onChange={(e) => setOrdVolume(e.target.value)}
                  className="ob-input"
                />
                <label className="modal-label">Lado</label>
                <div className="modal-chips">
                  {([
                    { v: 'esquerdo' as const, label: '◀ Esquerdo' },
                    { v: 'direito'  as const, label: 'Direito ▶'  },
                    { v: 'ambos'    as const, label: '⬛ Ambos'   },
                  ]).map(({ v, label }) => (
                    <button
                      key={v}
                      id={`btn-ord-lado-${v}`}
                      className={`ob-chip ${ordLado === v ? 'ob-chip-ativo' : ''}`}
                      onClick={() => setOrdLado(v)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <label className="modal-label">Duração (min, opcional)</label>
                <input
                  id="input-ord-duracao"
                  type="number" min="1" max="60"
                  placeholder="ex: 15"
                  value={ordDuracao}
                  onChange={(e) => setOrdDuracao(e.target.value)}
                  className="ob-input"
                />
                <label className="modal-label">
                  <Clock size={12} style={{ display: 'inline', marginRight: 4 }} />
                  Horário
                </label>
                <input
                  id="input-horario-ordenha"
                  type="datetime-local"
                  value={horario}
                  onChange={(e) => setHorario(e.target.value)}
                  className="ob-input ob-input-time-edit"
                />
                <p className="modal-hint">Ajuste se a ordenha foi alguns minutos atrás</p>
              </>
            )}

            {/* ============ EDITAR SONO ============ */}
            {config.modo === 'editar' && config.categoria === 'sono' && (
              <>
                <label className="modal-label">Início</label>
                <input
                  id="input-sono-inicio"
                  type="datetime-local"
                  value={sonoInicio}
                  onChange={(e) => setSonoInicio(e.target.value)}
                  className="ob-input"
                />
                <label className="modal-label">Fim</label>
                <input
                  id="input-sono-fim"
                  type="datetime-local"
                  value={sonoFim}
                  onChange={(e) => setSonoFim(e.target.value)}
                  className="ob-input"
                />
                <label className="modal-label">Tipo</label>
                <div className="modal-chips">
                  {([
                    { v: 'soneca' as const, label: '☀️ Soneca' },
                    { v: 'noite'  as const, label: '🌙 Noite'  },
                  ]).map(({ v, label }) => (
                    <button
                      key={v}
                      id={`btn-tipo-sono-${v}`}
                      className={`ob-chip ${sonoTipo === v ? 'ob-chip-ativo' : ''}`}
                      onClick={() => setSonoTipo(v)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <label className="modal-label">Onde (opcional)</label>
                <input
                  id="input-sono-onde"
                  type="text"
                  placeholder="ex: berço, colo, carrinho"
                  value={sonoOnde}
                  onChange={(e) => setSonoOnde(e.target.value)}
                  className="ob-input"
                />
              </>
            )}
            </div>

            {/* ---- Botões de ação ---- */}
            <div className="modal-acoes">
              {config.modo === 'editar' && !confirmandoDelete && (
                <button
                  id="btn-deletar-registro"
                  className="modal-btn-deletar"
                  onClick={() => setConfirmandoDelete(true)}
                >
                  <Trash2 size={16} /> Excluir registro
                </button>
              )}
              {confirmandoDelete && (
                <div className="modal-confirmar-delete">
                  <span>Confirmar exclusão?</span>
                  <button onClick={deletar} className="modal-btn-deletar">Sim, excluir</button>
                  <button onClick={() => setConfirmandoDelete(false)} className="ob-btn-voltar">Cancelar</button>
                </div>
              )}
              <button
                id="btn-salvar-registro"
                className="ob-btn-avancar"
                onClick={salvar}
                disabled={loading}
              >
                {loading ? <span className="auth-spinner" /> : config.modo === 'editar' ? 'Salvar alterações' : 'Registrar'}
              </button>
            </div>
          </>
        )}
      </motion.div>
    </motion.div>
  )
}

