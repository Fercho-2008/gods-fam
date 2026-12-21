import { describe, expect, it } from 'vitest'
import { autoSplit } from '../../src/shared/slides'

const blocks = (t: string): string[][] => t.split('\n\n').map((b) => b.split('\n'))

describe('autoSplit (dividir al pegar)', () => {
  it('parte una letra seguida en trozos de 2 a 4 líneas, parecidos', () => {
    const t = Array.from({ length: 10 }, (_, i) => `línea ${i + 1}`).join('\n')
    const b = blocks(autoSplit(t))
    expect(b.flat()).toHaveLength(10)
    for (const x of b) {
      expect(x.length).toBeGreaterThanOrEqual(2)
      expect(x.length).toBeLessThanOrEqual(4)
    }
  })
  it('respeta las estrofas que ya vienen separadas y no añade etiquetas', () => {
    const t = 'a\nb\nc\n\nd\ne'
    expect(autoSplit(t)).toBe('a\nb\nc\n\nd\ne')
    expect(autoSplit(t)).not.toMatch(/\[/)
  })
  it('las líneas largas cuentan doble y una estrofa larga se reparte', () => {
    const largo = 'Esta es una línea bastante larga de la canción que ocupa mucho'
    const b = blocks(autoSplit([largo, largo, largo, largo].join('\n')))
    expect(b).toHaveLength(2)
    expect(b.every((x) => x.length === 2)).toBe(true)
  })
  it('corta mejor donde acaba una frase', () => {
    const t = 'uno\ndos,\ntres\ncuatro\ncinco\nseis'
    expect(blocks(autoSplit(t))[0]).toEqual(['uno', 'dos,', 'tres'])
  })
  it('deja las etiquetas que ya traiga y limpia espacios y líneas en blanco de más', () => {
    expect(autoSplit('  \n a \r\n b \n\n\n\n c\n')).toBe('a\nb\n\nc')
    expect(autoSplit('[Coro]\na\nb')).toBe('[Coro]\na\nb')
  })
})
