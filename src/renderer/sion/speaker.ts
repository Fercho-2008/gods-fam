/**
 * Respuestas habladas: SOLO por la salida elegida para el asistente (los cascos del operador).
 * Si esa salida no está, NO suena: nunca se cambia sola a otra que pueda oírse en la iglesia o en OBS.
 */
import { api } from '../api'

export class SpeakerMissing extends Error {}

let current: HTMLAudioElement | null = null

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
  const { wav } = await api('sion:speak', text, o.voice, o.rate)
  if (!wav) return
  const bytes = Uint8Array.from(atob(wav), (c) => c.charCodeAt(0))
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
