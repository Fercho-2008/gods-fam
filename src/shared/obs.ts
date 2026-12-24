/**
 * OBS (0.6.0): conexión local con obs-websocket (viene con OBS 28+, 127.0.0.1:4455). Tipos y reglas puras, sin red,
 * para poder probarlas. La conexión vive en el proceso principal (src/main/obs/link.ts).
 */

export const OBS_HOST = '127.0.0.1'
export const OBS_DEFAULT_PORT = 4455

export interface ObsStatus {
  /** off = desactivado en Configuración · waiting = OBS cerrado o sin servidor (reintenta solo) · auth = contraseña mal o falta */
  state: 'off' | 'waiting' | 'connecting' | 'connected' | 'auth'
  message: string
  streaming: boolean
  recording: boolean
  scene: string | null
  hasPassword: boolean
  /** Versión de OBS (solo conectado). */
  version: string | null
}

export const OBS_OFF: ObsStatus = { state: 'off', message: 'Desactivado', streaming: false, recording: false, scene: null, hasPassword: false, version: null }

export interface ObsAlert {
  kind: 'stream-lost' | 'stream-reconnecting' | 'record-stopped' | 'frames' | 'closed'
  text: string
}

export type ObsAction =
  | { type: 'scenes' }
  | { type: 'setScene'; name: string }
  | { type: 'transitions' }
  | { type: 'setTransition'; name?: string; ms?: number }
  | { type: 'record'; on: boolean }
  | { type: 'stream'; on: boolean }

export interface ObsResult {
  ok: boolean
  message: string
  items?: string[]
  current?: string | null
}

/** Suscripción a eventos de obs-websocket: escenas (1<<2), transiciones (1<<4) y salidas (1<<6). Nada de audio ni fuentes. */
export const OBS_EVENTS = (1 << 2) | (1 << 4) | (1 << 6)

export const ALERT_TEXT: Record<ObsAlert['kind'], string> = {
  'stream-lost': 'La emisión de OBS se ha cortado.',
  'stream-reconnecting': 'La emisión de OBS se ha cortado y está intentando reconectar.',
  'record-stopped': 'La grabación de OBS se ha parado.',
  frames: 'La emisión de OBS está perdiendo fotogramas. Puede que la conexión a Internet vaya justa.',
  closed: 'OBS se ha cerrado mientras emitía o grababa.'
}

export interface FrameSample {
  at: number
  skipped: number
  total: number
}

/**
 * ¿Avisar de fotogramas perdidos? Entre dos muestras de GetStreamStatus: más de un 5 % perdidos y al menos 30.
 * Como mucho un aviso cada 2 minutos (``lastAlert``).
 */
export function framesAlert(prev: FrameSample | null, cur: FrameSample, lastAlert: number): boolean {
  if (!prev || cur.total <= prev.total || cur.skipped < prev.skipped) return false
  const skipped = cur.skipped - prev.skipped
  const total = cur.total - prev.total
  return skipped >= 30 && skipped / total > 0.05 && cur.at - lastAlert >= 120000
}

/** Estado de una salida (emisión o grabación) según el evento de OBS. */
export function outputActive(state: string | undefined, active: boolean | undefined): boolean {
  if (typeof active === 'boolean') return active
  return state === 'OBS_WEBSOCKET_OUTPUT_STARTED' || state === 'OBS_WEBSOCKET_OUTPUT_RECONNECTED'
}
