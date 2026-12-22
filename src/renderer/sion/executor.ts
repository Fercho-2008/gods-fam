/**
 * Ejecutor de los asistentes: intención → funciones que YA existen en GOD'S FAM (Preparado, En directo, Biblia,
 * canciones, medios). No hay un segundo motor. Devuelve qué decir y, si pregunta, qué espera como respuesta.
 *
 * Reglas: preparar nunca toca lo que está en directo; proyectar solo con orden explícita o con un «sí» a la pregunta
 * «¿Quiere que lo proyecte?»; nada de elegir al azar; nada inventado (si no está, se dice).
 * Trato de usted siempre.
 */
import type { Presentation, Settings } from '@shared/types'
import { BOOKS } from '@shared/insight/books'
import { norm, type BibleTarget, type Intent } from '@shared/sion/interpret'
import { mediaPresentation } from '@shared/slides'
import { api } from '../api'
import { projection } from '../state/projection'
import { bibleToPresentation, songToPresentation } from '../state/loaders'

export type Pending =
  | { type: 'confirm-project'; label: string }
  | { type: 'choose-song'; options: { id: string; title: string }[]; project: boolean }
  | { type: 'confirm-intent'; intent: Intent }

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
const PENDING_MS = 25000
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
  return { say: `Lo tengo: ${label}. ¿Quiere que lo proyecte?`, ask: { type: 'confirm-project', label } }
}

async function prepareSong(id: string, title: string, project: boolean, settings: Settings | null): Promise<Reply> {
  const p = await songToPresentation(id, settings)
  if (project) {
    projection.showNow(p)
    return { say: `Proyectando ${title}.` }
  }
  projection.setPreview(p)
  return { say: `He encontrado ${title}. Preparada. ¿Quiere que la proyecte?`, ask: { type: 'confirm-project', label: title } }
}

async function doSong(query: string, project: boolean, settings: Settings | null): Promise<Reply> {
  const found = await api('songs:list', { q: query }).catch(() => [])
  if (!found.length) return { say: 'No he encontrado esa canción.' }
  const q = norm(query)
  const exact = found.filter((s) => norm(s.title) === q)
  if (exact.length === 1) return prepareSong(exact[0].id, exact[0].title, project, settings)
  if (found.length === 1) return prepareSong(found[0].id, found[0].title, project, settings)
  const options = (exact.length > 1 ? exact : found).slice(0, 3).map((s) => ({ id: s.id, title: s.title }))
  const names = options.map((o, i) => `${['la primera', 'la segunda', 'la tercera'][i]}, ${o.title}`).join('; ')
  const n = exact.length > 1 ? exact.length : found.length
  return { say: `He encontrado ${n} canciones parecidas: ${names}. ¿Cuál quiere?`, ask: { type: 'choose-song', options, project } }
}

async function doMedia(query: string, kind: 'video' | 'image' | undefined, project: boolean): Promise<Reply> {
  const all = await api('media:list', kind, 'media').catch(() => [])
  const q = norm(query)
  const hits = all.filter((m) => norm(m.name).includes(q))
  const what = kind === 'image' ? 'imagen' : 'vídeo'
  if (!hits.length) return { say: `No he encontrado ese ${what === 'imagen' ? 'archivo' : what}.` }
  if (hits.length > 1 && !hits.some((m) => norm(m.name) === q)) return { say: `He encontrado ${hits.length} archivos con ese nombre. Dígame el nombre completo, por favor.` }
  const m = hits.find((x) => norm(x.name) === q) ?? hits[0]
  const p = mediaPresentation(m)
  if (project) {
    projection.showNow(p)
    return { say: `Proyectando ${m.name}.` }
  }
  projection.setPreview(p)
  return { say: `${m.name} preparado. ¿Quiere que lo proyecte?`, ask: { type: 'confirm-project', label: m.name } }
}

function doProject(): Reply {
  const s = projection.get()
  if (!s.preview || !s.preview.slides.length) return { say: 'No hay ningún contenido preparado.' }
  projection.goLive()
  return { say: `Proyectando ${titleOf(s.preview)}.` }
}

/** Ejecuta una intención. `settings` = ajustes actuales del programa. */
export async function execute(intent: Intent, settings: Settings | null): Promise<Reply> {
  const now = Date.now()
  const pending = mem.pending && now - mem.at < PENDING_MS ? mem.pending : null
  mem.pending = null
  if (mem.bible && now - mem.at > CONTEXT_MS) mem.bible = null
  mem.at = now
  const reply = await run(intent, settings, pending)
  if (reply.ask) mem.pending = reply.ask
  return reply
}

async function run(intent: Intent, settings: Settings | null, pending: Pending | null): Promise<Reply> {
  const s = projection.get()
  switch (intent.kind) {
    case 'bible':
      return doBible(intent.ref, intent.project, settings, intent.translation)
    case 'song':
      return doSong(intent.query, intent.project, settings)
    case 'media':
      return doMedia(intent.query, intent.media, intent.project)
    case 'project':
      return doProject()
    case 'maybe':
      return { say: intent.question, ask: { type: 'confirm-intent', intent: intent.intent } }
    case 'yes':
      if (pending?.type === 'confirm-intent') return run(pending.intent, settings, null)
      if (pending?.type === 'confirm-project') return doProject()
      if (pending?.type === 'choose-song') return { say: 'Dígame cuál: la primera, la segunda o la tercera.', ask: pending }
      return { say: 'No tengo ninguna pregunta pendiente.' }
    case 'no':
      return { say: pending?.type === 'confirm-project' ? 'De acuerdo. Se queda preparado.' : 'De acuerdo.' }
    case 'choose': {
      if (pending?.type !== 'choose-song') return { say: 'No tengo ninguna lista abierta.' }
      const o = pending.options[intent.index - 1]
      if (!o) return { say: `Solo hay ${pending.options.length} opciones.`, ask: pending }
      return prepareSong(o.id, o.title, pending.project, settings)
    }
    case 'next':
    case 'prev': {
      if (!s.preview || !s.preview.slides.length) return { say: 'No hay ningún contenido preparado.' }
      const i = s.previewIndex + (intent.kind === 'next' ? 1 : -1)
      if (i >= s.preview.slides.length) return { say: 'Ya es la última diapositiva.' }
      if (i < 0) return { say: 'Ya es la primera diapositiva.' }
      projection.selectPreview(i)
      return { say: intent.kind === 'next' ? 'Siguiente diapositiva preparada.' : 'Diapositiva anterior preparada.' }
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
    default:
      return { say: 'No he entendido la orden.' }
  }
}
