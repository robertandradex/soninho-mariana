import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Save, Bell } from 'lucide-react'
import Icone from './Icone'
import { useBebe } from '../contexts/BebeContext'
import { useAuth } from '../contexts/AuthContext'
import { salvarMedicamento, buscarMedicamentos, type ViaMedicamento, type RegistroMedicamento } from '../lib/saudeService'
import { toDatetimeLocal, parseDatetimeLocal } from './RegistroModal'

interface MedicamentoModalProps {
  onFechar: () => void
  onSalvo: () => void
  medicamentoEdicao?: RegistroMedicamento | null
}

const MEDICAMENTOS_COMUNS = [
  { nome: 'Vitamina D', dosagemPadrao: '4 gotas', via: 'oral' as const, motivo: 'Rotina diária' },
  { nome: 'Paracetamol Gotas', dosagemPadrao: '4 gotas', via: 'oral' as const, motivo: 'Febre' },
  { nome: 'Dipirona Gotas', dosagemPadrao: '4 gotas', via: 'oral' as const, motivo: 'Febre' },
  { nome: 'Simeticona (Luftal)', dosagemPadrao: '5 gotas', via: 'oral' as const, motivo: 'Cólica' },
  { nome: 'Soro Fisiológico 0.9%', dosagemPadrao: '1 jato cada narina', via: 'nasal' as const, motivo: 'Descongestionar nariz' },
  { nome: 'Antibiótico', dosagemPadrao: '2.5 ml', via: 'oral' as const, motivo: 'Infecção / Receita' },
]

const DOSES_RAPIDAS = ['2 gotas', '4 gotas', '6 gotas', '1 ml', '2.5 ml', '5 ml', '1 jato']

const VIAS: { id: ViaMedicamento; label: string }[] = [
  { id: 'oral', label: 'Oral' },
  { id: 'nasal', label: 'Nasal' },
  { id: 'topica', label: 'Tópica (Pele)' },
  { id: 'inalatoria', label: 'Inalatória' },
]

const MOTIVOS_RAPIDOS = [
  'Rotina diária',
  'Febre',
  'Cólica',
  'Dor / Incômodo',
  'Resfriado',
  'Pós-vacina',
]

const OPCOES_INTERVALO = [
  { label: 'Em 4h', horas: 4, diaria: false },
  { label: 'Em 6h (Antitérmico)', horas: 6, diaria: false },
  { label: 'Em 8h (Antibiótico)', horas: 8, diaria: false },
  { label: 'Em 12h', horas: 12, diaria: false },
  { label: 'Todo dia (Vitamina D)', horas: 24, diaria: true },
]

