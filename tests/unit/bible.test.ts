import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { openDatabase, type Database } from '@database/index'
import { decodeRef, parseEwb, rtfToText } from '@database/bible/ewb'
import { parseReference } from '@database/bible/reference'
import { writeFakeEwb } from '../helpers/fakeEwb'

let dir: string
let d: Database
const books = [
  { number: 1, name: 'Génesis', abbrev: 'Gn', alt: 'Genesis', chapters: [['Primero uno.', 'Primero dos.'], ['Segundo uno', '', '', 'Segundo cuatro.']] },
  { number: 19, name: 'Salmos', abbrev: 'Sal', alt: 'Psalms', chapters: Array.from({ length: 119 }, (_, i) => (i === 118 ? Array.from({ length: 176 }, (_, v) => `${v + 1} Verso ${v + 1} del salmo largo.`) : ['Uno.'])) },
  { number: 43, name: 'Juan', abbrev: 'Jn', alt: 'John', chapters: [['Al principio era el Verbo.'], ['Bodas.'], Array.from({ length: 18 }, (_, v) => (v === 15 ? 'Porque de tal manera amó Dios al mundo.' : `Juan tres ${v + 1}.`))] },
  { number: 46, name: '1 Corintios', abbrev: '1Co', alt: '1 Corinthians', chapters: Array.from({ length: 13 }, (_, c) => (c === 12 ? ['a', 'b', 'c', 'El amor es sufrido.', 'No tiene envidia.', 'seis', 'siete'] : ['x'])) }
]

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'gf-bible-'))
  writeFakeEwb(join(dir, 'PRB.ewb'), 'Biblia de Prueba', 'PRB', books)
  d = openDatabase(join(dir, 'g.db'), join(dir, 'backups'))
})
afterEach(() => {
  d.db.close()
  rmSync(dir, { recursive: true, force: true })
})

describe('lector .ewb', () => {
  it('decodifica referencias empaquetadas, incluso versículos y capítulos > 63', () => {
    expect(decodeRef(0xfc4e444c)).toEqual({ book: 19, chapter: 145, verse: 19 })
    expect(decodeRef(0xfc040404)).toEqual({ book: 1, chapter: 1, verse: 1 })
  })
  it('convierte el copyright RTF en texto', () => {
    expect(rtfToText('{\\rtf1\\ansi\\deff0 Texto b\\u237?blico \\u169? SBU}')).toBe('Texto bíblico © SBU')
  })
  it('lee libros, capítulos y versículos, y quita el número repetido al inicio', () => {
    const p = parseEwb(join(dir, 'PRB.ewb'))
    expect(p.abbrev).toBe('PRB')
    expect(p.copyright).toBe('Texto de prueba © Iglesia')
    const sal = p.books.find((b) => b.number === 19)!
    const v176 = sal.verses.find((v) => v.chapter === 119 && v.verse === 176)!
    expect(v176.text).toBe('Verso 176 del salmo largo.')
  })
  it('rechaza archivos que no son Biblias', () => {
    writeFileSyncSafe(join(dir, 'x.ewb'))
    expect(() => parseEwb(join(dir, 'x.ewb'))).toThrow()
  })
})

function writeFileSyncSafe(p: string): void {
  require('node:fs').writeFileSync(p, 'no soy una biblia')
}

