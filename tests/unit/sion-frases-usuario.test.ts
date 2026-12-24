/**
 * Frases tal como las oyó SION en el PC del usuario (24-12-2026): INSIGHT con palabras mal oídas y CHECK del ordenador.
 */
import { describe, expect, it } from 'vitest'
import { interpret } from '../../src/shared/sion/interpret'
import { insightFor, insightQuestion } from '../../src/shared/sion/insightTool'

describe('Frases reales del usuario', () => {
  it('pregunta de INSIGHT aunque venga mal oída o con restos delante', () => {
    expect(insightQuestion('dime versó sobre el arrepentimiento')).toBe('arrepentimiento')
    expect(insightQuestion('que me digas versó sobre el arrepentimiento')).toBe('arrepentimiento')
    expect(insightQuestion('olecione dime versos sobre el arrepentimiento')).toBe('arrepentimiento')
    expect(insightQuestion('dime algún verso de la fe')).toBe('fe')
    // una cita no es un tema
    expect(insightQuestion('proyecta el versículo de juan 3 16')).toBeNull()
  })
  it('INSIGHT encuentra el tema aunque la palabra llegue mal («repentimiento», «repeldimento»)', () => {
    for (const q of ['repentimiento', 'la repentimiento', 'arrepentimiento']) {
      const f = insightFor(q)
      expect(f.items.length, q).toBeGreaterThan(0)
      expect(f.topic?.toLowerCase(), q).toContain('arrepent')
    }
    // algo que no se parece a nada sigue sin inventar
    expect(insightFor('xqzwv').items.length).toBe(0)
  })
  it('«chequea el ordenador», «haz check del pc» → CHECK', () => {
    for (const s of ['chequea el ordenador', 'haz check del pc', 'haz un check al ordenador', 'haz jack el ordenador', 'revisa el equipo', 'chequea el pc']) {
      expect(interpret(s).kind, s).toBe('check')
    }
  })
  it('borrar y vaciar servicios (pedido del usuario)', () => {
    expect(interpret('vacía el servicio')).toEqual({ kind: 'serviceClear' })
    expect(interpret('borra todo lo del servicio')).toEqual({ kind: 'serviceClear' })
    expect(interpret('quita todo del servicio')).toEqual({ kind: 'serviceClear' })
    expect(interpret('borra el servicio')).toEqual({ kind: 'serviceDelete', query: '' })
    expect(interpret('borra este servicio')).toEqual({ kind: 'serviceDelete', query: '' })
    expect(interpret('elimina el servicio del domingo')).toEqual({ kind: 'serviceDelete', query: 'domingo' })
    expect(interpret('borra el servicio culto jueves')).toEqual({ kind: 'serviceDelete', query: 'culto jueves' })
    // quitar UN elemento sigue igual
    expect(interpret('quita sublime gracia del servicio').kind).toBe('serviceRemove')
  })
  it('«¿qué dice Juan 3:16?» lo lee (y ofrece explicarlo); «explícame…», «qué significa…» lo explican', () => {
    expect(interpret('qué dice juan 3 16')).toMatchObject({ kind: 'verseRead', ref: { book: 43, chapter: 3, from: 16 }, explain: false })
    expect(interpret('léeme juan tres dieciséis')).toMatchObject({ kind: 'verseRead', explain: false })
    expect(interpret('qué dice juan 316')).toMatchObject({ kind: 'verseRead', ref: { chapter: 3, from: 16 } })
    expect(interpret('explícame juan 3 16')).toMatchObject({ kind: 'verseRead', explain: true })
    expect(interpret('qué significa romanos 8 28')).toMatchObject({ kind: 'verseRead', ref: { book: 45, chapter: 8, from: 28 }, explain: true })
    // lo de siempre no cambia
    expect(interpret('proyecta juan 3 16').kind).toBe('bible')
    expect(interpret('qué dice el ordenador').kind).not.toBe('verseRead')
  })
  it('sí o no con más palabras (como lo dijo el usuario): «sí, vacíalo», «si explica los», «vacíalo»', async () => {
    const { yesNo } = await import('../../src/shared/sion/interpret')
    for (const s of ['sí', 'sí, vacíalo', 'si explica los', 'si explicarlo', 'vale, hazlo', 'claro', 'vacíalo', 'bórralo', 'proyéctalo', 'adelante']) expect(yesNo(s), s).toBe('yes')
    for (const s of ['no', 'no, déjalo', 'mejor no', 'ahora no', 'déjalo']) expect(yesNo(s), s).toBe('no')
    for (const s of ['proyecta juan 3 16', 'pon el logo', 'qué tal']) expect(yesNo(s), s).toBeNull()
    expect(interpret('explícalo')).toEqual({ kind: 'explainLast' })
    expect(interpret('qué significa eso')).toEqual({ kind: 'explainLast' })
  })
  it('lo que oyó en la prueba del 24-12: «quedice», «se explícamelo», repeticiones de Whisper, «qué dice» frente a «elige»', async () => {
    const { pickHeard, isRepeating } = await import('../../src/shared/sion/ears')
    const { yesNo } = await import('../../src/shared/sion/interpret')
    expect(interpret('quedice juan 3 16')).toMatchObject({ kind: 'verseRead', ref: { chapter: 3, from: 16 } })
    expect(yesNo('se explícamelo')).toBe('yes')
    expect(yesNo('c explícalo')).toBe('yes')
    expect(interpret('se explícamelo')).toEqual({ kind: 'explainLast' })
    expect(isRepeating('qué dice juan 36 qué dice juan 36 qué dice juan 36')).toBe(true)
    expect(isRepeating('escrícame lo lo voy a explicar')).toBe(true)
    expect(isRepeating('qué dice juan 3 16')).toBe(false)
    expect(isRepeating('no no')).toBe(false)
    expect(pickHeard('qué dice juan 36 qué dice juan 36 qué dice juan 36', 'qué dice juan tres dieciseis', [], 0.86)).toBe('classic')
    expect(pickHeard('qué dice juan tres dieciséis', 'elige juan tres dieciséis', [], 0.58)).toBe('whisper')
  })
})
