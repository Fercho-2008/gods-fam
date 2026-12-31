/**
 * GOD'S FAM SUNDAY — servidor de la red local (proceso principal). Apagado por defecto.
 *
 * Qué hace: sirve la página del control remoto, recibe órdenes de la lista cerrada (SundayActionSchema) y envía el estado
 * en tiempo real (Server-Sent Events). NO ejecuta nada por sí mismo: pasa la orden a la ventana principal, que la hace con
 * el mismo motor que los botones del ordenador.
 *
 * Seguridad:
 * - solo direcciones de la red local; el nombre de equipo (cabecera Host) debe ser una IP de este ordenador (contra «DNS rebinding»);
 * - PIN de 6 cifras (nunca va en el QR), comparación en tiempo constante, bloqueo creciente tras intentos fallidos;
 * - sesión por dispositivo en una cookie HttpOnly/SameSite=Strict; se puede revocar en cualquier momento;
 * - las órdenes comprueban el origen (Origin), el permiso del dispositivo y un id para no repetir órdenes al reconectar;
 * - solo se sirven los archivos de la página (nombres simples dentro de la carpeta de la interfaz), nada más del disco.
 * Un fallo aquí nunca detiene el programa: todo va con try/catch y la proyección sigue funcionando.
 */
import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import { createServer as createTlsServer } from 'node:https'
import { networkInterfaces } from 'node:os'
import { basename, extname, join } from 'node:path'
import { SundayActionSchema, type SundayAction, type SundayState } from '@shared/sunday'
import { DEFAULT_LAYOUT, DEFAULT_PERMS, isLocalAddress, isValidPin, layoutFor, permFor, PIN_LENGTH, type RemoteDevice, type RemoteLayout, type RemotePerms, type RemoteStatus } from '@shared/remote'

interface Session extends RemoteDevice {
  token: string
  streams: Set<ServerResponse>
  /** Órdenes ya recibidas (id → resultado): una reconexión no las repite. */
  seen: Map<string, number>
}

export interface RemoteDeps {
  log: { info(m: string): void; warn(m: string): void; error(m: string): void }
  /** Carpeta con remote.html y assets/ (la interfaz compilada). */
  rendererDir: string
  /** Pasa la orden a la ventana principal. false si no hay ventana. */
  onAction(a: SundayAction): boolean
  onStatus(s: RemoteStatus): void
  getPin(): string
  getPort(): number
  /** Qué aparece en el móvil (lo quitado tampoco se acepta). */
  getLayout?(): RemoteLayout
  /** Certificado propio: con él la página va cifrada (https), necesario para usar el micrófono del móvil. */
  getTls?(): { key: string; cert: string } | null
  /** Voz del móvil para el asistente (PCM 16 bits, 16 kHz, mono). false si el asistente no está activo. */
  /** clip = orden entera (versión antigua de la página) · stream = manos libres · start/more/end = pulsar y hablar en directo */
  onVoice?(pcm: Buffer, device: string, mode: VoiceMode): boolean
  /** Orden escrita (la usa GOD'S FAM SION en el mismo ordenador): lo que contesta GOD'S FAM; null si no hay ventana. */
  onAsk?(text: string, device: string): Promise<string | null>
}

/** Máximo de una orden hablada desde el móvil: 15 s de audio a 16 kHz y 16 bits. */
export const MAX_VOICE_BYTES = 15 * 16000 * 2
export type VoiceMode = 'clip' | 'stream' | 'start' | 'more' | 'end'
const PTT = new Set(['start', 'more', 'end'])

const COOKIE = 'gf_s'
const MAX_DEVICES = 12
const SESSION_MS = 12 * 3600_000
const IDLE_MS = 30 * 60_000
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.webp': 'image/webp'
}
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; font-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"

export function newPin(): string {
  return String(randomInt(0, 10 ** PIN_LENGTH)).padStart(PIN_LENGTH, '0')
}

export function localAddresses(): Array<{ ip: string; iface: string }> {
  const out: Array<{ ip: string; iface: string }> = []
  for (const [iface, list] of Object.entries(networkInterfaces())) {
    for (const a of list ?? []) {
      if (a.family === 'IPv4' && !a.internal && isLocalAddress(a.address) && !a.address.startsWith('169.254.')) out.push({ ip: a.address, iface })
    }
  }
  // primero las redes habituales de casa/iglesia (192.168.x), luego el resto
  return out.sort((a, b) => Number(b.ip.startsWith('192.168.')) - Number(a.ip.startsWith('192.168.')))
}

