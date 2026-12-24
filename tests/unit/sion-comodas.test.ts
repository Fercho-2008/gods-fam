import { describe, expect, it } from 'vitest'
import { findFavorite, logSummary, worthLogging } from '../../src/shared/sion/log'
import { interpret } from '../../src/shared/sion/interpret'

describe('SION: órdenes cómodas (0.6.0)', () => {
  it('vuelve atrás = la pantalla como estaba; «anterior» sigue siendo la diapositiva anterior', () => {
    for (const f of ['vuelve atrás', 'pon lo de antes', 'déjalo como estaba']) expect(interpret(f).kind, f).toBe('back')
    for (const f of ['anterior', 'la anterior', 'atrás']) expect(interpret(f).kind, f).toBe('prev')
  })

  it('deshacer, rehacer y registro', () => {
    for (const f of ['deshaz eso', 'deshazlo', 'no era eso', 'de esa eso', 'anula eso']) expect(interpret(f).kind, f).toBe('undo')
    for (const f of ['rehaz', 'vuelve a hacerlo', 'hazlo otra vez']) expect(interpret(f).kind, f).toBe('redo')
    for (const f of ['¿qué has hecho hoy?', 'dime lo que has hecho', 'resumen de hoy']) expect(interpret(f).kind, f).toBe('log')
  })

  it('guardar favoritos por voz', () => {
    expect(interpret('guarda este fondo como el de siempre')).toEqual({ kind: 'favSave', what: 'background', name: 'de siempre' })
    expect(interpret('guarda este aviso como ofrenda')).toEqual({ kind: 'favSave', what: 'alert', name: 'ofrenda' })
  })

  it('encuentra el favorito por su nombre', () => {
    const favs = [{ name: 'de siempre', kind: 'background' as const, mediaId: 'a' }, { name: 'Navidad', kind: 'background' as const, mediaId: 'b' }]
    expect(findFavorite(favs, 'de siempre')?.mediaId).toBe('a')
    expect(findFavorite(favs, 'el de siempre')?.mediaId).toBe('a')
    expect(findFavorite(favs, 'navidad')?.mediaId).toBe('b')
    expect(findFavorite(favs, 'montañas')).toBeNull()
  })

  it('resumen de lo que hizo hoy', () => {
    expect(logSummary([])).toBe('Hoy todavía no he hecho nada.')
    const t = new Date(2026, 11, 24, 11, 5).getTime()
    expect(logSummary([{ at: t, heard: 'x', said: 'Proyectando Juan 3:16.' }])).toBe('Hoy he hecho una cosa: Proyectando Juan 3:16 (a las 11:05).')
    expect(logSummary([1, 2, 3, 4].map((i) => ({ at: t, heard: '', said: `Cosa ${i}.` })))).toMatch(/^Hoy he hecho 4 cosas\. Lo último: Cosa 4 .*; antes, Cosa 3 .*; y antes, Cosa 2/)
    expect(worthLogging('¿Perdone?')).toBe(false)
    expect(worthLogging('Pantalla en negro.')).toBe(true)
  })
})
