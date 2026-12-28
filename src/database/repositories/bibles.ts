import { randomUUID } from 'node:crypto'
import type {
  BibleBook, BibleHit, BibleInfo, BibleMark, BiblePassage, BibleRef, BibleSearchResult, BibleVerse
} from '@shared/types'
import type { ParsedBible } from '../bible/ewb'
import { formatReference, parseReference } from '../bible/reference'
import { type Db, nowIso } from '../db'
import { toFtsQuery } from './songs'
import { findWord, spread, type WordContext } from '@shared/wordVerse'

interface VerseRow { book: number; chapter: number; verse: number; verse_to: number; text: string }
const toVerse = (r: VerseRow): BibleVerse => ({ book: r.book, chapter: r.chapter, verse: r.verse, verseTo: r.verse_to, text: r.text })

export class BiblesRepo {
  constructor(private db: Db) {}

  list(): BibleInfo[] {
    return this.db
      .all<{ id: string; name: string; abbrev: string; lang: string; copyright: string; verse_count: number }>(
        'SELECT * FROM bibles ORDER BY position, abbrev'
      )
      .map((r) => ({ id: r.id, name: r.name, abbrev: r.abbrev, lang: r.lang, copyright: r.copyright, verseCount: r.verse_count }))
  }

  get(id: string): BibleInfo {
    const b = this.list().find((x) => x.id === id)
    if (!b) throw new Error('Esa Biblia no está instalada')
    return b
  }

