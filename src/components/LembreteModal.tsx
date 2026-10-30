import { useState } from 'react'
import { motion } from 'framer-motion'
import { X, Bell, Clock, Check, Save } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useBebe } from '../contexts/BebeContext'
import { useAuth } from '../contexts/AuthContext'

import { limparDescricaoLembrete } from '../lib/lembretesService'

export interface LembreteItem {
  id: string
  bebe_id: string
  titulo: string
  descricao?: string | null
  data_hora: string
  recorrencia: 'nenhuma' | 'diaria' | 'semanal' | 'mensal'
  ativo: boolean
  registrado_por?: string
  ultima_conclusao?: string | null
  concluido_por_nome?: string | null
}

interface LembreteModalProps {
  onFechar: () => void
  onSalvo: () => void
  lembreteEdicao?: LembreteItem | null
}

const SUGESTOES = [
  { emoji: '💊', titulo: 'Vitamina D', hora: '10:00' },
  { emoji: '🌞', titulo: 'Banho de Sol', hora: '08:30' },
  { emoji: '🧴', titulo: 'Hora do Banho', hora: '18:30' },
  { emoji: '🩺', titulo: 'Remédio', hora: '14:00' },
  { emoji: '🥛', titulo: 'Ordenha', hora: '15:00' },
]

export default function LembreteModal({ onFechar, onSalvo, lembreteEdicao }: LembreteModalProps) {
  const { bebeAtivo } = useBebe()
  const { user } = useAuth()

  const [titulo, setTitulo] = useState(() => lembreteEdicao?.titulo || 'Vitamina D')
  const [hora, setHora] = useState(() => {
    if (lembreteEdicao?.data_hora) {
      const d = new Date(lembreteEdicao.data_hora)
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
    }
    return '10:00'
  })

  const [recorrencia, setRecorrencia] = useState<'diaria' | 'nenhuma'>(() => {
    if (lembreteEdicao?.recorrencia === 'nenhuma') return 'nenhuma'
    return 'diaria'
  })

  const [descricao, setDescricao] = useState(() => limparDescricaoLembrete(lembreteEdicao?.descricao))
  const [salvando, setSalvando] = useState(false)
  const [sucesso, setSucesso] = useState(false)

  const aplicarSugestao = (sug: { titulo: string; hora: string }) => {
    setTitulo(sug.titulo)
    setHora(sug.hora)
  }

  const handleSalvar = async () => {
    if (!bebeAtivo || !user || !titulo.trim()) return

    setSalvando(true)
    try {
      // Monta data_hora com o horário escolhido
      const [h, m] = hora.split(':').map(Number)
      const dataAlvo = new Date()
      dataAlvo.setHours(h || 10, m || 0, 0, 0)
      if (recorrencia === 'nenhuma' && dataAlvo.getTime() < Date.now()) {
        dataAlvo.setDate(dataAlvo.getDate() + 1)
      }

      if (lembreteEdicao) {
        await supabase
          .from('lembretes')
          .update({
            titulo: titulo.trim(),
            descricao: descricao.trim() || null,
            data_hora: dataAlvo.toISOString(),
            recorrencia,
            ativo: true,
          })
          .eq('id', lembreteEdicao.id)
      } else {
        await supabase.from('lembretes').insert({
          bebe_id: bebeAtivo.id,
          titulo: titulo.trim(),
          descricao: descricao.trim() || null,
          data_hora: dataAlvo.toISOString(),
          recorrencia,
          ativo: true,
          registrado_por: user.id,
        })
      }

      setSucesso(true)
      setTimeout(() => {
        onSalvo()
        onFechar()
      }, 500)
    } catch (err) {
      console.error('Erro ao salvar lembrete:', err)
      alert('Erro ao salvar lembrete.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="napper-drawer-root">
      <motion.div
        className="napper-drawer-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onFechar}
      />

      <motion.div
        className="napper-drawer-sheet napper-drawer-sheet-has-footer"
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', damping: 28, stiffness: 300 }}
      >
        <div className="napper-drawer-drag-handle" />

        <div className="napper-drawer-header">
          <div>
            <h3 className="napper-drawer-title">
              {lembreteEdicao ? 'Editar Lembrete' : 'Novo Lembrete Diário'}
            </h3>
            <p className="napper-drawer-subtitle">
              Alerta com notificação e destaque na tela inicial
            </p>
          </div>
          <button className="napper-drawer-close" onClick={onFechar} aria-label="Fechar">
            <X size={20} />
          </button>
        </div>

        <div className="napper-drawer-body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {/* Sugestões rápidas 1-tap */}
          <div>
            <label className="modal-label">Sugestões comuns</label>
            <div className="modal-chips" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
              {SUGESTOES.map((sug) => (
                <button
                  key={sug.titulo}
                  type="button"
                  className={`ob-chip ${titulo === sug.titulo ? 'ob-chip-ativo' : ''}`}
                  onClick={() => aplicarSugestao(sug)}
                >
                  <span>{sug.emoji}</span>
                  <span>{sug.titulo}</span>
                  <span style={{ opacity: 0.6, fontSize: '0.75rem' }}>{sug.hora}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Título do Lembrete */}
          <div>
            <label className="modal-label" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Bell size={14} /> Nome do Lembrete
            </label>
            <input
              type="text"
              placeholder="Ex: Vitamina D, Remédio, Banho..."
              className="ob-input"
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
            />
          </div>

          {/* Horário */}
          <div>
            <label className="modal-label" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Clock size={14} /> Marcar para que horas?
            </label>
            <input
              type="time"
              className="ob-input ob-input-time-edit"
              style={{ fontSize: '1.25rem', fontWeight: 600 }}
              value={hora}
              onChange={(e) => setHora(e.target.value)}
            />
          </div>

          {/* Frequência */}
          <div>
            <label className="modal-label">Frequência</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
              <button
                type="button"
                className={`ob-chip ${recorrencia === 'diaria' ? 'ob-chip-ativo' : ''}`}
                onClick={() => setRecorrencia('diaria')}
                style={{ justifyContent: 'center', padding: '0.7rem' }}
              >
                🔄 Todo dia (10h)
              </button>
              <button
                type="button"
                className={`ob-chip ${recorrencia === 'nenhuma' ? 'ob-chip-ativo' : ''}`}
                onClick={() => setRecorrencia('nenhuma')}
                style={{ justifyContent: 'center', padding: '0.7rem' }}
              >
                ⏰ Apenas uma vez
              </button>
            </div>
          </div>

          {/* Notas Adicionais */}
          <div>
            <label className="modal-label">Notas / Instruções (opcional)</label>
            <input
              type="text"
              placeholder="Ex: 2 gotinhas pela manhã..."
              className="ob-input"
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
            />
          </div>
        </div>

        {/* Rodapé fixo com Botão Salvar Lembrete */}
        <div className="napper-drawer-footer">
          <button
            className="btn-salvar-destaque"
            onClick={handleSalvar}
            disabled={salvando || sucesso || !titulo.trim()}
          >
            {sucesso ? (
              <>
                <Check size={20} strokeWidth={2.4} /> <span>Lembrete Ativado!</span>
              </>
            ) : salvando ? (
              <>
                <span className="auth-spinner" style={{ width: 18, height: 18 }} />
                <span>Salvando lembrete...</span>
              </>
            ) : (
              <>
                <Save size={20} strokeWidth={2.4} /> <span>Salvar Lembrete</span>
              </>
            )}
          </button>
        </div>
      </motion.div>
    </div>
  )
}
