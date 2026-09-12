/// <reference lib="webworker" />
import { cleanupOutdatedCaches, precacheAndRoute } from 'workbox-precaching'
import { clientsClaim, skipWaiting } from 'workbox-core'
import { registerRoute } from 'workbox-routing'
import { NetworkFirst, CacheFirst } from 'workbox-strategies'

declare const self: ServiceWorkerGlobalScope

// ── Workbox precache (injetado pelo VitePWA) ──────────────────
precacheAndRoute(self.__WB_MANIFEST)
cleanupOutdatedCaches()
clientsClaim()
skipWaiting()

// ── Cache runtime: Supabase REST (NetworkFirst, 1h) ───────────
registerRoute(
  ({ url }) => url.hostname.includes('supabase.co') && url.pathname.includes('/rest/'),
  new NetworkFirst({
    cacheName: 'supabase-api',
    networkTimeoutSeconds: 5,
    plugins: [{ cacheWillUpdate: async ({ response }) => response?.status === 200 ? response : null }],
  })
)

// ── Cache runtime: Google Fonts (CacheFirst) ──────────────────
registerRoute(
  ({ url }) => url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com',
  new CacheFirst({ cacheName: 'google-fonts', plugins: [] })
)

// ── Push Notifications ────────────────────────────────────────
self.addEventListener('push', (event) => {
  if (!event.data) return

  let payload: {
    titulo?: string
    corpo?: string
    tag?: string
    url?: string
    emoji?: string
    actions?: { action: string; title: string }[]
  } = {}

  try {
    payload = event.data.json()
  } catch {
    payload = { titulo: 'Soninho da Mariana', corpo: event.data.text() }
  }

  const titulo  = payload.titulo ?? 'Soninho da Mariana 🌙'
  const corpo   = payload.corpo  ?? ''
  const tag     = payload.tag    ?? 'geral'
  const url     = payload.url    ?? '/'

  event.waitUntil(
    self.registration.showNotification(titulo, {
      body:  corpo,
      icon:  '/icon-192.png',
      badge: '/icon-192.png',
      tag,
      renotify: true,
      data: { url },
      actions: payload.actions ?? [],
    } as NotificationOptions)
  )
})

// ── Clique na notificação ─────────────────────────────────────
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = (event.notification.data as { url?: string })?.url ?? '/'

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      // Foca uma janela existente se possível
      for (const client of clients) {
        if ('navigate' in client) {
          void (client as WindowClient).navigate(url)
          void client.focus()
          return
        }
      }
      return self.clients.openWindow(url)
    })
  )
})

// ── Subscription change ───────────────────────────────────────
self.addEventListener('pushsubscriptionchange', (event) => {
  // Re-subscribe automaticamente se a subscrição expirar
  const evt = event as PushSubscriptionChangeEvent
  event.waitUntil(
    self.registration.pushManager.subscribe(
      evt.oldSubscription?.options ?? { userVisibleOnly: true }
    ).catch(() => { /* silencioso */ })
  )
})
