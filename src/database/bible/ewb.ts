/**
 * Lector de Biblias en formato .ewb (formato de otros programas, versión moderna).
 *
 * Formato (deducido y verificado con 8 traducciones):
 *  - Es una base de datos SQLite.
 *  - header(name, abbrev_name, lang_code, copyright RTF).
 *  - books(rowid = nº de libro 1..66, name, abbrev_name, alt_name, book_info, verse_info).
 *      book_info[0] = nº de capítulos; book_info[c] = versículos del capítulo c.
 *      verse_info = registros de 8 bytes: u32 LE (offset << 10 | longitud) en caracteres
 *                   + u32 LE referencia = 0xFC000000 | 4·(versículo + 256·capítulo + 65536·libro).
 *  - streams(rowid = nº de libro, stream = texto del libro comprimido con zlib).
 *      El texto empieza con 2 caracteres de cabecera; los offsets cuentan desde ahí.
 *
 * Solo lectura: nunca se modifica el archivo original.
 */
import { inflateSync } from 'node:zlib'
import { DatabaseSync } from 'node:sqlite'

export interface ParsedVerse {
  chapter: number
  verse: number
  text: string
}

export interface ParsedBook {
  number: number
  name: string
  abbrev: string
  altName: string
  chapters: number
  verses: ParsedVerse[]
}

export interface ParsedBible {
  name: string
  abbrev: string
  lang: string
  copyright: string
  books: ParsedBook[]
}

/** Convierte el RTF sencillo del copyright en texto plano (\u237? → í, etc.). */
export function rtfToText(rtf: string | null): string {
  if (!rtf) return ''
  return rtf
    .replace(/\\u(-?\d+)\??/g, (_m, n: string) => String.fromCharCode((Number(n) + 65536) % 65536))
    .replace(/\\'([0-9a-f]{2})/gi, (_m, h: string) => String.fromCharCode(parseInt(h, 16)))
    .replace(/\\par[d]?/g, '\n')
    .replace(/\{\\\*[^{}]*\}/g, '')
    .replace(/\\[a-z]+-?\d* ?/gi, '')
    .replace(/[{}]/g, '')
    .replace(/[ \t]+/g, ' ')
    .trim()
}

export function decodeRef(ref: number): { book: number; chapter: number; verse: number } {
  const n = (ref & 0x00ffffff) / 4
  return { book: Math.floor(n / 65536), chapter: Math.floor(n / 256) % 256, verse: n % 256 }
}

export function parseEwb(path: string): ParsedBible {
  let db: DatabaseSync
  try {
    db = new DatabaseSync(path, { readOnly: true })
  } catch {
    throw new Error('El archivo no se puede abrir como Biblia (.ewb)')
  }
  try {
    const tables = new Set(db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((r) => String(r.name)))
    for (const t of ['header', 'books', 'streams'])
      if (!tables.has(t)) throw new Error('El archivo no es una Biblia válida (.ewb)')

    const h = db.prepare('SELECT name, abbrev_name, lang_code, copyright FROM header LIMIT 1').get() as
      | { name: string; abbrev_name: string; lang_code: string; copyright: string | null }
      | undefined
    if (!h) throw new Error('La Biblia no tiene cabecera')

    const books: ParsedBook[] = []
    const rows = db.prepare('SELECT rowid, name, abbrev_name, alt_name, book_info, verse_info FROM books ORDER BY rowid').all() as {
      rowid: number
      name: string
      abbrev_name: string
      alt_name: string | null
      book_info: Uint8Array | null
      verse_info: Uint8Array | null
    }[]
    const getStream = db.prepare('SELECT stream FROM streams WHERE rowid = ?')

    for (const b of rows) {
      if (!b.verse_info || !b.book_info) continue
      const s = getStream.get(b.rowid) as { stream: Uint8Array } | undefined
      if (!s) continue
      const text = inflateSync(Buffer.from(s.stream)).toString('utf8')
      const vi = Buffer.from(b.verse_info)
      const verses: ParsedVerse[] = []
      for (let o = 0; o + 8 <= vi.length; o += 8) {
        const loc = vi.readUInt32LE(o)
        const ref = decodeRef(vi.readUInt32LE(o + 4))
        let t = text.substr(2 + (loc >>> 10), loc & 1023).replace(/\s+/g, ' ').trim()
        if (ref.chapter < 1 || ref.verse < 1) continue
        // Algunas traducciones (NVI, Salmo 119) repiten el número del versículo al inicio del texto.
        if (t.startsWith(`${ref.verse} `)) t = t.slice(String(ref.verse).length + 1)
        verses.push({ chapter: ref.chapter, verse: ref.verse, text: t })
      }
      books.push({
        number: b.rowid,
        name: b.name,
        abbrev: b.abbrev_name,
        altName: b.alt_name ?? '',
        chapters: b.book_info[0] ?? 0,
        verses
      })
    }
    if (!books.length) throw new Error('La Biblia no contiene libros')
    return {
      name: h.name,
      abbrev: h.abbrev_name,
      lang: h.lang_code,
      copyright: rtfToText(h.copyright),
      books
    }
  } finally {
    db.close()
  }
}
