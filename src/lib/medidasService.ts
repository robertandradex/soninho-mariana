import { supabase } from './supabase'
import type { Bebe } from '../types'
import { FAIXAS, garantirNumeroValido } from '../utils/validacao'

export interface RegistroMedida {
  id: string
  bebe_id: string
  data: string // YYYY-MM-DD
  peso_kg?: number | null
  altura_cm?: number | null
  perimetro_cefalico_cm?: number | null
  observacao?: string | null
  registrado_por?: string | null
  criado_em?: string
}

const STORAGE_PREFIX = 'mariana_medidas_'

function lerLocal(bebeId: string): RegistroMedida[] {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + bebeId)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

function salvarLocal(bebeId: string, lista: RegistroMedida[]): void {
  try {
    localStorage.setItem(STORAGE_PREFIX + bebeId, JSON.stringify(lista))
  } catch (e) {
    console.error('Erro ao salvar medidas no localStorage', e)
  }
}

export async function buscarMedidas(bebeId: string, bebeAtivo?: Bebe | null): Promise<RegistroMedida[]> {
  let lista: RegistroMedida[] = []

  try {
    const { data, error } = await supabase
      .from('medidas')
      .select('*')
      .eq('bebe_id', bebeId)
      .order('data', { ascending: true })

    if (!error && data && data.length > 0) {
      lista = data
      salvarLocal(bebeId, lista)
    } else {
      lista = lerLocal(bebeId)
    }
  } catch {
    lista = lerLocal(bebeId)
  }

  // Se o bebê tiver dados de nascimento e não constar na lista, injeta a medida de nascimento
  if (bebeAtivo && bebeAtivo.data_nascimento) {
    const temNascimento = lista.some(
      (m) => m.data === bebeAtivo.data_nascimento || m.id === 'medida-nascimento'
    )
    if (!temNascimento && (bebeAtivo.peso_kg || bebeAtivo.altura_cm)) {
      const medidaNascimento: RegistroMedida = {
        id: 'medida-nascimento',
        bebe_id: bebeId,
        data: bebeAtivo.data_nascimento,
        peso_kg: bebeAtivo.peso_kg ?? 3.5,
        altura_cm: bebeAtivo.altura_cm ?? 50.0,
        observacao: 'Medidas ao nascer (maternidade)',
        criado_em: new Date(bebeAtivo.data_nascimento).toISOString(),
      }
      lista.unshift(medidaNascimento)
    }
  }

  // Ordena por data crescente
  return lista.sort((a, b) => new Date(a.data).getTime() - new Date(b.data).getTime())
}

const isUuid = (str?: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str || '')

export async function salvarMedida(
  dados: Omit<RegistroMedida, 'id'> & { id?: string },
  userId?: string
): Promise<RegistroMedida> {
  // Rejeita antes de gravar local ou no Supabase (a UI já valida; isto é a
  // segunda trava para qualquer outro chamador).
  dados = {
    ...dados,
    peso_kg: garantirNumeroValido(dados.peso_kg, FAIXAS.pesoKg),
    altura_cm: garantirNumeroValido(dados.altura_cm, FAIXAS.alturaCm),
    perimetro_cefalico_cm: garantirNumeroValido(
      dados.perimetro_cefalico_cm,
      FAIXAS.perimetroCefalicoCm
    ),
  }
  const ehNascimento = dados.id === 'medida-nascimento'
  const id = (dados.id && isUuid(dados.id))
    ? dados.id
    : (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : 'med-' + Date.now())

  const nova: RegistroMedida = {
    ...dados,
    id,
    criado_em: dados.criado_em || new Date().toISOString(),
  }

  // 1. Salva localmente primeiro para resposta instantânea
  let atuais = lerLocal(dados.bebe_id)
  if (ehNascimento) {
    atuais = atuais.filter((m) => m.id !== 'medida-nascimento')
  }

  const idx = atuais.findIndex((m) => m.id === id)
  if (idx >= 0) {
    atuais[idx] = nova
  } else {
    atuais.push(nova)
  }
  salvarLocal(dados.bebe_id, atuais)

  // 2. Tenta sincronizar com o Supabase
  try {
    if (isUuid(nova.id)) {
      await supabase.from('medidas').upsert({
        id: nova.id,
        bebe_id: nova.bebe_id,
        data: nova.data,
        peso_kg: nova.peso_kg,
        altura_cm: nova.altura_cm,
        perimetro_cefalico_cm: nova.perimetro_cefalico_cm,
        observacao: nova.observacao,
        registrado_por: userId || null,
      })
    }

    // Sincroniza também na tabela bebes para manter perfil sempre com a medida mais recente
    if (nova.peso_kg || nova.altura_cm) {
      await supabase
        .from('bebes')
        .update({
          ...(nova.peso_kg ? { peso_kg: nova.peso_kg } : {}),
          ...(nova.altura_cm ? { altura_cm: nova.altura_cm } : {}),
        })
        .eq('id', nova.bebe_id)
    }
  } catch (err) {
    console.warn('Tabela medidas não disponível no Supabase ainda. Dados salvos localmente.', err)
  }

  return nova
}

export async function excluirMedida(id: string, bebeId: string): Promise<void> {
  // 1. Remove local
  const atuais = lerLocal(bebeId).filter((m) => m.id !== id)
  salvarLocal(bebeId, atuais)

  // 2. Remove no Supabase se possível
  if (isUuid(id)) {
    try {
      await supabase.from('medidas').delete().eq('id', id)
    } catch (err) {
      console.warn('Erro ao deletar no Supabase:', err)
    }
  }
}
