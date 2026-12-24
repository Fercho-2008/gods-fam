import { describe, expect, it } from 'vitest'
import { dueReminder, reminderText } from '../../src/shared/sion/reminders'

// 27-12-2026 es domingo
const at = (h: number, m: number): Date => new Date(2026, 11, 27, h, m, 0)

describe('SION: recordatorios amables', () => {
  const times = [{ day: 0, time: '11:00' }, { day: 3, time: '19:30' }]

  it('avisa a la hora menos la antelación, una sola vez', () => {
    const said = new Set<string>()
    expect(dueReminder(times, 30, at(10, 29), said)).toBeNull()
    const r = dueReminder(times, 30, at(10, 30), said)
    expect(r?.text).toBe('Quedan 30 minutos para el culto de las 11:00. Si quiere, diga «haz un chequeo» y lo reviso todo.')
    said.add(r!.key)
    expect(dueReminder(times, 30, at(10, 31), said)).toBeNull()
  })

  it('no avisa tarde ni otro día', () => {
    expect(dueReminder(times, 30, at(10, 40), new Set())).toBeNull()
    expect(dueReminder([{ day: 3, time: '19:30' }], 30, at(19, 0), new Set())).toBeNull()
  })

  it('una hora', () => {
    expect(reminderText(60, '09:00')).toBe('Queda una hora para el culto de las 9:00. Si quiere, diga «haz un chequeo» y lo reviso todo.')
  })
})
