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

// ------------------------------------------------------------------ cuadro de TRES casillas (como EasyWorship)

export interface RefFields {
  book: [number, number]
  chapter: [number, number]
  verse: [number, number]
}
export type RefField = 'book' | 'chapter' | 'verse'
export type RefEdit = { value: string; selStart: number; selEnd: number } | 'ignore' | 'nope' | 'join' | null

const FULL_REF = /^(.*?\S)(\s+)(\d+)(\s*:\s*)(\d+(?:\s*-\s*\d+)?)\s*$/

/** Dónde está cada casilla en «Libro C:V» (null si el cuadro no tiene una cita completa). */
export function refFields(value: string): RefFields | null {
  const m = FULL_REF.exec(value)
  if (!m) return null
  const b = m[1].length
  const c = b + m[2].length
  const v = c + m[3].length + m[4].length
  return { book: [0, b], chapter: [c, c + m[3].length], verse: [v, v + m[5].length] }
}

/** Casilla en la que está el cursor (o la selección). */
export function fieldAt(f: RefFields, pos: number): RefField {
  if (pos <= f.book[1]) return 'book'
  if (pos <= f.chapter[1]) return 'chapter'
  return 'verse'
}

const ORDER: RefField[] = ['book', 'chapter', 'verse']

/**
 * Una tecla en el cuadro de la cita, copiado de EasyWorship: tres casillas (libro, capítulo, versículo) que siempre se ven.
 * - Clic o flechas ← → eligen la casilla (queda seleccionada en azul; las flechas dan la vuelta).
 * - Espacio o «:» pasan del libro al capítulo y del capítulo al versículo; en el versículo, Espacio añade el siguiente ('join').
 * - Letras en el libro: lo autocompletan (si el libro actual encaja, se queda). Libro nuevo → capítulo y versículo 1:1.
 * - Un número en el libro o en el capítulo es el capítulo (el versículo pasa a 1); en el versículo, el versículo.
 * - Letras con el cursor en los números no hacen nada. Retroceso selecciona la casilla y luego la anterior.
 * Devuelve null cuando la tecla se deja tal cual (Intro, Tab…, o si el cuadro no tiene una cita completa).
 */
/** Límites de la cita actual: capítulos del libro y versículos de un capítulo (sin dato = no se limita). */
export interface RefLimits {
  chapters?: number
  verses?: (chapter: number) => number | undefined
}

export function refKey<B extends BookLike>(value: string, selStart: number, selEnd: number, key: string, books: readonly B[], limits?: RefLimits): RefEdit {
  const f = refFields(value)
  if (!f || !books.length) return null
  const m = FULL_REF.exec(value)!
  const book = m[1]
  const field = fieldAt(f, selStart)
  const whole = (k: RefField): boolean => selStart === f[k][0] && selEnd === f[k][1]
  const select = (k: RefField): RefEdit => ({ value, selStart: f[k][0], selEnd: f[k][1] })
  const caret = (v: string, at: number): RefEdit => ({ value: v, selStart: at, selEnd: at })

  if (key === 'ArrowLeft' || key === 'ArrowRight') {
    const i = ORDER.indexOf(field)
    return select(ORDER[(i + (key === 'ArrowLeft' ? 2 : 1)) % 3])
  }
  if (key === ' ' || key === ':') {
    if (field === 'book') return select('chapter')
    if (field === 'chapter') return select('verse')
    return key === ' ' ? 'join' : 'ignore'
  }
  if (key === 'Backspace') {
    if (field === 'book' && selStart > 0 && !whole('book')) {
      // «Jua[n]» → «Ju[an]»: una letra menos de lo escrito, se vuelve a proponer
      const prefix = book.slice(0, Math.max(0, selStart - 1))
      if (!prefix) return select('book')
      const cur = books.find((x) => x.name === book)
      const b = cur && norm(cur.name).startsWith(norm(prefix)) ? cur : completeBook(prefix, books) ?? cur
      return b ? { value: `${b.name}${value.slice(f.book[1])}`, selStart: typedLength(prefix, b.name), selEnd: b.name.length } : select('book')
    }
    if (whole(field)) return select(ORDER[(ORDER.indexOf(field) + 2) % 3])
    return select(field)
  }
  if (key === 'Delete') return 'ignore'
  if (key.length !== 1) return null

  const letter = /^\p{L}$/u.test(key)
  const digit = /^\d$/.test(key)
  // libro con número delante («1 Juan»): un 1-3 con el libro entero seleccionado empieza el nombre
  const bookNum = digit && /^[1-3]$/.test(key) && whole('book') && !!completeBook(key, books)
  if (field === 'book' && (letter || bookNum)) {
    const prefix = (whole('book') ? '' : book.slice(0, selStart)) + key
    const cur = books.find((x) => x.name === book)
    const b = cur && norm(cur.name).startsWith(norm(prefix)) ? cur : completeBook(prefix, books)
    if (!b) return 'nope'
    const rest = b === cur ? value.slice(f.book[1]) : ' 1:1'
    return { value: `${b.name}${rest}`, selStart: typedLength(prefix, b.name), selEnd: b.name.length }
  }
  if (letter) return 'ignore'
  if (!digit) return 'ignore'
  // número en el libro → capítulo nuevo; en el capítulo, se escribe encima o se añade (máx. 3 cifras); el versículo vuelve a 1
  if (field === 'book' || field === 'chapter') {
    const old = value.slice(f.chapter[0], f.chapter[1])
    const max = limits?.chapters
    // solo capítulos que existen: si al añadir la cifra se pasa, empieza de nuevo con ella; un 0 o una cifra imposible no entra
    let ch = field === 'chapter' && selStart === selEnd && old.length < 3 ? old + key : key
    if (max && (Number(ch) > max || Number(ch) < 1)) ch = key
    if (Number(ch) < 1 || (max && Number(ch) > max)) return 'nope'
    const v = `${book} ${ch}:1`
    return caret(v, book.length + 1 + ch.length)
  }
  const old = value.slice(f.verse[0], f.verse[1])
  const vmax = limits?.verses?.(Number(value.slice(f.chapter[0], f.chapter[1])))
  // solo versículos que existen en ese capítulo (igual que el capítulo)
  let vs = selStart === selEnd && /^\d{1,2}$/.test(old) ? old + key : key
  if (vmax && (Number(vs) > vmax || Number(vs) < 1)) vs = key
  if (Number(vs) < 1 || (vmax && Number(vs) > vmax)) return 'nope'
  const v = value.slice(0, f.verse[0]) + vs
  return caret(v, v.length)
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
