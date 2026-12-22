/**
 * Deshacer / rehacer del servicio (añadir, quitar, mover, duplicar, editar elementos).
 * Se guarda la lista de elementos antes de cada cambio; deshacer la vuelve a poner tal cual (mismos ids).
 * Solo vive mientras el programa está abierto (las cosas borradas de verdad van a la Papelera).
 */
import type { ServiceItem, ServiceWithItems } from '@shared/types'
import { emit } from '../utils/events'

type Snap = Pick<ServiceItem, 'id' | 'kind' | 'refId' | 'title' | 'data'>[]
const MAX = 60
const past: Snap[] = []
const future: Snap[] = []
let serviceId: string | null = null

const snap = (s: ServiceWithItems): Snap => s.items.map(({ id, kind, refId, title, data }) => ({ id, kind, refId, title, data }))
const same = (a: Snap, b: Snap): boolean => JSON.stringify(a) === JSON.stringify(b)

/** Se llama con el servicio anterior y el nuevo en cada cambio. Cambiar de servicio vacía el historial. */
export function recordService(prev: ServiceWithItems | null, next: ServiceWithItems, replaying = false): void {
  if (!prev || prev.id !== next.id || serviceId !== next.id) {
    past.length = 0
    future.length = 0
    serviceId = next.id
    emit('service-undo-changed')
    return
  }
  if (replaying) return
  const a = snap(prev)
  if (same(a, snap(next))) return
  past.push(a)
  if (past.length > MAX) past.shift()
  future.length = 0
  emit('service-undo-changed')
}

export const canUndo = (): boolean => past.length > 0
export const canRedo = (): boolean => future.length > 0

/** Devuelve la lista que hay que poner para deshacer (y guarda la actual para rehacer). */
export function takeUndo(current: ServiceWithItems): Snap | null {
  const s = past.pop()
  if (!s) return null
  future.push(snap(current))
  emit('service-undo-changed')
  return s
}

export function takeRedo(current: ServiceWithItems): Snap | null {
  const s = future.pop()
  if (!s) return null
  past.push(snap(current))
  emit('service-undo-changed')
  return s
}
