import { describe, it, expect } from 'vitest'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openDatabase } from '@database/index'
import { cleanWords, findWord, fold, spread } from '@shared/wordVerse'

describe('Entre líneas — palabra en versículos reales', () => {
  it('fold mantiene la longitud y quita acentos y mayúsculas', () => {
    const s = 'Corazón, ÁNIMO y Señor'
    expect(fold(s)).toBe('corazon, animo y senor')
    expect(fold(s).length).toBe(s.length)
  })

  it('findWord: solo la palabra entera, sin mirar acentos ni mayúsculas', () => {
    const t = 'Y mi corazón se alegra; mis corazones también. Casamiento en la casa.'
    expect(findWord(t, 'corazon')).toEqual({ at: 5, len: 7 })
    expect(findWord(t, 'Casa')).toEqual({ at: t.indexOf('casa.'), len: 4 })
    expect(findWord('Casamiento', 'casa')).toBeNull()
    expect(findWord('la ti estaba', 'tierra')).toBeNull()
    // plural solo si se pide
    expect(findWord('todas las familias de la tierra', 'familia')).toBeNull()
    expect(findWord('todas las familias de la tierra', 'familia', true)).toEqual({ at: 10, len: 8 })
    expect(findWord('los corazones', 'corazón', true)).toEqual({ at: 4, len: 9 })
  })

  it('spread reparte por toda la lista y cleanWords limpia lo que pide la galería', () => {
    expect(spread([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 3)).toEqual([2, 6, 9])
    expect(cleanWords(['casa', ' casa ', '', '!!', 5, 'x'.repeat(60)])).toEqual(['casa', 'x'.repeat(40)])
    expect(cleanWords('casa')).toEqual([])
  })

  it('wordContexts: trozos reales con la palabra en su sitio; relleno sin palabra', () => {
    const dir = mkdtempSync(join(tmpdir(), 'gf-wv-'))
    const d = openDatabase(join(dir, 'g.db'), join(dir, 'b'))
    const verses = Array.from({ length: 20 }, (_, i) => ({ chapter: 1, verse: i + 1, text: i === 9 ? 'Y edificó su CASA sobre la peña.' : `Texto del versículo ${i + 1}.` }))
    d.bibles.importParsed(
      { name: 'Prueba', abbrev: 'PRB', lang: 'ES', copyright: '', books: [{ number: 1, name: 'Génesis', abbrev: 'Gn', altName: '', chapters: 1, verses }] },
      'x'
    )
    const r = d.bibles.wordContexts('PRB', 'casa')
    expect(r).toHaveLength(1)
    const c = r[0]
    expect(c.ctx.slice(c.at, c.at + c.len)).toBe('CASA')
    expect(c.ref).toBe('Génesis 1:10 (PRB)')
    expect(c.ctx.startsWith('4 Texto del versículo 4.')).toBe(true) // 6 versículos antes
    expect(c.ctx.endsWith('16 Texto del versículo 16.')).toBe(true) // y 6 después
    expect(d.bibles.wordContexts('PRB', 'móvil')).toEqual([])
    const fill = d.bibles.fillContexts('PRB')
    expect(fill).toHaveLength(1)
    expect(fill[0].at).toBe(-1)
    d.db.close()
  })
})
