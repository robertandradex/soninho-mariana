import { useState, useRef } from 'react'
import { motion } from 'framer-motion'
import {
  X,
  Stethoscope,
  Calendar,
  AlertTriangle,
  UploadCloud,
  FileText,
  Trash2,
  Check,
  Save,
  Scale,
  Eye,
} from 'lucide-react'
import { useBebe } from '../contexts/BebeContext'
import { useAuth } from '../contexts/AuthContext'
import type { TipoConsulta, RegistroConsulta } from '../types'
import { salvarConsulta, excluirConsulta, TIPOS_CONSULTA_CONFIG } from '../lib/consultasService'
import DocumentoViewerModal from './DocumentoViewerModal'
import {
  ACCEPT_UPLOAD,
  FAIXAS,
  validarArquivoUpload,
  validarNumeroTexto,
} from '../utils/validacao'

interface ConsultaModalProps {
  onFechar: () => void
  onSalvo: () => void
  consultaEdicao?: RegistroConsulta | null
}

const SUGESTOES_TITULO: Record<TipoConsulta, string[]> = {
  periodica: [
    'Consulta Pediatra 1º Mês',
    'Consulta Pediatra 2 Meses',
    'Consulta Pediatra 3 Meses',
    'Consulta Pediatra 4 Meses',
    'Puericultura de Rotina',
  ],
  emergencia: [
    'Pronto-Socorro - Febre',
    'Pronto-Socorro - Tosse/Resfriado',
    'Pronto Atendimento - Cólica',
    'Pronto-Socorro - Vômito/Refluxo',
    'Urgência Pediátrica',
  ],
  especialista: [
    'Oftalmologista Infantil',
    'Cardiologista Pediátrico',
    'Dermatologista Infantil',
    'Fisioterapia / Osteopatia',
  ],
  retorno: [
    'Retorno Pediátrico',
    'Retorno de Exames',
    'Reavaliação Médica',
  ],
}

