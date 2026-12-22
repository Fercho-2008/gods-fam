/**
 * Respuestas habladas: SOLO por la salida elegida para el asistente (los cascos del operador).
 * Si esa salida no está, NO suena: nunca se cambia sola a otra que pueda oírse en la iglesia o en OBS.
 */
import { api } from '../api'

export class SpeakerMissing extends Error {}

let current: HTMLAudioElement | null = null

/** Frases ya sintetizadas (texto+voz+velocidad → wav): las respuestas habituales suenan al instante. */
const cache = new Map<string, Uint8Array<ArrayBuffer>>()
const CACHE_MAX = 60
async function synth(text: string, voice: string, rate: number): Promise<Uint8Array<ArrayBuffer> | null> {
  const key = voice + '|' + rate + '|' + text
  const hit = cache.get(key)
  if (hit) {
    cache.delete(key)
    cache.set(key, hit) // la más usada queda al final
    return hit
  }
  const { wav } = await api('sion:speak', text, voice, rate)
  if (!wav) return null
  const bytes = Uint8Array.from(atob(wav), (c) => c.charCodeAt(0))
  cache.set(key, bytes)
  if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value as string)
  return bytes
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

/** Habla y espera a que termine. Lanza SpeakerMissing si los cascos no están. */
export async function speak(text: string, o: { voice: string; rate: number; volume: number; outId: string; outLabel: string }): Promise<void> {
  const sink = await resolveOutput(o.outId, o.outLabel)
  if (!sink) throw new SpeakerMissing('Los cascos del asistente no están conectados')
  const bytes = await synth(text, o.voice, o.rate)
  if (!bytes) return
  const url = URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' }))
  stopSpeaking()
  const el = new Audio()
  current = el
  try {
    // primero la salida y después el audio: así nunca llega ni un instante a otro dispositivo
    await (el as HTMLAudioElement & { setSinkId(id: string): Promise<void> }).setSinkId(sink)
    el.volume = Math.max(0, Math.min(1, o.volume))
    el.src = url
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

export function stopSpeaking(): void {
  if (current) {
    current.pause()
    current = null
  }
}
