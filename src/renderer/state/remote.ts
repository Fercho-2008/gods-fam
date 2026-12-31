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
import { getSion, subscribeSion } from '../sion/store'
import { sion } from '../sion/controller'
import { ASSISTANTS, type AssistantId } from '@shared/sion/assistants'
import type { SundayState } from '@shared/sunday'

/** Asistente para el móvil: nombre, color y lo que dice (sin el nivel del micrófono, que cambia sin parar). */
function assistantForSunday(id: AssistantId | undefined): SundayState['assistant'] {
  const v = getSion()
  if (v.status === 'off' || !id) return null
  const a = ASSISTANTS[id]
  return { name: a.name, color: `rgb(${a.colors[0].join(',')})`, status: v.status, text: v.text }
}

let status: RemoteStatus | null = null
const subs = new Set<() => void>()
export function setRemoteStatus(s: RemoteStatus): void {
  status = s
  subs.forEach((f) => f())
}
export const useRemote = (): RemoteStatus | null => useSyncExternalStore((f) => (subs.add(f), () => void subs.delete(f)), () => status)

/** Montado una vez en la ventana principal. */
export function useRemoteBridge(): void {
  const { service, selectItem, settings } = useApp()
  const remote = useRemote()
  const assistant = settings?.sion.enabled ? settings.sion.assistant : undefined
  const ctx = useRef({ service, selectItem, assistant })
  ctx.current = { service, selectItem, assistant }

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
    // orden escrita de GOD'S FAM SION (app aparte, en este ordenador): la hace el motor del asistente y se contesta
    const offAsk = window.gf.on('remote:ask', (m) => {
      const { id, text } = (m ?? {}) as { id?: string; text?: string }
      if (typeof id !== 'string' || typeof text !== 'string') return
      void sion
        .runRemoteText(text)
        .catch((e) => {
          void api('app:logError', `Remoto: ${String(e)}`).catch(() => {})
          return 'No se pudo completar la orden.'
        })
        .then((say) => api('remote:askReply', id, say.slice(0, 2000)))
        .catch(() => {})
    })
    return () => {
      offStatus()
      offAction()
      offAsk()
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
      const json = JSON.stringify({ ...buildSundayState(ctx.current.service, projection.get()), assistant: assistantForSunday(ctx.current.assistant) })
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
    const offP = subscribeProjection(() => schedule.current())
    const offS = subscribeSion(() => schedule.current())
    return () => {
      offP()
      offS()
    }
  }, [running, service, assistant])
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), [])
}
