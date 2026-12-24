import { describe, expect, it } from 'vitest'
import { speechChunks } from '../../src/renderer/sion/speaker'

describe('las respuestas largas se dicen enteras, por trozos', () => {
  it('no pierde ni una palabra y ningún trozo pasa del máximo', () => {
    const text = 'Primero, pulse «Fondo» en la barra de la derecha. '.repeat(12) + 'Hecho. Si algo falla, siempre podemos echarle la culpa al cable HDMI.'
    const parts = speechChunks(text)
    expect(parts.length).toBeGreaterThan(1)
    for (const p of parts) expect(p.length).toBeLessThanOrEqual(360)
    expect(parts.join(' ').replace(/\s+/g, ' ')).toBe(text.replace(/\s+/g, ' ').trim())
  })

  it('una frase larguísima sin puntos también se corta sin perder nada', () => {
    const text = Array.from({ length: 120 }, (_, i) => 'palabra' + i).join(' ')
    const parts = speechChunks(text)
    for (const p of parts) expect(p.length).toBeLessThanOrEqual(360)
    expect(parts.join(' ')).toBe(text)
  })
})
