import { describe, expect, it } from 'vitest'
import { speakable } from '../../src/shared/sion/speech'

describe('SION: citas dichas en voz alta', () => {
  it('no deja «16:16» (la voz de Windows lo lee como una hora)', () => {
    expect(speakable('Proyectando Juan 16:16.')).toBe('Proyectando Juan 16, versículo 16.')
    expect(speakable('Salmo 23:1-6, preparado.')).toBe('Salmo 23, versículos 1 al 6, preparado.')
    expect(speakable('Lucas 15:11-32, Salmo 51:1-19 y Lucas 19:1-10')).toBe('Lucas 15, versículos 11 al 32, Salmo 51, versículos 1 al 19 y Lucas 19, versículos 1 al 10')
    expect(speakable('Hola, señor.')).toBe('Hola, señor.')
  })
})
