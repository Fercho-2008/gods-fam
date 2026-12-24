import { spawn, execFile, type ChildProcess } from 'node:child_process'
import { existsSync, mkdirSync, renameSync, rmSync } from 'node:fs'
import { cpus, setPriority, constants as osc } from 'node:os'
import { join } from 'node:path'
import type { Logger } from '../logger'
import {
  EARS_IDLE_MS, EARS_MAX_SECONDS, EARS_MODELS, EARS_RUNTIME, audioCtxFor, cleanTranscript, earsThreads, whisperConfidence, pickEarsModel, wavFromPcm16,
  type EarsModelId, type EarsStatus
} from '@shared/sion/ears'
import type { BrainFile } from '@shared/sion/brain'
import { fetchVerified, freePort, memoryOf } from './brain'

/**
 * Oídos mejorados de SION: whisper-server (whisper.cpp) como programa aparte, igual que el cerebro.
 * - Se descarga la primera vez (con tamaño avisado y huella comprobada), arranca al primer uso y se cierra tras 5 minutos
 *   sin oír nada, al apagar la opción o al salir: 0 MB mientras no se usa.
 * - Solo escucha en 127.0.0.1; prioridad baja; menos hilos si OBS está emitiendo.
 * - Si falla o tarda, se usa lo que oyó el reconocedor de siempre: nunca bloquea al asistente ni a la proyección.
 */
export class SionEars {
  private proc: ChildProcess | null = null
  private port = 0
  private starting: Promise<void> | null = null
  private idle: NodeJS.Timeout | null = null
  private downloading: Promise<void> | null = null
  private enabled = false
  private stopping = false
  private model: EarsModelId = 'base'
  private detected = false
  private status: EarsStatus

  constructor(
    private dir: string,
    private log: Logger,
    private emit: (s: EarsStatus) => void,
    /** ¿Está OBS emitiendo o grabando? (para dejarle procesador). */
    private obsBusy: () => boolean = () => false
  ) {
    mkdirSync(dir, { recursive: true })
    this.status = { state: 'off', model: 'base', modelLabel: EARS_MODELS.base.label }
  }

  get isEnabled(): boolean {
    return this.enabled
  }

  private async detect(): Promise<void> {
    if (this.detected) return
    this.detected = true
    let mem = 0
    try {
      const out = await new Promise<string>((ok, ko) =>
        execFile('nvidia-smi', ['--query-gpu=memory.total', '--format=csv,noheader,nounits'], { timeout: 4000, windowsHide: true }, (e, so) => (e ? ko(e) : ok(so)))
      )
      mem = Number(out.split('\n')[0].trim()) || 0
    } catch {
      /* sin NVIDIA: modelo base */
    }
    this.model = pickEarsModel(mem, cpus().length)
    this.set({ model: this.model, modelLabel: EARS_MODELS[this.model].label })
  }

  private set(p: Partial<EarsStatus>): void {
    this.status = { ...this.status, ...p }
    if (p.state && p.state !== 'downloading') delete this.status.done, delete this.status.total
    if (p.state && p.state !== 'error') delete this.status.message
    this.emit(this.status)
  }

  private runtimeDir(): string {
    return join(this.dir, EARS_RUNTIME.version)
  }
  private exe(): string {
    return join(this.runtimeDir(), EARS_RUNTIME.exe)
  }
  private missing(): BrainFile[] {
    const out: BrainFile[] = []
    if (!existsSync(this.exe())) out.push(EARS_RUNTIME)
    if (!existsSync(join(this.dir, EARS_MODELS[this.model].name))) out.push(EARS_MODELS[this.model])
    return out
  }

  async getStatus(): Promise<EarsStatus> {
    await this.detect()
    if (this.status.state === 'off' && this.missing().length) this.set({ state: 'missing' })
    if (this.status.state === 'missing' && !this.missing().length) this.set({ state: 'off' })
    if (this.proc?.pid && this.status.state === 'ready') this.set({ memMb: await memoryOf(this.proc.pid) })
    return { ...this.status, total: this.status.total ?? (this.missing().reduce((a, f) => a + f.bytes, 0) || undefined) }
  }

  /** Ajuste sion.ears. Apagado = proceso cerrado. */
  setEnabled(on: boolean): void {
    this.enabled = on
    if (!on) this.stop()
  }

  download(): Promise<void> {
    if (this.downloading) return this.downloading
    this.downloading = (async () => {
      await this.detect()
      const files = this.missing()
      const total = files.reduce((a, f) => a + f.bytes, 0)
      let base = 0
      try {
        for (const f of files) {
          this.set({ state: 'downloading', done: base, total })
          const dest = join(this.dir, f.name)
          await fetchVerified(f, dest, (n) => this.set({ state: 'downloading', done: base + n, total }))
          base += f.bytes
          if (f === EARS_RUNTIME) {
            const tmp = this.runtimeDir() + '.tmp'
            rmSync(tmp, { recursive: true, force: true })
            mkdirSync(tmp, { recursive: true })
            await new Promise<void>((ok, ko) => execFile('tar', ['-xf', dest, '-C', tmp], { windowsHide: true, timeout: 120000 }, (e) => (e ? ko(e) : ok())))
            if (!existsSync(join(tmp, EARS_RUNTIME.exe))) throw new Error('Los oídos descargados no tienen el formato esperado.')
            rmSync(this.runtimeDir(), { recursive: true, force: true })
            renameSync(tmp, this.runtimeDir())
            rmSync(dest, { force: true })
          }
        }
        this.set({ state: 'off' })
        this.log.info('SION: oídos mejorados descargados y comprobados')
      } catch (e) {
        this.log.error('SION: descarga de los oídos', e)
        this.set({ state: 'error', message: 'No se pudieron descargar los oídos mejorados. Compruebe la conexión e inténtelo otra vez.' })
        throw e
      } finally {
        this.downloading = null
      }
    })()
    return this.downloading
  }

