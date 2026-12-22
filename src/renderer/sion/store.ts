/** Estado visible del asistente (esfera, icono, panel). Fuera de React para no redibujar toda la ventana. */
import { useSyncExternalStore } from 'react'

export type SionStatus = 'off' | 'idle' | 'waking' | 'listening' | 'processing' | 'executing' | 'speaking' | 'error'

export interface SionView {
  status: SionStatus
  /** Nivel del micrófono 0–1 (la esfera reacciona). */
  level: number
  /** Texto bajo la esfera: «Escuchando…», lo que responde, el error… */
  text: string
  /** Último texto oído (panel, para comprobar que entiende bien). */
  heard: string
  /** Avisos de dispositivos (no paran el programa). */
  micProblem: string
  outProblem: string
  micLabel: string
}

let view: SionView = { status: 'off', level: 0, text: '', heard: '', micProblem: '', outProblem: '', micLabel: '' }
const subs = new Set<() => void>()

export function setSion(patch: Partial<SionView>): void {
  view = { ...view, ...patch }
  subs.forEach((f) => f())
}

export const getSion = (): SionView => view

export function subscribeSion(f: () => void): () => void {
  subs.add(f)
  return () => void subs.delete(f)
}

export function useSion(): SionView {
  return useSyncExternalStore(subscribeSion, getSion)
}
