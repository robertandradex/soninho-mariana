import { useState } from 'react'
import { createPortal } from 'react-dom'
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
  RefreshCw,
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
import {
  ACCEPT_UPLOAD,
  ACCEPT_UPLOAD_IMAGEM,
  validarArquivoUpload,
} from '../utils/validacao'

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
  const [titulo, setTitulo] = useState(() => sessionStorage.getItem('mariana_doc_titulo') || '')
  const [categoria, setCategoria] = useState<CategoriaDocumento>(
    () => (sessionStorage.getItem('mariana_doc_cat') as CategoriaDocumento) || 'exame'
  )
  const [dataDoc, setDataDoc] = useState(
    () => sessionStorage.getItem('mariana_doc_data') || new Date().toISOString().split('T')[0]
  )
  const [medicoClinica, setMedicoClinica] = useState(
    () => sessionStorage.getItem('mariana_doc_medico') || ''
  )
  const [observacoes, setObservacoes] = useState(
    () => sessionStorage.getItem('mariana_doc_obs') || ''
  )

  const [enviando, setEnviando] = useState(false)
  const [etapaEnvio, setEtapaEnvio] = useState('')
  const [erro, setErro] = useState<string | null>(null)

  const atualizarTitulo = (val: string) => {
    setTitulo(val)
    sessionStorage.setItem('mariana_doc_titulo', val)
  }
  const atualizarCategoria = (val: CategoriaDocumento) => {
    setCategoria(val)
    sessionStorage.setItem('mariana_doc_cat', val)
  }
  const atualizarData = (val: string) => {
    setDataDoc(val)
    sessionStorage.setItem('mariana_doc_data', val)
  }
  const atualizarMedico = (val: string) => {
    setMedicoClinica(val)
    sessionStorage.setItem('mariana_doc_medico', val)
  }
  const atualizarObs = (val: string) => {
    setObservacoes(val)
    sessionStorage.setItem('mariana_doc_obs', val)
  }

  const limparRascunho = () => {
    sessionStorage.removeItem('mariana_doc_modal_aberto')
    sessionStorage.removeItem('mariana_doc_titulo')
    sessionStorage.removeItem('mariana_doc_cat')
    sessionStorage.removeItem('mariana_doc_data')
    sessionStorage.removeItem('mariana_doc_medico')
    sessionStorage.removeItem('mariana_doc_obs')
  }

  const handleFecharModal = () => {
    limparRascunho()
    onFechar()
  }

  const processarArquivo = (file?: File) => {
    if (!file) return
    console.log('Arquivo selecionado com sucesso:', file.name, file.type, file.size)
    setErro(null)

    // Allowlist PDF/JPEG/PNG/WEBP/HEIC até 20MB (sem SVG/HTML); o serviço
    // confere de novo e valida a assinatura dos bytes antes de subir.
    const validacao = validarArquivoUpload(file)
    if (!validacao.ok) {
      setErro(validacao.erro)
      return
    }

    setArquivo(file)

    // Se for imagem permitida, cria preview
    const isImagem = validacao.mimeCanonico.startsWith('image/')

    if (isImagem) {
      try {
        const url = URL.createObjectURL(file)
        setPreviewUrl(url)
      } catch (e) {
        console.warn('Falha ao gerar preview da imagem:', e)
        setPreviewUrl(null)
      }
    } else {
      setPreviewUrl(null)
    }

    // Se o título estiver vazio, preenche com nome limpo do arquivo
    if (!titulo.trim()) {
      const nomeSemExt = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ')
      if (nomeSemExt.trim()) {
        const novoTit = nomeSemExt.charAt(0).toUpperCase() + nomeSemExt.slice(1)
        atualizarTitulo(novoTit)
      }
    }
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      processarArquivo(file)
    }
  }

  const removerArquivo = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setArquivo(null)
    setPreviewUrl(null)
    const fInp = document.getElementById('doc-input-file') as HTMLInputElement | null
    if (fInp) fInp.value = ''
    const cInp = document.getElementById('doc-input-camera') as HTMLInputElement | null
    if (cInp) cInp.value = ''
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!bebeAtivo) {
      setErro('Nenhum bebê selecionado.')
      return
    }
    if (!arquivo) {
      setErro('Por favor, anexe uma foto ou arquivo PDF do documento.')
      return
    }
    if (!titulo.trim()) {
      setErro('Por favor, digite um título para identificar o documento.')
      return
    }

    setEnviando(true)
    setErro(null)

    try {
      setEtapaEnvio('Enviando arquivo para o Supabase Storage...')
      const { url, path, contentType } = await uploadArquivoDocumento(bebeAtivo.id, arquivo)

      setEtapaEnvio('Salvando registro no histórico...')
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
        arquivo_tipo: contentType,
        arquivo_tamanho: arquivo.size,
        registrado_por: user?.id || null,
      })

      limparRascunho()
      onSalvo(novoDoc)
      onFechar()
    } catch (err: any) {
      console.error('Erro ao salvar documento:', err)
      setErro(
        err.message ||
          'Não foi possível salvar o documento. Verifique as configurações do Supabase.'
      )
    } finally {
      setEnviando(false)
      setEtapaEnvio('')
    }
  }

  const modalContent = (
    <div className="doc-modal-overlay">
      <motion.div
        className="doc-modal-sheet"
        initial={{ y: '100%', opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: '100%', opacity: 0 }}
        transition={{ type: 'spring', damping: 28, stiffness: 320 }}
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
      >
        {/* Puxador táctil */}
        <div className="doc-modal-drag-handle" />

        {/* Cabeçalho */}
        <div className="doc-modal-header">
          <div className="doc-modal-title-wrap">
            <span className="doc-modal-icon-badge"><FileText size={22} /></span>
            <div>
              <h3 className="doc-modal-title">Novo Documento ou Exame</h3>
              <p className="doc-modal-subtitle">Adicione exames, receitas ou laudos</p>
            </div>
          </div>
          <button className="doc-modal-close-btn" onClick={handleFecharModal} aria-label="Fechar">
            <X size={20} />
          </button>
        </div>

        {/* Formulário com Scroll Interno */}
        <form onSubmit={handleSubmit} className="doc-modal-body">
          {erro && (
            <div className="doc-modal-error">
              <AlertCircle size={18} style={{ flexShrink: 0 }} />
              <span>{erro}</span>
            </div>
          )}

          {/* Inputs invisíveis mas nativos acionados por Labels */}
          <input
            id="doc-input-file"
            type="file"
            accept={ACCEPT_UPLOAD}
            className="doc-native-hidden-input"
            onChange={handleInputChange}
            onClick={(e) => e.stopPropagation()}
          />
          <input
            id="doc-input-camera"
            type="file"
            accept={ACCEPT_UPLOAD_IMAGEM}
            capture="environment"
            className="doc-native-hidden-input"
            onChange={handleInputChange}
            onClick={(e) => e.stopPropagation()}
          />

          {/* Área de Seleção / Preview de Arquivo */}
          <div className="doc-upload-box" onClick={(e) => e.stopPropagation()}>
            {!arquivo ? (
              <div className="doc-upload-dropzone">
                <UploadCloud size={34} className="doc-upload-icon" />
                <p className="doc-upload-prompt">
                  Anexe o arquivo PDF ou foto do documento
                </p>
                <span className="doc-upload-hint">PDF, JPG, PNG, WEBP ou HEIC até 20MB</span>

                <div className="doc-upload-buttons">
                  <label
                    htmlFor="doc-input-file"
                    className="doc-upload-btn-action"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <FileText size={16} />
                    <span>Selecionar Arquivo</span>
                  </label>

                  <label
                    htmlFor="doc-input-camera"
                    className="doc-upload-btn-action doc-upload-btn-camera"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Camera size={16} />
                    <span>Tirar Foto</span>
                  </label>
                </div>
              </div>
            ) : (
              <div className="doc-file-preview-card">
                {previewUrl ? (
                  <div className="doc-preview-img-box">
                    <img src={previewUrl} alt="Prévia do documento selecionado" className="doc-preview-img" />
                  </div>
                ) : (
                  <div className="doc-preview-pdf-box">
                    <FileText size={28} color="#ef4444" />
                    <span style={{ fontSize: '0.65rem', fontWeight: 800, color: '#ef4444' }}>
                      PDF
                    </span>
                  </div>
                )}

                <div className="doc-file-info">
                  <div className="doc-file-name" title={arquivo.name}>
                    {arquivo.name}
                  </div>
                  <div className="doc-file-size">
                    {formatarTamanhoBytes(arquivo.size)} • Pronto para envio
                  </div>
                </div>

                <div className="doc-file-actions-wrap">
                  <label
                    htmlFor="doc-input-file"
                    className="doc-file-action-icon"
                    title="Trocar arquivo"
                  >
                    <RefreshCw size={15} />
                  </label>
                  <button
                    type="button"
                    className="doc-file-action-icon doc-file-remove-btn"
                    onClick={removerArquivo}
                    title="Remover arquivo"
                  >
                    <X size={17} />
                  </button>
                </div>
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
                    onClick={() => atualizarCategoria(catKey)}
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
              onChange={(e) => atualizarTitulo(e.target.value)}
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
                    onClick={() => atualizarTitulo(sug)}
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
                onChange={(e) => atualizarData(e.target.value)}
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
                onChange={(e) => atualizarMedico(e.target.value)}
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
              onChange={(e) => atualizarObs(e.target.value)}
            />
          </div>

          {/* Ações de Rodapé com Safe Area */}
          <div className="doc-modal-footer">
            <button
              type="button"
              className="doc-modal-btn-cancelar"
              onClick={handleFecharModal}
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

  return createPortal(modalContent, document.body)
}
