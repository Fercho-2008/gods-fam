/**
 * Conexión con OBS por obs-websocket 5 (viene con OBS 28+). Solo 127.0.0.1: nunca otro ordenador.
 * - Se conecta solo al arrancar y cada vez que OBS se abre (reintento suave cada pocos segundos, sin avisos si OBS está cerrado).
 * - Vigila: emisión cortada, grabación parada, fotogramas perdidos (mira cada 10 s solo mientras emite), OBS cerrado.
 * - Controla: escenas, transiciones, grabar y emitir. Parar lo pregunta antes SION (aquí solo se ejecuta).
 * Usa el WebSocket que ya trae Node (sin paquetes). Carga casi nula: solo eventos de escenas, transiciones y salidas.
 */
import { createHash, randomUUID } from 'node:crypto'
import { ALERT_TEXT, framesAlert, OBS_EVENTS, OBS_HOST, OBS_OFF, outputActive, type FrameSample, type ObsAction, type ObsAlert, type ObsResult, type ObsStatus } from '@shared/obs'

export interface ObsLinkDeps {
  getConfig(): { enabled: boolean; port: number }
  getPassword(): string | null
  onStatus(s: ObsStatus): void
  onAlert(a: ObsAlert): void
  log: { info(m: string): void; warn(m: string): void }
  /** Pruebas: reintento más rápido. */
  retryMs?: number
}

/** Autenticación de obs-websocket 5: base64(sha256(base64(sha256(contraseña + sal)) + reto)). */
export function obsAuth(password: string, salt: string, challenge: string): string {
  const secret = createHash('sha256').update(password + salt).digest('base64')
  return createHash('sha256').update(secret + challenge).digest('base64')
}

interface Msg {
  op: number
  d: Record<string, unknown>
}

export class ObsLink {
  private ws: WebSocket | null = null
  private status: ObsStatus = { ...OBS_OFF }
  private retry: ReturnType<typeof setTimeout> | null = null
  private poll: ReturnType<typeof setInterval> | null = null
  private pending = new Map<string, { resolve(d: Record<string, unknown>): void; reject(e: Error): void; timer: ReturnType<typeof setTimeout> }>()
  /** Paradas pedidas desde GOD'S FAM: no son «cortes». */
  private expectStop = { stream: 0, record: 0 }
  private frames: FrameSample | null = null
  private lastFramesAlert = 0
  private stopped = true

  constructor(private deps: ObsLinkDeps) {}

  get current(): ObsStatus {
    return { ...this.status, hasPassword: !!this.deps.getPassword() }
  }

  private set(patch: Partial<ObsStatus>): void {
    this.status = { ...this.status, ...patch }
    this.deps.onStatus(this.current)
  }

  /** Al arrancar y al cambiar los ajustes: conecta, reconecta o se apaga. */
  reconfigure(): void {
    this.close()
    if (!this.deps.getConfig().enabled) {
      this.stopped = true
      this.set({ ...OBS_OFF })
      return
    }
    this.stopped = false
    this.connect()
  }

  stop(): void {
    this.stopped = true
    this.close()
  }

  private close(): void {
    if (this.retry) clearTimeout(this.retry)
    this.retry = null
    this.stopPoll()
    const ws = this.ws
    this.ws = null
    if (ws) {
      ws.onclose = null
      ws.onerror = null
      ws.onmessage = null
      try {
        ws.close()
      } catch {
        /* ya cerrado */
      }
    }
    for (const p of this.pending.values()) {
      clearTimeout(p.timer)
      p.reject(new Error('OBS desconectado'))
    }
    this.pending.clear()
  }

  private later(): void {
    if (this.stopped || this.retry) return
    this.retry = setTimeout(() => {
      this.retry = null
      if (!this.stopped && !this.ws) this.connect()
    }, this.deps.retryMs ?? 5000)
  }

  private connect(): void {
    if (this.ws) return
    const { port } = this.deps.getConfig()
    if (this.status.state !== 'waiting' && this.status.state !== 'auth') this.set({ state: 'connecting', message: 'Conectando con OBS…' })
    let ws: WebSocket
    try {
      ws = new WebSocket(`ws://${OBS_HOST}:${port}`, 'obswebsocket.json')
    } catch {
      this.set({ state: 'waiting', message: 'Esperando a OBS' })
      return this.later()
    }
    this.ws = ws
    ws.onmessage = (ev) => {
      try {
        this.onMessage(JSON.parse(String(ev.data)) as Msg)
      } catch (e) {
        this.deps.log.warn(`OBS: mensaje no válido (${String(e)})`)
      }
    }
    // el WebSocket de Node, si OBS está cerrado, avisa del error pero nunca llega a «cerrado»: el error cuenta como cierre
    ws.onerror = () => setTimeout(() => this.lost(ws, 1006), 50)
    ws.onclose = (ev) => this.lost(ws, ev.code)
  }

