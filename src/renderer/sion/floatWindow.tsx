/**
 * Página de la esfera flotante (ventana transparente encima de todo, ver src/main/sion/floatHost.ts).
 * No tiene acceso a nada de GOD'S FAM: solo recibe el estado del asistente que manda la ventana principal
 * y pinta la misma esfera, línea del borde y tinte.
 */
import { createRoot } from 'react-dom/client'
import { useSyncExternalStore } from 'react'
import './sion.css'
import { SionOrb } from './SionOrb'
import { SionAura } from './SionAura'
import { setSion, type SionStatus } from './store'
import { ASSISTANTS, type AssistantId } from '@shared/sion/assistants'

interface FloatState {
  status: SionStatus
  text: string
  level: number
  voice: number | null
  assistant: string
  size: number
  position: string
  posX: number
  posY: number
  tint: number
}

let cfg: FloatState | null = null
let voice: number | null = null
// destello al aparecer: la ventana estaba escondida al despertar, así que se repite cuando ya se ve
let flash = 0
let lastStatus = 'off'
const AWAKE = new Set(['waking', 'listening'])
const bumpFlash = (): void => {
  flash++
  subs.forEach((f) => f())
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && AWAKE.has(lastStatus)) requestAnimationFrame(() => requestAnimationFrame(bumpFlash))
})
const subs = new Set<() => void>()
const getVoice = (): number | null => voice

window.sionHost.onCommand((raw) => {
  const c = raw as { cmd?: string } & FloatState
  if (c.cmd !== 'state') return
  voice = c.voice
  const woke = AWAKE.has(c.status) && !AWAKE.has(lastStatus) && lastStatus !== 'processing' && lastStatus !== 'executing' && lastStatus !== 'speaking'
  lastStatus = c.status
  if (woke && document.visibilityState === 'visible') requestAnimationFrame(bumpFlash)
  setSion({ status: c.status, text: c.text, level: c.level })
  const changed = !cfg || cfg.assistant !== c.assistant || cfg.size !== c.size || cfg.position !== c.position || cfg.posX !== c.posX || cfg.posY !== c.posY || cfg.tint !== c.tint
  cfg = c
  if (changed) subs.forEach((f) => f())
})

function Float(): JSX.Element | null {
  const c = useSyncExternalStore(
    (f) => (subs.add(f), () => void subs.delete(f)),
    () => cfg
  )
  const n = useSyncExternalStore(
    (f) => (subs.add(f), () => void subs.delete(f)),
    () => flash
  )
  if (!c) return null
  const id = (c.assistant in ASSISTANTS ? c.assistant : 'sion') as AssistantId
  return (
    <>
      <SionAura assistant={id} flash={n} tint={c.tint} />
      <SionOrb assistant={id} size={c.size} position={c.position} posX={c.posX} posY={c.posY} voice={getVoice} />
    </>
  )
}

createRoot(document.getElementById('root')!).render(<Float />)
