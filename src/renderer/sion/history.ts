/**
 * Historial de SION (0.6.0): deshacer / rehacer lo último que hizo el asistente y el registro «lo que hizo hoy».
 * Deshacer guarda una foto de lo proyectado, del servicio y de los fondos antes y después de cada orden que cambia algo.
 * Solo vive mientras el programa está abierto; el registro del día se guarda en esta ventana (localStorage) y empieza
 * de cero cada día.
 */
import type { ServiceWithItems } from '@shared/types'
import { dayKey, type LogEntry } from '@shared/sion/log'
import { api } from '../api'
import { projection, type ProjectionState } from '../state/projection'
import type { Actions } from './executor'

type ProjSnap = Pick<ProjectionState, 'preview' | 'previewIndex' | 'previewItemId' | 'live' | 'liveIndex' | 'liveItemId' | 'mode' | 'liveBackgrounds' | 'backgrounds' | 'alert' | 'clock'>
interface Snap {
  proj: ProjSnap
  service: ServiceWithItems | null
}
interface Step {
  before: Snap
  after: Snap
  said: string
}

const MAX = 30
const past: Step[] = []
const future: Step[] = []

export function snapshot(actions?: Actions): Snap {
  const s = projection.get()
  return {
    proj: { preview: s.preview, previewIndex: s.previewIndex, previewItemId: s.previewItemId, live: s.live, liveIndex: s.liveIndex, liveItemId: s.liveItemId, mode: s.mode, liveBackgrounds: s.liveBackgrounds, backgrounds: s.backgrounds, alert: s.alert, clock: s.clock },
    service: actions?.service?.() ?? null
  }
}

const sig = (x: Snap): string =>
  JSON.stringify([x.proj.preview?.key, x.proj.previewIndex, x.proj.live?.key, x.proj.liveIndex, x.proj.mode, x.proj.backgrounds, x.proj.liveBackgrounds, x.proj.alert?.run, x.proj.clock, x.service?.items.map((i) => i.id)])

/** Lo que se dirá al deshacer: sin las preguntas y en forma de acción («Añadido: X» → «añadir X»). */
export function stepLabel(said: string): string {
  const s = said.replace(/¿[^?]*\?/g, '').replace(/\s+/g, ' ').trim().replace(/[.!]+$/, '')
  const t = s.replace(/^Añadido( al servicio)?: /i, 'añadir ').replace(/^Quitado del servicio: ([^.]*).*$/i, 'quitar $1')
  return t.charAt(0).toLowerCase() + t.slice(1)
}

/** Tras una orden: si cambió algo, se apunta para poder deshacerlo. */
export function recordStep(before: Snap, after: Snap, said: string): void {
  if (sig(before) === sig(after)) return
  past.push({ before, after, said: stepLabel(said) })
  if (past.length > MAX) past.shift()
  future.length = 0
}

async function restore(x: Snap, actions?: Actions): Promise<void> {
  const now = projection.get()
  const bgChanged = JSON.stringify(now.backgrounds) !== JSON.stringify(x.proj.backgrounds)
  projection.restore(x.proj)
  if (bgChanged) actions?.update({ projection: { songBackgroundId: x.proj.backgrounds.song?.mediaId ?? null, bibleBackgroundId: x.proj.backgrounds.bible?.mediaId ?? null } })
  const cur = actions?.service?.()
  if (x.service && cur && cur.id === x.service.id && JSON.stringify(cur.items.map((i) => i.id)) !== JSON.stringify(x.service.items.map((i) => i.id))) {
    const items = x.service.items.map(({ id, kind, refId, title, data }) => ({ id, kind, refId, title, data }))
    actions?.setService?.(await api('services:setItems', x.service.id, items))
  }
}

export async function undoLast(actions?: Actions): Promise<string | null> {
  const st = past.pop()
  if (!st) return null
  await restore(st.before, actions)
  future.push(st)
  return st.said
}

export async function redoLast(actions?: Actions): Promise<string | null> {
  const st = future.pop()
  if (!st) return null
  await restore(st.after, actions)
  past.push(st)
  return st.said
}

// ------------------------------------------------------------ registro del día

const LOG_KEY = 'gf.sion.log'

// misma lista mientras no cambie (React la lee con useSyncExternalStore: una lista nueva en cada lectura = bucle)
let cache: { day: string; items: LogEntry[] } | null = null

export function todayLog(): LogEntry[] {
  const day = dayKey()
  if (cache?.day === day) return cache.items
  try {
    const raw = JSON.parse(localStorage.getItem(LOG_KEY) ?? 'null') as { day: string; items: LogEntry[] } | null
    cache = { day, items: raw && raw.day === day ? raw.items : [] }
  } catch {
    cache = { day, items: [] }
  }
  return cache.items
}

const logSubs = new Set<() => void>()
export function subscribeLog(f: () => void): () => void {
  logSubs.add(f)
  return () => void logSubs.delete(f)
}

export function addLog(heard: string, said: string): void {
  const items = [...todayLog(), { at: Date.now(), heard, said }].slice(-200)
  cache = { day: dayKey(), items }
  localStorage.setItem(LOG_KEY, JSON.stringify(cache))
  logSubs.forEach((f) => f())
}
