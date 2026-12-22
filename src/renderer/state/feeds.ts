/** Fuentes en directo (cámaras, capturadoras, cámara virtual de OBS): lista compartida y apertura del dispositivo. */
import { useEffect, useState } from 'react'
import type { Feed, FeedConfig } from '@shared/types'
import { api } from '../api'
import { emit, listen } from '../utils/events'

export function useFeeds(): Feed[] {
  const [items, setItems] = useState<Feed[]>([])
  useEffect(() => {
    const reload = (): void => void api('feeds:list').then(setItems).catch(() => setItems([]))
    reload()
    return listen('feeds-changed', reload)
  }, [])
  return items
}

export const feedsChanged = (): void => emit('feeds-changed')

export interface Devices {
  video: MediaDeviceInfo[]
  audio: MediaDeviceInfo[]
}

/** Lista de cámaras y entradas de sonido. Pide permiso una vez para que se vean sus nombres. */
export async function listDevices(): Promise<Devices> {
  const md = navigator.mediaDevices
  if (!md?.enumerateDevices) return { video: [], audio: [] }
  let all = await md.enumerateDevices()
  if (all.some((d) => !d.label)) {
    try {
      const s = await md.getUserMedia({ video: true, audio: true }).catch(() => md.getUserMedia({ video: true }))
      s.getTracks().forEach((t) => t.stop())
      all = await md.enumerateDevices()
    } catch {
      /* sin cámara o sin permiso: se listan sin nombre */
    }
  }
  return { video: all.filter((d) => d.kind === 'videoinput'), audio: all.filter((d) => d.kind === 'audioinput') }
}

/** Busca el dispositivo por su id; si cambió (otro puerto USB), por su nombre. */
function resolve(list: MediaDeviceInfo[], id: string | null, label: string): string | undefined {
  if (!id && !label) return undefined
  return (list.find((d) => d.deviceId === id) ?? list.find((d) => label && d.label === label))?.deviceId
}

/** Abre la fuente con su resolución y su sonido (el sonido solo si se pide y la fuente lo tiene). */
export async function openFeed(cfg: FeedConfig, withAudio: boolean): Promise<MediaStream> {
  const md = navigator.mediaDevices
  if (!md?.getUserMedia) throw new Error('Este equipo no permite usar cámaras')
  const devs = await md.enumerateDevices()
  const vid = resolve(devs.filter((d) => d.kind === 'videoinput'), cfg.videoDeviceId, cfg.videoLabel)
  if (!vid) throw new Error(cfg.videoLabel ? `No se encuentra «${cfg.videoLabel}». ¿Está conectada?` : 'Elige un dispositivo de vídeo')
  const aud = withAudio ? resolve(devs.filter((d) => d.kind === 'audioinput'), cfg.audioDeviceId, cfg.audioLabel) : undefined
  return md.getUserMedia({
    video: {
      deviceId: { exact: vid },
      ...(cfg.width ? { width: { ideal: cfg.width } } : {}),
      ...(cfg.height ? { height: { ideal: cfg.height } } : {}),
      ...(cfg.fps ? { frameRate: { ideal: cfg.fps } } : {})
    },
    // sonido tal cual llega (sin quitar eco ni ruido: es música o la mesa de sonido)
    audio: aud ? { deviceId: { exact: aud }, echoCancellation: false, noiseSuppression: false, autoGainControl: false } : false
  })
}
