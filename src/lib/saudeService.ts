import { supabase } from './supabase'
import { alternarConclusaoLembrete, type LembreteItem } from './lembretesService'

export type MetodoTemperatura = 'axilar' | 'auricular' | 'frontal' | 'retal'
export type ViaMedicamento = 'oral' | 'nasal' | 'topica' | 'inalatoria'

export interface RegistroTemperatura {
  id: string
  bebe_id: string
  temperatura: number // ex: 37.8
  horario: string
  metodo: MetodoTemperatura
  medicamento_administrado?: string | null
  observacao?: string | null
  registrado_por?: string | null
  criado_em?: string
}

export interface RegistroMedicamento {
  id: string
  bebe_id: string
  nome: string // ex: "Paracetamol Gotas", "Vitamina D"
  dosagem: string // ex: "4 gotas", "2.5 ml"
  via: ViaMedicamento
  horario: string
  motivo?: string | null // ex: "Febre", "Cólica"
  observacao?: string | null
  registrado_por?: string | null
  criado_em?: string
}

export type StatusTemperatura = 'normal' | 'febril' | 'febre' | 'febre_alta'

export function classificarTemperatura(temp: number): {
  status: StatusTemperatura
  label: string
  cor: string
  bg: string
  borda: string
  descricao: string
} {
  if (temp < 37.3) {
    return {
      status: 'normal',
      label: 'Normal',
      cor: '#34d399',
      bg: 'rgba(52, 211, 153, 0.12)',
      borda: 'rgba(52, 211, 153, 0.35)',
      descricao: 'Temperatura corporal normal e segura',
    }
  }
  if (temp < 37.8) {
    return {
      status: 'febril',
      label: 'Estado Febril',
      cor: '#fbbf24',
      bg: 'rgba(251, 191, 36, 0.14)',
      borda: 'rgba(251, 191, 36, 0.4)',
      descricao: 'Febrícula / ligeiramente aquecida(o). Mantenha hidratação e monitore.',
    }
  }
  if (temp < 39.0) {
    return {
      status: 'febre',
      label: 'Febre',
      cor: '#f97316',
      bg: 'rgba(249, 115, 22, 0.14)',
      borda: 'rgba(249, 115, 22, 0.4)',
      descricao: 'Febre detectada. Se Mariana estiver desconfortável, avalie o antitérmico.',
    }
  }
  return {
    status: 'febre_alta',
    label: 'Febre Alta',
    cor: '#ef4444',
    bg: 'rgba(239, 68, 68, 0.18)',
    borda: 'rgba(239, 68, 68, 0.45)',
    descricao: 'Febre alta. Monitore com rigor e contate o pediatra se persistir.',
  }
}

// ---------------------------------------------------------------------------
// CACHE LOCAL (Garante funcionamento offline e fallback se tabela não existir)
// ---------------------------------------------------------------------------
const STORAGE_TEMP_PREFIX = 'mariana_temperaturas_'
const STORAGE_MED_PREFIX = 'mariana_medicamentos_'

function lerLocal<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

function salvarLocal<T>(key: string, lista: T[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(lista))
  } catch (e) {
    console.error('Erro ao salvar localmente:', e)
  }
}

// ---------------------------------------------------------------------------
// TEMPERATURAS
// ---------------------------------------------------------------------------
export async function buscarTemperaturas(bebeId: string): Promise<RegistroTemperatura[]> {
  const localKey = STORAGE_TEMP_PREFIX + bebeId
  let lista: RegistroTemperatura[] = []

  try {
    const { data, error } = await supabase
      .from('temperaturas')
      .select('*')
      .eq('bebe_id', bebeId)
      .order('horario', { ascending: false })

    if (!error && data) {
      lista = data as RegistroTemperatura[]
      salvarLocal(localKey, lista)
    } else {
      lista = lerLocal<RegistroTemperatura>(localKey)
    }
  } catch {
    lista = lerLocal<RegistroTemperatura>(localKey)
  }

  return lista.sort((a, b) => new Date(b.horario).getTime() - new Date(a.horario).getTime())
}

export async function salvarTemperatura(params: {
  bebe_id: string
  temperatura: number
  horario: string
  metodo: MetodoTemperatura
  medicamento_administrado?: string | null
  observacao?: string | null
  userId?: string
}): Promise<RegistroTemperatura> {
  const localKey = STORAGE_TEMP_PREFIX + params.bebe_id
  const id = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : 'temp-' + Date.now()

  const novoRegistro: RegistroTemperatura = {
    id,
    bebe_id: params.bebe_id,
    temperatura: params.temperatura,
    horario: params.horario,
    metodo: params.metodo,
    medicamento_administrado: params.medicamento_administrado || null,
    observacao: params.observacao || null,
    registrado_por: params.userId || null,
    criado_em: new Date().toISOString(),
  }

  // Atualiza cache local imediatamente
  const listaLocal = lerLocal<RegistroTemperatura>(localKey)
  salvarLocal(localKey, [novoRegistro, ...listaLocal])

  // Tenta persistir no Supabase (se tabela temperaturas existir)
  try {
    await supabase.from('temperaturas').insert(novoRegistro)
  } catch (e) {
    console.warn('Tabela temperaturas ainda não criada no Supabase, mantido em cache local', e)
  }

  return novoRegistro
}

