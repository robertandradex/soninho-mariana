import { useState, useRef } from 'react'
import { motion } from 'framer-motion'
import {
  X,
  UploadCloud,
  FileText,
  Camera,
  Check,
  AlertCircle,
  Stethoscope,
  Calendar,
  Sparkles,
} from 'lucide-react'
import { useBebe } from '../contexts/BebeContext'
import { useAuth } from '../contexts/AuthContext'
import type { CategoriaDocumento, DocumentoBebe } from '../types'
import {
  CATEGORIAS_CONFIG,
  uploadArquivoDocumento,
  salvarRegistroDocumento,
  formatarTamanhoBytes,
} from '../lib/documentosService'

interface DocumentoModalProps {
  onFechar: () => void
  onSalvo: (novoDoc: DocumentoBebe) => void
}

const SUGESTOES_TITULO = [
  'Hemograma completo',
  'Receita antibiótico',
  'Ultrassom',
  'Teste do pezinho',
  'Consulta pediatra',
  'Receita vitaminas / ferro',
  'Atestado de vacinação',
  'Exame de urina',
]

export default function DocumentoModal({ onFechar, onSalvo }: DocumentoModalProps) {
  const { bebeAtivo } = useBebe()
  const { user } = useAuth()

  const [arquivo, setArquivo] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [titulo, setTitulo] = useState('')
  const [categoria, setCategoria] = useState<CategoriaDocumento>('exame')
  const [dataDoc, setDataDoc] = useState(() => new Date().toISOString().split('T')[0])
  const [medicoClinica, setMedicoClinica] = useState('')
  const [observacoes, setObservacoes] = useState('')

  const [enviando, setEnviando] = useState(false)
  const [etapaEnvio, setEtapaEnvio] = useState('')
  const [erro, setErro] = useState<string | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const cameraInputRef = useRef<HTMLInputElement>(null)

  const handleArquivoSelecionado = (file?: File) => {
    if (!file) return
    setErro(null)

    // Limite de 20MB
    if (file.size > 20 * 1024 * 1024) {
      setErro('O arquivo selecionado é maior que 20MB.')
      return
    }

    setArquivo(file)

    if (file.type.startsWith('image/')) {
      const url = URL.createObjectURL(file)
      setPreviewUrl(url)
    } else {
      setPreviewUrl(null)
    }

    // Se o título estiver vazio, sugere o nome original do arquivo
    if (!titulo.trim()) {
      const nomeSemExt = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ')
      setTitulo(nomeSemExt.charAt(0).toUpperCase() + nomeSemExt.slice(1))
    }
  }

  const removerArquivo = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setArquivo(null)
    setPreviewUrl(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
    if (cameraInputRef.current) cameraInputRef.current.value = ''
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!bebeAtivo) {
      setErro('Nenhum bebê selecionado.')
      return
    }
    if (!arquivo) {
      setErro('Por favor, selecione ou tire uma foto do documento/exame.')
      return
    }
    if (!titulo.trim()) {
      setErro('Por favor, informe um título para o documento.')
      return
    }

    setEnviando(true)
    setErro(null)

    try {
      setEtapaEnvio('Enviando arquivo para o Supabase Storage...')
      const { url, path } = await uploadArquivoDocumento(bebeAtivo.id, arquivo)

      setEtapaEnvio('Salvando informações no histórico...')
      const novoDoc = await salvarRegistroDocumento({
        bebe_id: bebeAtivo.id,
        titulo: titulo.trim(),
        categoria,
        data_documento: dataDoc,
        medico_clinica: medicoClinica.trim() || null,
        observacoes: observacoes.trim() || null,
        arquivo_url: url,
        arquivo_path: path,
        arquivo_nome: arquivo.name,
        arquivo_tipo: arquivo.type,
        arquivo_tamanho: arquivo.size,
        registrado_por: user?.id || null,
      })

      onSalvo(novoDoc)
      onFechar()
    } catch (err: any) {
      console.error('Erro ao salvar documento:', err)
      setErro(
        err.message ||
          'Não foi possível salvar o documento. Verifique a tabela e o bucket do Supabase.'
      )
    } finally {
      setEnviando(false)
      setEtapaEnvio('')
    }
  }

  return (
    <div className="modal-overlay" onClick={onFechar}>
      <motion.div
        className="modal-content doc-modal-content"
        initial={{ opacity: 0, y: 40, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 30, scale: 0.95 }}
        transition={{ type: 'spring', damping: 28, stiffness: 350 }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho */}
        <div className="modal-header">
          <div className="doc-modal-title-wrap">
            <span className="doc-modal-icon-badge">📁</span>
            <div>
              <h3 className="modal-titulo">Novo Documento ou Exame</h3>
              <p className="modal-subtitulo">Adicione exames, receitas ou laudos</p>
            </div>
          </div>
          <button className="modal-fechar-btn" onClick={onFechar} aria-label="Fechar">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="doc-modal-form">
          {erro && (
            <div className="doc-modal-error">
              <AlertCircle size={18} />
              <span>{erro}</span>
            </div>
          )}

          {/* Área de Seleção de Arquivo / Foto */}
          <div className="doc-upload-box">
            {!arquivo ? (
              <div className="doc-upload-dropzone">
                <UploadCloud size={36} className="doc-upload-icon" />
                <p className="doc-upload-prompt">
                  Anexe o arquivo PDF ou foto do documento
                </p>
                <span className="doc-upload-hint">PDF, JPG, PNG ou WEBP até 20MB</span>

                <div className="doc-upload-buttons">
                  <button
                    type="button"
                    className="doc-upload-btn-action"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <FileText size={16} />
                    Selecionar Arquivo
                  </button>

                  <button
                    type="button"
                    className="doc-upload-btn-action doc-upload-btn-camera"
                    onClick={() => cameraInputRef.current?.click()}
                  >
                    <Camera size={16} />
                    Tirar Foto
                  </button>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/pdf,image/*"
                  style={{ display: 'none' }}
                  onChange={(e) => handleArquivoSelecionado(e.target.files?.[0])}
                />
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  style={{ display: 'none' }}
                  onChange={(e) => handleArquivoSelecionado(e.target.files?.[0])}
                />
              </div>
            ) : (
              <div className="doc-file-preview-card">
                {previewUrl ? (
                  <div className="doc-preview-img-box">
                    <img src={previewUrl} alt="Prévia" className="doc-preview-img" />
                  </div>
                ) : (
                  <div className="doc-preview-pdf-box">
                    <FileText size={32} color="#ef4444" />
                  </div>
                )}

                <div className="doc-file-info">
                  <div className="doc-file-name" title={arquivo.name}>
                    {arquivo.name}
                  </div>
                  <div className="doc-file-size">
                    {formatarTamanhoBytes(arquivo.size)}
                  </div>
                </div>

                <button
                  type="button"
                  className="doc-file-remove-btn"
                  onClick={removerArquivo}
                  title="Remover arquivo"
                >
                  <X size={18} />
                </button>
              </div>
            )}
          </div>

          {/* Categoria do Documento */}
          <div className="doc-form-group">
            <label className="doc-form-label">Tipo de Documento</label>
            <div className="doc-categoria-chips">
              {(Object.keys(CATEGORIAS_CONFIG) as CategoriaDocumento[]).map((catKey) => {
                const info = CATEGORIAS_CONFIG[catKey]
                const ativo = categoria === catKey
                return (
                  <button
                    type="button"
                    key={catKey}
                    className={`doc-cat-chip ${ativo ? 'doc-cat-chip-ativo' : ''}`}
                    onClick={() => setCategoria(catKey)}
                    style={
                      ativo
                        ? {
                            backgroundColor: info.bgBadge,
                            color: info.corBadge,
                            borderColor: info.corBadge,
                          }
                        : undefined
                    }
                  >
                    <span>{info.emoji}</span>
                    <span>{info.label}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Título do Documento */}
          <div className="doc-form-group">
            <label className="doc-form-label">
              Título do Exame / Documento <span className="doc-required">*</span>
            </label>
            <input
              type="text"
              className="doc-form-input"
              placeholder="Ex: Hemograma completo, Receita Amoxicilina..."
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              required
            />
            {/* Sugestões rápidas */}
            <div className="doc-sugestoes-wrap">
              <span className="doc-sugestoes-label">
                <Sparkles size={12} /> Sugestões:
              </span>
              <div className="doc-sugestoes-list">
                {SUGESTOES_TITULO.slice(0, 4).map((sug) => (
                  <button
                    type="button"
                    key={sug}
                    className="doc-sugestao-tag"
                    onClick={() => setTitulo(sug)}
                  >
                    {sug}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Data e Médico lado a lado */}
          <div className="doc-form-row">
            <div className="doc-form-group" style={{ flex: 1 }}>
              <label className="doc-form-label">
                <Calendar size={13} style={{ marginRight: 4 }} />
                Data
              </label>
              <input
                type="date"
                className="doc-form-input"
                value={dataDoc}
                onChange={(e) => setDataDoc(e.target.value)}
                required
              />
            </div>

            <div className="doc-form-group" style={{ flex: 1.3 }}>
              <label className="doc-form-label">
                <Stethoscope size={13} style={{ marginRight: 4 }} />
                Médico / Laboratório
              </label>
              <input
                type="text"
                className="doc-form-input"
                placeholder="Ex: Dra. Camila / Lab Daza"
                value={medicoClinica}
                onChange={(e) => setMedicoClinica(e.target.value)}
              />
            </div>
          </div>

          {/* Observações / Prescrição */}
          <div className="doc-form-group">
            <label className="doc-form-label">Observações ou Recomendações</label>
            <textarea
              className="doc-form-textarea"
              rows={3}
              placeholder="Ex: Tomar 5ml a cada 8 horas por 7 dias; Jejum de 8h; Retorno previsto em 30 dias..."
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
            />
          </div>

          {/* Ações de Rodapé */}
          <div className="modal-botoes" style={{ marginTop: '0.8rem' }}>
            <button
              type="button"
              className="btn-secundario"
              onClick={onFechar}
              disabled={enviando}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="btn-primario doc-submit-btn"
              disabled={enviando || !arquivo || !titulo.trim()}
            >
              {enviando ? (
                <>
                  <div className="auth-spinner doc-btn-spinner" />
                  <span>{etapaEnvio || 'Salvando...'}</span>
                </>
              ) : (
                <>
                  <Check size={18} />
                  <span>Salvar Documento</span>
                </>
              )}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  )
}
