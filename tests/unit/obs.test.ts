/**
 * OBS: la conexión de GOD'S FAM contra un OBS falso (servidor WebSocket mínimo escrito aquí, sin paquetes) que habla
 * obs-websocket 5: contraseña con reto, eventos de emisión/grabación/escena y peticiones.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { createHash, randomBytes } from 'node:crypto'
import { createServer, type Server } from 'node:http'
import type { Socket } from 'node:net'
import { ObsLink, obsAuth } from '../../src/main/obs/link'
import { framesAlert, type ObsAlert, type ObsStatus } from '../../src/shared/obs'

/** Servidor WebSocket mínimo (solo texto, sin fragmentar): lo justo para hacer de OBS. */
class FakeObs {
  server: Server
  sock: Socket | null = null
  port = 0
  requests: { type: string; data?: Record<string, unknown> }[] = []
  state = { streaming: false, recording: false, scene: 'Cámara 1' }
  scenes = ['Cámara 1', 'Cámara 2', 'Pantalla']
  salt = 'sal123'
  challenge = 'reto456'
  private buf = Buffer.alloc(0)

  constructor(public password: string | null) {
    this.server = createServer()
    this.server.on('upgrade', (req, sock: Socket) => {
      const key = String(req.headers['sec-websocket-key'])
      const accept = createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')
      sock.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\nSec-WebSocket-Protocol: obswebsocket.json\r\n\r\n`)
      this.sock = sock
      this.buf = Buffer.alloc(0)
      sock.on('data', (d: Buffer) => this.onData(d))
      sock.on('error', () => {})
      this.send({ op: 0, d: { obsWebSocketVersion: '5.5.0', rpcVersion: 1, ...(this.password ? { authentication: { challenge: this.challenge, salt: this.salt } } : {}) } })
    })
  }

  listen(): Promise<number> {
    return new Promise((r) => this.server.listen(0, '127.0.0.1', () => r((this.port = (this.server.address() as { port: number }).port))))
  }

  close(): Promise<void> {
    this.sock?.destroy()
    return new Promise((r) => this.server.close(() => r()))
  }

  send(o: unknown): void {
    const p = Buffer.from(JSON.stringify(o))
    const head = p.length < 126 ? Buffer.from([0x81, p.length]) : Buffer.from([0x81, 126, p.length >> 8, p.length & 255])
    this.sock?.write(Buffer.concat([head, p]))
  }

  closeWith(code: number): void {
    this.sock?.write(Buffer.from([0x88, 2, code >> 8, code & 255]))
    this.sock?.end()
  }

  event(eventType: string, eventData: Record<string, unknown>): void {
    this.send({ op: 5, d: { eventType, eventIntent: 64, eventData } })
  }

  private onData(d: Buffer): void {
    this.buf = Buffer.concat([this.buf, d])
    while (this.buf.length >= 2) {
      const op = this.buf[0] & 15
      let len = this.buf[1] & 127
      let off = 2
      if (len === 126) {
        len = this.buf.readUInt16BE(2)
        off = 4
      }
      if (this.buf.length < off + 4 + len) return
      const mask = this.buf.subarray(off, off + 4)
      const data = Buffer.from(this.buf.subarray(off + 4, off + 4 + len)).map((b, i) => b ^ mask[i % 4])
      this.buf = this.buf.subarray(off + 4 + len)
      if (op === 8) return void this.sock?.end()
      if (op === 1) this.onMsg(JSON.parse(data.toString()))
    }
  }

  private onMsg(m: { op: number; d: Record<string, unknown> }): void {
    if (m.op === 1) {
      if (this.password && m.d.authentication !== obsAuth(this.password, this.salt, this.challenge)) return this.closeWith(4009)
      return this.send({ op: 2, d: { negotiatedRpcVersion: 1 } })
    }
    if (m.op !== 6) return
    const type = String(m.d.requestType)
    const data = m.d.requestData as Record<string, unknown> | undefined
    this.requests.push({ type, data })
    const ok = (responseData: Record<string, unknown> = {}): void => this.send({ op: 7, d: { requestType: type, requestId: m.d.requestId, requestStatus: { result: true, code: 100 }, responseData } })
    switch (type) {
      case 'GetVersion':
        return ok({ obsVersion: '30.2.0' })
      case 'GetStreamStatus':
        return ok({ outputActive: this.state.streaming, outputSkippedFrames: 0, outputTotalFrames: 0 })
      case 'GetRecordStatus':
        return ok({ outputActive: this.state.recording })
      case 'GetCurrentProgramScene':
        return ok({ currentProgramSceneName: this.state.scene })
      case 'GetSceneList':
        return ok({ currentProgramSceneName: this.state.scene, scenes: [...this.scenes].reverse().map((sceneName, i) => ({ sceneName, sceneIndex: i })) })
      case 'SetCurrentProgramScene':
        this.state.scene = String(data?.sceneName)
        ok()
        return this.event('CurrentProgramSceneChanged', { sceneName: this.state.scene })
      case 'StopStream':
        this.state.streaming = false
        ok()
        return this.event('StreamStateChanged', { outputActive: false, outputState: 'OBS_WEBSOCKET_OUTPUT_STOPPED' })
      default:
        return ok()
    }
  }
}

const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))
async function until(f: () => boolean, ms = 3000): Promise<void> {
  const end = Date.now() + ms
  while (!f()) {
    if (Date.now() > end) throw new Error('tiempo agotado')
    await wait(20)
  }
}

let obs: FakeObs | null = null
let link: ObsLink | null = null
afterEach(async () => {
  link?.stop()
  await obs?.close()
  obs = link = null
})

function connect(cfgPass: string | null): { statuses: ObsStatus[]; alerts: ObsAlert[] } {
  const statuses: ObsStatus[] = []
  const alerts: ObsAlert[] = []
  link = new ObsLink({
    getConfig: () => ({ enabled: true, port: obs!.port }),
    getPassword: () => cfgPass,
    onStatus: (s) => statuses.push(s),
    onAlert: (a) => alerts.push(a),
    log: { info: () => {}, warn: () => {} },
    retryMs: 100
  })
  link.reconfigure()
  return { statuses, alerts }
}

describe('OBS (obs-websocket 5)', () => {
  it('se conecta con contraseña y lee el estado', async () => {
    obs = new FakeObs('secreto')
    await obs.listen()
    obs.state.recording = true
    const { statuses } = connect('secreto')
    await until(() => statuses.at(-1)?.scene === 'Cámara 1')
    expect(link!.current).toMatchObject({ state: 'connected', version: '30.2.0', recording: true, streaming: false, scene: 'Cámara 1', hasPassword: true })
  })

  it('contraseña mal: lo dice y no insiste', async () => {
    obs = new FakeObs('secreto')
    await obs.listen()
    const { statuses } = connect('otra')
    await until(() => statuses.at(-1)?.state === 'auth')
    expect(statuses.at(-1)?.message).toMatch(/no es correcta/)
  })

  it('OBS cerrado: espera y se conecta solo cuando se abre', async () => {
    obs = new FakeObs(null)
    await obs.listen()
    const port = obs.port
    await obs.close()
    obs = null
    const statuses: ObsStatus[] = []
    link = new ObsLink({ getConfig: () => ({ enabled: true, port }), getPassword: () => null, onStatus: (s) => statuses.push(s), onAlert: () => {}, log: { info: () => {}, warn: () => {} }, retryMs: 100 })
    link.reconfigure()
    // en Windows, conectar a un puerto cerrado tarda ~2 s en fallar
    await until(() => statuses.at(-1)?.state === 'waiting', 8000).catch(() => { throw new Error('ESTADOS ' + JSON.stringify(statuses.map((s) => s.state + ':' + s.message))) })
    obs = new FakeObs(null)
    await new Promise<void>((r) => obs!.server.listen(port, '127.0.0.1', () => r()))
    obs.port = port
    await until(() => link!.current.state === 'connected', 8000)
  }, 20000)

  it('escenas por nombre, y parar la emisión pedida no es un «corte»', async () => {
    obs = new FakeObs(null)
    await obs.listen()
    obs.state.streaming = true
    const { alerts } = connect(null)
    await until(() => link!.current.streaming)
    const list = await link!.run({ type: 'scenes' })
    expect(list.items).toEqual(['Cámara 1', 'Cámara 2', 'Pantalla'])
    expect((await link!.run({ type: 'setScene', name: 'Cámara 2' })).ok).toBe(true)
    await until(() => link!.current.scene === 'Cámara 2')
    expect((await link!.run({ type: 'stream', on: false })).message).toBe('Emisión parada.')
    await until(() => !link!.current.streaming)
    expect(alerts).toEqual([])
  })

  it('avisa si la emisión se corta, la grabación se para u OBS se cierra', async () => {
    obs = new FakeObs(null)
    await obs.listen()
    obs.state.streaming = true
    obs.state.recording = true
    const { alerts } = connect(null)
    await until(() => link!.current.recording)
    obs.event('StreamStateChanged', { outputActive: false, outputState: 'OBS_WEBSOCKET_OUTPUT_RECONNECTING' })
    obs.event('StreamStateChanged', { outputActive: false, outputState: 'OBS_WEBSOCKET_OUTPUT_STOPPED' })
    obs.event('RecordStateChanged', { outputActive: false, outputState: 'OBS_WEBSOCKET_OUTPUT_STOPPED' })
    await until(() => alerts.length === 3)
    expect(alerts.map((a) => a.kind)).toEqual(['stream-reconnecting', 'stream-lost', 'record-stopped'])
    obs.event('RecordStateChanged', { outputActive: true, outputState: 'OBS_WEBSOCKET_OUTPUT_STARTED' })
    await until(() => link!.current.recording)
    obs.sock?.destroy()
    await until(() => alerts.length === 4)
    expect(alerts[3].kind).toBe('closed')
  })

  it('fotogramas perdidos: solo si son muchos y no más de un aviso cada 2 minutos', () => {
    const a = { at: 0, skipped: 0, total: 1000 }
    expect(framesAlert(a, { at: 10000, skipped: 10, total: 1300 }, -1e9)).toBe(false)
    expect(framesAlert(a, { at: 10000, skipped: 60, total: 1300 }, -1e9)).toBe(true)
    expect(framesAlert(a, { at: 10000, skipped: 60, total: 1300 }, 0)).toBe(false)
    expect(framesAlert(null, { at: 10000, skipped: 60, total: 1300 }, -1e9)).toBe(false)
  })

  it('autenticación como la documenta obs-websocket', () => {
    const secret = createHash('sha256').update('pw' + 's').digest('base64')
    expect(obsAuth('pw', 's', 'c')).toBe(createHash('sha256').update(secret + 'c').digest('base64'))
    expect(randomBytes(1).length).toBe(1)
  })
})
