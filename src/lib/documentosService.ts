import { supabase } from './supabase'
import type { DocumentoBebe, CategoriaDocumento } from '../types'
import {
  urlDocumentoSegura,
  validarArquivoUpload,
  validarAssinaturaArquivo,
} from '../utils/validacao'

export const BUCKET_DOCUMENTOS = 'documentos'
const CACHE_PREFIX = 'mariana_docs_cache_'

export const CATEGORIAS_CONFIG: Record<
  CategoriaDocumento,
  { label: string; corBadge: string; bgBadge: string }
> = {
  exame: {
    label: 'Exame',
    
    corBadge: '#60a5fa',
    bgBadge: 'rgba(96, 165, 250, 0.14)',
  },
  receita: {
    label: 'Receita',
    
    corBadge: '#34d399',
    bgBadge: 'rgba(52, 211, 153, 0.14)',
  },
  atestado: {
    label: 'Atestado',
    
    corBadge: '#fbbf24',
    bgBadge: 'rgba(251, 191, 36, 0.14)',
  },
  relatorio: {
    label: 'Relatório',
    
    corBadge: '#c084fc',
    bgBadge: 'rgba(192, 132, 252, 0.14)',
  },
  outro: {
    label: 'Geral',
    
    corBadge: '#94a3b8',
    bgBadge: 'rgba(148, 163, 184, 0.14)',
  },
}

export function formatarTamanhoBytes(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return ''
  if (bytes < 1024) return `${bytes} B`
  const kb = bytes / 1024
  if (kb < 1024) return `${kb.toFixed(0)} KB`
  const mb = kb / 1024
  return `${mb.toFixed(1)} MB`
}

export function sanitizarNomeArquivo(nome: string): string {
  return nome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .toLowerCase()
}

/**
 * Busca todos os documentos do bebê ativo, ordenados por data decrescente
 */
export async function buscarDocumentos(bebeId: string): Promise<DocumentoBebe[]> {
  try {
    const { data, error } = await supabase
      .from('documentos')
      .select('*')
      .eq('bebe_id', bebeId)
      .order('data_documento', { ascending: false })
      .order('criado_em', { ascending: false })

    if (error) {
      console.warn('Erro ao buscar documentos no Supabase:', error.message)
      // Tenta fallback do cache local
      const cached = localStorage.getItem(CACHE_PREFIX + bebeId)
      return cached ? JSON.parse(cached) : []
    }

    if (data) {
      localStorage.setItem(CACHE_PREFIX + bebeId, JSON.stringify(data))
      return data as DocumentoBebe[]
    }
    return []
  } catch (err) {
    console.error('Falha de conexão ao carregar documentos:', err)
    const cached = localStorage.getItem(CACHE_PREFIX + bebeId)
    return cached ? JSON.parse(cached) : []
  }
}

/**
 * Faz upload do arquivo para o bucket 'documentos' no Supabase Storage
 */
export async function uploadArquivoDocumento(
  bebeId: string,
  arquivo: File
): Promise<{ url: string; path: string; contentType: string }> {
  // Allowlist fechada (PDF/JPEG/PNG/WEBP/HEIC, até 20MB) + assinatura dos
  // bytes: SVG/HTML não sobe nem renomeado, e o objeto gravado ganha sempre
  // a extensão e o Content-Type canônicos, nunca os declarados pelo arquivo.
  const validacao = validarArquivoUpload(arquivo)
  if (!validacao.ok) throw new Error(validacao.erro)
  if (!(await validarAssinaturaArquivo(arquivo, validacao.mimeCanonico))) {
    throw new Error(
      'O conteúdo do arquivo não corresponde ao tipo dele. Envie PDF, JPG, PNG, WEBP ou HEIC válido.'
    )
  }

  const nomeBase = sanitizarNomeArquivo(arquivo.name || 'documento').replace(
    /\.[a-z0-9]+$/i,
    ''
  )
  const nomeLimpo = `${nomeBase || 'documento'}.${validacao.extensaoCanonica}`
  const timestamp = Date.now()
  const path = `${bebeId}/${timestamp}_${nomeLimpo}`

  const { error: uploadError } = await supabase.storage
    .from(BUCKET_DOCUMENTOS)
    .upload(path, arquivo, {
      contentType: validacao.mimeCanonico,
      cacheControl: '3600',
      upsert: false,
    })

  if (uploadError) {
    console.error('Erro no upload para o Supabase Storage:', uploadError)
    throw new Error(
      `Falha no upload (${uploadError.message}). Verifique as permissões do bucket 'documentos' no Supabase.`
    )
  }

  // URL assinada de curta duração (bucket privado). O que fica gravado como
  // referência permanente é o `path`; a URL é regerada a cada visualização.
  // Fallback para a URL pública só durante a transição, enquanto a migração
  // que torna o bucket privado ainda não foi aplicada em produção.
  const { data: assinada } = await supabase.storage
    .from(BUCKET_DOCUMENTOS)
    .createSignedUrl(path, 3600)
  const url =
    urlDocumentoSegura(assinada?.signedUrl) ??
    supabase.storage.from(BUCKET_DOCUMENTOS).getPublicUrl(path).data.publicUrl

  return {
    url,
    path,
    contentType: validacao.mimeCanonico,
  }
}

