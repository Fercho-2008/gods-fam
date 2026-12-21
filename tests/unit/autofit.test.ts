import { describe, expect, it } from 'vitest'
import { fitFontSize } from '@shared/autofit'

describe('ajuste automático del tamaño de letra', () => {
  it('encuentra el mayor tamaño que cabe', () => {
    expect(fitFontSize(10, 100, (s) => s <= 57)).toBe(57)
  })
  it('usa el máximo si todo cabe y el mínimo si nada cabe', () => {
    expect(fitFontSize(10, 100, () => true)).toBe(100)
    expect(fitFontSize(10, 100, () => false)).toBe(10)
  })
  it('hace pocas mediciones (búsqueda binaria)', () => {
    let n = 0
    fitFontSize(20, 120, (s) => (n++, s <= 33))
    expect(n).toBeLessThanOrEqual(9)
  })
})
