import { lazy, Suspense, useEffect, type ComponentType } from 'react'
import logo from './assets/logo-256.png'
import { initProjection, projection } from './state/projection'
import { restoreBackgrounds } from './state/media'
import { Toasts } from './components/Toasts'
import { useCommands } from './layout/commands'
import { StatusBar } from './layout/StatusBar'
import { TitleBar } from './layout/TitleBar'
import { Toolbar } from './layout/Toolbar'
import { Workspace } from './layout/Workspace'
import { useShortcuts } from './hooks/useShortcuts'
import { SideAlerts } from './components/SideAlerts'
import { SongsAssistant } from './modules/services/SongsAssistant'
import { FirstRunTour } from './modules/tour/FirstRunTour'
import { initMonitor, runCheck } from './state/check'
import { initObs } from './state/obs'
import { AppProvider, useApp } from './state/AppState'
import { useServicePreview } from './state/useServicePreview'
import { useRemoteBridge } from './state/remote'
import { useKairosRunner } from './state/kairos'
import { useUpdateBridge } from './state/update'
import { UpdateNotice } from './components/UpdateNotice'
import { TextSlideDialog } from './modules/templates/TextSlideDialog'
import { SionHost } from './sion/SionUi'

/**
 * Las ventanas que se abren de vez en cuando se cargan la primera vez que se abren (no al arrancar):
 * el programa arranca antes y ocupa menos memoria.
 */
const later = <K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) => lazy(() => load().then((m) => ({ default: m[name] })))
const SettingsDialog = later(() => import('./modules/settings/SettingsDialog'), 'SettingsDialog')
const AboutDialog = later(() => import('./modules/help/HelpDialogs'), 'AboutDialog')
const ShortcutsDialog = later(() => import('./modules/help/HelpDialogs'), 'ShortcutsDialog')
const ServicesDialog = later(() => import('./modules/services/ServicesDialog'), 'ServicesDialog')
const CheckDialog = later(() => import('./modules/check/CheckDialog'), 'CheckDialog')
const SundayDialog = later(() => import('./modules/settings/RemoteSettings'), 'SundayDialog')
const ExternalDialog = later(() => import('./modules/external/ExternalDialog'), 'ExternalDialog')
const TemplatesDialog = later(() => import('./modules/templates/TemplatesDialog'), 'TemplatesDialog')
const TrashDialog = later(() => import('./modules/services/TrashDialog'), 'TrashDialog')
const UniversalSearch = later(() => import('./modules/search/UniversalSearch'), 'UniversalSearch')
const SionDialog = later(() => import('./sion/SionUi'), 'SionDialog')

function Shell(): JSX.Element {
  const { ready, dialog } = useApp()
  const cmd = useCommands()
  const keys = useApp().settings?.ui.keys ?? 'all'
  useShortcuts(keys, {
    'Ctrl+N': cmd.newService,
    'Ctrl+O': cmd.openServices,
    F2: cmd.renameService,
    'Ctrl+Shift+N': cmd.newSong,
    'Ctrl+F': cmd.focusSearch,
    'Ctrl+D': cmd.duplicateItem,
    Delete: cmd.removeItem,
    'Ctrl+Space': cmd.searchAll,
    'Ctrl+Z': cmd.undo,
    'Ctrl+Y': cmd.redo,
    'Ctrl+Shift+Z': cmd.redo,
    'Ctrl+Shift+B': cmd.backupNow,
    'Ctrl+,': () => cmd.settings('general'),
    F11: cmd.toggleFullscreen,
    F1: cmd.shortcuts,
    'Ctrl+R': cmd.reload,
    'Ctrl+Shift+I': cmd.devTools,
    // Directo
    ArrowRight: projection.next,
    ArrowDown: projection.next,
    Space: projection.next,
    PageDown: projection.next,
    ArrowLeft: projection.prev,
    ArrowUp: projection.prev,
    PageUp: projection.prev,
    Enter: () => projection.goLive(),
    B: () => projection.toggleMode('black'),
    W: () => projection.toggleMode('white'),
    L: () => projection.toggleMode('logo'),
    C: () => projection.toggleMode('clear'),
    F5: cmd.toggleOutput,
    F9: cmd.panic,
    'Shift+F9': cmd.emergencyMessage,
    'Ctrl+K': cmd.check
  })
  useEffect(() => initProjection(), [])
  useServicePreview()
  useRemoteBridge()
  useKairosRunner()
  useUpdateBridge()
  useEffect(() => initMonitor(), [])
  const toast = useApp().notify
  useEffect(() => initObs((t) => toast(t, 'error')), [toast])
  // Al arrancar se recuperan los fondos guardados y la duración del fundido.
  const settings = useApp().settings
  useEffect(() => {
    if (!ready) return
    projection.setTransition(settings?.projection.transitionMs ?? 500)
    void restoreBackgrounds(settings).catch(() => {})
    // comprobación breve al abrir (opcional): no bloquea nada y solo avisa al lado si hay algo
    if (settings?.check.onStartup) setTimeout(() => void runCheck(true).catch(() => {}), 4000)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready])
  // GOD'S FAM MOTION: lo global de Configuración llega a la proyección (nunca cambia lo guardado en las canciones)
  const mo = settings?.motion
  useEffect(() => {
    if (mo) projection.setMotion({ on: mo.enabled, loop: mo.continuous, max: mo.maxMs })
  }, [mo?.enabled, mo?.continuous, mo?.maxMs])

  if (!ready)
    return (
      <div className="splash">
        <img src={logo} alt="" />
        <h1>GOD'S FAM</h1>
        <p>One family. One purpose. One worship.</p>
      </div>
    )

  return (
    <div className="app">
      <TitleBar cmd={cmd} />
      <Toolbar cmd={cmd} />
      <Workspace />
      <StatusBar />
      <Suspense fallback={null}>
      {dialog === 'settings' && <SettingsDialog />}
      {dialog === 'about' && <AboutDialog />}
      {dialog === 'shortcuts' && <ShortcutsDialog />}
      {dialog === 'services' && <ServicesDialog />}
      {dialog === 'check' && <CheckDialog />}
      {dialog === 'sunday' && <SundayDialog />}
      {dialog === 'external' && <ExternalDialog />}
      {dialog === 'templates' && <TemplatesDialog />}
      {dialog === 'trash' && <TrashDialog />}
      {dialog === 'search' && <UniversalSearch />}
      {dialog === 'sion' && <SionDialog />}
      </Suspense>
      <SionHost />
      <TextSlideDialog />
      <SideAlerts />
      <SongsAssistant />
      <FirstRunTour />
      <UpdateNotice />
      <Toasts />
    </div>
  )
}

export function App(): JSX.Element {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  )
}
