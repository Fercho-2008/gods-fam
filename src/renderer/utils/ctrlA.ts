/**
 * Ctrl+A no hace nada en GOD'S FAM (petición del usuario, 27-12-2026): en la iglesia es un atajo de OBS.
 * Ni selecciona todo ni escribe nada. Si la Ctrl se suelta un instante antes que la A, esa «a» tampoco se escribe
 * (antes llegaba como una letra suelta y la Biblia saltaba a Amós, el primer libro que empieza por «a»).
 * Solo en el editor de la letra de las canciones (un cuadro de varias líneas) sigue seleccionando todo el texto.
 * Se instala al cargar la página, antes que ningún otro atajo.
 */
const LATE_MS = 150
let ctrlUpAt = 0

function inLyrics(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null
  return !!el && (el.tagName === 'TEXTAREA' || el.isContentEditable)
}

export function isCtrlAChord(e: KeyboardEvent, now = Date.now()): boolean {
  if (e.key !== 'a' && e.key !== 'A') return false
  if (e.ctrlKey || e.metaKey) return true
  return !e.altKey && !e.shiftKey && now - ctrlUpAt < LATE_MS
}

export function installCtrlAGuard(target: Window = window): () => void {
  const down = (e: KeyboardEvent): void => {
    if (!isCtrlAChord(e) || inLyrics(e.target)) return
    e.preventDefault()
    e.stopImmediatePropagation()
  }
  const up = (e: KeyboardEvent): void => {
    if (e.key === 'Control' || e.key === 'Meta') ctrlUpAt = Date.now()
  }
  // también la «a» que se suelta tarde: que no llegue como letra
  const press = (e: KeyboardEvent): void => {
    if (isCtrlAChord(e) && !inLyrics(e.target)) e.preventDefault()
  }
  target.addEventListener('keydown', down, true)
  target.addEventListener('keyup', up, true)
  target.addEventListener('keypress', press, true)
  return () => {
    target.removeEventListener('keydown', down, true)
    target.removeEventListener('keyup', up, true)
    target.removeEventListener('keypress', press, true)
  }
}