  /**
   * Guarda una Biblia leída de un archivo. Si ya existe una con la misma abreviatura se reemplaza.
   * Los versículos vacíos (traducciones que agrupan versículos) se unen al anterior: verse_to.
   */
  importParsed(p: ParsedBible, source: string): BibleInfo {
    const id = p.abbrev.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16) || 'BIBLIA'
    return this.db.tx(() => {
      this.db.run('DELETE FROM bibles WHERE id = ?', [id])
      const pos = Number(this.db.get<{ n: number }>('SELECT COUNT(*) AS n FROM bibles')?.n ?? 0)
      this.db.run(
        'INSERT INTO bibles (id, name, abbrev, lang, copyright, source, verse_count, position, imported_at) VALUES (?,?,?,?,?,?,0,?,?)',
        [id, p.name, p.abbrev, p.lang || 'ES', p.copyright, source, pos, nowIso()]
      )
      const insBook = this.db.raw.prepare('INSERT INTO bible_books (bible_id, number, name, abbrev, alt_name, chapters) VALUES (?,?,?,?,?,?)')
      const insVerse = this.db.raw.prepare('INSERT INTO bible_verses (bible_id, book, chapter, verse, verse_to, text) VALUES (?,?,?,?,?,?)')
      let count = 0
      for (const b of p.books) {
        insBook.run(id, b.number, b.name, b.abbrev, b.altName, b.chapters)
        let pending: { chapter: number; verse: number; verseTo: number; text: string } | null = null
        const flush = (): void => {
          if (!pending) return
          insVerse.run(id, b.number, pending.chapter, pending.verse, pending.verseTo, pending.text)
          count++
          pending = null
        }
        for (const v of b.verses) {
          if (!v.text) {
            if (pending && pending.chapter === v.chapter) pending.verseTo = Math.max(pending.verseTo, v.verse)
            continue
          }
          flush()
          pending = { chapter: v.chapter, verse: v.verse, verseTo: v.verse, text: v.text }
        }
        flush()
      }
      this.db.run('UPDATE bibles SET verse_count = ? WHERE id = ?', [count, id])
      return this.get(id)
    })
  }

  remove(id: string): void {
    this.db.run('DELETE FROM bibles WHERE id = ?', [id])
  }

  books(bibleId: string): BibleBook[] {
    return this.db
      .all<{ number: number; name: string; abbrev: string; alt_name: string; chapters: number }>(
        'SELECT number, name, abbrev, alt_name, chapters FROM bible_books WHERE bible_id = ? ORDER BY number',
        [bibleId]
      )
      .map((r) => ({ number: r.number, name: r.name, abbrev: r.abbrev, altName: r.alt_name, chapters: r.chapters }))
  }

  private book(bibleId: string, number: number): BibleBook {
    const b = this.books(bibleId).find((x) => x.number === number)
    if (!b) throw new Error('Ese libro no está en esta traducción')
    return b
  }

  chapter(bibleId: string, book: number, chapter: number): BibleVerse[] {
    return this.db
      .all<VerseRow>('SELECT book, chapter, verse, verse_to, text FROM bible_verses WHERE bible_id = ? AND book = ? AND chapter = ? ORDER BY verse', [bibleId, book, chapter])
      .map(toVerse)
  }

  /** El libro entero, capítulo tras capítulo (la lista de versículos lo enseña seguido). */
  bookVerses(bibleId: string, book: number): BibleVerse[] {
    return this.db
      .all<VerseRow>('SELECT book, chapter, verse, verse_to, text FROM bible_verses WHERE bible_id = ? AND book = ? ORDER BY chapter, verse', [bibleId, book])
      .map(toVerse)
  }

  passage(bibleId: string, ref: BibleRef): BiblePassage {
    const info = this.get(bibleId)
    const bk = this.book(bibleId, ref.book)
    const verses = this.db
      .all<VerseRow>(
        `SELECT book, chapter, verse, verse_to, text FROM bible_verses
         WHERE bible_id = ? AND book = ? AND chapter = ? AND verse <= ? AND verse_to >= ? ORDER BY verse`,
        [bibleId, ref.book, ref.chapter, ref.to, ref.from]
      )
      .map(toVerse)
    if (!verses.length) throw new Error(`${bk.name} ${ref.chapter}:${ref.from} no existe en ${info.abbrev}`)
    // El rango real puede ampliarse si un texto agrupa versículos (p. ej. TLA 2:1-3).
    const from = Math.min(ref.from, verses[0].verse)
    const to = Math.max(ref.to, verses[verses.length - 1].verseTo)
    return {
      bibleId,
      bibleAbbrev: info.abbrev,
      bookName: bk.name,
      book: ref.book,
      chapter: ref.chapter,
      from,
      to,
      reference: formatReference(bk.name, ref.chapter, from, to),
      copyright: info.copyright,
      verses
    }
  }

  /** mode: 'ref' solo citas, 'words' solo palabras, 'auto' (por defecto) lo que encaje. */
  search(bibleId: string, query: string, mode: 'auto' | 'ref' | 'words' = 'auto', limit = 200): BibleSearchResult {
    const q = query.trim()
    if (!q) return { kind: 'none', message: '' }
    const books = this.books(bibleId)
    const ref = mode === 'words' ? null : parseReference(books, q)
    if (!ref && mode === 'ref') return { kind: 'none', message: `«${q}» no es una cita. Para buscar palabras, pulsa la lupa.` }
    if (ref) {
      const from = ref.from ?? 1
      const to = ref.to ?? Math.max(...this.chapter(bibleId, ref.book, ref.chapter).map((v) => v.verseTo), 1)
      try {
        return { kind: 'passage', passage: this.passage(bibleId, { book: ref.book, chapter: ref.chapter, from, to }) }
      } catch (e) {
        return { kind: 'none', message: e instanceof Error ? e.message : String(e) }
      }
    }
    const phrase = /^".+"$/.test(q)
    const fts = phrase ? `"${q.slice(1, -1).replace(/"/g, '')}"` : toFtsQuery(q)
    if (!fts) return { kind: 'none', message: 'Escribe una referencia (Juan 3:16) o palabras para buscar' }
    const names = new Map(books.map((b) => [b.number, b.name]))
    const total = Number(
      this.db.get<{ n: number }>(
        'SELECT COUNT(*) AS n FROM bible_fts f JOIN bible_verses v ON v.id = f.rowid WHERE bible_fts MATCH ? AND v.bible_id = ?',
        [fts, bibleId]
      )?.n ?? 0
    )
    const hits: BibleHit[] = this.db
      .all<VerseRow>(
        `SELECT v.book, v.chapter, v.verse, v.verse_to, v.text FROM bible_fts f JOIN bible_verses v ON v.id = f.rowid
         WHERE bible_fts MATCH ? AND v.bible_id = ? ORDER BY v.book, v.chapter, v.verse LIMIT ?`,
        [fts, bibleId, limit]
      )
      .map((r) => {
        const bookName = names.get(r.book) ?? `Libro ${r.book}`
        return { ...toVerse(r), bookName, reference: formatReference(bookName, r.chapter, r.verse, r.verse_to) }
      })
    if (!hits.length) return { kind: 'none', message: `No se encontró «${q}» en esta traducción` }
    return { kind: 'words', hits, total }
  }

  // ---------- palabra en versículos reales (vídeo «Entre líneas» de MEDIA) ----------

  /** Versículos de alrededor (hasta 6 antes y 6 después) unidos con su número, y dónde empieza el versículo pedido. */
  private context(bibleId: string, book: number, chapter: number, verse: number): { ctx: string; start: number } {
    const rows = this.db.all<VerseRow>(
      'SELECT book, chapter, verse, verse_to, text FROM bible_verses WHERE bible_id = ? AND book = ? AND chapter = ? AND verse BETWEEN ? AND ? ORDER BY verse',
      [bibleId, book, chapter, verse - 6, verse + 6]
    )
    let ctx = ''
    let start = 0
    for (const r of rows) {
      if (ctx) ctx += ' '
      ctx += `${r.verse} `
      if (r.verse === verse) start = ctx.length
      ctx += r.text.replace(/\s+/g, ' ').trim()
    }
    return { ctx, start }
  }

  /**
   * Hasta max trozos de la Biblia donde sale la palabra entera (sin mirar mayúsculas ni acentos), repartidos por
   * toda la Biblia. Si casi no sale, admite también el plural. Solo lee.
   */
  wordContexts(bibleId: string, word: string, max = 24): WordContext[] {
    const fts = toFtsQuery(word)
    if (!fts) return []
    const abbrev = this.get(bibleId).abbrev
    const names = new Map(this.books(bibleId).map((b) => [b.number, b.name]))
    const rows = this.db.all<VerseRow>(
      `SELECT v.book, v.chapter, v.verse, v.verse_to, v.text FROM bible_fts f JOIN bible_verses v ON v.id = f.rowid
       WHERE bible_fts MATCH ? AND v.bible_id = ? ORDER BY v.book, v.chapter, v.verse LIMIT 3000`,
      [fts, bibleId]
    )
    let hits = rows.filter((r) => findWord(r.text, word))
    let plural = false
    if (hits.length < 4) {
      hits = rows.filter((r) => findWord(r.text, word, true))
      plural = true
    }
    return spread(hits, max).flatMap((r) => {
      const { ctx, start } = this.context(bibleId, r.book, r.chapter, r.verse)
      const m = findWord(ctx.slice(start), word, plural)
      if (!m) return []
      return [{ ctx, at: start + m.at, len: m.len, ref: `${formatReference(names.get(r.book) ?? `Libro ${r.book}`, r.chapter, r.verse, r.verse_to)} (${abbrev})` }]
    })
  }

  /** Trozos de relleno (capítulos conocidos) para las páginas sin palabra. */
  fillContexts(bibleId: string): WordContext[] {
    const abbrev = this.get(bibleId).abbrev
    const names = new Map(this.books(bibleId).map((b) => [b.number, b.name]))
    // Génesis 1, Salmos 23, 91 y 139, Isaías 40, Mateo 5, Juan 1 y 3, Romanos 8, 1 Corintios 13, Hebreos 11, Apocalipsis 21
    const refs: [number, number][] = [[1, 1], [19, 23], [19, 91], [19, 139], [23, 40], [40, 5], [43, 1], [43, 3], [45, 8], [46, 13], [58, 11], [66, 21]]
    return refs.flatMap(([b, c]) => {
      if (!names.has(b)) return []
      const { ctx } = this.context(bibleId, b, c, 7)
      return ctx ? [{ ctx, at: -1, len: 0, ref: `${names.get(b)} ${c} (${abbrev})` }] : []
    })
  }

  // ---------- recientes y favoritos ----------
  marks(kind: BibleMark['kind']): BibleMark[] {
    return this.db
      .all<{ id: string; kind: BibleMark['kind']; book: number; chapter: number; verse_from: number; verse_to: number; label: string }>(
        'SELECT * FROM bible_marks WHERE kind = ? ORDER BY created_at DESC',
        [kind]
      )
      .map((r) => ({ id: r.id, kind: r.kind, book: r.book, chapter: r.chapter, from: r.verse_from, to: r.verse_to, label: r.label }))
  }

  addMark(kind: BibleMark['kind'], ref: BibleRef, label: string): void {
    this.db.tx(() => {
      this.db.run('DELETE FROM bible_marks WHERE kind = ? AND book = ? AND chapter = ? AND verse_from = ? AND verse_to = ?', [
        kind, ref.book, ref.chapter, ref.from, ref.to
      ])
      this.db.run('INSERT INTO bible_marks (id, kind, book, chapter, verse_from, verse_to, label, created_at) VALUES (?,?,?,?,?,?,?,?)', [
        randomUUID(), kind, ref.book, ref.chapter, ref.from, ref.to, label, nowIso()
      ])
      if (kind === 'recent')
        this.db.run(
          "DELETE FROM bible_marks WHERE kind = 'recent' AND id NOT IN (SELECT id FROM bible_marks WHERE kind = 'recent' ORDER BY created_at DESC LIMIT 30)"
        )
    })
  }

  removeMark(id: string): void {
    this.db.run('DELETE FROM bible_marks WHERE id = ?', [id])
  }
}