export default function MedicamentoModal({ onFechar, onSalvo, medicamentoEdicao }: MedicamentoModalProps) {
  const { bebeAtivo } = useBebe()
  const { user } = useAuth()

  const [nome, setNome] = useState<string>(() => {
    return medicamentoEdicao?.nome ?? 'Vitamina D'
  })

  const [dosagem, setDosagem] = useState<string>(() => {
    return medicamentoEdicao?.dosagem ?? '4 gotas'
  })

  const [via, setVia] = useState<ViaMedicamento>(() => {
    return medicamentoEdicao?.via ?? 'oral'
  })

  const [horario, setHorario] = useState<string>(() => {
    return medicamentoEdicao?.horario
      ? toDatetimeLocal(new Date(medicamentoEdicao.horario))
      : toDatetimeLocal(new Date())
  })

  const [motivo, setMotivo] = useState<string>(() => {
    return medicamentoEdicao?.motivo ?? 'Rotina diária'
  })

  const [observacao, setObservacao] = useState<string>(() => {
    return medicamentoEdicao?.observacao ?? ''
  })

  const [agendarProxima, setAgendarProxima] = useState<boolean>(false)
  const [intervaloHoras, setIntervaloHoras] = useState<number>(6)
  const [ehRecorrenciaDiaria, setEhRecorrenciaDiaria] = useState<boolean>(false)

  const [salvando, setSalvando] = useState(false)
  const [sucesso, setSucesso] = useState(false)
  const [erroSalvar, setErroSalvar] = useState('')
  // Última dose do medicamento selecionado (antes de confirmar, para não repetir)
  const [ultimaDose, setUltimaDose] = useState<
    | { estado: 'carregando' }
    | { estado: 'ok'; dose: RegistroMedicamento | null }
    | { estado: 'erro' }
  >({ estado: 'carregando' })

  const bebeAtivoId = bebeAtivo?.id
  const nomeBusca = nome.trim()
  const edicaoId = medicamentoEdicao?.id

  useEffect(() => {
    if (!bebeAtivoId || !nomeBusca) {
      setUltimaDose({ estado: 'ok', dose: null })
      return
    }
    let ativo = true
    setUltimaDose({ estado: 'carregando' })
    // Pequena espera para não buscar a cada tecla digitada no nome
    const timer = setTimeout(() => {
      buscarMedicamentos(bebeAtivoId)
        .then((lista) => {
          if (!ativo) return
          const alvo = nomeBusca.toLowerCase()
          const dose =
            lista.find(
              (m) => m.nome.trim().toLowerCase() === alvo && m.id !== edicaoId
            ) ?? null
          setUltimaDose({ estado: 'ok', dose })
        })
        .catch(() => {
          if (ativo) setUltimaDose({ estado: 'erro' })
        })
    }, 450)
    return () => {
      ativo = false
      clearTimeout(timer)
    }
  }, [bebeAtivoId, nomeBusca, edicaoId])

  const textoUltimaDose = (): string => {
    if (ultimaDose.estado === 'carregando') return 'Buscando a última dose…'
    if (ultimaDose.estado === 'erro')
      return 'Não foi possível buscar a última dose agora. Confira antes de repetir uma dose.'
    if (!ultimaDose.dose) return 'Sem dose registrada deste remédio'
    const d = ultimaDose.dose
    const quando = new Date(d.horario)
    const hora = quando.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', hour12: false })
    const diffMin = Math.floor((Date.now() - quando.getTime()) / 60_000)
    const ha =
      diffMin < 1
        ? 'agora há pouco'
        : diffMin < 60
          ? `há ${diffMin} min`
          : `há ${Math.floor(diffMin / 60)}h${diffMin % 60 ? ` ${diffMin % 60}m` : ''}`
    const dia =
      quando.toDateString() === new Date().toDateString()
        ? ''
        : ` em ${quando.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}`
    return `Última dose: ${d.nome} ${d.dosagem} às ${hora}${dia} · ${ha}`
  }

  const aplicarPredefinicao = (m: (typeof MEDICAMENTOS_COMUNS)[0]) => {
    setNome(m.nome)
    setDosagem(m.dosagemPadrao)
    setVia(m.via)
    setMotivo(m.motivo)
    if (m.nome === 'Vitamina D') {
      setIntervaloHoras(24)
      setEhRecorrenciaDiaria(true)
    } else {
      setIntervaloHoras(6)
      setEhRecorrenciaDiaria(false)
    }
  }

  // Ajustes de horário (-5m, -1m, Agora, +1m, +5m)
  const ajustarMinutos = (deltaMin: number) => {
    const d = parseDatetimeLocal(horario)
    d.setMinutes(d.getMinutes() + deltaMin)
    setHorario(toDatetimeLocal(d))
  }

  const resetarAgora = () => {
    setHorario(toDatetimeLocal(new Date()))
  }

  const handleSalvar = async () => {
    if (!bebeAtivo || !nome.trim()) {
      setErroSalvar('Informe o nome do medicamento para salvar.')
      return
    }
    setErroSalvar('')
    setSalvando(true)

    try {
      const horarioIso = parseDatetimeLocal(horario).toISOString()

      await salvarMedicamento({
        bebe_id: bebeAtivo.id,
        nome: nome.trim(),
        dosagem: dosagem.trim() || '1 dose',
        via,
        horario: horarioIso,
        motivo: motivo.trim() || null,
        observacao: observacao.trim() || null,
        userId: user?.id,
        usuarioNome: user?.user_metadata?.nome || 'Responsável',
        agendarProximaDoseEmHoras: agendarProxima ? intervaloHoras : null,
        recorrenciaLembrete: ehRecorrenciaDiaria ? 'diaria' : 'nenhuma',
      })

      setSucesso(true)
      setTimeout(() => {
        onSalvo()
        onFechar()
      }, 600)
    } catch (err) {
      console.error('Erro ao salvar medicamento:', err)
      setErroSalvar(
        'Não foi possível sincronizar o medicamento. Ele pode ter ficado salvo só neste aparelho — confira o histórico antes de tentar de novo, para não registrar a dose duas vezes.'
      )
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
                backgroundColor: 'var(--rm-superficie-2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: '1px solid var(--rm-borda)',
              }}
            >
              <span style={{ color: 'var(--rm-ambar)', display: 'flex' }}><Icone nome="pill" tamanho={22} /></span>
            </div>
            <div>
              <h3 className="napper-drawer-title">Registrar Medicamento</h3>
              <p className="napper-drawer-subtitle">
                Doses e vitaminas para {bebeAtivo?.nome || 'Mariana'}
              </p>
            </div>
          </div>
          <button className="napper-drawer-close" onClick={onFechar} aria-label="Fechar">
            <Icone nome="x" tamanho={22} />
          </button>
        </div>

        {sucesso ? (
          <div className="napper-drawer-body">
            <div className="modal-sucesso">
              <div className="modal-sucesso-icone">
                <Icone nome="check" tamanho={36} />
              </div>
              <p>Medicamento registrado e sincronizado!</p>
            </div>
          </div>
        ) : (
          <>
            <div className="napper-drawer-body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {/* Sugestões Rápidas de Medicamentos Comuns */}
              <div>
              <label className="modal-label">Medicamentos e Vitaminas Frequentes</label>
              <div style={{ display: 'flex', gap: '0.45rem', overflowX: 'auto', paddingBottom: '0.4rem' }}>
                {MEDICAMENTOS_COMUNS.map((m) => {
                  const ativo = nome.toLowerCase() === m.nome.toLowerCase()
                  return (
                    <button
                      key={m.nome}
                      type="button"
                      className={`ob-chip ${ativo ? 'ob-chip-ativo' : ''}`}
                      onClick={() => aplicarPredefinicao(m)}
                      style={{ whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                    >
                      <span>{m.nome}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Nome do Remédio e Dosagem */}
            <div style={{ display: 'grid', gridTemplateColumns: '1.8fr 1.2fr', gap: '0.65rem' }}>
              <div>
                <label className="modal-label">Nome do Remédio</label>
                <input
                  type="text"
                  className="ob-input"
                  placeholder="Ex: Vitamina D, Paracetamol"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                />
              </div>

              <div>
                <label className="modal-label">Dosagem</label>
                <input
                  type="text"
                  className="ob-input"
                  placeholder="Ex: 4 gotas"
                  value={dosagem}
                  onChange={(e) => setDosagem(e.target.value)}
                />
              </div>
            </div>

            {/* Última dose deste remédio, antes de confirmar */}
            <div className="rm-ultima-dose" role="status">
              <Icone nome="clock" tamanho={22} />
              <div>
                {textoUltimaDose()}
                {ultimaDose.estado === 'ok' && ultimaDose.dose && (
                  <small>Confira o intervalo antes de dar outra dose.</small>
                )}
              </div>
            </div>

            {/* Doses Rápidas */}
            <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
              {DOSES_RAPIDAS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDosagem(d)}
                  style={{
                    fontSize: '0.75rem',
                    padding: '0.2rem 0.5rem',
                    borderRadius: '8px',
                    backgroundColor: dosagem === d ? 'var(--emerald-500, #10b981)' : 'rgba(255,255,255,0.06)',
                    color: dosagem === d ? '#fff' : 'rgba(255,255,255,0.7)',
                    fontWeight: dosagem === d ? 700 : 500,
                    border: 'none',
                    cursor: 'pointer',
                  }}
                >
                  {d}
                </button>
              ))}
            </div>

            {/* Via de Administração */}
            <div>
              <label className="modal-label">Via de Administração</label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.45rem' }}>
                {VIAS.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    className={`ob-chip ${via === v.id ? 'ob-chip-ativo' : ''}`}
                    onClick={() => setVia(v.id)}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      padding: '0.45rem 0.2rem',
                      gap: '0.2rem',
                    }}
                  >
                    <span style={{ fontSize: '0.7rem' }}>{v.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Horário da Administração */}
            <div>
              <label className="modal-label">Horário que foi administrado</label>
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

            {/* Motivo da Medicação */}
            <div>
              <label className="modal-label">Motivo</label>
              <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', marginBottom: '0.45rem' }}>
                {MOTIVOS_RAPIDOS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`ob-chip ${motivo === m ? 'ob-chip-ativo' : ''}`}
                    onClick={() => setMotivo(m)}
                    style={{ fontSize: '0.75rem', padding: '0.25rem 0.5rem' }}
                  >
                    {m}
                  </button>
                ))}
              </div>
              <input
                type="text"
                className="ob-input"
                placeholder="Ex: Febre pós-vacina, dor de dente, cólica..."
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
              />
            </div>

            {/* Observações */}
            <div>
              <label className="modal-label">Observações (opcional)</label>
              <input
                type="text"
                className="ob-input"
                placeholder="Ex: tomou sem cuspir, aceitou bem com leite"
                value={observacao}
                onChange={(e) => setObservacao(e.target.value)}
              />
            </div>

            {/* Sincronização & Agendamento da Próxima Dose */}
            <div
              style={{
                backgroundColor: 'rgba(255,255,255,0.03)',
                border: '1px solid rgba(255,255,255,0.09)',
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
                  <Bell size={16} className="text-purple-400" />
                  <div>
                    <span style={{ fontSize: '0.88rem', fontWeight: 600, color: '#fff', display: 'block' }}>
                      Agendar próxima dose
                    </span>
                    <span style={{ fontSize: '0.72rem', color: 'rgba(255,255,255,0.6)' }}>
                      Cria lembrete compartilhado para os cuidadores
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAgendarProxima((v) => !v)}
                  className={`lembrete-toggle ${agendarProxima ? 'lembrete-toggle-on' : ''}`}
                  style={{ width: '48px', height: '26px' }}
                >
                  <span style={{ fontSize: '0.75rem', fontWeight: 700 }}>
                    {agendarProxima ? 'SIM' : 'NÃO'}
                  </span>
                </button>
              </div>

              {agendarProxima && (
                <div style={{ marginTop: '0.8rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <label className="modal-label" style={{ fontSize: '0.75rem' }}>
                    Intervalo para a próxima dose:
                  </label>
                  <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                    {OPCOES_INTERVALO.map((op) => {
                      const ativo = intervaloHoras === op.horas
                      return (
                        <button
                          key={op.label}
                          type="button"
                          className={`ob-chip ${ativo ? 'ob-chip-ativo' : ''}`}
                          onClick={() => {
                            setIntervaloHoras(op.horas)
                            setEhRecorrenciaDiaria(op.diaria)
                          }}
                          style={{ fontSize: '0.75rem' }}
                        >
                          {op.label}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              <div
                style={{
                  marginTop: '0.7rem',
                  padding: '0.5rem 0.6rem',
                  backgroundColor: 'rgba(52, 211, 153, 0.08)',
                  borderRadius: '8px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                }}
              >
                <span style={{ color: 'var(--rm-ambar)', display: 'flex', flexShrink: 0 }}><Icone nome="cloud-check" tamanho={18} /></span>
                <span style={{ fontSize: '0.72rem', color: 'rgba(255,255,255,0.85)' }}>
                  Se houver um lembrete pendente para este remédio hoje, ele será marcado como feito na hora para ambos os responsáveis!
                </span>
              </div>
            </div>

            </div>

            {erroSalvar && (
              <div className="rm-erro-inline" role="alert" style={{ margin: '0 1.25rem 0.75rem' }}>
                <p>{erroSalvar}</p>
                <button type="button" className="rm-btn-tentar" onClick={handleSalvar} disabled={salvando}>
                  <Icone nome="arrow-counter-clockwise" tamanho={20} />
                  Tentar de novo
                </button>
              </div>
            )}

            {/* Rodapé fixo: Botão Salvar SEMPRE visível no celular */}
            <div className="napper-drawer-footer">
              <button
                type="button"
                className="btn-salvar-destaque btn-salvar-destaque-emerald"
                onClick={handleSalvar}
                disabled={salvando}
              >
                {salvando ? (
                  <>
                    <span className="auth-spinner" style={{ width: 18, height: 18 }} />
                    <span>Salvando medicação...</span>
                  </>
                ) : (
                  <>
                    <Save size={20} strokeWidth={2.4} />
                    <span>Salvar Medicamento ({nome || 'Dose'})</span>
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
