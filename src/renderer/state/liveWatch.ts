/**
 * Señales del directo para quien vigila sin dibujar (avisos hablados de SION): el vídeo que se está reproduciendo
 * en esta ventana y las cámaras que se desconectan. Solo guarda referencias: no cuesta nada si nadie escucha.
 */
const videos = new Set<HTMLVideoElement>()

/** El vídeo del directo (con movimiento) se apunta al empezar y se borra al quitarse. */
export function noteLiveVideo(el: HTMLVideoElement, on: boolean): void {
  if (on) videos.add(el)
  else videos.delete(el)
}

/** El vídeo en marcha (no en bucle) que más se acerque al final. */
export function liveVideo(): HTMLVideoElement | null {
  let best: HTMLVideoElement | null = null
  for (const v of videos) {
    if (!v.isConnected || v.paused || v.loop || !Number.isFinite(v.duration)) continue
    if (!best || v.duration - v.currentTime < best.duration - best.currentTime) best = v
  }
  return best
}

const lostSubs = new Set<(label: string) => void>()

/** Una cámara en uso se ha desconectado (la avisa el grupo de flujos de feeds.ts). */
export function feedLost(label: string): void {
  lost.set(label, Date.now())
  lostSubs.forEach((f) => f(label))
}

const lost = new Map<string, number>()
const backSubs = new Set<(label: string, afterMs: number) => void>()

/** Una cámara que se había desconectado vuelve a dar imagen (SION puede aprender qué lo arregló). */
export function feedBack(label: string): void {
  const t = lost.get(label)
  if (t === undefined) return
  lost.delete(label)
  backSubs.forEach((f) => f(label, Date.now() - t))
}

export const isFeedLost = (label: string): boolean => lost.has(label)
export const lostFeeds = (): string[] => [...lost.keys()]

export function onFeedBack(f: (label: string, afterMs: number) => void): () => void {
  backSubs.add(f)
  return () => void backSubs.delete(f)
}

export function onFeedLost(f: (label: string) => void): () => void {
  lostSubs.add(f)
  return () => void lostSubs.delete(f)
}