/**
 * GOD'S FAM MEDIA — ventana de la galería.
 *
 * La página viene del paquete MEDIA (firmado), servida por gfshop://app/. Va aislada: sin Node, con sandbox, sin acceso
 * a los canales de GOD'S FAM (solo a los de abajo, que comprueban quién llama) y sin poder pedir nada a Internet
 * (la búsqueda de paquetes nuevos la hace el proceso principal). Cerrada no consume nada.
 */
import { basename, join } from 'node:path'
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { app, BrowserWindow, dialog, ipcMain, nativeImage, protocol, type IpcMainInvokeEvent } from 'electron'
import type { Database } from '@database/index'
import { SHOP_ORIGIN, SHOP_SAVE_MAX, SHOP_SCHEME, ShopSaveSchema, shopFileName } from '@shared/shop'
import { cleanWords, type WordVerses } from '@shared/wordVerse'
import type { ShopCatalog } from './catalog'
import type { Logger } from '../logger'

/** Política de la página de la galería: solo su propio paquete; imágenes y vídeos generados en memoria. */
export const SHOP_CSP =
  "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self' data:; connect-src 'self'; worker-src 'self' blob:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
/** La página de los fondos en línea (live.html) sí puede ir dentro de las ventanas de GOD'S FAM (y de nada más). */
export const shopCsp = (url: string): string =>
  /^gfshop:\/\/app\/live\.html(?:[?#]|$)/.test(url) ? SHOP_CSP.replace("frame-ancestors 'none'", "frame-ancestors file: http://localhost:* http://127.0.0.1:*") : SHOP_CSP

/** Primeros bytes de cada tipo de archivo que puede guardar la galería. */
const MAGIC: Record<string, number[]> = { webm: [0x1a, 0x45, 0xdf, 0xa3], png: [0x89, 0x50, 0x4e, 0x47], jpg: [0xff, 0xd8, 0xff] }
export const magicOk = (ext: string, b: Uint8Array): boolean => (MAGIC[ext] ?? [0]).every((v, i) => b[i] === v)

export interface MediaShopDeps {
  catalog: ShopCatalog
  data: () => Database | null
  log: Logger
  iconPath: string
  /** Carpeta donde se guardan los fondos y vídeos creados (%APPDATA%\GodsFam\media-shop\creaciones). */
  outDir: string
  /** Avisa a la ventana principal de que hay algo nuevo en la biblioteca. */
  onSaved: (info: { id: string; name: string; lib: 'backgrounds' | 'media' }) => void
}

const CHECK_EVERY = 10 * 60 * 1000

export class MediaShop {
  private win: BrowserWindow | null = null
  private lastCheck = 0

  constructor(private d: MediaShopDeps) {}

  /** gfshop://app/<archivo> → archivo del paquete en uso. */
  handleProtocol(): void {
    protocol.handle(SHOP_SCHEME, (req) => {
      const u = new URL(req.url)
      const path = decodeURIComponent(u.pathname.replace(/^\/+/, '')) || 'index.html'
      // fondos en línea: la página en vivo pregunta cada poco si hay Internet (sin Internet deja de dibujar)
      if (u.host === 'app' && path === 'net') return this.net().then((ok) => new Response(ok ? 'ok' : 'off', { headers: { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' } }))
      const f = u.host === 'app' ? this.d.catalog.file(path) : null
      if (!f) return new Response('No encontrado', { status: 404 })
      return new Response(f.body, { headers: { 'Content-Type': f.mime, 'Content-Security-Policy': shopCsp(req.url), 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } })
    })
    this.registerIpc()
  }

  private netAt = 0
  private netOk = false
  private netCheck: Promise<boolean> | null = null

  /**
   * ¿Hay Internet ahora? Solo se comprueba mientras un fondo en línea está a la vista (es él quien pregunta),
   * como mucho una vez cada 10 s: sin fondos en línea no sale ni una petición.
   */
  net(): Promise<boolean> {
    if (Date.now() - this.netAt < 10_000) return Promise.resolve(this.netOk)
    if (!this.netCheck)
      this.netCheck = this.d.catalog
        .ping()
        .then((ok) => {
          if (ok !== this.netOk) this.d.log.info(`MEDIA: fondos en línea ${ok ? 'con Internet' : 'SIN Internet (no se ven)'}`)
          this.netOk = ok
          this.netAt = Date.now()
          return ok
        })
        .finally(() => (this.netCheck = null))
    return this.netCheck
  }

  /** Un archivo de la galería en uso (para la página en vivo de la salida externa). */
  file(path: string): { body: string; mime: string } | null {
    return this.d.catalog.file(path)
  }

  private isShop(e: IpcMainInvokeEvent): boolean {
    return !!this.win && e.sender === this.win.webContents && (e.senderFrame?.url ?? '').startsWith(SHOP_ORIGIN + '/')
  }

  private registerIpc(): void {
    const guard =
      <A extends unknown[], R>(fn: (...a: A) => R | Promise<R>) =>
      async (e: IpcMainInvokeEvent, ...a: A): Promise<R> => {
        if (!this.isShop(e)) throw new Error('No permitido')
        return fn(...a)
      }
    ipcMain.handle('shop:info', guard(() => this.d.catalog.info()))
    ipcMain.handle('shop:check', guard(() => this.check(true).then(() => this.d.catalog.info())))
    ipcMain.handle('shop:save', guard((meta: unknown, bytes: unknown) => this.save(meta, bytes)))
    ipcMain.handle('shop:saveCopy', guard(() => this.saveCopy()))
    ipcMain.handle('shop:verses', guard((words: unknown) => this.verses(words)))
  }

  /**
   * Versículos reales donde salen unas palabras (vídeo «Entre líneas»), de la Biblia que se está usando en GOD'S FAM
   * (la elegida, o la primera de las pestañas). Solo lee; sin Biblias instaladas devuelve null y el vídeo usa su
   * texto de muestra.
   */
  private verses(input: unknown): WordVerses | null {
    const words = cleanWords(input)
    const data = this.d.data()
    if (!data) return null
    const list = data.bibles.list()
    if (!list.length) return null
    const s = data.settings.get().bible
    const visible = list.filter((b) => !s.hidden.includes(b.id))
    const pool = visible.length ? visible : list
    const pick = pool.find((b) => b.id === s.currentId) ?? s.order.map((id) => pool.find((b) => b.id === id)).find(Boolean) ?? pool[0]
    const out: WordVerses = { bible: pick.abbrev, words: {}, fill: data.bibles.fillContexts(pick.id) }
    for (const w of words) out.words[w] = data.bibles.wordContexts(pick.id, w)
    return out
  }

  /** Último archivo creado en esta sesión de la galería (solo se puede copiar ese: la página no elige rutas). */
  private lastFile: { path: string; ext: string } | null = null

  /**
   * «Guardar una copia en…»: ventana normal de Windows para elegir carpeta y nombre (empieza en Vídeos o Imágenes).
   * La página nunca ve ni elige rutas: solo pide copiar lo último que ha creado.
   */
  private async saveCopy(): Promise<{ saved: boolean }> {
    const last = this.lastFile
    if (!last || !existsSync(last.path)) throw new Error('Primero crea un fondo o un vídeo')
    const isVideo = last.ext === 'webm'
    const opts = {
      title: 'Guardar una copia',
      // nombre limpio, sin la marca de fecha que lleva dentro de la biblioteca
      defaultPath: join(app.getPath(isVideo ? 'videos' : 'pictures'), basename(last.path).replace(/ \d{14}(\.\w+)$/, '$1')),
      filters: [isVideo ? { name: 'Vídeo', extensions: ['webm'] } : { name: 'Imagen', extensions: [last.ext] }]
    }
    const r = this.win && !this.win.isDestroyed() ? await dialog.showSaveDialog(this.win, opts) : await dialog.showSaveDialog(opts)
    if (r.canceled || !r.filePath) return { saved: false }
    copyFileSync(last.path, r.filePath)
    this.d.log.info(`MEDIA: copia guardada fuera de la biblioteca (${basename(r.filePath)})`)
    return { saved: true }
  }

  /** Busca un paquete nuevo (como mucho cada 10 minutos salvo que lo pida el usuario) y avisa a la galería. */
  private async check(force = false): Promise<void> {
    if (!force && Date.now() - this.lastCheck < CHECK_EVERY) return
    this.lastCheck = Date.now()
    if ((await this.d.catalog.check()) && this.win && !this.win.isDestroyed()) this.win.webContents.send('shop:updated', this.d.catalog.info())
  }

  private save(meta: unknown, bytes: unknown): { id: string; name: string } {
    const m = ShopSaveSchema.parse(meta)
    if (!(bytes instanceof Uint8Array) || bytes.length < 16 || bytes.length > SHOP_SAVE_MAX) throw new Error('El archivo creado no es válido')
    if (!magicOk(m.ext, bytes)) throw new Error('El archivo creado no es del tipo anunciado')
    if ((m.kind === 'video') !== (m.ext === 'webm')) throw new Error('Tipo de archivo incorrecto')
    if (m.online && (m.kind !== 'image' || m.lib !== 'backgrounds')) throw new Error('Los fondos en línea van en Fondos')
    const data = this.d.data()
    if (!data) throw new Error('La biblioteca no está disponible')
    mkdirSync(this.d.outDir, { recursive: true })
    const stamp = new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '')
    const file = join(this.d.outDir, shopFileName(m.name, m.ext, stamp))
    writeFileSync(file, bytes)
    this.lastFile = { path: file, ext: m.ext }
    const [item] = data.media.add([file], m.lib)
    if (!item) throw new Error('No se pudo añadir a la biblioteca')
    data.media.update(item.id, { name: m.name })
    if (m.kind === 'video') data.media.setLoop(item.id, m.loop)
    if (m.online) data.media.setOnline(item.id, m.online)
    this.d.log.info(`MEDIA: «${m.name}» guardado en ${m.lib === 'backgrounds' ? 'Fondos' : 'Medios'} (${Math.round(bytes.length / 1024)} KB)`)
    this.d.onSaved({ id: item.id, name: m.name, lib: m.lib })
    return { id: item.id, name: m.name }
  }

  open(): void {
    if (this.win && !this.win.isDestroyed()) {
      if (this.win.isMinimized()) this.win.restore()
      this.win.focus()
      void this.check()
      return
    }
    const win = new BrowserWindow({
      width: 1360,
      height: 860,
      minWidth: 900,
      minHeight: 560,
      show: false,
      title: "GOD'S FAM MEDIA",
      backgroundColor: '#16181C',
      icon: nativeImage.createFromPath(this.d.iconPath),
      autoHideMenuBar: true,
      webPreferences: {
        preload: join(__dirname, '../preload/shop.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        webSecurity: true,
        spellcheck: false,
        // al crear un vídeo la página sigue trabajando aunque la ventana quede detrás
        backgroundThrottling: false
      }
    })
    win.setMenu(null)
    win.once('ready-to-show', () => win.show())
    win.on('closed', () => {
      this.win = null
    })
    win.webContents.on('render-process-gone', (_e, det) => this.d.log.warn(`MEDIA: la galería se cerró (${det.reason})`))
    void win.loadURL(`${SHOP_ORIGIN}/index.html`)
    this.win = win
    void this.check()
  }

  close(): void {
    if (this.win && !this.win.isDestroyed()) this.win.close()
    this.win = null
  }

  window(): BrowserWindow | null {
    return this.win
  }
}
