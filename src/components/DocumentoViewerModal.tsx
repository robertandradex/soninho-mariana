import { useState } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Download, ExternalLink, Share2, FileText, Calendar, Stethoscope } from 'lucide-react'
import type { DocumentoBebe } from '../types'
import {
  CATEGORIAS_CONFIG,
  formatarTamanhoBytes,
  baixarArquivoDocumento,
} from '../lib/documentosService'

interface DocumentoViewerModalProps {
  documento: DocumentoBebe | null
  onFechar: () => void
}

export default function DocumentoViewerModal({
  documento,
  onFechar,
}: DocumentoViewerModalProps) {
  const [carregandoMidia, setCarregandoMidia] = useState(true)
  const [baixando, setBaixando] = useState(false)

  if (!documento) return null

  const isPdf =
    documento.arquivo_tipo?.includes('pdf') ||
    documento.arquivo_nome.toLowerCase().endsWith('.pdf') ||
    documento.arquivo_url.toLowerCase().includes('.pdf')

  const isImagem =
    documento.arquivo_tipo?.startsWith('image/') ||
    /\.(jpg|jpeg|png|webp|gif|heic)$/i.test(documento.arquivo_nome) ||
    !isPdf

  const cat = CATEGORIAS_CONFIG[documento.categoria] || CATEGORIAS_CONFIG.outro

  const handleDownload = async () => {
    if (baixando) return
    setBaixando(true)
    try {
      await baixarArquivoDocumento(documento)
    } catch (err: any) {
      console.error('Erro ao baixar documento:', err)
      alert(err?.message || 'Não foi possível baixar o documento.')
    } finally {
      setBaixando(false)
    }
  }

  const handleCompartilhar = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: documento.titulo,
          text: `Documento de saúde Mariana: ${documento.titulo}`,
          url: documento.arquivo_url,
        })
      } catch (err) {
        // Usuário cancelou o compartilhamento
      }
    } else {
      navigator.clipboard.writeText(documento.arquivo_url)
      alert('Link do documento copiado para a área de transferência!')
    }
  }

  const modalContent = (
    <AnimatePresence>
      <div className="doc-viewer-overlay" onClick={onFechar}>
        <motion.div
          className="doc-viewer-container"
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.94 }}
          transition={{ duration: 0.2 }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="doc-viewer-header">
            <div className="doc-viewer-meta">
              <span
                className="doc-chip-badge"
                style={{
                  color: cat.corBadge,
                  backgroundColor: cat.bgBadge,
                  borderColor: cat.corBadge + '33',
                }}
              >
                {cat.emoji} {cat.label}
              </span>
              <h2 className="doc-viewer-title">{documento.titulo}</h2>
              <div className="doc-viewer-subinfo">
                <span>
                  <Calendar size={13} style={{ marginRight: 4 }} />
                  {new Date(documento.data_documento + 'T12:00:00').toLocaleDateString(
                    'pt-BR',
                    { day: '2-digit', month: 'long', year: 'numeric' }
                  )}
                </span>
                {documento.medico_clinica && (
                  <span>
                    <Stethoscope size={13} style={{ margin: '0 4px 0 8px' }} />
                    {documento.medico_clinica}
                  </span>
                )}
                {documento.arquivo_tamanho && (
                  <span className="doc-viewer-filesize">
                    • {formatarTamanhoBytes(documento.arquivo_tamanho)}
                  </span>
                )}
              </div>
            </div>

            <div className="doc-viewer-actions">
              <button
                className="doc-icon-btn"
                title="Compartilhar"
                onClick={handleCompartilhar}
                aria-label="Compartilhar"
              >
                <Share2 size={18} />
              </button>
              <button
                className="doc-icon-btn"
                title="Baixar"
                onClick={handleDownload}
                disabled={baixando}
                aria-label="Baixar documento"
              >
                {baixando ? (
                  <div className="auth-spinner doc-mini-spinner" />
                ) : (
                  <Download size={18} />
                )}
              </button>
              <a
                href={documento.arquivo_url}
                target="_blank"
                rel="noopener noreferrer"
                className="doc-icon-btn"
                title="Abrir original"
                aria-label="Abrir em nova aba"
              >
                <ExternalLink size={18} />
              </a>
              <button
                className="doc-icon-btn doc-close-btn"
                onClick={onFechar}
                aria-label="Fechar visualizador"
              >
                <X size={20} />
              </button>
            </div>
          </div>

          {/* Visualizador da Mídia */}
          <div className="doc-viewer-body">
            {isImagem && (
              <div className="doc-image-wrapper">
                {carregandoMidia && (
                  <div className="doc-media-loading">
                    <div className="auth-spinner" />
                    <span>Carregando imagem...</span>
                  </div>
                )}
                <img
                  src={documento.arquivo_url}
                  alt={documento.titulo}
                  className="doc-image-content"
                  onLoad={() => setCarregandoMidia(false)}
                  onError={() => setCarregandoMidia(false)}
                />
              </div>
            )}

            {isPdf && (
              <div className="doc-pdf-wrapper">
                <iframe
                  src={`${documento.arquivo_url}#toolbar=0`}
                  title={documento.titulo}
                  className="doc-pdf-iframe"
                  onLoad={() => setCarregandoMidia(false)}
                />
                <div className="doc-pdf-fallback-bar">
                  <FileText size={18} color="#ef4444" />
                  <span>{documento.arquivo_nome}</span>
                  <a
                    href={documento.arquivo_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="doc-pdf-open-link"
                  >
                    Abrir PDF Completo <ExternalLink size={14} />
                  </a>
                </div>
              </div>
            )}
          </div>

          {/* Rodapé com Observações */}
          {documento.observacoes && (
            <div className="doc-viewer-footer">
              <div className="doc-viewer-notes-label">Observações & Orientações:</div>
              <p className="doc-viewer-notes-text">{documento.observacoes}</p>
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  )

  return createPortal(modalContent, document.body)
}
