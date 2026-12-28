/**
 * Estado de proyección (Preparado → En directo → pantalla).
 * Almacén pequeño fuera de React para que las teclas de directo respondan al instante.
 * Cada cambio de lo que está en directo se envía al proceso principal, que lo reenvía a la ventana de proyección.
 */
import { useSyncExternalStore } from 'react'
import type { DefaultBackgrounds, OutputMode, OutputStatus, Presentation, Slide, TimerRun, VideoControl } from '@shared/types'
import { api } from '../api'
import type { MotionConfig } from '@shared/motion'
import { alertDurationMs, type AlertConfig, type AlertRun, type ClockConfig } from '@shared/overlay'

export interface ProjectionState {
  /** Modo ensayo: lo que se hace no llega a la pantalla del público. */
  rehearsal: boolean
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
  /** GOD'S FAM MOTION (Configuración) */
  motion: MotionConfig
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
  motion: { on: true, loop: false, max: 4000 },
  video: { paused: false, volume: savedVolume(), loop: false, restart: 0 },
  timer: { startedAt: Date.now(), pausedAt: null },
  alert: null,
  clock: null,
  rehearsal: false
}
const subs = new Set<() => void>()
let alertTimer: ReturnType<typeof setTimeout> | undefined

/** Lo que había en la pantalla al empezar el ensayo (se recupera al terminar). */
let beforeRehearsal: Partial<ProjectionState> | null = null
const OUT_KEYS = ['live', 'liveIndex', 'liveItemId', 'mode', 'liveBackgrounds', 'video', 'timer', 'alert', 'clock'] as const

// «vuelve atrás» (SION): lo que había en la pantalla antes de cada cambio de contenido o de modo (no de diapositiva)
type Screen = Pick<ProjectionState, 'live' | 'liveIndex' | 'liveItemId' | 'mode' | 'liveBackgrounds' | 'video' | 'timer' | 'alert' | 'clock'>
const screens: Screen[] = []
let replaying = false
const screenOf = (s: ProjectionState): Screen => ({ live: s.live, liveIndex: s.liveIndex, liveItemId: s.liveItemId, mode: s.mode, liveBackgrounds: s.liveBackgrounds, video: s.video, timer: s.timer, alert: s.alert, clock: s.clock })

function set(patch: Partial<ProjectionState>, push = false): void {
  const prev = state
  state = { ...state, ...patch }
  if (push && !state.rehearsal && !replaying && (prev.live?.key !== state.live?.key || prev.mode !== state.mode)) {
    screens.push(screenOf(prev))
    if (screens.length > 20) screens.shift()
  }
  subs.forEach((f) => f())
  // en modo ensayo nada llega a la pantalla del público
  if (push && !state.rehearsal) void api('output:update', { mode: state.mode, presentation: state.live, index: state.liveIndex, backgrounds: state.liveBackgrounds, transitionMs: state.transitionMs, motion: state.motion, video: state.video, timer: state.timer, alert: state.alert, clock: state.clock }).catch(() => {})
}

/** ¿Hay un fondo elegido que todavía no está en la pantalla? */
export function backgroundPending(s: ProjectionState = state): boolean {
  const id = (b: DefaultBackgrounds['song']): string | null => b?.mediaId ?? null
  return id(s.backgrounds.song) !== id(s.liveBackgrounds.song) || id(s.backgrounds.bible) !== id(s.liveBackgrounds.bible) || id(s.backgrounds.timer ?? null) !== id(s.liveBackgrounds.timer ?? null)
}

/** Estado actual (para quien vigila sin dibujar: avisos de SION). */
export const getProjection = (): ProjectionState => state

