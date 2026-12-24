/**
 * Ejecutor de los asistentes: intención → funciones que YA existen en GOD'S FAM (Preparado, En directo, Biblia,
 * canciones, medios). No hay un segundo motor. Devuelve qué decir y, si pregunta, qué espera como respuesta.
 *
 * Reglas: preparar nunca toca lo que está en directo; proyectar solo con orden explícita o con un «sí» a la pregunta
 * «¿Quiere que lo proyecte?»; nada de elegir al azar; nada inventado (si no está, se dice).
 * Trato de usted siempre.
 */
import type { Presentation, ServiceItem, ServiceItemInput, ServiceWithItems, Settings } from '@shared/types'
import { BOOKS } from '@shared/insight/books'
import { ASSISTANTS, type AssistantId } from '@shared/sion/assistants'
import { commandVocabulary, norm, type BibleTarget, type Intent, type NamedHint } from '@shared/sion/interpret'
import { nameScore } from '@shared/sion/names'
import { feedPresentation, mediaPresentation } from '@shared/slides'
import { api, errMsg } from '../api'
import { refreshMemory } from './memoryStore'
import { projection } from '../state/projection'
import { bibleToPresentation, itemToPresentation, songToPresentation } from '../state/loaders'
import { alertConfig } from '../state/alerts'
import { applyBackground } from '../state/media'
import { runCheck } from '../state/check'
import { reopenFeeds } from '../state/feeds'
import { lostFeeds } from '../state/liveWatch'
import { recordStep, redoLast, snapshot, todayLog, undoLast } from './history'
import { findFavorite, logSummary } from '@shared/sion/log'
import { fixSteps, moveIndex, parsePrepAnswer, prepQuick, PREP_TOOLS, prepQuestion, prepSystemPrompt, prepUserMessage, stepsFromCalls, type PrepContext, type PrepStage, type PrepStep } from '@shared/sion/prepare'
import { getObs } from '../state/obs'
import type { ObsAction, ObsResult } from '@shared/obs'
import { checkSummary } from '@shared/sion/check'
import { cleanSay, humorLine, humorTemp, PERSONAS } from '@shared/sion/persona'
import { findHelp, helpQuip, HELP_ABOUT, helpPlain, helpSystemPrompt, helpUserMessage } from '@shared/sion/help'
import { DEFAULT_ALERT, DEFAULT_CLOCK } from '@shared/overlay'

export type Pending =
  | { type: 'confirm-project'; label: string }
  | { type: 'choose-item'; options: Candidate[]; project: boolean }
  | { type: 'confirm-intent'; intent: Intent }
  /** Preparando el servicio: en qué paso va (canciones, fuentes, medios) y si ya añadió algo en él. */
  | { type: 'prep'; stage: PrepStage; again: boolean; added: number; last?: string; waitUntil?: number }

/** Acciones de la interfaz que el asistente puede pedir (las da la ventana principal). */
export interface Actions {
  /** Cambia ajustes del programa (como el panel de ajustes). */
  update(patch: Record<string, unknown>): void
  /** Abre el editor de canciones con ese título. */
  newSong(title: string): void
  /** Servicio abierto (el de la ventana principal) y cómo cambiarlo (registra el deshacer). */
  service?(): ServiceWithItems | null
  setService?(s: ServiceWithItems): void
  /** Abre una ventana del programa (p. ej. GOD'S FAM CHECK). */
  openDialog?(name: 'check'): void
}

export interface Reply {
  say: string
  /** Si hay pregunta, el micrófono se reabre sin «Oye …» para la respuesta. */
  ask?: Pending
}

interface Memory {
  bible: { bibleId: string; abbrev: string; ref: BibleTarget } | null
  pending: Pending | null
  at: number
}

/** El contexto (para «ahora el 29» o «sí») caduca: nunca se actúa sobre algo antiguo o dudoso. */
/** Una pregunta sigue en pie 45 s desde que se termina de hacer (touchPending), no desde que empezó la orden. */
const PENDING_MS = 45000
/** Más letras que esto: el pasaje no se lee entero (se resume en modo avanzado). */
const LONG_VERSE = 300
/** Lo que se le pasa al cerebro de un pasaje (un capítulo largo no cabe entero ni haría falta). */
const BRAIN_TEXT = 3000

/**
 * Texto de una cita para leerlo en voz alta. Sin versículo («qué dice Salmo 23») = el capítulo entero
 * (si es largo, quien lo usa lo resume). Devuelve también la cita real (hasta el último versículo que existe).
 */
async function readPassage(bibleId: string, ref: BibleTarget): Promise<{ text: string; first: string; ref: BibleTarget; label: string } | null> {
  const from = ref.from ?? 1
  const want = ref.from == null ? 255 : Math.min(255, ref.to ?? ref.from)
  const p = await api('bibles:passage', bibleId, { book: ref.book, chapter: ref.chapter, from, to: want }).catch(() => null)
  const verses = p?.verses ?? []
  const text = verses.map((v) => v.text).join(' ').replace(/\s+/g, ' ').trim()
  if (!text) return null
  const real: BibleTarget = { ...ref, from: ref.from == null ? null : from, to: ref.from == null ? null : Math.min(want, verses[verses.length - 1].verseTo) }
  return { text, first: (verses[0]?.text ?? '').trim(), ref: real, label: refLabel(real) }
}
/** Preparando el servicio se piensa más los títulos: se espera más la respuesta. */
const PREP_MS = 60000
/** «Déjame pensar»: espera en silencio hasta 2 minutos. */
const PREP_WAIT_MS = 120000
const CONTEXT_MS = 3 * 60000
const mem: Memory = { bible: null, pending: null, at: 0 }

export function resetMemory(): void {
  mem.bible = null
  mem.pending = null
}

const bookName = (n: number): string => BOOKS[n - 1]?.[1] ?? 'libro ' + n
const refLabel = (r: BibleTarget): string => `${bookName(r.book)} ${r.chapter}${r.from ? ':' + r.from + (r.to && r.to !== r.from ? '-' + r.to : '') : ''}`
const titleOf = (p: Presentation | null): string => (p ? p.title : '')

/** Elige la Biblia: la pedida («en la NVI») o la que está abierta en la pestaña Biblia. */
async function pickBible(settings: Settings | null, wanted?: string): Promise<{ id: string; abbrev: string } | null> {
  const list = (await api('bibles:list')).filter((b) => !settings?.bible.hidden?.includes(b.id))
  if (!list.length) return null
  if (wanted) {
    const w = norm(wanted)
    const hit = list.find((b) => norm(b.abbrev).startsWith(w) || norm(b.abbrev) === w + '60' || norm(b.name).includes(w))
    if (hit) return { id: hit.id, abbrev: hit.abbrev }
  }
  const cur = list.find((b) => b.id === settings?.bible.currentId) ?? list[0]
  return { id: cur.id, abbrev: cur.abbrev }
}

