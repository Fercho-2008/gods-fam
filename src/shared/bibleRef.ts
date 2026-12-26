/**
 * Cuadro de cita bíblica como en los programas de proyección clásicos: LIBRO CAPÍTULO:VERSÍCULO.
 * - Mientras escribes el libro se propone el nombre completo («jua» → «Juan», con lo que falta seleccionado).
 * - Espacio o → aceptan el libro y pasan al capítulo; después Espacio o → pasan al versículo («Juan 3» → «Juan 3:»).
 * - Intro proyecta la cita.
 */

interface BookLike {
  number: number
  name: string
  abbrev?: string
}

const norm = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[\s.]+/g, '')

/** ¿El texto es solo (parte de) un nombre de libro, sin capítulo todavía? «1 jua», «gén», «cantar de» */
export function isBookPart(t: string): boolean {
  return /^\s*[1-3]?\s*\p{L}[\p{L}\s.]*$/u.test(t)
}

/** Primer libro (en orden bíblico) cuyo nombre o abreviatura empieza por lo escrito. */
export function completeBook<B extends BookLike>(typed: string, books: readonly B[]): B | null {
  const t = norm(typed)
  if (!t) return null
  return books.find((b) => norm(b.name).startsWith(t)) ?? books.find((b) => b.abbrev && norm(b.abbrev).startsWith(t)) ?? null
}

/** Distancia de edición (letras cambiadas, quitadas o añadidas) entre dos palabras cortas. */
function distance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0]
    row[0] = i
    for (let j = 1; j <= b.length; j++) {
      const cur = row[j]
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1))
      prev = cur
    }
  }
  return row[b.length]
}

/**
 * Libro mal escrito → el más parecido («jhuan» → Juan, «juana» → Juan, «genesis» → Génesis).
 * Primero lo que empieza igual; si no, el nombre a 1 letra de distancia (2 en nombres largos). null si no se parece a ninguno.
 */
export function fixBook<B extends BookLike>(typed: string, books: readonly B[]): B | null {
  const exact = completeBook(typed, books)
  if (exact) return exact
  const t = norm(typed)
  if (t.length < 3) return null
  let best: B | null = null
  let bestD = (t.length > 5 ? 2 : 1) + 1
  for (const b of books) {
    const n = norm(b.name)
    // contra el nombre entero y contra su principio del mismo largo (por si aún no se ha escrito entero)
    const d = Math.min(distance(t, n), distance(t, n.slice(0, t.length)))
    if (d < bestD) {
      best = b
      bestD = d
    }
  }
  return best
}

/**
 * Cuadro de cita: ¿se deja escribir esto? Mientras se escribe el nombre del libro solo valen letras que siguen
 * siendo el principio de algún libro (no deja escribir «jhuan» ni «juana»). Con capítulo o versículo, siempre.
 */
export function refInputOk<B extends BookLike>(text: string, books: readonly B[]): boolean {
  if (!books.length || !isBookPart(text)) return true
  return !!completeBook(text, books)
}

/** Cuántos caracteres del nombre del libro corresponden a lo ya escrito (para seleccionar solo lo que falta). */
export function typedLength(typed: string, name: string): number {
  const t = norm(typed)
  for (let k = 0; k <= name.length; k++) if (norm(name.slice(0, k)).length >= t.length) return k
  return name.length
}

export type RefStep =
  | { kind: 'book'; text: string; book: number }
  | { kind: 'verse'; text: string }
  | null

/**
 * Qué hace Espacio / → en este momento.
 * - Escribiendo el libro y hay uno que encaja: «Juan » (pasa al capítulo).
 * - Con libro y capítulo: «Juan 3:» (pasa al versículo).
 * - Si no, null y la tecla funciona normal (p. ej. para buscar palabras).
 */
export function nextStep<B extends BookLike>(text: string, books: readonly B[]): RefStep {
  if (isBookPart(text)) {
    const b = completeBook(text, books)
    return b ? { kind: 'book', text: b.name + ' ', book: b.number } : null
  }
  const m = /^(.*\S)\s+(\d{1,3})$/.exec(text)
  if (m && completeBook(m[1], books)) return { kind: 'verse', text: `${m[1]} ${m[2]}:` }
  return null
}

export interface LastRef {
  chapter: number
  verse: number
}

/**
 * Completa la cita al pulsar Intro, respetando siempre lo escrito:
 * «juan» → «Juan 1:1» (o el capítulo y versículo de la última vez), «juan1» / «juan 3» → «Juan 3:1»
 * (o el último versículo si la última vez fue ese mismo capítulo). Con versículo, se deja igual.
 * Devuelve null si el texto no es una cita (entonces se buscan palabras).
 */
export function completeRef<B extends BookLike>(text: string, books: readonly B[], last: (book: number) => LastRef | undefined): string | null {
  const m = /^\s*([1-3]?\s*\p{L}[\p{L}\s.]*?)\s*(\d{1,3})?\s*(?::\s*(\d{1,3}(?:\s*-\s*\d{1,3})?)\s*)?:?\s*$/u.exec(text)
  if (!m) return null
  // con capítulo se corrige el libro mal escrito («jhuan 3:16» → Juan 3:16); sin número, solo si casi seguro es un libro
  const b = completeBook(m[1], books) ?? (m[2] || norm(m[1]).length >= 4 ? fixBook(m[1], books) : null)
  if (!b) return null
  const prev = last(b.number)
  const chapter = m[2] ? Number(m[2]) : (prev?.chapter ?? 1)
  const verse = m[3] ? m[3].replace(/\s+/g, '') : String(prev && prev.chapter === chapter ? prev.verse : 1)
  return `${b.name} ${chapter}:${verse}`
}
