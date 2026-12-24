import { describe, expect, it } from 'vitest'
import { checkSummary, sionIssues, type SionCheckInput } from '../../src/shared/sion/check'
import { interpret } from '../../src/shared/sion/interpret'

const ok: SionCheckInput = {
  enabled: true, name: 'SION', status: 'idle', statusText: '', micProblem: '', outProblem: '', mics: 1,
  earsOn: true, ears: { state: 'ready' }, naturalOn: true, natural: { state: 'ready' }, advanced: false, brain: null, silent: false, windowsVoices: 2
}

describe('CHECK × SION', () => {
  it('todo bien: nada que decir; apagado: no se revisa', () => {
    expect(sionIssues(ok)).toEqual([])
    expect(sionIssues({ ...ok, enabled: false, mics: 0 })).toEqual([])
  })

  it('sin micrófono = crítico; sin cascos = aviso; voces sin bajar = recomendación', () => {
    const r = sionIssues({ ...ok, mics: 0, outProblem: 'Los cascos del asistente no están conectados', natural: { state: 'missing' } })
    expect(r.map((i) => i.level)).toEqual(['error', 'warning', 'tip'])
    expect(r.every((i) => i.area === 'sion')).toBe(true)
  })

  it('sin ninguna voz posible = crítico; silencio = recomendación; cerebro sin bajar en modo avanzado = aviso', () => {
    const r = sionIssues({ ...ok, naturalOn: false, windowsVoices: 0, silent: true, advanced: true, brain: { state: 'missing' } })
    expect(r.find((i) => i.level === 'error')?.title).toMatch(/ninguna voz/)
    expect(r.some((i) => i.level === 'tip' && /silencio/.test(i.title))).toBe(true)
    expect(r.some((i) => i.level === 'warning' && /cerebro/.test(i.title))).toBe(true)
  })

  it('resumen hablado', () => {
    expect(checkSummary([])).toMatch(/ningún problema/)
    expect(checkSummary([{ level: 'tip', area: 'media', title: 'x', fix: 'y' }])).toMatch(/una recomendación/)
    const s = checkSummary([
      { level: 'warning', area: 'bible', title: 'Aviso', fix: 'Arreglo del aviso.' },
      { level: 'error', area: 'songs', title: '«Sublime gracia» no tiene letra', fix: 'Ábrela con «Editar».' }
    ])
    expect(s).toBe('Hay un problema grave y un aviso. El más importante: Sublime gracia no tiene letra. Ábrela con Editar.')
    expect(checkSummary([{ level: 'warning', area: 'bible', title: 'A', fix: 'B' }, { level: 'warning', area: 'bible', title: 'C', fix: 'D' }])).toMatch(/^No hay nada grave\. Hay 2 avisos/)
  })

  it('«haz un chequeo» es la orden de comprobar', () => {
    for (const f of ['haz un chequeo', 'haz el check', 'hazme una comprobación', 'revisa que todo está bien', '¿está todo listo?', 'hace un chequeo']) expect(interpret(f).kind, f).toBe('check')
  })
})
