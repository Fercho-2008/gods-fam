import { app, BrowserWindow, ipcMain, shell, type IpcMainInvokeEvent } from 'electron'
import type { z } from 'zod'
import type { InvokeChannel } from '@shared/channels'
import { ipcSchemas, type IpcResults } from '@shared/ipc'
import type { IpcResult, ServiceWithItems } from '@shared/types'
import type { Database } from '@database/index'
import { createBackup, listBackups } from '@database/backup'
import { defaultServiceName } from '@database/repositories/services'
import { listDisplays } from '../displays'
import { APP_VERSION } from '../version'
import type { Logger } from '../logger'
import type { Paths } from '../paths'

type Handler<C extends InvokeChannel> = (
  e: IpcMainInvokeEvent,
  ...args: z.output<(typeof ipcSchemas)[C]>
) => IpcResults[C] | Promise<IpcResults[C]>

export interface IpcContext {
  data: Database
  paths: Paths
  log: Logger
  isTrustedSender: (e: IpcMainInvokeEvent) => boolean
}

export function registerIpc(ctx: IpcContext): void {
  const { data, paths, log } = ctx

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
    isPackaged: app.isPackaged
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
  handle('settings:update', (_e, patch) => data.settings.update(patch))
  handle('displays:list', () => listDisplays())

  // --- canciones
  handle('songs:list', (_e, q) => data.songs.list(q ?? {}))
  handle('songs:get', (_e, id) => data.songs.get(id))
  handle('songs:create', (_e, input) => data.songs.create(input))
  handle('songs:update', (_e, id, patch) => data.songs.update(id, patch))
  handle('songs:remove', (_e, id) => data.songs.remove(id))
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
    data.services.remove(id)
    return current()
  })
  handle('services:addItem', (_e, sid, item, index) => data.services.addItem(sid, item, index))
  handle('services:removeItem', (_e, itemId) => data.services.removeItem(itemId))
  handle('services:moveItem', (_e, itemId, to) => data.services.moveItem(itemId, to))
  handle('services:duplicateItem', (_e, itemId) => data.services.duplicateItem(itemId))
}