async function doBible(ref: BibleTarget, project: boolean, settings: Settings | null, translation?: string): Promise<Reply> {
  const bible = await pickBible(settings, translation)
  if (!bible) return { say: 'No hay ninguna Biblia instalada.' }
  if (translation && !bible.abbrev.toUpperCase().startsWith(translation.slice(0, 2))) return { say: `No tengo instalada la ${translation}.` }
  let from = ref.from
  let to = ref.to
  if (from == null) {
    // capítulo entero: del primer al último versículo que existe
    const verses = await api('bibles:chapter', bible.id, ref.book, ref.chapter).catch(() => [])
    if (!verses.length) return { say: `No he encontrado ${refLabel(ref)} en la Biblia.` }
    from = 1
    to = verses[verses.length - 1].verse
  }
  let p: Presentation
  try {
    p = await bibleToPresentation({ bibleId: bible.id, book: ref.book, chapter: ref.chapter, from, to: to ?? from }, settings)
  } catch {
    return { say: `No he encontrado ${refLabel(ref)} en la Biblia.` }
  }
  if (!p.slides.length) return { say: `No he encontrado ${refLabel(ref)} en la Biblia.` }
  const label = refLabel({ ...ref, from: ref.from, to: ref.to })
  mem.bible = { bibleId: bible.id, abbrev: bible.abbrev, ref: { ...ref } }
  if (project) {
    projection.showNow(p)
    return { say: `Proyectando ${label}.` }
  }
  projection.setPreview(p)
  return { say: `${label}, preparado. ¿Lo proyecto?`, ask: { type: 'confirm-project', label } }
}

// ---------------------------------------------------------------- contenido por su nombre

export interface Candidate {
  kind: NamedHint
  id: string
  title: string
}

const KIND_WORD: Record<NamedHint, string> = { song: 'la canción', video: 'el vídeo', image: 'la imagen', camera: 'la cámara', timer: 'el temporizador' }

/** Todo lo que se puede preparar por su nombre (canciones, vídeos, imágenes, cámaras y fuentes). Se guarda 20 s. */
let catalog: { at: number; items: Candidate[] } | null = null
async function loadCatalog(): Promise<Candidate[]> {
  if (catalog && Date.now() - catalog.at < 20000) return catalog.items
  const [songs, media, feeds, timers] = await Promise.all([
    api('songs:list', { limit: 5000 }).catch(() => []),
    api('media:list', undefined, 'media').catch(() => []),
    api('feeds:list').catch(() => []),
    api('timers:list').catch(() => [])
  ])
  const items: Candidate[] = [
    ...songs.map((s) => ({ kind: 'song' as const, id: s.id, title: s.title })),
    ...media.map((m) => ({ kind: m.kind as NamedHint, id: m.id, title: m.name.replace(/\.[a-z0-9]{2,4}$/i, '') })),
    ...feeds.map((f) => ({ kind: 'camera' as const, id: f.id, title: f.name })),
    ...timers.map((x) => ({ kind: 'timer' as const, id: x.id, title: x.name }))
  ]
  catalog = { at: Date.now(), items }
  return items
}

/** Vocabulario para el reconocimiento guiado, con los nombres reales del programa. */
export async function vocabularyNow(): Promise<string[]> {
  catalog = null
  return commandVocabulary((await loadCatalog()).map((c) => c.title))
}

// el parecido de nombres está en @shared/sion/names (nameScore)

async function present(c: Candidate, settings: Settings | null): Promise<Presentation | null> {
  if (c.kind === 'song') return songToPresentation(c.id, settings)
  if (c.kind === 'timer') return itemToPresentation({ id: c.id, kind: 'timer', refId: c.id, title: c.title } as ServiceItem, settings)
  if (c.kind === 'camera') {
    const f = (await api('feeds:list').catch(() => [])).find((x) => x.id === c.id)
    return f ? feedPresentation(f) : null
  }
  const m = (await api('media:list', undefined, 'media').catch(() => [])).find((x) => x.id === c.id)
  return m ? mediaPresentation(m) : null
}

async function prepareItem(c: Candidate, project: boolean, settings: Settings | null): Promise<Reply> {
  const p = await present(c, settings).catch(() => null)
  if (!p) return { say: `No he podido abrir ${c.title}.` }
  if (project) {
    projection.showNow(p)
    return { say: `Proyectando ${c.title}.` }
  }
  projection.setPreview(p)
  return { say: `${c.title}, preparado. ¿Lo proyecto?`, ask: { type: 'confirm-project', label: c.title } }
}

async function doNamed(query: string, hint: NamedHint | undefined, project: boolean, settings: Settings | null): Promise<Reply> {
  const all = await loadCatalog()
  const pool = hint ? all.filter((c) => c.kind === hint) : all
  if (hint === 'camera' && !query) {
    if (pool.length === 1) return prepareItem(pool[0], project, settings)
    if (!pool.length) return { say: 'No hay ninguna cámara ni fuente creada.' }
  }
  const ranked = pool
    .map((c) => ({ c, s: nameScore(query, c.title) }))
    .filter((x) => x.s >= 0.5)
    .sort((a, b) => b.s - a.s)
  if (!ranked.length && hint === 'camera' && pool.length) {
    // nombres de aparatos (marcas, siglas) se oyen mal: en vez de «no lo encuentro», ofrece las fuentes que hay
    if (pool.length === 1) return prepareItem(pool[0], project, settings)
    const options = pool.slice(0, 3)
    const names = options.map((o, i) => `${['la primera', 'la segunda', 'la tercera'][i]}, ${o.title}`).join('; ')
    return { say: `No le he entendido el nombre. Tengo estas fuentes: ${names}${pool.length > 3 ? '; y más' : ''}. ¿Cuál?`, ask: { type: 'choose-item', options, project } }
  }
  if (!ranked.length) return { say: hint ? `No he encontrado ${KIND_WORD[hint]} «${query}».` : `No he encontrado «${query}».` }
  const top = ranked[0]
  const close = ranked.filter((x) => x.c.id !== top.c.id && x.s >= top.s - 0.08)
  if (!close.length || top.s >= 0.98) return prepareItem(top.c, project, settings)
  const options = [top, ...close].slice(0, 3).map((x) => x.c)
  const names = options.map((o, i) => `${['la primera', 'la segunda', 'la tercera'][i]}, ${o.title}`).join('; ')
  return { say: `Tengo varias: ${names}. ¿Cuál?`, ask: { type: 'choose-item', options, project } }
}

// ---------------------------------------------------------------- servicio abierto

/** Lo último que el asistente añadió al servicio («borra eso del servicio» lo quita). */
let lastAdded: string[] = []

