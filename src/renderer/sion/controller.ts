/**
 * Controlador del asistente: une las piezas sin mezclarlas.
 *   motor (oír) → intérprete (entender) → ejecutor (hacer) → altavoz (responder por los cascos) → espera
 * Estados: desactivado · en espera · activándose · escuchando · procesando · ejecutando · respondiendo · error.
 * Un fallo aquí nunca para GOD'S FAM: se muestra en la esfera y en el icono, y la proyección sigue.
 */
import type { Settings } from '@shared/types'
import { ASSISTANTS } from '@shared/sion/assistants'
import { interpret, yesNo } from '@shared/sion/interpret'
import { RemoteEngine } from './remoteEngine'
import { execute, pendingYesNo, prepMissed, preparing, prepWaiting, touchPending, setPendingQuestion, type Pending, resetMemory, vocabularyNow, type Actions, type Reply } from './executor'
import { converse, insightAnswer, noteExchange, pickInsight, setHumor, warmBrain } from './converse'
import type { Intent } from '@shared/sion/interpret'
import { clearVoiceCache, speak, SpeakerMissing, stopSpeaking, warmUp } from './speaker'
import { getSion, setSion } from './store'
import { AlertTracker, ALERT_TEXT } from '@shared/sion/alerts'
import { dueReminder } from '@shared/sion/reminders'
import { findFix, fixMemoryText, LEARN_WITHIN_MS, offerText } from '@shared/sion/fixes'
import { api } from '../api'
import { refreshMemory } from './memoryStore'
import { addLog } from './history'
import { onObsAlert } from '../state/obs'
import { worthLogging } from '@shared/sion/log'
import { timerValue } from '@shared/timer'
import { getProjection } from '../state/projection'
import { liveVideo, onFeedBack, onFeedLost } from '../state/liveWatch'

/** Pausa entre órdenes (evita encadenar frases y que la cola de su propia voz lo reactive). */
const COOLDOWN_MS = 350
/** Respuestas habituales: se sintetizan al encender para que suenen al instante. */
const COMMON = ['¿Perdone?', 'Sigo sin entenderle.', 'Siguiente.', 'Anterior.', 'Pantalla en negro.', 'Pantalla en blanco.', 'Logo en pantalla.', 'Pantalla limpia.', 'Se queda preparado.', 'De acuerdo.', 'No hay ningún contenido preparado.']
/** El vocabulario guiado se renueva cada poco (canciones, vídeos o cámaras nuevas). */
const VOCAB_MS = 90000

type SionSettings = Settings['sion']

class Controller {
  private engine = new RemoteEngine()
  private cfg: SionSettings | null = null
  private settings: Settings | null = null
  /** Acciones de la interfaz (cambiar ajustes, abrir el editor de canciones). */
  private actions: Actions | null = null
  private busy = false
  // avisos hablados (temporizador, vídeo, cámara)
  private alerts = new AlertTracker()
  private alertTimer: ReturnType<typeof setInterval> | null = null
  private offLost: (() => void) | null = null
  private offBack: (() => void) | null = null
  private offObs: (() => void) | null = null
  private remTimer: ReturnType<typeof setInterval> | null = null
  private remSaid = new Set<string>()
  private starting: Promise<void> | null = null
  /** Veces seguidas sin oír o sin entender la orden: la primera pide repetir; la segunda lo deja. */
  private misses = 0
  /** Restos cortos ignorados en esta escucha (el «Oye SION» suelto, un ruido): se sigue esperando la orden. */
  private scraps = 0
  /** en conversación con el cerebro: tras contestar se sigue escuchando sin «Oye …»; si no dice nada, vuelve a esperar en silencio */
  private chatting = false
  private vocabTimer: ReturnType<typeof setInterval> | null = null
  private warmKey = ''

