import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Download, ExternalLink, Share2, FileText, Calendar, Stethoscope } from 'lucide-react'
import type { DocumentoBebe } from '../types'
import {
  CATEGORIAS_CONFIG,
  formatarTamanhoBytes,
  baixarArquivoDocumento,
  obterUrlDocumento,
} from '../lib/documentosService'
import { urlDocumentoSegura } from '../utils/validacao'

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
  const [urlResolvida, setUrlResolvida] = useState<string | null>(null)
  const [resolvendoUrl, setResolvendoUrl] = useState(false)

  // Bucket privado: a URL de visualização é assinada na hora (1h), a partir
  // do path. Só https no host do próprio Supabase vira href/src/iframe/share.
  useEffect(() => {
    let ativo = true
    setUrlResolvida(null)
    if (!documento) return
    setResolvendoUrl(true)
    setCarregandoMidia(true)
    obterUrlDocumento(documento)
      .then((url) => { if (ativo) setUrlResolvida(url) })
      .catch(() => { if (ativo) setUrlResolvida(urlDocumentoSegura(documento.arquivo_url)) })
      .finally(() => { if (ativo) setResolvendoUrl(false) })
    return () => { ativo = false }
  }, [documento?.id, documento?.arquivo_path, documento?.arquivo_url])

  if (!documento) return null

  const urlSegura = urlResolvida

  const isPdf =
    documento.arquivo_tipo?.includes('pdf') ||
    documento.arquivo_nome.toLowerCase().endsWith('.pdf') ||
    (urlSegura?.toLowerCase().includes('.pdf') ?? false)

  const isImagem = !isPdf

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
    if (!urlSegura) {
      alert('Este documento tem um link fora do armazenamento esperado e não pode ser compartilhado.')
      return
    }
    if (navigator.share) {
      try {
        await navigator.share({
          title: documento.titulo,
          text: `Documento de saúde Mariana: ${documento.titulo}`,
          url: urlSegura,
        })
      } catch (err) {
        // Usuário cancelou o compartilhamento
      }
    } else {
      navigator.clipboard.writeText(urlSegura)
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
                {cat.label}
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
              {urlSegura && (
                <a
                  href={urlSegura}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="doc-icon-btn"
                  title="Abrir original"
                  aria-label="Abrir em nova aba"
                >
                  <ExternalLink size={18} />
                </a>
              )}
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
            {!urlSegura && (
              <div className="doc-media-loading">
                {resolvendoUrl ? (
                  <>
                    <div className="auth-spinner" />
                    <span>Preparando documento...</span>
                  </>
                ) : (
                  <>
                    <FileText size={36} color="#f87171" />
                    <span>
                      Link do documento fora do armazenamento esperado. Por
                      segurança, ele não será aberto aqui.
                    </span>
                  </>
                )}
              </div>
            )}

            {urlSegura && isImagem && (
              <div className="doc-image-wrapper">
                {carregandoMidia && (
                  <div className="doc-media-loading">
                    <div className="auth-spinner" />
                    <span>Carregando imagem...</span>
                  </div>
                )}
                <img
                  src={urlSegura}
                  alt={documento.titulo}
                  className="doc-image-content"
                  onLoad={() => setCarregandoMidia(false)}
                  onError={() => setCarregandoMidia(false)}
                />
              </div>
            )}

            {urlSegura && isPdf && (
              <div className="doc-pdf-wrapper">
                <iframe
                  src={`${urlSegura}#toolbar=0`}
                  title={documento.titulo}
                  referrerPolicy="no-referrer"
                  className="doc-pdf-iframe"
                  onLoad={() => setCarregandoMidia(false)}
                />
                <div className="doc-pdf-fallback-bar">
                  <FileText size={18} color="#ef4444" />
                  <span>{documento.arquivo_nome}</span>
                  <a
                    href={urlSegura}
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