async function serviceInput(i: Intent, settings: Settings | null): Promise<{ input: ServiceItemInput; label: string } | string> {
  if (i.kind === 'bible') {
    const bible = await pickBible(settings, i.translation)
    if (!bible) return 'No hay ninguna Biblia instalada.'
    let from = i.ref.from
    let to = i.ref.to
    if (from == null) {
      const verses = await api('bibles:chapter', bible.id, i.ref.book, i.ref.chapter).catch(() => [])
      if (!verses.length) return `No he encontrado ${refLabel(i.ref)}.`
      from = 1
      to = verses[verses.length - 1].verse
    }
    const label = refLabel({ ...i.ref, from, to: to ?? from })
    return { label, input: { kind: 'bible', title: `${label} (${bible.abbrev})`, data: { bibleId: bible.id, book: i.ref.book, chapter: i.ref.chapter, from, to: to ?? from } } }
  }
  if (i.kind === 'named') {
    const all = await loadCatalog()
    const pool = i.hint ? all.filter((c) => c.kind === i.hint) : all
    const top = pool.map((c) => ({ c, s: nameScore(i.query, c.title) })).filter((x) => x.s >= 0.5).sort((a, b) => b.s - a.s)[0]
    if (!top) return i.hint ? `No he encontrado ${KIND_WORD[i.hint]} «${i.query}».` : `No he encontrado «${i.query}».`
    return { label: top.c.title, input: { kind: top.c.kind, refId: top.c.id, title: top.c.title } }
  }
  return 'Eso no se puede añadir al servicio.'
}