  /** Se perdió la conexión (o no llegó a abrirse). Solo cuenta una vez por conexión. */
  private lost(ws: WebSocket, code: number): void {
    if (this.ws !== ws) return
    this.ws = null
    ws.onclose = null
    ws.onerror = null
    ws.onmessage = null
    try {
      ws.close()
    } catch {
      /* ya cerrado */
    }
    this.stopPoll()
    const authFail = code === 4009 || code === 4008
    // OBS se cerró emitiendo o grabando: se avisa una vez
    if (this.status.state === 'connected' && (this.status.streaming || this.status.recording)) this.alert('closed')
    this.set({
      state: authFail ? 'auth' : 'waiting',
      message: authFail ? (this.deps.getPassword() ? 'La contraseña de OBS no es correcta' : 'OBS pide contraseña: escríbala en Configuración') : 'Esperando a OBS (ábralo y active el servidor WebSocket)',
      streaming: false,
      recording: false,
      scene: null,
      version: null
    })
    // con la contraseña mal no se insiste cada 5 s: se espera a que la cambien (reconfigure)
    if (!authFail) this.later()
  }

  private send(op: number, d: Record<string, unknown>): void {
    this.ws?.send(JSON.stringify({ op, d }))
  }

  private onMessage(m: Msg): void {
    if (m.op === 0) {
      // Hello: si OBS pide contraseña, se responde al reto
      const auth = m.d.authentication as { challenge: string; salt: string } | undefined
      const d: Record<string, unknown> = { rpcVersion: 1, eventSubscriptions: OBS_EVENTS }
      if (auth) {
        const pass = this.deps.getPassword()
        if (!pass) {
          this.set({ state: 'auth', message: 'OBS pide contraseña: escríbala en Configuración' })
          this.close()
          return
        }
        d.authentication = obsAuth(pass, auth.salt, auth.challenge)
      }
      this.send(1, d)
      return
    }
    if (m.op === 2) return void this.onIdentified()
    if (m.op === 7) {
      const id = String(m.d.requestId ?? '')
      const p = this.pending.get(id)
      if (!p) return
      this.pending.delete(id)
      clearTimeout(p.timer)
      const st = m.d.requestStatus as { result: boolean; comment?: string; code?: number }
      if (st?.result) p.resolve((m.d.responseData as Record<string, unknown>) ?? {})
      else p.reject(new Error(st?.comment || `OBS respondió con el error ${st?.code ?? '?'}`))
      return
    }
    if (m.op === 5) this.onEvent(String(m.d.eventType), (m.d.eventData as Record<string, unknown>) ?? {})
  }

  private async onIdentified(): Promise<void> {
    this.set({ state: 'connected', message: 'Conectado' })
    this.deps.log.info('OBS: conectado')
    try {
      const [ver, stream, rec, scene] = await Promise.all([
        this.request('GetVersion'),
        this.request('GetStreamStatus'),
        this.request('GetRecordStatus'),
        this.request('GetCurrentProgramScene')
      ])
      this.set({ version: String(ver.obsVersion ?? ''), streaming: !!stream.outputActive, recording: !!rec.outputActive, scene: String(scene.currentProgramSceneName ?? scene.sceneName ?? '') || null })
      if (this.status.streaming) this.startPoll()
    } catch (e) {
      this.deps.log.warn(`OBS: no se pudo leer el estado (${String(e)})`)
    }
  }

  private onEvent(type: string, d: Record<string, unknown>): void {
    switch (type) {
      case 'CurrentProgramSceneChanged':
        this.set({ scene: String(d.sceneName ?? '') || null })
        return
      case 'StreamStateChanged': {
        const st = String(d.outputState ?? '')
        if (st === 'OBS_WEBSOCKET_OUTPUT_RECONNECTING') return this.alert('stream-reconnecting')
        const on = outputActive(st, d.outputActive as boolean | undefined)
        if (st === 'OBS_WEBSOCKET_OUTPUT_STARTING' || st === 'OBS_WEBSOCKET_OUTPUT_STOPPING') return
        if (!on && this.status.streaming) {
          if (this.expectStop.stream > Date.now()) this.expectStop.stream = 0
          else this.alert('stream-lost')
        }
        this.set({ streaming: on })
        if (on) this.startPoll()
        else this.stopPoll()
        return
      }
      case 'RecordStateChanged': {
        const st = String(d.outputState ?? '')
        if (st === 'OBS_WEBSOCKET_OUTPUT_STARTING' || st === 'OBS_WEBSOCKET_OUTPUT_STOPPING' || st === 'OBS_WEBSOCKET_OUTPUT_PAUSED' || st === 'OBS_WEBSOCKET_OUTPUT_RESUMED') return
        const on = outputActive(st, d.outputActive as boolean | undefined)
        if (!on && this.status.recording) {
          if (this.expectStop.record > Date.now()) this.expectStop.record = 0
          else this.alert('record-stopped')
        }
        this.set({ recording: on })
        return
      }
      case 'ExitStarted':
        if (this.status.streaming || this.status.recording) this.alert('closed')
        this.set({ streaming: false, recording: false })
        return
    }
  }

