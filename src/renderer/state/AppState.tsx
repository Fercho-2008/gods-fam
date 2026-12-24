import { defaultServiceName, serviceDayAction } from '@shared/serviceDay'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { AppInfo, DbStatus, DisplayInfo, ServiceWithItems, Settings } from '@shared/types'
import { api, errMsg } from '../api'
import { recordService } from './undo'

export type ToastKind = 'ok' | 'error' | 'info'
export interface Toast { id: number; kind: ToastKind; text: string }
export type DialogName = 'settings' | 'about' | 'shortcuts' | 'services' | 'check' | 'sunday' | 'templates' | 'trash' | 'search' | 'sion' | null

interface AppState {
  ready: boolean
  info: AppInfo | null
  db: DbStatus | null
  settings: Settings | null
  displays: DisplayInfo[]
  service: ServiceWithItems | null
  selectedItemId: string | null
  dialog: DialogName
  toasts: Toast[]
  libraryTab: string
  songsRevision: number
  setLibraryTab(t: string): void
  setDialog(d: DialogName): void
  selectItem(id: string | null): void
  notify(text: string, kind?: ToastKind): void
  run<T>(fn: () => Promise<T>, ok?: string): Promise<T | undefined>
  setService(s: ServiceWithItems, replaying?: boolean): void
  updateSettings(patch: Record<string, unknown>): Promise<void>
  refreshDb(): Promise<void>
  bumpSongs(): void
}

const Ctx = createContext<AppState | null>(null)

export function useApp(): AppState {
  const c = useContext(Ctx)
  if (!c) throw new Error('useApp fuera de AppProvider')
  return c
}

let toastSeq = 0

export function AppProvider({ children }: { children: ReactNode }): JSX.Element {
  const [ready, setReady] = useState(false)
  const [info, setInfo] = useState<AppInfo | null>(null)
  const [db, setDb] = useState<DbStatus | null>(null)
  const [settings, setSettings] = useState<Settings | null>(null)
  // diseño del programa: una marca en <html>; los estilos de cada diseño están en styles/looks.css
  const look = settings?.ui.look ?? 'clasico'
  useEffect(() => {
    document.documentElement.dataset.look = look
  }, [look])
  const light = !!settings?.ui.light
  useEffect(() => {
    document.documentElement.toggleAttribute('data-light', light)
  }, [light])
  // textos de ayuda de los paneles (0.6.0): opcionales, activados por defecto
  const hints = settings?.ui.hints !== false
  useEffect(() => {
    document.documentElement.toggleAttribute('data-nohints', !hints)
  }, [hints])
  const [displays, setDisplays] = useState<DisplayInfo[]>([])
  const [service, setServiceRaw] = useState<ServiceWithItems | null>(null)
  // cada cambio del servicio queda en el historial de deshacer
  const svcRef = useRef<ServiceWithItems | null>(null)
  const setService = useCallback((s: ServiceWithItems, replaying = false) => {
    recordService(svcRef.current, s, replaying)
    svcRef.current = s
    setServiceRaw(s)
  }, [])
  const [selectedItemId, selectItem] = useState<string | null>(null)
  const [dialog, setDialog] = useState<DialogName>(null)
  const [toasts, setToasts] = useState<Toast[]>([])
  const [libraryTab, setLibraryTab] = useState('songs')
  const [songsRevision, setSongsRevision] = useState(0)

  const notify = useCallback((text: string, kind: ToastKind = 'ok') => {
    const id = ++toastSeq
    setToasts((t) => [...t.slice(-1), { id, kind, text }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'error' ? 6000 : 2500)
  }, [])

  const run = useCallback(
    async <T,>(fn: () => Promise<T>, ok?: string): Promise<T | undefined> => {
      try {
        const r = await fn()
        if (ok) notify(ok)
        return r
      } catch (e) {
        notify(errMsg(e), 'error')
        return undefined
      }
    },
    [notify]
  )

  const refreshDb = useCallback(async () => setDb(await api('db:status')), [])

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const [i, s, d, svc, st] = await Promise.all([
          api('app:info'), api('settings:get'), api('displays:list'), api('services:current'), api('db:status')
        ])
        if (!alive) return
        // el servicio con nombre automático pasa al día de hoy (el de otro día con elementos queda guardado)
        const today = defaultServiceName()
        const action = serviceDayAction(svc, today)
        let cur = svc
        if (action === 'rename') cur = await api('services:rename', svc.id, today)
        else if (action === 'new') {
          cur = await api('services:create', today)
          notify(`Nuevo servicio para hoy. «${svc.name}» sigue guardado: ábrelo con el icono de la carpeta.`, 'info')
        }
        if (!alive) return
        setInfo(i); setSettings(s); setDisplays(d); setService(cur); setDb(st)
      } catch (e) {
        notify(`No se pudo cargar: ${errMsg(e)}`, 'error')
      } finally {
        if (alive) setReady(true)
      }
    })()
    const off = window.gf.on('displays:changed', (list) => {
      setDisplays(list as DisplayInfo[])
      notify('Cambió la configuración de pantallas', 'info')
    })
    return () => {
      alive = false
      off()
    }
  }, [notify])

  const updateSettings = useCallback(
    async (patch: Record<string, unknown>) => {
      const s = await run(() => api('settings:update', patch))
      if (s) setSettings(s)
    },
    [run]
  )

  const value = useMemo<AppState>(
    () => ({
      ready, info, db, settings, displays, service, selectedItemId, dialog, toasts, libraryTab, songsRevision,
      setLibraryTab, setDialog, selectItem, notify, run, setService, updateSettings, refreshDb,
      bumpSongs: () => setSongsRevision((n) => n + 1)
    }),
    [ready, info, db, settings, displays, service, selectedItemId, dialog, toasts, libraryTab, songsRevision, notify, run, setService, updateSettings, refreshDb]
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
