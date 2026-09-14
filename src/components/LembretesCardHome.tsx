import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Clock, Plus, CheckCircle2, Circle } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useBebe } from '../contexts/BebeContext'
import { useAuth } from '../contexts/AuthContext'
import { useRealtimeSync } from '../hooks/useRealtimeSync'
import LembreteModal, { type LembreteItem } from './LembreteModal'

interface LembretesCardHomeProps {
  onAgendarNotificacoes?: (lembretes: LembreteItem[]) => void
}

function getEmojiTitulo(titulo: string): string {
  const t = titulo.toLowerCase()
  if (t.includes('vitamina') || t.includes('d')) return '💊'
  if (t.includes('sol') || t.includes('banho de sol')) return '🌞'
  if (t.includes('banho') || t.includes('higiene')) return '🧴'
  if (t.includes('remedio') || t.includes('remédio')) return '🩺'
  if (t.includes('ordenha') || t.includes('leite')) return '🥛'
  return '⏰'
}

function formatarHora(dataHoraIso: string): string {
  try {
    const d = new Date(dataHoraIso)
    return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  } catch {
    return '10:00'
  }
}

export default function LembretesCardHome({ onAgendarNotificacoes }: LembretesCardHomeProps) {
  const { bebeAtivo } = useBebe()
  const { user } = useAuth()
  const [lembretes, setLembretes] = useState<LembreteItem[]>([])
  const [loading, setLoading] = useState(true)
  const [modalAberto, setModalAberto] = useState(false)
  const [lembreteParaEditar, setLembreteParaEditar] = useState<LembreteItem | null>(null)
  const [concluidosHoje, setConcluidosHoje] = useState<Record<string, boolean>>({})

  const hojeStr = new Date().toISOString().split('T')[0]

  // Carrega status de conclusão local para hoje
  useEffect(() => {
    try {
      const raw = localStorage.getItem(`mariana_lembretes_check_${hojeStr}`)
      if (raw) setConcluidosHoje(JSON.parse(raw))
    } catch {
      /* silencioso */
    }
  }, [hojeStr])

  const alternarConclusao = (id: string, e: React.MouseEvent) => {
    e.stopPropagation()
    setConcluidosHoje((prev) => {
      const proximo = { ...prev, [id]: !prev[id] }
      try {
        localStorage.setItem(`mariana_lembretes_check_${hojeStr}`, JSON.stringify(proximo))
      } catch {
        /* silencioso */
      }
      return proximo
    })
  }

  const buscarLembretes = useCallback(async () => {
    if (!bebeAtivo) return
    setLoading(true)
    try {
      const { data } = await supabase
        .from('lembretes')
        .select('*')
        .eq('bebe_id', bebeAtivo.id)
        .eq('ativo', true)
        .order('data_hora', { ascending: true })

      const lista = (data as LembreteItem[]) || []
      setLembretes(lista)
      if (onAgendarNotificacoes) {
        onAgendarNotificacoes(lista)
      }
    } catch {
      /* silencioso */
    } finally {
      setLoading(false)
    }
  }, [bebeAtivo, onAgendarNotificacoes])

  useEffect(() => {
    buscarLembretes()
  }, [buscarLembretes])

  useRealtimeSync({
    bebeId: bebeAtivo?.id,
    tabelas: ['lembretes'],
    userId: user?.id,
    onChange: buscarLembretes,
  })

  return (
    <div className="napper-lembretes-card">
      <div className="lembretes-head">
        <div className="lembretes-head-left">
          <span className="lembretes-head-icon">⏰</span>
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

      {loading ? (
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
          <span className="lembretes-vazio-icon">💊</span>
          <div>
            <p className="lembretes-vazio-title">Nenhum lembrete para hoje</p>
            <p className="lembretes-vazio-desc">Toque para marcar horário (ex: Vitamina D às 10h todo dia)</p>
          </div>
        </div>
      ) : (
        <div className="lembretes-lista">
          {lembretes.map((l) => {
            const feito = !!concluidosHoje[l.id]
            const horaFormatada = formatarHora(l.data_hora)
            const emoji = getEmojiTitulo(l.titulo)

            return (
              <motion.div
                key={l.id}
                className={`lembrete-item ${feito ? 'lembrete-item-feito' : ''}`}
                onClick={() => {
                  setLembreteParaEditar(l)
                  setModalAberto(true)
                }}
                whileTap={{ scale: 0.98 }}
              >
                <button
                  type="button"
                  className={`lembrete-checkbox ${feito ? 'lembrete-checkbox-checked' : ''}`}
                  onClick={(e) => alternarConclusao(l.id, e)}
                  aria-label={feito ? 'Desmarcar' : 'Marcar como feito'}
                >
                  {feito ? <CheckCircle2 size={20} /> : <Circle size={20} />}
                </button>

                <div className="lembrete-info">
                  <div className="lembrete-linha-superior">
                    <span className="lembrete-emoji">{emoji}</span>
                    <span className={`lembrete-titulo ${feito ? 'lembrete-titulo-feito' : ''}`}>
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
                    {l.descricao && (
                      <span className="lembrete-nota-preview">• {l.descricao}</span>
                    )}
                  </div>
                </div>

                {feito && <span className="lembrete-badge-feito">Feito hoje ✓</span>}
              </motion.div>
            )
          })}
        </div>
      )}

      {/* Modal de Criar / Editar Lembrete */}
      <AnimatePresence>
        {modalAberto && (
          <LembreteModal
            onFechar={() => setModalAberto(false)}
            onSalvo={() => {
              setModalAberto(false)
              buscarLembretes()
            }}
            lembreteEdicao={lembreteParaEditar}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
