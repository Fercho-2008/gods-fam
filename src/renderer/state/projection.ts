/**
 * Estado de proyección (Preparado → En directo → pantalla).
 * Almacén pequeño fuera de React para que las teclas de directo respondan al instante.
 * Cada cambio de lo que está en directo se envía al proceso principal, que lo reenvía a la ventana de proyección.
 */
import { useSyncExternalStore } from 'react'
import type { DefaultBackgrounds, OutputMode, OutputStatus, Presentation, Slide, TimerRun, VideoControl } from '@shared/types'
import { api } from '../api'
import { alertDurationMs, type AlertConfig, type AlertRun, type ClockConfig } from '@shared/overlay'

export interface ProjectionState {
  preview: Presentation | null
  previewIndex: number
  /** Elemento del servicio que está en Preparado (si viene del servicio). */
  previewItemId: string | null
  live: Presentation | null
  liveIndex: number
  /** Elemento del servicio que está en directo (si vino del servicio). */
  liveItemId: string | null
  mode: OutputMode
  status: OutputStatus
  /** Fondos por defecto de canciones y Biblia (null = degradado oscuro). */
  backgrounds: DefaultBackgrounds
  /** Fondos que se ven en la pantalla. Un fondo nuevo se ve primero en Preparado y pasa aquí con «Enviar a directo». */
  liveBackgrounds: DefaultBackgrounds
  transitionMs: number
  /** Vídeo en directo: pausa, volumen, repetir, volver a empezar. */
  video: VideoControl
  /** Temporizador en directo: cuándo empezó y si está en pausa. */
  timer: TimerRun
  /** Alerta en pantalla (encima de todo) y reloj de esquina (null = apagados). */
  alert: AlertRun | null
  clock: ClockConfig | null
}

const savedVolume = (): number => {
  const v = Number(localStorage.getItem('gf.video.volume'))
  return Number.isFinite(v) && localStorage.getItem('gf.video.volume') !== null ? Math.max(0, Math.min(1, v)) : 1
}

let state: ProjectionState = {
  preview: null,
  previewIndex: 0,
  previewItemId: null,
  live: null,
  liveIndex: 0,
  liveItemId: null,
  mode: 'show',
  status: { open: false, displayId: null, displayLabel: null, windowed: false },
  backgrounds: { song: null, bible: null, timer: null },
  liveBackgrounds: { song: null, bible: null, timer: null },
  transitionMs: 500,
  video: { paused: false, volume: savedVolume(), loop: false, restart: 0 },
  timer: { startedAt: Date.now(), pausedAt: null },
  alert: null,
  clock: null
}
const subs = new Set<() => void>()
let alertTimer: ReturnType<typeof setTimeout> | undefined

function set(patch: Partial<ProjectionState>, push = false): void {
  state = { ...state, ...patch }
  subs.forEach((f) => f())
  if (push) void api('output:update', { mode: state.mode, presentation: state.live, index: state.liveIndex, backgrounds: state.liveBackgrounds, transitionMs: state.transitionMs, video: state.video, timer: state.timer, alert: state.alert, clock: state.clock }).catch(() => {})
}

