import { join } from 'node:path'
import { app, BrowserWindow, dialog, Menu, screen } from 'electron'
import { openDatabase, type Database } from '@database/index'
import { createBackup } from '@database/backup'
import { setupPaths } from './paths'
import { Logger } from './logger'
import { applySecurity } from './security'
import { watchDisplays } from './displays'
import { createControlWindow } from './windows/controlWindow'
import { createSplashWindow, splashShown } from './windows/splashWindow'
import { OutputManager } from './windows/outputWindow'
import { registerIpc } from './ipc/register'
import { installBibles } from './bibles'
import { handleMediaProtocol, registerMediaScheme } from './mediaProtocol'
import { APP_VERSION } from './version'
import { Monitor } from './monitor'
import { RemoteControl } from './remote/control'

// Sin tráfico de red en segundo plano de Chromium (actualizaciones de componentes, diccionarios…).
app.commandLine.appendSwitch('disable-background-networking')
app.commandLine.appendSwitch('disable-component-update')
registerMediaScheme()

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  const paths = setupPaths()
  const log = new Logger(paths.logs)
  let control: BrowserWindow | null = null
  let data: Database | null = null

  log.info(`Inicio GOD'S FAM ${APP_VERSION} (Electron ${process.versions.electron}, ${process.platform}-${process.arch})`)

  process.on('uncaughtException', (e) => log.error('Excepción no capturada', e))
  process.on('unhandledRejection', (e) => log.error('Promesa rechazada sin capturar', e))

  app.on('second-instance', () => {
    if (!control) return
    if (control.isMinimized()) control.restore()
    control.focus()
  })

  app.on('render-process-gone', (_e, wc, details) => {
    log.error(`Proceso de ventana terminado (${details.reason}, código ${details.exitCode})`)
    if (control && wc === control.webContents && details.reason !== 'clean-exit') {
      // Recuperación: recargar la interfaz en lugar de dejar la ventana en blanco.
      setTimeout(() => control?.webContents.reload(), 500)
    }
  })
  app.on('child-process-gone', (_e, d) => log.warn(`Proceso auxiliar terminado: ${d.type} (${d.reason})`))

  app.whenReady().then(async () => {
    Menu.setApplicationMenu(null)
    applySecurity(log)
    handleMediaProtocol(() => data, log)
    const icon = app.isPackaged ? join(process.resourcesPath, 'resources', 'icon.png') : join(__dirname, '../../resources/icon.png')
    // pantalla de inicio (las pruebas automáticas la desactivan con GF_NO_SPLASH)
    let splash: BrowserWindow | null = null
    try {
      if (!process.env.GF_NO_SPLASH) splash = createSplashWindow(icon)
    } catch (e) {
      log.warn(`Sin pantalla de inicio: ${e instanceof Error ? e.message : e}`)
    }
    // primero se ve la pantalla de inicio; luego se carga el programa mientras sigue a la vista
    const since = splash ? await splashShown(splash) : Date.now()

    try {
      data = openDatabase(paths.db, paths.backups, log.info)
    } catch (e) {
      splash?.destroy()
      log.error('No se pudo abrir la base de datos', e)
      dialog.showErrorBox(
        "GOD'S FAM — Error en la base de datos",
        `No se pudo abrir la base de datos:\n${e instanceof Error ? e.message : e}\n\nCarpeta de datos: ${paths.root}\nLas copias de seguridad están en la carpeta "backups".`
      )
      app.exit(1)
      return
    }

    if (!data.integrity.ok) {
      dialog.showMessageBoxSync({
        type: 'warning',
        title: "GOD'S FAM",
        message: 'La comprobación de integridad de la base de datos encontró problemas.',
        detail: `${data.integrity.detail}\n\nPuedes seguir trabajando, pero conviene restaurar una copia de la carpeta "backups".`
      })
    }

    const settings = data.settings.get()
    if (settings.backups.onStartup) {
      try {
        const b = createBackup(data.db, paths.backups, 'inicio', settings.backups.keep)
        log.info(`Copia de inicio: ${b.file}`)
      } catch (e) {
        log.error('No se pudo crear la copia de inicio', e)
      }
    }

    const output = new OutputManager({
      iconPath: icon,
      log,
      chosenDisplayId: () => data!.settings.get().outputs.projectionDisplayId,
      controlDisplayId: () => (control ? screen.getDisplayMatching(control.getBounds()).id : null),
      onStatus: (s) => control?.webContents.send('output:status', s)
    })

    const monitor = new Monitor({
      log,
      thresholds: () => {
        const c = data!.settings.get().check
        return { ...c, enabled: c.monitor }
      },
      onUpdate: (s) => control?.webContents.send('monitor:update', s)
    })

    const remote = new RemoteControl({
      data,
      log,
      rendererDir: join(__dirname, '../renderer'),
      onAction: (a) => {
        if (!control || control.isDestroyed()) return false
        control.webContents.send('remote:action', a)
        return true
      },
      onStatus: (s) => control?.webContents.send('remote:status', s)
    })

    registerIpc({
      data,
      paths,
      log,
      output,
      monitor,
      remote,
      isTrustedSender: (e) => {
        const url = e.senderFrame?.url ?? ''
        return url.startsWith('file:') || (!!process.env.ELECTRON_RENDERER_URL && url.startsWith(process.env.ELECTRON_RENDERER_URL))
      }
    })

    installBibles(data, paths.bibles, log)
    control = createControlWindow(icon, splash ? { win: splash, since } : undefined)
    // Proyectar al abrir el programa (ajuste «Proyectar al abrir», activado por defecto; solo con segunda pantalla).
    control.webContents.once('did-finish-load', () => {
      if (data!.settings.get().outputs.openOnStartup) output.openIfSecondScreen()
    })
    // la vigilancia empieza cuando el programa ya está abierto (no retrasa el arranque)
    control.webContents.once('did-finish-load', () => setTimeout(() => monitor.start(), 8000))
    control.webContents.once('did-finish-load', () => void remote.init())
    control.on('closed', () => {
      monitor.stop()
      void remote.stop()
      control = null
      output.close()
    })

    watchDisplays((list) => {
      log.info(`Pantallas: ${list.map((d) => `${d.label} ${d.bounds.width}x${d.bounds.height}`).join(', ')}`)
      control?.webContents.send('displays:changed', list)
      output.displaysChanged()
    })
  })

  app.on('window-all-closed', () => app.quit())

  app.on('will-quit', () => {
    try {
      data?.db.exec('PRAGMA wal_checkpoint(TRUNCATE)')
      data?.db.close()
      log.info('Cierre ordenado')
    } catch (e) {
      log.error('Error al cerrar la base de datos', e)
    }
  })
}