  private start(): Promise<void> {
    if (this.proc && this.status.state === 'ready') return Promise.resolve()
    if (this.starting) return this.starting
    this.starting = (async () => {
      await this.detect()
      if (this.missing().length) {
        this.set({ state: 'missing' })
        throw new Error('missing')
      }
      this.set({ state: 'starting' })
      this.port = await freePort()
      const threads = earsThreads(cpus().length, this.obsBusy())
      const args = ['-m', join(this.dir, EARS_MODELS[this.model].name), '-l', 'es', '-t', String(threads), '-bs', '1', '-bo', '1', '--host', '127.0.0.1', '--port', String(this.port)]
      const proc = spawn(this.exe(), args, { cwd: this.runtimeDir(), windowsHide: true, stdio: 'ignore' })
      this.proc = proc
      this.stopping = false
      try {
        if (proc.pid) setPriority(proc.pid, osc.priority.PRIORITY_BELOW_NORMAL)
      } catch {
        /* sin permiso: sigue igual */
      }
      proc.on('exit', (code) => {
        if (this.proc !== proc) return
        this.proc = null
        if (!this.stopping) {
          this.log.warn(`SION: los oídos mejorados se cerraron solos (código ${code})`)
          this.set({ state: 'error', message: 'Los oídos mejorados se han cerrado; SION usa los de siempre hasta la próxima frase.', memMb: undefined })
        } else this.set({ state: 'off', memMb: undefined })
      })
      const t0 = Date.now()
      while (Date.now() - t0 < 30000) {
        if (this.proc !== proc) throw new Error('Los oídos se cerraron al arrancar.')
        try {
          const r = await fetch(`http://127.0.0.1:${this.port}/`, { signal: AbortSignal.timeout(1000) })
          if (r.ok) {
            this.set({ state: 'ready' })
            this.log.info(`SION: oídos mejorados listos en ${Date.now() - t0} ms (${EARS_MODELS[this.model].name}, ${threads} hilos)`)
            return
          }
        } catch {
          /* aún cargando */
        }
        await new Promise((r) => setTimeout(r, 200))
      }
      this.stop()
      throw new Error('Los oídos tardan demasiado en arrancar.')
    })().finally(() => (this.starting = null))
    return this.starting
  }

  /** Prepara los oídos (al despertar SION), para que la primera frase no espere a que carguen. */
  warm(): void {
    if (!this.enabled) return
    this.touch()
    void this.start().catch(() => undefined)
  }

  private touch(): void {
    if (this.idle) clearTimeout(this.idle)
    this.idle = setTimeout(() => {
      this.log.info('SION: oídos mejorados cerrados tras 5 minutos sin uso')
      this.stop()
    }, EARS_IDLE_MS)
  }

  /**
   * Texto de una frase (PCM 16 bits, 16 kHz, mono). Devuelve null si no está encendido, no está listo a tiempo o falla:
   * entonces el asistente usa lo que oyó el reconocedor de siempre.
   */
  async transcribe(pcm: Uint8Array, timeoutMs: number, prompt?: string): Promise<{ text: string; conf: number } | null> {
    if (!this.enabled || pcm.length < 3200) return null
    const t0 = Date.now()
    try {
      this.touch()
      await Promise.race([this.start(), new Promise((_r, ko) => setTimeout(() => ko(new Error('tarde')), timeoutMs))])
      const max = EARS_MAX_SECONDS * 32000
      const audio = pcm.length > max ? pcm.subarray(pcm.length - max) : pcm
      const form = new FormData()
      form.append('file', new Blob([wavFromPcm16(audio) as BlobPart], { type: 'audio/wav' }), 'frase.wav')
      form.append('response_format', 'verbose_json')
      form.append('language', 'es')
      form.append('audio_ctx', String(audioCtxFor(audio.length / 32000)))
      if (prompt) form.append('prompt', prompt)
      const left = Math.max(300, timeoutMs - (Date.now() - t0))
      const r = await fetch(`http://127.0.0.1:${this.port}/inference`, { method: 'POST', body: form, signal: AbortSignal.timeout(left) })
      this.touch()
      if (!r.ok) throw new Error(`respuesta ${r.status}`)
      const v = (await r.json()) as { text?: string; segments?: { words?: { word: string; probability: number }[]; avg_logprob?: number }[] }
      const text = cleanTranscript(v.text ?? '')
      const conf = whisperConfidence(v)
      this.log.info(`SION oídos: ${(audio.length / 32000).toFixed(1)} s de voz en ${Date.now() - t0} ms (seguridad ${Math.round(conf * 100)} %)`)
      return text ? { text, conf } : null
    } catch (e) {
      this.log.warn(`SION oídos: se usa el reconocedor de siempre (${e instanceof Error ? e.message : e})`)
      return null
    }
  }

  stop(): void {
    if (this.idle) clearTimeout(this.idle)
    this.idle = null
    const p = this.proc
    if (!p) {
      if (this.status.state === 'ready' || this.status.state === 'starting') this.set({ state: 'off', memMb: undefined })
      return
    }
    this.stopping = true
    this.proc = null
    try {
      p.kill()
    } catch {
      /* ya cerrado */
    }
    this.set({ state: 'off', memMb: undefined })
  }
}
