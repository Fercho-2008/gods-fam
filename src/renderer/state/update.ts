/** GOD'S FAM UPDATE en la interfaz: estado que envía el proceso principal. */
import { useEffect, useSyncExternalStore } from 'react'
import type { UpdateStatus } from '@shared/update'
import { api } from '../api'

let status: UpdateStatus | null = null
const subs = new Set<() => void>()
function set(s: UpdateStatus): void {
  status = s
  subs.forEach((f) => f())
}
export const setUpdateStatus = set
export const useUpdate = (): UpdateStatus | null => useSyncExternalStore((f) => (subs.add(f), () => void subs.delete(f)), () => status)

/** Montado una vez en la ventana principal. */
export function useUpdateBridge(): void {
  useEffect(() => {
    void api('update:status').then(set).catch(() => {})
    return window.gf.on('update:status', (s) => set(s as UpdateStatus))
  }, [])
}

export const sizeMB = (b: number): string => `${(b / 1_048_576).toFixed(b < 10_485_760 ? 1 : 0)} MB`
export const fecha = (iso: string): string => {
  const d = new Date(iso)
  return isNaN(+d) ? iso : d.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })
}