export class RemoteServer {
  private server: Server | null = null
  private sessions = new Map<string, Session>()
  private fails = new Map<string, { n: number; until: number }>()
  private recentFails: number[] = []
  private state: SundayState | null = null
  private addresses = localAddresses()
  private error: string | null = null
  private timers: NodeJS.Timeout[] = []
  private port = 0
  private secure = false
  /** Móvil que está en «manos libres» y cuándo envió el último trozo. */
  private streamer: { id: string; at: number } | null = null

  constructor(private deps: RemoteDeps) {}

  get running(): boolean {
    return !!this.server?.listening
  }

  status(enabled: boolean): RemoteStatus {
    return {
      layout: this.layout(),
      enabled,
      running: this.running,
      error: this.error,
      port: this.port || this.deps.getPort(),
      secure: this.running ? this.secure : !!this.deps.getTls,
      pin: this.deps.getPin(),
      addresses: this.addresses,
      devices: [...this.sessions.values()].map(({ id, name, ip, connected, since, lastSeen, perms }) => ({ id, name, ip, connected, since, lastSeen, perms }))
    }
  }

  private emit(): void {
    try {
      this.deps.onStatus(this.status(true))
    } catch {
      /* la ventana puede estar cerrándose */
    }
  }

  async start(): Promise<void> {
    if (this.running) return
    this.error = null
    this.port = this.deps.getPort()
    const onReq = (req: IncomingMessage, res: ServerResponse): void => {
      this.handle(req, res).catch((e) => {
        this.deps.log.error(`Remoto: ${String(e)}`)
        if (!res.headersSent) this.send(res, 500, { error: 'Error interno' })
        else res.end()
      })
    }
    let tls: { key: string; cert: string } | null = null
    try {
      tls = this.deps.getTls?.() ?? null
    } catch (e) {
      this.deps.log.warn(`Remoto: sin certificado, la página irá sin cifrar (${String(e)})`)
    }
    this.secure = !!tls
    const server: Server = tls ? createTlsServer({ key: tls.key, cert: tls.cert }, onReq) : createServer(onReq)
    server.headersTimeout = 10_000
    server.requestTimeout = 15_000
    await new Promise<void>((resolve) => {
      server.once('error', (e: NodeJS.ErrnoException) => {
        this.error = e.code === 'EADDRINUSE' ? `El puerto ${this.port} lo está usando otro programa. Elige otro puerto.` : `No se pudo iniciar el servidor (${e.code ?? e.message}).`
        this.deps.log.warn(`Remoto: ${this.error}`)
        resolve()
      })
      server.listen(this.port, '0.0.0.0', () => {
        this.server = server
        server.on('error', (e) => this.deps.log.error(`Remoto: ${String(e)}`))
        this.deps.log.info(`Remoto: servidor local en el puerto ${this.port}`)
        resolve()
      })
    })
    if (this.running) {
      // si cambia la IP del ordenador (otra Wi-Fi, cable…), se actualiza la dirección mostrada
      this.timers.push(setInterval(() => {
        const next = localAddresses()
        if (JSON.stringify(next) !== JSON.stringify(this.addresses)) {
          this.addresses = next
          this.emit()
        }
      }, 10_000))
      this.timers.push(setInterval(() => this.ping(), 15_000))
    }
    this.emit()
  }

  async stop(): Promise<void> {
    this.timers.forEach(clearInterval)
    this.timers = []
    this.kickAll('El ordenador ha apagado el control remoto.')
    const s = this.server
    this.server = null
    if (s) await new Promise<void>((r) => s.close(() => r()))
    this.emit()
  }

  /** Nuevo estado desde la ventana principal: se envía a todos los dispositivos conectados. */
  setState(s: SundayState): void {
    this.state = s
    this.broadcast('state', s)
  }

  kick(id: string, reason = 'El ordenador ha cerrado esta conexión.'): void {
    const s = [...this.sessions.values()].find((x) => x.id === id)
    if (!s) return
    for (const r of s.streams) this.sse(r, 'bye', { reason }), r.end()
    this.sessions.delete(s.token)
    this.deps.log.info(`Remoto: desconectado «${s.name}» (${s.ip})`)
    this.emit()
  }

  kickAll(reason = 'El ordenador ha cerrado todas las sesiones.'): void {
    for (const s of [...this.sessions.values()]) this.kick(s.id, reason)
  }

  private layout(): RemoteLayout {
    return this.deps.getLayout?.() ?? DEFAULT_LAYOUT
  }

  /** Se ha cambiado lo que aparece en el móvil: todos los dispositivos lo reciben al momento. */
  layoutChanged(): void {
    for (const s of this.sessions.values()) for (const r of s.streams) this.sse(r, 'me', this.me(s))
    this.emit()
  }

