/**
 * GOD'S FAM CHECK en la interfaz: une lo que comprueba el proceso principal con lo que solo se puede probar aquí
 * (cámaras y reproducción real de los vídeos) y guarda el último informe y el estado del equipo.
 * Solo lee: nunca cambia canciones, servicios, archivos ni ajustes.
 */
import { useSyncExternalStore } from 'react'
import { checkItemKey, type CheckItem, type CheckReport, type MonitorAlert, type MonitorSnapshot } from '@shared/check'
import type { FeedConfig, MediaItem } from '@shared/types'
import { api } from '../api'
import { acquireFeed, releaseFeed } from './feeds'
import { sionIssues, sionPassed } from '@shared/sion/check'
import { ASSISTANTS } from '@shared/sion/assistants'
import { getSion } from '../sion/store'

interface CheckState {
  report: CheckReport | null
  running: boolean
  monitor: MonitorSnapshot | null
  /** Avisos cerrados por el usuario: no vuelven hasta pasados unos minutos (o hasta que el problema se vaya y vuelva). */
  dismissed: Record<string, number>
  /** El informe del arranque tiene algo que contar (aviso discreto al lado). */
  startupNotice: boolean
}

let state: CheckState = { report: null, running: false, monitor: null, dismissed: {}, startupNotice: false }
const subs = new Set<() => void>()
const set = (p: Partial<CheckState>): void => {
  state = { ...state, ...p }
  subs.forEach((f) => f())
}
export const useCheck = (): CheckState =>
  useSyncExternalStore((f) => (subs.add(f), () => void subs.delete(f)), () => state)

export function initMonitor(): () => void {
  void api('monitor:get').then((m) => m.at && set({ monitor: m })).catch(() => {})
  return window.gf.on('monitor:update', (m) => {
    const snap = m as MonitorSnapshot
    // si un problema se resolvió, se olvida que se cerró su aviso (si vuelve, se avisa otra vez)
    const active = new Set(snap.alerts.map((a) => a.key))
    const dismissed = Object.fromEntries(Object.entries(state.dismissed).filter(([k]) => k.startsWith('check') || active.has(k as MonitorAlert['key'])))
    set({ monitor: snap, dismissed })
  })
}

export function dismissAlert(key: string): void {
  set({ dismissed: { ...state.dismissed, [key]: Date.now() } })
}
export const hideStartupNotice = (): void => set({ startupNotice: false })

/** Ejecuta todas las comprobaciones. `startup` = la breve del arranque (sin abrir cámaras, para no molestar). */
export async function runCheck(startup = false): Promise<CheckReport> {
  if (state.running && state.report) return state.report
  set({ running: true })
  try {
    const main = await api('check:run')
    const items = [...main.items]
    const skipped = [...main.skipped]
    await checkVideos(items, skipped).catch((e) => skipped.push(`Reproducción de vídeos: ${e instanceof Error ? e.message : e}`))
    if (startup) skipped.push('Cámaras: se prueban al pulsar «Volver a comprobar» (no se abren al iniciar).')
    else await checkFeeds(items, skipped).catch((e) => skipped.push(`Cámaras: ${e instanceof Error ? e.message : e}`))
    const passed: string[] = []
    await checkSion(items, passed).catch((e) => skipped.push(`Asistente de voz: ${e instanceof Error ? e.message : e}`))
    const order = { error: 0, warning: 1, tip: 2 }
    items.sort((a, b) => order[a.level] - order[b.level])
    const report: CheckReport = { ranAt: Date.now(), items, skipped, passed }
    const hidden = new Set((await api('settings:get').catch(() => null))?.check.hidden ?? [])
    set({ report, running: false, startupNotice: startup && items.some((i) => i.level !== 'tip' && !hidden.has(checkItemKey(i))) })
    return report
  } catch (e) {
    set({ running: false })
    throw e
  }
}

// ------------------------------------------------------------ vídeos: ¿se pueden reproducir de verdad?

