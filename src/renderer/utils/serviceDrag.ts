/**
 * Arrastrar elementos de cualquier biblioteca (canciones, Biblia, INSIGHT, medios, fuentes, temporizadores) al panel Servicio.
 * El elemento viaja como JSON con un tipo propio; el panel Servicio lo valida y lo inserta donde se suelta.
 */
import type { DragEvent } from 'react'
import type { ServiceItemInput } from '@shared/types'

export const SERVICE_DRAG_MIME = 'application/x-godsfam-service-item'

/** Lo que se está arrastrando ahora (dragover no deja leer los datos, solo los tipos). */
let current: ServiceItemInput | null = null
export const draggingServiceItem = (): ServiceItemInput | null => current

export function isServiceDrag(e: DragEvent): boolean {
  return e.dataTransfer.types.includes(SERVICE_DRAG_MIME)
}

export function readServiceDrag(e: DragEvent): ServiceItemInput | null {
  try {
    const raw = e.dataTransfer.getData(SERVICE_DRAG_MIME)
    return raw ? (JSON.parse(raw) as ServiceItemInput) : current
  } catch {
    return current
  }
}

/** Propiedades para que un elemento de biblioteca se pueda arrastrar al servicio. `get` se llama al empezar a arrastrar. */
export function serviceDrag(get: () => ServiceItemInput | null | Promise<ServiceItemInput | null>): {
  draggable: true
  onDragStart(e: DragEvent): void
  onDragEnd(): void
} {
  return {
    draggable: true,
    onDragStart(e) {
      const v = get()
      if (v instanceof Promise) {
        // (no se usa con promesas: los datos deben estar listos al empezar)
        e.preventDefault()
        return
      }
      if (!v) {
        e.preventDefault()
        return
      }
      current = v
      e.dataTransfer.setData(SERVICE_DRAG_MIME, JSON.stringify(v))
      e.dataTransfer.setData('text/plain', v.title)
      e.dataTransfer.effectAllowed = 'copy'
    },
    onDragEnd() {
      current = null
    }
  }
}