  constructor() {
    this.engine.on((e) => {
      if (e.type === 'level') {
        if (getSion().status === 'listening' || getSion().status === 'waking') setSion({ level: e.value })
      } else if (e.type === 'wake') {
        if (this.cfg?.advanced) warmBrain(this.cfg.assistant)
        this.misses = 0
        this.scraps = 0
        setSion({ status: 'waking', text: '' })
      } else if (e.type === 'listening') {
        setSion({ status: 'listening', text: 'Escuchando…' })
      } else if (e.type === 'timeout') {
        this.scraps = 0
        if (this.chatting) {
          // no ha contestado: la conversación termina sin decir nada
          this.chatting = false
          this.idle()
        } else void this.miss()
      } else if (e.type === 'command') {
        void this.handle(e.text)
      } else if (e.type === 'mic') {
        setSion({ micLabel: e.label, micProblem: '' })
      } else if (e.type === 'error') {
        setSion({ status: 'error', text: e.message, micProblem: e.code === 'model' ? '' : e.message })
      }
    })
  }

  /**
   * Vigilar si se conectan o desconectan micrófonos/altavoces SOLO con el asistente encendido: escuchar «devicechange»
   * hace que Windows arranque sus procesos de vídeo y audio (unos 160 MB) aunque nadie los use.
   */
  private readonly onDeviceChange = (): void => void this.onDevices()
  private watching = false
  private watchDevices(on: boolean): void {
    if (on === this.watching) return
    this.watching = on
    if (on) navigator.mediaDevices?.addEventListener?.('devicechange', this.onDeviceChange)
    else navigator.mediaDevices?.removeEventListener?.('devicechange', this.onDeviceChange)
  }

  /** Aplica los ajustes (al arrancar y cada vez que cambian). */
  apply(settings: Settings | null, actions: Actions): void {
    this.settings = settings
    this.actions = actions
    const next = settings?.sion ?? null
    const prev = this.cfg
    this.cfg = next
    if (next) setHumor(next.humor ?? 'subtle')
    this.watchDevices(!!next?.enabled)
    this.watchAlerts(!!next?.enabled && next.alerts !== false)
    this.watchReminders(!!next?.enabled && !!next.reminders?.on)
    if (!next?.enabled) {
      if (prev?.enabled) void this.shutdown()
      setSion({ status: 'off', text: '', level: 0 })
      return
    }
    this.engine.configure({ wake: next.wake, sensitivity: next.sensitivity })
    const micChanged = !prev?.enabled || prev.micId !== next.micId || prev.micLabel !== next.micLabel
    if (micChanged) void this.boot()
    if (prev?.outId !== next.outId) void this.checkOutput()
    if (!micChanged) this.warm()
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
    void this.refreshVocab()
    if (this.vocabTimer) clearInterval(this.vocabTimer)
    this.vocabTimer = setInterval(() => void this.refreshVocab(), VOCAB_MS)
    this.warm()
  }

  private async refreshVocab(): Promise<void> {
    if (!this.cfg?.enabled) return
    const words = await vocabularyNow().catch(() => [])
    if (words.length) this.engine.setVocab(words)
  }

