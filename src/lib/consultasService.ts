import { supabase } from './supabase'
import type { RegistroConsulta, TipoConsulta } from '../types'
export type { RegistroConsulta, TipoConsulta }
import { uploadArquivoDocumento, salvarRegistroDocumento } from './documentosService'
import { salvarMedida } from './medidasService'
import { FAIXAS, garantirNumeroValido, urlDocumentoSegura } from '../utils/validacao'

const STORAGE_PREFIX = 'mariana_consultas_'

function lerLocal(bebeId: string): RegistroConsulta[] {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + bebeId)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

function salvarLocal(bebeId: string, lista: RegistroConsulta[]): void {
  try {
    localStorage.setItem(STORAGE_PREFIX + bebeId, JSON.stringify(lista))
  } catch (e) {
    console.error('Erro ao salvar consultas no localStorage', e)
  }
}

export const TIPOS_CONSULTA_CONFIG: Record<
  TipoConsulta,
  { label: string; corBadge: string; bgBadge: string; descricao: string }
> = {
  periodica: {
    label: 'Rotina / Periódica',
    
    corBadge: '#38bdf8',
    bgBadge: 'rgba(56, 189, 248, 0.14)',
    descricao: 'Puericultura, pediatra mensal e desenvolvimento',
  },
  emergencia: {
    label: 'Emergência / PS',
    
    corBadge: '#f87171',
    bgBadge: 'rgba(248, 113, 113, 0.16)',
    descricao: 'Pronto-Socorro, febre, sintomas agudos ou urgência',
  },
  especialista: {
    label: 'Especialista',
    
    corBadge: '#c084fc',
    bgBadge: 'rgba(192, 132, 252, 0.14)',
    descricao: 'Oftalmo, cardio, gastro, otorrino, dermato...',
  },
  retorno: {
    label: 'Retorno',
    
    corBadge: '#34d399',
    bgBadge: 'rgba(52, 211, 153, 0.14)',
    descricao: 'Reavaliação de exames ou acompanhamento pós-tratamento',
  },
}

export async function buscarConsultas(bebeId: string): Promise<RegistroConsulta[]> {
  let lista: RegistroConsulta[] = []

  try {
    const { data, error } = await supabase
      .from('consultas')
      .select('*')
      .eq('bebe_id', bebeId)
      .order('data_hora', { ascending: false })

    if (!error && data) {
      lista = data as RegistroConsulta[]
      salvarLocal(bebeId, lista)
    } else {
      lista = lerLocal(bebeId)
    }
  } catch {
    lista = lerLocal(bebeId)
  }

  // Ordena por data_hora decrescente (mais recente primeiro)
  return lista.sort((a, b) => new Date(b.data_hora).getTime() - new Date(a.data_hora).getTime())
}

export interface SalvarConsultaParams {
  id?: string
  bebe_id: string
  tipo: TipoConsulta
  titulo: string
  data_hora: string
  medico_clinica?: string | null
  motivo?: string | null
  diagnostico?: string | null
  observacoes?: string | null
  peso_kg?: number | null
  altura_cm?: number | null
  perimetro_cefalico_cm?: number | null
  documento_url?: string | null
  documento_nome?: string | null
  documento_tipo?: string | null
  documento_id?: string | null
  arquivo?: File | null
  salvarNaCurva?: boolean
  userId?: string
}