/**
 * Registra o documento na tabela do Supabase
 */
export async function salvarRegistroDocumento(
  dados: Omit<DocumentoBebe, 'id' | 'criado_em'>
): Promise<DocumentoBebe> {
  if (!urlDocumentoSegura(dados.arquivo_url)) {
    throw new Error('URL do documento fora do armazenamento esperado; registro não salvo.')
  }
  const { data, error } = await supabase
    .from('documentos')
    .insert([dados])
    .select()
    .single()

  if (error) {
    console.error('Erro ao salvar registro de documento:', error)
    throw new Error(`Erro ao salvar documento: ${error.message}`)
  }

  return data as DocumentoBebe
}

/**
 * Extrai o caminho do arquivo dentro do bucket a partir de uma URL do
 * Supabase Storage (pública antiga, assinada ou autenticada).
 */
export function extrairPathDoStorage(url: string | null | undefined): string | null {
  if (!url || !urlDocumentoSegura(url)) return null
  try {
    const parsed = new URL(url)
    for (const tipo of ['public', 'sign', 'authenticated']) {
      const marker = `/storage/v1/object/${tipo}/${BUCKET_DOCUMENTOS}/`
      const idx = parsed.pathname.indexOf(marker)
      if (idx !== -1) {
        return decodeURIComponent(parsed.pathname.slice(idx + marker.length))
      }
    }
  } catch {
    // URL inválida
  }
  return null
}

type DocComArquivo = Pick<DocumentoBebe, 'arquivo_url' | 'arquivo_path'>

/**
 * URL de visualização do documento: assinada (1h) a partir do path, gerada
 * com a sessão de quem está vinculado ao bebê. Sem path ou se assinar
 * falhar, cai para a URL gravada — que só abre enquanto o bucket ainda
 * estiver público (transição da migração de 30/12/2026).
 */
export async function obterUrlDocumento(doc: DocComArquivo): Promise<string | null> {
  const path = doc.arquivo_path || extrairPathDoStorage(doc.arquivo_url)
  if (path) {
    const { data, error } = await supabase.storage
      .from(BUCKET_DOCUMENTOS)
      .createSignedUrl(path, 3600)
    const assinada = !error ? urlDocumentoSegura(data?.signedUrl) : null
    if (assinada) return assinada
  }
  return urlDocumentoSegura(doc.arquivo_url)
}

/** Versão em lote para as miniaturas da lista de documentos. */
export async function obterUrlsDocumentos(
  docs: (DocComArquivo & { id: string })[]
): Promise<Record<string, string>> {
  const urls: Record<string, string> = {}
  const comPath = docs
    .map((doc) => ({ doc, path: doc.arquivo_path || extrairPathDoStorage(doc.arquivo_url) }))
    .filter((x): x is { doc: DocComArquivo & { id: string }; path: string } => !!x.path)

  if (comPath.length > 0) {
    const { data, error } = await supabase.storage
      .from(BUCKET_DOCUMENTOS)
      .createSignedUrls(comPath.map((x) => x.path), 3600)
    if (!error && data) {
      data.forEach((item, i) => {
        const assinada = urlDocumentoSegura(item.signedUrl)
        if (assinada) urls[comPath[i].doc.id] = assinada
      })
    }
  }

  for (const doc of docs) {
    if (!urls[doc.id]) {
      const gravada = urlDocumentoSegura(doc.arquivo_url)
      if (gravada) urls[doc.id] = gravada
    }
  }
  return urls
}

