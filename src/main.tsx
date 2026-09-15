import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// Auto-atualização de PWA quando nova versão é publicada
if ('serviceWorker' in navigator) {
  let recarregando = false

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (recarregando) return
    // Evita recarregar se o usuário estiver preenchendo algo ou com modal aberto
    const temModalAberto = document.querySelector(
      '.modal-overlay, .doc-modal-overlay, .napper-drawer-root, .doc-modal-sheet'
    )
    if (!temModalAberto) {
      recarregando = true
      window.location.reload()
    }
  })

  // Checa atualizações no carregamento inicial
  window.addEventListener('load', () => {
    navigator.serviceWorker.getRegistration().then((reg) => {
      reg?.update()
    })
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
