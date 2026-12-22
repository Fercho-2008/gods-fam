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
  enabled: boolean
  running: boolean
  error: string | null
  port: number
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

export const PIN_LENGTH = 6
export const isValidPin = (pin: string): boolean => new RegExp(`^\\d{${PIN_LENGTH}}$`).test(pin)
