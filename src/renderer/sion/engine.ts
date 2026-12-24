/**
 * Motor de escucha de los asistentes. SOLO audio de entrada: micrófono elegido → detector «Oye …» → orden en texto.
 * No sabe nada de canciones, Biblia ni proyección (eso es del intérprete y del ejecutor).
 *
 * - El reconocimiento (Vosk, WebAssembly) corre en un Worker: no bloquea la ventana.
 * - En espera solo funciona el detector, con una gramática diminuta (no transcribe lo que se dice en el culto).
 * - La orden se reconoce solo tras «Oye …», el botón o una pregunta del asistente, con tiempo límite.
 * - Nada se graba: el audio vive en memoria lo que dura una frase y se descarta.
 */
import { isWakeCall, stripWake, stripWakeLoose, wakeGrammar, wakeMinConf } from '@shared/sion/assistants'
import { interpret, textAgreement } from '@shared/sion/interpret'
import { isCompleteOrder } from '@shared/sion/ears'

type VoskModule = typeof import('vosk-browser')
type Model = Awaited<ReturnType<VoskModule['createModel']>>
type Recognizer = InstanceType<Model['KaldiRecognizer']>

export type EngineEvent =
  | { type: 'level'; value: number }
  | { type: 'wake' }
  | { type: 'listening' }
  /** audio = la frase en PCM 16 bits (para los oídos mejorados, que la vuelven a escuchar con Whisper) */
  | { type: 'command'; text: string; audio?: Uint8Array }
  | { type: 'timeout' }
  | { type: 'error'; code: 'model' | 'mic-missing' | 'mic-denied' | 'mic-lost'; message: string }
  | { type: 'mic'; label: string }

const RATE = 16000
const MODEL_URL = 'gfmedia://sion/modelo-es.tar.gz'
/** Máximo de audio guardado de la frase en curso (para no perder la orden dicha de un tirón tras «Oye …»). */
const MAX_UTTER = RATE * 10
/** Orden completa oída: tiempo sin cambios antes de hacerla (sin esperar al silencio). */
const EARLY_MS = 500
/** Tiempo para empezar a decir la orden tras «Oye …» (petición del usuario: más margen). */
const COMMAND_MS = 12000
/** Mientras se está hablando, margen extra tras la última palabra oída. */
const SPEAKING_MS = 3500
/** Máximo de audio de una orden que se guarda para los oídos mejorados (en memoria; nunca se graba en disco). */
const MAX_CMD_AUDIO = RATE * 30

/** Trozos de audio → PCM 16 bits (lo que entiende whisper-server). */
function toPcm16(chunks: Float32Array[]): Uint8Array {
  const n = chunks.reduce((a, c) => a + c.length, 0)
  const out = new Uint8Array(n * 2)
  const v = new DataView(out.buffer)
  let o = 0
  for (const c of chunks)
    for (let i = 0; i < c.length; i++, o += 2) v.setInt16(o, Math.max(-1, Math.min(1, c[i])) * 32767, true)
  return out
}

/** Trozo suelto que no es una orden (1–2 palabras sin sentido): se ignora y se sigue escuchando la orden. */
const isScrap = (text: string): boolean => text.split(' ').length <= 2 && interpret(text).kind === 'unknown'

interface ResultMsg {
  result: { text?: string; partial?: string; result?: { word: string; conf: number }[] }
}

