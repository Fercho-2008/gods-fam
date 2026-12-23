/**
 * Asistentes de voz de GOD'S FAM. El nombre visible, la voz de Windows y las formas de llamarlo viven SOLO aquí:
 * cambiar un nombre no obliga a tocar el resto del código.
 */
export type AssistantId = 'sion' | 'shalom' | 'eden'

export interface Assistant {
  id: AssistantId
  /** Nombre que se ve y se oye. */
  name: string
  /** Voz de Windows (nombre interno; nunca se enseña al usuario). */
  voice: string
  /** Lo que reconoce el modelo tras «oye» (variantes de acento y parecidas, comprobadas en tests/lab). */
  variants: string[]
  /** Colores de la esfera: principal, secundario y núcleo (RGB). */
  colors: [number, number, number][]
  /** Color de la esfera mientras piensa (procesando), elegido por el usuario el 23-12-2026. */
  thinking: [number, number, number]
}

export const ASSISTANTS: Record<AssistantId, Assistant> = {
  sion: { id: 'sion', name: 'SION', voice: 'Pablo', variants: ['sión', 'sion', 'sí on', 'si on', 'zion'], colors: [[255, 45, 35], [255, 190, 70], [255, 245, 225]], thinking: [255, 196, 40] },
  shalom: { id: 'shalom', name: 'SHALOM', voice: 'Helena', variants: ['shalom', 'salón', 'jalón'], colors: [[240, 244, 255], [175, 200, 235], [255, 255, 255]], thinking: [100, 185, 255] },
  eden: { id: 'eden', name: 'EDÉN', voice: 'Laura', variants: ['edén', 'eden'], colors: [[45, 220, 115], [248, 195, 75], [235, 255, 240]], thinking: [30, 215, 205] }
}

/** Voz que existe en todos los Windows en español: se usa si falta la del asistente. */
export const FALLBACK_VOICE = 'Helena'

/** Palabras señuelo: absorben lo que se parece a un nombre sin serlo (sin ellas saltaba con cualquier «oye s…»). */
const DECOYS = ['oye', 'canción', 'visión', 'misión', 'son', 'del', 'edificio', 'hermano', 'cómo estás', 'ven']

/** Gramática del detector: todas las llamadas posibles + señuelos. */
export function wakeGrammar(): string[] {
  const calls = Object.values(ASSISTANTS).flatMap((a) => a.variants.map((v) => 'oye ' + v))
  return [...calls, ...DECOYS, '[unk]']
}

/**
 * ¿El texto reconocido es una llamada? Solo hay un asistente activo a la vez: decir el nombre de otro también lo
 * despierta (aceptado por el usuario). «oye» delante es obligatorio.
 */
export function isWakeCall(text: string): boolean {
  const t = text.trim().toLowerCase()
  if (!t.startsWith('oye ')) return false
  const rest = t.slice(4)
  return Object.values(ASSISTANTS).some((a) => a.variants.some((v) => rest === v || rest.startsWith(v + ' ')))
}

/** Quita «oye <nombre>» del principio de una frase («oye sión pon génesis…» → «pon génesis…»). */
export function stripWake(text: string): string {
  let t = text.trim().toLowerCase().replace(/^oye\s+/, '')
  for (const a of Object.values(ASSISTANTS)) {
    for (const v of [...a.variants].sort((x, y) => y.length - x.length)) {
      if (t === v) return ''
      if (t.startsWith(v + ' ')) return t.slice(v.length + 1).trim()
    }
  }
  return t
}

/** «oye» tal como lo confunde a veces el reconocedor al hablar rápido. */
const OYE_LIKE = /^(oye|oyes|oyen|oyé|hoy|olle|oie|oí|oe|oyé)$/

/**
 * Como stripWake, pero también quita «oye» + el nombre mal oído («oyes cien proyecta…» → «proyecta…»).
 * Devuelve '' si solo era la llamada.
 */
export function stripWakeLoose(text: string): string {
  const t = stripWake(text)
  const w = t.split(' ').filter(Boolean)
  if (w.length && OYE_LIKE.test(w[0])) return w.slice(2).join(' ')
  return t
}

/** Confianza mínima por palabra según la sensibilidad (1 tolerante … 5 exigente). */
export const wakeMinConf = (sensitivity: number): number => [0.35, 0.5, 0.62, 0.74, 0.85][Math.min(5, Math.max(1, sensitivity)) - 1]
