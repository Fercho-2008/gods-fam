/**
 * Capas que van ENCIMA de lo proyectado sin cambiarlo: alertas (avisos) y el reloj de esquina.
 * Reglas puras: las usan la ventana principal (para saber cuándo termina una alerta) y la proyección (para dibujarla).
 */

export type AlertMode = 'scroll' | 'fixed'
export type OverlaySize = 'small' | 'medium' | 'large'

export interface AlertConfig {
  text: string
  /** scroll = el texto pasa de derecha a izquierda · fixed = franja quieta. */
  mode: AlertMode
  pos: 'top' | 'bottom'
  color: string
  bg: string
  size: OverlaySize
  /** Veces que pasa el texto (modo scroll). */
  repeat: number
  /** Segundos que se ve (modo fijo). */
  seconds: number
}

export interface Alert extends AlertConfig {
  id: string
  name: string
  createdAt: string
}

/** Alerta en pantalla (la que se está viendo). */
export interface AlertRun extends AlertConfig {
  run: string
  startedAt: number
}

export const DEFAULT_ALERT: AlertConfig = {
  text: '',
  mode: 'scroll',
  pos: 'bottom',
  color: '#ffffff',
  bg: '#b30d0c',
  size: 'medium',
  repeat: 2,
  seconds: 15
}

/** Altura de la letra en el lienzo de 1920 px. */
export const ALERT_FONT: Record<OverlaySize, number> = { small: 44, medium: 60, large: 84 }

/**
 * Segundos que tarda el texto en cruzar la pantalla una vez. Depende solo de la configuración (no de medir nada),
 * así la ventana principal y la proyección calculan lo mismo: unos 300 px por segundo en el lienzo de 1920 px.
 */
export function scrollPassSeconds(a: Pick<AlertConfig, 'text' | 'size'>): number {
  const textPx = a.text.length * ALERT_FONT[a.size] * 0.56
  return Math.max(6, Math.round(((1920 + textPx) / 300) * 10) / 10)
}

/** Duración total de una alerta en pantalla (ms). */
export function alertDurationMs(a: AlertConfig): number {
  return a.mode === 'scroll' ? scrollPassSeconds(a) * Math.max(1, a.repeat) * 1000 : Math.max(1, a.seconds) * 1000
}

export type ClockPos = 'tl' | 'tr' | 'bl' | 'br'

export interface ClockConfig {
  /** time = hora actual · until = cuenta atrás hasta una hora (p. ej. el inicio del culto). */
  kind: 'time' | 'until'
  until: string
  pos: ClockPos
  size: OverlaySize
  seconds: boolean
}

export const DEFAULT_CLOCK: ClockConfig = { kind: 'time', until: '11:00', pos: 'br', size: 'medium', seconds: false }

export const CLOCK_FONT: Record<OverlaySize, number> = { small: 46, medium: 64, large: 92 }

/** Texto del reloj en un momento dado. */
export function clockText(c: ClockConfig, now: Date = new Date()): string {
  const two = (n: number): string => String(n).padStart(2, '0')
  if (c.kind === 'time') return `${two(now.getHours())}:${two(now.getMinutes())}${c.seconds ? ':' + two(now.getSeconds()) : ''}`
  const [h, m] = c.until.split(':').map(Number)
  const target = new Date(now)
  target.setHours(h, m, 0, 0)
  let left = Math.round((target.getTime() - now.getTime()) / 1000)
  // si la hora ya pasó hace más de 12 h, es la de mañana; si pasó hace poco, se queda en 0
  if (left < -12 * 3600) left += 24 * 3600
  left = Math.max(0, left)
  const hh = Math.floor(left / 3600)
  const mm = Math.floor((left % 3600) / 60)
  const ss = left % 60
  return hh ? `${hh}:${two(mm)}:${two(ss)}` : `${two(mm)}:${two(ss)}`
}
