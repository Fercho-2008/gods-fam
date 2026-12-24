import { describe, expect, it } from 'vitest'
import { interpret } from '../../src/shared/sion/interpret'
import { findHelp, helpPlain, helpQuip, howToQuestion } from '../../src/shared/sion/help'
import { humorLine } from '../../src/shared/sion/persona'

describe('SION responde «¿cómo se hace…?» con pasos a mano', () => {
  it('es una pregunta de ayuda (no una orden) y encuentra el tema correcto', () => {
    const cases: [string, string][] = [
      ['cómo proyecto un versículo', 'versiculo'],
      ['¿cómo se pone un fondo?', 'fondo'],
      ['explícame cómo crear una canción', 'cancion-nueva'],
      ['cómo puedo dividir una canción en diapositivas', 'cancion-editar'],
      ['cómo pongo un powerpoint', 'presentacion'],
      ['dónde está la cámara de OBS', 'camara'],
      ['cómo se pone la pantalla en negro', 'negro'],
      ['cómo elijo la pantalla del proyector', 'pantalla'],
      ['cómo controlo desde el móvil', 'movil'],
      ['cómo cambio el tamaño de la letra', 'letra'],
      ['cómo pongo una cuenta atrás', 'temporizador']
    ]
    for (const [q, id] of cases) {
      expect(interpret(q).kind, q).toBe('howTo')
      expect(findHelp(q)[0]?.id, q).toBe(id)
    }
  })

  it('la conversación y las órdenes no cambian', () => {
    expect(howToQuestion('cómo estás')).toBeNull()
    expect(interpret('cómo estás').kind).not.toBe('howTo')
    expect(interpret('para qué sirve este programa').kind).toBe('about')
    expect(interpret('proyecta juan 3 16').kind).toBe('bible')
    expect(interpret('qué dice juan 3 16').kind).toBe('verseRead')
  })

  it('las bromas de la ayuda salen al azar y no se repiten seguidas; «sin bromas» no pone ninguna', () => {
    expect(helpQuip('none')).toBe('')
    const seen = new Set<string>()
    for (let i = 0; i < 6; i++) seen.add(helpQuip('more'))
    expect(seen.size).toBe(6)
    expect(helpQuip('subtle', () => 0.1)).toBe('')
    expect(helpQuip('subtle', () => 0.9)).not.toBe('')
  })

  it('sin tema conocido lo dice con sinceridad; el humor nunca bromea con la Biblia', () => {
    expect(helpPlain([])).toMatch(/No tengo ayuda/)
    for (const h of ['none', 'subtle', 'more'] as const) expect(humorLine(h, 'bible')).not.toMatch(/humor simpático/)
    expect(humorLine('more', 'bible')).toMatch(/NUNCA se ríe de Dios/)
    expect(humorLine('more', 'help')).toMatch(/humor/)
  })
})
