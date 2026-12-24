import { describe, expect, it } from 'vitest'
import { findFix, fixMemoryText, offerText, parseFix } from '../../src/shared/sion/fixes'
import { interpret } from '../../src/shared/sion/interpret'

describe('SION aprende de los arreglos', () => {
  const fix = { problem: 'camera' as const, subject: 'Canon XA40', action: 'reopen-camera' as const }

  it('se guarda como una frase normal y se vuelve a leer', () => {
    const t = fixMemoryText(fix)
    expect(t).toBe('Arreglo aprendido: si se desconecta la cámara «Canon XA40», volver a abrirla.')
    expect(parseFix(t)).toEqual(fix)
    expect(parseFix('El pastor se llama Juan')).toBeNull()
  })

  it('solo propone el arreglo de esa cámara', () => {
    const mem = ['El pastor se llama Juan', fixMemoryText(fix)]
    expect(findFix(mem, 'camera', 'Canon XA40')).toEqual(fix)
    expect(findFix(mem, 'camera', 'Otra cámara')).toBeNull()
    expect(offerText(fix)).toMatch(/La última vez se arregló volviéndola a abrir\. ¿Lo hago\?$/)
  })

  it('orden «vuelve a abrir la cámara»', () => {
    for (const f of ['vuelve a abrir la cámara', 'reconecta las cámaras', 'abre otra vez la cámara', 'reinicia la capturadora', 'vuelve abrirla cámara', 'vuelve a poner la cámara']) expect(interpret(f).kind, f).toBe('reopenCamera')
  })
})
