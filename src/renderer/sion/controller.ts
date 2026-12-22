/**
 * Controlador del asistente: une las piezas sin mezclarlas.
 *   motor (oír) → intérprete (entender) → ejecutor (hacer) → altavoz (responder por los cascos) → espera
 * Estados: desactivado · en espera · activándose · escuchando · procesando · ejecutando · respondiendo · error.
 * Un fallo aquí nunca para GOD'S FAM: se muestra en la esfera y en el icono, y la proyección sigue.
 */
import type { Settings } from '@shared/types'
import { ASSISTANTS } from '@shared/sion/assistants'
import { interpret } from '@shared/sion/interpret'
import { RemoteEngine } from './remoteEngine'
import { execute, resetMemory } from './executor'
import { speak, SpeakerMissing, stopSpeaking } from './speaker'
import { getSion, setSion } from './store'

/** Pausa entre órdenes (evita encadenar frases y que la cola de su propia voz lo reactive). */
const COOLDOWN_MS = 700

type SionSettings = Settings['sion']

class Controller {
  private engine = new RemoteEngine()
  private cfg: SionSettings | null = null
  private settings: Settings | null = null
  private onDisable: (() => void) | null = null
  private busy = false
  private starting: Promise<void> | null = null
  /** Veces seguidas sin oír o sin entender la orden: la primera pide repetir; la segunda lo deja. */
  private misses = 0
  /** Restos cortos ignorados en esta escucha (el «Oye SION» suelto, un ruido): se sigue esperando la orden. */
  private scraps = 0

  constructor() {
    this.engine.on((e) => {
      if (e.type === 'level') {
        if (getSion().status === 'listening' || getSion().status === 'waking') setSion({ level: e.value })
      } else if (e.type === 'wake') {
        this.misses = 0
        this.scraps = 0
        setSion({ status: 'waking', text: '' })
      } else if (e.type === 'listening') {
        setSion({ status: 'listening', text: 'Escuchando…' })
      } else if (e.type === 'timeout') {
        this.scraps = 0
        void this.miss('No le he oído. ¿Me lo repite?')
      } else if (e.type === 'command') {
        void this.handle(e.text)
      } else if (e.type === 'mic') {
        setSion({ micLabel: e.label, micProblem: '' })
      } else if (e.type === 'error') {
        setSion({ status: 'error', text: e.message, micProblem: e.code === 'model' ? '' : e.message })
      }
    })
    navigator.mediaDevices?.addEventListener?.('devicechange', () => void this.onDevices())
  }

  /** Aplica los ajustes (al arrancar y cada vez que cambian). */
  apply(settings: Settings | null, onDisable: () => void): void {
    this.settings = settings
    this.onDisable = onDisable
    const next = settings?.sion ?? null
    const prev = this.cfg
    this.cfg = next
    if (!next?.enabled) {
      if (prev?.enabled) void this.shutdown()
      setSion({ status: 'off', text: '', level: 0 })
      return
    }
    this.engine.configure({ wake: next.wake, sensitivity: next.sensitivity })
    const micChanged = !prev?.enabled || prev.micId !== next.micId || prev.micLabel !== next.micLabel
    if (micChanged) void this.boot()
    if (prev?.outId !== next.outId) void this.checkOutput()
  }

  private async boot(): Promise<void> {
    if (!this.cfg) return
    const cfg = this.cfg
    this.starting = this.engine
      .start(cfg.micId, cfg.micLabel)
      .then(() => this.idle())
      .catch(() => undefined) // el motor ya publicó el error
    await this.starting
    this.starting = null
    void this.checkOutput()
  }

  private async onDevices(): Promise<void> {
    if (!this.cfg?.enabled) return
    void this.checkOutput()
    // micrófono desconectado y vuelto a conectar: se recupera solo (el mismo, nunca otro)
    if (getSion().micProblem && !this.starting) await this.boot()
  }

  private async checkOutput(): Promise<void> {
    if (!this.cfg?.enabled) return
    const { resolveOutput } = await import('./speaker')
    const ok = await resolveOutput(this.cfg.outId, this.cfg.outLabel).catch(() => null)
    setSion({ outProblem: ok ? '' : this.cfg.outId || this.cfg.outLabel ? 'Los cascos del asistente no están conectados' : 'Elija los cascos del asistente' })
  }

