import { join } from 'node:path'
import { app, BrowserWindow, dialog, Menu, screen, session } from 'electron'
import { openDatabase, type Database } from '@database/index'
import { createBackup } from '@database/backup'
import { setupPaths } from './paths'
import { Logger } from './logger'
import { applySecurity } from './security'
import { listDisplays, watchDisplays } from './displays'
import { findProjection } from '@shared/screens'
import { createControlWindow } from './windows/controlWindow'
import { createSplashWindow, splashShown } from './windows/splashWindow'
import { OutputManager } from './windows/outputWindow'
import { registerIpc } from './ipc/register'
import { SionVoice } from './sion/tts'
import { SionEngineHost } from './sion/engineHost'
import { SionBrain } from './sion/brain'
import { SionEars } from './sion/ears'
import { SionFloat } from './sion/floatHost'
import { SionNatural } from './sion/natural'
import { stripWakeLoose } from '@shared/sion/assistants'
import { EARS_TIMEOUT_MS, earsPrompt, pickHeard } from '@shared/sion/ears'
import { SionMemory } from './sion/memory'
import { installBibles } from './bibles'
import { handleMediaProtocol, registerMediaScheme } from './mediaProtocol'
import { APP_VERSION } from './version'
import { Monitor } from './monitor'
import { RemoteControl } from './remote/control'
import { ExternalProjection } from './external/server'
import { createObs } from './obs/control'
import { Updater } from './update/updater'
import { UPDATE_PUBLIC_KEYS } from './update/keys'
import { changedSince, installKind, launchInstaller, restoreDatabase } from './update/system'
import { ShopCatalog } from './shop/catalog'
import { MediaShop } from './shop/window'
import { DatabaseSync } from 'node:sqlite'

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

  let output = null as OutputManager | null
  const closeDb = (): void => {
    if (!data) return
    try {
      data.db.exec('PRAGMA wal_checkpoint(TRUNCATE)')
      data.db.close()
    } catch (e) {
      log.error('Error al cerrar la base de datos', e)
    }
    data = null
  }
  const readSchema = (): number => {
    if (data) return data.db.userVersion
    let db: DatabaseSync | null = null
    try {
      db = new DatabaseSync(paths.db, { readOnly: true })
      return Number((db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version)
    } catch {
      return 0
    } finally {
      db?.close()
    }
  }
  const feed = /^http:\/\/127\.0\.0\.1:\d+\/[a-z]+$/.test(process.env.GODSFAM_UPDATE_FEED ?? '') ? process.env.GODSFAM_UPDATE_FEED! : null
  if (feed) log.warn(`GOD'S FAM UPDATE: servidor de pruebas ${feed}`)
  // GOD'S FAM UPDATE: existe desde el principio para poder ofrecer volver atrás aunque la versión nueva no arranque
  const sionVoice = new SionVoice(log)
  // oídos mejorados (Whisper): vuelven a escuchar la orden antes de dársela al asistente; si fallan o tardan, vale lo de siempre
  const sionEars = new SionEars(join(paths.root, 'sion', 'ears'), log, (s) => control?.webContents.send('sion:ears', s))
  // pista para Whisper con los títulos de las canciones (se rehace como mucho cada minuto)
  let earsHint = { at: 0, text: '', titles: [] as string[] }
  const hintNow = (): typeof earsHint => {
    if (Date.now() - earsHint.at > 60000 && data) {
      try {
        const songs = data.songs.list({ limit: 5000 })
        earsHint = { at: Date.now(), text: earsPrompt(songs), titles: songs.map((s) => s.title) }
      } catch {
        /* sin base de datos: sin pista */
      }
    }
    return earsHint
  }
  const sionEngine = new SionEngineHost(log, (e) => {
    const ev = e as { type?: string; text?: string; audio?: Uint8Array }
    if (ev.type === 'wake' || ev.type === 'listening') sionEars.warm()
    if (ev.type !== 'command') return void control?.webContents.send('sion:event', e)
    const { audio, ...rest } = ev
    if (!audio || !sionEars.isEnabled) return void control?.webContents.send('sion:event', rest)
    const hint = hintNow()
    void sionEars.transcribe(audio, EARS_TIMEOUT_MS, hint.text).then((heard) => {
      const w = heard ? stripWakeLoose(heard.text) : ''
      const use = w && pickHeard(w, rest.text ?? '', hint.titles, heard?.conf) === 'whisper' ? w : ''
      if (w) log.info(`SION oídos: «${w}» · de siempre: «${rest.text}» → se usa ${use ? 'Whisper' : 'el de siempre'}`)
      control?.webContents.send('sion:event', use ? { ...rest, text: use } : rest)
    })
  })
  // voces naturales (Piper 1.5, programa aparte): se descargan una vez; si faltan, habla la voz de Windows
  const vozScript = app.isPackaged ? join(process.resourcesPath, 'resources', 'sion', 'voz.py') : join(__dirname, '../../resources/sion/voz.py')
  const sionNatural = new SionNatural(join(paths.root, 'sion', 'voces'), vozScript, log, (s) => control?.webContents.send('sion:natural', s))
  // esfera flotante encima de otros programas (solo con el asistente activo y GOD'S FAM detrás)
  const sionFloat = new SionFloat(log, () => control)
  // cerebro de SION (modo avanzado): programa aparte que solo existe mientras se usa
  const sionBrain = new SionBrain(join(paths.root, 'sion', 'brain'), log, (s) => control?.webContents.send('sion:brain', s))
  const updater = new Updater({
    dir: join(paths.root, 'updates'),
    version: APP_VERSION,
    kind: installKind(),
    log,
    publicKeys: UPDATE_PUBLIC_KEYS,
    settings: () => {
      const u = data?.settings.get().updates
      return { auto: u?.checkOnStartup ?? true, channel: u?.channel ?? 'stable' }
    },
    busy: () => (output?.status().open ? 'Se está proyectando. Hazlo cuando termine el culto (cierra la proyección).' : null),
    backup: (reason) => {
      if (!data) throw new Error('La base de datos no está abierta')
      return createBackup(data.db, paths.backups, reason, data.settings.get().backups.keep).path
    },
    schemaVersion: readSchema,
    changedSince: (iso) => changedSince(paths.db, iso),
    restoreDb: (p) => {
      closeDb()
      const saved = restoreDatabase(paths.db, paths.backups, p)
      log.info(`Base de datos restaurada desde ${p} (la anterior se guardó en ${saved})`)
    },
    launchInstaller,
    quit: () => setTimeout(() => app.quit(), 200),
    onStatus: (s) => control?.webContents.send('update:status', s),
    // Solo pruebas: servidor local con las versiones (http://127.0.0.1:PUERTO/releases). La firma sigue siendo obligatoria.
    ...(feed ? { releasesBase: feed, listUrl: feed + '/list', hosts: [new URL(feed).host] } : {})
  })
  const boot = updater.startBoot()

  /** Si la versión nueva no consigue arrancar, se ofrece volver a la anterior (nunca se hace sin preguntar). */
  async function offerRollback(why: string): Promise<boolean> {
    if (!boot.previous || installKind() === 'dev') return false
    const r = await dialog.showMessageBox({
      type: 'warning',
      title: "GOD'S FAM UPDATE",
      message: `${why}\n\n¿Quieres volver a la versión anterior (${boot.previous})?`,
      detail: 'Tus canciones, servicios y ajustes se conservan. Si hiciera falta devolver la base de datos a como estaba antes de actualizar, la actual se guarda antes en una copia.',
      buttons: ['Volver a la versión anterior', 'No, seguir'],
      defaultId: 0,
      cancelId: 1
    })
    if (r.response !== 0) return false
    try {
      const info = await updater.rollbackInfo()
      if (info.reason) throw new Error(info.reason)
      if (info.needsRestore && (info.newerSongs || info.newerServices)) {
        const c = await dialog.showMessageBox({
          type: 'question',
          title: "GOD'S FAM UPDATE",
          message: `Desde que actualizaste se han cambiado ${info.newerSongs} canciones y ${info.newerServices} servicios.`,
          detail: `La versión ${info.target} necesita la base de datos de antes de actualizar. Esos cambios no se borran: quedan guardados en una copia de seguridad («antes-de-restaurar») por si los necesitas.`,
          buttons: ['Volver de todos modos', 'Cancelar'],
          defaultId: 1,
          cancelId: 1
        })
        if (c.response !== 0) return false
      }
      await updater.rollback(true)
      return true
    } catch (e) {
      dialog.showErrorBox("GOD'S FAM UPDATE", `No se ha podido volver a la versión anterior: ${e instanceof Error ? e.message : e}\n\nPuedes instalar a mano la versión ${boot.previous} desde la página de versiones del proyecto; tus datos están en ${paths.root}.`)
      return false
    }
  }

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
    // El motor de voz (librería Vosk) guarda una copia del modelo (17 MB) en el almacén del navegador cada vez que arranca,
    // con un nombre nuevo, y nunca la borra: en dos días eran 110 copias (1 GB). GOD'S FAM no usa ese almacén para nada,
    // así que se vacía al abrir, antes de que arranque el motor (como mucho queda la copia de la sesión actual).
    await session.defaultSession.clearStorageData({ storages: ['indexdb'] }).catch((e) => log.warn(`No se pudo vaciar la caché del motor de voz: ${String(e)}`))
    const sionModel = app.isPackaged ? join(process.resourcesPath, 'resources', 'sion', 'modelo-es.tar.gz') : join(__dirname, '../../resources/sion/modelo-es.tar.gz')
    handleMediaProtocol(() => data, log, paths.presentations, sionModel, join(paths.root, 'thumbs'))
    const icon = app.isPackaged ? join(process.resourcesPath, 'resources', 'icon.png') : join(__dirname, '../../resources/icon.png')
    // GOD'S FAM MEDIA: la galería se abre en su propia ventana; solo busca novedades por Internet cuando se abre
    const shop = new MediaShop({
      catalog: new ShopCatalog({
        dir: join(paths.root, 'media-shop'),
        builtInDir: app.isPackaged ? join(process.resourcesPath, 'resources', 'media') : join(__dirname, '../../resources/media'),
        version: APP_VERSION,
        publicKeys: UPDATE_PUBLIC_KEYS,
        log,
        ...(process.env.GODSFAM_MEDIA_FEED && /^http:\/\/127\.0\.0\.1:\d+\/[a-z]+$/.test(process.env.GODSFAM_MEDIA_FEED)
          ? { base: process.env.GODSFAM_MEDIA_FEED, hosts: [new URL(process.env.GODSFAM_MEDIA_FEED).host] }
          : {})
      }),
      data: () => data,
      log,
      iconPath: icon,
      outDir: join(paths.root, 'media-shop', 'creaciones'),
      onSaved: (info) => control?.webContents.send('media:saved', info)
    })
    shop.handleProtocol()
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
      data = openDatabase(paths.db, paths.backups, log.info, APP_VERSION)
    } catch (e) {
      splash?.destroy()
      log.error('No se pudo abrir la base de datos', e)
      if (await offerRollback(`GOD'S FAM ${APP_VERSION} no ha podido abrir la base de datos:\n${e instanceof Error ? e.message : e}`)) return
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

    if (boot.problem && (await offerRollback(`GOD'S FAM ${APP_VERSION} no se ha podido abrir bien las últimas veces.`))) return

    // Windows puede cambiar el número de la pantalla del proyector: se reconoce por su nombre y se guarda el número nuevo
    const healProjection = (): number | null => {
      const o = data!.settings.get().outputs
      const d = findProjection(listDisplays(), o.projectionDisplayId, o.projectionDisplayLabel)
      if (d && (d.id !== o.projectionDisplayId || d.label !== o.projectionDisplayLabel)) {
        data!.settings.update({ outputs: { projectionDisplayId: d.id, projectionDisplayLabel: d.label } })
        log.info(`Pantalla de proyección reconocida: ${d.label} (${o.projectionDisplayId} → ${d.id})`)
      }
      return d?.id ?? o.projectionDisplayId
    }
    healProjection()
    const out = new OutputManager({
      iconPath: icon,
      log,
      chosenDisplayId: () => healProjection(),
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
      onStatus: (s) => control?.webContents.send('remote:status', s),
      certDir: join(paths.root, 'remote'),
      onVoice: (pcm, device, mode) => {
        const ok = sionEngine.phone(pcm, mode)
        if (ok && (mode === 'clip' || mode === 'start')) log.info('Asistente: orden hablada desde «' + device + '»')
        return ok
      },
      onAsk: (id, text, device) => {
        if (!control || control.isDestroyed()) return false
        control.webContents.send('remote:ask', { id, text })
        log.info('Asistente: orden escrita desde «' + device + '»')
        return true
      }
    })

    // EXTERNAL PROJECTION (apagada por defecto): la letra para OBS, vMix, Streamlabs… Solo para ver.
    const external = new ExternalProjection({ data, log, rendererDir: join(__dirname, '../renderer'), shop })

    // OBS (apagado por defecto): conexión local para vigilar la emisión y cambiar escenas
    const obs = createObs({ data, log, onStatus: (s) => control?.webContents.send('obs:status', s), onAlert: (a) => control?.webContents.send('obs:alert', a) })

    registerIpc({
      data,
      paths,
      log,
      output: out,
      monitor,
      remote,
      external,
      obs,
      updater,
      shop,
      sionVoice,
      sionEngine,
      sionBrain,
      sionEars,
      sionFloat,
      sionNatural,
      sionMemory: new SionMemory(join(paths.root, 'sion', 'memoria.json'), log),
      restoreDb: (p) => {
        closeDb()
        restoreDatabase(paths.db, paths.backups, p)
      },
      changedSince: (iso) => changedSince(paths.db, iso),
      isTrustedSender: (e) => {
        const url = e.senderFrame?.url ?? ''
        return url.startsWith('file:') || (!!process.env.ELECTRON_RENDERER_URL && url.startsWith(process.env.ELECTRON_RENDERER_URL))
      }
    })

    installBibles(data, paths.bibles, log)
    try {
      const purged = data.trash.purgeOld()
      if (purged) log.info(`Papelera: ${purged} elementos de hace más de 60 días quitados`)
    } catch (e) {
      log.warn(`Papelera: ${e instanceof Error ? e.message : e}`)
    }
    control = createControlWindow(icon, splash ? { win: splash, since } : undefined)
    // Proyectar al abrir el programa (ajuste «Proyectar al abrir», activado por defecto; solo con segunda pantalla).
    control.webContents.once('did-finish-load', () => {
      if (data!.settings.get().outputs.openOnStartup) out.openIfSecondScreen()
    })
    // la vigilancia empieza cuando el programa ya está abierto (no retrasa el arranque)
    control.webContents.once('did-finish-load', () => setTimeout(() => monitor.start(), 8000))
    control.webContents.once('did-finish-load', () => void remote.init())
    control.webContents.once('did-finish-load', () => void external.apply())
    control.webContents.once('did-finish-load', () => obs.link.reconfigure())
    { const s = data.settings.get().sion; sionBrain.setEnabled(s.enabled && s.advanced); sionEars.setEnabled(s.enabled && s.ears); sionNatural.setEnabled(s.enabled && s.natural) }
    // arrancó bien → se cierra la actualización pendiente; luego, si está activado, se buscan versiones nuevas
    // (con calma, sin retrasar el arranque, nunca durante la proyección y otra vez cada 12 h)
    control.webContents.once('did-finish-load', () => {
      const applied = data?.applied ?? []
      setTimeout(() => control && updater.confirmBoot(applied), 15_000)
      const auto = (): void => {
        if (control && data?.settings.get().updates.checkOnStartup) void updater.check(false)
      }
      setTimeout(auto, 45_000)
      setInterval(auto, 12 * 60 * 60 * 1000).unref()
    })
    // foco de la ventana principal: con GOD'S FAM detrás, la esfera sale flotando encima del otro programa
    control.on('focus', () => {
      control?.webContents.send('sion:focus', true)
      sionFloat.refresh()
    })
    control.on('blur', () => {
      control?.webContents.send('sion:focus', false)
      sionFloat.refresh()
    })
    control.on('closed', () => {
      monitor.stop()
      void remote.stop()
      void external.stop()
      shop.close()
      control = null
      sionEngine.close() // la ventana oculta del motor no debe mantener vivo el programa
      sionBrain.stop()
      sionEars.stop()
      sionFloat.close()
      sionNatural.stop()
      out.close()
    })

    watchDisplays((list) => {
      log.info(`Pantallas: ${list.map((d) => `${d.label} ${d.bounds.width}x${d.bounds.height}`).join(', ')}`)
      healProjection()
      control?.webContents.send('displays:changed', list)
      out.displaysChanged()
    })
  })

  app.on('window-all-closed', () => app.quit())

  app.on('will-quit', () => {
    sionVoice.stop()
    sionEngine.close()
    sionBrain.stop()
    sionEars.stop()
      sionFloat.close()
      sionNatural.stop()
    updater.cancel('Descarga pausada al cerrar el programa.')
    closeDb()
    log.info('Cierre ordenado')
  })
}
