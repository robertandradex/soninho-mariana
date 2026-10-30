import { useState } from 'react'
import { motion } from 'framer-motion'
import { X, Thermometer, Check, Save, Minus, Plus, Pill } from 'lucide-react'
import { useBebe } from '../contexts/BebeContext'
import { useAuth } from '../contexts/AuthContext'
import {
  salvarTemperatura,
  salvarMedicamento,
  classificarTemperatura,
  type MetodoTemperatura,
  type RegistroTemperatura,
} from '../lib/saudeService'
import { toDatetimeLocal, parseDatetimeLocal } from './RegistroModal'

interface TemperaturaModalProps {
  onFechar: () => void
  onSalvo: () => void
  temperaturaEdicao?: RegistroTemperatura | null
}

const PRESETS_TEMP = [36.5, 37.2, 37.8, 38.5, 39.0]

const METODOS: { id: MetodoTemperatura; label: string; icone: string }[] = [
  { id: 'axilar', label: 'Axilar', icone: '🩺' },
  { id: 'frontal', label: 'Testa / Laser', icone: '🎯' },
  { id: 'auricular', label: 'Ouvido', icone: '👂' },
  { id: 'retal', label: 'Retal', icone: '🌡️' },
]

const SINTOMAS_RAPIDOS = [
  'Manhosa(o)',
  'Molezinha / Sonolenta',
  'Pós-vacina',
  'Dente nascendo',
  'Coriza / Nariz escorrendo',
  'Tosse',
  'Sem apetite',
]

const MEDICAMENTOS_FEBRE = [
  { nome: 'Paracetamol Gotas', dosagem: '4 gotas' },
  { nome: 'Dipirona Gotas', dosagem: '4 gotas' },
  { nome: 'Ibuprofeno Gotas', dosagem: '5 gotas' },
]

