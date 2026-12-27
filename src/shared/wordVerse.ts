/**
 * Palabra dentro de versículos reales (vídeo «Entre líneas» de GOD'S FAM MEDIA).
 * Reglas puras, sin base de datos: buscar una palabra entera sin mirar mayúsculas ni acentos y repartir los
 * resultados por toda la Biblia. El repositorio de Biblias las usa para preparar los contextos.
 */

/** Minúsculas sin acentos, con la misma longitud que el texto original (NFC). */
export const fold = (s: string): string =>
  s
    .normalize('NFC')
    .split('')
    .map((c) => c.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().charAt(0) || c)
    .join('')

const isLetter = (c: string | undefined): boolean => !!c && /[\p{L}\p{N}]/u.test(c)

/**
 * Dónde está la palabra entera en el texto (sin mirar mayúsculas ni acentos). Con plural=true acepta también la
 * palabra con -s o -es (familia → familias). Devuelve la posición y la longitud en el texto original.
 */
export function findWord(text: string, word: string, plural = false): { at: number; len: number } | null {
  const t = fold(text)
  const w = fold(word.trim())
  if (!w) return null
  let from = 0
  for (;;) {
    const i = t.indexOf(w, from)
    if (i < 0) return null
    from = i + 1
    if (isLetter(t[i - 1])) continue
    const end = i + w.length
    if (!isLetter(t[end])) return { at: i, len: end - i }
    if (plural) {
      if (t[end] === 's' && !isLetter(t[end + 1])) return { at: i, len: end + 1 - i }
      if (t.slice(end, end + 2) === 'es' && !isLetter(t[end + 2])) return { at: i, len: end + 2 - i }
    }
  }
}

/** Elige hasta max elementos repartidos por toda la lista (no todos del Génesis). */
export function spread<T>(list: T[], max: number): T[] {
  if (list.length <= max) return list.slice()
  const out: T[] = []
  for (let i = 0; i < max; i++) out.push(list[Math.floor(((i + 0.5) * list.length) / max)])
  return out
}

/** Un trozo de Biblia para una página del vídeo: texto seguido con números de versículo y dónde está la palabra. */
export interface WordContext {
  /** Texto de varios versículos seguidos («16 Porque de tal manera… 17 Porque no envió…»). */
  ctx: string
  /** Posición y longitud de la palabra dentro de ctx (-1 si es un trozo de relleno). */
  at: number
  len: number
  /** Cita del versículo con la palabra, p. ej. «Juan 3:16 (RVR1960)». */
  ref: string
}

/** Respuesta de shop:verses: contextos por palabra (vacío si no sale) y relleno para el resto de páginas. */
export interface WordVerses {
  bible: string
  words: Record<string, WordContext[]>
  fill: WordContext[]
}

/** Las palabras que se pueden pedir: hasta 12, de 1 a 40 letras. */
export function cleanWords(input: unknown): string[] {
  if (!Array.isArray(input)) return []
  const out: string[] = []
  for (const w of input.slice(0, 12)) {
    if (typeof w !== 'string') continue
    const s = w.normalize('NFC').trim().slice(0, 40)
    if (s && /[\p{L}\p{N}]/u.test(s) && !out.includes(s)) out.push(s)
  }
  return out
}