const listJoin = (xs: string[]): string => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}` : xs[0] ?? '')

async function doService(intent: Intent, settings: Settings | null, actions?: Actions): Promise<Reply> {
  const svc = actions?.service?.()
  if (!svc) return { say: 'No hay ningún servicio abierto.' }
  if (intent.kind === 'serviceList') {
    if (!svc.items.length) return { say: 'El servicio está vacío.' }
    const names = svc.items.slice(0, 8).map((x) => x.title.replace(/\s*\([A-Z0-9]+\)$/, ''))
    return { say: `El servicio tiene ${svc.items.length === 1 ? 'un elemento' : `${svc.items.length} elementos`}: ${listJoin(names)}${svc.items.length > 8 ? ', y más' : ''}.` }
  }
  if (intent.kind === 'serviceRemove') {
    let target = intent.query
      ? svc.items.map((x) => ({ x, s: nameScore(intent.query.replace(/^(cancion|video|imagen|camara) /, ''), x.title) })).filter((y) => y.s >= 0.5).sort((a, b) => b.s - a.s)[0]?.x
      : svc.items.find((x) => x.id === lastAdded[lastAdded.length - 1])
    if (!target && !intent.query) target = svc.items[svc.items.length - 1]
    if (!target) return { say: `No encuentro «${intent.query}» en el servicio.` }
    actions!.setService!(await api('services:removeItem', target.id))
    lastAdded = lastAdded.filter((x) => x !== target!.id)
    return { say: `Quitado del servicio: ${target.title.replace(/\s*\([A-Z0-9]+\)$/, '')}. Puede deshacerlo con Control Z.` }
  }
  if (intent.kind !== 'serviceAdd') return { say: 'No he entendido la orden.' }
  let cur = svc
  const added: string[] = []
  const missing: string[] = []
  for (const it of intent.items) {
    const r = await serviceInput(it, settings)
    if (typeof r === 'string') {
      missing.push(r)
      continue
    }
    const before = new Set(cur.items.map((x) => x.id))
    cur = await api('services:addItem', cur.id, r.input)
    lastAdded.push(...cur.items.filter((x) => !before.has(x.id)).map((x) => x.id))
    added.push(r.label)
  }
  if (added.length) actions!.setService!(cur)
  const say = [added.length ? `Añadido al servicio: ${listJoin(added)}.` : '', ...missing].filter(Boolean).join(' ')
  return { say: say || 'No he añadido nada.' }
}

/** Transiciones de OBS dichas con palabras normales (OBS en español las llama «Desvanecer» y «Corte»). */
const TRANSITION_WORDS: { re: RegExp; names: string[] }[] = [
  { re: /^(fundido|fundir|desvanecer|desvanecido|suave|fade)$/, names: ['desvanecer', 'fade', 'fundido'] },
  { re: /^(corte|corte seco|cortar|cut|directo|sin transicion|seco)$/, names: ['corte', 'cut'] }
]

type ObsIntent = Extract<Intent, { kind: 'obsScene' | 'obsScenes' | 'obsTransition' | 'obsRecord' | 'obsStream' }>

/** OBS por voz: escenas por nombre (con parecido), transiciones, grabar y emitir. Parar siempre se pregunta antes. */
async function doObs(intent: ObsIntent): Promise<Reply> {
  const st = getObs()
  if (st.state === 'off') return { say: 'La conexión con OBS está desactivada. Actívela en Configuración, apartado OBS.' }
  if (st.state !== 'connected') return { say: st.state === 'auth' ? 'OBS pide una contraseña. Escríbala en Configuración, apartado OBS.' : 'OBS no está conectado. ¿Está abierto?' }
  const run = (a: ObsAction): Promise<ObsResult> => api('obs:do', a).catch((e) => ({ ok: false, message: errMsg(e) }))
  switch (intent.kind) {
    case 'obsScenes': {
      const r = await run({ type: 'scenes' })
      if (!r.ok || !r.items?.length) return { say: r.message || 'OBS no tiene escenas.' }
      return { say: `Escenas de OBS: ${listJoin(r.items.slice(0, 10))}.${r.current ? ` Ahora está en ${r.current}.` : ''}` }
    }
    case 'obsScene': {
      const r = await run({ type: 'scenes' })
      if (!r.ok) return { say: r.message }
      const q = intent.query.replace(/^(la|el) /, '')
      const top = (r.items ?? []).map((n) => ({ n, s: nameScore(q, n) })).filter((x) => x.s >= 0.5).sort((a, b) => b.s - a.s)[0]
      if (!top) return { say: `No encuentro la escena «${q}» en OBS.${r.items?.length ? ` Hay: ${listJoin(r.items.slice(0, 6))}.` : ''}` }
      if (top.n === r.current) return { say: `OBS ya está en la escena ${top.n}.` }
      const s = await run({ type: 'setScene', name: top.n })
      return { say: s.ok ? `Escena ${top.n}.` : s.message }
    }
    case 'obsTransition': {
      let name: string | undefined
      if (intent.query) {
        const r = await run({ type: 'transitions' })
        if (!r.ok) return { say: r.message }
        const items = r.items ?? []
        const alias = TRANSITION_WORDS.find((w) => w.re.test(intent.query))?.names ?? []
        name = items.find((n) => alias.includes(n.toLowerCase())) ?? items.map((n) => ({ n, s: nameScore(intent.query, n) })).filter((x) => x.s >= 0.5).sort((a, b) => b.s - a.s)[0]?.n
        if (!name) return { say: `No encuentro la transición «${intent.query}» en OBS.${items.length ? ` Hay: ${listJoin(items.slice(0, 6))}.` : ''}` }
      }
      if (!name && !intent.ms) return { say: '¿Qué transición quiere? Por ejemplo «pon la transición fundido».' }
      const s = await run({ type: 'setTransition', name, ms: intent.ms })
      if (!s.ok) return { say: s.message }
      const ms = intent.ms ?? 0
      const dur = ms ? (ms % 1000 === 0 ? `${ms / 1000} ${ms === 1000 ? 'segundo' : 'segundos'}` : `${ms} milisegundos`) : ''
      return { say: name ? `Transición ${name}${dur ? `, ${dur}` : ''}.` : `Transición de ${dur}.` }
    }
    case 'obsRecord':
    case 'obsStream': {
      const rec = intent.kind === 'obsRecord'
      const active = rec ? st.recording : st.streaming
      if (intent.on === active) return { say: rec ? (active ? 'OBS ya está grabando.' : 'OBS no está grabando.') : active ? 'OBS ya está emitiendo.' : 'OBS no está emitiendo.' }
      // parar una emisión o una grabación no tiene vuelta atrás: siempre se pregunta
      if (!intent.on && !intent.sure) return { say: rec ? '¿Paro la grabación de OBS?' : '¿Paro la emisión de OBS? Los que la ven dejarán de verla.', ask: { type: 'confirm-intent', intent: { ...intent, sure: true } } }
      const r = await run(rec ? { type: 'record', on: intent.on } : { type: 'stream', on: intent.on })
      return { say: r.message }
    }
  }
}

/** Un paso de «prepara el servicio»: entiende la respuesta (con el cerebro en modo avanzado), la hace y pregunta lo siguiente. */
async function doPrepare(text: string, p: Extract<Pending, { type: 'prep' }>, settings: Settings | null, actions?: Actions): Promise<Reply> {
  const svc = actions?.service?.()
  if (!svc || !actions?.setService) return { say: 'No hay ningún servicio abierto.' }
  const finish = (added: number): Reply => {
    const n = actions.service?.()?.items.length ?? 0
    return { say: added ? `Listo. He añadido ${added === 1 ? 'una cosa' : `${added} cosas`}; el servicio tiene ${n === 1 ? 'un elemento' : `${n} elementos`}.` : 'De acuerdo, lo dejo así.' }
  }
  const stageKinds = (stage: PrepStage): NamedHint[] => (stage === 0 ? ['song'] : stage === 1 ? ['camera'] : ['video', 'image'])
  const catalog = await loadCatalog()
  const cameras = catalog.filter((c) => c.kind === 'camera').map((c) => c.title)
  const ask = (stage: PrepStage, again: boolean, added: number, lead = '', extra: Partial<Extract<Pending, { type: 'prep' }>> = {}): Reply => ({
    say: `${lead} ${prepQuestion(stage, again, stage === 1 ? cameras : [])}`.trim(),
    ask: { type: 'prep', stage, again, added, ...extra }
  })
  const nextStage = (added: number, lead = ''): Reply => {
    let stage = p.stage
    do {
      if (stage === 2) return { say: `${lead} ${finish(added).say}`.trim() }
      stage = (stage + 1) as PrepStage
    } while (stage === 1 && !cameras.length) // sin cámaras configuradas no se pregunta por ellas
    return ask(stage, false, added, lead)
  }

  let cur = svc
  let addedNow = 0
  const said: string[] = []
  const missing: string[] = []
  let last = p.last
  const addTitles = async (names: string[], kinds: NamedHint[], whole?: string): Promise<void> => {
    const pool = catalog.filter((c) => kinds.includes(c.kind))
    const best = (q: string): Candidate | null => pool.map((c) => ({ c, s: nameScore(q, c.title) })).filter((x) => x.s >= 0.6).sort((a, b) => b.s - a.s)[0]?.c ?? null
    // todo junto primero (el título puede llevar «y»), luego por partes
    const wholeHit = whole && names.length > 1 ? pool.find((c) => Math.min(nameScore(whole, c.title), nameScore(c.title, whole)) >= 0.9) : null
    const wanted = wholeHit ? [{ q: whole!, c: wholeHit }] : names.map((q) => ({ q, c: best(q) }))
    const added: string[] = []
    for (const w of wanted) {
      const r = w.c ? await serviceInput({ kind: 'named', query: w.c.title, hint: w.c.kind, project: false }, settings) : null
      if (!w.c || !r || typeof r === 'string') {
        missing.push(w.q)
        continue
      }
      const before = new Set(cur.items.map((x) => x.id))
      cur = await api('services:addItem', cur.id, r.input)
      lastAdded.push(...cur.items.filter((x) => !before.has(x.id)).map((x) => x.id))
      added.push(w.c.title)
      last = w.c.title
    }
    addedNow += added.length
    if (added.length) said.push(`Añadido: ${listJoin(added)}.`)
  }
  const findItem = (title: string): number => {
    const q = /^(esta|esa|este|ese|la ultima|lo ultimo|la que he dicho)$/i.test(norm(title)) && last ? last : title
    const scored = cur.items.map((it, i) => ({ i, s: Math.max(nameScore(q, it.title), last && norm(q) === norm(last) && it.title === last ? 1 : 0) })).filter((x) => x.s >= 0.5)
    // del mismo título puede haber varios: el último añadido
    return scored.sort((a, b) => b.s - a.s || b.i - a.i)[0]?.i ?? -1
  }
  const saveOrder = async (items: ServiceItem[]): Promise<void> => {
    cur = await api('services:setItems', cur.id, items.map((x) => ({ id: x.id, kind: x.kind, refId: x.refId, title: x.title, data: x.data })))
  }

  // ---- entender la respuesta: en modo avanzado piensa el cerebro; si no está o falla, las reglas de siempre
  let steps: PrepStep[] | null = prepQuick(text)
  if (!steps && settings?.sion?.advanced) {
    const options = catalog.filter((c) => stageKinds(p.stage).includes(c.kind)).map((c) => c.title).slice(0, 40)
    steps = await prepThink(text, { stage: p.stage, question: prepQuestion(p.stage, p.again, p.stage === 1 ? cameras : []), service: cur.items.map((x) => x.title), options, last }).catch(() => null)
  }
  if (!steps?.length) {
    const ans = parsePrepAnswer(text)
    steps = ans.type === 'stop' ? [{ type: 'stop' }] : ans.type === 'skip' ? [{ type: 'next' }] : ans.type === 'which' ? [{ type: 'which' }] : [{ type: 'add', titles: ans.names }]
    if (ans.type === 'items' && steps[0].type === 'add') (steps[0] as { whole?: string }).whole = ans.whole
  }

  for (const s of steps) {
    if (s.type === 'add') {
      const kinds: NamedHint[] = s.kind === 'song' ? ['song'] : s.kind === 'camera' ? ['camera'] : s.kind === 'media' ? ['video', 'image'] : stageKinds(p.stage)
      await addTitles(s.titles, kinds, (s as { whole?: string }).whole)
    } else if (s.type === 'move' || s.type === 'remove') {
      const i = findItem(s.title)
      if (i < 0) {
        said.push(`No encuentro «${s.title}» en el servicio.`)
        continue
      }
      const items = [...cur.items]
      const [it] = items.splice(i, 1)
      if (s.type === 'move') {
        items.splice(moveIndex(cur.items.length, i, s.position), 0, it)
        await saveOrder(items)
        said.push(`${it.title}, ${s.position === 'first' ? 'la primera' : s.position === 'last' ? 'la última' : `en el puesto ${s.position}`}.`)
      } else {
        await saveOrder(items)
        said.push(`Quitado: ${it.title}.`)
      }
    } else if (s.type === 'answer') said.push(s.text)
    else if (s.type === 'list') {
      if (s.what === 'service') said.push(cur.items.length ? `El servicio lleva: ${listJoin(cur.items.map((x) => x.title))}.` : 'El servicio está vacío.')
      else {
        const opts = catalog.filter((c) => stageKinds(p.stage).includes(c.kind)).map((c) => c.title)
        const word = ['canciones', 'cámaras o fuentes', 'vídeos o imágenes'][p.stage]
        said.push(opts.length ? `Tiene ${opts.length} ${word}: ${listJoin(opts.slice(0, 8))}${opts.length > 8 ? `, y ${opts.length - 8} más` : ''}.` : `No tiene ${word}.`)
      }
    }
    else if (s.type === 'which') {
      const opts = catalog.filter((c) => stageKinds(p.stage).includes(c.kind)).map((c) => c.title)
      const some = opts.length && opts.length <= 5 ? ` Tiene: ${listJoin(opts)}.` : ''
      actions.setService(cur)
      return { say: `${said.join(' ')} ¿Cuál?${some}`.trim(), ask: { type: 'prep', stage: p.stage, again: p.again, added: p.added + addedNow, last } }
    } else if (s.type === 'wait') {
      actions.setService(cur)
      return { say: `${said.join(' ')} Tómese su tiempo, le espero.`.trim(), ask: { type: 'prep', stage: p.stage, again: p.again, added: p.added + addedNow, last, waitUntil: Date.now() + PREP_WAIT_MS } }
    } else if (s.type === 'stop') {
      actions.setService(cur)
      return { say: `${said.join(' ')} ${finish(p.added + addedNow).say}`.trim() }
    } else if (s.type === 'next') {
      actions.setService(cur)
      return nextStage(p.added + addedNow, [...said, missing.length ? `No encuentro ${listJoin(missing.map((m) => `«${m}»`))}.` : ''].filter(Boolean).join(' '))
    }
  }
  actions.setService(cur)
  if (missing.length) said.push(`No encuentro ${listJoin(missing.map((m) => `«${m}»`))}.`)
  return ask(p.stage, p.again || addedNow > 0, p.added + addedNow, said.join(' '), { last })
}

/** Modo avanzado: el cerebro convierte la respuesta en pasos. null = no ha sabido (siguen las reglas de siempre). */
async function prepThink(text: string, ctx: PrepContext): Promise<PrepStep[] | null> {
  const r = await api('sion:brainChat', [{ role: 'system', content: prepSystemPrompt() }, { role: 'user', content: prepUserMessage(ctx, text) }], PREP_TOOLS, 240)
  const m = (r.message ?? {}) as { tool_calls?: { function?: { name?: string; arguments?: unknown } }[] }
  const calls = (m.tool_calls ?? []).flatMap((c) => {
    const name = c.function?.name
    if (!name) return []
    let args: Record<string, unknown> = {}
    const a = c.function?.arguments
    if (typeof a === 'string') {
      try {
        args = JSON.parse(a) as Record<string, unknown>
      } catch {
        args = {}
      }
    } else if (a && typeof a === 'object') args = a as Record<string, unknown>
    return [{ name, args }]
  })
  const steps = fixSteps(text, stepsFromCalls(calls), ctx)
  console.info('SION prepara (cerebro):', JSON.stringify(steps))
  return steps.length ? steps : null
}
/** Fondo por defecto (como en la pestaña Fondos), por su nombre. */
async function doBackground(query: string, target: 'both' | 'song' | 'bible', actions?: Actions, favorites: Settings['sion']['favorites'] = []): Promise<Reply> {
  if (!actions) return { say: 'No puedo cambiar el fondo desde aquí.' }
  const save = async (patch: Record<string, unknown>): Promise<void> => actions.update(patch)
  const where = target === 'song' ? ' de las canciones' : target === 'bible' ? ' de la Biblia' : ''
  const bare = (n: string): string => n.replace(/\.[a-z0-9]{2,4}$/i, '')
  if (!query) {
    await applyBackground(null, target, save)
    return { say: `Fondo${where} quitado.` }
  }
  const all = await api('media:list', undefined, 'backgrounds').catch(() => [])
  // favorito por voz («el de siempre») antes que buscar por el nombre del archivo
  const fav = findFavorite(favorites, query)
  const favM = fav && all.find((m) => m.id === fav.mediaId)
  if (favM) {
    await applyBackground(favM, target, save)
    return { say: `Fondo${where}: ${fav.name}.` }
  }
  const top = all.map((m) => ({ m, s: nameScore(query, bare(m.name)) })).filter((x) => x.s >= 0.5).sort((a, b) => b.s - a.s)[0]
  if (!top) return { say: `No encuentro el fondo «${query}».` }
  await applyBackground(top.m, target, save)
  return { say: `Fondo${where}: ${bare(top.m.name)}.` }
}

/** Para el modo avanzado: títulos exactos que se parecen a lo dicho (el cerebro los usa antes de pedir la orden). */
export async function searchCatalog(query: string, kind?: NamedHint): Promise<{ tipo: string; titulo: string }[]> {
  const all = await loadCatalog()
  const pool = kind ? all.filter((c) => c.kind === kind) : all
  const word: Record<NamedHint, string> = { song: 'canción', video: 'vídeo', image: 'imagen', camera: 'cámara', timer: 'temporizador' }
  return pool
    .map((c) => ({ c, s: nameScore(query, c.title) }))
    .filter((x) => x.s >= 0.4)
    .sort((a, b) => b.s - a.s)
    .slice(0, 6)
    .map((x) => ({ tipo: word[x.c.kind], titulo: x.c.title }))
}

function doProject(): Reply {
  const s = projection.get()
  if (!s.preview || !s.preview.slides.length) return { say: 'No hay ningún contenido preparado.' }
  projection.goLive()
  return { say: `Proyectando ${titleOf(s.preview)}.` }
}

/** Deja una pregunta pendiente hecha fuera de una orden (p. ej. un aviso que ofrece un arreglo): el «sí» la ejecuta. */
/** ¿Está preparando el servicio? (la siguiente frase es la respuesta tal cual, no una orden) */
export function preparing(): boolean {
  return mem.pending?.type === 'prep' && (Date.now() - mem.at < PREP_MS || prepWaiting())
}

/** Pidió tiempo para pensar («déjame pensar»): se sigue escuchando en silencio, sin «¿Perdone?». */
export function prepWaiting(): boolean {
  return mem.pending?.type === 'prep' && (mem.pending.waitUntil ?? 0) > Date.now()
}

/** No se oyó la respuesta: sigue esperando (`keep`) o deja de preparar. */
export function prepMissed(keep: boolean): void {
  if (mem.pending?.type !== 'prep') return
  if (keep) mem.at = Date.now()
  else mem.pending = null
}

export function setPendingQuestion(p: Pending): void {
  mem.pending = p
  mem.at = Date.now()
}

const UNDOABLE = new Set<Intent['kind']>(['bible', 'named', 'project', 'next', 'prev', 'slide', 'screen', 'background', 'alert', 'clock', 'serviceAdd', 'serviceRemove', 'serviceClear', 'prepAnswer', 'choose', 'yes', 'back', 'verse', 'chapter'])

/** Ejecuta una intención. `settings` = ajustes actuales del programa. */
export async function execute(intent: Intent, settings: Settings | null, actions?: Actions): Promise<Reply> {
  const now = Date.now()
  const pending = mem.pending && (now - mem.at < (mem.pending.type === 'prep' ? PREP_MS : PENDING_MS) || (mem.pending.type === 'prep' && (mem.pending.waitUntil ?? 0) > now)) ? mem.pending : null
  mem.pending = null
  if (mem.bible && now - mem.at > CONTEXT_MS) mem.bible = null
  mem.at = now
  // deshacer de SION: foto antes y después de cada orden que puede cambiar algo
  const before = UNDOABLE.has(intent.kind) ? snapshot(actions) : null
  const reply = await run(intent, settings, pending, actions)
  if (before) recordStep(before, snapshot(actions), reply.say)
  if (reply.ask) {
    mem.pending = reply.ask
    mem.at = Date.now()
  }
  return reply
}

/** Pregunta de sí o no pendiente (no la de preparar el servicio). */
export function pendingYesNo(): boolean {
  const p = mem.pending
  return !!p && p.type !== 'prep' && p.type !== 'choose-item' && Date.now() - mem.at < PENDING_MS
}

/** La pregunta se acaba de decir en voz alta: el tiempo para contestar empieza ahora. */
export function touchPending(): void {
  if (mem.pending) mem.at = Date.now()
}

async function run(intent: Intent, settings: Settings | null, pending: Pending | null, actions?: Actions): Promise<Reply> {
  const s = projection.get()
  // repetir la orden que se está preguntando («vacía el servicio» → «¿Vacío…?» → «vacía el servicio») = sí
  if (pending?.type === 'confirm-intent' && intent.kind === pending.intent.kind && intent.kind !== 'bible' && intent.kind !== 'named') return run(pending.intent, settings, null, actions)
  switch (intent.kind) {
    case 'bible':
      return doBible(intent.ref, intent.project, settings, intent.translation)
    case 'named':
      return doNamed(intent.query, intent.hint, intent.project, settings)
    case 'project':
      return doProject()
    case 'serviceAdd':
    case 'serviceRemove':
    case 'serviceList':
      return doService(intent, settings, actions)
    case 'background':
      return doBackground(intent.query, intent.target, actions, settings?.sion.favorites)
    case 'alert': {
      if (!intent.text) {
        projection.clearAlert()
        return { say: 'Aviso quitado.' }
      }
      // si coincide con un aviso guardado, se usa tal cual (con su aspecto); si no, uno nuevo con el texto dicho
      const saved = (await api('alerts:list').catch(() => []))
        .map((a) => ({ a, s: Math.max(nameScore(intent.text, a.name), nameScore(intent.text, a.text)) }))
        .sort((x, y) => y.s - x.s)[0]
      const cfg = saved && saved.s >= 0.8 ? alertConfig(saved.a) : { ...DEFAULT_ALERT, text: intent.text.charAt(0).toUpperCase() + intent.text.slice(1) }
      projection.showAlert(cfg)
      return { say: 'Aviso en pantalla.' }
    }
    case 'clock':
      projection.setClock(intent.on ? (settings?.clock ?? DEFAULT_CLOCK) : null)
      return { say: intent.on ? 'Reloj en pantalla.' : 'Reloj quitado.' }
    case 'check': {
      // «haz un chequeo»: revisa todo (también el propio asistente), abre CHECK con el detalle y lo resume en voz alta
      const report = await runCheck().catch(() => null)
      actions?.openDialog?.('check')
      if (!report) return { say: 'No he podido hacer la comprobación. Ábrala desde el botón Check.' }
      return { say: checkSummary(report.items) }
    }
    case 'obsScene':
    case 'obsScenes':
    case 'obsTransition':
    case 'obsRecord':
    case 'obsStream':
      return doObs(intent)
    case 'verseRead': {
      const bible = await pickBible(settings)
      if (!bible) return { say: 'No hay ninguna Biblia instalada.' }
      const got = await readPassage(bible.id, intent.ref)
      if (!got) return { say: `No he encontrado ${refLabel(intent.ref)} en la Biblia.` }
      const { text, first, ref: r2, label } = got
      mem.bible = { bibleId: bible.id, abbrev: bible.abbrev, ref: r2 }
      // pasaje largo (petición del usuario): en vez de leerlo entero, un resumen breve (modo avanzado) o solo el principio
      let read = `${label} dice: «${text}».`
      if (text.length > LONG_VERSE) {
        read = `${label} es largo. Empieza así: «${first.length > LONG_VERSE ? first.slice(0, first.lastIndexOf(' ', LONG_VERSE)) + '…' : first}».`
        if (settings?.sion?.advanced) {
          const r = await api('sion:brainChat', [
            { role: 'system', content: 'Eres SION, el asistente de GOD\'S FAM en una iglesia cristiana evangélica. Hablas de usted y en español. ' + humorLine(settings?.sion?.humor, 'bible') },
            { role: 'user', content: `Resume en una o dos frases cortas lo que dice este pasaje, fiel al texto, sin explicarlo ni añadir nada.\n${label}: «${text.slice(0, BRAIN_TEXT)}»` }
          ], [], 140).catch(() => null)
          const sum = cleanSay(((r?.message ?? {}) as { content?: string | null }).content ?? '')
          if (sum) read = `${label}, en resumen: ${sum}`
        }
      }
      if (intent.explain) {
        const ex = await run({ kind: 'verseExplain', ref: r2, label, text }, settings, null, actions)
        return { say: `${read} ${ex.say}`, ask: ex.ask }
      }
      // modo avanzado: ofrece explicarlo (conversación); en el clásico solo lo lee
      if (!settings?.sion?.advanced) return { say: read }
      return { say: `${read} ¿Quiere que se lo explique?`, ask: { type: 'confirm-intent', intent: { kind: 'verseExplain', ref: r2, label, text } } }
    }
    case 'about':
      return { say: HELP_ABOUT }
    case 'identity': {
      const id = (settings?.sion?.assistant ?? 'sion') as AssistantId
      const fem = PERSONAS[id].female
      const others = (Object.keys(ASSISTANTS) as AssistantId[]).filter((x) => x !== id).map((x) => ASSISTANTS[x].name).join(' y ')
      return {
        say: `Soy ${ASSISTANTS[id].name}, ${fem ? 'la asistente' : 'el asistente'} de voz de GOD'S FAM, el programa de proyección de la Iglesia Maranatha. ` +
          'Puedo proyectar versículos, canciones y vídeos, buscar versículos por tema, preparar el servicio, explicarle un pasaje y enseñarle cómo se usa el programa. ' +
          `Funciono en este ordenador, sin Internet. Mis compañeros son ${others}.`
      }
    }
    case 'howTo': {
      const topics = findHelp(intent.question)
      // modo avanzado: el cerebro lo explica con sus palabras (solo con la ayuda revisada); clásico: la ayuda tal cual
      if (settings?.sion?.advanced) {
        // cerebro grande (PC de la iglesia): él mismo inventa las bromas; el pequeño usa la lista escrita a mano
        const big = (await api('sion:brain').catch(() => null))?.model === 'qwen3-4b'
        const r = await api('sion:brainChat', [
          { role: 'system', content: helpSystemPrompt(settings.sion.humor, big) },
          { role: 'user', content: helpUserMessage(intent.question, topics) }
        ], [], 320, humorTemp(settings.sion.humor)).catch(() => null)
        const say = cleanSay(((r?.message ?? {}) as { content?: string | null }).content ?? '')
        if (say) return { say: (say + ' ' + (topics.length && !big ? helpQuip(settings.sion.humor) : '')).trim() }
      }
      return { say: (helpPlain(topics) + ' ' + (topics.length ? helpQuip(settings?.sion?.humor) : '')).trim() }
    }
    case 'explainLast': {
      const ref = mem.bible?.ref
      if (!ref) return { say: '¿Qué versículo le explico? Dígame, por ejemplo, «explícame Juan 3:16».' }
      // solo la explicación: el versículo ya se leyó
      const bible = await pickBible(settings)
      const got = bible ? await readPassage(bible.id, ref) : null
      if (!got) return { say: `No he encontrado ${refLabel(ref)} en la Biblia.` }
      return run({ kind: 'verseExplain', ref: got.ref, label: got.label, text: got.text }, settings, null, actions)
    }
    case 'verseExplain': {
      if (!settings?.sion?.advanced) return { say: 'Para explicar versículos, active el modo avanzado en el panel de SION.' }
      const r = await api('sion:brainChat', [
        { role: 'system', content: 'Eres SION, el asistente de GOD\'S FAM en una iglesia cristiana evangélica. Explicas la Biblia con sencillez, con respeto y fiel al texto. Hablas de usted y en español. ' + humorLine(settings?.sion?.humor, 'bible') },
        { role: 'user', content: `Explica en 3 o 4 frases cortas y sencillas qué enseña este pasaje y cómo se aplica a la vida. No cites otros versículos ni inventes datos históricos. No añadas nombres de personas, pueblos ni lugares que no aparezcan en el texto. Sin listas ni títulos.\n${intent.label}: «${intent.text.slice(0, BRAIN_TEXT)}»` }
      ], [], 300, humorTemp(settings?.sion?.humor)).catch(() => null)
      const say = cleanSay(((r?.message ?? {}) as { content?: string | null }).content ?? '')
      if (!say) return { say: 'Perdone, ahora mismo no puedo explicarlo.' }
      // lo pidió el usuario: dejar claro que es orientativa (la hace un cerebro pequeño en el ordenador, no un pastor)
      return { say: `Le doy una explicación orientativa. ${say} ¿Quiere que lo proyecte?`, ask: { type: 'confirm-intent', intent: { kind: 'bible', ref: intent.ref, project: true } } }
    }
    case 'serviceClear': {
      const svc = actions?.service?.()
      if (!svc || !actions?.setService) return { say: 'No hay ningún servicio abierto.' }
      if (!svc.items.length) return { say: 'El servicio ya está vacío.' }
      const n = svc.items.length
      if (!intent.sure) return { say: `¿Vacío el servicio? Tiene ${n === 1 ? 'un elemento' : `${n} elementos`}. Se puede deshacer.`, ask: { type: 'confirm-intent', intent: { ...intent, sure: true } } }
      actions.setService(await api('services:setItems', svc.id, []))
      return { say: 'Servicio vacío.' }
    }
    case 'serviceDelete': {
      const cur = actions?.service?.()
      const all = await api('services:list').catch(() => [])
      const q = intent.query
      const target = q ? all.map((s) => ({ s, sc: nameScore(q, s.name) })).filter((x) => x.sc >= 0.5).sort((a, b) => b.sc - a.sc)[0]?.s : all.find((s) => s.id === cur?.id)
      if (!target) return { say: q ? `No encuentro el servicio «${q}».` : 'No hay ningún servicio abierto.' }
      if (!intent.sure) return { say: `¿Borro el servicio «${target.name}»? Irá a la papelera; se puede recuperar.`, ask: { type: 'confirm-intent', intent: { kind: 'serviceDelete', query: target.name, sure: true } } }
      const now = await api('services:remove', target.id)
      if (target.id === cur?.id) actions?.setService?.(now)
      return { say: `Servicio «${target.name}» borrado. Está en la papelera.` }
    }
    case 'prepare':
      if (!actions?.service?.()) return { say: 'No hay ningún servicio abierto.' }
      // decisión del usuario (24-12-2026): preparar el servicio hablando solo en modo avanzado, para que entienda todo lo que dice
      if (!settings?.sion?.advanced) return { say: 'Para preparar el servicio hablando, active el modo avanzado en el panel de SION.' }
      return { say: `Vamos a preparar el servicio. ${prepQuestion(0, false)}`, ask: { type: 'prep', stage: 0, again: false, added: 0 } }
    case 'prepAnswer':
      return doPrepare(intent.text, pending?.type === 'prep' ? pending : { type: 'prep', stage: 0, again: false, added: 0 }, settings, actions)
    case 'back':
      return projection.back() ? { say: 'Pantalla como estaba antes.' } : { say: 'No hay nada anterior a lo que volver.' }
    case 'undo': {
      const what = await undoLast(actions)
      return what ? { say: `Deshecho: ${what}.` } : { say: 'No hay nada mío que deshacer.' }
    }
    case 'redo': {
      const what = await redoLast(actions)
      return what ? { say: `Hecho otra vez: ${what}.` } : { say: 'No hay nada que rehacer.' }
    }
    case 'log':
      return { say: logSummary(todayLog()) }
    case 'favSave': {
      const name = intent.name.replace(/[.!?]+$/, '').trim()
      if (intent.what === 'alert') {
        const a = s.alert
        if (!a) return { say: 'No hay ningún aviso en pantalla para guardar.' }
        await api('alerts:save', { text: a.text, mode: a.mode, pos: a.pos, seconds: a.seconds, repeat: a.repeat, color: a.color, bg: a.bg, size: a.size, name })
        return { say: `Guardado. Diga «pon el aviso de ${name}» cuando lo necesite.` }
      }
      const id = s.backgrounds.song?.mediaId ?? s.backgrounds.bible?.mediaId
      if (!id || !actions) return { say: 'No hay ningún fondo puesto para guardar.' }
      const favs = (settings?.sion.favorites ?? []).filter((f) => f.name.toLowerCase() !== name.toLowerCase())
      actions.update({ sion: { favorites: [...favs, { name, kind: 'background', mediaId: id }].slice(-30) } })
      return { say: `Guardado. Diga «pon el fondo ${name}» cuando lo quiera.` }
    }
    case 'reopenCamera': {
      // las vistas sanas reutilizan su imagen; las que se quedaron muertas piden una nueva
      const before = lostFeeds()
      reopenFeeds()
      if (!before.length) return { say: 'Vuelvo a abrir las cámaras.' }
      await new Promise((r) => setTimeout(r, 4000))
      const still = lostFeeds().filter((l) => before.includes(l))
      return still.length
        ? { say: `Sigue sin imagen la cámara ${still[0]}. Revise el cable y que esté encendida.` }
        : { say: before.length === 1 ? `Ya vuelve a verse la cámara ${before[0]}.` : 'Ya vuelven a verse las cámaras.' }
    }
    case 'memAdd': {
      await api('sion:memAdd', intent.text)
      void refreshMemory()
      return { say: 'Lo recordaré, señor.' }
    }
    case 'memList': {
      const items = await api('sion:memList')
      if (!items.length) return { say: 'Todavía no me ha pedido que recuerde nada, señor.' }
      return { say: items.length === 1 ? `Recuerdo que ${items[0].text}.` : `Recuerdo ${items.length} cosas: ${items.slice(-3).map((x) => x.text).join('; ')}${items.length > 3 ? ', y algunas más' : ''}.` }
    }
    case 'memForget': {
      const items = await api('sion:memList')
      const q = norm(intent.query)
      const hit = items.find((x) => norm(x.text).includes(q)) ?? items.find((x) => q.split(' ').filter((w) => w.length > 3).some((w) => norm(x.text).includes(w)))
      if (!hit) return { say: 'No tengo nada apuntado sobre eso, señor.' }
      await api('sion:memRemove', hit.id)
      void refreshMemory()
      return { say: 'Olvidado, señor.' }
    }
    case 'maybe':
      return { say: intent.question, ask: { type: 'confirm-intent', intent: intent.intent } }
    case 'yes':
      if (pending?.type === 'confirm-intent') return run(pending.intent, settings, null, actions)
      if (pending?.type === 'confirm-project') return doProject()
      if (pending?.type === 'choose-item') return { say: '¿Cuál? ¿La primera, la segunda o la tercera?', ask: pending }
      return { say: 'No tengo ninguna pregunta pendiente.' }
    case 'no':
      return { say: pending?.type === 'confirm-project' ? 'Se queda preparado.' : 'De acuerdo.' }
    case 'choose': {
      if (pending?.type !== 'choose-item') return { say: 'No tengo ninguna lista abierta.' }
      const o = pending.options[intent.index - 1]
      if (!o) return { say: `Solo hay ${pending.options.length} opciones.`, ask: pending }
      return prepareItem(o, pending.project, settings)
    }
    case 'next':
    case 'prev': {
      if (!s.preview || !s.preview.slides.length) return { say: 'No hay ningún contenido preparado.' }
      const i = s.previewIndex + (intent.kind === 'next' ? 1 : -1)
      if (i >= s.preview.slides.length) return { say: 'Ya es la última diapositiva.' }
      if (i < 0) return { say: 'Ya es la primera diapositiva.' }
      projection.selectPreview(i)
      return { say: intent.kind === 'next' ? 'Siguiente.' : 'Anterior.' }
    }
    case 'slide': {
      // al proyectar: lo preparado si es distinto de lo que está en directo; si es lo mismo (o no hay nada preparado), se salta en directo
      const usePreview = !!s.preview?.slides.length && (!intent.project || !s.live || s.preview.key !== s.live.key)
      const pres = usePreview ? s.preview : intent.project ? s.live : null
      if (!pres || !pres.slides.length) return { say: 'No hay ningún contenido preparado.' }
      const n = pres.slides.length
      const i = intent.index === -1 ? n - 1 : intent.index - 1
      if (i < 0 || i >= n) return { say: `Solo hay ${n} diapositiva${n === 1 ? '' : 's'}.` }
      if (!intent.project) {
        projection.selectPreview(i)
        return { say: `Diapositiva ${i + 1}.` }
      }
      if (usePreview) {
        projection.selectPreview(i)
        projection.goLive(i)
      } else projection.goTo(i)
      return { say: `Proyectando la diapositiva ${i + 1}.` }
    }
    case 'screen': {
      const m = intent.mode
      if (s.mode !== m) projection.toggleMode(m)
      return { say: { black: 'Pantalla en negro.', white: 'Pantalla en blanco.', logo: 'Logo en pantalla.', clear: 'Pantalla limpia.' }[m] }
    }
    case 'video': {
      const isVideo = !!s.live?.slides[s.liveIndex]?.media && s.live.slides[s.liveIndex].media?.kind === 'video'
      if (!isVideo) return { say: 'No hay ningún vídeo en directo.' }
      if (intent.action === 'play') {
        if (s.video.paused) projection.videoPlayPause()
        return { say: 'Reproduciendo.' }
      }
      if (intent.action === 'pause') {
        if (!s.video.paused) projection.videoPlayPause()
        return { say: 'Vídeo en pausa.' }
      }
      if (intent.action === 'restart') {
        projection.videoRestart()
        return { say: 'Vídeo desde el principio.' }
      }
      projection.clearAll()
      return { say: 'Vídeo detenido.' }
    }
    case 'status': {
      if (intent.what === 'prepared') return { say: s.preview ? `En preparado está ${titleOf(s.preview)}.` : 'No hay nada preparado.' }
      if (intent.what === 'live') {
        if (s.mode === 'black') return { say: 'La pantalla está en negro.' }
        if (s.mode === 'white') return { say: 'La pantalla está en blanco.' }
        if (s.mode === 'logo') return { say: 'Se está mostrando el logo.' }
        return { say: s.live ? `En directo está ${titleOf(s.live)}.` : 'No hay nada en directo.' }
      }
      return { say: 'Sí, le escucho.' }
    }
    case 'verse':
    case 'chapter': {
      if (!mem.bible) return { say: '¿De qué libro y capítulo?' }
      const r = mem.bible.ref
      const ref: BibleTarget = intent.kind === 'verse' ? { ...r, from: intent.verse, to: intent.to ?? intent.verse } : { ...r, chapter: intent.chapter, from: null, to: null }
      return doBible(ref, false, settings, undefined)
    }
    case 'disable':
      return { say: 'Asistente desactivado.' }
    case 'translation': {
      const list = (await api('bibles:list').catch(() => [])).filter((b) => !settings?.bible.hidden?.includes(b.id))
      const w = norm(intent.name)
      const hit = list.find((b) => norm(b.abbrev).startsWith(w))
      if (!hit) return { say: `No tengo instalada la ${intent.name}.` }
      if (settings?.bible.currentId !== hit.id) actions?.update({ bible: { currentId: hit.id } })
      // si hay un pasaje preparado, se vuelve a preparar en la traducción nueva (sin tocar el directo)
      if (mem.bible && mem.bible.bibleId !== hit.id) {
        const r = await doBible(mem.bible.ref, false, settings, hit.abbrev)
        return { say: `Cambiado a la ${hit.abbrev}. ` + r.say, ask: r.ask }
      }
      return { say: `Cambiado a la ${hit.abbrev}.` }
    }
    case 'newSong': {
      if (!actions) return { say: 'No puedo abrir el editor ahora.' }
      actions.newSong(intent.title)
      return { say: intent.title ? `Abro una canción nueva: ${intent.title}. Escriba la letra en el editor.` : 'Abro una canción nueva. Escriba el título y la letra en el editor.' }
    }
    case 'assistant': {
      const to = ASSISTANTS[intent.id]
      if (settings?.sion.assistant === intent.id) return { say: `Ya está hablando con ${to.name}.` }
      return { say: `Le paso con ${to.name}.` }
    }
    default:
      return { say: 'No he entendido la orden.' }
  }
}
