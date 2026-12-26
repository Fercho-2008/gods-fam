/**
 * Vigilancia ligera del equipo durante el culto: uso de CPU/GPU/RAM, temperaturas y tirones.
 * - CPU y RAM: los da Node (gratis).
 * - GPU (uso): contadores de rendimiento de Windows con `typeperf` (sirve para NVIDIA, Intel y AMD).
 * - GPU (temperatura): `nvidia-smi`, que viene con el controlador de NVIDIA. Un 0 se toma como «No disponible».
 * - Temperatura del equipo: sensor ACPI de la placa vía WMI. Si Windows no lo da, «No disponible».
 * Nada se inventa ni se estima: lo que no se puede medir queda en null. Si un medidor falla, se deja de intentar.
 */
import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { cpus, freemem, totalmem } from 'node:os'
import { join } from 'node:path'
import { AlertTracker, type MonitorReading, type MonitorSnapshot, type Thresholds } from '@shared/check'
import type { Logger } from './logger'

const run = (file: string, args: string[], timeout = 8000): Promise<string> =>
  new Promise((resolve, reject) =>
    execFile(file, args, { timeout, windowsHide: true, encoding: 'utf8' }, (err, out) => (err ? reject(err) : resolve(out)))
  )

const num = (s: string | undefined): number | null => {
  const n = Number(String(s ?? '').replace(/"/g, '').trim().replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

export interface MonitorOptions {
  log: Logger
  thresholds(): Thresholds & { enabled: boolean }
  onUpdate(s: MonitorSnapshot): void
}

export class Monitor {
  private timer: ReturnType<typeof setInterval> | null = null
  private lastCpu = cpus()
  private lagMs: number | null = null
  private lagProbe: ReturnType<typeof setInterval> | null = null
  private dropped: { pct: number; at: number } | null = null
  private tracker = new AlertTracker()
  private tick = 0
  private gpuUse: number | null = null
  private gpuTemp: number | null = null
  private gpuName: string | null = null
  private cpuTemp: number | null = null
  // medidores disponibles (se apagan al primer fallo)
  private hasTypeperf = process.platform === 'win32'
  private nvsmi: string | null = null
  private hasAcpi = process.platform === 'win32'
  private busy = false
  last: MonitorSnapshot = { reading: empty(), alerts: [], at: 0 }

  constructor(private o: MonitorOptions) {
    const sys = process.env.SystemRoot ?? 'C:\\Windows'
    this.nvsmi = [join(sys, 'System32', 'nvidia-smi.exe'), 'C:\\Program Files\\NVIDIA Corporation\\NVSMI\\nvidia-smi.exe'].find((p) => existsSync(p)) ?? null
  }

  start(): void {
    if (this.timer) return
    // retraso del bucle principal: un temporizador de 500 ms que llega tarde = el programa va a tirones
    let expected = Date.now() + 500
    this.lagProbe = setInterval(() => {
      const now = Date.now()
      this.lagMs = Math.max(this.lagMs ? this.lagMs * 0.7 : 0, now - expected)
      expected = now + 500
    }, 500)
    this.timer = setInterval(() => void this.sample(), 5000)
    void this.sample()
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer)
    if (this.lagProbe) clearInterval(this.lagProbe)
    this.timer = this.lagProbe = null
  }

  /** La ventana de proyección informa de los fotogramas de vídeo perdidos. */
  reportVideo(dropped: number, total: number): void {
    if (total >= 30) this.dropped = { pct: (dropped / total) * 100, at: Date.now() }
  }

  private async sample(): Promise<void> {
    const t = this.o.thresholds()
    if (!t.enabled || this.busy) return
    this.busy = true
    this.tick++
    try {
      // GPU cada 20 s y temperatura del equipo cada 60 s: lanzar typeperf cuesta ~0,4 s de procesador y PowerShell
      // aún más, así que se espacian (los avisos piden 30 s seguidos y siguen funcionando)
      const jobs: Promise<void>[] = []
      if (this.tick % 4 === 1) jobs.push(this.readGpu())
      if (this.tick % 12 === 1) jobs.push(this.readAcpi())
      await Promise.all(jobs)
      const now = Date.now()
      const reading: MonitorReading = {
        cpuUse: this.readCpu(),
        cpuTemp: this.cpuTemp,
        cpuTempSource: this.cpuTemp != null ? 'el sensor ACPI de la placa' : null,
        gpuUse: this.gpuUse,
        gpuTemp: this.gpuTemp,
        gpuName: this.gpuName,
        ramUse: Math.round((1 - freemem() / totalmem()) * 100),
        lagMs: this.lagMs != null ? Math.round(this.lagMs) : null,
        droppedPct: this.dropped && now - this.dropped.at < 12_000 ? Math.round(this.dropped.pct) : null
      }
      this.lagMs = null
      this.last = { reading, alerts: this.tracker.update(reading, t, now), at: now }
      this.o.onUpdate(this.last)
    } catch (e) {
      this.o.log.warn(`Vigilancia del equipo: ${e instanceof Error ? e.message : e}`)
    } finally {
      this.busy = false
    }
  }

  private readCpu(): number {
    const now = cpus()
    let idle = 0
    let total = 0
    now.forEach((c, i) => {
      const p = this.lastCpu[i]?.times
      if (!p) return
      const d = { user: c.times.user - p.user, nice: c.times.nice - p.nice, sys: c.times.sys - p.sys, irq: c.times.irq - p.irq, idle: c.times.idle - p.idle }
      idle += d.idle
      total += d.user + d.nice + d.sys + d.irq + d.idle
    })
    this.lastCpu = now
    return total > 0 ? Math.round((1 - idle / total) * 100) : 0
  }

  private async readGpu(): Promise<void> {
    if (this.hasTypeperf) {
      try {
        // una muestra de los motores 3D de todas las tarjetas; se suma por tarjeta y se toma la más ocupada
        const out = await run('typeperf', ['\\GPU Engine(*engtype_3D)\\Utilization Percentage', '-sc', '1'])
        const rows = out.split(/\r?\n/).filter((l) => l.startsWith('"'))
        const head = rows[0]?.split('","') ?? []
        const vals = rows[1]?.split('","') ?? []
        const per = new Map<string, number>()
        head.forEach((h, i) => {
          if (i === 0) return
          const luid = /luid_(0x[0-9a-f]+_0x[0-9a-f]+)/i.exec(h)?.[1] ?? 'gpu'
          per.set(luid, (per.get(luid) ?? 0) + (num(vals[i]) ?? 0))
        })
        if (!per.size) throw new Error('sin contadores de GPU')
        this.gpuUse = Math.min(100, Math.round(Math.max(...per.values())))
      } catch (e) {
        this.hasTypeperf = false
        this.gpuUse = null
        this.o.log.info(`Uso de GPU no disponible: ${e instanceof Error ? e.message : e}`)
      }
    }
    if (this.nvsmi) {
      try {
        const out = await run(this.nvsmi, ['--query-gpu=name,temperature.gpu', '--format=csv,noheader,nounits'])
        const [name, temp] = out.split(/\r?\n/)[0].split(',').map((s) => s.trim())
        this.gpuName = name || null
        const t = num(temp)
        // algunas gráficas de portátil dicen 0 °C cuando están en reposo o no tienen sensor: no es una medida real
        this.gpuTemp = t != null && t > 5 && t < 130 ? t : null
      } catch (e) {
        this.nvsmi = null
        this.gpuTemp = null
        this.o.log.info(`Temperatura de GPU no disponible: ${e instanceof Error ? e.message : e}`)
      }
    }
  }

  private async readAcpi(): Promise<void> {
    if (!this.hasAcpi) return
    try {
      const out = await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', '(Get-CimInstance -Namespace root/wmi -ClassName MSAcpi_ThermalZoneTemperature -ErrorAction Stop | Select-Object -First 1).CurrentTemperature'])
      const k = num(out.split(/\r?\n/)[0])
      const c = k != null ? Math.round(k / 10 - 273.15) : null
      if (c == null || c <= 5 || c >= 130) throw new Error(`lectura no válida (${out.trim()})`)
      this.cpuTemp = c
    } catch (e) {
      this.hasAcpi = false
      this.cpuTemp = null
      this.o.log.info(`Temperatura del equipo no disponible: ${e instanceof Error ? e.message : e}`)
    }
  }
}

const empty = (): MonitorReading => ({ cpuUse: null, cpuTemp: null, cpuTempSource: null, gpuUse: null, gpuTemp: null, gpuName: null, ramUse: null, lagMs: null, droppedPct: null })
