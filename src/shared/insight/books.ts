/**
 * Libros de la Biblia (orden protestante, 1–66, el mismo número que usan las Biblias instaladas) con la abreviatura
 * que usa la base temática de INSIGHT y su nombre en español.
 */
export const BOOKS: Array<[abbr: string, name: string]> = [
  ['Gn', 'Génesis'], ['Ex', 'Éxodo'], ['Lv', 'Levítico'], ['Nm', 'Números'], ['Dt', 'Deuteronomio'], ['Jos', 'Josué'],
  ['Jue', 'Jueces'], ['Rt', 'Rut'], ['1S', '1 Samuel'], ['2S', '2 Samuel'], ['1R', '1 Reyes'], ['2R', '2 Reyes'],
  ['1Cr', '1 Crónicas'], ['2Cr', '2 Crónicas'], ['Esd', 'Esdras'], ['Neh', 'Nehemías'], ['Est', 'Ester'], ['Job', 'Job'],
  ['Sal', 'Salmos'], ['Pr', 'Proverbios'], ['Ec', 'Eclesiastés'], ['Cnt', 'Cantares'], ['Is', 'Isaías'], ['Jer', 'Jeremías'],
  ['Lm', 'Lamentaciones'], ['Ez', 'Ezequiel'], ['Dn', 'Daniel'], ['Os', 'Oseas'], ['Jl', 'Joel'], ['Am', 'Amós'],
  ['Abd', 'Abdías'], ['Jon', 'Jonás'], ['Mi', 'Miqueas'], ['Nah', 'Nahúm'], ['Hab', 'Habacuc'], ['Sof', 'Sofonías'],
  ['Hag', 'Hageo'], ['Zac', 'Zacarías'], ['Mal', 'Malaquías'], ['Mt', 'Mateo'], ['Mr', 'Marcos'], ['Lc', 'Lucas'],
  ['Jn', 'Juan'], ['Hch', 'Hechos'], ['Ro', 'Romanos'], ['1Co', '1 Corintios'], ['2Co', '2 Corintios'], ['Ga', 'Gálatas'],
  ['Ef', 'Efesios'], ['Fil', 'Filipenses'], ['Col', 'Colosenses'], ['1Ts', '1 Tesalonicenses'], ['2Ts', '2 Tesalonicenses'],
  ['1Ti', '1 Timoteo'], ['2Ti', '2 Timoteo'], ['Tit', 'Tito'], ['Flm', 'Filemón'], ['Heb', 'Hebreos'], ['Stg', 'Santiago'],
  ['1P', '1 Pedro'], ['2P', '2 Pedro'], ['1Jn', '1 Juan'], ['2Jn', '2 Juan'], ['3Jn', '3 Juan'], ['Jud', 'Judas'], ['Ap', 'Apocalipsis']
]

const BY_ABBR = new Map(BOOKS.map(([a], i) => [a, i + 1]))

export interface InsightRef {
  book: number
  chapter: number
  from: number
  to: number
}

/** «Lc 15:11-32» → { book: 42, chapter: 15, from: 11, to: 32 }. Devuelve null si no es válida. */
export function parseInsightRef(s: string): InsightRef | null {
  const m = /^(\d?[A-Za-z]+) (\d{1,3}):(\d{1,3})(?:-(\d{1,3}))?$/.exec(s.trim())
  if (!m) return null
  const book = BY_ABBR.get(m[1])
  if (!book) return null
  const from = Number(m[3])
  const to = m[4] ? Number(m[4]) : from
  if (from < 1 || to < from) return null
  return { book, chapter: Number(m[2]), from, to }
}

/** Cita legible con el nombre del libro en español («Salmos 51» se escribe «Salmo 51:1-19»). */
export function refLabel(r: InsightRef, bookName?: string): string {
  const name = bookName ?? (r.book === 19 ? 'Salmo' : BOOKS[r.book - 1]?.[1] ?? '?')
  return `${name} ${r.chapter}:${r.from}${r.to !== r.from ? '-' + r.to : ''}`
}

export const refKey = (r: InsightRef): string => `${r.book}:${r.chapter}:${r.from}-${r.to}`
