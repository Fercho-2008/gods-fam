/**
 * GOD'S FAM SUNDAY en el móvil: «mantener para hablar» con el asistente del ordenador.
 * El móvil solo graba (mientras se mantiene pulsado) y envía el audio al ordenador por la red local, cifrado;
 * el reconocimiento se hace en el ordenador, sin Internet. Lo que responde se oye en el ordenador y se lee aquí.
 */
import { useEffect, useRef, useState } from 'react'
import { Mic, MicOff } from 'lucide-react'
import type { SundayState } from '@shared/sunday'

const RATE = 16000
const MAX_MS = 14000
/** El micrófono se suelta si no se usa en este tiempo (el móvil deja de mostrar «micrófono en uso»). */
const RELEASE_MS = 45000

type Phase = 'idle' | 'opening' | 'rec' | 'sending'

export function PhoneMic({ assistant, disabled }: { assistant: NonNullable<SundayState['assistant']>; disabled: boolean }): JSX.Element {
  const [phase, setPhase] = useState<Phase>('idle')
  const [note, setNote] = useState<string | null>(null)
  const mic = useRef<{ stream: MediaStream; ctx: AudioContext; node: ScriptProcessorNode } | null>(null)
  const chunks = useRef<Float32Array[]>([])
  const recording = useRef(false)
  const stopTimer = useRef<number | null>(null)
  const releaseTimer = useRef<number | null>(null)
  const secure = window.isSecureContext && !!navigator.mediaDevices?.getUserMedia

  const release = (): void => {
    const m = mic.current
    mic.current = null
    m?.stream.getTracks().forEach((t) => t.stop())
    void m?.ctx.close().catch(() => {})
  }
  useEffect(() => () => release(), [])
  useEffect(() => {
    if (!note) return
    const t = setTimeout(() => setNote(null), 5000)
    return () => clearTimeout(t)
  }, [note])

  const open = async (): Promise<NonNullable<typeof mic.current>> => {
    if (mic.current) return mic.current
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } })
    const ctx = new AudioContext()
    const node = ctx.createScriptProcessor(4096, 1, 1)
    node.onaudioprocess = (e) => {
      if (recording.current) chunks.current.push(new Float32Array(e.inputBuffer.getChannelData(0)))
    }
    ctx.createMediaStreamSource(stream).connect(node)
    const mute = ctx.createGain()
    mute.gain.value = 0
    node.connect(mute)
    mute.connect(ctx.destination)
    mic.current = { stream, ctx, node }
    return mic.current
  }

  const start = async (): Promise<void> => {
    if (disabled || phase !== 'idle') return
    if (!secure) {
      setNote('Para hablar desde el móvil, abra la dirección que empieza por https (la del código QR).')
      return
    }
    if (releaseTimer.current) clearTimeout(releaseTimer.current)
    setPhase('opening')
    try {
      const m = await open()
      if (m.ctx.state === 'suspended') await m.ctx.resume()
      chunks.current = []
      recording.current = true
      setPhase('rec')
      navigator.vibrate?.(30)
      stopTimer.current = window.setTimeout(() => void stop(), MAX_MS)
    } catch {
      setPhase('idle')
      setNote('El móvil no deja usar el micrófono. Permítalo para esta página en los ajustes del navegador.')
    }
  }

  const stop = async (): Promise<void> => {
    if (!recording.current) {
      if (phase === 'opening') setPhase('idle')
      return
    }
    recording.current = false
    if (stopTimer.current) clearTimeout(stopTimer.current)
    const rate = mic.current?.ctx.sampleRate ?? 48000
    releaseTimer.current = window.setTimeout(release, RELEASE_MS)
    const pcm = toPcm16(chunks.current, rate)
    chunks.current = []
    if (pcm.byteLength < RATE * 2 * 0.4) {
      setPhase('idle')
      setNote('Mantenga pulsado mientras habla.')
      return
    }
    setPhase('sending')
    try {
      const r = await fetch('/api/voice', { method: 'POST', body: pcm, headers: { 'Content-Type': 'application/octet-stream' }, credentials: 'same-origin', cache: 'no-store' })
      if (r.status === 503) setNote(`Active ${assistant.name} en el ordenador.`)
      else if (r.status === 403) setNote('Este dispositivo no tiene permiso para proyectar.')
      else if (!r.ok) setNote('No se pudo enviar. Vuelva a probar.')
    } catch {
      setNote('No se pudo enviar. Compruebe la Wi-Fi.')
    } finally {
      setPhase('idle')
    }
  }

  const talking = assistant.status !== 'idle' && assistant.status !== 'error' && !!assistant.text
  const label = phase === 'rec' ? 'Suelte para enviar' : phase === 'sending' ? 'Enviando…' : `Hablar con ${assistant.name}`
  return (
    <div className="pm" style={{ ['--pm' as string]: assistant.color }}>
      {(talking || note) && (
        <div className={'pm-bubble' + (note ? ' warn' : '')} role="status">
          {!note && <b>{assistant.name}</b>}
          <span>{note ?? assistant.text}</span>
        </div>
      )}
      <button
        className={'pm-btn ' + phase + (secure ? '' : ' off')}
        disabled={disabled}
        aria-label={label}
        onPointerDown={(e) => {
          e.preventDefault()
          ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
          void start()
        }}
        onPointerUp={() => void stop()}
        onPointerCancel={() => void stop()}
        onContextMenu={(e) => e.preventDefault()}
      >
        {secure ? <Mic size={30} /> : <MicOff size={28} />}
      </button>
      <span className="pm-label">{label}</span>
    </div>
  )
}

/** Junta lo grabado, lo pasa a 16 kHz (media por tramos) y a enteros de 16 bits. */
export function toPcm16(parts: Float32Array[], rate: number): ArrayBuffer {
  const total = parts.reduce((n, p) => n + p.length, 0)
  const ratio = rate / RATE
  const n = Math.floor(total / ratio)
  const out = new Int16Array(n)
  let src = 0
  let pi = 0
  let po = 0
  const next = (): number => {
    while (pi < parts.length && po >= parts[pi].length) {
      pi++
      po = 0
    }
    return pi < parts.length ? parts[pi][po++] : 0
  }
  for (let i = 0; i < n; i++) {
    const end = Math.floor((i + 1) * ratio)
    let sum = 0
    let k = 0
    while (src < end) {
      sum += next()
      src++
      k++
    }
    const v = Math.max(-1, Math.min(1, k ? sum / k : 0))
    out[i] = v < 0 ? v * 0x8000 : v * 0x7fff
  }
  return out.buffer
}
