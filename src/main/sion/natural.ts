import { spawn, execFile, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { setPriority, constants as osc } from 'node:os'
import { join } from 'node:path'
import type { Logger } from '../logger'
import type { AssistantId } from '@shared/sion/assistants'
import type { BrainFile } from '@shared/sion/brain'
import { NATURAL_VOICES, VOICE_PYTHON, VOICE_RUNTIME_VERSION, VOICE_WHEELS, lengthFor, type VoiceStatus } from '@shared/sion/voices'
import { fetchVerified, memoryOf } from './brain'

const IDLE_MS = 5 * 60 * 1000

interface Pending {
  ok: (v: Record<string, unknown>) => void
  ko: (e: Error) => void
  timer: NodeJS.Timeout
}

/**
 * Voces naturales de SION (Piper 1.5, GPL-3.0) como PROGRAMA APARTE: un Python portátil propio en
 * %APPDATA%\GodsFam\sion\voces\<versión> que ejecuta resources/sion/voz.py. Se descarga una vez (huellas comprobadas),
 * arranca al primer uso con prioridad baja y se cierra tras 5 minutos callado (0 MB). Si algo falla, quien llama usa
 * la voz de Windows: nunca deja a SION mudo.
 */
export class SionNatural {
  private proc: ChildProcessWithoutNullStreams | null = null
  private ready: Promise<void> | null = null
  private next = 1
  private pending = new Map<number, Pending>()
  private buf = ''
  private idle: NodeJS.Timeout | null = null
  private downloading: Promise<void> | null = null
  private enabled = false
  private status: VoiceStatus = { state: 'off' }

  constructor(
    private dir: string,
    /** resources/sion/voz.py (dentro del programa) */
    private script: string,
    private log: Logger,
    private emit: (s: VoiceStatus) => void
  ) {
    mkdirSync(dir, { recursive: true })
  }

  get isEnabled(): boolean {
    return this.enabled
  }

  private set(p: Partial<VoiceStatus>): void {
    this.status = { ...this.status, ...p }
    if (p.state && p.state !== 'downloading') delete this.status.done, delete this.status.total
    if (p.state && p.state !== 'error') delete this.status.message
    this.emit(this.status)
  }

  private rt(): string {
    return join(this.dir, VOICE_RUNTIME_VERSION)
  }
  private python(): string {
    return join(this.rt(), 'python.exe')
  }
  private missing(): BrainFile[] {
    const out: BrainFile[] = []
    if (!existsSync(join(this.rt(), 'ok'))) out.push(VOICE_PYTHON, ...VOICE_WHEELS)
    for (const v of Object.values(NATURAL_VOICES)) for (const f of [v.model, v.config]) if (!existsSync(join(this.dir, f.name))) out.push(f)
    return out
  }

  /** ¿Se puede hablar ya con voz natural? (activada y todo descargado) */
  available(): boolean {
    return this.enabled && process.platform === 'win32' && this.missing().length === 0
  }

  async getStatus(): Promise<VoiceStatus> {
    if (this.status.state === 'off' && this.missing().length) this.set({ state: 'missing' })
    if (this.status.state === 'missing' && !this.missing().length) this.set({ state: 'off' })
    if (this.proc?.pid && this.status.state === 'ready') this.set({ memMb: await memoryOf(this.proc.pid) })
    return { ...this.status, total: this.status.total ?? (this.missing().reduce((a, f) => a + f.bytes, 0) || undefined) }
  }

  setEnabled(on: boolean): void {
    this.enabled = on
    if (!on) this.stop()
  }

  download(): Promise<void> {
    if (this.downloading) return this.downloading
    this.downloading = (async () => {
      const files = this.missing()
      const total = files.reduce((a, f) => a + f.bytes, 0)
      let base = 0
      const tmp = this.rt() + '.tmp'
      const engine = files.includes(VOICE_PYTHON)
      try {
        if (engine) {
          rmSync(tmp, { recursive: true, force: true })
          mkdirSync(join(tmp, 'site'), { recursive: true })
        }
        for (const f of files) {
          this.set({ state: 'downloading', done: base, total })
          const isEngine = f === VOICE_PYTHON || VOICE_WHEELS.includes(f)
          const dest = isEngine ? join(tmp, f.name) : join(this.dir, f.name)
          await fetchVerified(f, dest, (n) => this.set({ state: 'downloading', done: base + n, total }))
          base += f.bytes
          if (isEngine) {
            // Python portátil en la carpeta; los paquetes (.whl son .zip) en site\
            await untar(dest, f === VOICE_PYTHON ? tmp : join(tmp, 'site'))
            rmSync(dest, { force: true })
          }
        }
        if (engine) {
          // que el Python portátil vea los paquetes de site\ (y nada más del ordenador)
          const pth = readdirSync(tmp).find((n) => /^python\d+\._pth$/.test(n))
          if (!pth || !existsSync(join(tmp, 'python.exe'))) throw new Error('El motor de voz descargado no tiene el formato esperado.')
          writeFileSync(join(tmp, pth), 'python312.zip\r\n.\r\nsite\r\n')
          writeFileSync(join(tmp, 'ok'), VOICE_RUNTIME_VERSION)
          rmSync(this.rt(), { recursive: true, force: true })
          renameSync(tmp, this.rt())
          // versiones anteriores del motor fuera
          for (const n of readdirSync(this.dir)) if (n.startsWith('piper-') && n !== VOICE_RUNTIME_VERSION) rmSync(join(this.dir, n), { recursive: true, force: true })
        }
        this.set({ state: 'off' })
        this.log.info('SION: voces naturales descargadas y comprobadas')
      } catch (e) {
        rmSync(tmp, { recursive: true, force: true })
        this.log.error('SION: descarga de las voces', e)
        this.set({ state: 'error', message: 'No se pudieron descargar las voces naturales. Compruebe la conexión e inténtelo otra vez.' })
        throw e
      } finally {
        this.downloading = null
      }
    })()
    return this.downloading
  }

  private start(): Promise<void> {
    if (this.ready) return this.ready
    this.ready = new Promise<void>((ok, ko) => {
      this.set({ state: 'starting' })
      // copia del script junto al motor (así no depende de dónde esté instalado GOD'S FAM)
      const script = join(this.rt(), 'voz.py')
      try {
        copyFileSync(this.script, script)
      } catch (e) {
        ko(e as Error)
        return
      }
      const p = spawn(this.python(), ['-I', '-X', 'utf8', script], { cwd: this.rt(), windowsHide: true })
      this.proc = p
      try {
        if (p.pid) setPriority(p.pid, osc.priority.PRIORITY_BELOW_NORMAL)
      } catch {
        /* sin permiso: sigue igual */
      }
      const fail = (e: Error): void => {
        this.log.warn('SION voz natural: ' + e.message)
        this.stop()
        this.set({ state: 'error', message: 'La voz natural no ha podido arrancar; SION habla con la voz de Windows.' })
        ko(e)
      }
      const t = setTimeout(() => fail(new Error('no arrancó a tiempo')), 30000)
      p.on('error', fail)
      p.on('exit', () => {
        if (this.proc === p) {
          this.stop()
          this.set({ state: 'off', memMb: undefined })
        }
      })
      p.stderr.on('data', () => undefined)
      p.stdout.setEncoding('utf8')
      p.stdout.on('data', (chunk: string) => {
        this.buf += chunk
        let i
        while ((i = this.buf.indexOf('\n')) >= 0) {
          const line = this.buf.slice(0, i).trim()
          this.buf = this.buf.slice(i + 1)
          if (!line.startsWith('{')) continue
          let msg: Record<string, unknown>
          try {
            msg = JSON.parse(line)
          } catch {
            continue
          }
          if (msg.ready) {
            clearTimeout(t)
            this.set({ state: 'ready' })
            ok()
            continue
          }
          const job = this.pending.get(Number(msg.id))
          if (!job) continue
          this.pending.delete(Number(msg.id))
          clearTimeout(job.timer)
          if (typeof msg.error === 'string') job.ko(new Error(msg.error))
          else job.ok(msg)
        }
      })
    })
    return this.ready
  }

  private touch(): void {
    if (this.idle) clearTimeout(this.idle)
    this.idle = setTimeout(() => {
      this.log.info('SION: voz natural cerrada tras 5 minutos sin hablar')
      this.stop()
    }, IDLE_MS)
  }

  private async ask(req: Record<string, unknown>, ms: number): Promise<Record<string, unknown>> {
    await this.start()
    this.touch()
    const id = this.next++
    return new Promise((ok, ko) => {
      const timer = setTimeout(() => {
        this.pending.delete(id)
        ko(new Error('la voz natural tardó demasiado'))
      }, ms)
      this.pending.set(id, { ok, ko, timer })
      this.proc?.stdin.write(JSON.stringify({ ...req, id }) + '\n')
    })
  }

  /** Texto → WAV (base64) con la voz del asistente. `pitch`: velocidad de reproducción para el tono (EDÉN). */
  async speak(assistant: AssistantId, text: string, rate: number): Promise<{ wav: string; voice: string; pitch: number }> {
    const v = NATURAL_VOICES[assistant]
    const t0 = Date.now()
    const r = await this.ask(
      { model: join(this.dir, v.model.name), text: text.slice(0, 400), speaker: v.speaker ?? null, length: lengthFor(rate, v.length ?? 1), noise: v.noise ?? null, noisew: v.noisew ?? null, silence: v.silence },
      20000
    )
    this.log.info(`SION voz natural (${v.label}): ${text.length} letras en ${Date.now() - t0} ms`)
    return { wav: String(r.wav ?? ''), voice: v.label, pitch: v.pitch }
  }

  stop(): void {
    if (this.idle) clearTimeout(this.idle)
    this.idle = null
    for (const j of this.pending.values()) {
      clearTimeout(j.timer)
      j.ko(new Error('voz detenida'))
    }
    this.pending.clear()
    const p = this.proc
    this.proc = null
    this.ready = null
    this.buf = ''
    try {
      p?.kill()
    } catch {
      /* ya cerrado */
    }
    if (p && this.status.state !== 'error') this.set({ state: 'off', memMb: undefined })
  }
}

function untar(file: string, into: string): Promise<void> {
  return new Promise((ok, ko) => execFile('tar', ['-xf', file, '-C', into], { windowsHide: true, timeout: 180000 }, (e) => (e ? ko(e) : ok())))
}