/** Avisa de cada cambio sin volver a dibujar ningún componente (para puentes como el del móvil). */
export function subscribeProjection(f: () => void): () => void {
  subs.add(f)
  return () => void subs.delete(f)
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

  /**
   * MODO ENSAYO: se recorre el servicio con normalidad (Preparado, En directo, flechas…) pero la pantalla del público
   * se queda como estaba. Al terminar, todo vuelve a lo que había en la pantalla.
   */
  setRehearsal(on: boolean): void {
    if (on === state.rehearsal) return
    if (on) {
      beforeRehearsal = Object.fromEntries(OUT_KEYS.map((k) => [k, state[k]])) as Partial<ProjectionState>
      set({ rehearsal: true })
    } else {
      const back = beforeRehearsal ?? {}
      beforeRehearsal = null
      set({ ...back, rehearsal: false }, true)
    }
  },
  /** Devuelve la pantalla a lo que había antes del último cambio. false = no hay nada a lo que volver. */
  back(): boolean {
    const s = screens.pop()
    if (!s) return false
    replaying = true
    set({ ...s }, true)
    replaying = false
    return true
  },
  /** Pone un estado guardado tal cual (deshacer / rehacer de SION). */
  restore(p: Partial<ProjectionState>): void {
    replaying = true
    set(p, true)
    replaying = false
  },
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
    set({ live: state.preview, liveItemId: state.previewItemId, liveIndex: Math.min(index, state.preview.slides.length - 1), mode: keepClear(state.preview.slides[Math.min(index, state.preview.slides.length - 1)]), liveBackgrounds: state.backgrounds, video: freshVideo(state.preview.slides[Math.min(index, state.preview.slides.length - 1)]), timer: freshTimer() }, true)
  },
  /** Pone en directo una presentación sin pasar por Preparado. */
  showNow(p: Presentation, index = 0): void {
    set({ preview: p, previewIndex: index, previewItemId: null, live: p, liveItemId: null, liveIndex: index, mode: keepClear(p.slides[index]), liveBackgrounds: state.backgrounds, video: freshVideo(p.slides[index]), timer: freshTimer() }, true)
  },
  /** Cambia lo que está en directo por una versión editada, sin reiniciar el temporizador ni el vídeo. */
  replaceLive(p: Presentation): void {
    set({ live: p, liveIndex: Math.min(state.liveIndex, p.slides.length - 1) }, true)
  },
  goTo(i: number): void {
    if (!state.live) return
    const n = Math.max(0, Math.min(i, state.live.slides.length - 1))
    // «Limpiar» se queda puesto al pasar de diapositiva (solo se quita pulsándolo otra vez)
    set({ liveIndex: n, mode: state.mode === 'clear' ? keepClear(state.live.slides[n]) : state.mode }, true)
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
    set({ video: { ...state.video, paused: false, restart: state.video.restart + 1, at: 0 } }, true)
  },
  /** Línea de tiempo: salta a ese segundo (en la pantalla y en el monitor a la vez), sin cambiar la pausa. */
  videoSeek(seconds: number): void {
    set({ video: { ...state.video, restart: state.video.restart + 1, at: Math.max(0, seconds) } }, true)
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
  /** Barra del temporizador: lo deja como si llevara ese tiempo en marcha (sin cambiar la pausa). */
  timerSet(elapsedSeconds: number): void {
    const now = state.timer.pausedAt ?? Date.now()
    set({ timer: { ...state.timer, startedAt: now - Math.max(0, elapsedSeconds) * 1000 } }, true)
  },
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
  /**
   * MODO EMERGENCIA (F9): pantalla en negro al instante, sin alerta y sin vídeo (el negro quita el vídeo).
   * Lo que estaba en directo se conserva: pulsar Negro (B) otra vez lo vuelve a mostrar.
   */
  panic(): void {
    clearTimeout(alertTimer)
    if (state.rehearsal) projection.setRehearsal(false)
    set({ mode: 'black', alert: null, video: { ...state.video, paused: true } }, true)
  },
  /** Mensaje de emergencia a pantalla completa («Volvemos en un momento»). */
  emergencyMessage(text: string, look?: Presentation['look'], font = 'Tahoma'): void {
    clearTimeout(alertTimer)
    if (state.rehearsal) projection.setRehearsal(false)
    const p: Presentation = { key: `emergency:${Date.now()}`, title: 'Mensaje de emergencia', style: 'song', font, look, slides: [{ id: 'e0', label: 'Emergencia', text }] }
    set({ preview: p, previewIndex: 0, previewItemId: null, live: p, liveItemId: null, liveIndex: 0, mode: 'show', alert: null }, true)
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
  /** GOD'S FAM MOTION: encendido, movimiento continuo y duración máxima (se aplica a lo siguiente que salga). */
  setMotion(m: MotionConfig): void {
    if (m.on === state.motion.on && m.loop === state.motion.loop && m.max === state.motion.max) return
    set({ motion: m }, true)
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
/** «Limpiar» sigue puesto en las diapositivas con letra; un vídeo, imagen, cámara o temporizador nuevo se ve entero. */
function keepClear(slide?: Slide): OutputMode {
  if (state.mode !== 'clear' || !slide) return 'show'
  return slide.media || slide.feed || slide.timer || slide.pres ? 'show' : 'clear'
}

function freshVideo(slide?: Slide): VideoControl {
  return { ...state.video, paused: false, loop: !!slide?.media?.loop, restart: state.video.restart + 1, at: 0 }
}