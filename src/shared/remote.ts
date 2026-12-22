/**
 * GOD'S FAM SUNDAY — control remoto por red local: tipos compartidos y reglas puras (sin Node ni DOM).
 */
import type { SundayAction } from './sunday'

/** Permisos de un dispositivo. Preparado para perfiles futuros (operador, técnico, solo consulta). */
export interface RemotePerms {
  /** Proyección: anterior/siguiente, enviar a directo, negro/blanco/logo/limpiar, elegir diapositiva. */
  project: boolean
  /** Servicio: elegir elementos y preparar el siguiente. */
  navigate: boolean
  /** Multimedia: pausa y volumen del vídeo, pausa del temporizador. */
  media: boolean
}

export const DEFAULT_PERMS: RemotePerms = { project: true, navigate: true, media: true }
export const NO_PERMS: RemotePerms = { project: false, navigate: false, media: false }

export interface RemoteDevice {
  id: string
  name: string
  ip: string
  connected: boolean
  /** Momento del inicio de sesión y de la última actividad (ms). */
  since: number
  lastSeen: number
  perms: RemotePerms
}

export interface RemoteStatus {
  layout: RemoteLayout
  enabled: boolean
  running: boolean
  error: string | null
  port: number
  /** La página va cifrada (https): hace falta para usar el micrófono del móvil con el asistente. */
  secure: boolean
  pin: string
  /** Direcciones IPv4 de la red local de este ordenador (Wi-Fi, Ethernet…). */
  addresses: Array<{ ip: string; iface: string }>
  devices: RemoteDevice[]
}

/** Qué permiso necesita cada orden. */
export function permFor(a: SundayAction): keyof RemotePerms {
  switch (a.type) {
    case 'selectItem':
    case 'prepareNext':
      return 'navigate'
    case 'videoPlayPause':
    case 'videoVolume':
    case 'timerPlayPause':
      return 'media'
    default:
      return 'project'
  }
}

/** ¿Es una dirección de la red local (o de este mismo equipo)? Todo lo demás se rechaza. */
export function isLocalAddress(raw: string | undefined | null): boolean {
  if (!raw) return false
  let a = raw.trim().toLowerCase()
  if (a.startsWith('::ffff:')) a = a.slice(7)
  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(a)
  if (v4) {
    const [p, q] = [Number(v4[1]), Number(v4[2])]
    return p === 10 || p === 127 || (p === 192 && q === 168) || (p === 172 && q >= 16 && q <= 31) || (p === 169 && q === 254)
  }
  if (a === '::1') return true
  return /^(fe8|fe9|fea|feb)/.test(a) || /^f[cd]/.test(a)
}

/**
 * Qué aparece en el móvil (y qué se puede hacer desde él). Lo que se quita no se ve y el servidor tampoco lo acepta.
 */
export interface RemoteLayout {
  live: boolean
  preview: boolean
  service: boolean
  next: boolean
  golive: boolean
  arrows: boolean
  black: boolean
  white: boolean
  logo: boolean
  clear: boolean
  media: boolean
}
export const LAYOUT_KEYS = ['arrows', 'golive', 'live', 'preview', 'service', 'next', 'black', 'white', 'logo', 'clear', 'media'] as const
export const DEFAULT_LAYOUT: RemoteLayout = { live: true, preview: true, service: true, next: true, golive: true, arrows: true, black: true, white: true, logo: true, clear: true, media: true }
export const LAYOUT_LABEL: Record<keyof RemoteLayout, [string, string]> = {
  arrows: ['Anterior / Siguiente', 'Pasar las diapositivas que están en pantalla'],
  golive: ['Enviar a directo', 'Proyectar lo que está preparado'],
  live: ['Pantalla «En directo»', 'Ver el texto que se está proyectando y saltar a una diapositiva'],
  preview: ['Pantalla «Preparado»', 'Ver lo preparado y elegir su diapositiva'],
  service: ['Lista del servicio', 'Elegir cualquier elemento del servicio'],
  next: ['Preparar el siguiente', 'Botón para preparar el siguiente elemento del servicio'],
  black: ['Negro', 'Pantalla en negro'],
  white: ['Blanco', 'Pantalla en blanco'],
  logo: ['Logo', 'Enseñar el logo'],
  clear: ['Limpiar', 'Quitar el texto y dejar el fondo'],
  media: ['Vídeo y temporizador', 'Pausa y volumen del vídeo, pausa del temporizador']
}
/** Configuraciones rápidas. */
export const LAYOUT_PRESETS: Array<{ id: string; name: string; hint: string; layout: RemoteLayout }> = [
  { id: 'pasar', name: 'Solo pasar diapositivas', hint: 'Anterior, Siguiente y lo que hay en pantalla', layout: { ...DEFAULT_LAYOUT, preview: false, service: false, next: false, golive: false, white: false, logo: false, clear: false, media: false, black: true } },
  { id: 'culto', name: 'Culto', hint: 'Pasar, enviar a directo, preparar el siguiente, negro y logo', layout: { ...DEFAULT_LAYOUT, preview: false, service: false, white: false, clear: false } },
  { id: 'todo', name: 'Completo', hint: 'Todos los controles', layout: { ...DEFAULT_LAYOUT } }
]

/** Qué parte del móvil hace falta para cada orden (null = ninguna). */
export function layoutFor(a: SundayAction): keyof RemoteLayout {
  switch (a.type) {
    case 'next':
    case 'prev':
      return 'arrows'
    case 'gotoLive':
      return 'live'
    case 'goLive':
      return 'golive'
    case 'previewSlide':
      return 'preview'
    case 'selectItem':
      return 'service'
    case 'prepareNext':
      return 'next'
    case 'mode':
      return a.mode
    default:
      return 'media'
  }
}

export const PIN_LENGTH = 6
export const isValidPin = (pin: string): boolean => new RegExp(`^\\d{${PIN_LENGTH}}$`).test(pin)
