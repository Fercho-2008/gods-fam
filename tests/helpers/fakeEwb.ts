/** Crea un archivo .ewb sintético (mismo formato que EasyWorship) para las pruebas. Sin textos con copyright. */
import { DatabaseSync } from 'node:sqlite'
import { deflateSync } from 'node:zlib'

export type FakeBook = { number: number; name: string; abbrev: string; alt: string; chapters: string[][] }

export function writeFakeEwb(path: string, name: string, abbrev: string, books: FakeBook[]): void {
  const db = new DatabaseSync(path)
  db.exec(`CREATE TABLE header (rowid INTEGER PRIMARY KEY, id INT8, key INT8, name TEXT, abbrev_name TEXT, lang_code TEXT,
             plugin_version INT8, format_version INT8, copyright TEXT, license TEXT);
           CREATE TABLE books (rowid INTEGER PRIMARY KEY, name TEXT, abbrev_name TEXT, alt_name TEXT, book_info BLOB, verse_info BLOB);
           CREATE TABLE streams (rowid INTEGER PRIMARY KEY, stream BLOB);`)
  db.prepare('INSERT INTO header VALUES (1, 1, 0, ?, ?, ?, 1, 1, ?, NULL)').run(name, abbrev, 'ES', '{\\rtf1\\ansi Texto de prueba \\u169? Iglesia}')
  for (const b of books) {
    let text = '\u0000\u0000'
    const info = Buffer.alloc(b.chapters.reduce((a, c) => a + c.length, 0) * 8)
    let o = 0
    b.chapters.forEach((verses, ci) =>
      verses.forEach((t, vi) => {
        const off = text.length - 2
        text += t
        info.writeUInt32LE(((off << 10) | t.length) >>> 0, o)
        info.writeUInt32LE((0xfc000000 | (4 * (vi + 1 + 256 * (ci + 1) + 65536 * b.number))) >>> 0, o + 4)
        o += 8
      })
    )
    const bookInfo = Uint8Array.from([b.chapters.length, ...b.chapters.map((c) => c.length)])
    db.prepare('INSERT INTO books VALUES (?, ?, ?, ?, ?, ?)').run(b.number, b.name, b.abbrev, b.alt, bookInfo, info)
    db.prepare('INSERT INTO streams VALUES (?, ?)').run(b.number, deflateSync(Buffer.from(text, 'utf8')))
  }
  db.close()
}
