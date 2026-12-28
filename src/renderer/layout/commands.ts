import { useMemo } from 'react'
import { defaultServiceNameClient } from '../utils/format'
import { api } from '../api'
import { useApp } from '../state/AppState'
import { emit } from '../utils/events'
import { projection } from '../state/projection'
import { LAYOUT_KEYS } from './Workspace'
import { takeRedo, takeUndo } from '../state/undo'
import { lookOf } from '@shared/slides'

export type SettingsTab = 'general' | 'songs' | 'bible' | 'displays' | 'backups' | 'check' | 'sunday' | 'obs' | 'update'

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
  undo(): void
  redo(): void
  trash(): void
  exportService(): void
  panic(): void
  searchAll(): void
  emergencyMessage(): void
  restartOutput(): void
  importService(): void
  importSongs(): void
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
      undo: () => {
        const s = service && takeUndo(service)
        if (!service || !s) return notify('No hay nada que deshacer en el servicio', 'info')
        void run(async () => setService(await api('services:setItems', service.id, s), true), 'Deshecho')
      },
      redo: () => {
        const s = service && takeRedo(service)
        if (!service || !s) return notify('No hay nada que rehacer', 'info')
        void run(async () => setService(await api('services:setItems', service.id, s), true), 'Rehecho')
      },
      trash: () => setDialog('trash'),
      searchAll: () => setDialog('search'),
      panic: () => {
        projection.panic()
        notify('EMERGENCIA: pantalla en negro. Pulsa Negro (B) para volver a mostrar lo de antes.', 'info')
      },
      emergencyMessage: () => {
        const p = app.settings?.projection
        projection.emergencyMessage(app.settings?.emergency.text ?? 'Volvemos en un momento', p ? lookOf(p) : undefined, p?.songFont)
        notify('Mensaje de emergencia en pantalla', 'info')
      },
      restartOutput: () =>
        void run(async () => {
          await api('output:restart')
        }, 'Proyección reiniciada'),
      exportService: () =>
        service &&
        void run(async () => {
          const f = await api('services:export', service.id)
          if (f) notify(`Servicio exportado: ${f}`)
        }),
      importService: () =>
        void run(async () => {
          const r = await api('services:import')
          if (!r) return
          setService(r.service)
          selectItem(null)
          app.bumpSongs()
          notify(`Servicio importado: ${r.service.name}`)
          if (r.warnings.length) alert(`Servicio importado con avisos:\n\n• ${r.warnings.join('\n• ')}`)
        }),
      importSongs: () =>
        void run(async () => {
          const r = await api('songs:importText')
          if (!r) return
          app.bumpSongs()
          app.setLibraryTab('songs')
          notify(r.added === 1 ? '1 canción importada' : `${r.added} canciones importadas`)
          if (r.skipped.length) alert(`No se han podido importar:\n\n• ${r.skipped.join('\n• ')}`)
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
