import { projection } from '../state/projection'

/**
 * Manejo de las bibliotecas (petición del usuario, 26-12-2026): clic = preparar; DOBLE CLIC = proyectar al momento,
 * esté o no preparado antes. El primer clic del doble clic empieza a prepararlo (canciones y pasajes se leen de la
 * base de datos); el doble clic espera a que esté en Preparado y entonces lo envía a directo.
 */
let matcher: ((key: string | undefined) => boolean) | null = null
let waiting: ReturnType<typeof setInterval> | undefined

/** En onMouseDown: apunta cómo reconocer lo pulsado cuando llegue a Preparado. */
export function armPrepared(e: { detail: number; button: number }, isPrepared: (key: string | undefined) => boolean): void {
  if (e.button === 0 && e.detail === 1) matcher = isPrepared
}

/** Proyecta lo que cumpla `match` en cuanto esté en Preparado (espera como mucho 3 s). */
export function projectWhenReady(match: (key: string | undefined) => boolean, byItem?: string): void {
  clearInterval(waiting)
  const ok = (): boolean => (byItem ? projection.get().previewItemId === byItem : match(projection.get().preview?.key))
  if (ok()) {
    projection.goLive()
    return
  }
  const t0 = Date.now()
  waiting = setInterval(() => {
    if (ok()) {
      clearInterval(waiting)
      projection.goLive()
    } else if (Date.now() - t0 > 3000) clearInterval(waiting)
  }, 25)
}

/** Elemento del servicio: lo proyecta en cuanto está cargado en Preparado. */
export function projectServiceItem(id: string): void {
  projectWhenReady(() => false, id)
}

/** En onDoubleClick: proyecta lo pulsado (devuelve true si había algo apuntado). */
export function projectIfArmed(): boolean {
  const m = matcher
  matcher = null
  if (!m) return false
  projectWhenReady(m)
  return true
}

/** Intro sobre lo elegido: si ya está preparado lo proyecta; si no, lo prepara. */
export function enterPrepared(key: string, prepare: () => void): void {
  if (projection.get().preview?.key === key) projection.goLive()
  else prepare()
}

const norm = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

/**
 * Buscar escribiendo en una lista: «sub» salta a «Sublime gracia». Las letras se juntan durante 900 ms.
 * Devuelve el índice encontrado (-1 si no hay coincidencia) o null si la tecla no es para buscar.
 */
export function typeAhead(e: { key: string; ctrlKey: boolean; altKey: boolean; metaKey: boolean }, names: string[]): number | null {
  if (e.key.length !== 1 || e.ctrlKey || e.altKey || e.metaKey) return null
  if (e.key === ' ' && Date.now() - lastKey > 900) return null
  const now = Date.now()
  buffer = now - lastKey > 900 ? e.key : buffer + e.key
  lastKey = now
  const q = norm(buffer)
  let i = names.findIndex((n) => norm(n).startsWith(q))
  if (i < 0) i = names.findIndex((n) => norm(n).includes(q))
  return i
}
let buffer = ''
let lastKey = 0
