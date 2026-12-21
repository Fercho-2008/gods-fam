/**
 * Lector de Biblias .ewb del formato antiguo (archivos que empiezan por el texto «…Bible Text»).
 *
 * Formato (deducido y verificado con 7 traducciones):
 *  - Cabecera de 88 bytes: firma de 22 bytes, u32 en 28 = tamaño de cada ficha de libro (224), idioma en 32.
 *  - Desde el byte 88, una ficha por libro: nombre (latin-1, rellenado con ceros, 51 bytes),
 *    nº de capítulos (byte 51) y versículos por capítulo (bytes siguientes).
 *  - Después, bloques comprimidos con zlib: el primero con datos de licencia y la abreviatura,
 *    y luego uno por libro con líneas «capítulo:versículo texto».
 * Solo lectura: nunca se modifica el archivo original.
 */
import { readFileSync } from 'node:fs'
import { inflateSync } from 'node:zlib'
import type { ParsedBible, ParsedBook, ParsedVerse } from './ewb'

const SIGNATURE = 'EasyWorship Bible Text'
const dec = new TextDecoder('windows-1252')
const cstr = (b: Buffer): string => dec.decode(b.subarray(0, b.indexOf(0) >= 0 ? b.indexOf(0) : b.length)).trim()

export const BOOK_NAMES = [
  'Génesis', 'Éxodo', 'Levítico', 'Números', 'Deuteronomio', 'Josué', 'Jueces', 'Rut', '1 Samuel', '2 Samuel', '1 Reyes', '2 Reyes',
  '1 Crónicas', '2 Crónicas', 'Esdras', 'Nehemías', 'Ester', 'Job', 'Salmos', 'Proverbios', 'Eclesiastés', 'Cantares', 'Isaías',
  'Jeremías', 'Lamentaciones', 'Ezequiel', 'Daniel', 'Oseas', 'Joel', 'Amós', 'Abdías', 'Jonás', 'Miqueas', 'Nahúm', 'Habacuc',
  'Sofonías', 'Hageo', 'Zacarías', 'Malaquías', 'Mateo', 'Marcos', 'Lucas', 'Juan', 'Hechos', 'Romanos', '1 Corintios',
  '2 Corintios', 'Gálatas', 'Efesios', 'Filipenses', 'Colosenses', '1 Tesalonicenses', '2 Tesalonicenses', '1 Timoteo',
  '2 Timoteo', 'Tito', 'Filemón', 'Hebreos', 'Santiago', '1 Pedro', '2 Pedro', '1 Juan', '2 Juan', '3 Juan', 'Judas', 'Apocalipsis'
]

export function isEwb2009(head: Buffer): boolean {
  return head.subarray(0, SIGNATURE.length).toString('latin1') === SIGNATURE
}

const isZlib = (b: Buffer, i: number): boolean => b[i] === 0x78 && [0x01, 0x5e, 0x9c, 0xda].includes(b[i + 1]) && ((b[i] << 8) | b[i + 1]) % 31 === 0

/** Descomprime un bloque zlib y dice cuántos bytes ocupaba. */
function inflateAt(b: Buffer, pos: number): { data: Buffer; used: number } {
  const r = inflateSync(b.subarray(pos), { info: true }) as unknown as { buffer: Buffer; engine: { bytesWritten: number } }
  return { data: r.buffer, used: r.engine.bytesWritten }
}

/** Cada libro empieza con la marca «QK\x03\x04» seguida de unos bytes y el bloque zlib. */
function nextStream(b: Buffer, from: number): number {
  const mark = b.indexOf(Buffer.from([0x51, 0x4b, 0x03, 0x04]), from)
  if (mark < 0) return -1
  if (isZlib(b, mark + 10)) return mark + 10
  for (let i = mark + 4; i < Math.min(b.length - 1, mark + 32); i++) if (isZlib(b, i)) return i
  return -1
}

export function parseEwb2009(path: string, fallbackAbbrev = 'BIBLIA'): ParsedBible {
  const b = readFileSync(path)
  if (!isEwb2009(b)) throw new Error('El archivo no es una Biblia válida (.ewb)')
  const entry = b.readUInt32LE(28) || 224
  const lang = cstr(b.subarray(32, 88))

  // 66 fichas de libros (algunas traducciones no traen el nombre: se usa el nombre en español)
  const entries: { number: number; name: string; chapters: number }[] = []
  for (let n = 1; n <= 66; n++) {
    const o = 88 + (n - 1) * entry
    const chapters = b[o + 51]
    if (chapters) entries.push({ number: n, name: cstr(b.subarray(o, o + 51)) || BOOK_NAMES[n - 1], chapters })
  }
  if (!entries.length) throw new Error('La Biblia no contiene libros')

  // Tras las fichas: u32 con la longitud y el bloque de licencia / abreviatura
  let pos = 88 + 66 * entry + 4
  if (!isZlib(b, pos)) throw new Error('La Biblia no contiene texto')
  const meta = inflateAt(b, pos)
  const abbrev = dec.decode(meta.data).replace(/^ez(Paid|Free)?/i, '').replace(/[^\p{L}\p{N}-]/gu, '').slice(0, 16) || fallbackAbbrev
  pos += meta.used

  const books: ParsedBook[] = []
  for (const e of entries) {
    pos = nextStream(b, pos)
    if (pos < 0) break
    const s = inflateAt(b, pos)
    pos += s.used
    const verses: ParsedVerse[] = []
    for (const line of dec.decode(s.data).split(/\r?\n/)) {
      const m = /^(\d{1,3}):(\d{1,3})\s*(.*)$/.exec(line.trim())
      if (m) verses.push({ chapter: Number(m[1]), verse: Number(m[2]), text: m[3].replace(/\s+/g, ' ').trim() })
    }
    books.push({ number: e.number, name: e.name, abbrev: e.name.slice(0, 4).replace(/\s+$/, ''), altName: '', chapters: e.chapters, verses })
  }
  if (!books.length) throw new Error('La Biblia no contiene texto')
  return { name: abbrev, abbrev, lang: lang.slice(0, 2).toUpperCase() || 'ES', copyright: '', books }
}
