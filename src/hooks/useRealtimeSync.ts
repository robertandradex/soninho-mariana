import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { RealtimeChannel } from '@supabase/supabase-js'

export type StatusConexao = 'conectando' | 'conectado' | 'erro'

/**
 * Assina mudanças em tabelas do Supabase Realtime filtradas por bebe_id.
 * Chama `onChange` em qualquer INSERT / UPDATE / DELETE.
 *
 * Se outra pessoa fizer a mudança (registrado_por != userId),
 * chama `onOutroUsuario` com o nome da tabela que mudou.
 *
 * @returns status da conexão para exibir indicador na UI
 */
export function useRealtimeSync(params: {
  bebeId: string | undefined
  tabelas: string[]
  userId?: string
  onChange: () => void
  onOutroUsuario?: (tabela: string) => void
}): StatusConexao {
  const { bebeId, tabelas, userId, onChange, onOutroUsuario } = params
  const onChangeRef      = useRef(onChange)
  const onOutroRef       = useRef(onOutroUsuario)
  const [status, setStatus] = useState<StatusConexao>('conectando')

  useEffect(() => { onChangeRef.current = onChange },      [onChange])
  useEffect(() => { onOutroRef.current  = onOutroUsuario }, [onOutroUsuario])

  const instanceId = useRef(Math.random().toString(36).slice(2, 9)).current

  useEffect(() => {
    if (!bebeId) return

    const canais: RealtimeChannel[] = []
    try {
      tabelas.forEach(tabela => {
        const ch = supabase
          .channel(`rt-${tabela}-${bebeId}-${instanceId}`)
          .on(
            'postgres_changes',
            {
              event: '*',
              schema: 'public',
              table: tabela,
              filter: `bebe_id=eq.${bebeId}`,
            },
            (payload) => {
              onChangeRef.current()
              // Detecta se foi outro usuário
              const registradoPor = (payload.new as Record<string, unknown>)?.registrado_por
                ?? (payload.old as Record<string, unknown>)?.registrado_por
              if (userId && registradoPor && registradoPor !== userId) {
                onOutroRef.current?.(tabela)
              }
            }
          )
          .subscribe((s) => {
            if (s === 'SUBSCRIBED') setStatus('conectado')
            if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') setStatus('erro')
          })
        canais.push(ch)
      })
    } catch (err) {
      console.warn('Aviso: falha ao inicializar canal realtime:', err)
    }

    return () => {
      canais.forEach(ch => {
        try {
          supabase.removeChannel(ch)
        } catch {
          /* ignore */
        }
      })
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bebeId, tabelas.join(','), userId])

  return status
}
