import { useMemo } from 'react'
import { defaultServiceNameClient } from '../utils/format'
import { api } from '../api'
import { useApp } from '../state/AppState'
import { emit } from '../utils/events'
import { projection } from '../state/projection'
import { LAYOUT_KEYS } from './Workspace'

export type SettingsTab = 'general' | 'songs' | 'displays' | 'backups' | 'check' | 'sunday' | 'update'

export interface Commands {
  newService(): void
  openServices(): void
  duplicateService(): void
  renameService(): void
  backupNow(): void
  openDataFolder(): void
  quit(): void
  newSong(): void
  focusSearch(): void
  duplicateItem(): void
  removeItem(): void
  toggleFullscreen(): void
  resetLayout(): void
  reload(): void
  devTools(): void
  checkDb(): void
  settings(tab: SettingsTab): void
  shortcuts(): void
  about(): void
  check(): void
  toggleOutput(): void
}

export let settingsTabRequest: SettingsTab = 'general'
/** Para abrir Ajustes en una pestaña desde fuera de los comandos (aviso de actualización, barra de estado). */
export function requestSettingsTab(tab: SettingsTab): void {
  settingsTabRequest = tab
}

/** Todas las acciones de la aplicación en un solo sitio: las usan menús, barra de herramientas y atajos. */
export function useCommands(): Commands {
  const app = useApp()
  const { run, setService, service, selectedItemId, selectItem, setDialog, refreshDb, notify } = app
  return useMemo<Commands>(
    () => ({
      newService: () =>
        void run(async () => {
          const s = await api('services:create', defaultServiceNameClient())
          setService(s)
          selectItem(null)
        }, 'Nuevo servicio creado'),
      openServices: () => setDialog('services'),
      duplicateService: () =>
        service &&
        void run(async () => {
          setService(await api('services:duplicate', service.id))
        }, 'Servicio duplicado'),
      renameService: () => emit('rename-service'),
      backupNow: () =>
        void run(async () => {
          const b = await api('backup:now')
          return b
        }).then((b) => b && notify(`Copia creada: ${b.file}`)),
      openDataFolder: () => void run(() => api('app:openDataFolder')),
      quit: () => void api('app:quit'),
      newSong: () => {
        app.setLibraryTab('songs')
        emit('new-song')
      },
      focusSearch: () => emit('focus-search'),
      duplicateItem: () =>
        selectedItemId && void run(async () => setService(await api('services:duplicateItem', selectedItemId))),
      removeItem: () =>
        selectedItemId &&
        void run(async () => {
          setService(await api('services:removeItem', selectedItemId))
          selectItem(null)
        }),
      toggleFullscreen: () => void run(() => api('app:toggleFullscreen')),
      resetLayout: () => {
        LAYOUT_KEYS.forEach((k) => localStorage.removeItem(k))
        void api('app:reload')
      },
      reload: () => void api('app:reload'),
      devTools: () => void api('app:toggleDevTools'),
      checkDb: () =>
        void run(async () => {
          await refreshDb()
          const s = await api('db:status')
          notify(
            s.integrity === 'ok' ? `Base de datos correcta (esquema v${s.schemaVersion})` : `Problemas: ${s.integrityDetail}`,
            s.integrity === 'ok' ? 'ok' : 'error'
          )
        }),
      settings: (tab) => {
        settingsTabRequest = tab
        setDialog('settings')
      },
      shortcuts: () => setDialog('shortcuts'),
      about: () => setDialog('about'),
      check: () => setDialog('check'),
      toggleOutput: () =>
        void run(async () => {
          const s = await projection.toggleOutput()
          notify(s.open ? `Proyectando en ${s.displayLabel}${s.windowed ? '. Solo hay una pantalla: pulsa Esc para volver al programa' : ''}` : 'Proyección apagada', 'info')
        })
    }),
    [app, run, setService, service, selectedItemId, selectItem, setDialog, refreshDb, notify]
  )
}
