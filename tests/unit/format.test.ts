import { describe, expect, it } from 'vitest'
import { applyFormat, clampBox, formatSegments, parseFormat, remapFormat, styleOf, trimFormat, validFormat } from '../../src/shared/format'
import { lyricsSlices } from '../../src/shared/motion'
import { songPresentation } from '../../src/shared/slides'

const T = 'Cuán grande es Él\ncuán grande es Él'

describe('formato de la letra (tipo procesador de textos)', () => {
  it('aplica, junta y quita formato sin solaparse', () => {
    let m = applyFormat(T, [], 0, 4, { color: '#ffd84a' })
    expect(m).toEqual([{ start: 0, end: 4, text: 'Cuán', color: '#ffd84a' }])
    // negrita sobre parte del trozo amarillo: se parte en dos marcas sin solapes
    m = applyFormat(T, m, 2, 10, { w: 'bold' })
    expect(m.map((x) => [x.text, x.color, x.w])).toEqual([['Cu', '#ffd84a', undefined], ['án', '#ffd84a', 'bold'], [' grand', undefined, 'bold']])
    // quitar todo vuelve a dejarlo sin marcas
    expect(applyFormat(T, m, 0, T.length, { w: null, color: null })).toEqual([])
    // tamaño 1 = normal (no se guarda)
    expect(applyFormat(T, [], 0, 4, { size: 1 })).toEqual([])
  })

  it('dice el estilo común de lo seleccionado (sin contar espacios)', () => {
    const m = applyFormat(T, [], 0, 10, { i: true, size: 1.4 })
    expect(styleOf(T, m, 0, 10)).toMatchObject({ i: true, size: 1.4 })
    expect(styleOf(T, m, 0, 14).i).toBeUndefined()
    expect(styleOf(T, m, 0, 14).size).toBeUndefined()
  })

  it('pinta los trozos en orden y descarta marcas que ya no coinciden', () => {
    const m = applyFormat(T, [], 5, 11, { u: true })
    expect(formatSegments(T, m).map((s) => s.text).join('')).toBe(T)
    expect(validFormat('otra letra', m)).toEqual([])
  })

  it('sigue a su trozo y a su diapositiva al editar la letra', () => {
    const f = { slides: { '0': [{ start: 5, end: 11, text: 'grande', color: '#ff5a4f' }] }, boxes: { '0': { x: 10, y: 10, w: 50, h: 40 } } }
    // se añade una diapositiva delante y se cambia una palabra antes del trozo
    const r = remapFormat(f, ['Cuán grande es Él'], ['Intro', 'Oh cuán grande es Él'])
    expect(r.slides['1']).toEqual([{ start: 8, end: 14, text: 'grande', color: '#ff5a4f' }])
    expect(r.boxes['1']).toEqual({ x: 10, y: 10, w: 50, h: 40 })
    expect(r.slides['0']).toBeUndefined()
    // si el trozo desaparece, la marca se quita (nunca queda rota)
    expect(remapFormat(f, ['Cuán grande es Él'], ['Cuán bello es Él']).slides).toEqual({})
    expect(trimFormat(r, 1)).toEqual({ slides: {}, boxes: {} })
  })

  it('lee lo guardado con seguridad y mantiene el cuadro dentro de la pantalla', () => {
    expect(parseFormat('no es json')).toEqual({ slides: {}, boxes: {} })
    const p = parseFormat({ slides: { '0': [{ start: 0, end: 3, text: 'abc', color: 'rojo' }, { start: 0, end: 3, text: 'abc', i: true }], x: [] }, boxes: { '0': { x: 90, y: 0, w: 50, h: 50 } } })
    expect(p.slides).toEqual({ '0': [{ start: 0, end: 3, text: 'abc', i: true }] })
    expect(p.boxes['0']).toEqual({ x: 50, y: 0, w: 50, h: 50 })
    expect(clampBox({ x: -5, y: 98, w: 2, h: 200 })).toEqual({ x: 0, y: 0, w: 5, h: 100 })
  })

  it('la selección de la letra se reparte por diapositivas y llega a lo proyectado', () => {
    const lyrics = '[Verso 1]\nCuán grande es Él\n\n[Coro]\nAleluya'
    const a = lyrics.indexOf('grande')
    const b = lyrics.indexOf('luya')
    expect(lyricsSlices(lyrics, a, b)).toEqual([{ slide: 0, start: 5, end: 17 }, { slide: 1, start: 0, end: 3 }])
    const p = songPresentation({ id: 's', title: 'x', lyrics, format: { slides: { '0': [{ start: 5, end: 11, text: 'grande', w: 'bold' }] }, boxes: { '1': { x: 0, y: 60, w: 100, h: 40 } } } }, 'Tahoma')
    expect(p.slides[0].format).toEqual([{ start: 5, end: 11, text: 'grande', w: 'bold' }])
    expect(p.slides[1].box).toEqual({ x: 0, y: 60, w: 100, h: 40 })
    expect(p.slides[1].format).toBeUndefined()
  })
})
