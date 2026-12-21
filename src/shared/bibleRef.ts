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
  const b = completeBook(m[1], books)
  if (!b) return null
  const prev = last(b.number)
  const chapter = m[2] ? Number(m[2]) : (prev?.chapter ?? 1)
  const verse = m[3] ? m[3].replace(/\s+/g, '') : String(prev && prev.chapter === chapter ? prev.verse : 1)
  return `${b.name} ${chapter}:${verse}`
}