export async function salvarConsulta(params: SalvarConsultaParams): Promise<RegistroConsulta> {
  // Segunda trava (a UI já valida): medidas fora da faixa e URL de anexo
  // fora do host do Supabase não são gravadas, nem local nem no banco.
  params = {
    ...params,
    peso_kg: garantirNumeroValido(params.peso_kg, FAIXAS.pesoKg),
    altura_cm: garantirNumeroValido(params.altura_cm, FAIXAS.alturaCm),
    perimetro_cefalico_cm: garantirNumeroValido(
      params.perimetro_cefalico_cm,
      FAIXAS.perimetroCefalicoCm
    ),
  }
  if (params.documento_url && !urlDocumentoSegura(params.documento_url)) {
    throw new Error(
      'O anexo atual tem uma URL fora do armazenamento esperado. Remova o anexo e anexe o arquivo de novo.'
    )
  }
  const isUuid = (str?: string) =>
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str || '')

  const id = params.id && isUuid(params.id)
    ? params.id
    : (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : 'cons-' + Date.now())

  let docUrl = params.documento_url || null
  let docNome = params.documento_nome || null
  let docTipo = params.documento_tipo || null
  let docId = params.documento_id || null

  // 1. Se foi enviado um arquivo novo, faz upload para o Storage e registra em documentos
  if (params.arquivo) {
    try {
      const uploadRes = await uploadArquivoDocumento(params.bebe_id, params.arquivo)
      docUrl = uploadRes.url
      docNome = params.arquivo.name
      docTipo = uploadRes.contentType

      // Salva também na tabela documentos para ficar acessível na aba de Documentos
      try {
        const catDoc = params.tipo === 'emergencia' ? 'atestado' : 'relatorio'
        const novoDoc = await salvarRegistroDocumento({
          bebe_id: params.bebe_id,
          titulo: `${params.titulo} - ${params.arquivo.name.replace(/\.[^/.]+$/, '')}`,
          categoria: catDoc,
          data_documento: params.data_hora.split('T')[0],
          medico_clinica: params.medico_clinica || null,
          observacoes: `Anexo da consulta: ${params.titulo}`,
          arquivo_url: uploadRes.url,
          arquivo_path: uploadRes.path,
          arquivo_nome: params.arquivo.name,
          arquivo_tipo: docTipo,
          arquivo_tamanho: params.arquivo.size,
          registrado_por: params.userId || null,
        })
        if (novoDoc?.id) {
          docId = novoDoc.id
        }
      } catch (errDoc) {
        console.warn('Documento subiu no storage mas não foi registrado em documentos:', errDoc)
      }
    } catch (errUpload) {
      console.error('Erro no upload de arquivo da consulta:', errUpload)
      throw errUpload
    }
  }

  // 2. Se marcado para salvar na curva e foram informadas medidas
  if (params.salvarNaCurva && (params.peso_kg || params.altura_cm)) {
    try {
      await salvarMedida(
        {
          bebe_id: params.bebe_id,
          data: params.data_hora.split('T')[0],
          peso_kg: params.peso_kg || null,
          altura_cm: params.altura_cm || null,
          perimetro_cefalico_cm: params.perimetro_cefalico_cm || null,
          observacao: `Consulta: ${params.titulo}${params.medico_clinica ? ` (${params.medico_clinica})` : ''}`,
        },
        params.userId
      )
    } catch (errMedida) {
      console.warn('Erro ao replicar medição da consulta na curva:', errMedida)
    }
  }

  const registro: RegistroConsulta = {
    id,
    bebe_id: params.bebe_id,
    tipo: params.tipo,
    titulo: params.titulo.trim(),
    data_hora: params.data_hora,
    medico_clinica: params.medico_clinica?.trim() || null,
    motivo: params.motivo?.trim() || null,
    diagnostico: params.diagnostico?.trim() || null,
    observacoes: params.observacoes?.trim() || null,
    peso_kg: params.peso_kg ?? null,
    altura_cm: params.altura_cm ?? null,
    perimetro_cefalico_cm: params.perimetro_cefalico_cm ?? null,
    documento_url: docUrl,
    documento_nome: docNome,
    documento_tipo: docTipo,
    documento_id: docId,
    registrado_por: params.userId || null,
    criado_em: new Date().toISOString(),
    atualizado_em: new Date().toISOString(),
  }

  // 3. Salva localmente
  const atuais = lerLocal(params.bebe_id)
  const idx = atuais.findIndex((c) => c.id === id)
  if (idx >= 0) {
    atuais[idx] = { ...atuais[idx], ...registro }
  } else {
    atuais.unshift(registro)
  }
  salvarLocal(params.bebe_id, atuais)

  // 4. Salva no Supabase
  try {
    await supabase.from('consultas').upsert({
      id: registro.id,
      bebe_id: registro.bebe_id,
      tipo: registro.tipo,
      titulo: registro.titulo,
      data_hora: registro.data_hora,
      medico_clinica: registro.medico_clinica,
      motivo: registro.motivo,
      diagnostico: registro.diagnostico,
      observacoes: registro.observacoes,
      peso_kg: registro.peso_kg,
      altura_cm: registro.altura_cm,
      perimetro_cefalico_cm: registro.perimetro_cefalico_cm,
      documento_id: registro.documento_id,
      documento_url: registro.documento_url,
      documento_nome: registro.documento_nome,
      documento_tipo: registro.documento_tipo,
      registrado_por: registro.registrado_por,
      atualizado_em: new Date().toISOString(),
    })
  } catch (err) {
    console.warn('Tabela consultas ainda não configurada no Supabase. Salvo localmente.', err)
  }

  return registro
}

export async function excluirConsulta(id: string, bebeId: string): Promise<void> {
  // 1. Remove local
  const atuais = lerLocal(bebeId).filter((c) => c.id !== id)
  salvarLocal(bebeId, atuais)

  // 2. Remove no Supabase
  try {
    await supabase.from('consultas').delete().eq('id', id)
  } catch (err) {
    console.warn('Erro ao deletar consulta no Supabase:', err)
  }
}
