/**
 * Registro «lo que hizo SION hoy» (0.6.0) y favoritos por voz: reglas puras para poder probarlas.
 */

export interface LogEntry {
  /** hora (ms) */
  at: number
  /** lo que oyó */
  heard: string
  /** lo que respondió (resume lo que hizo) */
  said: string
}

/** Clave del día (el registro empieza de cero cada día). */
export const dayKey = (d = new Date()): string => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`

const hhmm = (t: number): string => new Date(t).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })

/** Lo que dice SION a «¿qué has hecho hoy?»: cuántas cosas y las tres últimas. */
export function logSummary(items: LogEntry[]): string {
  if (!items.length) return 'Hoy todavía no he hecho nada.'
  const last = items.slice(-3).reverse().map((e) => `${e.said.replace(/[.!]+$/, '')} (a las ${hhmm(e.at)})`)
  const head = items.length === 1 ? 'Hoy he hecho una cosa' : `Hoy he hecho ${items.length} cosas`
  if (items.length === 1) return `${head}: ${last[0]}.`
  return `${head}. Lo último: ${last[0]}${last[1] ? `; antes, ${last[1]}` : ''}${last[2] ? `; y antes, ${last[2]}` : ''}.`
}

/** Respuestas que no cuentan como «algo hecho» (preguntas, no entendidos, consultas). */
export function worthLogging(said: string): boolean {
  return !/^(¿perdone\?|sigo sin entenderle|no he entendido|no encuentro|no hay|no tengo|no puedo|hoy he hecho|hoy todavía|recuerdo|todavía no)/i.test(said.trim())
}

export interface Favorite {
  name: string
  kind: 'background'
  mediaId: string
}

const fold = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/^(el|la|los|las|de|del)\s+/g, '').replace(/\s+/g, ' ').trim()

/** Favorito con ese nombre («el de siempre», «navidad»…), tolerando artículos y acentos. */
export function findFavorite(favs: Favorite[], query: string): Favorite | null {
  const q = fold(query).replace(/^(fondo|el fondo)\s+/, '')
  return favs.find((f) => fold(f.name) === q) ?? favs.find((f) => fold(f.name).replace(/^de\s+/, '') === q.replace(/^de\s+/, '')) ?? null
}
