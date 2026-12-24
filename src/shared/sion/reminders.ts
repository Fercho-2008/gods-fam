/**
 * Recordatorios amables de SION (0.6.0): opcionales y apagados por defecto. El usuario apunta la hora de inicio de cada
 * culto por día de la semana y con cuánta antelación quiere el aviso. Reglas puras para poder probarlas.
 */

export interface ServiceTime {
  /** 0 = domingo … 6 = sábado (como Date.getDay) */
  day: number
  /** «HH:MM» */
  time: string
}

export const DAY_NAMES = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
export const LEAD_CHOICES = [10, 15, 20, 30, 45, 60]

const minutesOf = (hhmm: string): number | null => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm)
  if (!m) return null
  const h = Number(m[1]), mi = Number(m[2])
  return h < 24 && mi < 60 ? h * 60 + mi : null
}

/** Texto del aviso. */
export function reminderText(lead: number, time: string): string {
  const head = lead === 60 ? 'Queda una hora' : `Quedan ${lead} minutos`
  return `${head} para el culto de las ${time.replace(/^0(\d)/, '$1')}. Si quiere, diga «haz un chequeo» y lo reviso todo.`
}

/**
 * ¿Toca avisar ahora? Avisa dentro de una ventana de 3 minutos desde «hora − antelación», una sola vez por culto y día
 * (la clave se guarda fuera). Si se enciende el programa ya dentro del margen, no avisa tarde.
 */
export function dueReminder(times: ServiceTime[], lead: number, now: Date, said: Set<string>): { key: string; text: string } | null {
  const today = now.getDay()
  const nowMin = now.getHours() * 60 + now.getMinutes()
  const date = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`
  for (const t of times) {
    if (t.day !== today) continue
    const start = minutesOf(t.time)
    if (start === null) continue
    const at = start - lead
    if (nowMin >= at && nowMin < at + 3) {
      const key = `${date} ${t.time}`
      if (said.has(key)) continue
      return { key, text: reminderText(lead, t.time) }
    }
  }
  return null
}