  private idle(): void {
    if (!this.cfg?.enabled) return
    this.engine.resume()
    setSion({ status: this.engine.running ? 'idle' : 'error', text: this.engine.running ? '' : getSion().text, level: 0 })
  }

  /** Botón «Hablar»: escucha una orden sin decir «Oye …». No ejecuta nada por sí mismo. */
  listenNow(): void {
    if (!this.cfg?.enabled || !this.engine.running) return
    this.misses = 0
    this.scraps = 0
    stopSpeaking()
    setSion({ status: 'waking' })
    this.engine.listenCommand()
  }

  /** Cancela la escucha (Esc o el botón otra vez). */
  cancel(): void {
    this.misses = 0
    stopSpeaking()
    this.engine.cancel()
    this.idle()
  }

  private async handle(text: string): Promise<void> {
    if (this.busy) return
    this.busy = true
    this.engine.mute()
    setSion({ status: 'processing', heard: text, text: 'Procesando…', level: 0 })
    try {
      const intent = interpret(text)
      if (intent.kind === 'unknown' && text.split(' ').length <= 2 && this.scraps < 3) {
        // tras «Oye SION» y una pausa llega solo el nombre o un ruido: no es la orden, se sigue escuchando en silencio
        this.scraps++
        this.busy = false
        this.engine.resume()
        this.engine.listenCommand()
        return
      }
      this.scraps = 0
      if (intent.kind === 'unknown') {
        this.busy = false
        await this.miss('Perdone, no le he entendido. ¿Me lo repite?')
        return
      }
      this.misses = 0
      setSion({ status: 'executing' })
      const reply = await execute(intent, this.settings)
      await this.say(reply.say)
      if (intent.kind === 'disable') {
        this.onDisable?.()
        return
      }
      if (reply.ask && this.cfg?.enabled) {
        // pregunta: el micrófono se reabre para la respuesta, sin «Oye …»
        await new Promise((r) => setTimeout(r, 250))
        this.engine.resume()
        this.engine.listenCommand()
        return
      }
      await new Promise((r) => setTimeout(r, COOLDOWN_MS))
      this.idle()
    } catch (e) {
      setSion({ status: 'error', text: 'No se pudo completar la orden' })
      console.warn('SION', e)
      setTimeout(() => this.idle(), 2500)
    } finally {
      this.busy = false
    }
  }

  /** No oyó o no entendió: la primera vez pide repetir y vuelve a escuchar; la segunda se despide y espera. */
  private async miss(ask: string): Promise<void> {
    if (!this.cfg?.enabled || this.busy) return
    this.busy = true
    this.engine.mute()
    try {
      this.misses++
      if (this.misses <= 1) {
        await this.say(ask)
        await new Promise((r) => setTimeout(r, 250))
        this.engine.resume()
        this.engine.listenCommand()
        return
      }
      this.misses = 0
      await this.say('Sigo sin entenderle. Llámeme cuando quiera.')
      await new Promise((r) => setTimeout(r, COOLDOWN_MS))
      this.idle()
    } finally {
      this.busy = false
    }
  }

  /** Habla por los cascos. Si no están, lo dice por escrito bajo la esfera (nunca por otra salida). */
  async say(text: string): Promise<void> {
    const cfg = this.cfg
    if (!cfg) return
    setSion({ status: 'speaking', text })
    try {
      await speak(text, { voice: ASSISTANTS[cfg.assistant].voice, rate: cfg.rate, volume: cfg.volume, outId: cfg.outId, outLabel: cfg.outLabel })
      setSion({ outProblem: '' })
    } catch (e) {
      if (e instanceof SpeakerMissing) setSion({ outProblem: e.message })
      await new Promise((r) => setTimeout(r, 1600)) // da tiempo a leer la respuesta
    }
  }

  private async shutdown(): Promise<void> {
    stopSpeaking()
    resetMemory()
    await this.engine.stop() // se cierra la ventana del motor: micrófono y memoria libres
    void import('../api').then(({ api }) => api('sion:stop').catch(() => undefined))
    setSion({ status: 'off', level: 0, text: '', micProblem: '', outProblem: '' })
  }
}

export const sion = new Controller()
