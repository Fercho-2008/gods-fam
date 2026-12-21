/**
 * Ajuste automático del tamaño de letra (puro, sin DOM): busca el mayor tamaño entero entre `min` y `max`
 * para el que `fits(tamaño)` devuelve true. Si ni el mínimo cabe, devuelve el mínimo.
 * Lo usan la pantalla de proyección, las miniaturas y el editor, para que todos vean exactamente lo mismo.
 */
export function fitFontSize(min: number, max: number, fits: (size: number) => boolean): number {
  let lo = Math.ceil(min)
  let hi = Math.floor(max)
  if (hi < lo) return lo
  if (fits(hi)) return hi
  let best = lo
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (fits(mid)) {
      best = mid
      lo = mid + 1
    } else hi = mid - 1
  }
  return best
}

/** Medidas del lienzo virtual de proyección (todo se diseña a 1920x1080 y se escala). */
export const STAGE = { width: 1920, height: 1080 } as const

/** Tamaños de letra por estilo (en píxeles del lienzo de 1920x1080). */
export const FONT_LIMITS = {
  song: { min: 36, max: 112 },
  bible: { min: 30, max: 120 } // máximo: los versículos cortos no se ven desproporcionados
} as const
