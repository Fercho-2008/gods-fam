import { describe, it, expect } from 'vitest'
import { atClock, atDelay, clockOf, due, leftText, restore, type KairosPlan } from '@shared/kairos'

const at = (h: number, m: number, s = 0): number => new Date(2026, 11, 27, h, m, s).getTime()
const plan = (id: string, t: number): KairosPlan => ({ id, at: t, title: id, what: { type: 'timer', id: 't' } })

describe('Kairós', () => {
  it('a las HH:MM: hoy si no ha pasado, mañana si ya pasó', () => {
    expect(atClock('11:00', at(10, 30))).toBe(at(11, 0))
    expect(atClock('9:05', at(10, 30))).toBe(new Date(2026, 11, 28, 9, 5).getTime())
    expect(atClock('10:30', at(10, 30))).toBe(new Date(2026, 11, 28, 10, 30).getTime()) // justo ahora = mañana
    expect(atClock('25:00', at(10, 0))).toBeNull()
    expect(atClock('', at(10, 0))).toBeNull()
  })

  it('dentro de min:seg', () => {
    expect(atDelay(5, 0, 1000)).toBe(1000 + 300000)
    expect(atDelay(0, 3, 0)).toBe(3000)
    expect(atDelay(0, 0, 0)).toBeNull()
    expect(atDelay(NaN, 10, 0)).toBe(10000)
    expect(atDelay(2000, 0, 0)).toBeNull()
  })

  it('cuánto falta, de un vistazo', () => {
    expect(leftText(45000)).toBe('45 s')
    expect(leftText(44001)).toBe('45 s')
    expect(leftText(245000)).toBe('4:05')
    expect(leftText(72 * 60000)).toBe('1 h 12 min')
    expect(leftText(-5)).toBe('0 s')
    expect(clockOf(at(9, 5))).toBe('09:05')
  })

  it('lo vencido se proyecta; lo demás sigue, en orden', () => {
    const r = due([plan('c', at(11, 0)), plan('a', at(10, 0)), plan('b', at(10, 30))], at(10, 30))
    expect(r.fire.map((p) => p.id)).toEqual(['a', 'b'])
    expect(r.rest.map((p) => p.id)).toEqual(['c'])
  })

  it('al abrir el programa, lo que se pasó de hora no se proyecta', () => {
    const now = at(12, 0)
    const ok = plan('futuro', at(13, 0))
    expect(restore([plan('pasado', at(11, 0)), ok, { id: 'roto' }, null], now)).toEqual([ok])
    expect(restore('basura', now)).toEqual([])
  })
})
