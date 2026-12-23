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
      // la voz va EN DIRECTO al ordenador cada 250 ms: el asistente escucha al móvil (no a su propio micrófono)
      pttPart.current = 'start'
      pttSent.current = 0
      pttQueue.current = Promise.resolve(true)
      pttTimer.current = window.setInterval(() => sendPtt(false), 250)
    } catch {
      setPhase('idle')
      setNote('El móvil no deja usar el micrófono. Permítalo para esta página en los ajustes del navegador.')
    }
  }

  // ------------------------------------------------------------ pulsar y hablar, enviado en directo
  const pttTimer = useRef<number | null>(null)
  const pttPart = useRef<'start' | 'more' | 'end'>('start')
  const pttQueue = useRef<Promise<boolean>>(Promise.resolve(true))
  const pttSent = useRef(0)

  /** Envía lo grabado desde el último envío, en orden (cada trozo espera al anterior). false = hubo un problema. */
  const sendPtt = (last: boolean): Promise<boolean> => {
    const rate = mic.current?.ctx.sampleRate ?? 48000
    const pcm = toPcm16(chunks.current, rate)
    chunks.current = []
    if (!last && pcm.byteLength < 320) return pttQueue.current
    const part = last ? 'end' : pttPart.current
    if (!last) pttPart.current = 'more'
    pttSent.current += pcm.byteLength
    pttQueue.current = pttQueue.current.then(async (ok) => {
      if (!ok) return false
      try {
        const r = await fetch('/api/voice-stream?ptt=' + part, { method: 'POST', body: pcm, headers: { 'Content-Type': 'application/octet-stream' }, credentials: 'same-origin', cache: 'no-store' })
        if (r.ok) return true
        setNote(r.status === 503 ? `Active ${assistant.name} en el ordenador.` : r.status === 403 ? 'Este dispositivo no tiene permiso para proyectar.' : r.status === 409 ? 'Otro móvil está hablando con el asistente.' : 'No se pudo enviar. Vuelva a probar.')
        return false
      } catch {
        setNote('No se pudo enviar. Compruebe la Wi-Fi.')
        return false
      }
    })
    return pttQueue.current
  }

  const stop = async (): Promise<void> => {
    if (!recording.current) {
      if (phase === 'opening') setPhase('idle')
      return
    }
    recording.current = false
    if (stopTimer.current) clearTimeout(stopTimer.current)
    if (pttTimer.current) clearInterval(pttTimer.current)
    pttTimer.current = null
    releaseTimer.current = window.setTimeout(release, RELEASE_MS)
    const tooShort = pttSent.current + toPcm16(chunks.current, mic.current?.ctx.sampleRate ?? 48000).byteLength < RATE * 2 * 0.4
    setPhase('sending')
    await sendPtt(true)
    pttSent.current = 0
    setPhase('idle')
    if (tooShort) setNote('Mantenga pulsado mientras habla.')
  }

  // ------------------------------------------------------------ manos libres: el móvil hace de micrófono con «Oye …»
  const [free, setFree] = useState(false)
  const freeRef = useRef(false)
  const flushTimer = useRef<number | null>(null)
  const wakeLock = useRef<{ release(): Promise<void> } | null>(null)
  const sendingRef = useRef(false)

  const stopFree = (why?: string): void => {
    freeRef.current = false
    recording.current = false
    setFree(false)
    if (flushTimer.current) clearInterval(flushTimer.current)
    flushTimer.current = null
    chunks.current = []
    void wakeLock.current?.release().catch(() => {})
    wakeLock.current = null
    release()
    if (why) setNote(why)
  }

  const flush = async (): Promise<void> => {
    if (!freeRef.current || sendingRef.current || !chunks.current.length) return
    const pcm = toPcm16(chunks.current, mic.current?.ctx.sampleRate ?? 48000)
    chunks.current = []
    sendingRef.current = true
    try {
      const r = await fetch('/api/voice-stream', { method: 'POST', body: pcm, headers: { 'Content-Type': 'application/octet-stream' }, credentials: 'same-origin', cache: 'no-store' })
      if (r.status === 409) stopFree('Otro móvil está usando manos libres.')
      else if (r.status === 503) stopFree(`Active ${assistant.name} en el ordenador.`)
      else if (r.status === 401 || r.status === 403) stopFree('Este dispositivo no puede usar manos libres.')
    } catch {
      /* un trozo perdido no importa: el siguiente sigue */
    } finally {
      sendingRef.current = false
    }
  }

  const startFree = async (): Promise<void> => {
    if (!secure) {
      setNote('Para hablar desde el móvil, abra la dirección que empieza por https (la del código QR).')
      return
    }
    try {
      const m = await open()
      if (m.ctx.state === 'suspended') await m.ctx.resume()
      if (releaseTimer.current) clearTimeout(releaseTimer.current)
      chunks.current = []
      freeRef.current = true
      recording.current = true
      setFree(true)
      flushTimer.current = window.setInterval(() => void flush(), 250)
      // la pantalla no se apaga mientras está en manos libres (con la pantalla apagada el móvil corta el micrófono)
      wakeLock.current = (await (navigator as Navigator & { wakeLock?: { request(t: 'screen'): Promise<{ release(): Promise<void> }> } }).wakeLock?.request('screen').catch(() => null)) ?? null
      setNote(`Manos libres: diga «Oye ${assistant.name}» y la orden.`)
    } catch {
      stopFree('El móvil no deja usar el micrófono. Permítalo para esta página en los ajustes del navegador.')
    }
  }

  useEffect(() => {
    const onVis = (): void => {
      if (document.visibilityState === 'hidden' && freeRef.current) stopFree('Manos libres se ha parado al salir de la página. Vuelva a activarlo.')
    }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      document.removeEventListener('visibilitychange', onVis)
      if (freeRef.current) stopFree()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    if (disabled && freeRef.current) stopFree('Sin conexión con el ordenador: manos libres parado.')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disabled])

  const talking = assistant.status !== 'idle' && assistant.status !== 'error' && !!assistant.text
  const label = free
    ? `Diga «Oye ${assistant.name}»`
    : phase === 'rec' ? 'Suelte para enviar' : phase === 'sending' ? 'Enviando…' : `Mantener para hablar`
  return (
    <div className="pm" style={{ ['--pm' as string]: assistant.color }}>
      {(talking || note) && (
        <div className={'pm-bubble' + (note && !talking ? ' warn' : '')} role="status">
          {talking && <b>{assistant.name}</b>}
          <span>{talking ? assistant.text : note}</span>
        </div>
      )}
      <div className="pm-row">
        <button
          className={'pm-free' + (free ? ' on' : '')}
          disabled={disabled || !secure}
          aria-pressed={free}
          onClick={() => (free ? stopFree() : void startFree())}
          title="Escuchar siempre: se activa diciendo «Oye …», sin tocar el móvil"
        >
          Manos libres
        </button>
        <button
          className={'pm-btn ' + (free ? 'live' : phase) + (secure ? '' : ' off')}
          disabled={disabled}
          aria-label={free ? 'Parar manos libres' : `Mantener para hablar con ${assistant.name}`}
          onPointerDown={(e) => {
            if (free) return
            e.preventDefault()
            ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
            void start()
          }}
          onPointerUp={() => (free ? stopFree() : void stop())}
          onPointerCancel={() => !free && void stop()}
          onContextMenu={(e) => e.preventDefault()}
        >
          {secure ? <Mic size={30} /> : <MicOff size={28} />}
        </button>
      </div>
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
