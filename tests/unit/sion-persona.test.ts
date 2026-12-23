import { describe, expect, it } from 'vitest'
import { interpret } from '../../src/shared/sion/interpret'
import { ORDER_EXAMPLES, cleanSay, fixUsted, systemPrompt } from '../../src/shared/sion/persona'

describe('modo avanzado: fichas y órdenes', () => {
  it('todas las frases de ejemplo que se enseñan al cerebro las entiende el modo clásico', () => {
    for (const [f] of ORDER_EXAMPLES) {
      const frase = f.replace('<título>', 'santo por siempre').replace('<nombre>', 'bautismo').replace('<texto>', 'el coche rojo tiene las luces encendidas')
      const i = interpret(frase)
      expect(i.kind, frase).not.toBe('unknown')
    }
    expect(interpret('proyecta juan 3 16')).toMatchObject({ kind: 'bible', project: true })
    expect(interpret('pon salmos 23 1 al 6')).toMatchObject({ kind: 'bible', project: false })
    expect(interpret('proyecta la canción santo por siempre')).toMatchObject({ kind: 'named', hint: 'song', project: true })
  })

  it('cada asistente tiene su ficha, con usted y el género correcto', () => {
    expect(systemPrompt('sion')).toMatch(/Eres SION/)
    expect(systemPrompt('sion')).toMatch(/masculino/)
    expect(systemPrompt('shalom')).toMatch(/femenino/)
    expect(systemPrompt('eden')).toMatch(/Eres EDÉN/)
    expect(systemPrompt('sion')).toMatch(/usted/)
    expect(systemPrompt('sion', 'none')).toMatch(/Sin bromas/)
  })

  it('corrige el tuteo más habitual', () => {
    expect(fixUsted('¡Hola! ¿Cómo puedo ayudarte hoy?')).toBe('¡Hola! ¿Cómo puedo ayudarle hoy?')
    expect(fixUsted('¿Quieres que lo proyecte?')).toBe('¿Quiere que lo proyecte?')
    expect(fixUsted('Te recomiendo Salmos 51.')).toBe('Le recomiendo Salmos 51.')
    expect(fixUsted('Dime qué necesitas, ¿y tú?')).toBe('Dígame qué necesita, ¿y usted?')
    expect(fixUsted('Su canción está preparada.')).toBe('Su canción está preparada.')
  })

  it('limpia lo que no se debe decir en voz alta', () => {
    expect(cleanSay('<think>\n</think>\n**Hola**, señor')).toBe('Hola, señor')
  })
})
