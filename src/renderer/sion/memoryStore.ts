/** Memoria duradera de SION en la ventana: copia de lo guardado en el proceso principal, para la ficha del cerebro y el panel. */
import { api } from '../api'

export interface MemItem {
  id: string
  text: string
  at: string
}

let items: MemItem[] = []
const subs = new Set<() => void>()

export function getMemory(): MemItem[] {
  return items
}

export function subscribeMemory(fn: () => void): () => void {
  subs.add(fn)
  return () => {
    subs.delete(fn)
  }
}

function set(next: MemItem[]): void {
  if (next.map((x) => x.id).join() === items.map((x) => x.id).join()) return
  items = next
  for (const fn of subs) fn()
}

export async function refreshMemory(): Promise<void> {
  try {
    set(await api('sion:memList'))
  } catch {
    /* sin memoria: sigue igual */
  }
}

export async function forgetMemory(id: string): Promise<void> {
  set(await api('sion:memRemove', id))
}