function toLocalDatetimeInput(iso?: string): string {
  const d = iso ? new Date(iso) : new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export default function ConsultaModal({ onFechar, onSalvo, consultaEdicao }: ConsultaModalProps) {
  const { bebeAtivo, recarregarBebe } = useBebe()
  const { user } = useAuth()
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const [tipo, setTipo] = useState<TipoConsulta>(() => consultaEdicao?.tipo || 'periodica')
  const [titulo, setTitulo] = useState(() => consultaEdicao?.titulo || '')
  const [dataHora, setDataHora] = useState(() => toLocalDatetimeInput(consultaEdicao?.data_hora))
  const [medicoClinica, setMedicoClinica] = useState(() => consultaEdicao?.medico_clinica || '')
  const [motivo, setMotivo] = useState(() => consultaEdicao?.motivo || '')
  const [diagnostico, setDiagnostico] = useState(() => consultaEdicao?.diagnostico || '')
  const [observacoes, setObservacoes] = useState(() => consultaEdicao?.observacoes || '')

  // Medidas na consulta
  const [pesoStr, setPesoStr] = useState(() =>
    consultaEdicao?.peso_kg != null ? String(consultaEdicao.peso_kg) : ''
  )
  const [alturaStr, setAlturaStr] = useState(() =>
    consultaEdicao?.altura_cm != null ? String(consultaEdicao.altura_cm) : ''
  )
  const [perimetroStr, setPerimetroStr] = useState(() =>
    consultaEdicao?.perimetro_cefalico_cm != null ? String(consultaEdicao.perimetro_cefalico_cm) : ''
  )
  const [salvarNaCurva, setSalvarNaCurva] = useState(true)

  // Documento / Arquivo anexo
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [docExistenteUrl, setDocExistenteUrl] = useState(() => consultaEdicao?.documento_url || null)
  const [docExistenteNome, setDocExistenteNome] = useState(() => consultaEdicao?.documento_nome || null)
  const [viewerAberto, setViewerAberto] = useState(false)

  const [salvando, setSalvando] = useState(false)
  const [excluindo, setExcluindo] = useState(false)
  const [sucesso, setSucesso] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  const handleSelecionarArquivo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setErro(null)
    const validacao = validarArquivoUpload(file)
    if (!validacao.ok) {
      setErro(validacao.erro)
      if (fileInputRef.current) fileInputRef.current.value = ''
      return
    }

    setArquivo(file)
    if (validacao.mimeCanonico.startsWith('image/')) {
      try {
        setPreviewUrl(URL.createObjectURL(file))
      } catch {
        setPreviewUrl(null)
      }
    } else {
      setPreviewUrl(null)
    }
  }

  const handleRemoverArquivo = () => {
    setArquivo(null)
    setPreviewUrl(null)
    setDocExistenteUrl(null)
    setDocExistenteNome(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const handleSalvar = async () => {
    if (!bebeAtivo) return
    if (!titulo.trim()) {
      setErro('Informe um título para a consulta.')
      return
    }

    const vPeso = validarNumeroTexto(pesoStr, FAIXAS.pesoKg)
    const vAlt = validarNumeroTexto(alturaStr, FAIXAS.alturaCm)
    const vPerim = validarNumeroTexto(perimetroStr, FAIXAS.perimetroCefalicoCm)
    const invalida = [vPeso, vAlt, vPerim].find((v) => !v.ok)
    if (invalida && !invalida.ok) {
      setErro(invalida.erro)
      return
    }
    const pesoNum = vPeso.ok ? vPeso.valor : null
    const altNum = vAlt.ok ? vAlt.valor : null
    const perimNum = vPerim.ok ? vPerim.valor : null

    setSalvando(true)
    setErro(null)

    try {
      await salvarConsulta({
        id: consultaEdicao?.id,
        bebe_id: bebeAtivo.id,
        tipo,
        titulo: titulo.trim(),
        data_hora: new Date(dataHora).toISOString(),
        medico_clinica: medicoClinica.trim() || null,
        motivo: motivo.trim() || null,
        diagnostico: diagnostico.trim() || null,
        observacoes: observacoes.trim() || null,
        peso_kg: pesoNum,
        altura_cm: altNum,
        perimetro_cefalico_cm: perimNum,
        documento_url: docExistenteUrl,
        documento_nome: docExistenteNome,
        documento_id: consultaEdicao?.documento_id || null,
        documento_tipo: consultaEdicao?.documento_tipo || null,
        arquivo,
        salvarNaCurva,
        userId: user?.id,
      })

      setSucesso(true)
      await recarregarBebe()
      setTimeout(() => {
        onSalvo()
        onFechar()
      }, 500)
    } catch (err: any) {
      console.error('Erro ao salvar consulta:', err)
      setErro(err?.message || 'Erro ao salvar consulta médica.')
    } finally {
      setSalvando(false)
    }
  }

  const handleExcluir = async () => {
    if (!bebeAtivo || !consultaEdicao) return
    if (window.confirm('Tem certeza que deseja excluir esta consulta médica do histórico?')) {
      setExcluindo(true)
      try {
        await excluirConsulta(consultaEdicao.id, bebeAtivo.id)
        onSalvo()
        onFechar()
      } catch (err) {
        console.error('Erro ao excluir consulta:', err)
        alert('Erro ao excluir consulta.')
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

        {/* Header */}
        <div className="napper-drawer-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.2rem' }}>
              <h3 className="napper-drawer-title">
                {consultaEdicao ? 'Editar Consulta Médica' : 'Registrar Consulta Médica'}
              </h3>
            </div>
            <p className="napper-drawer-subtitle">
              Histórico pediátrico, receitas, diagnósticos e exames
            </p>
          </div>
          <button className="napper-drawer-close" onClick={onFechar} aria-label="Fechar">
            <X size={20} />
          </button>
        </div>

        <div className="napper-drawer-body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {erro && (
            <div
              style={{
                padding: '0.65rem 0.85rem',
                borderRadius: '12px',
                backgroundColor: 'rgba(239, 68, 68, 0.15)',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                color: '#fca5a5',
                fontSize: '0.8rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                marginBottom: '0.75rem',
              }}
            >
              <AlertTriangle size={16} />
              <span>{erro}</span>
            </div>
          )}
          {/* 1. Seleção de Tipo de Consulta */}
          <div>
            <label className="modal-label">Tipo de Consulta</label>
            <div className="modal-chips" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.45rem' }}>
              {(['periodica', 'emergencia', 'especialista', 'retorno'] as TipoConsulta[]).map((t) => {
                const cfg = TIPOS_CONSULTA_CONFIG[t]
                const ativo = tipo === t
                return (
                  <button
                    key={t}
                    type="button"
                    className={`ob-chip ${ativo ? 'ob-chip-ativo' : ''}`}
                    onClick={() => {
                      setTipo(t)
                      if (!titulo || SUGESTOES_TITULO[tipo]?.includes(titulo)) {
                        setTitulo(SUGESTOES_TITULO[t][0])
                      }
                    }}
                    style={{
                      justifyContent: 'center',
                      borderColor: ativo ? cfg.corBadge : undefined,
                      color: ativo ? '#ffffff' : cfg.corBadge,
                      backgroundColor: ativo ? cfg.corBadge + '33' : 'rgba(255,255,255,0.04)',
                    }}
                  >
                    <span>{cfg.label}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Sugestões rápidas de título */}
          <div>
            <label className="modal-label" style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.5)' }}>
              Sugestões rápidas
            </label>
            <div className="modal-chips" style={{ flexWrap: 'wrap', gap: '0.35rem' }}>
              {SUGESTOES_TITULO[tipo].map((sug) => (
                <button
                  key={sug}
                  type="button"
                  className="ob-chip"
                  style={{
                    fontSize: '0.72rem',
                    padding: '0.25rem 0.6rem',
                    opacity: titulo === sug ? 1 : 0.7,
                    borderColor: titulo === sug ? '#38bdf8' : 'rgba(255,255,255,0.1)',
                  }}
                  onClick={() => setTitulo(sug)}
                >
                  {sug}
                </button>
              ))}
            </div>
          </div>

          {/* Título da Consulta */}
          <div>
            <label className="modal-label">Título da Consulta *</label>
            <input
              type="text"
              placeholder="Ex: Consulta Pediatra 2 Meses"
              className="ob-input"
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
            />
          </div>

          {/* Data e Hora */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '0.75rem' }}>
            <div>
              <label className="modal-label" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Calendar size={14} /> Data e Horário da Consulta
              </label>
              <input
                type="datetime-local"
                className="ob-input ob-input-time-edit"
                value={dataHora}
                onChange={(e) => setDataHora(e.target.value)}
              />
            </div>
          </div>

          {/* Médico / Especialidade / Clínica */}
          <div>
            <label className="modal-label" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Stethoscope size={14} /> Pediatra / Médico / Hospital
            </label>
            <input
              type="text"
              placeholder="Ex: Dra. Mariana Pediatra, Hospital Sabará"
              className="ob-input"
              value={medicoClinica}
              onChange={(e) => setMedicoClinica(e.target.value)}
            />
          </div>

          {/* Motivo e Diagnóstico */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div>
              <label className="modal-label">Motivo / Queixa</label>
              <input
                type="text"
                placeholder="Ex: Rotina, Tosse..."
                className="ob-input"
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
              />
            </div>

            <div>
              <label className="modal-label">Parecer / Diagnóstico</label>
              <input
                type="text"
                placeholder="Ex: Resfriado comum..."
                className="ob-input"
                value={diagnostico}
                onChange={(e) => setDiagnostico(e.target.value)}
              />
            </div>
          </div>

          {/* Observações e Orientações Médicas */}
          <div>
            <label className="modal-label">Observações e Orientações Médicas</label>
            <textarea
              className="ob-input"
              rows={3}
              placeholder="Ex: Orientou manter vitamina D, prescreveu paracetamol gotas se febre > 37.8ºC, retorno agendado em 30 dias..."
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
            />
          </div>

          {/* Medidas Aferidas na Consulta (Peso, Altura, P. Cefálico) */}
          <div
            style={{
              padding: '0.85rem',
              borderRadius: '16px',
              backgroundColor: 'rgba(255,255,255,0.03)',
              border: '1px solid rgba(255,255,255,0.08)',
            }}
          >
            <label className="modal-label" style={{ marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Scale size={14} /> Medições na Consulta (Opcional)
            </label>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem' }}>
              <div>
                <span style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.5)', display: 'block', marginBottom: '0.2rem' }}>
                  Peso (kg)
                </span>
                <input
                  type="number"
                  step="0.01"
                  placeholder="4.15"
                  className="ob-input"
                  value={pesoStr}
                  onChange={(e) => setPesoStr(e.target.value)}
                />
              </div>

              <div>
                <span style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.5)', display: 'block', marginBottom: '0.2rem' }}>
                  Altura (cm)
                </span>
                <input
                  type="number"
                  step="0.1"
                  placeholder="54.0"
                  className="ob-input"
                  value={alturaStr}
                  onChange={(e) => setAlturaStr(e.target.value)}
                />
              </div>

              <div>
                <span style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.5)', display: 'block', marginBottom: '0.2rem' }}>
                  P. Cefálico
                </span>
                <input
                  type="number"
                  step="0.1"
                  placeholder="36.5"
                  className="ob-input"
                  value={perimetroStr}
                  onChange={(e) => setPerimetroStr(e.target.value)}
                />
              </div>
            </div>

            {(pesoStr || alturaStr) && (
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  fontSize: '0.76rem',
                  color: '#7dd3fc',
                  marginTop: '0.65rem',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={salvarNaCurva}
                  onChange={(e) => setSalvarNaCurva(e.target.checked)}
                  style={{ accentColor: '#38bdf8' }}
                />
                Salvar também na Curva de Crescimento SBP / OMS
              </label>
            )}
          </div>

          {/* Anexo de Documento / Exame / Receita */}
          <div>
            <label className="modal-label" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <FileText size={14} /> Documento / Exame / Receita da Consulta
            </label>

            {/* Documento já anexado */}
            {(docExistenteUrl || arquivo) ? (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '0.75rem 1rem',
                  borderRadius: '14px',
                  backgroundColor: 'rgba(56, 189, 248, 0.08)',
                  border: '1px solid rgba(56, 189, 248, 0.25)',
                  gap: '0.5rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', overflow: 'hidden' }}>
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt="Prévia da imagem do documento da consulta"
                      style={{ width: 38, height: 38, borderRadius: 8, objectFit: 'cover' }}
                    />
                  ) : (
                    <div
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: 8,
                        backgroundColor: 'rgba(56, 189, 248, 0.15)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#38bdf8',
                      }}
                    >
                      <FileText size={20} />
                    </div>
                  )}

                  <div style={{ overflow: 'hidden' }}>
                    <p
                      style={{
                        fontSize: '0.82rem',
                        fontWeight: 600,
                        color: '#f8fafc',
                        textOverflow: 'ellipsis',
                        overflow: 'hidden',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {arquivo?.name || docExistenteNome || 'Documento anexado'}
                    </p>
                    <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>
                      {arquivo ? `${(arquivo.size / 1024).toFixed(0)} KB • Pronto para upload` : 'Anexado anteriormente'}
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  {docExistenteUrl && (
                    <button
                      type="button"
                      className="btn-icon"
                      onClick={() => setViewerAberto(true)}
                      title="Visualizar documento"
                      style={{ color: '#38bdf8', padding: '0.4rem' }}
                    >
                      <Eye size={17} />
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn-icon"
                    onClick={handleRemoverArquivo}
                    title="Remover anexo"
                    style={{ color: '#f87171', padding: '0.4rem' }}
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={ACCEPT_UPLOAD}
                  style={{ display: 'none' }}
                  onChange={handleSelecionarArquivo}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  style={{
                    width: '100%',
                    padding: '0.9rem',
                    border: '1.5px dashed rgba(255,255,255,0.18)',
                    borderRadius: '14px',
                    backgroundColor: 'rgba(255,255,255,0.02)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.6rem',
                    color: '#94a3b8',
                    cursor: 'pointer',
                    fontSize: '0.82rem',
                    transition: 'all 0.2s',
                  }}
                >
                  <UploadCloud size={20} style={{ color: '#38bdf8' }} />
                  <span>Subir foto, receita, laudo ou exame (PDF / Imagem)</span>
                </button>
              </div>
            )}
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
                <Check size={20} strokeWidth={2.4} /> <span>Consulta registrada com sucesso!</span>
              </>
            ) : salvando ? (
              <>
                <span className="auth-spinner" style={{ width: 18, height: 18 }} />
                <span>Salvando consulta...</span>
              </>
            ) : (
              <>
                <Save size={20} strokeWidth={2.4} /> <span>{consultaEdicao ? 'Atualizar Consulta' : 'Salvar Consulta'}</span>
              </>
            )}
          </button>

          {consultaEdicao && (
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
              <span>{excluindo ? 'Excluindo...' : 'Excluir esta consulta'}</span>
            </button>
          )}
        </div>
      </motion.div>

      {/* Viewer do Documento Anexo */}
      {viewerAberto && docExistenteUrl && (
        <DocumentoViewerModal
          documento={{
            id: consultaEdicao?.documento_id || 'doc-consulta',
            bebe_id: bebeAtivo?.id || '',
            titulo: consultaEdicao?.titulo || 'Documento da Consulta',
            categoria: tipo === 'emergencia' ? 'atestado' : 'relatorio',
            data_documento: dataHora.split('T')[0],
            medico_clinica: medicoClinica || null,
            observacoes: observacoes || null,
            arquivo_url: docExistenteUrl,
            arquivo_path: '',
            arquivo_nome: docExistenteNome || 'anexo_consulta',
            arquivo_tipo: consultaEdicao?.documento_tipo || null,
            criado_em: dataHora,
          }}
          onFechar={() => setViewerAberto(false)}
        />
      )}
    </div>
  )
}
