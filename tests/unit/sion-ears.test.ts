import { describe, expect, it } from 'vitest'
import { audioCtxFor, cleanTranscript, earsPrompt, pickEarsModel, pickHeard, wavFromPcm16, EARS_BASE_PROMPT } from '../../src/shared/sion/ears'

describe('SION: oídos mejorados (Whisper)', () => {
  it('ventana de audio a medida de la frase (más corta = más rápido)', () => {
    expect(audioCtxFor(1)).toBe(384)
    expect(audioCtxFor(4)).toBe(384)
    expect(audioCtxFor(7)).toBe(414)
    expect(audioCtxFor(10)).toBe(564)
    expect(audioCtxFor(60)).toBe(1500)
  })

  it('limpia lo que escribe Whisper', () => {
    expect(cleanTranscript(' [Música] Proyecta Juan 3:16, por favor. ')).toBe('proyecta juan 3:16 por favor')
    expect(cleanTranscript('(risas)')).toBe('')
    expect(cleanTranscript('Ponmela de Santo')).toBe('ponme la de santo')
  })

  it('WAV correcto de 16 kHz mono', () => {
    const w = wavFromPcm16(new Uint8Array(3200))
    expect(w.length).toBe(3244)
    expect(new TextDecoder().decode(w.subarray(0, 4))).toBe('RIFF')
    expect(new DataView(w.buffer).getUint32(24, true)).toBe(16000)
  })

  it('modelo según el ordenador', () => {
    expect(pickEarsModel(2048, 8)).toBe('base') // 940M
    expect(pickEarsModel(6144, 12)).toBe('small') // RTX 2060
    expect(pickEarsModel(0, 4)).toBe('base')
  })

  it('pista con títulos: favoritas primero y sin pasarse de largo', () => {
    const p = earsPrompt([{ title: 'Uno', updatedAt: '2026-01-01' }, { title: 'Favorita', favorite: true }, { title: 'Reciente', updatedAt: '2026-12-01' }])
    expect(p.startsWith(EARS_BASE_PROMPT)).toBe(true)
    expect(p.indexOf('Favorita')).toBeLessThan(p.indexOf('Reciente'))
    expect(p.indexOf('Reciente')).toBeLessThan(p.indexOf('Uno'))
    expect(earsPrompt(Array.from({ length: 500 }, (_, i) => ({ title: 'Canción número ' + i }))).length).toBeLessThanOrEqual(700)
    expect(earsPrompt([])).toBe(EARS_BASE_PROMPT)
  })

  it('elige la mejor transcripción', () => {
    const titles = ['Cuán grande es Él', 'Santo por siempre']
    // Whisper oye mejor la orden
    expect(pickHeard('pon la pantalla en negro', 'ponla pantalla negro', titles)).toBe('whisper')
    // el de siempre conoce el título y Whisper lo destroza
    expect(pickHeard('prepara la canción juan grande es él', 'prepara la canción cuán grande es él', titles)).toBe('classic')
    // los dos nombran la canción: Whisper
    expect(pickHeard('ponme la de santo por siempre en el servicio', 'ponme la de santo por siempre en vídeo', titles)).toBe('whisper')
    // vacío
    // al de siempre le falta una palabra pero casi todo el título está
    expect(pickHeard('prepara la canción juan grande es él', 'prepara la canción cuán grande él', titles)).toBe('classic')
    expect(pickHeard('ponmela de santo por siempre', 'x', titles)).toBe('whisper')
    expect(pickHeard('', 'siguiente', titles)).toBe('classic')
    expect(pickHeard('siguiente', '', titles)).toBe('whisper')
  })
})

describe('Elegir lo oído (frases reales del 24-12-2026)', () => {
  it('Juan 3:16: gana el que trae el versículo, no «Juan tres y fíces» (3:1)', async () => {
    const { pickHeard: pick } = await import('../../src/shared/sion/ears')
    expect(pick('proyecta juan tres y fíces', 'proyecta juan tres dieciséis', [], 0.9)).toBe('classic')
    // Whisper con más detalle y seguro: gana él
    expect(pick('proyecta juan 316', 'proyecta juan tres', [], 0.9)).toBe('whisper')
  })
  it('conversación: Whisper inseguro no gana («queta queta listos» por «qué tal estás»)', async () => {
    const { pickHeard: pick } = await import('../../src/shared/sion/ears')
    expect(pick('queta queta listos', 'qué tal estás', [], 0.4)).toBe('classic')
    expect(pick('chetán', 'qué tal', [], 0.3)).toBe('classic')
    expect(pick('qué tal estás', 'qué tal esta', [], 0.9)).toBe('whisper')
  })
  it('seguridad de Whisper: media de las palabras (sin signos)', async () => {
    const { whisperConfidence } = await import('../../src/shared/sion/ears')
    expect(whisperConfidence({ segments: [{ words: [{ word: ' ¿', probability: 0.1 }, { word: 'Qué', probability: 0.9 }, { word: ' tal', probability: 0.7 }, { word: '?', probability: 0.1 }] }] })).toBeCloseTo(0.8)
    expect(whisperConfidence({ segments: [{ avg_logprob: Math.log(0.5) }] })).toBeCloseTo(0.5)
  })
  it('«Juan 316» (como lo escribe Whisper) es Juan 3:16; Salmo 119 sigue siendo el capítulo 119', async () => {
    const { interpret: it2 } = await import('../../src/shared/sion/interpret')
    expect(it2('proyecta juan 316')).toMatchObject({ kind: 'bible', ref: { book: 43, chapter: 3, from: 16 } })
    expect(it2('proyecta romanos 828')).toMatchObject({ kind: 'bible', ref: { book: 45, chapter: 8, from: 28 } })
    expect(it2('pon el salmo 119')).toMatchObject({ kind: 'bible', ref: { book: 19, chapter: 119 } })
  })
  it('orden completa: se hace sin esperar a que termine de hablar', async () => {
    const { isCompleteOrder } = await import('../../src/shared/sion/ears')
    const { interpret: it2 } = await import('../../src/shared/sion/interpret')
    expect(isCompleteOrder(it2('proyecta juan tres dieciséis'))).toBe(true)
    expect(isCompleteOrder(it2('siguiente'))).toBe(true)
    expect(isCompleteOrder(it2('pasa a limpio'))).toBe(true)
    expect(isCompleteOrder(it2('proyecta juan tres'))).toBe(false) // puede que diga el versículo
    expect(isCompleteOrder(it2('pon la canción'))).toBe(false)
    expect(isCompleteOrder(it2('qué tal estás'))).toBe(false)
  })
})
