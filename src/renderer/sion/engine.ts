/**
 * Motor de escucha de los asistentes. SOLO audio de entrada: micrófono elegido → detector «Oye …» → orden en texto.
 * No sabe nada de canciones, Biblia ni proyección (eso es del intérprete y del ejecutor).
 *
 * - El reconocimiento (Vosk, WebAssembly) corre en un Worker: no bloquea la ventana.
 * - En espera solo funciona el detector, con una gramática diminuta (no transcribe lo que se dice en el culto).
 * - La orden se reconoce solo tras «Oye …», el botón o una pregunta del asistente, con tiempo límite.
 * - Nada se graba: el audio vive en memoria lo que dura una frase y se descarta.
 */
import { isWakeCall, stripWake, wakeGrammar, wakeMinConf } from '@shared/sion/assistants'

type VoskModule = typeof import('vosk-browser')
type Model = Awaited<ReturnType<VoskModule['createModel']>>
type Recognizer = InstanceType<Model['KaldiRecognizer']>

export type EngineEvent =
  | { type: 'level'; value: number }
  | { type: 'wake' }
  | { type: 'listening' }
  | { type: 'command'; text: string }
  | { type: 'timeout' }
  | { type: 'error'; code: 'model' | 'mic-missing' | 'mic-denied' | 'mic-lost'; message: string }
  | { type: 'mic'; label: string }

const RATE = 16000
const MODEL_URL = 'gfmedia://sion/modelo-es.tar.gz'
/** Máximo de audio guardado de la frase en curso (para no perder la orden dicha de un tirón tras «Oye …»). */
const MAX_UTTER = RATE * 10
/** Tiempo para empezar a decir la orden tras «Oye …» (petición del usuario: más margen). */
const COMMAND_MS = 12000
/** Mientras se está hablando, margen extra tras la última palabra oída. */
const SPEAKING_MS = 3500

interface ResultMsg {
  result: { text?: string; partial?: string; result?: { word: string; conf: number }[] }
}

export class SionEngine {
  private vosk: VoskModule | null = null
  private model: Model | null = null
  private wakeRec: Recognizer | null = null
  private cmdRec: Recognizer | null = null
  private stream: MediaStream | null = null
  private ctx: AudioContext | null = null
  private node: ScriptProcessorNode | null = null
  private utter: Float32Array[] = []
  private utterLen = 0
  private mode: 'off' | 'wake' | 'command' | 'muted' = 'off'
  private cmdTimer: ReturnType<typeof setTimeout> | null = null
  private listeners = new Set<(e: EngineEvent) => void>()
  private wakeEnabled = true
  private sensitivity = 3
  private micId = ''
  private micLabel = ''

