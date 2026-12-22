import { describe, expect, it } from 'vitest'
import { openDatabase } from '../../src/database'
import { DEFAULT_TIMER, formatDuration, timerValue, untilTarget } from '../../src/shared/timer'

const T0 = new Date(2026, 11, 23, 10, 0, 0).getTime()
const cd = { ...DEFAULT_TIMER, kind: 'countdown' as const, seconds: 300 }

describe('temporizadores', () => {
  it('formato con y sin horas', () => {
    expect(formatDuration(59)).toBe('0:59')
    expect(formatDuration(300)).toBe('5:00')
    expect(formatDuration(3723)).toBe('1:02:03')
  })
  it('cuenta atrás: quieta, en marcha, últimos segundos y final', () => {
    expect(timerValue(cd, null, T0).digits).toBe('5:00')
    const run = { startedAt: T0, pausedAt: null }
    expect(timerValue(cd, run, T0 + 1500).digits).toBe('4:59')
    expect(timerValue(cd, run, T0 + 291_000).final).toBe(true)
    expect(timerValue({ ...cd, end: 'text', endText: '¡Bienvenidos!' }, run, T0 + 301_000).endText).toBe('¡Bienvenidos!')
    expect(timerValue({ ...cd, end: 'zero' }, run, T0 + 400_000).digits).toBe('0:00')
    const neg = timerValue({ ...cd, end: 'negative' }, run, T0 + 312_000)
    expect(neg.digits).toBe('-0:12')
    expect(neg.over).toBe(true)
  })
  it('la pausa congela el tiempo', () => {
    const run = { startedAt: T0, pausedAt: T0 + 10_000 }
    expect(timerValue(cd, run, T0 + 60_000).digits).toBe('4:50')
    // +1 minuto en directo: el inicio se adelanta y queda más tiempo que la duración
    expect(timerValue(cd, { startedAt: T0 + 60_000, pausedAt: null }, T0).digits).toBe('6:00')
  })
  it('hasta una hora, cronómetro y reloj', () => {
    expect(untilTarget('10:30', T0) - T0).toBe(30 * 60_000)
    const until = { ...DEFAULT_TIMER, kind: 'until' as const, until: '10:30' }
    expect(timerValue(until, { startedAt: T0, pausedAt: null }, T0 + 60_000).digits).toBe('29:00')
    expect(timerValue({ ...DEFAULT_TIMER, kind: 'countup' }, { startedAt: T0, pausedAt: null }, T0 + 75_000).digits).toBe('1:15')
    expect(timerValue({ ...DEFAULT_TIMER, kind: 'clock', showSeconds: false }, null, T0).digits).toBe('10:00')
  })
  it('se guardan, se completan con los valores por defecto y se quitan', () => {
    const d = openDatabase(':memory:', '')
    const t = d.timers.save({ ...DEFAULT_TIMER, name: 'Antes del culto', style: 'flip' })
    expect(d.timers.get(t.id).style).toBe('flip')
    // ajustes antiguos sin campos nuevos: se completan
    d.db.run('UPDATE timers SET config = ? WHERE id = ?', ['{"kind":"countup"}', t.id])
    expect(d.timers.get(t.id)).toMatchObject({ kind: 'countup', style: DEFAULT_TIMER.style, font: 'Tahoma' })
    d.timers.remove(t.id)
    expect(d.timers.list()).toEqual([])
  })
})
