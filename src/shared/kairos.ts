/**
 * KAIRÓS — proyectar algo a una hora o dentro de un tiempo (reglas puras, sin Electron ni React).
 * Kairós: en griego del Nuevo Testamento, «el momento oportuno».
 */

export type KairosWhat =
  | { type: 'media'; id: string } // imagen o vídeo de Medios
  | { type: 'feed'; id: string } // fuente (cámara, capturadora…)
  | { type: 'timer'; id: string } // temporizador
  | { type: 'background'; id: string } // fondo de canciones y versículos

export interface KairosPlan {
  id: string
  /** Momento exacto (ms desde 1970). */
  at: number
  what: KairosWhat
  /** Nombre que se enseña («Cuenta atrás 5 min», «Vídeo de bienvenida»…). */
  title: string
}

/** Próxima vez que el reloj marque «HH:MM» (hoy, o mañana si ya pasó). null si el texto no es una hora. */
export function atClock(hhmm: string, now: number): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim())
  if (!m) return null
  const h = Number(m[1])
  const mi = Number(m[2])
  if (h > 23 || mi > 59) return null
  const d = new Date(now)
  d.setHours(h, mi, 0, 0)
  if (d.getTime() <= now) d.setDate(d.getDate() + 1)
  return d.getTime()
}

/** Dentro de min:seg. null si no es un tiempo válido (entre 1 s y 24 h). */
export function atDelay(min: number, sec: number, now: number): number | null {
  const s = Math.round((Number(min) || 0) * 60 + (Number(sec) || 0))
  if (!(s >= 1 && s <= 86400)) return null
  return now + s * 1000
}

/** Cuánto falta, para leer de un vistazo: «45 s», «4:05», «1 h 12 min». */
export function leftText(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000))
  if (s < 60) return `${s} s`
  if (s < 3600) return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
  const m = Math.floor(s / 60)
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`
}

/** Hora de reloj «11:05» de un momento. */
export const clockOf = (at: number): string => {
  const d = new Date(at)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/** Lo que toca ya (vencido) y lo que queda, en orden de hora. */
export function due(plans: KairosPlan[], now: number): { fire: KairosPlan[]; rest: KairosPlan[] } {
  const sorted = [...plans].sort((a, b) => a.at - b.at)
  return { fire: sorted.filter((p) => p.at <= now), rest: sorted.filter((p) => p.at > now) }
}

/** Al abrir el programa: lo que se pasó de hora mientras estaba cerrado NO se proyecta (sorpresas, no). */
export function restore(raw: unknown, now: number): KairosPlan[] {
  if (!Array.isArray(raw)) return []
  return raw.filter(
    (p): p is KairosPlan =>
      !!p && typeof p.id === 'string' && typeof p.at === 'number' && p.at > now && typeof p.title === 'string' &&
      !!p.what && ['media', 'feed', 'timer', 'background'].includes(p.what.type) && typeof p.what.id === 'string'
  )
}