function garantirExtensaoArquivo(nome: string, mimeType?: string | null): string {
  const limpo = (nome || 'documento').trim() || 'documento'
  if (/\.[a-zA-Z0-9]{2,5}$/.test(limpo)) return limpo

  const extensoes: Record<string, string> = {
    'application/pdf': '.pdf',
    'image/jpeg': '.jpg',
    'image/jpg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
    'image/gif': '.gif',
    'image/heic': '.heic',
  }
  const ext = mimeType ? extensoes[mimeType.toLowerCase()] : undefined
  return ext ? `${limpo}${ext}` : limpo
}

/**
 * Força o download do arquivo do Supabase Storage sem abrir em nova aba no navegador.
 * Usa Blob same-origin (via SDK do Supabase Storage ou fetch) e fallback com ?download= do Supabase.
 */
export async function baixarArquivoDocumento(
  doc: Pick<DocumentoBebe, 'arquivo_url' | 'arquivo_path' | 'arquivo_nome' | 'arquivo_tipo'>
): Promise<void> {
  const storagePath = doc.arquivo_path || extrairPathDoStorage(doc.arquivo_url)
  let blob: Blob | null = null

  // 1. Baixa diretamente via Supabase Storage SDK (funciona em buckets públicos e privados)
  if (storagePath) {
    const { data, error } = await supabase.storage
      .from(BUCKET_DOCUMENTOS)
      .download(storagePath)

    if (!error && data) {
      blob = data
    } else if (error) {
      console.warn('Falha ao baixar via Supabase Storage SDK, tentando fetch direto:', error.message)
    }
  }

  // 2. Fallback via fetch direto na URL assinada (só https no host do Supabase)
  const urlSegura = await obterUrlDocumento(doc)
  if (!blob && urlSegura) {
    try {
      const response = await fetch(urlSegura)
      if (response.ok) {
        blob = await response.blob()
      }
    } catch (err) {
      console.warn('Falha no fetch direto do arquivo:', err)
    }
  }

  const nomeFinal = garantirExtensaoArquivo(
    doc.arquivo_nome || 'documento',
    blob?.type || doc.arquivo_tipo
  )

  if (blob) {
    const blobUrl = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = blobUrl
    link.download = nomeFinal
    link.style.display = 'none'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    setTimeout(() => URL.revokeObjectURL(blobUrl), 10000)
    return
  }

  // 3. Último recurso: parâmetro ?download= do Supabase Storage (força Content-Disposition: attachment)
  if (urlSegura) {
    const downloadUrl = new URL(urlSegura)
    downloadUrl.searchParams.set('download', nomeFinal)
    const link = document.createElement('a')
    link.href = downloadUrl.toString()
    link.download = nomeFinal
    link.style.display = 'none'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    return
  }

  throw new Error('Não foi possível baixar o arquivo.')
}

/**
 * Exclui um documento do banco e apaga o arquivo do storage
 */
export async function deletarDocumento(
  id: string,
  arquivoPath: string,
  bebeId: string
): Promise<void> {
  // 1. Exclui do banco
  const { error: dbError } = await supabase
    .from('documentos')
    .delete()
    .eq('id', id)

  if (dbError) {
    console.error('Erro ao deletar documento do banco:', dbError)
    throw new Error(`Erro ao excluir: ${dbError.message}`)
  }

  // 2. Atualiza cache local
  try {
    const cached = localStorage.getItem(CACHE_PREFIX + bebeId)
    if (cached) {
      const lista: DocumentoBebe[] = JSON.parse(cached)
      const novaLista = lista.filter((d) => d.id !== id)
      localStorage.setItem(CACHE_PREFIX + bebeId, JSON.stringify(novaLista))
    }
  } catch {}

  // 3. Remove do bucket de storage
  if (arquivoPath) {
    const { error: storageError } = await supabase.storage
      .from(BUCKET_DOCUMENTOS)
      .remove([arquivoPath])

    if (storageError) {
      console.warn('Aviso ao remover arquivo do Storage:', storageError.message)
    }
  }
}
