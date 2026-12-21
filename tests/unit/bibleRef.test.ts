import { describe, expect, it } from 'vitest'
import { completeBook, isBookPart, nextStep, typedLength } from '../../src/shared/bibleRef'

const books = [
  { number: 1, name: 'Génesis', abbrev: 'Gn' },
  { number: 6, name: 'Josué', abbrev: 'Jos' },
  { number: 22, name: 'Cantar de los Cantares', abbrev: 'Cnt' },
  { number: 30, name: 'Amós', abbrev: 'Am' },
  { number: 43, name: 'Juan', abbrev: 'Jn' },
  { number: 62, name: '1 Juan', abbrev: '1Jn' }
]

describe('cita bíblica: LIBRO CAPÍTULO:VERSÍCULO', () => {
  it('autocompleta el libro sin tildes ni espacios', () => {
    expect(completeBook('gen', books)?.name).toBe('Génesis')
    expect(completeBook('jua', books)?.name).toBe('Juan')
    expect(completeBook('1j', books)?.name).toBe('1 Juan')
    expect(completeBook('cantar de', books)?.name).toBe('Cantar de los Cantares')
    expect(completeBook('xyz', books)).toBeNull()
  })
  it('sabe qué parte ya está escrita', () => {
    expect(typedLength('jua', 'Juan')).toBe(3)
    expect(typedLength('1j', '1 Juan')).toBe(3)
  })
  it('distingue el libro del capítulo', () => {
    expect(isBookPart('1 jua')).toBe(true)
    expect(isBookPart('Juan 3')).toBe(false)
  })
  it('Espacio o flecha: libro → capítulo → versículo', () => {
    expect(nextStep('jua', books)).toEqual({ kind: 'book', text: 'Juan ', book: 43 })
    expect(nextStep('Juan 3', books)).toEqual({ kind: 'verse', text: 'Juan 3:' })
    expect(nextStep('Juan 3:16', books)).toBeNull()
    // buscando palabras, la tecla funciona normal
    expect(nextStep('amor', books)).toBeNull()
  })
})
