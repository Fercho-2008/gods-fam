import { describe, expect, it } from 'vitest'
import { songSlides } from '../../src/shared/slides'
import { lyricsRanges, lyricsSelection, newMark, parseMotion, plan, putMark, remapMotion, segments, validMarks, type MotionMark } from '../../src/shared/motion'

const LYRICS = '[Verso 1]\nSanto, santo, santo\n  es el Señor  \n\n[Coro]\nDigno es el Cordero\nde gloria y honor\n'
const texts = songSlides(LYRICS).map((s) => s.text)
const sel = (a: string, which = 0): ReturnType<typeof lyricsSelection> => {
  let at = -1
  for (let k = 0; k <= which; k++) at = LYRICS.indexOf(a, at + 1)
  return lyricsSelection(LYRICS, at, at + a.length, (i) => texts[i])
}
const mark = (r: ReturnType<typeof lyricsSelection>, fx: MotionMark['fx'] = 'float'): MotionMark => {
  if ('error' in r) throw new Error(r.error)
  return newMark(fx, r)
}

describe('MOTION · selección en el cuadro de la letra', () => {
  it('una palabra: diapositiva y posición correctas', () => {
    const r = sel('Señor')
    expect(r).toEqual({ slide: 0, start: texts[0].indexOf('Señor'), end: texts[0].indexOf('Señor') + 5, text: 'Señor' })
  })
  it('una frase de dos líneas conserva el salto de línea y quita espacios sobrantes', () => {
    const a = LYRICS.indexOf('santo\n')
    const b = LYRICS.indexOf('Señor') + 5 + 2
    const r = lyricsSelection(LYRICS, a, b, (i) => texts[i])
    expect(r).toMatchObject({ slide: 0, text: 'santo\nes el Señor' })
  })
  it('selección de dos diapositivas o vacía: lo dice', () => {
    expect(lyricsSelection(LYRICS, LYRICS.indexOf('Señor'), LYRICS.indexOf('Cordero'), (i) => texts[i])).toEqual({ error: 'several' })
    expect(lyricsSelection(LYRICS, 0, 9, (i) => texts[i])).toEqual({ error: 'empty' })
    expect(lyricsSelection(LYRICS, 5, 5, (i) => texts[i])).toEqual({ error: 'empty' })
  })
  it('los fragmentos se marcan en su sitio dentro de la letra', () => {
    const m = mark(sel('Cordero'))
    const [r] = lyricsRanges(LYRICS, { slides: { '1': [m] } })
    expect(LYRICS.slice(r.from, r.to)).toBe('Cordero')
  })
})

describe('MOTION · marcas', () => {
  it('varios fragmentos y animaciones distintas en una diapositiva, sin cambiar el texto', () => {
    let list = putMark([], mark(sel('Santo'), 'type'))
    list = putMark(list, mark(sel('Señor'), 'shine'))
    const segs = segments(texts[0], list)
    expect(segs.map((s) => s.text).join('')).toBe(texts[0])
    expect(segs.filter((s) => s.mark).map((s) => s.mark!.fx)).toEqual(['type', 'shine'])
  })
  it('modificar = sustituir la que se pisa; eliminar = quitarla', () => {
    const list = putMark([mark(sel('Santo'), 'type')], mark(sel('Santo, santo'), 'zoom'))
    expect(list).toHaveLength(1)
    expect(list[0].fx).toBe('zoom')
    expect(list.filter((m) => m.start !== list[0].start)).toEqual([])
  })
  it('una marca que ya no coincide con el texto no se usa (texto normal)', () => {
    const m = mark(sel('Señor'))
    expect(validMarks(texts[0], [m])).toHaveLength(1)
    expect(validMarks(texts[0].replace('Señor', 'Rey'), [m])).toHaveLength(0)
    expect(segments('otro texto', [m])).toEqual([{ text: 'otro texto' }])
  })
  it('guardado seguro: lo inválido se descarta sin errores', () => {
    const good = mark(sel('Señor'))
    const m = parseMotion(JSON.stringify({ slides: { '0': [good, { ...good, fx: '<script>' }, { start: 'x' }], abc: [good] } }))
    expect(m).toEqual({ slides: { '0': [good] } })
    expect(parseMotion('no es json')).toEqual({ slides: {} })
    expect(parseMotion(null)).toEqual({ slides: {} })
  })
})

describe('MOTION · al editar la letra', () => {
  const m0 = mark(sel('Señor'))
  const motion = { slides: { '0': [m0] } }
  it('se mueve con su diapositiva si cambia de número', () => {
    const r = remapMotion(motion, texts, ['Nueva', ...texts])
    expect(Object.keys(r.slides)).toEqual(['1'])
  })
  it('diapositiva editada: el fragmento se vuelve a buscar; borrado = se quita', () => {
    const edited = ['Oh, ' + texts[0], texts[1]]
    const r = remapMotion(motion, texts, edited)
    expect(edited[0].slice(r.slides['0'][0].start, r.slides['0'][0].end)).toBe('Señor')
    expect(remapMotion(motion, texts, ['Santo, santo, santo\nes el Rey', texts[1]])).toEqual({ slides: {} })
  })
  it('diapositiva duplicada: las dos conservan la animación', () => {
    const r = remapMotion(motion, texts, [texts[0], texts[0], texts[1]])
    expect(Object.keys(r.slides)).toEqual(['0', '1'])
  })
})

describe('MOTION · tiempos', () => {
  it('una tras otra, con su retraso y sin pasar del máximo', () => {
    const a = { ...mark(sel('Santo'), 'type') }
    const b = { ...mark(sel('Señor'), 'float'), delay: 300 }
    const [ta, tb] = plan([a, b], { loop: false, max: 4000 })
    expect(ta.at).toBe(0)
    expect(tb.at).toBe(ta.span + 300)
    const long = newMark('type', { start: 0, end: 400, text: 'x'.repeat(400) })
    expect(plan([long], { loop: false, max: 2000 })[0].span).toBeLessThanOrEqual(2000)
  })
  it('los que se repiten: 2 veces, o sin fin si se permite el movimiento continuo', () => {
    const p = mark(sel('Señor'), 'pulse')
    expect(plan([p], { loop: false, max: 4000 })[0].times).toBe(2)
    expect(plan([p], { loop: true, max: 4000 })[0].times).toBe(Infinity)
  })
})

describe('MOTION · copia de una diapositiva junto con otros cambios', () => {
  it('la copia recibe la animación aunque el original también se edite', () => {
    const m = { slides: { '0': [newMark('zoom', { start: 12, end: 17, text: 'Señor' })] } }
    const r = remapMotion(m, ['Santo es el Señor\nDigno', 'Gloria'], ['Oh santo es el Señor', 'Gloria', 'Oh santo es el Señor'])
    expect(Object.keys(r.slides)).toEqual(['0', '2'])
  })
})
