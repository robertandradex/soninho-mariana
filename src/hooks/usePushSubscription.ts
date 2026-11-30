import { useCallback, useEffect, useRef } from 'react'
import { supabase } from '../lib/supabase'

const VAPID_PUBLIC_KEY = (import.meta.env.VITE_VAPID_PUBLIC_KEY as string) || 'BP8OiaPFURTU3fchslLw_uEXs7OanqqXYmUqLie-lCBH6BsEkzY0JZUIpftyEEFgC5vxFwHuCCzxtOrQZCEYKxE'

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = window.atob(base64)
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)))
}

interface UsePushSubscriptionOptions {
  bebeId: string | undefined
  userId: string | undefined
}

function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported'
  }
  return Notification.permission
}

export function usePushSubscription({ bebeId, userId }: UsePushSubscriptionOptions) {
  const tentouRef = useRef(false)

  const subscrever = useCallback(async () => {
    if (!bebeId || !userId || !VAPID_PUBLIC_KEY) return
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return
    if (getNotificationPermission() !== 'granted') return
    if (tentouRef.current) return
    tentouRef.current = true

    try {
      const reg = await navigator.serviceWorker.ready
      const existente = await reg.pushManager.getSubscription()

      // Se já tem subscrição ativa, apenas garante que está salva no banco
      const sub = existente ?? await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) as unknown as BufferSource,
      })

      const json = sub.toJSON()
      if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) return

      await supabase.from('push_subscriptions').upsert({
        usuario_id: userId,
        bebe_id:    bebeId,
        endpoint:   json.endpoint,
        p256dh:     json.keys.p256dh,
        auth:       json.keys.auth,
        ativo:      true,
      }, { onConflict: 'usuario_id,endpoint' })
    } catch (err) {
      console.warn('[push] Falha ao subscrever:', err)
      tentouRef.current = false
    }
  }, [bebeId, userId])

  // Subscreve automaticamente quando permissão é concedida
  useEffect(() => {
    if (getNotificationPermission() === 'granted') {
      subscrever()
    }
  }, [subscrever])

  return { subscrever }
}
