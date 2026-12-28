/**
 * EXTERNAL PROJECTION (24-12-2026, petición del usuario): la letra de lo que se proyecta, para el directo en OBS,
 * vMix, Streamlabs o cualquier programa con fuente «Navegador». Va sola: sigue a la proyección sin que nadie la maneje.
 * Reglas puras (sin Electron ni DOM) para poder probarlas.
 *
 * Qué sale: todo el TEXTO de la proyección (versículos, canciones, textos) y las alertas. NO salen temporizadores,
 * vídeos, imágenes, cámaras ni presentaciones; con Negro, Logo o Limpiar no sale nada.
 */
import type { AlertRun } from './overlay'
import type { Background, OutputState, Presentation, Slide } from './types'

export type ExternalStyle = 'band' | 'frame' | 'mirror'
export type ExternalBgKind = 'transparent' | 'color' | 'media'

export interface ExternalConfig {
  enabled: boolean
  /** local = solo este ordenador (127.0.0.1) · lan = también otros ordenadores de la red (enlace con clave) */
  network: 'local' | 'lan'
  port: number
  /** clave del enlace para otros ordenadores */
  key: string
  style: ExternalStyle
  bg: ExternalBgKind
  bgColor: string
  /** imagen o vídeo de la biblioteca (Fondos o Medios) */
  bgMediaId: string
  /** opacidad del fondo de la franja, 0–1 */
  bgOpacity: number
  /** alto de la franja en % de la imagen (1080 px) */
  height: number
  position: 'bottom' | 'top'
  /** marco de la franja: ninguno, borde completo, línea arriba y abajo, solo arriba o solo abajo */
  frame: 'none' | 'box' | 'lines' | 'top' | 'bottom'
  frameColor: string
  /** grosor del marco (px a 1080p) */
  frameWidth: number
  /** esquinas redondeadas (px) */
  frameRadius: number
  /** separación de la franja con los bordes de la imagen (px): con esquinas redondeadas queda como una tarjeta */
  margin: number
  font: string
  /** tamaño máximo de la letra (px a 1080p); con mucho texto se encoge sola (como mucho 3 líneas) */
  size: number
  color: string
  bold: boolean
  /** Sombras y contornos: los fuertes dejan leer la letra con el fondo transparente aunque detrás haya algo blanco. */
  effect: 'none' | 'shadow' | 'outline' | 'shadowStrong' | 'outlineThick' | 'outlineShadow' | 'glow'
  refPos: 'below' | 'right' | 'inline'
  verseNumbers: boolean
  /** «Igual que la proyección»: con el fondo de la pantalla (true) o sin fondo, solo la letra sobre transparente (false) */
  mirrorBg: boolean
  show: { bible: boolean; song: boolean; text: boolean; alert: boolean }
}

export const EXTERNAL_DEFAULTS: ExternalConfig = {
  enabled: false,
  network: 'local',
  port: 8766,
  key: '',
  style: 'band',
  bg: 'color',
  bgColor: '#0b1a3a',
  bgMediaId: '',
  bgOpacity: 0.92,
  height: 26,
  position: 'bottom',
  frame: 'none',
  frameColor: '#d8b25a',
  frameWidth: 4,
  frameRadius: 0,
  margin: 0,
  font: 'Arial',
  size: 46,
  color: '#ffffff',
  bold: false,
  effect: 'none',
  refPos: 'below',
  verseNumbers: true,
  mirrorBg: true,
  show: { bible: true, song: true, text: true, alert: true }
}

/** Estilos de serie (el usuario los eligió de sus capturas). Solo cambian el aspecto; qué sale y la conexión se quedan. */
export const EXTERNAL_PRESETS: { id: string; name: string; desc: string; patch: Partial<ExternalConfig> }[] = [
  {
    id: 'band', name: 'Franja oscura abajo', desc: 'Banda azul marino a lo ancho, letra blanca centrada y la cita debajo.',
    patch: { style: 'band', bg: 'color', bgColor: '#0b1a3a', bgOpacity: 0.92, height: 26, position: 'bottom', frame: 'none', frameRadius: 0, margin: 0, font: 'Arial', size: 46, color: '#ffffff', bold: false, effect: 'none', refPos: 'below', verseNumbers: true }
  },
  {
    id: 'frame', name: 'Franja con imagen de marco', desc: 'El fondo de la franja es una imagen suya (un marco decorativo) y la cita va abajo a la derecha.',
    patch: { style: 'frame', bg: 'media', bgOpacity: 1, height: 24, position: 'bottom', frame: 'none', frameRadius: 0, margin: 0, font: 'Arial', size: 44, color: '#ffffff', bold: false, effect: 'shadow', refPos: 'right', verseNumbers: false }
  },
  {
    id: 'mirror', name: 'Igual que la proyección', desc: 'Lo mismo que la pantalla de la iglesia, a pantalla completa, con su fondo o sin fondo.',
    patch: { style: 'mirror' }
  }
]

