/**
 * «Prepara el servicio» (0.6.0): SION pregunta paso a paso qué canciones, qué fuentes (cámaras) y qué imágenes o vídeos
 * añadir. «no» / «ninguna» pasa a lo siguiente; «déjalo» lo deja en paz y no insiste. Reglas puras para poder probarlas.
 */

export const PREP_STAGES = ['songs', 'sources', 'media'] as const
export type PrepStage = 0 | 1 | 2

const fold = (s: string): string =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[;]/g, ',').replace(/[¿?¡!.:]/g, ' ').replace(/\s+/g, ' ').replace(/\s*,\s*/g, ', ').replace(/^,\s*|,\s*$/g, '').trim()

/** Pregunta de cada paso. ``again`` = ya añadió algo en este paso (pregunta si hay más). ``names`` = lo que hay para elegir. */
export function prepQuestion(stage: PrepStage, again: boolean, names: string[] = []): string {
  if (stage === 0) return again ? '¿Alguna canción más?' : '¿Qué canciones añado? Dígame los títulos, o diga «no».'
  if (stage === 1) {
    if (again) return '¿Alguna fuente más?'
    const some = names.length && names.length <= 4 ? ` Tiene: ${names.join(', ').replace(/, ([^,]*)$/, ' y $1')}.` : ''
    return `¿Añado alguna cámara o fuente?${some}`
  }
  return again ? '¿Algún vídeo o imagen más?' : '¿Algún vídeo o imagen?'
}

export type PrepAnswer = { type: 'stop' } | { type: 'skip' } | { type: 'items'; names: string[]; whole: string }

/** Entiende la respuesta: parar del todo, pasar al siguiente paso o una lista de títulos. */
export function parsePrepAnswer(text: string): PrepAnswer {
  const t = fold(text)
    .replace(/^(no|si|vale),\s+/, (m) => (/^no/.test(m) ? 'no ' : ''))
    .replace(/^(oye|vale|bueno|pues|eh|em|a ver|mira)\s+/, '')
    .replace(/\s+(por favor|porfa|gracias)$/, '')
    .trim()
  if (/^(dejalo|dejalo ya|dejalo asi|dejame|para|parar|basta|ya esta|termina|terminamos|eso es todo|nada mas|listo|ya lo hago yo|lo hago yo|cancela|cancelar|olvidalo|no gracias dejalo|sal|salir)$/.test(t)) return { type: 'stop' }
  if (!t || /^(no|nop|ninguna|ninguno|ningunas|ningunos|nada|ningun|no gracias|no hace falta|paso|siguiente|ya no|no mas|ya|sin (canciones|fuentes|camaras|videos|imagenes|nada)|ninguna mas|ninguno mas|ninguna gracias|ninguno gracias)$/.test(t)) return { type: 'skip' }
  const body = t
    .replace(/^(si\s+)?(pon|ponme|anade|anademe|agrega|mete|añade|quiero|las canciones|la cancion|el video|la imagen|la camara|la fuente)\s+/, '')
    .replace(/^(las canciones|los videos|las imagenes|las camaras|las fuentes)\s+/, '')
  const names = body
    .split(/\s*,\s*|\s+y\s+(?:luego\s+|despues\s+)?|\s+luego\s+|\s+despues\s+/)
    .map((x) => x.replace(/^(la|el|los|las)\s+(cancion|video|imagen|camara|fuente)\s+/, '').replace(/^(la cancion|el video|la imagen|la camara|la fuente)\s+/, '').trim())
    .filter((x) => x.length > 1)
  // `whole` = todo junto, por si el título lleva «y» («Cristo y su amor»): se prueba antes de partirlo
  return names.length ? { type: 'items', names, whole: body } : { type: 'skip' }
}
