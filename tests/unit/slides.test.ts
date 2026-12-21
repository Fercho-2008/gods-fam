import { describe, expect, it } from 'vitest'
import { biblePresentation, nextSectionLabel, parseLyrics, sectionLabel, songSlides, splitEvery } from '@shared/slides'
import type { BiblePassage } from '@shared/types'

const LETRA = `[Verso 1]
Línea uno
Línea dos

Línea tres
Línea cuatro

Coro
Santo, santo
Digno eres

[Puente]
Solo tú`

describe('diapositivas de canciones', () => {
  it('reconoce etiquetas con corchetes o solas en su línea', () => {
    expect(sectionLabel('[Coro]')).toBe('Coro')
    expect(sectionLabel('verso 2')).toBe('Verso 2')
    expect(sectionLabel('Chorus:')).toBe('Chorus')
    expect(sectionLabel('Pre-coro')).toBe('Pre-coro')
    expect(sectionLabel('Coro de ángeles canta')).toBeNull()
  })

  it('una línea en blanco crea una diapositiva nueva y la etiqueta se mantiene', () => {
    const s = songSlides(LETRA)
    expect(s.map((x) => [x.label, x.text])).toEqual([
      ['Verso 1', 'Línea uno\nLínea dos'],
      ['Verso 1', 'Línea tres\nLínea cuatro'],
      ['Coro', 'Santo, santo\nDigno eres'],
      ['Puente', 'Solo tú']
    ])
  })

  it('acepta saltos de línea de Windows, espacios y varias líneas en blanco', () => {
    expect(songSlides('A  \r\nB\r\n\r\n\r\n\r\nC\r\n').map((x) => x.text)).toEqual(['A\nB', 'C'])
    expect(songSlides('')).toEqual([])
    expect(songSlides('[Coro]\n\n')).toEqual([])
  })

  it('dividir cada N líneas conserva las etiquetas', () => {
    const t = splitEvery('[Coro]\n1\n2\n3\n4\n5', 2)
    expect(parseLyrics(t)).toEqual([
      { label: 'Coro', lines: ['1', '2'] },
      { label: 'Coro', lines: ['3', '4'] },
      { label: 'Coro', lines: ['5'] }
    ])
    expect(t.startsWith('[Coro]\n1\n2\n\n3')).toBe(true)
  })

  it('propone el siguiente número de verso', () => {
    expect(nextSectionLabel(LETRA, 'Verso')).toBe('Verso 2')
    expect(nextSectionLabel('', 'Verso')).toBe('Verso 1')
    expect(nextSectionLabel(LETRA, 'Coro')).toBe('Coro')
  })
})

describe('diapositivas de la Biblia (estilo fijo)', () => {
  const p: BiblePassage = {
    bibleId: 'PRB', bibleAbbrev: 'PRB', bookName: 'Juan', reference: 'Juan 3:16-18', copyright: '©',
    book: 43, chapter: 3, from: 16, to: 18,
    verses: [
      { book: 43, chapter: 3, verse: 16, verseTo: 16, text: 'a' },
      { book: 43, chapter: 3, verse: 17, verseTo: 17, text: 'b' },
      { book: 43, chapter: 3, verse: 18, verseTo: 19, text: 'c' }
    ]
  }
  it('un versículo por diapositiva con referencia y traducción', () => {
    const pr = biblePresentation(p, 1, 'Tahoma')
    expect(pr.style).toBe('bible')
    expect(pr.slides.map((s) => s.footer)).toEqual(['Juan 3:16', 'Juan 3:17', 'Juan 3:18-19']); expect(pr.slides[0].abbrev).toBe('PRB')
  })
  it('varios versículos por diapositiva', () => {
    const pr = biblePresentation(p, 2, 'Tahoma')
    expect(pr.slides).toHaveLength(2)
    expect(pr.slides[0].parts).toEqual([{ number: '16', text: 'a' }, { number: '17', text: 'b' }])
    expect(pr.slides[0].footer).toBe('Juan 3:16-17')
  })
})
