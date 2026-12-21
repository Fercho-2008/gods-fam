import { describe, expect, it } from 'vitest'
import { defaultServiceName, isAutoServiceName, serviceDayAction } from '../../src/shared/serviceDay'

describe('nombre del servicio según el día', () => {
  const lunes = defaultServiceName(new Date(2026, 11, 21))
  const martes = defaultServiceName(new Date(2026, 11, 22))
  it('reconoce los nombres automáticos', () => {
    expect(lunes).toBe('Culto lunes, 21 de diciembre de 2026')
    expect(isAutoServiceName(lunes)).toBe(true)
    expect(isAutoServiceName(defaultServiceName(new Date(2026, 11, 23)))).toBe(true) // miércoles, con tilde
    expect(isAutoServiceName(defaultServiceName(new Date(2026, 11, 26)))).toBe(true) // sábado
    expect(isAutoServiceName('Culto de jóvenes')).toBe(false)
  })
  it('hoy no cambia nada; otro día vacío se renombra; con elementos se crea uno nuevo', () => {
    expect(serviceDayAction({ name: martes, items: [] }, martes)).toBe('keep')
    expect(serviceDayAction({ name: lunes, items: [] }, martes)).toBe('rename')
    expect(serviceDayAction({ name: lunes, items: [1] }, martes)).toBe('new')
  })
  it('un nombre puesto por el usuario no se toca', () => {
    expect(serviceDayAction({ name: 'Boda de Ana', items: [] }, martes)).toBe('keep')
  })
})
