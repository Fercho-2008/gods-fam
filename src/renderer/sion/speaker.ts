/**
 * Respuestas habladas: SOLO por la salida elegida para el asistente (los cascos del operador).
 * Si esa salida no está, NO suena: nunca se cambia sola a otra que pueda oírse en la iglesia o en OBS.
 */
import { api } from '../api'
import { speakable } from '@shared/sion/speech'

export class SpeakerMissing extends Error {}

let current: HTMLAudioElement | null = null

/** Frases ya sintetizadas (texto+voz+velocidad → wav): las respuestas habituales suenan al instante. */
interface Voiced {
  bytes: Uint8Array<ArrayBuffer>
  /** velocidad de reproducción para el tono (voz natural de EDÉN, más aguda); 1 = normal */
  pitch: number
}
const cache = new Map<string, Voiced>()
const CACHE_MAX = 60
async function synth(text: string, voice: string, rate: number): Promise<Voiced | null> {
  const key = voice + '|' + rate + '|' + text
  const hit = cache.get(key)
  if (hit) {
    cache.delete(key)
    cache.set(key, hit) // la más usada queda al final
    return hit
  }
  const { wav, pitch } = await api('sion:speak', text, voice, rate)
  if (!wav) return null
  const got: Voiced = { bytes: Uint8Array.from(atob(wav), (c) => c.charCodeAt(0)), pitch: pitch && pitch > 0.5 && pitch < 2 ? pitch : 1 }
  cache.set(key, got)
  if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value as string)
  return got
}

/** Prepara de antemano las frases cortas que más se repiten (al encender el asistente o cambiar de voz). */
export async function warmUp(phrases: string[], voice: string, rate: number): Promise<void> {
  for (const p of phrases) await synth(p, voice, rate).catch(() => null)
}

/** Busca la salida por id y, si cambió el id, por nombre. Nunca la predeterminada de Windows. */
export async function resolveOutput(outId: string, outLabel: string): Promise<string | null> {
  if (!outId && !outLabel) return null
  const devs = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audiooutput')
  const byId = devs.find((d) => d.deviceId === outId && d.deviceId !== 'default' && d.deviceId !== 'communications')
  if (byId) return byId.deviceId
  const byLabel = outLabel ? devs.find((d) => d.label === outLabel && d.deviceId !== 'default' && d.deviceId !== 'communications') : undefined
  return byLabel?.deviceId ?? null
}

/**
 * Parte un texto largo en trozos de frases enteras (máx. `max` letras). Antes, un versículo con su explicación
 * (más de 400 letras) se rechazaba y no sonaba nada.
 */
