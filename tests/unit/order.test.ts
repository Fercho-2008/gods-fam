import { describe, expect, it } from 'vitest'
import { arrangeSlides, sectionNames, songPresentation, songSlides, unknownOrderParts } from '../../src/shared/slides'

const lyrics = '[Verso 1]\nUno a\nUno b\n\nUno c\n\n[Coro]\nCoro a\n\n[Verso 2]\nDos a'

describe('orden de estrofas y repeticiones', () => {
  it('lista las secciones sin repetir', () => {
    expect(sectionNames(lyrics)).toEqual(['Verso 1', 'Coro', 'Verso 2'])
  })
  it('sin orden se proyecta como está escrita la letra', () => {
    expect(songPresentation({ id: 'x', title: 'T', lyrics }, 'Tahoma').slides.map((s) => s.text)).toEqual(['Uno a\nUno b', 'Uno c', 'Coro a', 'Dos a'])
  })
  it('repite el coro y respeta las secciones de varias diapositivas', () => {
    const out = arrangeSlides(songSlides(lyrics), 'Verso 1, Coro, Verso 2, coro, CORO')
    expect(out.map((s) => s.text)).toEqual(['Uno a\nUno b', 'Uno c', 'Coro a', 'Dos a', 'Coro a', 'Coro a'])
    // ids distintos aunque se repita la diapositiva
    expect(new Set(out.map((s) => s.id)).size).toBe(out.length)
  })
  it('«verso» vale por «Verso 1», los nombres desconocidos se ignoran y se avisan', () => {
    expect(arrangeSlides(songSlides(lyrics), 'verso, Final, coro').map((s) => s.text)).toEqual(['Uno a\nUno b', 'Uno c', 'Coro a'])
    expect(unknownOrderParts(lyrics, 'verso, Final, coro')).toEqual(['Final'])
    expect(arrangeSlides(songSlides(lyrics), 'Nada').length).toBe(4)
  })
  it('cada copia conserva el fondo de su diapositiva', () => {
    const p = songPresentation(
      { id: 'x', title: 'T', lyrics, order: 'Coro, Verso 2, Coro', backgrounds: { song: null, slides: { '2': 'img' } } },
      'Tahoma',
      (id) => (id ? { mediaId: id, kind: 'image' } : null)
    )
    expect(p.slides.map((s) => s.background?.mediaId ?? null)).toEqual(['img', null, 'img'])
  })
})
