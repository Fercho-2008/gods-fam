import { describe, expect, it } from 'vitest'
import { interpret } from '../../src/shared/sion/interpret'
import { sionIssues, sionPassed, type SionCheckInput } from '../../src/shared/sion/check'
import { helpSystemPrompt } from '../../src/shared/sion/help'
import { orbText } from '../../src/renderer/sion/SionOrb'

describe('«¿quién eres?» tiene respuesta fija', () => {
  it('las formas habituales', () => {
    for (const s of ['quién eres', '¿quién eres tú?', 'cómo te llamas', 'qué eres', 'preséntate', 'quién te ha creado', 'eres una inteligencia artificial'])
      expect(interpret(s).kind, s).toBe('identity')
    expect(interpret('quién es el autor de sublime gracia').kind).not.toBe('identity')
  })
})

describe('texto junto a la esfera (opcional)', () => {
  it('por defecto se ve lo que dice; apagado, solo el estado; los errores y el modo silencioso, siempre', () => {
    expect(orbText('speaking', 'Hebreos 11:2 dice…', true)).toBe('Hebreos 11:2 dice…')
    expect(orbText('speaking', 'Hebreos 11:2 dice…', false)).toBe('Respondiendo…')
    expect(orbText('listening', 'Escuchando', false)).toBe('Escuchando…')
    expect(orbText('processing', 'proyecta juan', false)).toBe('Pensando…')
    expect(orbText('error', 'No hay micrófono', false)).toBe('No hay micrófono')
    expect(orbText('speaking', 'Pantalla en negro.', false, true)).toBe('Pantalla en negro.')
  })
})

describe('CHECK dice también lo que está bien de SION', () => {
  const base: SionCheckInput = {
    enabled: true, name: 'SION', status: 'idle', statusText: '', micProblem: '', outProblem: '', mics: 1,
    earsOn: true, ears: { state: 'off' }, naturalOn: true, natural: { state: 'ready' }, advanced: true, brain: { state: 'off' },
    silent: false, windowsVoices: 2, micLabel: 'Micrófono USB', outLabel: 'Cascos', brainWhy: 'Ordenador potente (RTX 2060 con 6 GB): cerebro completo en la tarjeta gráfica'
  }
  it('todo bien: sin avisos y con la lista de lo comprobado', () => {
    expect(sionIssues(base)).toEqual([])
    const ok = sionPassed(base)
    expect(ok).toContain('SION escucha con «Micrófono USB».')
    expect(ok).toContain('SION responde por «Cascos».')
    expect(ok.some((s) => /tarjeta gráfica/.test(s))).toBe(true)
  })
  it('lo que falla no sale como bien', () => {
    const bad = { ...base, mics: 0, brain: { state: 'missing' as const } }
    expect(sionIssues(bad).length).toBeGreaterThan(0)
    expect(sionPassed(bad).some((s) => /escucha|cerebro/.test(s))).toBe(false)
  })
})

describe('humor de la ayuda según el cerebro', () => {
  it('el grande inventa las bromas; el pequeño no recibe esa orden (usa la lista escrita a mano)', () => {
    expect(helpSystemPrompt('more', true)).toMatch(/broma/)
    expect(helpSystemPrompt('more', false)).not.toMatch(/HUMOR/)
  })
})