/** Prueba los vídeos que se van a usar (servicio y fondos por defecto): que se abran y tengan imagen. */
async function checkVideos(items: CheckItem[], skipped: string[]): Promise<void> {
  const [service, settings, media] = await Promise.all([api('services:current'), api('settings:get'), api('media:list')])
  const ids = new Set<string>()
  for (const it of service.items) if (it.kind === 'video' && it.refId) ids.add(it.refId)
  const p = settings.projection
  for (const id of [p.songBackgroundId, p.bibleBackgroundId, p.timerBackgroundId, p.logoId]) if (id) ids.add(id)
  const videos = media.filter((m) => m.kind === 'video' && ids.has(m.id) && !items.some((i) => i.detail?.startsWith(m.path)))
  if (!videos.length) return
  if (videos.length > 12) skipped.push(`Reproducción: solo se prueban los 12 primeros vídeos de ${videos.length}.`)
  for (const m of videos.slice(0, 12)) {
    const r = await probeVideo(m)
    if (r === 'error') items.push({ level: 'error', area: 'media', title: `«${m.name}» no se puede reproducir`, detail: m.path, fix: 'El formato o el códec no es compatible. Conviértelo a MP4 (H.264) con un conversor gratuito como HandBrake.' })
    else if (r === 'noimage') items.push({ level: 'error', area: 'media', title: `«${m.name}» se abre pero no tiene imagen`, detail: m.path, fix: 'Seguramente usa un códec de vídeo no compatible (p. ej. HEVC/H.265). Conviértelo a MP4 (H.264).' })
    else if (r === 'timeout') items.push({ level: 'warning', area: 'media', title: `«${m.name}» tarda mucho en abrirse`, detail: m.path, fix: 'Puede estar en un disco lento o en red. Cópialo al disco del ordenador y vuelve a añadirlo.' })
    else if (r.w > 1920 || r.h > 1080) items.push({ level: 'tip', area: 'media', title: `«${m.name}» es de ${r.w}×${r.h}`, detail: m.path, fix: 'Los vídeos de más de 1080p cargan mucho este equipo. Una versión en 1920×1080 se verá igual en el proyector y irá más fluida.' })
  }
}

function probeVideo(m: MediaItem): Promise<'error' | 'noimage' | 'timeout' | { w: number; h: number }> {
  return new Promise((resolve) => {
    const v = document.createElement('video')
    v.muted = true
    v.preload = 'metadata'
    const done = (r: 'error' | 'noimage' | 'timeout' | { w: number; h: number }): void => {
      clearTimeout(t)
      v.removeAttribute('src')
      v.load()
      resolve(r)
    }
    const t = setTimeout(() => done('timeout'), 8000)
    v.onerror = () => done('error')
    v.onloadedmetadata = () => done(v.videoWidth > 0 ? { w: v.videoWidth, h: v.videoHeight } : 'noimage')
    v.src = `gfmedia://${m.id}`
  })
}

// ------------------------------------------------------------ cámaras y fuentes

async function checkFeeds(items: CheckItem[], skipped: string[]): Promise<void> {
  const md = navigator.mediaDevices
  if (!md?.enumerateDevices) {
    skipped.push('Cámaras: este equipo no permite usar cámaras.')
    return
  }
  const [feeds, service, devices] = await Promise.all([api('feeds:list'), api('services:current'), md.enumerateDevices()])
  const cams = devices.filter((d) => d.kind === 'videoinput')
  const inService = new Set(service.items.filter((i) => i.kind === 'camera').map((i) => i.refId))
  if (!feeds.length) {
    if (cams.length) items.push({ level: 'tip', area: 'feeds', title: `Hay ${cams.length === 1 ? '1 cámara conectada' : `${cams.length} cámaras conectadas`} sin configurar`, detail: cams.map((c) => c.label || 'Cámara sin nombre').join(' · '), fix: 'Si la vas a usar, créala en Medios → Fuentes → «Nueva fuente».' })
    return
  }
  for (const f of feeds) {
    const lvl = inService.has(f.id) ? 'error' : 'warning'
    const dev = cams.find((d) => d.deviceId === f.videoDeviceId) ?? cams.find((d) => f.videoLabel && d.label === f.videoLabel)
    if (!dev) {
      items.push({ level: lvl, area: 'feeds', title: `La fuente «${f.name}» no está conectada`, detail: f.videoLabel || undefined, fix: f.videoLabel.includes('OBS') ? 'En OBS pulsa «Iniciar cámara virtual» y vuelve a comprobar.' : 'Conecta la cámara o la capturadora (o abre su programa, como NVIDIA Broadcast) y vuelve a comprobar.' })
      continue
    }
    const r = await probeFeed(f)
    if (r.error) items.push({ level: lvl, area: 'feeds', title: `La fuente «${f.name}» no responde`, detail: r.error, fix: 'Puede estar en uso por otro programa (Zoom, OBS, Cámara de Windows). Ciérralo, o desconecta y vuelve a conectar el USB.' })
    else if (r.black) items.push({ level: 'warning', area: 'feeds', title: `La fuente «${f.name}» se ve negra (posible falta de señal)`, detail: `${r.w}×${r.h}`, fix: 'Comprueba que la cámara esté encendida, con la tapa quitada y el cable HDMI bien conectado a la capturadora.' })
    else if (f.width && f.height && (r.w !== f.width || r.h !== f.height)) items.push({ level: 'tip', area: 'feeds', title: `La fuente «${f.name}» da ${r.w}×${r.h} en lugar de ${f.width}×${f.height}`, fix: 'El dispositivo no admite la resolución pedida. Elige otra en el editor de la fuente o déjala en «Automática».' })
  }
}