  setPerms(id: string, perms: RemotePerms): void {
    const s = [...this.sessions.values()].find((x) => x.id === id)
    if (!s) return
    s.perms = { ...perms }
    for (const r of s.streams) this.sse(r, 'me', this.me(s))
    this.emit()
  }

  // ------------------------------------------------------------------------------------------ peticiones
  private async handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const ip = req.socket.remoteAddress ?? ''
    if (!isLocalAddress(ip)) return void req.socket.destroy()
    if (!this.hostAllowed(req.headers.host)) return this.send(res, 421, { error: 'Dirección no válida' })
    const url = new URL(req.url ?? '/', 'http://x')
    const path = url.pathname

    if (req.method === 'GET' && (path === '/' || path === '/index.html')) return this.file(res, join(this.deps.rendererDir, 'remote.html'))
    if (req.method === 'GET' && path.startsWith('/assets/')) {
      const name = path.slice(8)
      if (!/^[A-Za-z0-9._-]+$/.test(name) || name.includes('..')) return this.send(res, 404, { error: 'No existe' })
      return this.file(res, join(this.deps.rendererDir, 'assets', basename(name)), true)
    }
    if (!path.startsWith('/api/')) return this.send(res, 404, { error: 'No existe' })

    if (req.method === 'POST' && !this.originAllowed(req)) return this.send(res, 403, { error: 'Origen no permitido' })
    if (req.method === 'POST' && path === '/api/login') return this.login(req, res, ip)

    const session = this.session(req)
    if (!session) return this.send(res, 401, { error: 'Sesión no válida' })
    session.lastSeen = Date.now()

