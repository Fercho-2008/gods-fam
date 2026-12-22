import { existsSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { BOOKS, parseInsightRef, refLabel } from '../../src/shared/insight/books'
import { buildIndex, search, searchTopic, stems } from '../../src/shared/insight/engine'
import { INSIGHT_PACKS } from '../../src/shared/insight/topics'
import { loadBibleFile } from '../../src/database/bible/loadBible'

const index = buildIndex()
const topics = INSIGHT_PACKS.flatMap((p) => p.topics)
const labels = (q: string, n = 8): string[] => search(index, q).results.slice(0, n).map((r) => refLabel(r.ref))

describe('INSIGHT: base temática', () => {
  it('es coherente: ids únicos, relaciones existentes, citas válidas y explicadas', () => {
    const ids = new Set<string>()
    for (const t of topics) {
      expect(ids.has(t.id), `id repetido ${t.id}`).toBe(false)
      ids.add(t.id)
    }
    for (const t of topics) {
      for (const [rid] of t.related ?? []) expect(ids.has(rid), `${t.id} → ${rid} no existe`).toBe(true)
      expect(t.passages.length, `${t.id} sin pasajes`).toBeGreaterThan(3)
      const seen = new Set<string>()
      for (const [ref, level, , why] of t.passages) {
        const r = parseInsightRef(ref)
        expect(r, `${t.id}: cita no válida «${ref}»`).not.toBeNull()
        expect(r!.book).toBeGreaterThanOrEqual(1)
        expect(r!.book).toBeLessThanOrEqual(66)
        expect([1, 2, 3]).toContain(level)
        expect(why.length, `${t.id} ${ref} sin explicación`).toBeGreaterThan(15)
        expect(seen.has(ref), `${t.id}: ${ref} repetida`).toBe(false)
        seen.add(ref)
      }
    }
    expect(BOOKS).toHaveLength(66)
  })

  it('entiende formas distintas de la misma palabra', () => {
    expect(stems('Arrepentirse')).toEqual(stems('arrepentimiento'))
    expect(stems('perdonar')).toEqual(stems('perdón'))
    expect(stems('Dios no abandona a sus hijos')).toContain(stems('abandonar')[0])
  })
})

describe('INSIGHT: búsquedas obligatorias', () => {
  it('1. Arrepentimiento: hijo pródigo, Salmo 51, Zaqueo, Ezequiel 18, Hechos 3:19', () => {
    const l = labels('Arrepentimiento', 8)
    for (const x of ['Lucas 15:11-32', 'Salmo 51:1-19', 'Lucas 19:1-10', 'Ezequiel 18:30-32', 'Hechos 3:19']) expect(l).toContain(x)
    const a = search(index, 'arrepentimiento')
    expect(a.results[0].relevance).toBe('alta')
    expect(a.related.map((r) => r.name)).toEqual(expect.arrayContaining(['Confesión del pecado', 'El perdón de Dios', 'Humildad', 'Misericordia']))
  })
  it('2. Restauración', () => {
    expect(labels('Restauración')).toEqual(expect.arrayContaining(['Joel 2:25-26', 'Job 42:10-12', 'Juan 21:15-19']))
    expect(labels('Restauración de lo perdido')[0]).toBeDefined()
  })
  it('3. La fidelidad de Dios', () => expect(labels('La fidelidad de Dios')).toEqual(expect.arrayContaining(['Lamentaciones 3:22-23', 'Deuteronomio 7:9', '2 Timoteo 2:13'])))
  it('4. El perdón', () => expect(labels('El perdón')).toEqual(expect.arrayContaining(['Salmo 103:8-12', 'Isaías 1:18', '1 Juan 1:9'])))
  it('5. La fe en tiempos difíciles', () => {
    const a = search(index, 'La fe en tiempos difíciles')
    expect(a.topics.map((t) => t.id)).toEqual(['fe-en-pruebas'])
    // los pasajes generales sobre la fe no salen como «Muy relacionado»
    expect(a.results.find((r) => refLabel(r.ref) === 'Efesios 2:8-9')?.relevance ?? 'baja').not.toBe('alta')
    expect(labels('La fe en tiempos difíciles')).toEqual(expect.arrayContaining(['Santiago 1:2-4', 'Habacuc 3:17-19']))
  })
  it('6. Volver a Dios', () => expect(labels('Volver a Dios')).toEqual(expect.arrayContaining(['Lucas 15:11-32', 'Malaquías 3:7', 'Santiago 4:8'])))
  it('7. La provisión de Dios', () => expect(labels('La provisión de Dios')).toEqual(expect.arrayContaining(['Filipenses 4:19', 'Génesis 22:13-14', '1 Reyes 17:8-16'])))
  it('8. El Espíritu Santo', () => expect(labels('El Espíritu Santo')).toEqual(expect.arrayContaining(['Hechos 2:1-4', 'Juan 14:16-17', 'Hechos 1:8'])))
  it('9. La humildad', () => expect(labels('La humildad')).toEqual(expect.arrayContaining(['Santiago 4:6-10', 'Filipenses 2:3-8', 'Miqueas 6:8'])))
  it('10. La esperanza', () => expect(labels('La esperanza')).toEqual(expect.arrayContaining(['Romanos 15:13', 'Isaías 40:28-31', 'Lamentaciones 3:21-26'])))

  it('relaciona ideas sin palabras exactas: «Dios no abandona a sus hijos»', () => {
    const a = search(index, 'Dios no abandona a sus hijos')
    expect(a.topics.map((t) => t.id)).toEqual(['presencia-de-dios'])
    expect(labels('Dios no abandona a sus hijos')).toEqual(expect.arrayContaining(['Deuteronomio 31:6', 'Hebreos 13:5-6']))
    expect(a.related.map((r) => r.id)).toEqual(expect.arrayContaining(['fidelidad-de-dios', 'consuelo', 'proteccion', 'confianza']))
  })

  it('la etiqueta respeta el nivel revisado y una conexión indirecta nunca sale como «Muy relacionado»', () => {
    for (const q of ['arrepentimiento', 'la esperanza', 'restauracion', 'el perdon', 'Dios no abandona a sus hijos']) {
      for (const r of search(index, q).results) {
        if (r.indirect || r.level > 1) expect(r.relevance).not.toBe('alta')
        if (r.level === 3) expect(r.relevance).toBe('baja')
      }
    }
  })

  it('situaciones: «estoy enfermo», «tengo ansiedad», «murió mi madre»', () => {
    expect(search(index, 'estoy enfermo').topics[0].id).toBe('sanidad')
    expect(search(index, 'tengo mucha ansiedad').topics.map((t) => t.id)).toContain('paz')
    expect(search(index, 'duelo por la muerte de mi madre').topics.map((t) => t.id)).toContain('consuelo')
  })

  it('sin temas fiables no rellena: devuelve sugerencias o nada', () => {
    const a = search(index, 'astronomía cuántica')
    expect(a.results).toHaveLength(0)
    const b = search(index, 'humil')
    expect(b.results).toHaveLength(0)
    expect(b.suggestions.map((s) => s.id)).toContain('humildad')
  })

  it('buscar un concepto relacionado da ese tema como principal', () => {
    const a = searchTopic(index, 'confesion')
    expect(a.topics).toEqual([{ id: 'confesion', name: 'Confesión del pecado', score: 1 }])
    expect(a.results.slice(0, 3).map((r) => refLabel(r.ref))).toContain('1 Juan 1:8-9')
  })

  it('es rápido (cientos de búsquedas en muy poco tiempo)', () => {
    const t0 = performance.now()
    for (let i = 0; i < 300; i++) search(index, 'la fe en tiempos difíciles')
    expect(performance.now() - t0).toBeLessThan(1500)
  })
})

// Con las Biblias reales (no están en el repositorio): todas las citas existen en cada traducción.
const REAL = process.env.GF_GFB_DIR
describe.skipIf(!REAL || !existsSync(REAL))('INSIGHT con las Biblias instaladas', () => {
  it('cada cita existe completa en cada traducción (NVIS solo Nuevo Testamento)', () => {
    const problems: string[] = []
    const refs = [...new Set(topics.flatMap((t) => t.passages.map((p) => p[0])))]
    for (const f of readdirSync(REAL!).filter((x) => x.endsWith('.gfb'))) {
      const b = loadBibleFile(join(REAL!, f))
      for (const s of refs) {
        const r = parseInsightRef(s)!
        const book = b.books.find((x) => x.number === r.book)
        if (!book) {
          if (!(b.abbrev.startsWith('NVIS') && r.book < 40)) problems.push(`${b.abbrev}: falta el libro de ${s}`)
          continue
        }
        const vs = book.verses.filter((v) => v.chapter === r.chapter)
        const max = Math.max(0, ...vs.map((v) => v.verse))
        // un último versículo agrupado con el anterior (p. ej. DHH Mateo 18:34-35) no es un error
        if (!vs.some((v) => v.verse <= r.from) || max < r.to - 1) problems.push(`${b.abbrev}: ${s} (el capítulo llega al ${max})`)
      }
    }
    // capítulos con distinto número de versículos que la RVR60 (numeración distinta: el texto podría estar desplazado)
    const all = readdirSync(REAL!).filter((x) => x.endsWith('.gfb')).map((f) => loadBibleFile(join(REAL!, f)))
    const base = all.find((b) => b.abbrev.startsWith('RVR'))
    const count = (b: (typeof all)[number], book: number, ch: number): number =>
      Math.max(0, ...(b.books.find((x) => x.number === book)?.verses.filter((v) => v.chapter === ch).map((v) => v.verse) ?? []))
    const shifts: string[] = []
    if (base) {
      for (const s of refs) {
        const r = parseInsightRef(s)!
        for (const b of all) {
          const n = count(b, r.book, r.chapter)
          const m = count(base, r.book, r.chapter)
          if (n && m && n !== m) shifts.push(`${b.abbrev}: ${s} tiene ${n} versículos (RVR60: ${m})`)
        }
      }
    }
    writeFileSync(join(tmpdir(), 'gf-insight-refs.txt'), [...problems, '--- numeración distinta ---', ...shifts].join('\n'))
    // se informa; las diferencias de numeración se muestran como aviso en la interfaz
    expect(problems).toEqual([])
    // en las 8 Biblias de la iglesia solo hay versículos omitidos por variantes del texto, no numeraciones desplazadas
    expect(shifts.every((x) => /^DHH:/.test(x))).toBe(true)
  })
})
