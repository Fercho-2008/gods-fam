import { describe, expect, it } from 'vitest'
import { insightFor, insightQuestion, insightSay } from '../../src/shared/sion/insightTool'

describe('SION + INSIGHT', () => {
  it('reconoce preguntas por un tema', () => {
    expect(insightQuestion('¿Qué versículos van con el arrepentimiento?')).toBe('arrepentimiento')
    expect(insightQuestion('qué versículos hablan del perdón')).toBe('perdon')
    expect(insightQuestion('pasajes sobre la fe en tiempos difíciles')).toBe('fe en tiempos dificiles')
    expect(insightQuestion('versos para la familia')).toBe('familia')
    expect(insightQuestion('pon la canción sublime gracia')).toBeNull()
  })

  it('arrepentimiento → pasajes revisados, solo citas, y dice los 3 principales', () => {
    const f = insightFor('arrepentimiento')
    expect(f.items.length).toBeGreaterThanOrEqual(3)
    expect(f.items[0].label).toMatch(/\d+:\d+/)
    const say = insightSay(f)
    expect(say).toMatch(/señor/)
    expect(say).toMatch(/¿Preparo alguno\?/)
    expect(say.split(',').length).toBeLessThanOrEqual(4)
  })

  it('sin resultados lo dice con claridad', () => {
    expect(insightSay(insightFor('zzzz qqqq'))).toMatch(/No tengo pasajes/)
  })
})