    if (req.method === 'GET' && path === '/api/me') return this.send(res, 200, this.me(session))
    if (req.method === 'GET' && path === '/api/events') return this.events(req, res, session)
    if (req.method === 'POST' && path === '/api/action') return this.action(req, res, session)
    if (req.method === 'POST' && path === '/api/voice') return this.voice(req, res, session)
    if (req.method === 'POST' && path === '/api/ask') return this.ask(req, res, session)
    if (req.method === 'POST' && path === '/api/voice-stream') {
      // ?ptt=start|more|end: pulsar y hablar enviado EN DIRECTO (el ordenador escucha solo al móvil mientras se mantiene pulsado)
      const ptt = url.searchParams.get('ptt')
      return this.voice(req, res, session, true, ptt && PTT.has(ptt) ? (ptt as VoiceMode) : 'stream')
    }
    if (req.method === 'POST' && path === '/api/logout') {
      this.kick(session.id, 'Has salido.')
      res.setHeader('Set-Cookie', `${COOKIE}=; HttpOnly${this.secure ? '; Secure' : ''}; SameSite=Strict; Path=/; Max-Age=0`)
      return this.send(res, 200, { ok: true })
    }
    return this.send(res, 404, { error: 'No existe' })
  }

  private hostAllowed(host: string | undefined): boolean {
    if (!host) return false
    const h = host.toLowerCase()
    const port = String(this.port)
    const ok = ['localhost', '127.0.0.1', ...this.addresses.map((a) => a.ip)]
    return ok.some((x) => h === `${x}:${port}`)
  }

  private originAllowed(req: IncomingMessage): boolean {
    const origin = req.headers.origin
    return !!origin && origin.toLowerCase() === `http${this.secure ? 's' : ''}://${(req.headers.host ?? '').toLowerCase()}`
  }

  private session(req: IncomingMessage): Session | null {
    const m = new RegExp(`(?:^|;\\s*)${COOKIE}=([a-f0-9]{64})`).exec(req.headers.cookie ?? '')
    const s = m ? this.sessions.get(m[1]) : undefined
    if (!s) return null
    if (Date.now() - s.since > SESSION_MS) {
      this.kick(s.id, 'La sesión ha caducado. Vuelve a entrar con el PIN.')
      return null
    }
    return s
  }

  private me(s: Session): { id: string; name: string; perms: RemotePerms; layout: RemoteLayout } {
    return { id: s.id, name: s.name, perms: s.perms, layout: this.layout() }
  }

  private async login(req: IncomingMessage, res: ServerResponse, ip: string): Promise<void> {
    const now = Date.now()
    this.recentFails = this.recentFails.filter((t) => now - t < 60_000)
    const f = this.fails.get(ip)
    if (f && f.until > now) return this.send(res, 429, { error: 'Demasiados intentos', wait: Math.ceil((f.until - now) / 1000) })
    // muchos fallos desde varios dispositivos a la vez: se frena todo un minuto
    if (this.recentFails.length >= 30) return this.send(res, 429, { error: 'Demasiados intentos', wait: 60 })
    const body = await this.json(req)
    const pin = typeof body?.pin === 'string' ? body.pin : ''
    const name = typeof body?.name === 'string' ? body.name.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 40) : ''
    const real = this.deps.getPin()
    const good = isValidPin(pin) && isValidPin(real) && timingSafeEqual(Buffer.from(pin), Buffer.from(real))
    if (!good) {
      const n = (f?.n ?? 0) + 1
      // 5 fallos: 1 minuto; después el doble cada vez (máximo 15 min)
      const until = n >= 5 ? now + Math.min(15 * 60_000, 60_000 * 2 ** (n - 5)) : 0
      this.fails.set(ip, { n, until })
      this.recentFails.push(now)
      this.deps.log.warn(`Remoto: PIN incorrecto desde ${ip}`)
      return this.send(res, 401, until ? { error: 'Demasiados intentos', wait: Math.ceil((until - now) / 1000) } : { error: 'PIN incorrecto', left: 5 - n })
    }
    this.fails.delete(ip)
    // lleno: se libera el sitio del dispositivo que lleva más tiempo sin conexión
    if (this.sessions.size >= MAX_DEVICES) {
      const idle = [...this.sessions.values()].filter((x) => !x.connected).sort((a, b) => a.lastSeen - b.lastSeen)[0]
      if (idle) this.kick(idle.id, 'Sesión cerrada para dejar sitio a otro dispositivo.')
    }
    if (this.sessions.size >= MAX_DEVICES) return this.send(res, 429, { error: `Ya hay ${MAX_DEVICES} dispositivos conectados` })
    const token = randomBytes(32).toString('hex')
    const s: Session = {
      token, id: randomBytes(6).toString('hex'), name: name || 'Dispositivo', ip, connected: false,
      since: now, lastSeen: now, perms: { ...DEFAULT_PERMS }, streams: new Set(), seen: new Map()
    }
    this.sessions.set(token, s)
    this.deps.log.info(`Remoto: conectado «${s.name}» (${ip})`)
    res.setHeader('Set-Cookie', `${COOKIE}=${token}; HttpOnly${this.secure ? '; Secure' : ''}; SameSite=Strict; Path=/; Max-Age=${SESSION_MS / 1000}`)
    this.send(res, 200, this.me(s))
    this.emit()
  }

  private events(req: IncomingMessage, res: ServerResponse, s: Session): void {
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Content-Type-Options': 'nosniff' })
    res.write('retry: 2000\n\n')
    s.streams.add(res)
    s.connected = true
    this.sse(res, 'me', this.me(s))
    if (this.state) this.sse(res, 'state', this.state)
    this.emit()
    req.on('close', () => {
      s.streams.delete(res)
      s.connected = s.streams.size > 0
      s.lastSeen = Date.now()
      if (this.sessions.has(s.token)) this.emit()
    })
  }

  private async action(req: IncomingMessage, res: ServerResponse, s: Session): Promise<void> {
    const body = await this.json(req)
    const id = typeof body?.id === 'string' && /^[A-Za-z0-9-]{8,64}$/.test(body.id) ? body.id : null
    if (!id) return this.send(res, 400, { error: 'Falta el identificador de la orden' })
    if (s.seen.has(id)) return this.send(res, s.seen.get(id)!, { ok: true, repeated: true })
    const parsed = SundayActionSchema.safeParse(body?.action)
    if (!parsed.success) return this.send(res, 400, { error: 'Orden no válida' })
    if (!s.perms[permFor(parsed.data)] || !this.layout()[layoutFor(parsed.data)]) return this.send(res, 403, { error: 'Este dispositivo no tiene permiso para esto' })
    const ok = this.deps.onAction(parsed.data)
    const code = ok ? 200 : 503
    s.seen.set(id, code)
    if (s.seen.size > 300) s.seen.delete(s.seen.keys().next().value!)
    this.send(res, code, ok ? { ok: true } : { error: 'El programa no está listo' })
  }

  /**
   * Orden escrita («proyecta Juan 3:16», «pon la canción Way Maker»…): la entiende y la hace GOD'S FAM con el motor de
   * su asistente (sin necesitar el asistente encendido ni hablar) y contesta con lo que haría decir. Mismo permiso que la voz.
   * say vacío = no la ha entendido.
   */
  private async ask(req: IncomingMessage, res: ServerResponse, s: Session): Promise<void> {
    if (!s.perms.project) return this.send(res, 403, { error: 'Este dispositivo no tiene permiso para esto' })
    if (!this.deps.onAsk) return this.send(res, 503, { error: 'El asistente no está disponible' })
    const body = await this.json(req)
    const id = typeof body?.id === 'string' && /^[A-Za-z0-9-]{8,64}$/.test(body.id) ? body.id : null
    if (!id) return this.send(res, 400, { error: 'Falta el identificador de la orden' })
    if (s.seen.has(id)) return this.send(res, s.seen.get(id)!, { ok: true, repeated: true })
    const text = typeof body?.text === 'string' ? body.text.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 300) : ''
    if (!text) return this.send(res, 400, { error: 'Orden vacía' })
    const say = await this.deps.onAsk(text, s.name)
    const code = say !== null ? 200 : 503
    s.seen.set(id, code)
    if (s.seen.size > 300) s.seen.delete(s.seen.keys().next().value!)
    this.send(res, code, say !== null ? { ok: true, say } : { error: 'El programa no está listo' })
  }

  /**
   * Voz del móvil. Normal: una orden entera (pulsar y hablar, ≤15 s). `stream`: «manos libres», trozos seguidos
   * (≤1 s cada uno) que hacen de micrófono con «Oye …»; solo un móvil a la vez (dos se mezclarían).
   */
  private async voice(req: IncomingMessage, res: ServerResponse, s: Session, stream = false, mode: VoiceMode = stream ? 'stream' : 'clip'): Promise<void> {
    if (!s.perms.project) return this.send(res, 403, { error: 'Este dispositivo no tiene permiso para esto' })
    if (!this.deps.onVoice) return this.send(res, 503, { error: 'El asistente no está disponible' })
    const now = Date.now()
    if (stream && this.streamer && this.streamer.id !== s.id && now - this.streamer.at < 3000)
      return this.send(res, 409, { error: 'Otro móvil está usando manos libres' })
    const max = stream ? 16000 * 2 : MAX_VOICE_BYTES
    const pcm = await new Promise<Buffer | null>((resolve) => {
      let size = 0
      const chunks: Buffer[] = []
      req.on('data', (c: Buffer) => {
        size += c.length
        if (size > max) {
          resolve(null)
          req.destroy()
        } else chunks.push(c)
      })
      req.on('end', () => resolve(Buffer.concat(chunks)))
      req.on('error', () => resolve(null))
    })
    // el último trozo de «pulsar y hablar» puede venir vacío (solo marca el final)
    if (!pcm || pcm.length < (mode === 'end' ? 0 : stream ? 320 : 3200) || pcm.length % 2) return this.send(res, 400, { error: 'Audio no válido' })
    if (stream) this.streamer = { id: s.id, at: now }
    const ok = this.deps.onVoice(pcm, s.name, mode)
    this.send(res, ok ? 200 : 503, ok ? { ok: true } : { error: 'Active el asistente en el ordenador' })
  }

  // ------------------------------------------------------------------------------------------ utilidades
  private json(req: IncomingMessage): Promise<Record<string, unknown> | null> {
    return new Promise((resolve) => {
      let size = 0
      const chunks: Buffer[] = []
      req.on('data', (c: Buffer) => {
        size += c.length
        if (size > 4096) {
          resolve(null)
          req.destroy()
        } else chunks.push(c)
      })
      req.on('end', () => {
        try {
          const v = JSON.parse(Buffer.concat(chunks).toString('utf8'))
          resolve(v && typeof v === 'object' ? v : null)
        } catch {
          resolve(null)
        }
      })
      req.on('error', () => resolve(null))
    })
  }

  private headers(res: ServerResponse): void {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('X-Frame-Options', 'DENY')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('Content-Security-Policy', CSP)
  }

  private send(res: ServerResponse, code: number, body: unknown): void {
    this.headers(res)
    res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
    res.end(JSON.stringify(body))
  }

  private file(res: ServerResponse, path: string, cache = false): void {
    const type = TYPES[extname(path).toLowerCase()]
    if (!type || !existsSync(path) || !statSync(path).isFile()) return this.send(res, 404, { error: 'No existe' })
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
    for (const s of this.sessions.values()) for (const r of s.streams) this.sse(r, event, data)
  }

  private ping(): void {
    // los dispositivos que llevan más de 30 minutos sin conexión tienen que volver a entrar con el PIN
    const now = Date.now()
    for (const s of [...this.sessions.values()]) if (!s.connected && now - s.lastSeen > IDLE_MS) this.kick(s.id)
    for (const s of this.sessions.values()) for (const r of s.streams) {
      try {
        r.write(': ping\n\n')
      } catch {
        /* se limpia al cerrarse */
      }
    }
  }
}
