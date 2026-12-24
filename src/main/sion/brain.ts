import { spawn, execFile, type ChildProcess } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream, createWriteStream, existsSync, mkdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { cpus, totalmem, setPriority, constants as osc } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import type { Logger } from '../logger'
import {
  BRAIN_IDLE_MS, BRAIN_MODELS, BRAIN_RUNTIME, BRAIN_RUNTIME_GPU, brainHostAllowed, pickProfile, runtimeFor,
  type BrainFile, type BrainProfile, type BrainStatus, type MachineInfo
} from '@shared/sion/brain'

/**
 * Cerebro de SION (modo avanzado): programa aparte (llama-server de llama.cpp) que GOD'S FAM descarga la primera vez,
 * arranca solo cuando hace falta y cierra al apagarlo, tras 20 minutos sin uso o al salir del programa.
 * - Prioridad baja y pocos hilos: OBS, Chrome y la proyección van antes.
 * - Solo escucha en 127.0.0.1 en un puerto libre; nadie de fuera puede usarlo.
 * - Si se cuelga o se cierra, GOD'S FAM sigue y SION vuelve al modo clásico.
 */
export class SionBrain {
  private proc: ChildProcess | null = null
  private port = 0
  private starting: Promise<void> | null = null
  private idle: NodeJS.Timeout | null = null
  private downloading: Promise<void> | null = null
  private profile: BrainProfile | null = null
  private status: BrainStatus
  private enabled = false
  private stopping = false
  /** la tarjeta gráfica falló alguna vez: desde entonces, siempre en el procesador (archivo gpu-failed.json) */
  private gpuOff: boolean
  /** sube en cada stop(): un arranque cancelado (apagar el modo avanzado, cerrar el programa) no es un fallo de la tarjeta */
  private gen = 0

  constructor(
    private dir: string,
    private log: Logger,
    private emit: (s: BrainStatus) => void
  ) {
    mkdirSync(dir, { recursive: true })
    this.gpuOff = existsSync(join(dir, 'gpu-failed.json'))
    const p = pickProfile({ cores: cpus().length, totalMemMb: Math.round(totalmem() / 1048576) })
    this.status = { state: 'off', model: p.model, modelLabel: BRAIN_MODELS[p.model].label, why: p.why }
  }

  /** Detecta el ordenador (tarjeta NVIDIA con nvidia-smi si existe) y elige el perfil. Se hace una vez. */
  private async ensureProfile(): Promise<BrainProfile> {
    if (this.profile) return this.profile
    const m: MachineInfo = { cores: cpus().length, totalMemMb: Math.round(totalmem() / 1048576) }
    try {
      const out = await new Promise<string>((ok, ko) =>
        execFile('nvidia-smi', ['--query-gpu=name,memory.total', '--format=csv,noheader,nounits'], { timeout: 4000, windowsHide: true }, (e, so) => (e ? ko(e) : ok(so)))
      )
      const [name, mem] = out.split('\n')[0].split(',').map((s) => s.trim())
      if (name) Object.assign(m, { gpuName: name, gpuMemMb: Number(mem) || 0 })
    } catch {
      /* sin NVIDIA o sin nvidia-smi: perfil por procesador */
    }
    this.profile = pickProfile(m)
    if (this.profile.gpu && this.gpuOff) this.profile = this.cpuProfile(this.profile)
    this.set({ model: this.profile.model, modelLabel: BRAIN_MODELS[this.profile.model].label, why: this.profile.why })
    return this.profile
  }

  private cpuProfile(p: BrainProfile): BrainProfile {
    return { ...p, gpu: false, why: p.why.replace(/ en la tarjeta gr[aá]fica/, '') + ' (la tarjeta gráfica dio un fallo: va en el procesador)' }
  }

  /** La tarjeta gráfica no arrancó el cerebro o se cerró: se recuerda y se sigue en el procesador (mismo modelo). */
  private gpuFailed(why: string): void {
    if (!this.profile?.gpu) return
    this.log.warn(`SION: la tarjeta gráfica falló (${why}); el cerebro pasa al procesador`)
    this.gpuOff = true
    try {
      writeFileSync(join(this.dir, 'gpu-failed.json'), JSON.stringify({ at: new Date().toISOString(), why }))
    } catch {
      /* si no se puede guardar, al menos en esta sesión va en el procesador */
    }
    this.profile = this.cpuProfile(this.profile)
    this.set({ why: this.profile.why })
  }

  private set(p: Partial<BrainStatus>): void {
    this.status = { ...this.status, ...p }
    if (p.state && p.state !== 'downloading') delete this.status.done, delete this.status.total
    if (p.state && p.state !== 'error') delete this.status.message
    this.emit(this.status)
  }

