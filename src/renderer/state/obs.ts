/**
 * OBS en la ventana principal: estado de la conexión (lo manda el proceso principal) y avisos («la emisión se ha
 * cortado»…). Los avisos salen siempre como aviso en pantalla; SION además los dice en voz alta si está encendido.
 */
import { useSyncExternalStore } from 'react'
import { OBS_OFF, type ObsAlert, type ObsStatus } from '@shared/obs'
import { api } from '../api'

let status: ObsStatus = OBS_OFF
const subs = new Set<() => void>()
const alertSubs = new Set<(a: ObsAlert) => void>()

function setStatus(s: ObsStatus): void {
  status = s
  subs.forEach((f) => f())
}

export const getObs = (): ObsStatus => status
export const useObs = (): ObsStatus => useSyncExternalStore((f) => (subs.add(f), () => void subs.delete(f)), () => status)

/** Para SION: avisos de OBS. */
export function onObsAlert(f: (a: ObsAlert) => void): () => void {
  alertSubs.add(f)
  return () => void alertSubs.delete(f)
}

/** Montado una vez en la ventana principal. ``toast`` = aviso en pantalla. */
export function initObs(toast: (text: string) => void): () => void {
  void api('obs:status').then(setStatus).catch(() => {})
  const offStatus = window.gf.on('obs:status', (s) => setStatus(s as ObsStatus))
  const offAlert = window.gf.on('obs:alert', (raw) => {
    const a = raw as ObsAlert
    toast(a.text)
    alertSubs.forEach((f) => f(a))
  })
  return () => {
    offStatus()
    offAlert()
  }
}