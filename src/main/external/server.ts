/**
 * EXTERNAL PROJECTION — servidor propio (proceso principal), apagado por defecto. Solo para VER: no recibe órdenes.
 *
 * Sirve la página external.html, que el programa de directo (OBS, vMix, Streamlabs…) abre como fuente «Navegador», y le
 * manda por Server-Sent Events el texto que está en directo y el aspecto elegido. Va sola: sigue a la proyección.
 *
 * Seguridad:
 * - «Solo este ordenador» escucha en 127.0.0.1 (nadie de la red llega);
 * - «También otros ordenadores» escucha en la red local, solo acepta IPs privadas, comprueba la cabecera Host (contra
 *   «DNS rebinding») y exige la clave del enlace (?k=…, comparada en tiempo constante) a quien no sea este ordenador;
 * - solo se sirven la página, sus archivos y los fondos que se están viendo (nada más de la biblioteca ni del disco).
 * Un fallo aquí nunca para el programa ni la proyección.
 */
import { randomBytes, timingSafeEqual } from 'node:crypto'
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs'
import { pipeline } from 'node:stream'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import { basename, extname, join } from 'node:path'
import { allowedMedia, externalView, type ExternalConfig, type ExternalStatus, type ExternalView } from '@shared/external'
import { isLocalAddress } from '@shared/remote'
import type { OutputState } from '@shared/types'
import type { Database } from '@database/index'
import { parseRange } from '../mediaProtocol'
import { localAddresses } from '../remote/server'


export interface ExternalDeps {
  data: Database
  log: { info(m: string): void; warn(m: string): void; error(m: string): void }
  /** carpeta con external.html y assets/ (la interfaz compilada) */
  rendererDir: string
  /** GOD'S FAM MEDIA: archivos de la galería y «¿hay Internet?» para los fondos en línea en modo «Igual que la proyección». */
  shop?: { file(path: string): { body: string; mime: string } | null; net(): Promise<boolean> }
}

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp'
}
const MEDIA_TYPES: Record<string, string> = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif', '.bmp': 'image/bmp',
  '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime', '.mkv': 'video/x-matroska', '.ogv': 'video/ogg'
}
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self'; connect-src 'self'; font-src 'self' data:; frame-src 'self'; base-uri 'none'; form-action 'none'"
/** La página en vivo de los fondos en línea: solo su propio código y solo dentro de la página de esta salida. */
const LIVE_CSP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'"

export function newExternalKey(): string {
  return randomBytes(9).toString('hex').slice(0, 16)
}

export class ExternalProjection {
  private server: Server | null = null
  private bound: { network: string; port: number } | null = null
  private streams = new Set<ServerResponse>()
  private state: OutputState | null = null
  private view: ExternalView = { slide: null, alert: null, mirror: null }
  private sentView = ''
  private error: string | null = null
  private addresses = localAddresses()
  private timer: NodeJS.Timeout | null = null

  constructor(private deps: ExternalDeps) {}

  private cfg(): ExternalConfig {
    return this.deps.data.settings.get().external
  }

  status(): ExternalStatus {
    const c = this.cfg()
    return { enabled: c.enabled, running: !!this.server?.listening, error: this.error, network: c.network, port: c.port, key: c.key, addresses: this.addresses, clients: this.streams.size }
  }

  /** Al abrir el programa y cada vez que cambian sus ajustes: enciende, apaga o reinicia y avisa a la página. */
  async apply(): Promise<ExternalStatus> {
    let c = this.cfg()
    if (c.network === 'lan' && !c.key) {
      this.deps.data.settings.update({ external: { key: newExternalKey() } })
      c = this.cfg()
    }
    const want = c.enabled ? { network: c.network, port: c.port } : null
    if (JSON.stringify(want) !== JSON.stringify(this.bound)) {
      await this.stop()
      if (want) await this.start(want)
    }
    this.recompute(true)
    return this.status()
  }

  /** Clave nueva: el enlace antiguo deja de valer en otros ordenadores. */
  async newKey(): Promise<ExternalStatus> {
    this.deps.data.settings.update({ external: { key: newExternalKey() } })
    for (const r of [...this.streams]) r.end()
    return this.apply()
  }

