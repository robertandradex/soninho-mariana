import { useState } from 'react'
import { motion } from 'framer-motion'
import { X, Scale, Ruler, Calendar, Check, Save } from 'lucide-react'
import { useBebe } from '../contexts/BebeContext'
import { useAuth } from '../contexts/AuthContext'
import { salvarMedida } from '../lib/medidasService'
import type { RegistroMedida } from '../lib/medidasService'

interface MedidaModalProps {
  onFechar: () => void
  onSalvo: () => void
  medidaEdicao?: RegistroMedida | null
}

export default function MedidaModal({ onFechar, onSalvo, medidaEdicao }: MedidaModalProps) {
  const { bebeAtivo } = useBebe()
  const { user } = useAuth()

  const [data, setData] = useState(() => {
    if (medidaEdicao?.data) return medidaEdicao.data
    return new Date().toISOString().split('T')[0]
  })

  const [pesoStr, setPesoStr] = useState(() => {
    if (medidaEdicao?.peso_kg) return String(medidaEdicao.peso_kg)
    return ''
  })

  const [alturaStr, setAlturaStr] = useState(() => {
    if (medidaEdicao?.altura_cm) return String(medidaEdicao.altura_cm)
    return ''
  })

  const [perimetroStr, setPerimetroStr] = useState(() => {
    if (medidaEdicao?.perimetro_cefalico_cm) return String(medidaEdicao.perimetro_cefalico_cm)
    return ''
  })

  const [observacao, setObservacao] = useState(() => medidaEdicao?.observacao || '')
  const [salvando, setSalvando] = useState(false)
  const [sucesso, setSucesso] = useState(false)

  const handleSalvar = async () => {
    if (!bebeAtivo) return

    const pesoNum = pesoStr ? parseFloat(pesoStr.replace(',', '.')) : null
    const altNum = alturaStr ? parseFloat(alturaStr.replace(',', '.')) : null
    const perimNum = perimetroStr ? parseFloat(perimetroStr.replace(',', '.')) : null

    if (!pesoNum && !altNum) {
      alert('Informe ao menos o peso ou a altura.')
      return
    }

    setSalvando(true)
    try {
      await salvarMedida(
        {
          id: medidaEdicao?.id,
          bebe_id: bebeAtivo.id,
          data,
          peso_kg: pesoNum,
          altura_cm: altNum,
          perimetro_cefalico_cm: perimNum,
          observacao: observacao.trim() || null,
        },
        user?.id
      )
      setSucesso(true)
      setTimeout(() => {
        onSalvo()
        onFechar()
      }, 500)
    } catch (err) {
      console.error('Erro ao salvar medida:', err)
      alert('Erro ao salvar medida.')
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
        className="napper-drawer-sheet"
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', damping: 28, stiffness: 300 }}
      >
        <div className="napper-drawer-drag-handle" />

        <div className="napper-drawer-header">
          <div>
            <h3 className="napper-drawer-title">
              {medidaEdicao ? 'Editar Medida' : 'Registrar Peso & Altura'}
            </h3>
            <p className="napper-drawer-subtitle">
              Acompanhamento oficial na Curva SBP/OMS
            </p>
          </div>
          <button className="napper-drawer-close" onClick={onFechar} aria-label="Fechar">
            <X size={20} />
          </button>
        </div>

        <div style={{ padding: '0.5rem 0', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {/* Data da Medição */}
          <div>
            <label className="modal-label" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Calendar size={14} /> Data da medição
            </label>
            <input
              type="date"
              className="ob-input"
              value={data}
              onChange={(e) => setData(e.target.value)}
              max={new Date().toISOString().split('T')[0]}
            />
          </div>

          {/* Grid Peso e Altura */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div>
              <label className="modal-label" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Scale size={14} /> Peso (kg)
              </label>
              <input
                type="number"
                step="0.01"
                placeholder="Ex: 4.15"
                className="ob-input"
                value={pesoStr}
                onChange={(e) => setPesoStr(e.target.value)}
              />
              <span style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.4)', marginTop: '0.2rem', display: 'block' }}>
                {pesoStr && !isNaN(parseFloat(pesoStr.replace(',', '.')))
                  ? `= ${(parseFloat(pesoStr.replace(',', '.')) * 1000).toFixed(0)} gramas`
                  : 'Em quilogramas (kg)'}
              </span>
            </div>

            <div>
              <label className="modal-label" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Ruler size={14} /> Comprimento (cm)
              </label>
              <input
                type="number"
                step="0.1"
                placeholder="Ex: 53.5"
                className="ob-input"
                value={alturaStr}
                onChange={(e) => setAlturaStr(e.target.value)}
              />
              <span style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.4)', marginTop: '0.2rem', display: 'block' }}>
                Em centímetros (cm)
              </span>
            </div>
          </div>

          {/* Perímetro Cefálico (Opcional) */}
          <div>
            <label className="modal-label">Perímetro Cefálico (cm) • Opcional</label>
            <input
              type="number"
              step="0.1"
              placeholder="Ex: 36.5"
              className="ob-input"
              value={perimetroStr}
              onChange={(e) => setPerimetroStr(e.target.value)}
            />
          </div>

          {/* Observações */}
          <div>
            <label className="modal-label">Local / Notas (ex: Consulta Pediatra 1 Mês)</label>
            <input
              type="text"
              placeholder="Ex: Posto de Saúde, Consulta Pediatra..."
              className="ob-input"
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
            />
          </div>

          {/* Botão Salvar */}
          <button
            className="btn-primary"
            onClick={handleSalvar}
            disabled={salvando || sucesso}
            style={{ marginTop: '0.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
          >
            {sucesso ? (
              <>
                <Check size={18} /> Salvo com sucesso!
              </>
            ) : salvando ? (
              'Salvando...'
            ) : (
              <>
                <Save size={18} /> Salvar Medição
              </>
            )}
          </button>
        </div>

        <div style={{ height: 'calc(env(safe-area-inset-bottom, 1rem) + 1rem)' }} />
      </motion.div>
    </div>
  )
}
