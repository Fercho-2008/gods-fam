/**
 * Nombre automático del servicio según el día («Culto martes, 22 de diciembre de 2026»).
 * Al abrir el programa otro día, el servicio con nombre automático pasa al día de hoy:
 *  - vacío → se renombra con la fecha de hoy;
 *  - con elementos → se crea uno nuevo para hoy y el anterior queda guardado (se abre con la carpeta).
 * Un servicio al que el usuario puso nombre propio no se toca nunca.
 */
export function defaultServiceName(d = new Date()): string {
  return 'Culto ' + d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}

const AUTO = /^Culto (lunes|martes|miércoles|jueves|viernes|sábado|domingo), \d{1,2} de [a-záéíóúñ]+ de \d{4}$/i

export function isAutoServiceName(name: string): boolean {
  return AUTO.test(name.trim())
}

export type ServiceDayAction = 'keep' | 'rename' | 'new'

export function serviceDayAction(svc: { name: string; items: unknown[] }, today: string = defaultServiceName()): ServiceDayAction {
  if (!isAutoServiceName(svc.name) || svc.name.trim() === today) return 'keep'
  return svc.items.length === 0 ? 'rename' : 'new'
}