export function speechChunks(text: string, max = 360): string[] {
  const out: string[] = []
  let cur = ''
  const sentences = text.match(/[^.!?]*[.!?]+[»"')\]]*\s*|[^.!?]+$/g) ?? [text]
  for (const s of sentences) {
    let piece = s.trim()
    while (piece.length > max) {
      // frase larguísima: se corta en la última coma o espacio antes del máximo
      const cut = Math.max(piece.lastIndexOf(', ', max), piece.lastIndexOf(' ', max))
      const at = cut > max / 2 ? cut + 1 : max
      if (cur) {
        out.push(cur)
        cur = ''
      }
      out.push(piece.slice(0, at).trim())
      piece = piece.slice(at).trim()
    }
    if (!piece) continue
    if (cur && (cur + ' ' + piece).length > max) {
      out.push(cur)
      cur = piece
    } else cur = cur ? cur + ' ' + piece : piece
  }
  if (cur) out.push(cur)
  return out.filter(Boolean)
}

let speakSeq = 0

/** Habla y espera a que termine. Lanza SpeakerMissing si los cascos no están. Los textos largos van por trozos. */
export async function speak(text: string, o: { voice: string; rate: number; volume: number; outId: string; outLabel: string }): Promise<void> {
  const sink = await resolveOutput(o.outId, o.outLabel)
  if (!sink) throw new SpeakerMissing('Los cascos del asistente no están conectados')
  const parts = speechChunks(speakable(text))
  const seq = ++speakSeq
  let next: Promise<Voiced | null> = parts.length ? synth(parts[0], o.voice, o.rate) : Promise.resolve(null)
  for (let i = 0; i < parts.length; i++) {
    const got = await next
    // el siguiente trozo se prepara mientras suena este
    next = i + 1 < parts.length ? synth(parts[i + 1], o.voice, o.rate).catch(() => null) : Promise.resolve(null)
    if (seq !== speakSeq) return // se mandó callar
    if (got) await playOne(got, sink, o.volume)
    if (seq !== speakSeq) return
  }
}

async function playOne(got: Voiced, sink: string, volume: number): Promise<void> {
  const { bytes, pitch } = got
  const url = URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' }))
  // solo se para el audio que sonara; NO stopSpeaking(), que cancelaría los trozos que faltan por decir
  // (fallo del 24-12-2026: las respuestas largas se cortaban tras el primer trozo)
  if (current) current.pause()
  const el = new Audio()
  current = el
  currentEnv = envelope(bytes)
  try {
    // primero la salida y después el audio: así nunca llega ni un instante a otro dispositivo
    await (el as HTMLAudioElement & { setSinkId(id: string): Promise<void> }).setSinkId(sink)
    el.volume = Math.max(0, Math.min(1, volume))
    el.src = url
    if (pitch !== 1) {
      // tono más agudo: más rápido sin conservar el tono (como en la prueba de voces de EDÉN)
      el.preservesPitch = false
      el.playbackRate = pitch
    }
    await new Promise<void>((ok, ko) => {
      el.onended = () => ok()
      el.onerror = () => ko(new Error('No se pudo reproducir la respuesta'))
      el.onpause = () => ok()
      el.play().catch(ko)
    })
  } finally {
    if (current === el) current = null
    URL.revokeObjectURL(url)
  }
}

/** Volumen de la voz en cada tramo de 30 ms (0–1), calculado del propio WAV antes de reproducirlo. */
let currentEnv: Float32Array | null = null
const ENV_MS = 30

function envelope(wav: Uint8Array): Float32Array | null {
  try {
    const v = new DataView(wav.buffer, wav.byteOffset, wav.byteLength)
    // busca los trozos «fmt » y «data» del WAV (PCM 16 bits)
    let p = 12
    let rate = 16000
    let ch = 1
    while (p + 8 <= wav.length) {
      const id = String.fromCharCode(wav[p], wav[p + 1], wav[p + 2], wav[p + 3])
      const size = v.getUint32(p + 4, true)
      if (id === 'fmt ') {
        ch = v.getUint16(p + 10, true)
        rate = v.getUint32(p + 12, true)
        if (v.getUint16(p + 22, true) !== 16) return null
      } else if (id === 'data') {
        const start = p + 8
        const n = Math.floor(Math.min(size, wav.length - start) / 2 / ch)
        const step = Math.max(1, Math.round((rate * ENV_MS) / 1000))
        const out = new Float32Array(Math.ceil(n / step))
        let peak = 0
        for (let k = 0; k < out.length; k++) {
          let sum = 0
          let m = 0
          for (let i = k * step; i < Math.min(n, (k + 1) * step); i += 2) {
            const s = v.getInt16(start + i * 2 * ch, true) / 32768
            sum += s * s
            m++
          }
          out[k] = m ? Math.sqrt(sum / m) : 0
          if (out[k] > peak) peak = out[k]
        }
        if (peak > 0) for (let k = 0; k < out.length; k++) out[k] = Math.min(1, out[k] / peak)
        return out
      }
      p += 8 + size + (size % 2)
    }
  } catch {
    /* WAV raro: la esfera usa un pulso suave */
  }
  return null
}

/** Volumen de lo que está diciendo el asistente ahora mismo (0–1), o null si no habla. */
export function speakingLevel(): number | null {
  const el = current
  if (!el || el.paused || !currentEnv) return null
  return currentEnv[Math.min(currentEnv.length - 1, Math.floor((el.currentTime * 1000) / ENV_MS))] ?? 0
}

/** Al apagar el asistente: fuera las frases guardadas (memoria libre). */
export function clearVoiceCache(): void {
  cache.clear()
  currentEnv = null
}

export function stopSpeaking(): void {
  speakSeq++
  if (current) {
    current.pause()
    current = null
  }
}
