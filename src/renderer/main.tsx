import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { api } from './api'
import './styles/global.css'
import './styles/looks.css'

window.addEventListener('error', (e) => void api('app:logError', `${e.message} @ ${e.filename}:${e.lineno}`).catch(() => {}))
window.addEventListener('unhandledrejection', (e) => void api('app:logError', `Promesa: ${String(e.reason)}`).catch(() => {}))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