export default function TemperaturaModal({ onFechar, onSalvo, temperaturaEdicao }: TemperaturaModalProps) {
  const { bebeAtivo } = useBebe()
  const { user } = useAuth()

  const [temperatura, setTemperatura] = useState<number>(() => {
    return temperaturaEdicao?.temperatura ?? 37.5
  })

  const [horario, setHorario] = useState<string>(() => {
    return temperaturaEdicao?.horario ? toDatetimeLocal(new Date(temperaturaEdicao.horario)) : toDatetimeLocal(new Date())
  })

  const [metodo, setMetodo] = useState<MetodoTemperatura>(() => {
    return temperaturaEdicao?.metodo ?? 'axilar'
  })

  const [deuRemedio, setDeuRemedio] = useState<boolean>(() => {
    return Boolean(temperaturaEdicao?.medicamento_administrado)
  })

  const [remedioNome, setRemedioNome] = useState<string>(() => {
    return temperaturaEdicao?.medicamento_administrado?.split(' - ')[0] || 'Paracetamol Gotas'
  })

  const [remedioDose, setRemedioDose] = useState<string>(() => {
    return temperaturaEdicao?.medicamento_administrado?.split(' - ')[1] || '4 gotas'
  })

  const [observacao, setObservacao] = useState<string>(() => {
    return temperaturaEdicao?.observacao ?? ''
  })

  const [salvando, setSalvando] = useState(false)
  const [sucesso, setSucesso] = useState(false)

  const statusClini = classificarTemperatura(temperatura)

  // Ajustes de horário (-5m, -1m, Agora, +1m, +5m)
  const ajustarMinutos = (deltaMin: number) => {
    const d = parseDatetimeLocal(horario)
    d.setMinutes(d.getMinutes() + deltaMin)
    setHorario(toDatetimeLocal(d))
  }

  const resetarAgora = () => {
    setHorario(toDatetimeLocal(new Date()))
  }

  const ajustarTemperatura = (delta: number) => {
    setTemperatura((atual) => {
      const nova = Math.round((atual + delta) * 10) / 10
      return Math.min(42.0, Math.max(34.0, nova))
    })
  }

  const toggleSintoma = (sintoma: string) => {
    setObservacao((prev) => {
      if (prev.includes(sintoma)) {
        return prev.replace(sintoma, '').replace(/,\s*,/g, ',').replace(/^,\s*|,\s*$/g, '').trim()
      }
      return prev ? `${prev}, ${sintoma}` : sintoma
    })
  }

  const handleSalvar = async () => {
    if (!bebeAtivo) return
    setSalvando(true)

    try {
      const horarioIso = parseDatetimeLocal(horario).toISOString()
      const medAdminStr = deuRemedio && remedioNome ? `${remedioNome} - ${remedioDose}` : null

      // 1. Salva a temperatura
      await salvarTemperatura({
        bebe_id: bebeAtivo.id,
        temperatura,
        horario: horarioIso,
        metodo,
        medicamento_administrado: medAdminStr,
        observacao: observacao.trim() || null,
        userId: user?.id,
      })

      // 2. Se deu remédio, registra também na lista de medicamentos e sincroniza com lembretes
      if (deuRemedio && remedioNome.trim()) {
        await salvarMedicamento({
          bebe_id: bebeAtivo.id,
          nome: remedioNome.trim(),
          dosagem: remedioDose.trim(),
          via: 'oral',
          horario: horarioIso,
          motivo: `Febre (${temperatura.toFixed(1)}°C)`,
          observacao: observacao.trim() || undefined,
          userId: user?.id,
          usuarioNome: user?.user_metadata?.nome || 'Responsável',
        })
      }

      setSucesso(true)
      setTimeout(() => {
        onSalvo()
        onFechar()
      }, 600)
    } catch (err) {
      console.error('Erro ao salvar temperatura:', err)
      alert('Não foi possível salvar o registro de temperatura.')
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
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: '50%',
                backgroundColor: statusClini.bg,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: `1px solid ${statusClini.borda}`,
              }}
            >
              <Thermometer size={20} style={{ color: statusClini.cor }} />
            </div>
            <div>
              <h3 className="napper-drawer-title">Registrar Temperatura</h3>
              <p className="napper-drawer-subtitle">
                Monitoramento de febre e saúde de {bebeAtivo?.nome || 'Mariana'}
              </p>
            </div>
          </div>
          <button className="napper-drawer-close" onClick={onFechar} aria-label="Fechar">
            <X size={20} />
          </button>
        </div>

        {sucesso ? (
          <div className="napper-drawer-body">
            <div className="modal-sucesso">
              <div className="modal-sucesso-icone">
                <Check size={32} />
              </div>
              <p>Temperatura registrada com sucesso!</p>
            </div>
          </div>
        ) : (
          <>
            <div className="napper-drawer-body" style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
              {/* Bloco de Valor da Temperatura em Destaque */}
            <div
              style={{
                background: statusClini.bg,
                borderColor: statusClini.borda,
                borderWidth: '1.5px',
                borderStyle: 'solid',
                borderRadius: '16px',
                padding: '1.1rem 1rem',
                textAlign: 'center',
                position: 'relative',
              }}
            >
              <span
                style={{
                  display: 'inline-block',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  color: statusClini.cor,
                  backgroundColor: 'rgba(0,0,0,0.25)',
                  padding: '0.2rem 0.6rem',
                  borderRadius: '20px',
                  marginBottom: '0.5rem',
                }}
              >
                {statusClini.label}
              </span>

              {/* Display Grande da Temperatura com controles de ajuste */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '1rem',
                }}
              >
                <button
                  type="button"
                  onClick={() => ajustarTemperatura(-0.1)}
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '50%',
                    backgroundColor: 'rgba(255,255,255,0.08)',
                    border: '1px solid rgba(255,255,255,0.15)',
                    color: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                  title="Diminuir 0.1°C"
                >
                  <Minus size={20} />
                </button>

                <div style={{ minWidth: '150px' }}>
                  <span
                    style={{
                      fontSize: '2.8rem',
                      fontWeight: 800,
                      fontFamily: 'monospace',
                      color: statusClini.cor,
                      letterSpacing: '-0.02em',
                    }}
                  >
                    {temperatura.toFixed(1)}
                  </span>
                  <span style={{ fontSize: '1.4rem', fontWeight: 600, color: statusClini.cor, marginLeft: '4px' }}>
                    °C
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => ajustarTemperatura(+0.1)}
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '50%',
                    backgroundColor: 'rgba(255,255,255,0.08)',
                    border: '1px solid rgba(255,255,255,0.15)',
                    color: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                  title="Aumentar 0.1°C"
                >
                  <Plus size={20} />
                </button>
              </div>

              {/* Ajustes rápidos de step e presets */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'center',
                  gap: '0.4rem',
                  marginTop: '0.8rem',
                  flexWrap: 'wrap',
                }}
              >
                {PRESETS_TEMP.map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setTemperatura(val)}
                    style={{
                      fontSize: '0.8rem',
                      padding: '0.3rem 0.6rem',
                      borderRadius: '8px',
                      backgroundColor: Math.abs(temperatura - val) < 0.05 ? statusClini.cor : 'rgba(255,255,255,0.08)',
                      color: Math.abs(temperatura - val) < 0.05 ? '#000' : 'rgba(255,255,255,0.8)',
                      fontWeight: Math.abs(temperatura - val) < 0.05 ? 700 : 500,
                      border: 'none',
                      cursor: 'pointer',
                    }}
                  >
                    {val.toFixed(1)}°C
                  </button>
                ))}
              </div>

              <p style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.7)', marginTop: '0.65rem' }}>
                {statusClini.descricao}
              </p>
            </div>

            {/* Local / Método de Medição */}
            <div>
              <label className="modal-label">Local / Método de Medição</label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.5rem' }}>
                {METODOS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className={`ob-chip ${metodo === m.id ? 'ob-chip-ativo' : ''}`}
                    onClick={() => setMetodo(m.id)}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      padding: '0.5rem 0.2rem',
                      gap: '0.2rem',
                    }}
                  >
                    <span style={{ fontSize: '1.2rem' }}>{m.icone}</span>
                    <span style={{ fontSize: '0.7rem' }}>{m.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Horário da Medição */}
            <div>
              <label className="modal-label">Horário da Aferição</label>
              <div className="napper-nudge-bar">
                <button type="button" onClick={() => ajustarMinutos(-5)}>-5m</button>
                <button type="button" onClick={() => ajustarMinutos(-1)}>-1m</button>
                <button type="button" className="nudge-agora" onClick={resetarAgora}>Agora</button>
                <button type="button" onClick={() => ajustarMinutos(+1)}>+1m</button>
                <button type="button" onClick={() => ajustarMinutos(+5)}>+5m</button>
              </div>
              <input
                type="datetime-local"
                className="ob-input ob-input-time-edit"
                value={horario}
                onChange={(e) => setHorario(e.target.value)}
              />
            </div>

            {/* Medicamento Antitérmico Administrado */}
            <div
              style={{
                backgroundColor: 'rgba(255,255,255,0.03)',
                border: '1px solid rgba(255,255,255,0.08)',
                borderRadius: '12px',
                padding: '0.85rem',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Pill size={16} className="text-emerald-400" />
                  <span style={{ fontSize: '0.88rem', fontWeight: 600, color: '#fff' }}>
                    Administrou remédio para febre?
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setDeuRemedio((v) => !v)}
                  className={`lembrete-toggle ${deuRemedio ? 'lembrete-toggle-on' : ''}`}
                  style={{ width: '48px', height: '26px' }}
                >
                  <span style={{ fontSize: '0.75rem', fontWeight: 700 }}>
                    {deuRemedio ? 'SIM' : 'NÃO'}
                  </span>
                </button>
              </div>

              {deuRemedio && (
                <div style={{ marginTop: '0.8rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                  {/* Chips rápidos de remédios para febre */}
                  <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                    {MEDICAMENTOS_FEBRE.map((med) => (
                      <button
                        key={med.nome}
                        type="button"
                        className={`ob-chip ${remedioNome === med.nome ? 'ob-chip-ativo' : ''}`}
                        onClick={() => {
                          setRemedioNome(med.nome)
                          setRemedioDose(med.dosagem)
                        }}
                      >
                        {med.nome}
                      </button>
                    ))}
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '0.5rem' }}>
                    <input
                      type="text"
                      className="ob-input"
                      placeholder="Nome do remédio"
                      value={remedioNome}
                      onChange={(e) => setRemedioNome(e.target.value)}
                    />
                    <input
                      type="text"
                      className="ob-input"
                      placeholder="Dose (ex: 4 gotas)"
                      value={remedioDose}
                      onChange={(e) => setRemedioDose(e.target.value)}
                    />
                  </div>

                  <span style={{ fontSize: '0.72rem', color: 'rgba(52, 211, 153, 0.9)' }}>
                    ✓ Sincronizará com os lembretes compartilhados para evitar que outro responsável repita a dose!
                  </span>
                </div>
              )}
            </div>

            {/* Sintomas e Observações */}
            <div>
              <label className="modal-label">Sintomas / Observação</label>
              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '0.5rem' }}>
                {SINTOMAS_RAPIDOS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    className={`ob-chip ${observacao.includes(s) ? 'ob-chip-ativo' : ''}`}
                    onClick={() => toggleSintoma(s)}
                    style={{ fontSize: '0.75rem', padding: '0.25rem 0.5rem' }}
                  >
                    {s}
                  </button>
                ))}
              </div>
              <input
                type="text"
                className="ob-input"
                placeholder="Ex: Mariana estava quente, dei banho morno"
                value={observacao}
                onChange={(e) => setObservacao(e.target.value)}
              />
            </div>

            </div>

            {/* Rodapé fixo: Botão Salvar com Altíssimo Destaque e SEMPRE Visível */}
            <div className="napper-drawer-footer">
              <button
                type="button"
                className="btn-salvar-destaque"
                onClick={handleSalvar}
                disabled={salvando}
              >
                {salvando ? (
                  <>
                    <span className="auth-spinner" style={{ width: 18, height: 18 }} />
                    <span>Salvando temperatura...</span>
                  </>
                ) : (
                  <>
                    <Save size={20} strokeWidth={2.4} />
                    <span>Salvar Temperatura ({temperatura.toFixed(1)}°C)</span>
                  </>
                )}
              </button>
            </div>
          </>
        )}
      </motion.div>
    </div>
  )
}