  /** Motor que toca: con tarjeta potente, el de Vulkan; si no, el de procesador. */
  private runtime(): typeof BRAIN_RUNTIME {
    return runtimeFor(this.profile)
  }
  private runtimeDir(): string {
    return join(this.dir, this.runtime().version)
  }
  private exe(): string {
    return join(this.runtimeDir(), this.runtime().exe)
  }
  private modelPath(): string {
    return join(this.dir, BRAIN_MODELS[this.profile?.model ?? this.status.model].name)
  }
  /** Lo que falta por descargar (motor y modelo), con su tamaño. */
  private missing(withBackup = false): BrainFile[] {
    const out: BrainFile[] = []
    if (!existsSync(this.exe())) out.push(this.runtime())
    // con tarjeta también el motor de procesador (28 MB) de reserva: si la tarjeta falla, se sigue sin Internet.
    // Solo se descarga junto con lo demás; si falta, el cerebro arranca igual con la tarjeta.
    if (withBackup && this.profile?.gpu && !existsSync(join(this.dir, BRAIN_RUNTIME.version, BRAIN_RUNTIME.exe))) out.push(BRAIN_RUNTIME)
    const model = BRAIN_MODELS[this.profile?.model ?? this.status.model]
    if (!existsSync(join(this.dir, model.name))) out.push(model)
    return out
  }

  async getStatus(): Promise<BrainStatus> {
    await this.ensureProfile()
    if (this.status.state === 'off' && this.missing().length) this.set({ state: 'missing' })
    if (this.status.state === 'missing' && !this.missing().length) this.set({ state: 'off' })
    if (this.proc?.pid && this.status.state === 'ready') this.set({ memMb: await memoryOf(this.proc.pid) })
    return { ...this.status, total: this.status.total ?? (this.missing().reduce((a, f) => a + f.bytes, 0) || undefined) }
  }

  /** Encender / apagar el modo avanzado (ajuste sion.advanced). Apagado = proceso cerrado. */
  setEnabled(on: boolean): void {
    this.enabled = on
    if (!on) this.stop()
  }

