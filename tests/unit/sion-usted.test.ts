import { describe, expect, it } from 'vitest'
import { cleanSay, fixUsted } from '../../src/shared/sion/persona'

describe('SION habla siempre de usted', () => {
  it('la respuesta real del 24-12-2026 (Filipenses 4:13) queda toda de usted', () => {
    const real = 'En Filipenses 4:13, el texto nos dice que, aunque parezca difícil, todo lo que necesites puede hacer cuando está en Cristo. ' +
      'Se aplica a la vida como un café: si está en el café, aunque el mundo parezca grande, tú puede tomar lo que necesita. ¡Y tú también puede hacerlo!'
    const out = cleanSay(real)
    expect(out).not.toMatch(/\btú\b|necesites/i)
    expect(out).toContain('todo lo que necesite puede hacer')
    expect(out).toContain('usted puede tomar')
    expect(out).toContain('¡Y usted también puede hacerlo!')
  })

  it('las palabras con tilde también se corrigen', () => {
    expect(fixUsted('¿Cómo estás? Cuando estés cansado, Dios te sostiene y tú eres fuerte.')).toBe('¿Cómo está? Cuando esté cansado, Dios le sostiene y usted es fuerte.')
    expect(fixUsted('Si confías en él, tu vida cambia.')).toBe('Si confía en él, su vida cambia.')
  })

  it('no toca lo que ya está bien ni palabras que solo se parecen', () => {
    const ok = 'Usted puede pulsar «Fondo». Él está con nosotros. El Señor es mi pastor. Estamos listos.'
    expect(fixUsted(ok)).toBe(ok)
    expect(fixUsted('Tuvo fe')).toBe('Tuvo fe')
  })
})
