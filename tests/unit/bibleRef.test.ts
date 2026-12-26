import { describe, expect, it } from 'vitest'
import { completeBook, completeRef, fixBook, isBookPart, nextStep, refInputOk, typedLength } from '../../src/shared/bibleRef'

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

describe('completar la cita al pulsar Intro', () => {
  const none = (): undefined => undefined
  it('sin capítulo ni versículo va al 1:1', () => {
    expect(completeRef('juan', books, none)).toBe('Juan 1:1')
    expect(completeRef('juan1', books, none)).toBe('Juan 1:1')
    expect(completeRef('Juan 3', books, none)).toBe('Juan 3:1')
    expect(completeRef('Juan 3:', books, none)).toBe('Juan 3:1')
  })
  it('usa lo de la última vez, pero respeta lo escrito', () => {
    const last = (b: number) => (b === 43 ? { chapter: 3, verse: 16 } : undefined)
    expect(completeRef('juan', books, last)).toBe('Juan 3:16')
    expect(completeRef('juan 3', books, last)).toBe('Juan 3:16')
    expect(completeRef('juan 5', books, last)).toBe('Juan 5:1')
    expect(completeRef('juan 5:2-4', books, last)).toBe('Juan 5:2-4')
  })
  it('palabras sueltas no son una cita', () => {
    expect(completeRef('amor de dios', books, none)).toBeNull()
  })
})

describe('corrector del libro', () => {
  const B = [
    { number: 1, name: 'Génesis', abbrev: 'Gn' },
    { number: 18, name: 'Job', abbrev: 'Job' },
    { number: 43, name: 'Juan', abbrev: 'Jn' },
    { number: 7, name: 'Jueces', abbrev: 'Jue' },
    { number: 30, name: 'Amós', abbrev: 'Am' }
  ]
  it('no deja escribir letras que no llevan a ningún libro', () => {
    expect(refInputOk('jua', B)).toBe(true)
    expect(refInputOk('Juan', B)).toBe(true)
    expect(refInputOk('Juana', B)).toBe(false)
    expect(refInputOk('jh', B)).toBe(false)
    expect(refInputOk('Juan 3:16', B)).toBe(true)
  })
  it('corrige el libro mal escrito al proyectar', () => {
    expect(fixBook('jhuan', B)?.name).toBe('Juan')
    expect(fixBook('juana', B)?.name).toBe('Juan')
    expect(fixBook('genesis', B)?.name).toBe('Génesis')
    expect(fixBook('xyz', B)).toBe(null)
    expect(completeRef('jhuan 3:16', B, () => undefined)).toBe('Juan 3:16')
    expect(completeRef('juana 3', B, () => undefined)).toBe('Juan 3:1')
  })
})
