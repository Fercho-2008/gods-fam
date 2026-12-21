import { describe, expect, it } from 'vitest'
import { buildCapsDict, capsAfterTyping, capsAll } from '../../src/shared/autocaps'

const d = buildCapsDict()
/** Simula escribir el texto carácter a carácter. */
function type(text: string, dict = d): string {
  let v = ''
  for (const ch of text) {
    v += ch
    if (/[\s.,;:!?]/.test(ch)) v = capsAfterTyping(v, v.length - 1, dict)
  }
  return v
}

describe('mayúsculas automáticas', () => {
  it('corrige palabras referidas a Dios y añade la tilde que falta', () => {
    expect(type('cristo vive, jesus es el señor.\n')).toBe('Cristo vive, Jesús es el Señor.\n')
  })
  it('corrige expresiones de varias palabras sin tocar el resto', () => {
    expect(type('ven espiritu santo, rey de reyes ')).toBe('ven Espíritu Santo, Rey de reyes ')
    expect(type('el hijo de dios ')).toBe('el Hijo de Dios ')
  })
  it('no toca MAYÚSCULAS ni palabras a medio escribir', () => {
    expect(type('SEÑOR DIOS ')).toBe('SEÑOR DIOS ')
    expect(capsAfterTyping('dio', 3, d)).toBe('dio')
    expect(type('dioses ')).toBe('dioses ')
  })
  it('revisa todo el texto al pegar, sin cambiar su longitud', () => {
    const t = 'santo es el señor\ndios de israel'
    const r = capsAll(t, d)
    expect(r).toBe('santo es el Señor\nDios de Israel')
    expect(r.length).toBe(t.length)
  })
  it('respeta palabras añadidas y desactivadas', () => {
    const dict = buildCapsDict(['Maranatha'], ['padre', 'Rey'])
    expect(type('maranatha padre rey ', dict)).toBe('Maranatha padre rey ')
  })
})
