import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      // Modo injectManifest: usa nosso sw.ts customizado
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      injectRegister: 'auto',
      registerType: 'autoUpdate',

      // Mantém precache enxuto para não competir por banda na abertura no iOS Safari
      includeAssets: [],

      manifest: {
        name: 'Soninho da Mariana',
        short_name: 'Soninho',
        description: 'Rastreamento e previsão de sono para bebês',
        theme_color: '#0a0a14',
        background_color: '#0a0a14',
        display: 'standalone',
        orientation: 'portrait',
        scope: '/',
        start_url: '/',
        lang: 'pt-BR',
        categories: ['health', 'lifestyle'],
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png', purpose: 'any' },
        ],
      },

      injectManifest: {
        // Evita pré-cachear index.html, páginas lazy e PNGs grandes no install (iOS)
        globPatterns: ['favicon.svg', 'icon-192.png'],
      },

      devOptions: {
        enabled: false,
      },
    }),
  ],
})