async function probeFeed(f: FeedConfig): Promise<{ error?: string; black?: boolean; w: number; h: number }> {
  let stream: MediaStream
  try {
    stream = await withTimeout(acquireFeed(f, false), 8000)
  } catch (e) {
    releaseFeed(f, false)
    return { error: e instanceof Error ? e.message : String(e), w: 0, h: 0 }
  }
  const v = document.createElement('video')
  v.muted = true
  v.srcObject = stream
  try {
    await v.play()
    await withTimeout(new Promise<void>((res) => (v.videoWidth ? res() : (v.onloadeddata = () => res()))), 5000)
    await new Promise((r) => setTimeout(r, 600))
    // imagen diminuta: ¿está todo negro?
    const c = document.createElement('canvas')
    c.width = 32
    c.height = 18
    const g = c.getContext('2d', { willReadFrequently: true })!
    g.drawImage(v, 0, 0, 32, 18)
    const px = g.getImageData(0, 0, 32, 18).data
    let max = 0
    for (let i = 0; i < px.length; i += 4) max = Math.max(max, px[i], px[i + 1], px[i + 2])
    return { black: max < 12, w: v.videoWidth, h: v.videoHeight }
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'sin imagen', w: 0, h: 0 }
  } finally {
    v.srcObject = null
    releaseFeed(f, false)
  }
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error('no responde (tiempo agotado)')), ms))])
}

// ------------------------------------------------------------ asistente de voz (SION / SHALOM / EDÉN)

/** Micrófono, cascos, oídos, voces, cerebro y silencio. Solo si el asistente está encendido. */
async function checkSion(items: CheckItem[], passed: string[]): Promise<void> {
  const settings = await api('settings:get')
  const c = settings.sion
  if (!c?.enabled) return
  const safe = <T,>(p: Promise<T>): Promise<T | null> => p.catch(() => null)
  const [devices, ears, natural, brain, voices] = await Promise.all([
    safe(navigator.mediaDevices?.enumerateDevices() ?? Promise.resolve([] as MediaDeviceInfo[])),
    c.ears ? safe(api('sion:ears')) : null,
    c.natural ? safe(api('sion:natural')) : null,
    c.advanced ? safe(api('sion:brain')) : null,
    safe(api('sion:voices'))
  ])
  const v = getSion()
  const a = ASSISTANTS[c.assistant] ?? ASSISTANTS.sion
  const input = {
    enabled: true, name: a.name, status: v.status, statusText: v.text, micProblem: v.micProblem, outProblem: v.outProblem,
    mics: (devices ?? []).filter((d) => d.kind === 'audioinput').length,
    earsOn: !!c.ears, ears, naturalOn: !!c.natural, natural, advanced: !!c.advanced, brain, silent: !!c.silent,
    windowsVoices: Array.isArray(voices) ? voices.length : 1,
    micLabel: c.micLabel, outLabel: c.outLabel, brainWhy: (brain as { why?: string } | null)?.why
  }
  for (const i of sionIssues(input)) items.push(i)
  passed.push(...sionPassed(input))
}
