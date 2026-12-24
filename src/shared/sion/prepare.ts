/**
 * «Prepara el servicio» (0.6.0): SION pregunta paso a paso qué canciones, qué fuentes (cámaras) y qué imágenes o vídeos
 * añadir. «no» / «ninguna» pasa a lo siguiente; «déjalo» lo deja en paz y no insiste. Reglas puras para poder probarlas.
 */

import { nameScore } from './names'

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

export type PrepAnswer = { type: 'stop' } | { type: 'skip' } | { type: 'which' } | { type: 'items'; names: string[]; whole: string }

/** Entiende la respuesta: parar del todo, pasar al siguiente paso o una lista de títulos. */
export function parsePrepAnswer(text: string): PrepAnswer {
  const t = fold(text)
    .replace(/^(no|si|vale),\s+/, (m) => (/^no/.test(m) ? 'no ' : ''))
    .replace(/^(oye|vale|bueno|pues|eh|em|a ver|mira)\s+/, '')
    .replace(/\s+(por favor|porfa|gracias)$/, '')
    .trim()
  // «sí» a secas (a «¿Añado alguna cámara?»): no es un título, se pregunta cuál
  if (/^(si|vale|claro|venga|de acuerdo|ok|bueno|si claro|si por favor|si quiero|si una|si alguna)$/.test(t)) return { type: 'which' }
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

// ------------------------------------------------------------------------------------------------ modo avanzado
/**
 * Modo avanzado: el cerebro entiende la respuesta y la convierte en pasos (petición del usuario, 24-12-2026: «que piense,
 * que interprete si es una fuente o le estoy preguntando»; «déjame pensar», «pon esta primero»).
 */
export type PrepStep =
  | { type: 'add'; titles: string[]; kind?: 'song' | 'camera' | 'media' }
  | { type: 'move'; title: string; position: number | 'first' | 'last' }
  | { type: 'remove'; title: string }
  | { type: 'next' }
  | { type: 'stop' }
  | { type: 'wait' }
  | { type: 'which' }
  | { type: 'answer'; text: string }
  | { type: 'list'; what: 'options' | 'service' }

const fn = (name: string, description: string, properties: Record<string, unknown> = {}, required: string[] = []) => ({
  type: 'function' as const,
  function: { name, description, parameters: { type: 'object', properties, required } }
})

export const PREP_TOOLS = [
  fn('anadir', 'Añade al servicio lo que el usuario nombra (títulos tal como aparecen en la lista de lo que hay).', {
    titulos: { type: 'array', items: { type: 'string' } },
    tipo: { type: 'string', enum: ['cancion', 'fuente', 'medio'], description: 'solo si no es lo que se está preguntando ahora' }
  }, ['titulos']),
  fn('mover', 'Cambia de sitio algo que YA está en el servicio («pon esta primero», «la última al final», «Sublime gracia la tercera»).', {
    titulo: { type: 'string', description: 'título del elemento del servicio; «esta» = lo último añadido' },
    posicion: { type: 'string', description: '«primero», «ultimo» o un número (1 = el primero)' }
  }, ['titulo', 'posicion']),
  fn('quitar', 'Quita del servicio algo que ya está.', { titulo: { type: 'string' } }, ['titulo']),
  fn('pasar', 'No quiere nada más de lo que se pregunta ahora («no», «ninguna», «nada más»): pasar a la siguiente pregunta.'),
  fn('terminar', 'Quiere dejar de preparar («déjalo», «ya lo hago yo», «eso es todo»).'),
  fn('esperar', 'Necesita tiempo para pensar («déjame pensar», «espera», «un momento»).'),
  fn('preguntar_cual', 'Dice que sí pero no dice cuál («sí», «vale, alguna»).'),
  fn('listar', 'Pregunta qué hay para elegir («¿qué canciones tengo?», «¿qué cámaras hay?») o qué lleva el servicio («¿qué llevamos?»). El programa lo lee.', {
    que: { type: 'string', enum: ['disponibles', 'servicio'] }
  }, ['que']),
  fn('responder', 'Comenta algo o pregunta otra cosa que no sea una lista: respuesta breve, en español.', { texto: { type: 'string' } }, ['texto'])
]

export interface PrepContext {
  stage: PrepStage
  question: string
  /** títulos del servicio, en orden */
  service: string[]
  /** lo que hay para elegir en esta pregunta (como mucho ~40) */
  options: string[]
  /** lo último añadido (para «esta», «esa») */
  last?: string
}

/**
 * Instrucciones fijas (siempre iguales: así el cerebro reutiliza lo ya leído y contesta en 2–4 s en vez de ~17 s).
 * Lo que cambia (servicio, opciones, la pregunta) va en el mensaje del usuario: prepUserMessage.
 */
export function prepSystemPrompt(): string {
  return [
    'Eres SION y ayudas a preparar el servicio de una iglesia en GOD\'S FAM. Respondes SOLO llamando a herramientas.',
    'Cada mensaje trae: lo que se está preguntando, el servicio actual, lo que hay para elegir y lo que ha dicho el usuario.',
    'Usa los títulos exactos de las listas. Si dice varias cosas, llama a varias herramientas en orden.',
    'Si el nombre no se parece a nada, llama igual a «anadir» con lo que dijo (el programa dirá que no lo encuentra).',
    '«Sí» sin decir cuál = preguntar_cual. «¿Qué hay?», «¿qué tengo?», «¿qué llevamos?» = listar. Nunca inventes títulos.'
  ].join('\n')
}

export function prepUserMessage(c: PrepContext, text: string): string {
  const what = ['canciones', 'cámaras o fuentes', 'vídeos o imágenes'][c.stage]
  return [
    `Se pregunta por ${what}: «${c.question}»`,
    `Servicio actual: ${c.service.length ? c.service.map((s, i) => `${i + 1}. ${s}`).join('; ') : 'vacío'}.`,
    c.last ? `Lo último añadido: ${c.last}.` : '',
    `Hay para elegir: ${c.options.length ? c.options.join('; ') : 'nada'}.`,
    `El usuario dice: «${text}»`
  ].filter(Boolean).join('\n')
}
/** Herramientas pedidas por el cerebro → pasos. Lo que no se entiende se ignora. */
export function stepsFromCalls(calls: { name: string; args: Record<string, unknown> }[]): PrepStep[] {
  const out: PrepStep[] = []
  const str = (x: unknown): string => (typeof x === 'string' ? x.trim() : typeof x === 'number' ? String(x) : '')
  for (const { name, args } of calls) {
    if (name === 'anadir') {
      const raw = Array.isArray(args.titulos) ? args.titulos : [args.titulos ?? args.titulo]
      const titles = raw.map(str).filter(Boolean)
      const kind = ({ cancion: 'song', fuente: 'camera', medio: 'media' } as const)[str(args.tipo) as 'cancion' | 'fuente' | 'medio']
      if (titles.length) out.push({ type: 'add', titles, ...(kind ? { kind } : {}) })
    } else if (name === 'mover') {
      const p = fold(str(args.posicion))
      const position = /^(primer|1\b|uno|al principio|el primero|la primera)/.test(p) ? 'first' : /(ultim|final)/.test(p) ? 'last' : Number(/\d+/.exec(p)?.[0] ?? NaN)
      if (str(args.titulo) && (typeof position === 'string' || position >= 1)) out.push({ type: 'move', title: str(args.titulo), position })
    } else if (name === 'quitar') {
      if (str(args.titulo)) out.push({ type: 'remove', title: str(args.titulo) })
    } else if (name === 'pasar') out.push({ type: 'next' })
    else if (name === 'terminar') out.push({ type: 'stop' })
    else if (name === 'esperar') out.push({ type: 'wait' })
    else if (name === 'preguntar_cual') out.push({ type: 'which' })
    else if (name === 'listar') out.push({ type: 'list', what: /servicio|llev/.test(fold(str(args.que))) ? 'service' : 'options' })
    else if (name === 'responder' && str(args.texto)) out.push({ type: 'answer', text: str(args.texto).slice(0, 300) })
  }
  return out
}

/** Nueva posición de un elemento (índices desde 0). */
export function moveIndex(len: number, from: number, position: number | 'first' | 'last'): number {
  const to = position === 'first' ? 0 : position === 'last' ? len - 1 : Math.min(len - 1, Math.max(0, position - 1))
  return from < 0 ? -1 : to
}
/**
 * Respuestas inequívocas, sin esperar al cerebro (al momento y sin fallos del modelo pequeño): pensar, «sí» a secas,
 * «no», «déjalo», «¿qué tengo?», «¿qué llevamos?». null = que lo piense el cerebro.
 */
export function prepQuick(text: string): PrepStep[] | null {
  const t = fold(text).replace(/,/g, ' ').replace(/\s+/g, ' ').replace(/^(oye|vale|bueno|pues|eh|em|mira)\s+/, '').trim()
  if (/^(dejame|deja me|espera|esperame|un momento|un segundo|un momentito|dame un (momento|segundo|minuto)|a ver( que)?|tengo que pensar|lo pienso|voy a pensar|estoy pensando|deja que (lo )?piense|dejame (que )?(lo )?(pensar|piense|mirar|mire|ver|vea))\b/.test(t)) return [{ type: 'wait' }]
  if (/\b(que|cuales)\b.*\b(llevamos|lleva|hay en el servicio|tiene el servicio|tenemos puestas?|he puesto|hemos puesto)\b/.test(t)) return [{ type: 'list', what: 'service' }]
  if (/^(que|cuales|dime (que|las|los))\b.*\b(tengo|hay|tenemos|puedo elegir|tienes)\b/.test(t)) return [{ type: 'list', what: 'options' }]
  const a = parsePrepAnswer(text)
  if (a.type === 'which') return [{ type: 'which' }]
  if (a.type === 'stop') return [{ type: 'stop' }]
  if (a.type === 'skip') return [{ type: 'next' }]
  return null
}
/**
 * Revisa los pasos del cerebro con lo que dijo de verdad (el modelo pequeño a veces se confunde):
 * - «quita / borra / elimina» → quitar, aunque el cerebro haya dicho mover.
 * - «añade X al principio / primero / al final» → además, moverlo ahí.
 * - nombró títulos que existen pero el cerebro solo listó o preguntó → añadirlos.
 */
export function fixSteps(text: string, steps: PrepStep[], c: PrepContext): PrepStep[] {
  const t = fold(text)
  let out = [...steps]
  if (/\b(quita|quitala|quitalo|quitar|borra|borrala|borralo|elimina|eliminala|eliminalo|saca|sacala|sacalo|fuera)\b/.test(t) && !/\b(pon|ponla|ponlo|mueve|muevela)\b/.test(t)) {
    out = out.map((s) => (s.type === 'move' ? { type: 'remove', title: s.title } : s))
  }
  const where = /\b(al principio|al inicio|la primera|el primero|primero|primera|delante)\b/.test(t) ? 'first' : /\b(al final|la ultima|el ultimo|detras)\b/.test(t) ? 'last' : null
  if (where && !out.some((s) => s.type === 'move' || s.type === 'remove')) {
    const adds = out.flatMap((s) => (s.type === 'add' ? s.titles : []))
    if (adds.length === 1) out.push({ type: 'move', title: adds[0], position: where })
  }
  if (!out.some((s) => s.type === 'add' || s.type === 'move' || s.type === 'remove' || s.type === 'stop' || s.type === 'next' || s.type === 'wait')) {
    const a = parsePrepAnswer(text)
    if (a.type === 'items') {
      const titles = a.names.map((n) => c.options.map((o) => ({ o, s: nameScore(n.replace(/^(la|el) de /, ''), o) })).filter((x) => x.s >= 0.6).sort((x, y) => y.s - x.s)[0]?.o).filter((x): x is string => !!x)
      if (titles.length) out = [{ type: 'add', titles }]
    }
  }
  return out
}