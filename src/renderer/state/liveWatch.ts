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
  lostSubs.forEach((f) => f(label))
}

export function onFeedLost(f: (label: string) => void): () => void {
  lostSubs.add(f)
  return () => void lostSubs.delete(f)
}