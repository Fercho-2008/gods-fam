import { songSpelling } from '../check/runCheck'
import type { SionVoice } from '../sion/tts'
import type { SionEngineHost } from '../sion/engineHost'
import type { SionBrain } from '../sion/brain'
import type { SionEars } from '../sion/ears'
import type { SionFloat } from '../sion/floatHost'
import type { SionNatural } from '../sion/natural'
import type { SionMemory } from '../sion/memory'
import { ASSISTANTS, FALLBACK_VOICE, type AssistantId } from '@shared/sion/assistants'
import { basename, extname, isAbsolute } from 'node:path'
import { app, BrowserWindow, dialog, ipcMain, shell, type IpcMainInvokeEvent } from 'electron'
import type { z } from 'zod'
import type { InvokeChannel } from '@shared/channels'
import { ipcSchemas, type IpcResults } from '@shared/ipc'
import type { BibleImportResult, IpcResult, ServiceWithItems } from '@shared/types'
import type { Database } from '@database/index'
import { createBackup, listBackups } from '@database/backup'
import { defaultServiceName } from '@database/repositories/services'
import { loadBibleFile } from '@database/bible/loadBible'
import { IMAGE_EXT, VIDEO_EXT } from '@database/repositories/media'
import type { OutputManager } from '../windows/outputWindow'
import type { Monitor } from '../monitor'
import type { RemoteControl } from '../remote/control'
import type { ExternalProjection } from '../external/server'
import type { Updater } from '../update/updater'
import type { MediaShop } from '../shop/window'
import { statSync, writeFileSync } from 'node:fs'
import type { SundayState } from '@shared/sunday'
import { runMainChecks } from '../check/runCheck'
import { listDisplays } from '../displays'
import { APP_VERSION } from '../version'
import type { Logger } from '../logger'
import type { Paths } from '../paths'
import { PDF_EXT, PPT_EXT, importPresentation, removePresentation } from '../presentations'
import type { createObs } from '../obs/control'
import { SERVICE_EXT, buildServiceExport, importServiceFile, importSongTexts, writeServiceExport } from '../transfer'

const STARTED = Date.now()

type Handler<C extends InvokeChannel> = (
  e: IpcMainInvokeEvent,
  ...args: z.output<(typeof ipcSchemas)[C]>
) => IpcResults[C] | Promise<IpcResults[C]>

export interface IpcContext {
  data: Database
  paths: Paths
  log: Logger
  output: OutputManager
  monitor: Monitor
  remote: RemoteControl
  external: ExternalProjection
  obs: ReturnType<typeof createObs>
  updater: Updater
  shop: MediaShop
  sionVoice: SionVoice
  sionEngine: SionEngineHost
  sionBrain: SionBrain
  sionEars: SionEars
  sionNatural: SionNatural
  sionFloat: SionFloat
  sionMemory: SionMemory
  /** Cierra la base de datos y pone en su lugar la copia indicada (guardando antes la actual). */
  restoreDb(backupPath: string): void
  changedSince(iso: string): { songs: number; services: number }
  isTrustedSender: (e: IpcMainInvokeEvent) => boolean
}

