import { describe, expect, it } from 'vitest'
import { remapSlideBackgrounds, songPresentation } from '../../src/shared/slides'
import type { Background } from '../../src/shared/types'

const resolve = (id: string | null | undefined): Background | null => (id && id !== 'borrado' ? { mediaId: id, kind: 'image' } : null)

describe('fondos de canciones', () => {
  it('aplica el fondo de la canción y el propio de cada diapositiva', () => {
    const p = songPresentation(
      { id: 's', title: 'T', lyrics: 'uno\n\ndos\n\ntres', backgrounds: { song: 'gen', slides: { '1': 'propio', '2': 'borrado' } } },
      'Tahoma',
      resolve
    )
    expect(p.background).toEqual({ mediaId: 'gen', kind: 'image' })
    expect(p.slides[0].background).toBeUndefined()
    expect(p.slides[1].background).toEqual({ mediaId: 'propio', kind: 'image' })
    // un medio quitado de la biblioteca no rompe nada: se usa el de la canción
    expect(p.slides[2].background).toBeUndefined()
  })

  it('al insertar una diapositiva, el fondo sigue a su diapositiva', () => {
    expect(remapSlideBackgrounds({ '1': 'a' }, ['uno', 'dos'], ['nueva', 'uno', 'dos'])).toEqual({ '2': 'a' })
  })
  it('si se cambia el texto, se queda en el mismo número', () => {
    expect(remapSlideBackgrounds({ '0': 'a' }, ['uno', 'dos'], ['uno cambiado', 'dos'])).toEqual({ '0': 'a' })
  })
  it('si se borra la última diapositiva, su fondo desaparece', () => {
    expect(remapSlideBackgrounds({ '1': 'a' }, ['uno', 'dos'], ['uno'])).toEqual({})
  })
})
