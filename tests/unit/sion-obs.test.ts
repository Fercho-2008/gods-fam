import { describe, expect, it } from 'vitest'
import { interpret } from '../../src/shared/sion/interpret'

describe('SION: órdenes de OBS (0.6.0)', () => {
  it('escenas', () => {
    expect(interpret('cambia a la escena cámara 2')).toEqual({ kind: 'obsScene', query: 'camara 2' })
    expect(interpret('pon la escena pantalla')).toEqual({ kind: 'obsScene', query: 'pantalla' })
    expect(interpret('escena púlpito')).toEqual({ kind: 'obsScene', query: 'pulpito' })
    expect(interpret('¿qué escenas hay?').kind).toBe('obsScenes')
  })

  it('transiciones con nombre y duración', () => {
    expect(interpret('pon la transición fundido')).toEqual({ kind: 'obsTransition', query: 'fundido', ms: undefined })
    expect(interpret('cambia con corte')).toEqual({ kind: 'obsTransition', query: 'corte', ms: undefined })
    expect(interpret('pon la transición fundido de 2 segundos')).toEqual({ kind: 'obsTransition', query: 'fundido', ms: 2000 })
    expect(interpret('pon la transición de 500 milisegundos')).toEqual({ kind: 'obsTransition', query: '', ms: 500 })
  })

  it('grabar y emitir (parar lleva pregunta en el ejecutor)', () => {
    for (const f of ['empieza a grabar', 'graba', 'inicia la grabación']) expect(interpret(f), f).toEqual({ kind: 'obsRecord', on: true })
    for (const f of ['para la grabación', 'deja de grabar']) expect(interpret(f), f).toEqual({ kind: 'obsRecord', on: false })
    for (const f of ['empieza la emisión', 'inicia el directo', 'empieza a emitir', 'empieza la transmisión']) expect(interpret(f), f).toEqual({ kind: 'obsStream', on: true })
    for (const f of ['para la emisión', 'corta el directo', 'termina la transmisión', 'deja de emitir']) expect(interpret(f), f).toEqual({ kind: 'obsStream', on: false })
  })

  it('no se confunde con órdenes que ya existían', () => {
    expect(interpret('siguiente').kind).toBe('next')
    expect(interpret('pon el reloj').kind).toBe('clock')
    expect(interpret('pantalla en negro').kind).not.toMatch(/^obs/)
  })
})
