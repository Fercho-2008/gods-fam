/**
 * Interpreta referencias bíblicas escritas a mano:
 *   "Juan 3:16"  "jn 3 16"  "1 cor 13:4-7"  "1co13.4-7"  "salmo 23"  "Ap 22:20-21"
 * Sin depender de una traducción concreta: recibe la lista de libros de la Biblia activa.
 */
import type { BibleBook } from '@shared/types'

export const norm = (s: string): string =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '')

/** Abreviaturas españolas habituales que no siempre coinciden con el nombre del libro. */
const EXTRA: Record<number, string[]> = {
  1: ['gen', 'gn'], 2: ['ex', 'exo'], 3: ['lev', 'lv'], 4: ['num', 'nm'], 5: ['deut', 'dt'], 6: ['jos'],
  7: ['jue', 'jc'], 8: ['rt'], 9: ['1sam', '1s'], 10: ['2sam', '2s'], 11: ['1re', '1r'], 12: ['2re', '2r'],
  13: ['1cr', '1cro'], 14: ['2cr', '2cro'], 15: ['esd'], 16: ['neh'], 17: ['est'], 18: ['jb'],
  19: ['sal', 'salmo', 'sl', 'ps'], 20: ['pr', 'prov'], 21: ['ec', 'ecl', 'qo'], 22: ['cant', 'cnt', 'ct'],
  23: ['is'], 24: ['jer'], 25: ['lam'], 26: ['ez', 'eze'], 27: ['dn'], 28: ['os'], 29: ['jl'], 30: ['am'],
  31: ['abd'], 32: ['jon'], 33: ['miq'], 34: ['nah'], 35: ['hab'], 36: ['sof'], 37: ['hag', 'ag'], 38: ['zac'],
  39: ['mal'], 40: ['mt', 'mat'], 41: ['mr', 'mc', 'mar'], 42: ['lc', 'luc'], 43: ['jn', 'jua'], 44: ['hch', 'hech'],
  45: ['ro', 'rom'], 46: ['1co', '1cor'], 47: ['2co', '2cor'], 48: ['ga', 'gal'], 49: ['ef'], 50: ['fil', 'flp'],
  51: ['col'], 52: ['1ts', '1tes'], 53: ['2ts', '2tes'], 54: ['1ti', '1tim'], 55: ['2ti', '2tim'], 56: ['tit'],
  57: ['flm'], 58: ['he', 'heb'], 59: ['stg', 'sant'], 60: ['1p', '1pe', '1ped'], 61: ['2p', '2pe', '2ped'],
  62: ['1jn'], 63: ['2jn'], 64: ['3jn'], 65: ['jud'], 66: ['ap', 'apoc']
}

export interface ParsedRef {
  book: number
  chapter: number
  from: number | null
  to: number | null
}

export function findBook(books: BibleBook[], text: string): BibleBook | null {
  const q = norm(text)
  if (!q) return null
  const keys = (b: BibleBook): string[] => [norm(b.name), norm(b.abbrev), norm(b.altName), ...(EXTRA[b.number] ?? [])].filter(Boolean)
  // 1) coincidencia exacta  2) prefijo del nombre  3) prefijo de cualquier clave
  return (
    books.find((b) => keys(b).includes(q)) ??
    books.find((b) => norm(b.name).startsWith(q)) ??
    books.find((b) => keys(b).some((k) => k.startsWith(q))) ??
    null
  )
}

export function parseReference(books: BibleBook[], input: string): ParsedRef | null {
  const s = input.trim().replace(/\s+/g, ' ')
  // libro (puede empezar por 1/2/3) + capítulo + [separador versículo [- versículo]]
  const m = /^((?:[123]\s*)?[^\d]+?)\s*(\d{1,3})(?:\s*[:.,\s]\s*(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?)?\s*$/i.exec(s)
  if (!m) return null
  const book = findBook(books, m[1])
  if (!book) return null
  const chapter = Number(m[2])
  if (chapter < 1 || chapter > book.chapters) return null
  const from = m[3] ? Number(m[3]) : null
  let to = m[4] ? Number(m[4]) : from
  if (from !== null && to !== null && to < from) to = from
  return { book: book.number, chapter, from, to }
}

export function formatReference(bookName: string, chapter: number, from: number, to: number): string {
  return `${bookName} ${chapter}:${from}${to > from ? `-${to}` : ''}`
}
