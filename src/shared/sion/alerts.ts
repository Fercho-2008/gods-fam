/**
 * Avisos hablados de SION (0.6.0, decisión del usuario): temporizador a 10 segundos, cámara desconectada y vídeo que
 * acaba en 10 segundos. Reglas puras (sin pantalla ni tiempo real) para poder probarlas; las vigila sion/alerts.ts.
 * Cada aviso se dice UNA vez por cosa (por temporizador en marcha, por vídeo) para no repetirse.
 */

export const ALERT_TEXT = {
  timer: 'Quedan diez segundos del temporizador.',
  video: 'El vídeo termina en diez segundos.',
  camera: (label: string): string => `Se ha desconectado la cámara ${label}.`
}

export interface AlertInput {
  /** Temporizador en directo: clave de esta marcha (inicio) y si está en sus últimos 10 s; null = no hay */
  timer: { key: string; final: boolean } | null
  /** Vídeo en directo sin bucle: clave (archivo + vuelta) y segundos que le quedan; null = no hay */
  video: { key: string; left: number; duration: number } | null
}

export class AlertTracker {
  private said = new Set<string>()

  /** Avisos nuevos que tocan ahora. */
  check(i: AlertInput): string[] {
    const out: string[] = []
    if (i.timer?.final) {
      const k = 'timer:' + i.timer.key
      if (!this.said.has(k)) {
        this.said.add(k)
        out.push(ALERT_TEXT.timer)
      }
    }
    // vídeos cortos (≤ 20 s) no: el aviso llegaría casi al empezar
    if (i.video && i.video.duration > 20 && i.video.left <= 10 && i.video.left > 1) {
      const k = 'video:' + i.video.key
      if (!this.said.has(k)) {
        this.said.add(k)
        out.push(ALERT_TEXT.video)
      }
    }
    if (this.said.size > 200) this.said.clear()
    return out
  }
}
