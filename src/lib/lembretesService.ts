import { supabase } from './supabase'

export interface LembreteItem {
  id: string
  bebe_id: string
  titulo: string
  descricao?: string | null
  data_hora: string
  recorrencia: 'nenhuma' | 'diaria' | 'semanal' | 'mensal'
  ativo: boolean
  registrado_por?: string
  criado_em?: string
  ultima_conclusao?: string | null
  concluido_por_nome?: string | null
  concluido_por?: string | null
}

export interface InfoConclusao {
  concluidoHoje: boolean
  horarioIso?: string
  horaFormatada?: string
  concluidoPorNome?: string
}

// Regex para capturar metadata de conclusão persistida em descricao
// Formato: [CONCLUIDO:2026-10-30T10:15:00.000Z:NomeUsuario:userId]
const REGEX_META_CONCLUSAO = /\[CONCLUIDO:([0-9T:.Z+-]+):([^:\]]*):?([^:\]]*)\]/

/**
 * Converte data ISO para 'YYYY-MM-DD' no fuso horário LOCAL do dispositivo
 */
export function toLocalDateKey(d: Date | string): string {
  const dataObj = typeof d === 'string' ? new Date(d) : d
  if (isNaN(dataObj.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${dataObj.getFullYear()}-${pad(dataObj.getMonth() + 1)}-${pad(dataObj.getDate())}`
}

/**
 * Formata um ISO para horário local HH:mm
 */
export function formatarHoraLocal(iso?: string | null): string {
  if (!iso) return ''
  try {
    const d = new Date(iso)
    if (isNaN(d.getTime())) return ''
    return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', hour12: false })
  } catch {
    return ''
  }
}

/**
 * Remove qualquer tag de metadata interna da descrição para exibição amigável ao usuário
 */
export function limparDescricaoLembrete(descricao?: string | null): string {
  if (!descricao) return ''
  return descricao.replace(REGEX_META_CONCLUSAO, '').trim()
}

/**
 * Extrai a informação de conclusão do lembrete (avaliando se foi feito no dia atual)
 */
export function extrairInfoConclusao(lembrete: LembreteItem, hojeKey: string): InfoConclusao {
  // 1. Prioridade para a coluna nativa ultima_conclusao, se preenchida
  if (lembrete.ultima_conclusao) {
    const dataConclusaoKey = toLocalDateKey(lembrete.ultima_conclusao)
    if (dataConclusaoKey === hojeKey) {
      return {
        concluidoHoje: true,
        horarioIso: lembrete.ultima_conclusao,
        horaFormatada: formatarHoraLocal(lembrete.ultima_conclusao),
        concluidoPorNome: lembrete.concluido_por_nome || undefined,
      }
    }
  }

  // 2. Fallback para tag embutida na coluna descricao
  if (lembrete.descricao) {
    const match = lembrete.descricao.match(REGEX_META_CONCLUSAO)
    if (match) {
      const [, iso, nome] = match
      const dataConclusaoKey = toLocalDateKey(iso)
      if (dataConclusaoKey === hojeKey) {
        return {
          concluidoHoje: true,
          horarioIso: iso,
          horaFormatada: formatarHoraLocal(iso),
          concluidoPorNome: nome ? nome.trim() : undefined,
        }
      }
    }
  }

  return { concluidoHoje: false }
}

const STORAGE_DATAS_KEY = 'mariana_lembretes_datas_conclusao'

function salvarCacheLocal(id: string, feitoHoje: boolean, hojeKey: string) {
  try {
    const raw = localStorage.getItem(STORAGE_DATAS_KEY)
    const map: Record<string, string> = raw ? JSON.parse(raw) : {}
    if (feitoHoje) {
      map[id] = hojeKey
    } else {
      delete map[id]
    }
    localStorage.setItem(STORAGE_DATAS_KEY, JSON.stringify(map))
  } catch {
    /* ignore */
  }
}

/**
 * Alterna a conclusão do lembrete, salvando no Supabase em tempo real.
 * Dispara automaticamente evento Realtime para os outros co-responsáveis!
 */
export async function alternarConclusaoLembrete(params: {
  lembrete: LembreteItem
  marcarComoFeito: boolean
  usuarioNome: string
  usuarioId?: string
  hojeKey: string
}): Promise<boolean> {
  const { lembrete, marcarComoFeito, usuarioNome, usuarioId, hojeKey } = params
  const cleanDesc = limparDescricaoLembrete(lembrete.descricao)

  salvarCacheLocal(lembrete.id, marcarComoFeito, hojeKey)

  const agoraIso = new Date().toISOString()
  let novaDescricao = cleanDesc
  if (marcarComoFeito) {
    const tag = `[CONCLUIDO:${agoraIso}:${usuarioNome || 'Responsável'}:${usuarioId || ''}]`
    novaDescricao = cleanDesc ? `${cleanDesc}\n${tag}` : tag
  }

  const payloadCompleto: Record<string, unknown> = {
    ultima_conclusao: marcarComoFeito ? agoraIso : null,
    concluido_por_nome: marcarComoFeito ? (usuarioNome || 'Responsável') : null,
    concluido_por: marcarComoFeito ? (usuarioId || null) : null,
    descricao: novaDescricao || null,
  }

  try {
    // 1. Tenta atualizar com as colunas nativas + descricao
    let { error } = await supabase
      .from('lembretes')
      .update(payloadCompleto)
      .eq('id', lembrete.id)

    // 2. Se a coluna ultima_conclusao ainda não existir no Postgres (código 42703),
    // atualiza apenas a coluna descricao com a metadata para garantir sincronia imediata!
    if (error && (error.code === '42703' || error.message?.includes('column'))) {
      const res = await supabase
        .from('lembretes')
        .update({
          descricao: novaDescricao || null,
        })
        .eq('id', lembrete.id)
      error = res.error
    }

    if (error) {
      console.error('Erro ao atualizar status de conclusão do lembrete no Supabase:', error)
      return false
    }

    return true
  } catch (err) {
    console.error('Falha de rede ao sincronizar conclusão do lembrete:', err)
    return false
  }
}
