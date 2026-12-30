import { useEffect, useState, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Plus,
  Search,
  FileText,
  Eye,
  Download,
  Trash2,
  Calendar,
  Stethoscope,
  User,
} from 'lucide-react'
import { useBebe } from '../contexts/BebeContext'
import { useCuidadores } from '../hooks/useCuidadores'
import type { DocumentoBebe, CategoriaDocumento } from '../types'
import {
  buscarDocumentos,
  deletarDocumento,
  baixarArquivoDocumento,
  obterUrlsDocumentos,
  CATEGORIAS_CONFIG,
  formatarTamanhoBytes,
} from '../lib/documentosService'
import DocumentoModal from './DocumentoModal'
import { urlDocumentoSegura } from '../utils/validacao'
import DocumentoViewerModal from './DocumentoViewerModal'

export default function DocumentosTab() {
  const { bebeAtivo } = useBebe()
  const { obterInfoAutor } = useCuidadores()

  const [documentos, setDocumentos] = useState<DocumentoBebe[]>([])
  const [carregando, setCarregando] = useState(true)
  const [busca, setBusca] = useState('')
  const [filtroCategoria, setFiltroCategoria] = useState<string>('todos')

  const [modalUploadAberto, setModalUploadAberto] = useState(() => {
    return sessionStorage.getItem('mariana_doc_modal_aberto') === 'true'
  })

  const abrirModalUpload = () => {
    sessionStorage.setItem('mariana_doc_modal_aberto', 'true')
    setModalUploadAberto(true)
  }

  const fecharModalUpload = () => {
    sessionStorage.removeItem('mariana_doc_modal_aberto')
    setModalUploadAberto(false)
  }

  const [documentoVisualizando, setDocumentoVisualizando] = useState<DocumentoBebe | null>(null)
  const [urlsMiniatura, setUrlsMiniatura] = useState<Record<string, string>>({})
  const [idDeletando, setIdDeletando] = useState<string | null>(null)
  const [idBaixando, setIdBaixando] = useState<string | null>(null)

  const carregar = async () => {
    if (!bebeAtivo) return
    setCarregando(true)
    try {
      const docs = await buscarDocumentos(bebeAtivo.id)
      setDocumentos(docs)
      // Miniaturas via URL assinada (bucket privado), em lote.
      obterUrlsDocumentos(docs).then(setUrlsMiniatura).catch(() => {})
    } catch (err) {
      console.error('Erro ao carregar documentos:', err)
    } finally {
      setCarregando(false)
    }
  }

  useEffect(() => {
    carregar()
  }, [bebeAtivo?.id])

  // Filtro por texto e por categoria
  const documentosFiltrados = useMemo(() => {
    return documentos.filter((doc) => {
      const matchCat =
        filtroCategoria === 'todos' || doc.categoria === filtroCategoria

      const termo = busca.toLowerCase().trim()
      const matchTexto =
        !termo ||
        doc.titulo.toLowerCase().includes(termo) ||
        (doc.medico_clinica && doc.medico_clinica.toLowerCase().includes(termo)) ||
        (doc.observacoes && doc.observacoes.toLowerCase().includes(termo)) ||
        doc.arquivo_nome.toLowerCase().includes(termo)

      return matchCat && matchTexto
    })
  }, [documentos, filtroCategoria, busca])

  // Contadores por categoria
  const contadores = useMemo(() => {
    const total = documentos.length
    const exames = documentos.filter((d) => d.categoria === 'exame').length
    const receitas = documentos.filter((d) => d.categoria === 'receita').length
    return { total, exames, receitas }
  }, [documentos])

  const handleBaixar = async (doc: DocumentoBebe) => {
    if (idBaixando === doc.id) return
    setIdBaixando(doc.id)
    try {
      await baixarArquivoDocumento(doc)
    } catch (err: any) {
      alert(err?.message || 'Erro ao baixar o documento.')
    } finally {
      setIdBaixando(null)
    }
  }

  const handleDeletar = async (doc: DocumentoBebe) => {
    if (!bebeAtivo) return
    const confirma = window.confirm(
      `Deseja realmente excluir "${doc.titulo}"? Esta ação removerá o arquivo permanentemente.`
    )
    if (!confirma) return

    setIdDeletando(doc.id)
    try {
      await deletarDocumento(doc.id, doc.arquivo_path, bebeAtivo.id)
      setDocumentos((prev) => prev.filter((d) => d.id !== doc.id))
    } catch (err: any) {
      alert(err.message || 'Erro ao excluir o documento.')
    } finally {
      setIdDeletando(null)
    }
  }

  return (
    <div className="doc-tab-container">
      {/* Barra de Ações do Topo */}
      <div className="doc-header-actions">
        <div className="doc-search-box">
          <Search size={16} className="doc-search-icon" />
          <input
            type="text"
            className="doc-search-input"
            placeholder="Buscar por exame, médico, remédio..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
          {busca && (
            <button
              className="doc-search-clear"
              onClick={() => setBusca('')}
              aria-label="Limpar busca"
            >
              ×
            </button>
          )}
        </div>

        <button
          className="btn-primario doc-btn-novo"
          onClick={abrirModalUpload}
          id="btn-novo-documento"
        >
          <Plus size={18} />
          <span>Novo</span>
        </button>
      </div>

      {/* Chips de Categorias */}
      <div className="doc-categories-bar">
        <button
          className={`doc-filter-chip ${filtroCategoria === 'todos' ? 'doc-filter-chip-ativo' : ''}`}
          onClick={() => setFiltroCategoria('todos')}
        >
          Todos ({contadores.total})
        </button>
        {(Object.keys(CATEGORIAS_CONFIG) as CategoriaDocumento[]).map((catKey) => {
          const cfg = CATEGORIAS_CONFIG[catKey]
          const qtd = documentos.filter((d) => d.categoria === catKey).length
          const ativo = filtroCategoria === catKey
          return (
            <button
              key={catKey}
              className={`doc-filter-chip ${ativo ? 'doc-filter-chip-ativo' : ''}`}
              onClick={() => setFiltroCategoria(catKey)}
              style={
                ativo
                  ? {
                      backgroundColor: cfg.bgBadge,
                      color: cfg.corBadge,
                      borderColor: cfg.corBadge,
                    }
                  : undefined
              }
            >
              <span>{cfg.label}</span>
              {qtd > 0 && <span className="doc-filter-count">{qtd}</span>}
            </button>
          )
        })}
      </div>

      {/* Lista de Documentos */}
      {carregando ? (
        <div className="doc-loading-state">
          <div className="auth-spinner" />
          <span>Carregando histórico de exames e receitas...</span>
        </div>
      ) : documentosFiltrados.length === 0 ? (
        <div className="doc-empty-state">
          <div className="doc-empty-icon-wrap">
            <span className="doc-empty-emoji"><FileText size={36} /></span>
          </div>
          <h3 className="doc-empty-title">
            {busca || filtroCategoria !== 'todos'
              ? 'Nenhum documento encontrado com esses filtros'
              : 'Nenhum exame ou documento salvo ainda'}
          </h3>
          <p className="doc-empty-desc">
            {busca || filtroCategoria !== 'todos'
              ? 'Tente ajustar os termos de busca ou mudar a categoria selecionada.'
              : 'Tire fotos de pedidos médicos, guarde receitas de remédios ou anexe exames de sangue em PDF para ter tudo organizado em um só lugar.'}
          </p>
          <button
            className="btn-primario"
            style={{ marginTop: '1rem' }}
            onClick={abrirModalUpload}
          >
            <Plus size={18} />
            Cadastrar Primeiro Documento
          </button>
        </div>
      ) : (
        <div className="doc-cards-list">
          {documentosFiltrados.map((doc) => {
            const cat = CATEGORIAS_CONFIG[doc.categoria] || CATEGORIAS_CONFIG.outro
            const urlSegura = urlsMiniatura[doc.id] ?? urlDocumentoSegura(doc.arquivo_url)
            const isPdf =
              doc.arquivo_tipo?.includes('pdf') ||
              doc.arquivo_nome.toLowerCase().endsWith('.pdf') ||
              (urlSegura?.toLowerCase().includes('.pdf') ?? false)

            return (
              <motion.div
                key={doc.id}
                className="doc-card"
                layout
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.2 }}
              >
                {/* Miniatura / Ícone lateral esquerdo */}
                <div
                  className="doc-card-thumb-wrap"
                  onClick={() => setDocumentoVisualizando(doc)}
                  title="Clique para visualizar"
                >
                  {!isPdf && urlSegura ? (
                    <img
                      src={urlSegura}
                      alt={doc.titulo}
                      className="doc-card-thumb-img"
                      loading="lazy"
                    />
                  ) : (
                    <div className="doc-card-pdf-badge">
                      <FileText size={24} color="#f87171" />
                      <span className="doc-pdf-tag">PDF</span>
                    </div>
                  )}
                  <div className="doc-card-thumb-hover">
                    <Eye size={16} />
                  </div>
                </div>

                {/* Conteúdo Central */}
                <div className="doc-card-content">
                  <div className="doc-card-topline">
                    <span
                      className="doc-card-cat-badge"
                      style={{
                        color: cat.corBadge,
                        backgroundColor: cat.bgBadge,
                        borderColor: cat.corBadge + '33',
                      }}
                    >
                      {cat.label}
                    </span>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                      <span className="doc-card-date">
                        <Calendar size={12} style={{ marginRight: 3 }} />
                        {new Date(doc.data_documento + 'T12:00:00').toLocaleDateString('pt-BR', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>

                      {doc.registrado_por && (() => {
                        const info = obterInfoAutor(doc.registrado_por)
                        return (
                          <span
                            className={`doc-card-autor-badge ${info.ehVoce ? 'autor-badge-voce' : 'autor-badge-outro'}`}
                            title={`Anexado por ${info.textoBadge}`}
                          >
                            <User size={10} style={{ marginRight: 2 }} />
                            <span>{info.textoBadge}</span>
                          </span>
                        )
                      })()}
                    </div>
                  </div>

                  <h4
                    className="doc-card-title"
                    onClick={() => setDocumentoVisualizando(doc)}
                  >
                    {doc.titulo}
                  </h4>

                  {doc.medico_clinica && (
                    <div className="doc-card-doctor">
                      <Stethoscope size={13} style={{ marginRight: 4 }} />
                      <span>{doc.medico_clinica}</span>
                    </div>
                  )}

                  {doc.observacoes && (
                    <p className="doc-card-obs">{doc.observacoes}</p>
                  )}

                  <div className="doc-card-filename">
                    <span>{doc.arquivo_nome}</span>
                    {doc.arquivo_tamanho && (
                      <span className="doc-card-filesize">
                        ({formatarTamanhoBytes(doc.arquivo_tamanho)})
                      </span>
                    )}
                  </div>
                </div>

                {/* Ações Rápidas Direitas */}
                <div className="doc-card-actions">
                  <button
                    className="doc-action-icon-btn"
                    title="Visualizar documento"
                    onClick={() => setDocumentoVisualizando(doc)}
                  >
                    <Eye size={17} />
                  </button>

                  <button
                    type="button"
                    className="doc-action-icon-btn"
                    title="Baixar arquivo"
                    disabled={idBaixando === doc.id}
                    onClick={() => handleBaixar(doc)}
                  >
                    {idBaixando === doc.id ? (
                      <div className="auth-spinner doc-mini-spinner" />
                    ) : (
                      <Download size={17} />
                    )}
                  </button>

                  <button
                    className="doc-action-icon-btn doc-delete-btn"
                    title="Excluir documento"
                    disabled={idDeletando === doc.id}
                    onClick={() => handleDeletar(doc)}
                  >
                    {idDeletando === doc.id ? (
                      <div className="auth-spinner doc-mini-spinner" />
                    ) : (
                      <Trash2 size={16} />
                    )}
                  </button>
                </div>
              </motion.div>
            )
          })}
        </div>
      )}

      {/* Modal de Cadastro/Upload */}
      <AnimatePresence>
        {modalUploadAberto && (
          <DocumentoModal
            onFechar={fecharModalUpload}
            onSalvo={(novo) => {
              fecharModalUpload()
              setDocumentos((prev) => [novo, ...prev])
            }}
          />
        )}
      </AnimatePresence>

      {/* Modal de Visualização (Lightbox & PDF viewer) */}
      <AnimatePresence>
        {documentoVisualizando && (
          <DocumentoViewerModal
            documento={documentoVisualizando}
            onFechar={() => setDocumentoVisualizando(null)}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
