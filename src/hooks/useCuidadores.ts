import { useState, useEffect, useCallback, useMemo } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { useBebe } from '../contexts/BebeContext'

export interface Cuidador {
  id: string
  nome: string
  papel?: 'mae' | 'pai' | 'outro' | string | null
}

export interface InfoAutor {
  id?: string | null
  nome: string
  papel?: string | null
  ehVoce: boolean
  textoBadge: string
}

const STORAGE_PREFIX = 'mariana_cuidadores_'

function lerCacheLocal(bebeId: string): Record<string, Cuidador> {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + bebeId)
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

function salvarCacheLocal(bebeId: string, mapa: Record<string, Cuidador>): void {
  try {
    localStorage.setItem(STORAGE_PREFIX + bebeId, JSON.stringify(mapa))
  } catch (err) {
    console.error('Erro ao salvar cuidadores no cache local', err)
  }
}

export function useCuidadores(bebeIdParam?: string) {
  const { user, perfil } = useAuth()
  const { bebeAtivo } = useBebe()
  const bebeId = bebeIdParam || bebeAtivo?.id

  const [cuidadores, setCuidadores] = useState<Record<string, Cuidador>>(() => {
    if (!bebeId) return {}
    return lerCacheLocal(bebeId)
  })

  const carregarCuidadores = useCallback(async () => {
    if (!bebeId) return

    const mapaAtual = { ...lerCacheLocal(bebeId) }

    // Registra o usuário atual imediatamente se logado
    if (user && perfil) {
      mapaAtual[user.id] = {
        id: user.id,
        nome: perfil.nome || 'Você',
        papel: 'outro',
      }
    }

    try {
      // 1. Tenta RPC (se criada no Supabase)
      const { data: rpcData, error: rpcErr } = await supabase.rpc('obter_cuidadores_bebe', {
        p_bebe_id: bebeId,
      })

      if (!rpcErr && rpcData && Array.isArray(rpcData)) {
        rpcData.forEach((c: { usuario_id: string; nome: string; papel?: string }) => {
          mapaAtual[c.usuario_id] = {
            id: c.usuario_id,
            nome: c.nome,
            papel: c.papel,
          }
        })
      } else {
        // 2. Tenta consulta direta em usuario_bebe com join em usuarios
        const { data: ubData } = await supabase
          .from('usuario_bebe')
          .select('usuario_id, papel, usuarios(id, nome)')
          .eq('bebe_id', bebeId)

        if (ubData && ubData.length > 0) {
          ubData.forEach((row: any) => {
            const u = row.usuarios
            const uId = row.usuario_id
            if (u && u.nome) {
              mapaAtual[uId] = {
                id: uId,
                nome: u.nome,
                papel: row.papel,
              }
            } else if (uId) {
              mapaAtual[uId] = {
                id: uId,
                nome: mapaAtual[uId]?.nome || 'Cuidador',
                papel: row.papel,
              }
            }
          })
        }
      }
    } catch (e) {
      console.warn('Não foi possível sincronizar cuidadores remotos:', e)
    }

    setCuidadores(mapaAtual)
    salvarCacheLocal(bebeId, mapaAtual)
  }, [bebeId, user, perfil])

  useEffect(() => {
    carregarCuidadores()
  }, [carregarCuidadores])

  /**
   * Converte o ID `registrado_por` em informações legíveis e amigáveis de autor
   */
  const obterInfoAutor = useCallback(
    (registradoPorId?: string | null): InfoAutor => {
      if (!registradoPorId) {
        return {
          id: null,
          nome: 'Desconhecido',
          ehVoce: false,
          textoBadge: '',
        }
      }

      const ehVoce = Boolean(user && registradoPorId === user.id)

      if (ehVoce) {
        const meuNome = perfil?.nome || 'Você'
        return {
          id: registradoPorId,
          nome: meuNome,
          papel: cuidadores[registradoPorId]?.papel ?? null,
          ehVoce: true,
          textoBadge: 'Você',
        }
      }

      // Procura no mapa de co-responsáveis do bebê
      const cuidador = cuidadores[registradoPorId]
      if (cuidador && cuidador.nome) {
        const papelStr =
          cuidador.papel === 'mae'
            ? 'Mãe'
            : cuidador.papel === 'pai'
            ? 'Pai'
            : ''

        const textoBadge = papelStr ? `${cuidador.nome} (${papelStr})` : cuidador.nome

        return {
          id: registradoPorId,
          nome: cuidador.nome,
          papel: cuidador.papel,
          ehVoce: false,
          textoBadge,
        }
      }

      // Se ainda não temos o nome da outra pessoa cadastrado, dá um fallback inteligente
      return {
        id: registradoPorId,
        nome: 'Parceiro(a)',
        ehVoce: false,
        textoBadge: 'Parceiro(a)',
      }
    },
    [user, perfil, cuidadores]
  )

  return useMemo(
    () => ({
      cuidadores,
      obterInfoAutor,
      recarregarCuidadores: carregarCuidadores,
    }),
    [cuidadores, obterInfoAutor, carregarCuidadores]
  )
}
