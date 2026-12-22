/**
 * GOD'S FAM SUNDAY en la ventana principal: estado del control remoto y puente con el servidor local.
 * La ventana principal es el único motor: envía la «foto» al servidor y ejecuta las órdenes que llegan del móvil
 * con las mismas funciones que los botones del ordenador.
 */
import { useEffect, useRef, useSyncExternalStore } from 'react'
import type { RemoteStatus } from '@shared/remote'
import { api } from '../api'
import { useApp } from './AppState'
import { projection, subscribeProjection } from './projection'
import { buildSundayState, runSundayAction } from './sunday'

let status: RemoteStatus | null = null
const subs = new Set<() => void>()
export function setRemoteStatus(s: RemoteStatus): void {
  status = s
  subs.forEach((f) => f())
}
export const useRemote = (): RemoteStatus | null => useSyncExternalStore((f) => (subs.add(f), () => void subs.delete(f)), () => status)

/** Montado una vez en la ventana principal. */
export function useRemoteBridge(): void {
  const { service, selectItem } = useApp()
  const remote = useRemote()
  const ctx = useRef({ service, selectItem })
  ctx.current = { service, selectItem }

  useEffect(() => {
    void api('remote:status').then(setRemoteStatus).catch(() => {})
    const offStatus = window.gf.on('remote:status', (s) => setRemoteStatus(s as RemoteStatus))
    const offAction = window.gf.on('remote:action', (a) => {
      try {
        runSundayAction(a, ctx.current)
      } catch (e) {
        void api('app:logError', `Remoto: ${String(e)}`).catch(() => {})
      }
    })
    return () => {
      offStatus()
      offAction()
    }
  }, [])

  // la foto se envía solo con el servidor encendido, y como mucho unas 10 veces por segundo
  const running = !!remote?.running
  const last = useRef('')
  const timer = useRef<number | null>(null)
  // OJO: no usar useProjection aquí: haría redibujar TODO el programa en cada cambio de diapositiva
  const schedule = useRef(() => {})
  schedule.current = () => {
    if (!running || timer.current) return
    timer.current = window.setTimeout(() => {
      timer.current = null
      const json = JSON.stringify(buildSundayState(ctx.current.service, projection.get()))
      if (json === last.current) return
      last.current = json
      void api('remote:state', JSON.parse(json)).catch(() => {})
    }, 100)
  }
  useEffect(() => {
    if (!running) {
      last.current = ''
      return
    }
    schedule.current()
    return subscribeProjection(() => schedule.current())
  }, [running, service])
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), [])
}
