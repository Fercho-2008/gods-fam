import { projection } from '../state/projection'

/**
 * Manejo de las bibliotecas (0.6.0): clic = preparar; doble clic sobre lo que YA estaba preparado = proyectar.
 * El primer clic de un doble clic ya prepara, así que hay que mirar si estaba preparado ANTES de ese clic.
 */
let armed = false

/** En onMouseDown: recuerda si lo pulsado ya estaba en Preparado. */
export function armPrepared(e: { detail: number; button: number }, isPrepared: (key: string | undefined) => boolean): void {
  if (e.button === 0 && e.detail === 1) armed = isPrepared(projection.get().preview?.key)
}

/** En onDoubleClick: proyecta si ya estaba preparado (devuelve true si lo hizo). */
export function projectIfArmed(): boolean {
  if (!armed) return false
  armed = false
  projection.goLive()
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
