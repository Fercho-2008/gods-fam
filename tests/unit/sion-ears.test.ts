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
