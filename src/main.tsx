import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './remodelagem.css'
import './tesoura.css'
import App from './App.tsx'

// Auto-atualização de PWA (sem reloads forçados que interrompem o usuário)
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .getRegistration()
      .then((reg) => reg?.update())
      .catch(() => {
        /* silencioso (ex.: navegação privada no Safari) */
      })
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
