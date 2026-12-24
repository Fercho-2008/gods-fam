import { describe, expect, it } from 'vitest'
import { parsePrepAnswer, prepQuestion } from '../../src/shared/sion/prepare'
import { interpret } from '../../src/shared/sion/interpret'

describe('SION: preparar el servicio por voz (0.6.0)', () => {
  it('entiende la orden de empezar', () => {
    for (const f of ['prepara el servicio', 'vamos a preparar el culto', 'ayúdame a preparar el servicio de hoy', 'prepárame el culto del domingo']) expect(interpret(f).kind, f).toBe('prepare')
  })

  it('«déjalo» para del todo; «no» / «ninguna» pasa al siguiente paso', () => {
    for (const f of ['déjalo', 'ya lo hago yo', 'eso es todo', 'basta']) expect(parsePrepAnswer(f).type, f).toBe('stop')
    for (const f of ['no', 'ninguna', 'nada', 'no, gracias', 'ninguna más']) expect(parsePrepAnswer(f).type, f).toBe('skip')
  })

  it('parte la lista de títulos', () => {
    expect(parsePrepAnswer('Sublime gracia y Cuán grande es él')).toEqual({ type: 'items', names: ['sublime gracia', 'cuan grande es el'], whole: 'sublime gracia y cuan grande es el' })
    expect(parsePrepAnswer('pon la canción Renuévame, Way Maker y luego Oceanos').type === 'items' && (parsePrepAnswer('pon la canción Renuévame, Way Maker y luego Oceanos') as { names: string[] }).names).toEqual(['renuevame', 'way maker', 'oceanos'])
    expect(parsePrepAnswer('la cámara principal')).toEqual({ type: 'items', names: ['principal'], whole: 'principal' })
  })

  it('preguntas', () => {
    expect(prepQuestion(0, false)).toMatch(/canciones/)
    expect(prepQuestion(1, false, ['Cámara 1', 'OBS'])).toBe('¿Añado alguna cámara o fuente? Tiene: Cámara 1 y OBS.')
    expect(prepQuestion(2, true)).toBe('¿Algún vídeo o imagen más?')
  })
})
