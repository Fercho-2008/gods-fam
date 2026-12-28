import { describe, expect, it } from 'vitest'
import { completeBook, completeRef, fixBook, isBookPart, nextStep, refInputOk, typedLength, typeIntoBook } from '../../src/shared/bibleRef'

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

describe('cuadro con una cita: las letras solo cambian el libro (como EasyWorship)', () => {
  const B = [...books, { number: 7, name: 'Jueces', abbrev: 'Jue' }, { number: 23, name: 'Isaías', abbrev: 'Is' }].sort((a, b) => a.number - b.number)
  it('con el libro seleccionado, «i» propone Isaías y se quedan los números', () => {
    expect(typeIntoBook('Juan 4:5', 0, 4, 'i', B)).toEqual({ value: 'Isaías 4:5', selStart: 1, selEnd: 6 })
  })
  it('«ju» propone Jueces y con «a» pasa a Juan sin borrar nada', () => {
    const r1 = typeIntoBook('Juan 4:5', 0, 4, 'j', B) as { value: string; selStart: number; selEnd: number }
    expect(r1.value).toBe('Josué 4:5')
    const r2 = typeIntoBook(r1.value, r1.selStart, r1.selEnd, 'u', B) as typeof r1
    expect(r2).toEqual({ value: 'Jueces 4:5', selStart: 2, selEnd: 6 })
    expect(typeIntoBook(r2.value, r2.selStart, r2.selEnd, 'a', B)).toEqual({ value: 'Juan 4:5', selStart: 3, selEnd: 4 })
  })
  it('con el cursor al final o en los números, las letras no hacen nada', () => {
    expect(typeIntoBook('Juan 4:5', 8, 8, 'j', B)).toBe('ignore')
    expect(typeIntoBook('Juan 4:5-7', 6, 6, 'x', B)).toBe('ignore')
  })
  it('una letra que no lleva a ningún libro se rechaza; sin números se escribe normal', () => {
    expect(typeIntoBook('Juan 4:5', 0, 4, 'x', B)).toBe('nope')
    expect(typeIntoBook('Juan', 4, 4, 'a', B)).toBeNull()
    expect(typeIntoBook('Juan 4:5', 8, 8, '6', B)).toBeNull()
  })
  it('libros con número delante («1 Juan 2:3»)', () => {
    expect(typeIntoBook('1 Juan 2:3', 0, 6, 'a', B)).toEqual({ value: 'Amós 2:3', selStart: 1, selEnd: 4 })
    expect(typeIntoBook('Juan 2:3', 0, 4, '1', B)).toEqual({ value: '1 Juan 2:3', selStart: 1, selEnd: 6 })
  })
  it('Espacio salta del libro al capítulo y del capítulo al versículo; un número en el libro es el capítulo', () => {
    expect(typeIntoBook('Juan 1:1', 4, 4, ' ', B)).toEqual({ value: 'Juan 1:1', selStart: 5, selEnd: 6 })
    expect(typeIntoBook('Juan 4:1', 6, 6, ' ', B)).toEqual({ value: 'Juan 4:1', selStart: 7, selEnd: 8 })
    expect(typeIntoBook('Juan 4:5', 8, 8, ' ', B)).toBeNull()
    expect(typeIntoBook('Juan 1:1', 3, 4, '4', B)).toEqual({ value: 'Juan 4:1', selStart: 6, selEnd: 6 })
    expect(typeIntoBook('Juan 1:1', 0, 4, '4', B)).toEqual({ value: 'Juan 4:1', selStart: 6, selEnd: 6 })
  })
})