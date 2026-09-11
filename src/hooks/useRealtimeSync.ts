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

  useEffect(() => {
    if (!bebeId) return

    const canais: RealtimeChannel[] = tabelas.map(tabela => {
      const ch = supabase
        .channel(`rt-${tabela}-${bebeId}`)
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
      return ch
    })

    return () => {
      canais.forEach(ch => supabase.removeChannel(ch))
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bebeId, tabelas.join(','), userId])

  return status
}
