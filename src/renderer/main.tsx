import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { api } from './api'
import { installCtrlAGuard } from './utils/ctrlA'
import './styles/global.css'
import './styles/looks.css'

window.addEventListener('error', (e) => void api('app:logError', `${e.message} @ ${e.filename}:${e.lineno}`).catch(() => {}))
window.addEventListener('unhandledrejection', (e) => void api('app:logError', `Promesa: ${String(e.reason)}`).catch(() => {}))
// Ctrl+A es un atajo de OBS en la iglesia: GOD'S FAM no hace nada con él (va antes que cualquier otro atajo)
installCtrlAGuard()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