  /** Descarga lo que falte (lo pide el usuario tras ver el tamaño). Comprueba la huella de cada archivo. */
  download(): Promise<void> {
    if (this.downloading) return this.downloading
    this.downloading = (async () => {
      await this.ensureProfile()
      const files = this.missing(true)
      const total = files.reduce((a, f) => a + f.bytes, 0)
      let base = 0
      try {
        for (const f of files) {
          this.set({ state: 'downloading', done: base, total })
          const dest = join(this.dir, f.name)
          await fetchVerified(f, dest, (n) => this.set({ state: 'downloading', done: base + n, total }))
          base += f.bytes
          const rt = f === BRAIN_RUNTIME ? BRAIN_RUNTIME : f === BRAIN_RUNTIME_GPU ? BRAIN_RUNTIME_GPU : null
          if (rt) {
            const final = join(this.dir, rt.version)
            const tmp = final + '.tmp'
            rmSync(tmp, { recursive: true, force: true })
            mkdirSync(tmp, { recursive: true })
            await new Promise<void>((ok, ko) => execFile('tar', ['-xf', dest, '-C', tmp], { windowsHide: true, timeout: 120000 }, (e) => (e ? ko(e) : ok())))
            if (!existsSync(join(tmp, rt.exe))) throw new Error('El motor descargado no tiene el formato esperado.')
            rmSync(final, { recursive: true, force: true })
            renameSync(tmp, final)
            rmSync(dest, { force: true })
          }
        }
        this.set({ state: 'off' })
        this.log.info('SION: cerebro descargado y comprobado')
      } catch (e) {
        this.log.error('SION: descarga del cerebro', e)
        this.set({ state: 'error', message: 'No se pudo descargar el cerebro. Compruebe la conexión a Internet e inténtelo otra vez.' })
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
      const wasGpu = !!(await this.ensureProfile()).gpu
      const g = this.gen
      try {
        await this.launch()
      } catch (e) {
        // con la tarjeta gráfica: se intenta otra vez en el procesador (mismo modelo) antes de rendirse
        if (g !== this.gen || !wasGpu || (e instanceof Error && e.message === 'missing')) throw e
        this.gpuFailed(e instanceof Error ? e.message : String(e))
        await this.launch()
      }
    })().finally(() => (this.starting = null))
    return this.starting
  }

  private async launch(): Promise<void> {
    {
      const prof = await this.ensureProfile()
      if (this.missing().length) {
        this.set({ state: 'missing' })
        throw new Error('missing')
      }
      this.set({ state: 'starting' })
      this.port = await freePort()
      const args = ['-m', this.modelPath(), '--host', '127.0.0.1', '--port', String(this.port), '-t', String(prof.threads), '-tb', String(Math.max(prof.threads, cpus().length)), '-c', '4096', '--jinja', '--no-webui']
      // con tarjeta: el modelo entero en la tarjeta gráfica (si no hubiera dispositivo Vulkan, llama.cpp sigue en el procesador)
      if (prof.gpu) args.push('-ngl', '99')
      const proc = spawn(this.exe(), args, { cwd: this.runtimeDir(), windowsHide: true, stdio: 'ignore' })
      this.proc = proc
      this.stopping = false
      try {
        if (proc.pid) setPriority(proc.pid, osc.priority.PRIORITY_BELOW_NORMAL)
      } catch {
        /* sin permiso para cambiar la prioridad: sigue igual */
      }
      proc.on('exit', (code) => {
        if (this.proc !== proc) return
        this.proc = null
        if (!this.stopping) {
          this.log.warn(`SION: el cerebro se cerró solo (código ${code})`)
          if (prof.gpu) this.gpuFailed(`se cerró con el código ${code}`)
          this.set({ state: 'error', message: 'El cerebro se ha cerrado. SION sigue en modo clásico; se volverá a abrir en la próxima pregunta.', memMb: undefined })
        } else this.set({ state: 'off', memMb: undefined })
      })
      const t0 = Date.now()
      while (Date.now() - t0 < 120000) {
        if (this.proc !== proc) throw new Error('El cerebro se cerró al arrancar.')
        try {
          const r = await fetch(`http://127.0.0.1:${this.port}/health`, { signal: AbortSignal.timeout(1500) })
          if (r.ok) {
            this.set({ state: 'ready' })
            this.log.info(`SION: cerebro listo en ${Date.now() - t0} ms (${BRAIN_MODELS[prof.model].name}, ${prof.gpu ? 'en la tarjeta gráfica' : prof.threads + ' hilos'})`)
            return
          }
        } catch {
          /* aún cargando */
        }
        await new Promise((r) => setTimeout(r, 300))
      }
      // cierre propio (no es una cancelación: con la tarjeta, start() lo vuelve a intentar en el procesador)
      this.halt()
      throw new Error('El cerebro tarda demasiado en arrancar.')
    }
  }

  private touch(): void {
    if (this.idle) clearTimeout(this.idle)
    this.idle = setTimeout(() => {
      this.log.info('SION: cerebro cerrado tras 20 minutos sin uso')
      this.stop()
    }, BRAIN_IDLE_MS)
  }

  /**
   * Una petición al cerebro (formato de chat con herramientas). Lo arranca si hace falta.
   * Devuelve el mensaje de respuesta (texto y/o herramientas pedidas). Nunca ejecuta nada: eso lo decide la capa de permisos.
   */
  async chat(messages: unknown[], tools: unknown[], maxTokens = 400, temperature = 0.25): Promise<{ message: unknown; speed: number | null }> {
    if (!this.enabled) throw new Error('El modo avanzado de SION está apagado.')
    await this.start()
    this.touch()
    const r = await fetch(`http://127.0.0.1:${this.port}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ messages, tools: tools.length ? tools : undefined, temperature, top_p: 0.9, max_tokens: maxTokens, chat_template_kwargs: { enable_thinking: false } }),
      signal: AbortSignal.timeout(120000)
    })
    this.touch()
    if (!r.ok) throw new Error(`El cerebro respondió con un error (${r.status}).`)
    const j = (await r.json()) as { choices?: { message?: unknown }[]; timings?: { predicted_per_second?: number; prompt_n?: number; prompt_ms?: number; predicted_n?: number; predicted_ms?: number } }
    const tm = j.timings
    if (tm) this.log.info(`SION cerebro: leyó ${tm.prompt_n} piezas en ${Math.round(tm.prompt_ms ?? 0)} ms, escribió ${tm.predicted_n} en ${Math.round(tm.predicted_ms ?? 0)} ms`)
    return { message: j.choices?.[0]?.message ?? null, speed: j.timings?.predicted_per_second ?? null }
  }

  /** Cierra el proceso del cerebro (libera toda su memoria). */
  stop(): void {
    this.gen++
    this.halt()
  }

  private halt(): void {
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

/** Puerto libre en 127.0.0.1. */
export function freePort(): Promise<number> {
  return new Promise((ok, ko) => {
    const s = createServer()
    s.unref()
    s.on('error', ko)
    s.listen(0, '127.0.0.1', () => {
      const a = s.address()
      const port = typeof a === 'object' && a ? a.port : 0
      s.close(() => ok(port))
    })
  })
}

/** Memoria de trabajo de un proceso (MB), con tasklist de Windows. */
export function memoryOf(pid: number): Promise<number | undefined> {
  return new Promise((ok) =>
    execFile('tasklist', ['/FI', `PID eq ${pid}`, '/FO', 'CSV', '/NH'], { timeout: 4000, windowsHide: true }, (e, so) => {
      if (e) return ok(undefined)
      const m = /"([\d.,\s ]+)\s*KB?"/i.exec(so)
      ok(m ? Math.round(Number(m[1].replace(/[^\d]/g, '')) / 1024) : undefined)
    })
  )
}

/** Tiempo máximo para que el servidor empiece a responder, y sin recibir nada a mitad de la descarga. */
const CONNECT_MS = 30000
const STALL_MS = 60000
const ATTEMPTS = 4

/**
 * Descarga con comprobación: solo https y servidores permitidos (también en cada redirección), tamaño exacto y huella SHA-256.
 * Se guarda como .part y solo se renombra si todo cuadra.
 * - El límite de tiempo es para conectar y para estar sin recibir datos, NO para el archivo entero (un modelo de 1 GB tarda
 *   minutos: antes se cortaba siempre a los 30 s).
 * - Si se corta, se reintenta y SIGUE donde se quedó (petición por trozos); si el servidor no lo permite, empieza de cero.
 */
export async function fetchVerified(f: BrainFile, dest: string, onProgress: (n: number) => void, opts: { connectMs?: number; stallMs?: number; attempts?: number; retryMs?: number } = {}): Promise<void> {
  const part = dest + '.part'
  let lastErr: unknown = null
  const attempts = opts.attempts ?? ATTEMPTS
  for (let i = 0; i < attempts; i++) {
    try {
      await fetchOnce(f, part, onProgress, opts.connectMs ?? CONNECT_MS, opts.stallMs ?? STALL_MS)
      if (statSync(part).size !== f.bytes || (await fileHash(part)) !== f.sha256) {
        rmSync(part, { force: true })
        throw new Error('La huella del archivo descargado no coincide: no se usa.')
      }
      renameSync(part, dest)
      onProgress(f.bytes)
      return
    } catch (e) {
      lastErr = e
      // un archivo que no cuadra no se reintenta: sería otra vez el mismo
      if (e instanceof Error && /huella|más grande|no permitido/.test(e.message)) throw e
      if (i < attempts - 1) await new Promise((r) => setTimeout(r, opts.retryMs ?? 2000 * (i + 1)))
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr))
}

async function fileHash(file: string): Promise<string> {
  const hash = createHash('sha256')
  await pipeline(createReadStream(file), hash)
  return hash.digest('hex')
}

/** Un intento: sigue el .part si ya hay algo descargado. */
async function fetchOnce(f: BrainFile, part: string, onProgress: (n: number) => void, connectMs: number, stallMs: number): Promise<void> {
  let have = existsSync(part) ? statSync(part).size : 0
  if (have >= f.bytes) {
    if (have > f.bytes) rmSync(part, { force: true })
    if (have === f.bytes) return
    have = 0
  }
  const ctl = new AbortController()
  let timer = setTimeout(() => ctl.abort(new Error('El servidor no responde.')), connectMs)
  const stall = (): void => {
    clearTimeout(timer)
    timer = setTimeout(() => ctl.abort(new Error('La descarga se ha quedado parada.')), stallMs)
  }
  try {
    let url = f.url
    let res: Response | null = null
    for (let hop = 0; hop < 6; hop++) {
      if (!brainHostAllowed(url)) throw new Error(`Servidor no permitido: ${new URL(url).hostname}`)
      res = await fetch(url, { redirect: 'manual', signal: ctl.signal, headers: have ? { Range: `bytes=${have}-` } : {} })
      if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
        url = new URL(res.headers.get('location')!, url).toString()
        continue
      }
      break
    }
    if (!res || !res.body || (res.status !== 200 && res.status !== 206)) throw new Error(`Descarga fallida (${res?.status ?? 'sin respuesta'})`)
    // 206 = sigue donde se quedó; 200 = el servidor manda el archivo entero: se empieza de cero
    const resume = res.status === 206 && have > 0
    if (!resume) have = 0
    stall()
    let n = have
    let last = 0
    const src = Readable.fromWeb(res.body as never)
    src.on('data', (c: Buffer) => {
      stall()
      n += c.length
      if (n > f.bytes) src.destroy(new Error('El archivo es más grande de lo esperado.'))
      if (Date.now() - last > 250) {
        last = Date.now()
        onProgress(n)
      }
    })
    await pipeline(src, createWriteStream(part, { flags: resume ? 'a' : 'w' }))
    onProgress(n)
  } finally {
    clearTimeout(timer)
  }
}