/** ¿Hay un fondo elegido que todavía no está en la pantalla? */
export function backgroundPending(s: ProjectionState = state): boolean {
  const id = (b: DefaultBackgrounds['song']): string | null => b?.mediaId ?? null
  return id(s.backgrounds.song) !== id(s.liveBackgrounds.song) || id(s.backgrounds.bible) !== id(s.liveBackgrounds.bible) || id(s.backgrounds.timer ?? null) !== id(s.liveBackgrounds.timer ?? null)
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
    if (!state.preview || state.preview.slides.length === 0) {
      // Sin nada preparado, «Enviar a directo» solo aplica el fondo nuevo.
      if (backgroundPending()) set({ liveBackgrounds: state.backgrounds }, true)
      return
    }
    set({ live: state.preview, liveItemId: state.previewItemId, liveIndex: Math.min(index, state.preview.slides.length - 1), mode: 'show', liveBackgrounds: state.backgrounds, video: freshVideo(state.preview.slides[Math.min(index, state.preview.slides.length - 1)]), timer: freshTimer() }, true)
  },
  /** Pone en directo una presentación sin pasar por Preparado. */
  showNow(p: Presentation, index = 0): void {
    set({ preview: p, previewIndex: index, previewItemId: null, live: p, liveItemId: null, liveIndex: index, mode: 'show', liveBackgrounds: state.backgrounds, video: freshVideo(p.slides[index]), timer: freshTimer() }, true)
  },
  /** Cambia lo que está en directo por una versión editada, sin reiniciar el temporizador ni el vídeo. */
  replaceLive(p: Presentation): void {
    set({ live: p, liveIndex: Math.min(state.liveIndex, p.slides.length - 1) }, true)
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
    set({ live: null, liveItemId: null, liveIndex: 0, mode: 'show' }, true)
  },
  /** Controles del vídeo en directo. */
  videoPlayPause(): void {
    set({ video: { ...state.video, paused: !state.video.paused } }, true)
  },
  videoRestart(): void {
    set({ video: { ...state.video, paused: false, restart: state.video.restart + 1 } }, true)
  },
  videoLoop(): void {
    set({ video: { ...state.video, loop: !state.video.loop } }, true)
  },
  videoVolume(v: number): void {
    const volume = Math.max(0, Math.min(1, v))
    localStorage.setItem('gf.video.volume', String(volume))
    set({ video: { ...state.video, volume } }, true)
  },
  /** Controles del temporizador en directo. */
  timerPlayPause(): void {
    const t = state.timer
    const now = Date.now()
    // al reanudar, el tiempo en pausa no cuenta
    set({ timer: t.pausedAt ? { startedAt: t.startedAt + (now - t.pausedAt), pausedAt: null } : { ...t, pausedAt: now } }, true)
  },
  timerRestart(): void {
    set({ timer: { startedAt: Date.now(), pausedAt: state.timer.pausedAt ? Date.now() : null } }, true)
  },
  /** Suma (o resta) segundos a lo que queda de una cuenta atrás. */
  timerAdd(seconds: number): void {
    set({ timer: { ...state.timer, startedAt: state.timer.startedAt + seconds * 1000 } }, true)
  },
  /** Muestra una alerta encima de lo proyectado; se quita sola al terminar (o con clearAlert). */
  showAlert(a: AlertConfig): void {
    clearTimeout(alertTimer)
    const run: AlertRun = { ...a, run: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, startedAt: Date.now() }
    set({ alert: run }, true)
    alertTimer = setTimeout(() => {
      if (state.alert?.run === run.run) set({ alert: null }, true)
    }, alertDurationMs(a) + 400)
  },
  clearAlert(): void {
    clearTimeout(alertTimer)
    if (state.alert) set({ alert: null }, true)
  },
  /** Enciende o apaga el reloj de esquina con su configuración (Ajustes del reloj). */
  setClock(c: ClockConfig | null): void {
    set({ clock: c }, true)
  },
  setTransition(ms: number): void {
    set({ transitionMs: ms }, true)
  },
  /** Cambia el fondo en Preparado; live = también en la pantalla (al arrancar). */
  /** Imagen propia del botón «Logo»: se aplica a la vez en Preparado y en la pantalla. */
  setLogo(logo: DefaultBackgrounds['logo']): void {
    set({ backgrounds: { ...state.backgrounds, logo }, liveBackgrounds: { ...state.liveBackgrounds, logo } }, true)
  },
  setBackgrounds(patch: Partial<DefaultBackgrounds>, live = false): void {
    const backgrounds = { ...state.backgrounds, ...patch }
    set(live ? { backgrounds, liveBackgrounds: backgrounds } : { backgrounds }, live)
  },
  setStatus(s: OutputStatus): void {
    applyAspect(s)
    set({ status: s })
  },
  async toggleOutput(): Promise<OutputStatus> {
    const s = await api(state.status.open ? 'output:close' : 'output:open')
    applyAspect(s)
    set({ status: s }, true)
    return s
  }
}

/** Enlaza los avisos del proceso principal (se llama una vez al arrancar). */
export function initProjection(): () => void {
  void api('output:status').then((s) => projection.setStatus(s)).catch(() => {})
  return window.gf.on('output:status', (s) => projection.setStatus(s as OutputStatus))
}

/** Las vistas previas toman la forma de la pantalla de proyección (4:3, 16:9, 16:10…). Sin dato: 16:9. */
function applyAspect(s: OutputStatus): void {
  const ok = !!s.width && !!s.height && s.width / s.height > 0.5 && s.width / s.height < 4
  const w = ok ? s.width! : 16
  const h = ok ? s.height! : 9
  const root = document.documentElement.style
  root.setProperty('--out-ar', `${w} / ${h}`)
  root.setProperty('--out-arn', String(w / h))
}
/** Cada vez que algo pasa a directo, el temporizador empieza de cero. */
function freshTimer(): TimerRun {
  return { startedAt: Date.now(), pausedAt: null }
}
/** Un vídeo nuevo en directo empieza a reproducirse, en bucle o una sola vez según lo elegido en ese vídeo (se conserva el volumen). */
function freshVideo(slide?: Slide): VideoControl {
  return { ...state.video, paused: false, loop: !!slide?.media?.loop, restart: state.video.restart + 1 }
}