  /** Estado de la proyección (lo manda la ventana principal en cada cambio). */
  setState(s: OutputState): void {
    this.state = s
    if (this.server) this.recompute(false)
  }

  private recompute(cfgChanged: boolean): void {
    const c = this.cfg()
    this.view = externalView(this.state, c)
    const v = JSON.stringify(this.view)
    if (cfgChanged) this.broadcast('cfg', this.publicCfg())
    if (cfgChanged || v !== this.sentView) {
      this.sentView = v
      this.broadcast('view', this.view)
    }
  }

  /** Lo que la página necesita del aspecto (sin la clave ni el puerto). */
  private publicCfg(): Omit<ExternalConfig, 'key' | 'port' | 'network' | 'enabled'> & { bgKind?: 'image' | 'video' } {
    const { key: _k, port: _p, network: _n, enabled: _e, ...rest } = this.cfg()
    void _k, void _p, void _n, void _e
    const bgKind = rest.bgMediaId ? this.deps.data.media.get(rest.bgMediaId)?.kind : undefined
    return { ...rest, bgKind }
  }

  private async start(want: { network: string; port: number }): Promise<void> {
    this.error = null
    this.addresses = localAddresses()
    const server = createServer((req, res) => {
      this.handle(req, res).catch((e) => {
        this.deps.log.error(`Proyección externa: ${String(e)}`)
        if (!res.headersSent) this.send(res, 500, 'Error interno')
        else res.end()
      })
    })
    server.headersTimeout = 10_000
    await new Promise<void>((resolve) => {
      server.once('error', (e: NodeJS.ErrnoException) => {
        this.error = e.code === 'EADDRINUSE' ? `El puerto ${want.port} lo está usando otro programa. Elija otro.` : `No se pudo encender (${e.code ?? e.message}).`
        this.deps.log.warn(`Proyección externa: ${this.error}`)
        resolve()
      })
      server.listen(want.port, want.network === 'lan' ? '0.0.0.0' : '127.0.0.1', () => {
        this.server = server
        this.bound = want
        server.on('error', (e) => this.deps.log.error(`Proyección externa: ${String(e)}`))
        this.deps.log.info(`Proyección externa: encendida en el puerto ${want.port} (${want.network === 'lan' ? 'red local' : 'solo este ordenador'})`)
        resolve()
      })
    })
    if (this.server) {
      this.timer = setInterval(() => {
        this.addresses = localAddresses()
        for (const r of this.streams) {
          try {
            r.write(': ping\n\n')
          } catch {
            /* se limpia al cerrarse */
          }
        }
      }, 15_000)
    }
  }

  async stop(): Promise<void> {
    if (this.timer) clearInterval(this.timer)
    this.timer = null
    for (const r of [...this.streams]) r.end()
    this.streams.clear()
    const s = this.server
    this.server = null
    this.bound = null
    if (s) {
      // también las descargas de vídeo que el navegador deja abiertas (si no, close() esperaría a que terminen)
      const closed = new Promise<void>((r) => s.close(() => r()))
      s.closeAllConnections()
      await closed
    }
  }

  // ------------------------------------------------------------------------------------------ peticiones
  private async handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const ip = req.socket.remoteAddress ?? ''
    const self = ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1'
    if (!self && (this.bound?.network !== 'lan' || !isLocalAddress(ip))) return void req.socket.destroy()
    if (!this.hostAllowed(req.headers.host)) return this.send(res, 421, 'Dirección no válida')
    if (req.method !== 'GET') return this.send(res, 405, 'Solo lectura')
    const url = new URL(req.url ?? '/', 'http://x')
    const path = url.pathname