  private alert(kind: ObsAlert['kind']): void {
    this.deps.log.warn(`OBS: ${ALERT_TEXT[kind]}`)
    this.deps.onAlert({ kind, text: ALERT_TEXT[kind] })
  }

  /** Fotogramas perdidos: solo mientras emite, cada 10 s. */
  private startPoll(): void {
    if (this.poll) return
    this.frames = null
    this.poll = setInterval(() => {
      this.request('GetStreamStatus')
        .then((s) => {
          const cur: FrameSample = { at: Date.now(), skipped: Number(s.outputSkippedFrames ?? 0), total: Number(s.outputTotalFrames ?? 0) }
          if (framesAlert(this.frames, cur, this.lastFramesAlert)) {
            this.lastFramesAlert = cur.at
            this.alert('frames')
          }
          this.frames = cur
        })
        .catch(() => {})
    }, 10000)
  }

  private stopPoll(): void {
    if (this.poll) clearInterval(this.poll)
    this.poll = null
    this.frames = null
  }

  request(requestType: string, requestData?: Record<string, unknown>): Promise<Record<string, unknown>> {
    if (!this.ws || this.status.state !== 'connected') return Promise.reject(new Error('OBS no está conectado'))
    const requestId = randomUUID()
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(requestId)
        reject(new Error('OBS no responde'))
      }, 5000)
      this.pending.set(requestId, { resolve, reject, timer })
      this.send(6, { requestType, requestId, ...(requestData ? { requestData } : {}) })
    })
  }

  /** Órdenes de la lista cerrada (las pide SION o la interfaz). */
  async run(a: ObsAction): Promise<ObsResult> {
    if (this.status.state !== 'connected') return { ok: false, message: this.status.state === 'off' ? 'La conexión con OBS está desactivada en Configuración.' : 'OBS no está conectado.' }
    try {
      switch (a.type) {
        case 'scenes': {
          const r = await this.request('GetSceneList')
          // OBS las da de abajo arriba
          const items = ((r.scenes as { sceneName: string }[]) ?? []).map((s) => s.sceneName).reverse()
          return { ok: true, message: '', items, current: String(r.currentProgramSceneName ?? '') || null }
        }
        case 'setScene':
          await this.request('SetCurrentProgramScene', { sceneName: a.name })
          return { ok: true, message: `Escena: ${a.name}.` }
        case 'transitions': {
          const r = await this.request('GetSceneTransitionList')
          const items = ((r.transitions as { transitionName: string }[]) ?? []).map((t) => t.transitionName)
          return { ok: true, message: '', items, current: String(r.currentSceneTransitionName ?? '') || null }
        }
        case 'setTransition':
          if (a.name) await this.request('SetCurrentSceneTransition', { transitionName: a.name })
          if (a.ms) await this.request('SetCurrentSceneTransitionDuration', { transitionDuration: Math.max(50, Math.min(20000, Math.round(a.ms))) })
          return { ok: true, message: 'Transición cambiada.' }
        case 'record':
          if (a.on === this.status.recording) return { ok: true, message: a.on ? 'OBS ya está grabando.' : 'OBS no está grabando.' }
          if (!a.on) this.expectStop.record = Date.now() + 15000
          await this.request(a.on ? 'StartRecord' : 'StopRecord')
          return { ok: true, message: a.on ? 'Grabación empezada.' : 'Grabación parada.' }
        case 'stream':
          if (a.on === this.status.streaming) return { ok: true, message: a.on ? 'OBS ya está emitiendo.' : 'OBS no está emitiendo.' }
          if (!a.on) this.expectStop.stream = Date.now() + 15000
          await this.request(a.on ? 'StartStream' : 'StopStream')
          return { ok: true, message: a.on ? 'Emisión empezada.' : 'Emisión parada.' }
      }
    } catch (e) {
      return { ok: false, message: `OBS: ${e instanceof Error ? e.message : String(e)}` }
    }
  }
}
