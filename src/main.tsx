import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// Auto-atualização de PWA quando nova versão é publicada
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // Recarrega suavemente com o novo bundle
    window.location.reload()
  })

  // Checa atualizações no carregamento e ao voltar para o app
  const checarAtualizacao = () => {
    navigator.serviceWorker.getRegistration().then((reg) => {
      reg?.update()
    })
  }

  window.addEventListener('load', checarAtualizacao)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      checarAtualizacao()
    }
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