  on(fn: (e: EngineEvent) => void): () => void {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  private emit(e: EngineEvent): void {
    for (const fn of this.listeners) {
      try {
        fn(e)
      } catch {
        /* un oyente roto no para el motor */
      }
    }
  }

  get running(): boolean {
    return this.mode !== 'off'
  }

  configure(o: { wake: boolean; sensitivity: number }): void {
    this.wakeEnabled = o.wake
    this.sensitivity = o.sensitivity
  }

  /** Abre el micrófono elegido y empieza a esperar «Oye …». Lanza si no hay modelo o micrófono. */
  async start(micId: string, micLabel: string): Promise<void> {
    await this.stop()
    this.micId = micId
    this.micLabel = micLabel
    if (!this.model) {
      try {
        this.vosk = this.vosk ?? (await import('vosk-browser'))
        // se descarga aquí (no en el Worker de la librería) y se le pasa como blob: del mismo origen que el Worker
        const res = await fetch(MODEL_URL)
        if (!res.ok) throw new Error('modelo ' + res.status)
        const blobUrl = URL.createObjectURL(await res.blob())
        try {
          this.model = await this.vosk.createModel(blobUrl, -1)
        } finally {
          URL.revokeObjectURL(blobUrl)
        }
      } catch (e) {
        this.emit({ type: 'error', code: 'model', message: 'No se pudo cargar el modelo de voz' })
        throw e
      }
    }
    await this.openMic()
    this.newWakeRec()
    this.mode = 'wake'
  }

  /** Busca el micrófono por id y, si cambió el id (otro puerto USB), por nombre. Nunca otro distinto. */
  private async resolveMic(): Promise<string | null> {
    const devs = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput')
    const byId = devs.find((d) => d.deviceId === this.micId)
    if (byId) return byId.deviceId
    const byLabel = this.micLabel ? devs.find((d) => d.label === this.micLabel) : undefined
    return byLabel?.deviceId ?? null
  }

  private async openMic(): Promise<void> {
    if (!this.micId && !this.micLabel) {
      this.emit({ type: 'error', code: 'mic-missing', message: 'Elija el micrófono del asistente en Configuración' })
      throw new Error('sin micrófono')
    }
    const id = await this.resolveMic()
    if (!id) {
      this.emit({ type: 'error', code: 'mic-missing', message: 'El micrófono del asistente no está conectado' })
      throw new Error('micrófono no encontrado')
    }
    try {
      // Captura propia y exclusiva de esta ventana: no crea dispositivos ni rutas nuevas en Windows
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: { exact: id }, channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
    } catch (e) {
      const denied = e instanceof DOMException && e.name === 'NotAllowedError'
      this.emit({ type: 'error', code: denied ? 'mic-denied' : 'mic-missing', message: denied ? 'Windows no deja usar el micrófono' : 'No se pudo abrir el micrófono' })
      throw e
    }
    const track = this.stream.getAudioTracks()[0]
    track.onended = () => {
      if (this.mode !== 'off') this.emit({ type: 'error', code: 'mic-lost', message: 'Se ha desconectado el micrófono' })
    }
    this.emit({ type: 'mic', label: track.label })
    this.ctx = new AudioContext({ sampleRate: RATE })
    const src = this.ctx.createMediaStreamSource(this.stream)
    this.node = this.ctx.createScriptProcessor(4096, 1, 1)
    let lastLevel = 0
    this.node.onaudioprocess = (ev) => {
      const data = new Float32Array(ev.inputBuffer.getChannelData(0))
      let sum = 0
      for (let i = 0; i < data.length; i += 4) sum += data[i] * data[i]
      const level = Math.min(1, Math.sqrt(sum / (data.length / 4)) * 6)
      const now = performance.now()
      if (now - lastLevel > 60) {
        lastLevel = now
        this.emit({ type: 'level', value: level })
      }
      this.feed(data)
    }
    src.connect(this.node)
    // el nodo debe ir a un destino para funcionar; volumen 0: nunca suena nada del micrófono
    const mute = this.ctx.createGain()
    mute.gain.value = 0
    this.node.connect(mute)
    mute.connect(this.ctx.destination)
  }

  private feed(data: Float32Array): void {
    if (this.mode === 'wake' && this.wakeRec && this.wakeEnabled) {
      this.utter.push(data)
      this.utterLen += data.length
      while (this.utterLen > MAX_UTTER && this.utter.length > 1) this.utterLen -= this.utter.shift()!.length
      this.wakeRec.acceptWaveformFloat(data, RATE)
    } else if (this.mode === 'command' && this.cmdRec) {
      this.cmdRec.acceptWaveformFloat(data, RATE)
    }
  }

  private newWakeRec(): void {
    if (!this.model) return
    this.wakeRec?.remove()
    const rec = new this.model.KaldiRecognizer(RATE, JSON.stringify(wakeGrammar()))
    rec.setWords(true)
    rec.on('result', (m) => this.onWakeResult(m as unknown as ResultMsg))
    this.wakeRec = rec
  }

  private onWakeResult(m: ResultMsg): void {
    const text = m.result.text ?? ''
    const words = m.result.result ?? []
    const buffered = this.utter
    this.utter = []
    this.utterLen = 0
    if (this.mode !== 'wake' || !text || !isWakeCall(text)) return
    const head = words.slice(0, 3)
    const conf = head.length ? head.reduce((s, w) => s + w.conf, 0) / head.length : 0
    if (conf < wakeMinConf(this.sensitivity)) return
    this.emit({ type: 'wake' })
    // la orden pudo decirse de un tirón («Oye SION, pon Génesis 1:1»): se reconoce también lo ya oído
    this.listenCommand(buffered)
  }

  /** Escucha una orden sin «Oye …» (botón o respuesta a una pregunta). */
  listenCommand(buffered: Float32Array[] = []): void {
    if (!this.model || this.mode === 'off') return
    this.cmdRec?.remove()
    const rec = new this.model.KaldiRecognizer(RATE)
    rec.on('result', (m) => {
      const text = stripWake((m as unknown as ResultMsg).result.text ?? '')
      if (!text || text === '[unk]' || this.cmdRec !== rec) return // solo dijo el nombre: sigue escuchando
      this.endCommand()
      this.emit({ type: 'command', text })
    })
    // si está hablando, no se le corta: cada palabra oída da más margen
    rec.on('partialresult', (m) => {
      const p = stripWake((m as unknown as ResultMsg).result.partial ?? '')
      if (p && this.cmdRec === rec && this.mode === 'command') this.armTimeout(SPEAKING_MS)
    })
    this.cmdRec = rec
    this.mode = 'command'
    for (const chunk of buffered) rec.acceptWaveformFloat(chunk, RATE)
    this.emit({ type: 'listening' })
    this.armTimeout()
  }

  private armTimeout(ms = COMMAND_MS): void {
    if (this.cmdTimer) clearTimeout(this.cmdTimer)
    this.cmdTimer = setTimeout(() => {
      if (this.mode !== 'command') return
      this.cmdRec?.retrieveFinalResult()
      // si en 0,8 s no llega nada útil, se vuelve a esperar
      this.cmdTimer = setTimeout(() => {
        if (this.mode !== 'command') return
        this.endCommand()
        this.emit({ type: 'timeout' })
      }, 800)
    }, ms)
  }

  private endCommand(): void {
    if (this.cmdTimer) clearTimeout(this.cmdTimer)
    this.cmdTimer = null
    this.cmdRec?.remove()
    this.cmdRec = null
    if (this.mode === 'command') this.mode = 'muted'
  }

  /** Cancela la escucha de una orden. */
  cancel(): void {
    this.endCommand()
    this.resume()
  }

  /** Mientras el asistente habla, no se escucha nada (no puede activarse con su propia voz). */
  mute(): void {
    this.endCommand()
    if (this.mode !== 'off') this.mode = 'muted'
  }

  /** Vuelve a esperar «Oye …» (con un detector nuevo: lo oído antes se descarta). */
  resume(): void {
    if (this.mode === 'off') return
    this.utter = []
    this.utterLen = 0
    this.newWakeRec()
    this.mode = 'wake'
  }

  /** Suelta el micrófono y el audio. keepModel=false libera también la memoria del modelo. */
  async stop(keepModel = true): Promise<void> {
    this.mode = 'off'
    this.endCommand()
    this.mode = 'off'
    this.wakeRec?.remove()
    this.wakeRec = null
    if (this.node) this.node.onaudioprocess = null
    this.node?.disconnect()
    this.node = null
    this.stream?.getTracks().forEach((t) => t.stop())
    this.stream = null
    await this.ctx?.close().catch(() => undefined)
    this.ctx = null
    this.utter = []
    this.utterLen = 0
    if (!keepModel) {
      this.model?.terminate()
      this.model = null
    }
  }
}