export async function excluirTemperatura(id: string, bebeId: string): Promise<void> {
  const localKey = STORAGE_TEMP_PREFIX + bebeId
  const lista = lerLocal<RegistroTemperatura>(localKey).filter((x) => x.id !== id)
  salvarLocal(localKey, lista)

  try {
    await supabase.from('temperaturas').delete().eq('id', id)
  } catch {
    /* ignore */
  }
}

// ---------------------------------------------------------------------------
// MEDICAMENTOS
// ---------------------------------------------------------------------------
export async function buscarMedicamentos(bebeId: string): Promise<RegistroMedicamento[]> {
  const localKey = STORAGE_MED_PREFIX + bebeId
  let lista: RegistroMedicamento[] = []

  try {
    const { data, error } = await supabase
      .from('medicamentos')
      .select('*')
      .eq('bebe_id', bebeId)
      .order('horario', { ascending: false })

    if (!error && data) {
      lista = data as RegistroMedicamento[]
      salvarLocal(localKey, lista)
    } else {
      lista = lerLocal<RegistroMedicamento>(localKey)
    }
  } catch {
    lista = lerLocal<RegistroMedicamento>(localKey)
  }

  return lista.sort((a, b) => new Date(b.horario).getTime() - new Date(a.horario).getTime())
}

export async function salvarMedicamento(params: {
  bebe_id: string
  nome: string
  dosagem: string
  via: ViaMedicamento
  horario: string
  motivo?: string | null
  observacao?: string | null
  userId?: string
  usuarioNome?: string
  agendarProximaDoseEmHoras?: number | null // ex: 6 (daqui a 6 horas) ou 24 (todo dia)
  recorrenciaLembrete?: 'nenhuma' | 'diaria'
}): Promise<RegistroMedicamento> {
  const localKey = STORAGE_MED_PREFIX + params.bebe_id
  const id = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : 'med-' + Date.now()

  const novoRegistro: RegistroMedicamento = {
    id,
    bebe_id: params.bebe_id,
    nome: params.nome.trim(),
    dosagem: params.dosagem.trim(),
    via: params.via,
    horario: params.horario,
    motivo: params.motivo || null,
    observacao: params.observacao || null,
    registrado_por: params.userId || null,
    criado_em: new Date().toISOString(),
  }

  // 1. Salva localmente
  const listaLocal = lerLocal<RegistroMedicamento>(localKey)
  salvarLocal(localKey, [novoRegistro, ...listaLocal])

  // 2. Persiste na tabela medicamentos (se existir)
  try {
    await supabase.from('medicamentos').insert(novoRegistro)
  } catch (e) {
    console.warn('Tabela medicamentos ainda não criada no Supabase, mantido em cache local', e)
  }

  // 3. SINCRONIZAÇÃO COM LEMBRETES:
  // Se existir um lembrete pendente para este mesmo medicamento (ex: Vitamina D, Paracetamol),
  // marca como concluído automaticamente para evitar que outro responsável dê dose duplicada!
  try {
    const nomeLimpo = params.nome.toLowerCase().trim()
    const { data: lembretesExistentes } = await supabase
      .from('lembretes')
      .select('*')
      .eq('bebe_id', params.bebe_id)
      .eq('ativo', true)

    if (lembretesExistentes && lembretesExistentes.length > 0) {
      const pad = (n: number) => String(n).padStart(2, '0')
      const dHoje = new Date()
      const hojeKey = `${dHoje.getFullYear()}-${pad(dHoje.getMonth() + 1)}-${pad(dHoje.getDate())}`

      for (const l of lembretesExistentes as LembreteItem[]) {
        const tit = l.titulo.toLowerCase()
        if (tit.includes(nomeLimpo) || nomeLimpo.includes(tit)) {
          // Encontrou lembrete correspondente! Marca como feito no Supabase
          await alternarConclusaoLembrete({
            lembrete: l,
            marcarComoFeito: true,
            usuarioNome: params.usuarioNome || 'Responsável',
            usuarioId: params.userId,
            hojeKey,
          })
        }
      }
    }
  } catch (err) {
    console.warn('Aviso: não foi possível marcar lembrete existente:', err)
  }

  // 4. Se o usuário solicitou agendamento da próxima dose, cria novo lembrete compartilhado no Supabase!
  if (params.agendarProximaDoseEmHoras && params.agendarProximaDoseEmHoras > 0) {
    try {
      const dataProximaDose = new Date(new Date(params.horario).getTime() + params.agendarProximaDoseEmHoras * 3600_000)
      const ehDiario = params.recorrenciaLembrete === 'diaria' || params.agendarProximaDoseEmHoras === 24

      await supabase.from('lembretes').insert({
        bebe_id: params.bebe_id,
        titulo: `${params.nome.trim()} (${params.dosagem.trim()})`,
        descricao: params.motivo ? `Dose agendada • Motivo: ${params.motivo}` : 'Próxima dose agendada',
        data_hora: dataProximaDose.toISOString(),
        recorrencia: ehDiario ? 'diaria' : 'nenhuma',
        ativo: true,
        registrado_por: params.userId || null,
      })
    } catch (err) {
      console.warn('Erro ao agendar lembrete da próxima dose:', err)
    }
  }

  return novoRegistro
}

export async function excluirMedicamento(id: string, bebeId: string): Promise<void> {
  const localKey = STORAGE_MED_PREFIX + bebeId
  const lista = lerLocal<RegistroMedicamento>(localKey).filter((x) => x.id !== id)
  salvarLocal(localKey, lista)

  try {
    await supabase.from('medicamentos').delete().eq('id', id)
  } catch {
    /* ignore */
  }
}
