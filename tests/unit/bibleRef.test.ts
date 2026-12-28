import { describe, expect, it } from 'vitest'
import { completeBook, completeRef, fixBook, isBookPart, nextStep, refInputOk, typedLength, refKey, refFields } from '../../src/shared/bibleRef'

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

describe('cuadro de tres casillas (copiado de EasyWorship)', () => {
  const B = [...books, { number: 7, name: 'Jueces', abbrev: 'Jue' }, { number: 23, name: 'Isaías', abbrev: 'Is' }].sort((a, b) => a.number - b.number)
  const k = (v: string, s: number, e: number, key: string) => refKey(v, s, e, key, B)
  it('casillas de «Juan 4:6»', () => {
    expect(refFields('Juan 4:6')).toEqual({ book: [0, 4], chapter: [5, 6], verse: [7, 8] })
    expect(refFields('Juan 4')).toBeNull()
  })
  it('flechas: versículo → capítulo → libro → versículo (dan la vuelta)', () => {
    expect(k('Juan 4:9', 8, 8, 'ArrowLeft')).toEqual({ value: 'Juan 4:9', selStart: 5, selEnd: 6 })
    expect(k('Juan 4:9', 5, 6, 'ArrowLeft')).toEqual({ value: 'Juan 4:9', selStart: 0, selEnd: 4 })
    expect(k('Juan 4:9', 0, 4, 'ArrowLeft')).toEqual({ value: 'Juan 4:9', selStart: 7, selEnd: 8 })
    expect(k('Juan 4:9', 7, 8, 'ArrowRight')).toEqual({ value: 'Juan 4:9', selStart: 0, selEnd: 4 })
  })
  it('Espacio: libro → capítulo → versículo; en el versículo junta el siguiente', () => {
    expect(k('Juan 4:9', 0, 4, ' ')).toEqual({ value: 'Juan 4:9', selStart: 5, selEnd: 6 })
    expect(k('Juan 4:9', 5, 6, ' ')).toEqual({ value: 'Juan 4:9', selStart: 7, selEnd: 8 })
    expect(k('Juan 4:9', 8, 8, ' ')).toBe('join')
  })
  it('letras en el libro: si el actual encaja se queda; si cambia, 1:1', () => {
    expect(k('Juan 4:6', 0, 4, 'j')).toEqual({ value: 'Juan 4:6', selStart: 1, selEnd: 4 })
    expect(k('Juan 4:6', 1, 4, 'u')).toEqual({ value: 'Juan 4:6', selStart: 2, selEnd: 4 })
    expect(k('Juan 12:24', 0, 4, 'i')).toEqual({ value: 'Isaías 1:1', selStart: 1, selEnd: 6 })
    expect(k('Isaías 1:1', 0, 6, 'j')).toEqual({ value: 'Josué 1:1', selStart: 1, selEnd: 5 })
    expect(k('Josué 1:1', 1, 5, 'u')).toEqual({ value: 'Jueces 1:1', selStart: 2, selEnd: 6 })
    expect(k('Jueces 1:1', 2, 6, 'a')).toEqual({ value: 'Juan 1:1', selStart: 3, selEnd: 4 })
    expect(k('Juan 4:6', 0, 4, 'x')).toBe('nope')
  })
  it('solo capítulos y versículos que existen (Juan: 21 capítulos; Juan 3: 36 versículos)', () => {
    const lim = { chapters: 21, verses: (c: number) => (c === 3 ? 36 : undefined) }
    const kl = (v: string, s: number, e: number, key: string) => refKey(v, s, e, key, B, lim)
    // «3» + «1» = 31 está bien; «3» + «16» se pasaría: el 6 empieza de nuevo
    expect(kl('Juan 3:3', 8, 8, '1')).toEqual({ value: 'Juan 3:31', selStart: 9, selEnd: 9 })
    expect(kl('Juan 3:31', 9, 9, '6')).toEqual({ value: 'Juan 3:6', selStart: 8, selEnd: 8 })
    expect(kl('Juan 3:1', 7, 8, '0')).toBe('nope')
    // capítulo: «2» + «5» = 25 no existe → capítulo 5
    expect(kl('Juan 2:1', 6, 6, '5')).toEqual({ value: 'Juan 5:1', selStart: 6, selEnd: 6 })
    expect(kl('Juan 1:1', 6, 6, '9')).toEqual({ value: 'Juan 19:1', selStart: 7, selEnd: 7 })
    // sin datos de ese capítulo no se limita el versículo
    expect(kl('Juan 4:5', 8, 8, '9')).toEqual({ value: 'Juan 4:59', selStart: 9, selEnd: 9 })
  })
  it('números: en el libro o el capítulo son el capítulo (versículo a 1); en el versículo, el versículo', () => {
    expect(k('Juan 4:6', 3, 4, '1')).toEqual({ value: 'Juan 1:1', selStart: 6, selEnd: 6 })
    expect(k('Juan 1:1', 6, 6, '2')).toEqual({ value: 'Juan 12:1', selStart: 7, selEnd: 7 })
    expect(k('Juan 12:1', 8, 9, '2')).toEqual({ value: 'Juan 12:2', selStart: 9, selEnd: 9 })
    expect(k('Juan 12:2', 9, 9, '4')).toEqual({ value: 'Juan 12:24', selStart: 10, selEnd: 10 })
    expect(k('Juan 2:3', 0, 4, '1')).toEqual({ value: '1 Juan 1:1', selStart: 1, selEnd: 6 })
  })
  it('letras en los números no hacen nada; Retroceso selecciona la casilla y luego la anterior', () => {
    expect(k('Isaías 5:8', 10, 10, 'j')).toBe('ignore')
    expect(k('Isaías 5:8', 10, 10, 'Backspace')).toEqual({ value: 'Isaías 5:8', selStart: 9, selEnd: 10 })
    expect(k('Isaías 5:8', 9, 10, 'Backspace')).toEqual({ value: 'Isaías 5:8', selStart: 7, selEnd: 8 })
    expect(k('Juan 4:6', 3, 4, 'Backspace')).toEqual({ value: 'Juan 4:6', selStart: 2, selEnd: 4 })
    expect(k('Juan 4:6', 8, 8, 'Enter')).toBeNull()
  })
})