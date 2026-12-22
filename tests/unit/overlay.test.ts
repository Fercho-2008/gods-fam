import { describe, expect, it } from 'vitest'
import { DEFAULT_ALERT, DEFAULT_CLOCK, alertDurationMs, clockText, scrollPassSeconds } from '../../src/shared/overlay'
import { presentationSlides } from '../../src/shared/slides'
import { OutputStateSchema, SettingsSchema, ipcSchemas } from '../../src/shared/ipc'
import { openDatabase } from '../../src/database/index'

describe('reloj de esquina', () => {
  const at = (h: number, m: number, s = 0): Date => new Date(2026, 11, 22, h, m, s)
  it('hora actual con y sin segundos', () => {
    expect(clockText(DEFAULT_CLOCK, at(9, 5, 7))).toBe('09:05')
    expect(clockText({ ...DEFAULT_CLOCK, seconds: true }, at(9, 5, 7))).toBe('09:05:07')
  })
  it('cuenta atrás hasta una hora', () => {
    const c = { ...DEFAULT_CLOCK, kind: 'until' as const, until: '11:00' }
    expect(clockText(c, at(10, 55, 30))).toBe('04:30')
    expect(clockText(c, at(9, 30))).toBe('1:30:00')
    // pasada la hora se queda en cero (no cuenta hacia arriba ni salta a mañana)
    expect(clockText(c, at(11, 2))).toBe('00:00')
    // muy pasada (más de 12 h) es la de mañana
    expect(clockText({ ...c, until: '08:00' }, at(23, 0))).toBe('9:00:00')
  })
})

describe('alertas', () => {
  it('la duración depende de la forma, el texto y las veces', () => {
    const a = { ...DEFAULT_ALERT, text: 'Padres de Lucas, acudan a la guardería' }
    const pass = scrollPassSeconds(a)
    expect(pass).toBeGreaterThanOrEqual(6)
    expect(alertDurationMs({ ...a, repeat: 3 })).toBe(pass * 3 * 1000)
    expect(scrollPassSeconds({ ...a, text: a.text.repeat(4) })).toBeGreaterThan(pass)
    expect(alertDurationMs({ ...a, mode: 'fixed', seconds: 20 })).toBe(20_000)
  })
  it('el esquema rechaza alertas vacías o con colores inválidos', () => {
    const save = ipcSchemas['alerts:save']
    expect(save.safeParse([{ ...DEFAULT_ALERT, text: 'Hola', name: 'Hola' }]).success).toBe(true)
    expect(save.safeParse([{ ...DEFAULT_ALERT, text: '   ', name: 'x' }]).success).toBe(false)
    expect(save.safeParse([{ ...DEFAULT_ALERT, text: 'Hola', bg: 'red', name: 'x' }]).success).toBe(false)
  })
  it('la alerta y el reloj viajan a la proyección', () => {
    const r = OutputStateSchema.safeParse({
      mode: 'show', presentation: null, index: 0,
      alert: { ...DEFAULT_ALERT, text: 'Aviso', run: 'r1', startedAt: 1 },
      clock: DEFAULT_CLOCK
    })
    expect(r.success).toBe(true)
  })
  it('ajuste del reloj con valores por defecto', () => {
    expect(SettingsSchema.parse({}).clock).toEqual(DEFAULT_CLOCK)
  })
})

describe('presentaciones', () => {
  it('una diapositiva por imagen, sobre negro', () => {
    const p = presentationSlides({ id: 'abc', name: 'Anuncios', source: 'pdf', fileName: 'a.pdf', slides: 3, ratio: 1.7778, createdAt: '' })
    expect(p.key).toBe('pres:abc')
    expect(p.style).toBe('media')
    expect(p.slides.map((s) => s.pres?.n)).toEqual([1, 2, 3])
    expect(p.slides[1].label).toBe('Diapositiva 2')
    expect(OutputStateSchema.safeParse({ mode: 'show', presentation: p, index: 0 }).success).toBe(true)
  })
})

describe('base de datos v12: alertas y presentaciones', () => {
  it('guarda, edita y quita alertas y presentaciones', () => {
    const d = openDatabase(':memory:', '')
    const a = d.alerts.save({ ...DEFAULT_ALERT, text: 'Coche mal aparcado', name: 'Coche' })
    expect(d.alerts.list()).toHaveLength(1)
    expect(d.alerts.save({ ...a, mode: 'fixed', name: 'Coche 2' }, a.id).mode).toBe('fixed')
    d.alerts.remove(a.id)
    expect(d.alerts.list()).toHaveLength(0)

    const id = d.presentations.newId()
    d.presentations.add({ id, name: 'Predicación', source: 'powerpoint', fileName: 'p.pptx', slides: 12, ratio: 1.7778 })
    expect(d.presentations.list()[0]).toMatchObject({ name: 'Predicación', slides: 12, source: 'powerpoint' })
    expect(d.presentations.rename(id, 'Predicación domingo').name).toBe('Predicación domingo')
    d.presentations.remove(id)
    expect(() => d.presentations.get(id)).toThrow()
  })
})
