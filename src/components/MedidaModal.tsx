import { useState } from 'react'
import { motion } from 'framer-motion'
import { X, Scale, Ruler, Calendar, Check, Save, Trash2 } from 'lucide-react'
import { useBebe } from '../contexts/BebeContext'
import { useAuth } from '../contexts/AuthContext'
import { salvarMedida, excluirMedida } from '../lib/medidasService'
import type { RegistroMedida } from '../lib/medidasService'
import { FAIXAS, validarNumeroTexto } from '../utils/validacao'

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
    if (medidaEdicao?.peso_kg != null) return String(medidaEdicao.peso_kg)
    return ''
  })

  const [alturaStr, setAlturaStr] = useState(() => {
    if (medidaEdicao?.altura_cm != null) return String(medidaEdicao.altura_cm)
    return ''
  })

  const [perimetroStr, setPerimetroStr] = useState(() => {
    if (medidaEdicao?.perimetro_cefalico_cm != null) return String(medidaEdicao.perimetro_cefalico_cm)
    return ''
  })

  const [observacao, setObservacao] = useState(() => medidaEdicao?.observacao || '')
  const [salvando, setSalvando] = useState(false)
  const [excluindo, setExcluindo] = useState(false)
  const [sucesso, setSucesso] = useState(false)

  const handleSalvar = async () => {
    if (!bebeAtivo) return

    const vPeso = validarNumeroTexto(pesoStr, FAIXAS.pesoKg)
    const vAlt = validarNumeroTexto(alturaStr, FAIXAS.alturaCm)
    const vPerim = validarNumeroTexto(perimetroStr, FAIXAS.perimetroCefalicoCm)
    const invalida = [vPeso, vAlt, vPerim].find((v) => !v.ok)
    if (invalida && !invalida.ok) {
      alert(invalida.erro)
      return
    }
    const pesoNum = vPeso.ok ? vPeso.valor : null
    const altNum = vAlt.ok ? vAlt.valor : null
    const perimNum = vPerim.ok ? vPerim.valor : null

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
    } catch (err: any) {
      console.error('Erro ao salvar medida:', err)
      alert(err?.message || 'Erro ao salvar medida.')
    } finally {
      setSalvando(false)
    }
  }

  const handleExcluir = async () => {
    if (!bebeAtivo || !medidaEdicao) return
    if (window.confirm('Tem certeza que deseja excluir este registro de medição?')) {
      setExcluindo(true)
      try {
        await excluirMedida(medidaEdicao.id, bebeAtivo.id)
        onSalvo()
        onFechar()
      } catch (err) {
        console.error('Erro ao excluir medida:', err)
        alert('Erro ao excluir medida.')
      } finally {
        setExcluindo(false)
      }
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
              {medidaEdicao ? 'Editar Medição' : 'Registrar Peso & Altura'}
            </h3>
            <p className="napper-drawer-subtitle">
              {medidaEdicao ? 'Atualize ou corrija este registro de crescimento' : 'Acompanhamento oficial na Curva SBP/OMS'}
            </p>
          </div>
          <button className="napper-drawer-close" onClick={onFechar} aria-label="Fechar">
            <X size={20} />
          </button>
        </div>

        <div className="napper-drawer-body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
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
        </div>

        {/* Rodapé fixo com Botão Salvar e Excluir */}
        <div className="napper-drawer-footer">
          <button
            className="btn-salvar-destaque"
            onClick={handleSalvar}
            disabled={salvando || sucesso || excluindo}
          >
            {sucesso ? (
              <>
                <Check size={20} strokeWidth={2.4} /> <span>Salvo com sucesso!</span>
              </>
            ) : salvando ? (
              <>
                <span className="auth-spinner" style={{ width: 18, height: 18 }} />
                <span>Salvando medição...</span>
              </>
            ) : (
              <>
                <Save size={20} strokeWidth={2.4} /> <span>{medidaEdicao ? 'Atualizar Medição' : 'Salvar Medição'}</span>
              </>
            )}
          </button>

          {medidaEdicao && (
            <button
              type="button"
              className="btn-secondary"
              onClick={handleExcluir}
              disabled={salvando || excluindo}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.45rem',
                color: '#f87171',
                borderColor: 'rgba(239, 68, 68, 0.25)',
                background: 'rgba(239, 68, 68, 0.08)',
                padding: '0.65rem',
                borderRadius: '12px',
              }}
            >
              <Trash2 size={16} />
              <span>{excluindo ? 'Excluindo...' : 'Excluir esta medição'}</span>
            </button>
          )}
        </div>
      </motion.div>
    </div>
  )
}
