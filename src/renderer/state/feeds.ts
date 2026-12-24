import { useSyncExternalStore } from 'react'
import { feedBack, feedLost } from './liveWatch'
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

// ---------------- Imagen compartida de cada fuente ----------------
// Varias vistas de la misma ventana (Preparado, En directo, miniatura) comparten el mismo flujo de la cámara:
// así pasar a directo es instantáneo, y la cámara se suelta unos segundos después de dejar de usarse.
interface PoolEntry { p: Promise<MediaStream>; n: number; ready: boolean; timer?: ReturnType<typeof setTimeout> }
const pool = new Map<string, PoolEntry>()
const RELEASE_MS = 4000

export const feedKey = (c: FeedConfig, audio: boolean): string =>
  [c.videoDeviceId, c.videoLabel, audio ? c.audioDeviceId : '-', c.width, c.height, c.fps].join('|')

export function acquireFeed(c: FeedConfig, audio: boolean): Promise<MediaStream> {
  const k = feedKey(c, audio)
  let e = pool.get(k)
  if (!e) {
    const entry: PoolEntry = { p: openFeed(c, audio), n: 0, ready: false }
    entry.p
      .then((s) => {
        entry.ready = true
        feedBack(c.videoLabel || 'la cámara')
        // cámara arrancada del USB, apagada o tapada por el controlador: se avisa (SION lo dice si está activo)
        // y se saca del grupo: al volver a abrirla (reopenFeeds) se pide una imagen nueva en lugar de la muerta
        for (const t of s.getVideoTracks())
          t.addEventListener('ended', () => {
            if (pool.get(k) !== entry) return
            pool.delete(k)
            if (entry.n > 0) feedLost(c.videoLabel || 'la cámara')
          })
      })
      .catch(() => pool.get(k) === entry && pool.delete(k))
    pool.set(k, entry)
    e = entry
  }
  clearTimeout(e.timer)
  e.n++
  return e.p
}

export function releaseFeed(c: FeedConfig, audio: boolean): void {
  const k = feedKey(c, audio)
  const e = pool.get(k)
  if (!e) return
  e.n--
  if (e.n > 0) return
  e.timer = setTimeout(() => {
    if (pool.get(k) !== e || e.n > 0) return
    pool.delete(k)
    void e.p.then((s) => s.getTracks().forEach((t) => t.stop())).catch(() => {})
  }, RELEASE_MS)
}

// ---------------- Volver a abrir las cámaras ----------------
let generation = 0
const genSubs = new Set<() => void>()
/** Todas las vistas de cámara vuelven a pedir su imagen (las sanas reutilizan la suya; las muertas abren una nueva). */
export function reopenFeeds(): void {
  generation++
  genSubs.forEach((f) => f())
}
export const useFeedGeneration = (): number => useSyncExternalStore((f) => (genSubs.add(f), () => void genSubs.delete(f)), () => generation)

/** ¿La cámara ya está abierta y dando imagen en esta ventana? */
export const feedIsReady = (c: FeedConfig, audio: boolean): boolean => !!pool.get(feedKey(c, audio))?.ready
