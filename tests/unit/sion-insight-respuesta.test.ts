/**
 * Tras «dime versículos sobre el arrepentimiento», SION pregunta «¿Preparo alguno?» y sigue escuchando
 * (petición del usuario, 24-12-2026: «se corta y me deja hablando solo»). Aquí: cómo entiende la respuesta.
 */
import { describe, expect, it, vi } from 'vitest'

const store = new Map<string, string>()
vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) })
vi.stubGlobal('window', { gf: { on: () => () => {}, invoke: async () => ({ ok: true, data: null }) }, addEventListener: () => {}, localStorage: globalThis.localStorage })
vi.mock('../../src/renderer/api', () => ({ api: vi.fn(async () => ({})), errMsg: (e: unknown) => String(e) }))

describe('Respuesta a la lista de INSIGHT', () => {
  it('la respuesta deja el micrófono abierto y entiende «sí, el segundo», «prepara el tercero», «sí», «no»', async () => {
    const { converse, insightAnswer } = await import('../../src/renderer/sion/converse')
    const ans = await converse('sion', '¿qué versículos hablan del arrepentimiento?', async () => ({ say: '' }))
    expect(ans.say).toMatch(/¿Preparo alguno\?/)
    expect(ans.chat).toBe(true)
    const two = insightAnswer('sí, el segundo')
    expect(two && 'intent' in two && two.intent).toMatchObject({ kind: 'bible', project: false })
    const three = insightAnswer('proyecta el tercero')
    expect(three && 'intent' in three && three.intent).toMatchObject({ kind: 'bible', project: true })
    expect(two && 'intent' in two && three && 'intent' in three && two.intent !== three.intent).toBe(true)
    expect(insightAnswer('sí')).toMatchObject({ ask: expect.stringMatching(/Cuál/) })
    expect(insightAnswer('pon el logo')).toBeNull()
    expect(insightAnswer('no gracias')).toMatchObject({ done: expect.any(String) })
    // tras «no», ya no hay lista pendiente
    expect(insightAnswer('el primero')).toBeNull()
  })
})