/** Estado del servidor (ventana de configuración). */
export interface ExternalStatus {
  enabled: boolean
  running: boolean
  error: string | null
  network: 'local' | 'lan'
  port: number
  key: string
  /** direcciones de este ordenador en la red (para el enlace desde otro ordenador) */
  addresses: Array<{ ip: string; iface: string }>
  /** programas conectados ahora mismo */
  clients: number
}

/** Lo que dibuja la franja. null = nada (pantalla vacía y transparente). */
export interface ExternalText {
  kind: 'bible' | 'song' | 'text'
  text: string
  parts?: { number: string; text: string }[]
  ref?: string
  abbrev?: string
  key: string
}

export interface ExternalView {
  /** texto de la diapositiva en directo (null si no hay o no toca) */
  slide: ExternalText | null
  alert: AlertRun | null
  /** estilo «igual que la proyección»: el estado filtrado para SlideView (sin vídeos, cámaras, temporizadores…) */
  mirror: OutputState | null
}

/** ¿Es una diapositiva de texto? (no imagen, vídeo, cámara, temporizador ni presentación) */
export function isTextSlide(p: Presentation | null, s: Slide | undefined): boolean {
  if (!p || !s) return false
  if (p.style === 'media' || p.style === 'timer') return false
  if (s.media || s.feed || s.timer || s.pres) return false
  return !!(s.text?.trim() || s.parts?.length)
}

function kindOf(p: Presentation): ExternalText['kind'] {
  if (p.style === 'bible') return 'bible'
  return p.key.startsWith('song:') ? 'song' : 'text'
}

/** Qué se ve en la proyección externa con este estado de la proyección. */
export function externalView(st: OutputState | null, cfg: Pick<ExternalConfig, 'show'>): ExternalView {
  const none: ExternalView = { slide: null, alert: null, mirror: null }
  if (!st) return none
  const alert = cfg.show.alert && st.alert ? st.alert : null
  const p = st.presentation
  const s = p?.slides[st.index]
  if (st.mode !== 'show' || !p || !isTextSlide(p, s)) return { ...none, alert }
  const kind = kindOf(p)
  if (!cfg.show[kind]) return { ...none, alert }
  const slide: ExternalText = {
    kind,
    text: s!.text,
    parts: s!.parts,
    ref: s!.footer || undefined,
    abbrev: s!.abbrev || undefined,
    key: `${p.key}#${st.index}`
  }
  // para «igual que la proyección»: solo lo de texto; sin vídeo, temporizador ni reloj
  const mirror: OutputState = { mode: 'show', presentation: { ...p, slides: p.slides.map((x, i) => (i === st.index ? x : { id: x.id, text: '' })) }, index: st.index, backgrounds: st.backgrounds, transitionMs: st.transitionMs, alert }
  return { slide, alert, mirror }
}

/** Medios que la página puede pedir (solo los de fondo que se ven ahora o el elegido): nada más de la biblioteca. */
export function allowedMedia(view: ExternalView, cfg: Pick<ExternalConfig, 'bg' | 'bgMediaId' | 'style'> & { mirrorBg?: boolean }): Set<string> {
  const ids = new Set<string>()
  if (cfg.style !== 'mirror' && cfg.bg === 'media' && cfg.bgMediaId) ids.add(cfg.bgMediaId)
  const m = view.mirror
  if (cfg.style === 'mirror' && cfg.mirrorBg !== false && m) {
    const add = (b?: Background | null): void => void (b?.mediaId && ids.add(b.mediaId))
    const s = m.presentation?.slides[m.index]
    add(s?.background)
    add(m.presentation?.background)
    add(m.backgrounds?.song)
    add(m.backgrounds?.bible)
  }
  return ids
}

/** Texto de la cita según dónde va: «Lucas 19:41 (RVR)». */
export function refText(t: ExternalText): string {
  if (!t.ref) return ''
  return t.abbrev && !t.ref.includes(t.abbrev) ? `${t.ref} (${t.abbrev})` : t.ref
}

/** Enlace para el programa de directo. */
export function externalUrl(cfg: Pick<ExternalConfig, 'network' | 'port' | 'key'>, ip?: string): string {
  return cfg.network === 'lan' && ip ? `http://${ip}:${cfg.port}/?k=${cfg.key}` : `http://127.0.0.1:${cfg.port}/`
}
