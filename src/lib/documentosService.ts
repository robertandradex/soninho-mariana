import { supabase } from './supabase'
import type { DocumentoBebe, CategoriaDocumento } from '../types'

export const BUCKET_DOCUMENTOS = 'documentos'
const CACHE_PREFIX = 'mariana_docs_cache_'

export const CATEGORIAS_CONFIG: Record<
  CategoriaDocumento,
  { label: string; emoji: string; corBadge: string; bgBadge: string }
> = {
  exame: {
    label: 'Exame',
    emoji: '🔬',
    corBadge: '#60a5fa',
    bgBadge: 'rgba(96, 165, 250, 0.14)',
  },
  receita: {
    label: 'Receita',
    emoji: '💊',
    corBadge: '#34d399',
    bgBadge: 'rgba(52, 211, 153, 0.14)',
  },
  atestado: {
    label: 'Atestado',
    emoji: '📋',
    corBadge: '#fbbf24',
    bgBadge: 'rgba(251, 191, 36, 0.14)',
  },
  relatorio: {
    label: 'Relatório',
    emoji: '🩺',
    corBadge: '#c084fc',
    bgBadge: 'rgba(192, 132, 252, 0.14)',
  },
  outro: {
    label: 'Geral',
    emoji: '📁',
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
): Promise<{ url: string; path: string }> {
  const nomeLimpo = sanitizarNomeArquivo(arquivo.name || 'documento')
  const timestamp = Date.now()
  const path = `${bebeId}/${timestamp}_${nomeLimpo}`

  let contentType = arquivo.type
  if (!contentType || contentType === 'image/jpg') {
    if (/\.jpe?g$/i.test(arquivo.name)) contentType = 'image/jpeg'
    else if (/\.png$/i.test(arquivo.name)) contentType = 'image/png'
    else if (/\.webp$/i.test(arquivo.name)) contentType = 'image/webp'
    else if (/\.pdf$/i.test(arquivo.name)) contentType = 'application/pdf'
    else contentType = arquivo.type || 'application/octet-stream'
  }

  const { error: uploadError } = await supabase.storage
    .from(BUCKET_DOCUMENTOS)
    .upload(path, arquivo, {
      contentType,
      cacheControl: '3600',
      upsert: false,
    })

  if (uploadError) {
    console.error('Erro no upload para o Supabase Storage:', uploadError)
    throw new Error(
      `Falha no upload (${uploadError.message}). Verifique as permissões do bucket 'documentos' no Supabase.`
    )
  }

  // Gera URL pública do arquivo
  const { data } = supabase.storage.from(BUCKET_DOCUMENTOS).getPublicUrl(path)

  return {
    url: data.publicUrl,
    path,
  }
}

/**
 * Registra o documento na tabela do Supabase
 */
export async function salvarRegistroDocumento(
  dados: Omit<DocumentoBebe, 'id' | 'criado_em'>
): Promise<DocumentoBebe> {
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