describe('Biblias en la base de datos', () => {
  beforeEach(() => {
    d.bibles.importParsed(parseEwb(join(dir, 'PRB.ewb')), 'PRB.ewb')
  })

  it('importa y lista la traducción con sus libros', () => {
    expect(d.bibles.list().map((b) => b.abbrev)).toEqual(['PRB'])
    expect(d.bibles.books('PRB').map((b) => b.name)).toEqual(['Génesis', 'Salmos', 'Juan', '1 Corintios'])
  })

  it('reimportar la misma traducción la reemplaza sin duplicar', () => {
    const n = d.bibles.list()[0].verseCount
    d.bibles.importParsed(parseEwb(join(dir, 'PRB.ewb')), 'PRB.ewb')
    expect(d.bibles.list()).toHaveLength(1)
    expect(d.bibles.list()[0].verseCount).toBe(n)
  })

  it('une versículos vacíos (agrupados) al anterior: Génesis 2:1-3', () => {
    const p = d.bibles.passage('PRB', { book: 1, chapter: 2, from: 2, to: 2 })
    expect(p.reference).toBe('Génesis 2:1-3')
    expect(p.verses).toEqual([{ book: 1, chapter: 2, verse: 1, verseTo: 3, text: 'Segundo uno' }])
  })

  it('entiende referencias escritas de muchas formas', () => {
    const bk = d.bibles.books('PRB')
    expect(parseReference(bk, 'Juan 3:16')).toEqual({ book: 43, chapter: 3, from: 16, to: 16 })
    expect(parseReference(bk, 'jn 3 16-18')).toEqual({ book: 43, chapter: 3, from: 16, to: 18 })
    expect(parseReference(bk, '1 cor 13:4-5')).toEqual({ book: 46, chapter: 13, from: 4, to: 5 })
    expect(parseReference(bk, '1co13.4')).toEqual({ book: 46, chapter: 13, from: 4, to: 4 })
    expect(parseReference(bk, 'salmo 119')).toEqual({ book: 19, chapter: 119, from: null, to: null })
    expect(parseReference(bk, 'genesis 1:1')).toEqual({ book: 1, chapter: 1, from: 1, to: 1 })
    expect(parseReference(bk, 'Juan 99:1')).toBeNull()
    expect(parseReference(bk, 'amor')).toBeNull()
  })

  it('buscar una referencia devuelve el pasaje; buscar palabras devuelve coincidencias sin acentos', () => {
    const r = d.bibles.search('PRB', 'jn 3:16')
    expect(r.kind).toBe('passage')
    if (r.kind === 'passage') expect(r.passage.verses[0].text).toBe('Porque de tal manera amó Dios al mundo.')
    const w = d.bibles.search('PRB', 'amo dios')
    expect(w.kind).toBe('words')
    if (w.kind === 'words') expect(w.hits.map((h) => h.reference)).toEqual(['Juan 3:16'])
    const ph = d.bibles.search('PRB', '"el amor es"')
    expect(ph.kind === 'words' && ph.hits[0].reference).toBe('1 Corintios 13:4')
    expect(d.bibles.search('PRB', 'zzzz').kind).toBe('none')
    // modo cita: las palabras no se buscan (evita accidentes); modo palabras: no se interpreta como cita
    expect(d.bibles.search('PRB', 'amo dios', 'ref').kind).toBe('none')
    expect(d.bibles.search('PRB', 'jn 3:16', 'ref').kind).toBe('passage')
    expect(d.bibles.search('PRB', 'amo dios', 'words').kind).toBe('words')
  })

  it('capítulo completo cuando no se indican versículos', () => {
    const r = d.bibles.search('PRB', 'juan 3')
    expect(r.kind === 'passage' && r.passage.reference).toBe('Juan 3:1-18')
  })

  it('recientes y favoritos sin duplicados', () => {
    const ref = { book: 43, chapter: 3, from: 16, to: 16 }
    d.bibles.addMark('recent', ref, 'Juan 3:16')
    d.bibles.addMark('recent', ref, 'Juan 3:16')
    d.bibles.addMark('favorite', ref, 'Juan 3:16')
    expect(d.bibles.marks('recent')).toHaveLength(1)
    expect(d.bibles.marks('favorite')).toHaveLength(1)
  })

  it('eliminar una Biblia borra sus versículos y su índice de búsqueda', () => {
    d.bibles.remove('PRB')
    expect(d.db.all('SELECT * FROM bible_verses')).toHaveLength(0)
    expect(d.db.all("SELECT rowid FROM bible_fts WHERE bible_fts MATCH 'amor'")).toHaveLength(0)
  })
})

// Prueba opcional con las Biblias reales de la iglesia (no se guardan en el repositorio por derechos de autor).
const REAL = process.env.GF_EWB_DIR
describe.skipIf(!REAL || !existsSync(REAL))('Biblias reales (.ewb de EasyWorship)', () => {
  it('importa todas y encuentra Juan 3:16 en cada una', () => {
    for (const f of readdirSync(REAL!).filter((x) => x.endsWith('.ewb'))) {
      const info = d.bibles.importParsed(parseEwb(join(REAL!, f)), f)
      const r = d.bibles.search(info.id, 'Juan 3:16')
      expect(r.kind, info.abbrev).toBe('passage')
      if (r.kind === 'passage') expect(r.passage.verses[0].text.length, info.abbrev).toBeGreaterThan(30)
    }
    expect(d.bibles.list().length).toBeGreaterThanOrEqual(8)
  }, 120_000)
})
