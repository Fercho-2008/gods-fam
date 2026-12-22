import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import type { Logger } from '../logger'

/**
 * Voz de los asistentes: voces locales de Windows (WinRT SpeechSynthesis) en un PowerShell aparte que se queda abierto.
 * Devuelve el audio en WAV; la ventana lo reproduce SOLO por la salida elegida (cascos). Sin red, sin archivos.
 * Si el proceso falla, el programa sigue: se reinicia en la siguiente petición.
 */
const SCRIPT = String.raw`
$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = [Text.Encoding]::UTF8
[Console]::OutputEncoding = [Text.Encoding]::UTF8
[void][Windows.Media.SpeechSynthesis.SpeechSynthesizer, Windows.Media, ContentType = WindowsRuntime]
[void][Windows.Storage.Streams.DataReader, Windows.Storage.Streams, ContentType = WindowsRuntime]
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$as = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation` + '`' + String.raw`1' } | Select-Object -First 1
function Wait-Op($op, [Type]$t) { $task = $as.MakeGenericMethod($t).Invoke($null, @($op)); $task.Wait(); $task.Result }
$synth = New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer
$all = [Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices
[Console]::Out.WriteLine('{"ready":true}')
while ($true) {
  $line = [Console]::In.ReadLine()
  if ($null -eq $line) { break }
  $req = $line | ConvertFrom-Json
  try {
    if ($req.list) {
      $v = @($all | Where-Object { $_.Language -like 'es*' } | ForEach-Object { $_.DisplayName -replace '^Microsoft ', '' })
      [Console]::Out.WriteLine((@{ id = $req.id; voices = $v } | ConvertTo-Json -Compress))
      continue
    }
    $voice = $all | Where-Object { $_.DisplayName -like ('*' + $req.voice) } | Select-Object -First 1
    if (-not $voice) { $voice = $all | Where-Object { $_.DisplayName -like ('*' + $req.fallback) } | Select-Object -First 1 }
    if (-not $voice) { $voice = $all | Where-Object { $_.Language -like 'es*' } | Select-Object -First 1 }
    if ($voice) { $synth.Voice = $voice }
    try { $synth.Options.SpeakingRate = [double]$req.rate } catch {}
    $st = Wait-Op ($synth.SynthesizeTextToStreamAsync([string]$req.text)) ([Windows.Media.SpeechSynthesis.SpeechSynthesisStream])
    $r = New-Object Windows.Storage.Streams.DataReader($st.GetInputStreamAt(0))
    [void](Wait-Op ($r.LoadAsync([uint32]$st.Size)) ([uint32]))
    $b = New-Object byte[] $st.Size
    $r.ReadBytes($b)
    [Console]::Out.WriteLine((@{ id = $req.id; wav = [Convert]::ToBase64String($b); voice = ($voice.DisplayName -replace '^Microsoft ', '') } | ConvertTo-Json -Compress))
  } catch {
    [Console]::Out.WriteLine((@{ id = $req.id; error = $_.Exception.Message } | ConvertTo-Json -Compress))
  }
}
`

interface Pending {
  ok: (v: Record<string, unknown>) => void
  ko: (e: Error) => void
  timer: NodeJS.Timeout
}

export class SionVoice {
  private proc: ChildProcessWithoutNullStreams | null = null
  private ready: Promise<void> | null = null
  private next = 1
  private pending = new Map<number, Pending>()
  private buf = ''

  constructor(private log: Logger) {}

  private start(): Promise<void> {
    if (this.ready) return this.ready
    this.ready = new Promise<void>((ok, ko) => {
      if (process.platform !== 'win32') return ko(new Error('La voz solo está disponible en Windows'))
      const p = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', Buffer.from(SCRIPT, 'utf16le').toString('base64')], { windowsHide: true })
      this.proc = p
      const fail = (e: Error): void => {
        this.log.warn('Voz de SION: ' + e.message)
        this.stop()
        ko(e)
      }
      const startTimer = setTimeout(() => fail(new Error('la voz no arrancó a tiempo')), 15000)
      p.on('error', fail)
      p.on('exit', () => {
        if (this.proc === p) this.stop()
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
            clearTimeout(startTimer)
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

  private async ask(req: Record<string, unknown>, ms = 10000): Promise<Record<string, unknown>> {
    await this.start()
    const id = this.next++
    return new Promise((ok, ko) => {
      const timer = setTimeout(() => {
        this.pending.delete(id)
        ko(new Error('la voz tardó demasiado'))
      }, ms)
      this.pending.set(id, { ok, ko, timer })
      this.proc?.stdin.write(JSON.stringify({ ...req, id }) + '\n')
    })
  }

  /** Voces en español instaladas (nombres internos). */
  async voices(): Promise<string[]> {
    const r = await this.ask({ list: true })
    return Array.isArray(r.voices) ? (r.voices as string[]) : []
  }

  /** Texto → WAV en base64 y la voz que se usó de verdad. */
  async speak(text: string, voice: string, fallback: string, rate: number): Promise<{ wav: string; voice: string }> {
    const r = await this.ask({ text: text.slice(0, 400), voice, fallback, rate })
    return { wav: String(r.wav ?? ''), voice: String(r.voice ?? '') }
  }

  /** Cierra el proceso (al desactivar SION o salir). */
  stop(): void {
    for (const j of this.pending.values()) {
      clearTimeout(j.timer)
      j.ko(new Error('voz detenida'))
    }
    this.pending.clear()
    try {
      this.proc?.kill()
    } catch {
      /* ya cerrado */
    }
    this.proc = null
    this.ready = null
    this.buf = ''
  }
}