  /** Frases habituales listas antes de necesitarlas (solo si cambian voz o velocidad). */
  private warm(): void {
    const cfg = this.cfg
    if (!cfg) return
    // modo avanzado: el cerebro lee sus instrucciones nada más encender (la primera lectura tarda ~20 s en la 940M);
    // antes se hacía al decir «Oye …» y la primera pregunta esperaba todo ese tiempo
    if (cfg.advanced) setTimeout(() => this.cfg?.advanced && this.cfg.enabled && warmBrain(this.cfg.assistant), 4000)
    const voice = ASSISTANTS[cfg.assistant].voice
    // la voz natural cambia el sonido: al activarla o desactivarla se olvidan las frases preparadas
    const key = voice + cfg.rate + (cfg.natural ? ':natural' : '')
    if (key === this.warmKey) return
    if (this.warmKey && this.warmKey.endsWith(':natural') !== !!cfg.natural) clearVoiceCache()
    this.warmKey = key
    void warmUp(COMMON, voice, cfg.rate)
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

  /** Vigila el directo una vez por segundo (solo con el asistente encendido y los avisos activados). */
  private watchAlerts(on: boolean): void {
    if (on === !!this.alertTimer) return
    if (!on) {
      if (this.alertTimer) clearInterval(this.alertTimer)
      this.alertTimer = null
      this.offLost?.()
      this.offBack?.()
      this.offObs?.()
      this.offLost = this.offBack = this.offObs = null
      return
    }
    this.alertTimer = setInterval(() => this.tickAlerts(), 1000)
    this.offLost = onFeedLost((label) => void this.cameraLost(label))
    this.offBack = onFeedBack((label, ms) => void this.learnCamera(label, ms))
    // OBS: emisión cortada, grabación parada, fotogramas perdidos… (el aviso escrito ya sale siempre; aquí se dice en voz alta)
    this.offObs = onObsAlert((a) => void this.notify(a.text))
  }

  private tickAlerts(): void {
    const p = getProjection()
    if (p.mode !== 'show' || p.rehearsal) return
    const slide = p.live?.slides[p.liveIndex]
    const timer = slide?.timer ? { key: String(p.timer.startedAt), final: timerValue(slide.timer, p.timer, Date.now()).final } : null
    const v = liveVideo()
    const video = v ? { key: v.currentSrc + ':' + p.video.restart, left: v.duration - v.currentTime, duration: v.duration } : null
    for (const text of this.alerts.check({ timer, video })) void this.notify(text)
  }

  /** Cámara desconectada: si ya sabe cómo se arregló la otra vez, lo propone (y solo lo hace con un «sí»). */
  private async cameraLost(label: string): Promise<void> {
    const memory = await api('sion:memList').then((l) => l.map((x) => x.text)).catch(() => [] as string[])
    const fix = findFix(memory, 'camera', label)
    if (!fix) return this.notify(ALERT_TEXT.camera(label))
    await this.notify(offerText(fix), false, { type: 'confirm-intent', intent: { kind: 'reopenCamera', label } })
  }

  /** La cámara volvió a dar imagen poco después de avisar: se apunta qué la arregló (volver a abrirla), una sola vez. */
  private async learnCamera(label: string, afterMs: number): Promise<void> {
    if (!this.cfg?.enabled || afterMs > LEARN_WITHIN_MS) return
    const memory = await api('sion:memList').then((l) => l.map((x) => x.text)).catch(() => null)
    if (!memory || findFix(memory, 'camera', label)) return
    await api('sion:memAdd', fixMemoryText({ problem: 'camera', subject: label, action: 'reopen-camera' })).catch(() => {})
    void refreshMemory()
  }

  /** Recordatorios amables: se mira cada 20 s si toca avisar de un culto (una vez por culto y día). */
  private watchReminders(on: boolean): void {
    if (on === !!this.remTimer) return
    if (this.remTimer) clearInterval(this.remTimer)
    this.remTimer = on
      ? setInterval(() => {
          const r = this.cfg?.reminders
          const due = r ? dueReminder(r.times, r.lead, new Date(), this.remSaid) : null
          if (!due) return
          this.remSaid.add(due.key)
          void this.notify(due.text, true)
        }, 20000)
      : null
  }

  /** Aviso hablado: espera a que termine lo que esté haciendo (sin cortar una orden) y lo dice una vez. */
  private async notify(text: string, reminder = false, ask?: Pending): Promise<void> {
    if (!this.cfg?.enabled || (!reminder && this.cfg.alerts === false)) return
    for (let i = 0; (this.busy || getSion().status === 'listening') && i < 24; i++) await new Promise((r) => setTimeout(r, 250))
    if (this.busy || !this.cfg?.enabled) return
    this.busy = true
    this.engine.mute()
    try {
      await this.say(text)
      if (!ask) await new Promise((r) => setTimeout(r, COOLDOWN_MS))
    } finally {
      this.busy = false
      if (ask && this.cfg?.enabled) {
        // pregunta: el «sí» ejecuta el arreglo; el micrófono se abre para la respuesta, sin «Oye …»
        setPendingQuestion(ask)
        this.engine.resume()
        this.engine.listenCommand()
      } else this.idle()
    }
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
    if (this.cfg.advanced) warmBrain(this.cfg.assistant)
    stopSpeaking()
    setSion({ status: 'waking' })
    this.engine.listenCommand(true)
  }

  /** Cancela la escucha (Esc o el botón otra vez). */
  cancel(): void {
    this.misses = 0
    stopSpeaking()
    this.engine.cancel()
    this.idle()
  }

  /** Frase escrita en el chat de SION: mismo camino que una orden oída, sin el micrófono. */
  async ask(text: string): Promise<void> {
    if (!this.cfg?.enabled) return
    await this.handle(text, true)
  }

  /**
   * Orden escrita de GOD'S FAM SION (app aparte, en este ordenador): se entiende y se hace con el mismo intérprete y
   * ejecutor, SIN necesitar el asistente encendido, sin voz y sin cerebro (el cerebro ya está en GOD'S FAM SION).
   * Devuelve lo que diría; '' = no la ha entendido.
   */
  async runRemoteText(text: string): Promise<string> {
    let intent = interpret(text)
    if (pendingYesNo() && (intent.kind === 'unknown' || intent.kind === 'maybe' || intent.kind === 'named')) {
      const yn = yesNo(text)
      if (yn) intent = { kind: yn }
    }
    if (intent.kind === 'choose') intent = pickInsight(intent.index) ?? intent
    if (intent.kind === 'unknown') return ''
    // encender, apagar o cambiar el asistente de GOD'S FAM no se hace desde fuera
    if (intent.kind === 'disable' || intent.kind === 'assistant') return 'Eso se cambia en GOD\'S FAM, en el apartado del asistente.'
    const reply = await execute(intent, this.settings, this.actions ?? undefined)
    if (intent.kind !== 'log' && intent.kind !== 'memList' && intent.kind !== 'status' && worthLogging(reply.say)) addLog(text, reply.say)
    return reply.say
  }

  /** Modo avanzado: ¿esta intención la decide mejor el cerebro? Las órdenes exactas siguen siendo instantáneas. */
  private wantsBrain(intent: Intent): boolean {
    return !!this.cfg?.advanced && (intent.kind === 'unknown' || intent.kind === 'named' || intent.kind === 'maybe')
  }

  private async handle(text: string, typed = false): Promise<void> {
    if (this.busy) {
      console.info('SION ocupado: se ignora', text)
      return
    }
    this.busy = true
    this.engine.mute()
    setSion({ status: 'processing', heard: text, text: 'Procesando…', level: 0 })
    console.info('SION oyó:', text, '→', JSON.stringify(interpret(text)))
    try {
      // «oye» mal oído delante: se quita con la palabra siguiente (el nombre) antes de entender la orden
      const lead = /^(oye|oyes|oyen|oyé|hoy|olle|oie|oí|oe) \S+ (.+)$/.exec(text)
      let intent = interpret(lead ? lead[2] : text)
      if (lead && intent.kind === 'unknown') intent = interpret(text)
      // al decirlo de un tirón, delante queda «oye» + el nombre mal oído («oyes guion proyecta…», «ción crea…»):
      // se prueba quitando hasta tres palabras del principio
      const words = text.split(' ')
      for (let k = 1; intent.kind === 'unknown' && k <= 3 && k < words.length; k++) {
        const alt = interpret(words.slice(k).join(' '))
        if (alt.kind !== 'unknown') intent = alt
      }
      // pregunta de sí o no pendiente: «sí, vacíalo», «sí explícalo», «vale», «no, déjalo» se entienden al momento,
      // sin pasar por el cerebro (antes iban al cerebro: tardaba y a veces hacía otra cosa)
      if (pendingYesNo() && (intent.kind === 'unknown' || intent.kind === 'maybe' || intent.kind === 'named')) {
        const yn = yesNo(lead ? lead[2] : text)
        if (yn) intent = { kind: yn }
      }
      // preparando el servicio: la frase es la respuesta (títulos, «ninguna», «déjalo»), salvo deshacer y apagar el asistente
      if (preparing() && intent.kind !== 'undo' && intent.kind !== 'disable') intent = { kind: 'prepAnswer', text: lead ? lead[2] : text }
      const inChat = this.chatting
      this.chatting = false
      // respuesta a «¿Preparo alguno?» tras una lista de INSIGHT («sí, el segundo», «prepara el tercero», «no»)
      const ia = inChat ? insightAnswer(lead ? lead[2] : text) : null
      if (ia && 'intent' in ia) intent = ia.intent
      else if (ia) {
        await this.say('ask' in ia ? ia.ask : ia.done)
        if ('ask' in ia && this.cfg?.enabled && !typed) {
          this.chatting = true
          this.engine.resume()
          this.engine.listenCommand()
        } else this.idle()
        return
      }
      if (!typed && !inChat && intent.kind === 'unknown' && text.split(' ').length <= 2 && this.scraps < 3) {
        // tras «Oye SION» y una pausa llega solo el nombre o un ruido: no es la orden, se sigue escuchando en silencio
        this.scraps++
        this.busy = false
        this.engine.resume()
        this.engine.listenCommand()
        return
      }
      this.scraps = 0
      // «la segunda» tras una lista de INSIGHT: ese pasaje (vale también en modo clásico)
      if (intent.kind === 'choose') intent = pickInsight(intent.index) ?? intent
      let reply: Reply | null = null
      let chat = false
      if (this.wantsBrain(intent)) {
        setSion({ text: 'Pensando…' })
        const run = (i: Intent): Promise<Reply> => {
          setSion({ status: 'executing' })
          return execute(i, this.settings, this.actions ?? undefined)
        }
        const said = lead ? lead[2] : text
        const ans = await converse(this.cfg!.assistant, said, run).catch((e) => {
          console.warn('SION: cerebro no disponible, sigue el modo clásico', e)
          return null
        })
        if (ans) {
          intent = ans.intent ?? { kind: 'unknown', text }
          reply = ans.reply ?? { say: ans.say }
          chat = !!ans.chat
        }
      }
      if (!reply && intent.kind === 'unknown') {
        this.busy = false
        if (typed) {
          await this.say('No he entendido la orden.')
          this.idle()
        } else await this.miss()
        return
      }
      this.misses = 0
      setSion({ status: 'executing' })
      if (!reply) {
        reply = await execute(intent, this.settings, this.actions ?? undefined)
        // lo que se dice siempre queda por escrito en la ventana de SION
        if (this.cfg) noteExchange(this.cfg.assistant, lead ? lead[2] : text, reply.say)
      }
      console.info('SION responde:', reply.say)
      // registro «lo que hizo hoy»: solo lo que de verdad hizo (no preguntas ni consultas)
      if (intent.kind !== 'log' && intent.kind !== 'memList' && intent.kind !== 'status' && worthLogging(reply.say)) addLog(lead ? lead[2] : text, reply.say)
      await this.say(reply.say)
      if (reply.ask) touchPending()
      if (intent.kind === 'disable') {
        this.actions?.update({ sion: { enabled: false } })
        return
      }
      if (intent.kind === 'assistant' && this.cfg?.assistant !== intent.id) {
        // el actual se despide y el nuevo saluda con su propia voz (cambian también los colores de la esfera)
        this.actions?.update({ sion: { assistant: intent.id } })
        await this.say(`Hola, soy ${ASSISTANTS[intent.id].name}. Dígame.`, intent.id)
        // y queda escuchando, sin tener que decir «Oye …» otra vez
        this.engine.resume()
        this.engine.listenCommand()
        return
      }
      if (reply.ask && this.cfg?.enabled && typed) {
        // escrito: la respuesta también se escribirá en el chat (el contexto se guarda en el ejecutor)
        this.idle()
        return
      }
      if (reply.ask && this.cfg?.enabled) {
        // pregunta: el micrófono se reabre para la respuesta, sin «Oye …»
        this.engine.resume()
        this.engine.listenCommand()
        return
      }
      if (chat && !typed && this.cfg?.enabled) {
        // conversación («¿qué tal estás?» → «Bien, ¿y usted?»): sigue escuchando la respuesta, sin «Oye …»
        this.chatting = true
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
  private async miss(): Promise<void> {
    if (!this.cfg?.enabled || this.busy) return
    this.busy = true
    this.engine.mute()
    try {
      this.misses++
      if (preparing() && prepWaiting()) {
        // pidió tiempo para pensar: se sigue escuchando en silencio, sin contar como fallo
        this.misses = 0
        prepMissed(true)
        this.engine.resume()
        this.engine.listenCommand()
        return
      }
      if (preparing()) {
        // preparando el servicio: se repite qué puede decir; a la segunda, lo deja (no insiste)
        prepMissed(this.misses <= 1)
        if (this.misses <= 1) {
          await this.say('¿Perdone? Diga los títulos, «no» para pasar, o «déjalo».')
          this.engine.resume()
          this.engine.listenCommand()
          return
        }
        this.misses = 0
        await this.say('No le oigo bien. Lo dejo aquí; el servicio se queda como está.')
        await new Promise((r) => setTimeout(r, COOLDOWN_MS))
        this.idle()
        return
      }
      if (this.misses <= 1) {
        // muy corto y escucha al momento: no hay que esperar a que termine una frase larga
        await this.say('¿Perdone?')
        this.engine.resume()
        this.engine.listenCommand()
        return
      }
      this.misses = 0
      await this.say('Sigo sin entenderle.')
      await new Promise((r) => setTimeout(r, COOLDOWN_MS))
      this.idle()
    } finally {
      this.busy = false
    }
  }

  /** Habla por los cascos. Si no están, lo dice por escrito bajo la esfera (nunca por otra salida). */
  async say(text: string, as?: SionSettings['assistant']): Promise<void> {
    const cfg = this.cfg
    if (!cfg) return
    const who = as ?? cfg.assistant
    setSion({ status: 'speaking', text })
    // modo silencioso (botón SILENCIAR): no suena nada; la respuesta se lee bajo la esfera
    if (cfg.silent) {
      await new Promise((r) => setTimeout(r, Math.min(4000, 1400 + text.length * 35)))
      return
    }
    try {
      await speak(text, { voice: ASSISTANTS[who].voice, rate: cfg.rate, volume: cfg.volume, outId: cfg.outId, outLabel: cfg.outLabel })
      setSion({ outProblem: '' })
    } catch (e) {
      if (e instanceof SpeakerMissing) setSion({ outProblem: e.message })
      await new Promise((r) => setTimeout(r, 1600)) // da tiempo a leer la respuesta
    }
  }

  private async shutdown(): Promise<void> {
    if (this.vocabTimer) clearInterval(this.vocabTimer)
    this.vocabTimer = null
    this.warmKey = ''
    stopSpeaking()
    clearVoiceCache()
    resetMemory()
    await this.engine.stop() // se cierra la ventana del motor: micrófono y memoria libres
    void import('../api').then(({ api }) => api('sion:stop').catch(() => undefined))
    setSion({ status: 'off', level: 0, text: '', micProblem: '', outProblem: '' })
  }
}

export const sion = new Controller()
