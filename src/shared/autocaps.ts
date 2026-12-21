/**
 * Mayúsculas automáticas en la letra de las canciones: al terminar de escribir una palabra (espacio, signo o salto
 * de línea) se corrige si está en la lista: «dios» → «Dios», «jesus» → «Jesús», «espiritu santo» → «Espíritu Santo».
 *
 * - Solo corrige palabras escritas en minúscula (o sin tildes); nunca toca algo escrito en MAYÚSCULAS.
 * - Solo actúa sobre la palabra recién terminada: si el usuario la vuelve a poner en minúscula, se respeta.
 * - Al pegar una letra entera se revisa todo el texto.
 * - La lista se puede ampliar y se pueden quitar palabras desde Ajustes.
 */

/** Lista inicial. Las de varias palabras se corrigen juntas («Rey de reyes» deja «reyes» en minúscula). */
export const DEFAULT_CAPS: readonly string[] = [
  // Dios
  'Dios', 'Jesús', 'Jesucristo', 'Cristo', 'Mesías', 'Emanuel', 'Jehová', 'Yahvé', 'Adonai', 'Elohim', 'Abba',
  'Señor', 'Padre', 'Salvador', 'Redentor', 'Todopoderoso', 'Altísimo', 'Omnipotente', 'Creador', 'Consolador',
  'Cordero', 'Rey', 'Espíritu Santo', 'Santo Espíritu', 'Espíritu de Dios', 'Hijo de Dios', 'Hijo del Hombre',
  'Rey de reyes', 'Señor de señores', 'Príncipe de Paz', 'Cordero de Dios', 'León de Judá', 'Buen Pastor',
  'Pan de Vida', 'Alfa y Omega', 'Yo Soy', 'Gran Yo Soy', 'Verbo', 'Admirable', 'Consejero', 'Santo de Israel',
  // nombres y lugares bíblicos
  'Israel', 'Sion', 'Jerusalén', 'Belén', 'Nazaret', 'Galilea', 'Jordán', 'Egipto', 'Judá', 'Canaán', 'Sinaí',
  'Calvario', 'Gólgota', 'Getsemaní', 'Edén', 'Babilonia', 'Abraham', 'Isaac', 'Jacob', 'Moisés', 'David',
  'Salomón', 'Elías', 'María', 'José', 'Pedro', 'Pablo', 'Juan', 'Biblia'
]

export interface CapsDict {
  map: Map<string, string[]>
  max: number
}

const strip = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const hasMarks = (s: string): boolean => s.normalize('NFD') !== s.normalize('NFD').replace(/\p{M}/gu, '')

/** Prepara el diccionario: lista inicial + añadidas por el usuario − las que ha desactivado. */
export function buildCapsDict(extra: readonly string[] = [], off: readonly string[] = []): CapsDict {
  const offKeys = new Set(off.map((w) => w.trim().split(/\s+/).map(strip).join(' ')))
  const map = new Map<string, string[]>()
  let max = 1
  for (const entry of [...DEFAULT_CAPS, ...extra]) {
    const words = entry.trim().split(/\s+/).filter(Boolean)
    if (!words.length) continue
    const key = words.map(strip).join(' ')
    if (offKeys.has(key)) continue
    map.set(key, words)
    max = Math.max(max, words.length)
  }
  return { map, max }
}

interface Tok {
  s: string
  i: number
}

function tokens(text: string): Tok[] {
  return [...text.matchAll(/[\p{L}\p{M}]+/gu)].map((m) => ({ s: m[0], i: m.index! }))
}

/** ¿Hay que cambiar lo escrito por la forma correcta? */
function needsFix(typed: string, good: string): boolean {
  if (typed === good || typed.length !== good.length) return false
  if (typed.slice(1) !== typed.slice(1).toLowerCase()) return false // MAYÚSCULAS o mezcla: decisión del usuario
  const lowerFirst = typed[0] !== typed[0].toUpperCase()
  const missingAccents = !hasMarks(typed) && hasMarks(good)
  return lowerFirst || missingAccents
}

function fixEndingAt(text: string, toks: Tok[], last: number, dict: CapsDict): string {
  for (let n = Math.min(dict.max, last + 1); n >= 1; n--) {
    const seq = toks.slice(last - n + 1, last + 1)
    // las palabras de una expresión tienen que estar en la misma línea, separadas solo por espacios
    if (seq.some((t, j) => j > 0 && !/^[ \t]+$/.test(text.slice(seq[j - 1].i + seq[j - 1].s.length, t.i)))) continue
    const words = dict.map.get(seq.map((t) => strip(t.s)).join(' '))
    if (!words) continue
    seq.forEach((t, j) => {
      const cur = text.slice(t.i, t.i + t.s.length)
      if (needsFix(cur, words[j])) text = text.slice(0, t.i) + words[j] + text.slice(t.i + t.s.length)
    })
    return text
  }
  return text
}

/** Tras escribir un separador en `sepIndex`: corrige la palabra (o expresión) que termina justo ahí. */
export function capsAfterTyping(text: string, sepIndex: number, dict: CapsDict): string {
  const toks = tokens(text.slice(0, sepIndex))
  const last = toks[toks.length - 1]
  if (!last || last.i + last.s.length !== sepIndex) return text
  return fixEndingAt(text, toks, toks.length - 1, dict)
}

/** Revisa todo el texto (al pegar). La longitud no cambia, así que el cursor se queda donde estaba. */
export function capsAll(text: string, dict: CapsDict): string {
  const toks = tokens(text)
  for (let i = 0; i < toks.length; i++) text = fixEndingAt(text, toks, i, dict)
  return text
}

/** Caracteres que terminan una palabra al escribir. */
export const CAPS_SEPARATOR = /^[\s.,;:!?¡¿)"'»\]-]$/