    if (path === '/' || path === '/index.html') return this.file(res, join(this.deps.rendererDir, 'external.html'))
    if (path.startsWith('/assets/')) {
      const name = path.slice(8)
      if (!/^[A-Za-z0-9._-]+$/.test(name) || name.includes('..')) return this.send(res, 404, 'No existe')
      return this.file(res, join(this.deps.rendererDir, 'assets', basename(name)), true)
    }
    // fondos en línea (GOD'S FAM MEDIA): la página en vivo y sus diseños son públicos (los mismos que se publican en
    // Internet); «net» solo dice si hay conexión. Nada de la biblioteca ni del disco.
    if (path.startsWith('/live/')) return this.live(res, path.slice(6))
    // los datos: desde otro ordenador, solo con la clave del enlace
    if (!self && !this.keyOk(url.searchParams.get('k'))) return this.send(res, 403, 'Falta la clave del enlace')
    if (path === '/api/events') return this.events(req, res)
    const m = /^\/api\/media\/([A-Za-z0-9_-]{1,64})$/.exec(path)
    if (m) return this.media(req, res, m[1])
    return this.send(res, 404, 'No existe')
  }

  private async live(res: ServerResponse, name: string): Promise<void> {
    const shop = this.deps.shop
    if (!shop) return this.send(res, 404, 'No existe')
    if (name === 'net') {
      const ok = await shop.net()
      this.headers(res)
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' })
      return void res.end(ok ? 'ok' : 'off')
    }
    // solo la página en vivo, el motor y los diseños (no la galería ni su interfaz)
    if (!/^(live\.html|live\.js|core\.js|kinetic\.js|designs\/[a-z0-9-]+\.js)$/.test(name)) return this.send(res, 404, 'No existe')
    const f = shop.file(name)
    if (!f) return this.send(res, 404, 'No existe')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('Content-Security-Policy', LIVE_CSP)
    res.writeHead(200, { 'Content-Type': f.mime, 'Cache-Control': 'no-store' })
    res.end(f.body)
  }

  private keyOk(k: string | null): boolean {
    const key = this.cfg().key
    if (!key || !k) return false
    const a = Buffer.from(k)
    const b = Buffer.from(key)
    return a.length === b.length && timingSafeEqual(a, b)
  }

  private hostAllowed(host: string | undefined): boolean {
    if (!host) return false
    const h = host.toLowerCase()
    const port = String(this.bound?.port ?? 0)
    const ok = ['localhost', '127.0.0.1', ...(this.bound?.network === 'lan' ? this.addresses.map((a) => a.ip) : [])]
    return ok.some((x) => h === `${x}:${port}` || h === x)
  }

  private events(req: IncomingMessage, res: ServerResponse): void {
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Content-Type-Options': 'nosniff' })
    res.write('retry: 2000\n\n')
    this.streams.add(res)
    this.sse(res, 'cfg', this.publicCfg())
    this.sse(res, 'view', this.view)
    req.on('close', () => this.streams.delete(res))
  }

  private media(req: IncomingMessage, res: ServerResponse, id: string): void {
    if (!allowedMedia(this.view, this.cfg()).has(id)) return this.send(res, 404, 'No existe')
    const item = this.deps.data.media.get(id)
    const type = item ? MEDIA_TYPES[extname(item.path).toLowerCase()] : undefined
    if (!item || !type || !existsSync(item.path)) return this.send(res, 404, 'No existe')
    const size = statSync(item.path).size
    const range = parseRange(req.headers.range ?? null, size)
    const head: Record<string, string> = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }
    if (range) {
      res.writeHead(206, { ...head, 'Content-Range': `bytes ${range.start}-${range.end}/${size}`, 'Content-Length': String(range.end - range.start + 1) })
      pipeline(createReadStream(item.path, { start: range.start, end: range.end }), res, () => {})
    } else {
      res.writeHead(200, { ...head, 'Content-Length': String(size) })
      pipeline(createReadStream(item.path), res, () => {})
    }
  }

  private headers(res: ServerResponse): void {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('Content-Security-Policy', CSP)
  }

  private send(res: ServerResponse, code: number, text: string): void {
    this.headers(res)
    res.writeHead(code, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' })
    res.end(text)
  }

  private file(res: ServerResponse, path: string, cache = false): void {
    const type = TYPES[extname(path).toLowerCase()]
    if (!type || !existsSync(path) || !statSync(path).isFile()) return this.send(res, 404, 'No existe')
    this.headers(res)
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': cache ? 'public, max-age=86400' : 'no-store' })
    res.end(readFileSync(path))
  }

  private sse(res: ServerResponse, event: string, data: unknown): void {
    try {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
    } catch {
      /* conexión cerrada */
    }
  }

  private broadcast(event: string, data: unknown): void {
    for (const r of this.streams) this.sse(r, event, data)
  }
}
