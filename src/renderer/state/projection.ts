/**
 * Estado de proyección (Preparado → En directo → pantalla).
 * Almacén pequeño fuera de React para que las teclas de directo respondan al instante.
 * Cada cambio de lo que está en directo se envía al proceso principal, que lo reenvía a la ventana de proyección.
 */
import { useSyncExternalStore } from 'react'
import type { DefaultBackgrounds, OutputMode, OutputStatus, Presentation } from '@shared/types'
import { api } from '../api'

export interface ProjectionState {
  preview: Presentation | null
  previewIndex: number
  /** Elemento del servicio que está en Preparado (si viene del servicio). */
  previewItemId: string | null
  live: Presentation | null
  liveIndex: number
  mode: OutputMode
  status: OutputStatus
  /** Fondos por defecto de canciones y Biblia (null = degradado oscuro). */
  backgrounds: DefaultBackgrounds
  transitionMs: number
}

let state: ProjectionState = {
  preview: null,
  previewIndex: 0,
  previewItemId: null,
  live: null,
  liveIndex: 0,
  mode: 'show',
  status: { open: false, displayId: null, displayLabel: null, windowed: false },
  backgrounds: { song: null, bible: null },
  transitionMs: 500
}
const subs = new Set<() => void>()

function set(patch: Partial<ProjectionState>, push = false): void {
  state = { ...state, ...patch }
  subs.forEach((f) => f())
  if (push) void api('output:update', { mode: state.mode, presentation: state.live, index: state.liveIndex, backgrounds: state.backgrounds, transitionMs: state.transitionMs }).catch(() => {})
}

export function useProjection(): ProjectionState {
  return useSyncExternalStore(
    (f) => {
      subs.add(f)
      return () => subs.delete(f)
    },
    () => state
  )
}

export const projection = {
  get: (): ProjectionState => state,

  setPreview(p: Presentation | null, itemId: string | null = null, index = 0): void {
    set({ preview: p, previewItemId: itemId, previewIndex: Math.max(0, Math.min(index, (p?.slides.length ?? 1) - 1)) })
  },
  selectPreview(i: number): void {
    if (state.preview) set({ previewIndex: Math.max(0, Math.min(i, state.preview.slides.length - 1)) })
  },
  /** Envía lo preparado a directo (en la diapositiva indicada). */
  goLive(index = state.previewIndex): void {
    if (!state.preview || state.preview.slides.length === 0) return
    set({ live: state.preview, liveIndex: Math.min(index, state.preview.slides.length - 1), mode: 'show' }, true)
  },
  /** Pone en directo una presentación sin pasar por Preparado. */
  showNow(p: Presentation, index = 0): void {
    set({ preview: p, previewIndex: index, live: p, liveIndex: index, mode: 'show' }, true)
  },
  goTo(i: number): void {
    if (!state.live) return
    const n = Math.max(0, Math.min(i, state.live.slides.length - 1))
    set({ liveIndex: n, mode: state.mode === 'clear' ? 'show' : state.mode }, true)
  },
  next(): void {
    if (state.live) projection.goTo(state.liveIndex + 1)
  },
  prev(): void {
    if (state.live) projection.goTo(state.liveIndex - 1)
  },
  /** Negro / Blanco / Logo / Limpiar: pulsar otra vez vuelve a mostrar el texto. */
  toggleMode(m: Exclude<OutputMode, 'show'>): void {
    set({ mode: state.mode === m ? 'show' : m }, true)
  },
  /** Quita lo que hay en directo (pantalla con el fondo y sin texto). */
  clearAll(): void {
    set({ live: null, liveIndex: 0, mode: 'show' }, true)
  },
  setTransition(ms: number): void {
    set({ transitionMs: ms }, true)
  },
  setBackgrounds(patch: Partial<DefaultBackgrounds>): void {
    set({ backgrounds: { ...state.backgrounds, ...patch } }, true)
  },
  setStatus(s: OutputStatus): void {
    set({ status: s })
  },
  async toggleOutput(): Promise<OutputStatus> {
    const s = await api(state.status.open ? 'output:close' : 'output:open')
    set({ status: s }, true)
    return s
  }
}

/** Enlaza los avisos del proceso principal (se llama una vez al arrancar). */
export function initProjection(): () => void {
  void api('output:status').then((s) => projection.setStatus(s)).catch(() => {})
  return window.gf.on('output:status', (s) => projection.setStatus(s as OutputStatus))
}