export function registerIpc(ctx: IpcContext): void {
  const { data, paths, log, output, monitor } = ctx

  function handle<C extends InvokeChannel>(channel: C, fn: Handler<C>): void {
    ipcMain.handle(channel, async (e, ...raw): Promise<IpcResult<IpcResults[C]>> => {
      if (!ctx.isTrustedSender(e)) {
        log.warn(`IPC rechazado de origen no confiable en ${channel}`)
        return { ok: false, error: 'Origen no autorizado' }
      }
      const parsed = ipcSchemas[channel].safeParse(raw)
      if (!parsed.success) {
        const msg = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')
        log.warn(`IPC con datos inválidos en ${channel}: ${msg}`)
        return { ok: false, error: `Datos no válidos: ${msg}` }
      }
      try {
        const out = await fn(e, ...(parsed.data as z.output<(typeof ipcSchemas)[C]>))
        return { ok: true, data: out }
      } catch (err) {
        log.error(`Error en ${channel}`, err)
        return { ok: false, error: err instanceof Error ? err.message : String(err) }
      }
    })
  }

  const win = (e: IpcMainInvokeEvent): BrowserWindow | null => BrowserWindow.fromWebContents(e.sender)

  // --- aplicación
  handle('app:info', () => ({
    name: "GOD'S FAM",
    version: APP_VERSION,
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    node: process.versions.node,
    sqlite: data.db.sqliteVersion(),
    platform: process.platform,
    arch: process.arch,
    dataDir: paths.root,
    isPackaged: app.isPackaged,
    startedAt: STARTED
  }))
  handle('app:openDataFolder', async () => {
    await shell.openPath(paths.root)
  })
  handle('app:quit', () => app.quit())
  handle('app:toggleFullscreen', (e) => {
    const w = win(e)
    if (!w) return false
    w.setFullScreen(!w.isFullScreen())
    return w.isFullScreen()
  })
  handle('app:toggleDevTools', (e) => e.sender.toggleDevTools())
  handle('app:reload', (e) => e.sender.reload())
  handle('app:logError', (_e, msg) => log.error(`[interfaz] ${msg}`))

  // --- base de datos y copias
  handle('db:status', () => data.status())
  handle('backup:now', () => {
    const b = createBackup(data.db, paths.backups, 'manual', data.settings.get().backups.keep)
    log.info(`Copia manual creada: ${b.file}`)
    return b
  })
  handle('backup:list', () => listBackups(paths.backups))

  // --- configuración y pantallas
  handle('settings:get', () => data.settings.get())
  handle('settings:update', (_e, patch) => {
    const s = data.settings.update(patch)
    // modo avanzado de SION: apagar el asistente o el modo cierra el cerebro al momento
    if (patch && typeof patch === 'object' && 'sion' in patch) {
      ctx.sionBrain.setEnabled(s.sion.enabled && s.sion.advanced)
      ctx.sionEars.setEnabled(s.sion.enabled && s.sion.ears)
      ctx.sionNatural.setEnabled(s.sion.enabled && s.sion.natural)
      if (!s.sion.enabled) ctx.sionFloat.close()
    }
    // OBS: activar, desactivar o cambiar el puerto reconecta (la contraseña va por obs:setPassword)
    if (patch && typeof patch === 'object' && 'obs' in patch) ctx.obs.link.reconfigure()
    // proyección externa: encender, apagar, cambiar de red o de aspecto se aplica al momento
    if (patch && typeof patch === 'object' && 'external' in patch) void ctx.external.apply()
    // la forma de las vistas previas sigue a la pantalla de proyección elegida
    if (patch && typeof patch === 'object' && 'outputs' in patch) {
      // si se proyecta y se elige otra pantalla (o un perfil), la proyección se mueve a ella
      output.displaysChanged()
      output.notify()
    }
    return s
  })
  handle('displays:list', () => listDisplays())

  // --- canciones
  handle('songs:list', (_e, q) => data.songs.list(q ?? {}))
  handle('songs:get', (_e, id) => data.songs.get(id))
  handle('songs:create', (_e, input) => data.songs.create(input))
  handle('songs:update', (_e, id, patch) => data.songs.update(id, patch))
  // borrar = a la papelera (se puede recuperar durante 60 días)
  handle('songs:remove', (_e, id) => data.trash.trashSong(id))
  handle('songs:setFavorite', (_e, id, fav) => data.songs.setFavorite(id, fav))

  // --- servicios
  const setCurrent = (s: ServiceWithItems): ServiceWithItems => {
    data.settings.update({ service: { currentServiceId: s.id } })
    return s
  }
  const current = (): ServiceWithItems => {
    const id = data.settings.get().service.currentServiceId
    if (id && data.services.exists(id)) return data.services.get(id)
    const recent = data.services.list()[0]
    return setCurrent(recent ? data.services.get(recent.id) : data.services.create(defaultServiceName()))
  }
  handle('services:current', current)
  handle('services:list', () => data.services.list())
  handle('services:create', (_e, name) => setCurrent(data.services.create(name)))
  handle('services:open', (_e, id) => setCurrent(data.services.get(id)))
  handle('services:rename', (_e, id, name) => data.services.rename(id, name))
  handle('services:duplicate', (_e, id) => setCurrent(data.services.duplicate(id)))
  handle('services:remove', (_e, id) => {
    data.trash.trashService(id)
    return current()
  })
  handle('services:addItem', (_e, sid, item, index) => data.services.addItem(sid, item, index))
  handle('services:removeItem', (_e, itemId) => data.services.removeItem(itemId))
  handle('services:moveItem', (_e, itemId, to) => data.services.moveItem(itemId, to))
  handle('services:updateItem', (_e, itemId, patch) => data.services.updateItem(itemId, patch))
  handle('services:setItems', (_e, sid, items) => data.services.setItems(sid, items))
  handle('services:export', async (e, sid) => {
    const w = win(e)
    const svc = data.services.get(sid)
    const safe = svc.name.replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 80) || 'servicio'
    const opts: Electron.SaveDialogOptions = { title: 'Exportar servicio', defaultPath: `${safe}.${SERVICE_EXT}`, buttonLabel: 'Exportar', filters: [{ name: "Servicio de GOD'S FAM", extensions: [SERVICE_EXT] }] }
    const r = w ? await dialog.showSaveDialog(w, opts) : await dialog.showSaveDialog(opts)
    if (r.canceled || !r.filePath) return null
    writeServiceExport(r.filePath, buildServiceExport(data, sid, APP_VERSION, paths.presentations))
    log.info('Servicio exportado')
    return r.filePath
  })
  handle('services:import', async (e) => {
    const w = win(e)
    const opts: Electron.OpenDialogOptions = { title: 'Importar servicio', buttonLabel: 'Importar', properties: ['openFile'], filters: [{ name: "Servicio de GOD'S FAM", extensions: [SERVICE_EXT] }] }
    const r = w ? await dialog.showOpenDialog(w, opts) : await dialog.showOpenDialog(opts)
    if (r.canceled || !r.filePaths[0]) return null
    const res = importServiceFile(data, r.filePaths[0], paths.presentations)
    data.settings.update({ service: { currentServiceId: res.service.id } })
    log.info(`Servicio importado (${res.service.items.length} elementos, ${res.warnings.length} avisos)`)
    return res
  })
  handle('songs:importText', async (e) => {
    const w = win(e)
    const opts: Electron.OpenDialogOptions = { title: 'Importar canciones (archivos de texto)', buttonLabel: 'Importar', properties: ['openFile', 'multiSelections'], filters: [{ name: 'Texto', extensions: ['txt'] }] }
    const r = w ? await dialog.showOpenDialog(w, opts) : await dialog.showOpenDialog(opts)
    if (r.canceled || !r.filePaths.length) return null
    return importSongTexts(data, r.filePaths)
  })
  handle('trash:list', () => data.trash.list())
  handle('trash:restore', (_e, tid) => data.trash.restore(tid))
  handle('trash:purge', (_e, tid) => data.trash.purge(tid))
  handle('templates:list', () => data.templates.list())
  handle('templates:save', (_e, input, id) => data.templates.save(input, id))
  handle('templates:remove', (_e, id) => data.templates.remove(id))
  handle('services:duplicateItem', (_e, itemId) => data.services.duplicateItem(itemId))

  // --- Biblias (se importan desde archivos .ewb del usuario a la base de datos local)
  handle('bibles:list', () => data.bibles.list())
  handle('bibles:import', async (e): Promise<BibleImportResult | null> => {
    const w = win(e)
    const opts: Electron.OpenDialogOptions = {
      title: 'Importar Biblias',
      buttonLabel: 'Importar',
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Biblias (*.gfb, *.ewb)', extensions: ['gfb', 'ewb'] }]
    }
    const r = w ? await dialog.showOpenDialog(w, opts) : await dialog.showOpenDialog(opts)
    if (r.canceled || r.filePaths.length === 0) return null
    const out: BibleImportResult = { imported: [], errors: [] }
    for (const f of r.filePaths) {
      try {
        const info = data.bibles.importParsed(loadBibleFile(f), basename(f))
        out.imported.push(info)
        log.info(`Biblia importada: ${info.abbrev} (${info.verseCount} versículos) desde ${basename(f)}`)
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err)
        out.errors.push({ file: basename(f), error: msg })
        log.warn(`No se pudo importar ${basename(f)}: ${msg}`)
      }
    }
    if (!data.settings.get().bible.currentId && out.imported[0]) data.settings.update({ bible: { currentId: out.imported[0].id } })
    return out
  })
  handle('bibles:remove', (_e, id) => {
    data.bibles.remove(id)
    if (data.settings.get().bible.currentId === id) data.settings.update({ bible: { currentId: data.bibles.list()[0]?.id ?? null } })
  })
  handle('bibles:books', (_e, id) => data.bibles.books(id))
  handle('bibles:chapter', (_e, id, book, chapter) => data.bibles.chapter(id, book, chapter))
  handle('bibles:book', (_e, id, book) => data.bibles.bookVerses(id, book))
  handle('bibles:passage', (_e, id, ref) => data.bibles.passage(id, ref))
  handle('bibles:search', (_e, id, q, mode) => data.bibles.search(id, q, mode))
  handle('bibles:marks', (_e, kind) => data.bibles.marks(kind))
  handle('bibles:addMark', (_e, kind, ref, label) => data.bibles.addMark(kind, ref, label))
  handle('bibles:removeMark', (_e, id) => data.bibles.removeMark(id))

  // --- proyección
  handle('output:open', () => output.open())
  handle('output:close', () => output.close())
  handle('output:restart', () => {
    log.warn('Proyección reiniciada a mano (modo emergencia)')
    return output.restart()
  })
  handle('output:status', () => output.status())
  handle('output:update', (_e, state) => {
    output.setState(state)
    ctx.external.setState(state)
  })
  handle('output:get', () => output.getState())

  // --- medios (imágenes y vídeos enlazados por su ruta; se muestran con gfmedia://<id>)
  handle('media:list', (_e, kind, lib) => data.media.list(kind, lib))
  const isRegularFile = (p: string): boolean => {
    try {
      return statSync(p).isFile()
    } catch {
      return false
    }
  }
  // archivos arrastrados desde el explorador: solo imágenes o vídeos que existen (lo mismo que deja elegir «Añadir»)
  handle('media:addPaths', (_e, paths, kind, lib, folderId) => {
    const exts = new Set(kind === 'image' ? IMAGE_EXT : kind === 'video' ? VIDEO_EXT : [...IMAGE_EXT, ...VIDEO_EXT])
    const ok = paths.filter((p) => isAbsolute(p) && exts.has(extname(p).slice(1).toLowerCase()) && isRegularFile(p))
    if (!ok.length) return []
    const added = data.media.add(ok, lib, folderId ?? null)
    log.info(`Medios añadidos al arrastrar: ${added.length}`)
    return added
  })
  handle('media:add', async (e, kind, lib, folderId) => {
    const w = win(e)
    const exts = kind === 'image' ? IMAGE_EXT : kind === 'video' ? VIDEO_EXT : [...IMAGE_EXT, ...VIDEO_EXT]
    const opts: Electron.OpenDialogOptions = {
      title: 'Añadir imágenes o vídeos',
      buttonLabel: 'Añadir',
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: kind === 'image' ? 'Imágenes' : kind === 'video' ? 'Vídeos' : 'Imágenes y vídeos', extensions: exts }]
    }
    const r = w ? await dialog.showOpenDialog(w, opts) : await dialog.showOpenDialog(opts)
    if (r.canceled) return []
    const added = data.media.add(r.filePaths, lib ?? 'backgrounds', folderId ?? null)
    log.info(`Medios añadidos: ${added.length}`)
    return added
  })
  handle('media:folders', (_e, place) => data.media.folders(place))
  handle('media:folderSave', (_e, place, name, id, parentId) => data.media.saveFolder(place, name, id, parentId ?? null))
  handle('media:folderMove', (_e, id, parentId) => data.media.moveFolder(id, parentId))
  handle('media:folderRemove', (_e, id) => data.media.removeFolder(id))
  handle('media:move', (_e, ids, lib, folderId) => data.media.move(ids, lib, folderId))
  handle('shop:open', () => ctx.shop.open())
  handle('media:setLoop', (_e, id, loop) => data.media.setLoop(id, loop))
  handle('feeds:list', () => data.feeds.list())
  handle('feeds:save', (_e, input, id) => data.feeds.save(input, id))
  handle('feeds:remove', (_e, id) => data.feeds.remove(id))
  handle('timers:list', () => data.timers.list())
  handle('timers:save', (_e, input, id) => data.timers.save(input, id))
  handle('timers:remove', (_e, id) => data.timers.remove(id))
  handle('media:update', (_e, id, patch) => data.media.update(id, patch))
  // --- alertas guardadas y presentaciones importadas
  handle('alerts:list', () => data.alerts.list())
  handle('alerts:save', (_e, input, id) => data.alerts.save(input, id))
  handle('alerts:remove', (_e, id) => data.alerts.remove(id))
  handle('presentations:list', () => data.presentations.list())
  handle('presentations:rename', (_e, id, name) => data.presentations.rename(id, name))
  handle('presentations:remove', (_e, id) => removePresentation(id, paths.presentations, data))
  handle('presentations:import', async (e) => {
    const w = win(e)
    const opts: Electron.OpenDialogOptions = {
      title: 'Importar presentaciones',
      buttonLabel: 'Importar',
      properties: ['openFile', 'multiSelections'],
      filters: [
        { name: 'PowerPoint y PDF', extensions: [...PPT_EXT, ...PDF_EXT] },
        { name: 'PowerPoint', extensions: PPT_EXT },
        { name: 'PDF', extensions: PDF_EXT }
      ]
    }
    const r = w ? await dialog.showOpenDialog(w, opts) : await dialog.showOpenDialog(opts)
    if (r.canceled) return []
    const added = []
    for (const [i, f] of r.filePaths.entries()) {
      const send = (done: number, total: number): void => {
        if (!e.sender.isDestroyed()) e.sender.send('presentations:progress', { file: i + 1, files: r.filePaths.length, done, total })
      }
      send(0, 0)
      added.push(await importPresentation(f, paths.presentations, data, send))
      log.info(`Presentación importada: ${added[added.length - 1].slides} diapositivas`)
    }
    return added
  })
  // --- GOD'S FAM CHECK (solo lee) y vigilancia del equipo
  handle('songs:spelling', (_e, text) => songSpelling(data, paths.db, text))
  handle('check:run', () => runMainChecks({ data, dbFile: paths.db, displays: listDisplays(), output: output.status(), gpu: app.getGPUFeatureStatus() as unknown as Record<string, string> }))
  handle('monitor:get', () => monitor.last)
  handle('perf:report', (_e, dropped, total) => monitor.reportVideo(dropped, total))
  // GOD'S FAM SUNDAY: control remoto por la red local
  const { remote } = ctx
  // --- Asistente de voz (SION / SHALOM / EDÉN): solo la voz vive aquí; el resto, en la ventana principal
  const { sionVoice } = ctx
  handle('sion:voices', () => sionVoice.voices())
  handle('sion:speak', async (_e, text, voice, rate) => {
    // voz natural (Piper) si está activada y descargada; si falla, la de Windows (SION nunca se queda mudo)
    const who = (Object.keys(ASSISTANTS) as AssistantId[]).find((k) => ASSISTANTS[k].voice === voice)
    if (who && ctx.sionNatural.available()) {
      try {
        const r = await ctx.sionNatural.speak(who, text, rate)
        if (r.wav) return r
      } catch (e) {
        log.warn('SION: voz natural no disponible, se usa la de Windows: ' + (e instanceof Error ? e.message : e))
      }
    }
    return sionVoice.speak(text, voice, FALLBACK_VOICE, rate)
  })
  handle('sion:natural', () => ctx.sionNatural.getStatus())
  handle('sion:naturalDownload', () => ctx.sionNatural.download())
  handle('sion:stop', () => sionVoice.stop())
  handle('sion:engine', (_e, cmd) => ctx.sionEngine.send(cmd))
  handle('sion:brain', () => ctx.sionBrain.getStatus())
  handle('sion:brainDownload', () => ctx.sionBrain.download())
  handle('sion:brainChat', (_e, messages, tools, max, temp) => ctx.sionBrain.chat(messages, tools, max, temp))
  handle('sion:brainStop', () => ctx.sionBrain.stop())
  handle('sion:ears', () => ctx.sionEars.getStatus())
  handle('sion:float', (_e, s) => ctx.sionFloat.update(s))
  handle('sion:earsDownload', () => ctx.sionEars.download())
  handle('sion:memList', () => ctx.sionMemory.list())
  handle('sion:memAdd', (_e, text) => ctx.sionMemory.add(text))
  handle('sion:memRemove', (_e, id) => ctx.sionMemory.remove(id))
  handle('remote:status', () => remote.status())
  handle('remote:setEnabled', (_e, on) => remote.setEnabled(on))
  // --- OBS
  handle('obs:status', () => ctx.obs.link.current)
  handle('obs:setPassword', (_e, plain) => ctx.obs.setPassword(plain))
  handle('obs:do', (_e, a) => ctx.obs.link.run(a))
  handle('remote:newPin', () => remote.newPin())
  handle('remote:setPort', (_e, port) => remote.setPort(port))
  handle('remote:kick', (_e, id) => remote.kick(id))
  handle('remote:perms', (_e, id, perms) => remote.setPerms(id, perms))
  handle('remote:state', (_e, s) => remote.setState(s as unknown as SundayState))
  handle('remote:askReply', (_e, id, say) => remote.askReply(id, say))
  handle('remote:layout', (_e, l) => remote.setLayout(l))
  handle('external:status', () => ctx.external.status())
  handle('external:newKey', () => ctx.external.newKey())

  // --- GOD'S FAM UPDATE
  const { updater } = ctx
  handle('update:status', () => updater.status())
  handle('update:check', () => updater.check(true))
  handle('update:download', () => updater.download())
  handle('update:cancel', () => updater.cancel())
  handle('update:install', () => updater.install())
  handle('update:history', () => updater.history())
  handle('update:rollbackInfo', () => updater.rollbackInfo())
  handle('update:rollback', (_e, accept) => updater.rollback(accept))
  handle('update:report', async (e) => {
    const w = win(e)
    const opts = { title: 'Guardar informe técnico', defaultPath: `informe-gods-fam-${APP_VERSION}.txt`, filters: [{ name: 'Texto', extensions: ['txt'] }] }
    const r = w ? await dialog.showSaveDialog(w, opts) : await dialog.showSaveDialog(opts)
    if (r.canceled || !r.filePath) return null
    const st = data.status()
    writeFileSync(r.filePath, updater.report({ 'Base de datos': `esquema ${st.schemaVersion}, integridad ${st.integrity}`, Windows: `${process.getSystemVersion()} ${process.arch}`, Electron: process.versions.electron }), 'utf8')
    return r.filePath
  })
  const backupByName = (file: string) => {
    const b = listBackups(paths.backups).find((x) => x.file === file)
    if (!b) throw new Error('No se encuentra esa copia de seguridad')
    return b
  }
  handle('backup:restoreInfo', (_e, file) => {
    const b = backupByName(file)
    return { ...ctx.changedSince(b.createdAt), createdAt: b.createdAt }
  })
  handle('backup:restore', (_e, file) => {
    const b = backupByName(file)
    if (output.status().open) throw new Error('Cierra la proyección antes de restaurar una copia')
    log.info(`Restaurando la copia ${b.file}`)
    updater.record({ at: new Date().toISOString(), kind: 'restauracion', from: APP_VERSION, to: APP_VERSION, result: 'correcto', backup: b.path })
    ctx.restoreDb(b.path)
    app.relaunch()
    app.quit()
  })
  handle('media:setLibrary', (_e, id, lib, on) => data.media.setLibrary(id, lib, on))
  // Quitar de una biblioteca (de las dos si no se indica). Al salir de Fondos deja de ser fondo por defecto.
  handle('media:remove', (_e, id, lib) => {
    if (lib) data.media.setLibrary(id, lib, false)
    else data.media.remove(id)
    if (lib === 'media') return
    const p = data.settings.get().projection
    if (p.songBackgroundId === id) data.settings.update({ projection: { songBackgroundId: null } })
    if (p.bibleBackgroundId === id) data.settings.update({ projection: { bibleBackgroundId: null } })
    if (p.timerBackgroundId === id) data.settings.update({ projection: { timerBackgroundId: null } })
    if (p.logoId === id) data.settings.update({ projection: { logoId: null } })
  })
}