export class SionEngine {
  private vosk: VoskModule | null = null
  private model: Model | null = null
  private wakeRec: Recognizer | null = null
  private cmdRec: Recognizer | null = null
  /** Reconocedor guiado por el vocabulario de GOD'S FAM (órdenes, números, libros, nombres reales). */
  private guideRec: Recognizer | null = null
  /** La escucha actual es la respuesta a una pregunta (o el botón), no lo que sigue a «Oye …». */
  private cmdAnswer = false
  private vocab: string[] = []
  private heard: { free?: string; guide?: string; guideOk?: boolean; guideConf?: number } = {}
  private decideTimer: ReturnType<typeof setTimeout> | null = null
  private stream: MediaStream | null = null
  private ctx: AudioContext | null = null
  private node: ScriptProcessorNode | null = null
  private utter: Float32Array[] = []
  private utterLen = 0
  /** Audio de la orden en curso (desde «Oye …»), para los oídos mejorados. */
  private cmdAudio: Float32Array[] = []
  private cmdAudioLen = 0
  private mode: 'off' | 'wake' | 'command' | 'muted' = 'off'
  private cmdTimer: ReturnType<typeof setTimeout> | null = null
  private earlyTimer: ReturnType<typeof setTimeout> | null = null
  private lastPartial = ''
  private listeners = new Set<(e: EngineEvent) => void>()
  private wakeEnabled = true
  private sensitivity = 3
  private micId = ''
  private micLabel = ''
  /** Hasta cuándo manda el micrófono del móvil («manos libres»). */
  private phoneUntil = 0
  /** La orden en curso viene del móvil (pulsar y hablar): el micrófono del ordenador no cuenta hasta volver a la espera. */
  private phoneOwned = false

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
        // 404 = falta el archivo (copia sin el modelo): se arregla abriendo el programa una vez con Internet
        const missing = e instanceof Error && e.message === 'modelo 404'
        this.emit({ type: 'error', code: 'model', message: missing ? 'Falta el modelo de voz: abra el programa una vez con Internet' : 'No se pudo cargar el modelo de voz' })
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
      // escuchando al móvil: ni el volumen ni el sonido del ordenador (la esfera se mueve con la voz del móvil)
      if (this.phoneOwned && this.mode !== 'wake') return
      if (now - lastLevel > 60) {
        lastLevel = now
        this.emit({ type: 'level', value: level })
      }
      // con un móvil en «manos libres», manda el móvil (dos micrófonos a la vez estropearían el reconocimiento)
      if (now < this.phoneUntil) return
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
      this.keepCmd(data)
      this.cmdRec.acceptWaveformFloat(data, RATE)
      this.guideRec?.acceptWaveformFloat(data, RATE)
    }
  }

  private keepCmd(data: Float32Array): void {
    if (this.cmdAudioLen >= MAX_CMD_AUDIO) return
    this.cmdAudio.push(data)
    this.cmdAudioLen += data.length
  }

  private newWakeRec(): void {
    if (!this.model) return
    this.wakeRec?.remove()
    const rec = new this.model.KaldiRecognizer(RATE, JSON.stringify(wakeGrammar()))
    rec.setWords(true)
    rec.on('result', (m) => this.onWakeResult(m as unknown as ResultMsg))
    // activación rápida: en cuanto «Oye …» aparece en lo parcial, ya escucha la orden
    // (no espera a que termine la frase; lo dicho a continuación es la orden). Con exigencia alta, solo al final.
    let last = ''
    let hits = 0
    rec.on('partialresult', (m) => {
      if (this.mode !== 'wake' || this.wakeRec !== rec || this.sensitivity >= 4) return
      // solo el principio («oye sión»): lo que va detrás cambia en cada trozo y no debe reiniciar la cuenta
      const p = ((m as unknown as ResultMsg).result.partial ?? '').split(' ').filter((w) => w && w !== '[unk]').join(' ')
      if (!p || !isWakeCall(p)) {
        last = ''
        hits = 0
        return
      }
      const rest = stripWake(p)
      const key = rest ? p.slice(0, p.length - rest.length).trim() : p
      hits = key === last ? hits + 1 : 1
      last = key
      if (hits >= (this.sensitivity <= 3 ? 1 : 2)) this.fireWake()
    })
    this.wakeRec = rec
  }

  /**
   * Orden hablada desde el móvil (pulsar y hablar en GOD'S FAM SUNDAY): ya es la orden, sin «Oye …».
   * Se reconoce con los mismos dos reconocedores que el micrófono del ordenador. Si el asistente está hablando, se ignora.
   */
  phone(bytes: Uint8Array): void {
    if (!this.model || this.mode === 'off' || this.mode === 'muted') return
    const n = bytes.length >> 1
    const view = new DataView(bytes.buffer, bytes.byteOffset, n * 2)
    const pcm = new Float32Array(n)
    for (let i = 0; i < n; i++) pcm[i] = view.getInt16(i * 2, true) / 32768
    // silencio al final: así el reconocedor sabe que la frase ha terminado sin esperar al micrófono
    const tail = new Float32Array(RATE)
    this.phoneOwned = true
    if (this.mode === 'command') {
      this.keepCmd(pcm)
      for (const d of [pcm, tail]) {
        this.cmdRec?.acceptWaveformFloat(d, RATE)
        this.guideRec?.acceptWaveformFloat(d, RATE)
      }
      return
    }
    this.utter = []
    this.utterLen = 0
    this.emit({ type: 'wake' })
    this.listenCommand([pcm, tail])
  }

  /**
   * «Manos libres» desde el móvil: trozos seguidos de audio (PCM 16 bits, 16 kHz) que hacen de micrófono,
   * con «Oye …» incluido. Mientras llegan, el micrófono del ordenador se ignora.
   */
  phoneStream(bytes: Uint8Array): void {
    if (!this.model || this.mode === 'off') return
    const n = bytes.length >> 1
    const view = new DataView(bytes.buffer, bytes.byteOffset, n * 2)
    const pcm = new Float32Array(n)
    let sum = 0
    for (let i = 0; i < n; i++) {
      pcm[i] = view.getInt16(i * 2, true) / 32768
      sum += pcm[i] * pcm[i]
    }
    this.phoneUntil = performance.now() + 1500
    this.emit({ type: 'level', value: Math.min(1, Math.sqrt(sum / Math.max(1, n)) * 6) })
    this.feed(pcm)
  }

  /**
   * «Pulsar y hablar» del móvil enviado EN DIRECTO (trozos de 250 ms mientras se mantiene pulsado). Al empezar, el
   * asistente se pone a escuchar SOLO al móvil; al soltar se añade un segundo de silencio para cerrar la frase.
   */
  phoneTalk(bytes: Uint8Array, part: 'start' | 'more' | 'end'): void {
    if (!this.model || this.mode === 'off') return
    const n = bytes.length >> 1
    const view = new DataView(bytes.buffer, bytes.byteOffset, n * 2)
    const pcm = new Float32Array(n)
    let sum = 0
    for (let i = 0; i < n; i++) {
      pcm[i] = view.getInt16(i * 2, true) / 32768
      sum += pcm[i] * pcm[i]
    }
    if (n) this.emit({ type: 'level', value: Math.min(1, Math.sqrt(sum / n) * 6) })
    // al pulsar en el móvil, el móvil manda: si el ordenador estaba escuchando algo por su micrófono, se descarta y empieza de cero
    if (part === 'start' && (this.mode !== 'command' || !this.phoneOwned)) {
      this.phoneOwned = true
      this.utter = []
      this.utterLen = 0
      this.emit({ type: 'wake' })
      this.listenCommand(n ? [pcm] : [])
    } else if (this.mode === 'command') {
      this.phoneOwned = true
      if (n) {
        this.keepCmd(pcm)
        this.cmdRec?.acceptWaveformFloat(pcm, RATE)
        this.guideRec?.acceptWaveformFloat(pcm, RATE)
      }
      // mientras se mantiene pulsado no se corta por tiempo
      if (part !== 'end') this.armTimeout()
    } else return
    if (part === 'end') {
      const tail = new Float32Array(RATE)
      this.cmdRec?.acceptWaveformFloat(tail, RATE)
      this.guideRec?.acceptWaveformFloat(tail, RATE)
      this.armTimeout(2500)
    }
  }

  /** La escucha la pide el ordenador (botón «Hablar», Esc): vuelve a contar su micrófono. */
  fromPc(): void {
    this.phoneOwned = false
  }

  private fireWake(): void {
    this.phoneOwned = false
    const buffered = this.utter
    this.utter = []
    this.utterLen = 0
    this.emit({ type: 'wake' })
    this.listenCommand(buffered)
  }

  private onWakeResult(m: ResultMsg): void {
    const text = m.result.text ?? ''
    const words = m.result.result ?? []
    const buffered = this.utter
    this.utter = []
    this.utterLen = 0
    if (this.mode !== 'wake' || !text || !isWakeCall(text)) return
    // confianza solo de «oye» + el nombre (lo que se dijo después no cuenta: «oye sion pasa a blanco»)
    const head: { word: string; conf: number }[] = []
    for (const w of words) {
      if (w.word === '[unk]' || head.length >= 3) break
      head.push(w)
    }
    const conf = head.length ? head.reduce((s, w) => s + w.conf, 0) / head.length : 0
    if (conf < wakeMinConf(this.sensitivity)) return
    this.phoneOwned = false
    this.emit({ type: 'wake' })
    // la orden pudo decirse de un tirón («Oye SION, pon Génesis 1:1»): se reconoce también lo ya oído
    this.listenCommand(buffered)
  }

  /** Palabras que se esperan en las órdenes (las manda el controlador con los nombres reales del programa). */
  setVocab(words: string[]): void {
    this.vocab = words
  }

  /** Escucha una orden sin «Oye …» (botón o respuesta a una pregunta). Dos reconocedores a la vez: libre y guiado. */
  listenCommand(buffered: Float32Array[] = [], answer = false): void {
    if (!this.model || this.mode === 'off') return
    // respuesta a una pregunta o botón: un título suelto («Sublime gracia», «ninguna») es la respuesta, no un resto de «Oye …»
    this.cmdAnswer = answer
    this.cmdRec?.remove()
    this.guideRec?.remove()
    this.guideRec = null
    this.heard = {}
    const rec = new this.model.KaldiRecognizer(RATE)
    rec.on('result', (m) => {
      const text = stripWakeLoose((m as unknown as ResultMsg).result.text ?? '')
      if (!text || text === '[unk]' || this.cmdRec !== rec) return // solo dijo el nombre: sigue escuchando
      // tras «Oye SION» y una pausita, el nombre mal oído llega como frase suelta («oyes cien»): no es la orden, se sigue escuchando
      if (!this.cmdAnswer && isScrap(text)) return
      this.heard.free = text
      this.decide()
    })
    if (this.vocab.length) {
      try {
        const g = new this.model.KaldiRecognizer(RATE, JSON.stringify([...this.vocab, '[unk]']))
        g.setWords(true)
        g.on('result', (m) => {
          const r = (m as unknown as ResultMsg).result
          const words = (r.result ?? []).filter((w) => w.word !== '[unk]')
          const all = r.result?.length ?? 0
          const text = stripWakeLoose(words.map((w) => w.word).join(' '))
          if (!text || this.guideRec !== g || (!this.cmdAnswer && isScrap(text))) return
          const conf = words.reduce((s, w) => s + w.conf, 0) / words.length
          // fiable: confianza alta, casi sin palabras desconocidas, y forma una orden que se entiende
          this.heard.guide = text
          this.heard.guideConf = conf
          this.heard.guideOk = conf >= 0.62 && words.length >= all * 0.7 && interpret(text).kind !== 'unknown'
          this.decide()
        })
        this.guideRec = g
        for (const chunk of buffered) g.acceptWaveformFloat(chunk, RATE)
      } catch {
        this.guideRec = null // sin guía: sigue con el libre
      }
    }
    // si está hablando, no se le corta: cada palabra oída da más margen
    rec.on('partialresult', (m) => {
      const p = stripWakeLoose((m as unknown as ResultMsg).result.partial ?? '')
      if (!p || this.cmdRec !== rec || this.mode !== 'command') return
      this.armTimeout(SPEAKING_MS)
      // orden ya completa («proyecta Juan 3:16», «siguiente», «pantalla en negro»): si en medio segundo no cambia,
      // se hace al momento, sin esperar a que se calle ni juntarla con lo que diga después
      if (p === this.lastPartial) return
      this.lastPartial = p
      if (this.earlyTimer) clearTimeout(this.earlyTimer)
      this.earlyTimer = null
      if (!isCompleteOrder(interpret(p))) return
      this.earlyTimer = setTimeout(() => {
        this.earlyTimer = null
        if (this.cmdRec !== rec || this.mode !== 'command' || this.lastPartial !== p) return
        rec.retrieveFinalResult()
        this.guideRec?.retrieveFinalResult()
      }, EARLY_MS)
    })
    this.cmdRec = rec
    this.mode = 'command'
    this.cmdAudio = []
    this.cmdAudioLen = 0
    for (const chunk of buffered) this.keepCmd(chunk)
    for (const chunk of buffered) rec.acceptWaveformFloat(chunk, RATE)
    this.emit({ type: 'listening' })
    this.armTimeout()
  }

  private armTimeout(ms = COMMAND_MS): void {
    if (this.cmdTimer) clearTimeout(this.cmdTimer)
    this.cmdTimer = setTimeout(() => {
      if (this.mode !== 'command') return
      this.cmdRec?.retrieveFinalResult()
      this.guideRec?.retrieveFinalResult()
      // si en 0,8 s no llega nada útil, se vuelve a esperar
      this.cmdTimer = setTimeout(() => {
        if (this.mode !== 'command') return
        this.endCommand()
        this.emit({ type: 'timeout' })
      }, 800)
    }, ms)
  }

  /** Elige el texto: el guiado si es fiable; si no, el libre. Espera un poco al otro si solo llegó uno. */
  private decide(): void {
    const h = this.heard
    const finish = (text: string): void => {
      if (this.decideTimer) clearTimeout(this.decideTimer)
      this.decideTimer = null
      const audio = this.cmdAudioLen ? toPcm16(this.cmdAudio) : undefined
      this.endCommand()
      this.emit({ type: 'command', text, audio })
    }
    // con los dos: el guiado solo gana si es fiable Y dice básicamente lo mismo que el libre
    // (si no, el guiado ha forzado palabras de órdenes sobre algo que no era una orden)
    if (h.guide !== undefined && h.free !== undefined) return finish(h.guideOk && textAgreement(h.guide, h.free) >= 0.5 ? h.guide : h.free)
    if (h.free !== undefined && !this.guideRec) return finish(h.free)
    if (this.decideTimer) return
    this.decideTimer = setTimeout(() => {
      this.decideTimer = null
      if (this.mode !== 'command') return
      const x = this.heard
      if (x.free) finish(x.free)
      else if (x.guide && x.guideOk && (x.guideConf ?? 0) >= 0.8) finish(x.guide) // solo el guiado, y muy seguro
    }, 900)
  }

  private endCommand(): void {
    if (this.cmdTimer) clearTimeout(this.cmdTimer)
    this.cmdTimer = null
    if (this.earlyTimer) clearTimeout(this.earlyTimer)
    this.earlyTimer = null
    this.lastPartial = ''
    if (this.decideTimer) clearTimeout(this.decideTimer)
    this.decideTimer = null
    this.cmdRec?.remove()
    this.cmdRec = null
    this.guideRec?.remove()
    this.guideRec = null
    this.cmdAudio = []
    this.cmdAudioLen = 0
    if (this.mode === 'command') this.mode = 'muted'
  }

  /** Cancela la escucha de una orden. */
  cancel(): void {
    this.phoneOwned = false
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
    // phoneOwned se conserva: si la conversación venía del móvil, la pregunta siguiente («¿Lo proyecto?») también se le contesta desde el móvil.
    // Solo cuenta fuera de la espera: un «Oye …» al ordenador (o su botón «Hablar») lo devuelve al micrófono del ordenador.
    if (this.mode === 'off') return
    this.utter = []
    this.utterLen = 0
    this.newWakeRec()
    this.mode = 'wake'
  }

  /** Suelta el micrófono y el audio. keepModel=false libera también la memoria del modelo. */
  async stop(keepModel = true): Promise<void> {
    this.phoneOwned = false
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
