import { describe, expect, it } from 'vitest'
import { findProjection } from '../../src/shared/screens'
import { isCtrlAChord } from '../../src/renderer/utils/ctrlA'

describe('pantalla de proyección', () => {
  const all = [{ id: 1, label: 'Generic PnP Monitor' }, { id: 77, label: 'EPSON PJ' }]
  it('la encuentra por su número', () => expect(findProjection(all, 77, 'EPSON PJ')?.id).toBe(77))
  it('si Windows le cambió el número, la encuentra por su nombre', () => expect(findProjection(all, 5, 'EPSON PJ')?.id).toBe(77))
  it('sin número ni nombre que coincida, ninguna', () => {
    expect(findProjection(all, 5, 'Otra')).toBeNull()
    expect(findProjection(all, null, 'EPSON PJ')).toBeNull()
  })
})

describe('Ctrl+A', () => {
  const ev = (key: string, mods: Partial<KeyboardEvent> = {}) => ({ key, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...mods }) as KeyboardEvent
  it('con Ctrl pulsada es el atajo', () => expect(isCtrlAChord(ev('a', { ctrlKey: true }))).toBe(true))
  it('una «a» normal se escribe', () => expect(isCtrlAChord(ev('a'), Date.now() + 10_000)).toBe(false))
  it('otras teclas con Ctrl no se tocan', () => expect(isCtrlAChord(ev('c', { ctrlKey: true }))).toBe(false))
})
