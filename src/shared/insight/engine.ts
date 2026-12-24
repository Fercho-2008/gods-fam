/**
 * GOD'S FAM INSIGHT — motor de búsqueda temática (local, sin red, sin modelos de IA).
 *
 * 1. La búsqueda se normaliza (sin acentos, sin palabras vacías) y se reduce a raíces («arrepentirse» → «arrepent»).
 * 2. Se buscan temas cuyos alias (formas equivalentes) estén contenidos en la búsqueda: coincidencia fuerte.
 *    Las «claves» (situaciones o ideas que evocan el tema) dan una coincidencia más débil.
 * 3. Cada tema encontrado aporta sus pasajes con su nivel. Los temas relacionados aportan solo sus pasajes más claros
 *    y con menos peso, así que nunca aparecen como «muy relacionados» por una conexión indirecta.
 * 4. Los pasajes se unen (el mismo pasaje por varios temas suma un poco) y se ordenan por puntuación.
 * El motor solo recomienda citas y explica la relación: el texto bíblico lo pone la Biblia instalada.
 */
import { parseInsightRef, refKey, type InsightRef } from './books'
import { INSIGHT_PACKS, type InsightPack, type Nature, type Relation, type TopicDef } from './topics'

export type Relevance = 'alta' | 'media' | 'baja'
export const RELEVANCE_LABEL: Record<Relevance, string> = { alta: 'Muy relacionado', media: 'Relacionado', baja: 'Relación complementaria' }
export const NATURE_LABEL: Record<Nature, string> = { e: 'Enseñanza explícita', r: 'Relato', o: 'Oración o salmo', p: 'Promesa', a: 'Aplicación temática (relación indirecta)' }
export const RELATION_LABEL: Record<Relation, string> = { eq: 'Equivalente', rel: 'Relacionado', sub: 'Subtema' }

export interface InsightResult {
  ref: InsightRef
  key: string
  score: number
  relevance: Relevance
  nature: Nature
  why: string
  /** Tema del que sale la explicación. */
  topicId: string
  topicName: string
  /** true si llega por un tema relacionado (no por el que se buscó). */
  indirect: boolean
  /** Otros temas encontrados que también incluyen este pasaje. */
  alsoIn: string[]
  order: number
  /** Nivel revisado del pasaje en su tema (1 muy relacionado, 2 relacionado, 3 complementario). */
  level: 1 | 2 | 3
}

export interface InsightAnswer {
  query: string
  /** Temas reconocidos en la búsqueda (de más a menos coincidencia). */
  topics: Array<{ id: string; name: string; score: number }>
  results: InsightResult[]
  /** Conceptos relacionados para seguir explorando. */
  related: Array<{ id: string; name: string; kind: Relation }>
  /** Si no se reconoce ningún tema: los que más se parecen. */
  suggestions: Array<{ id: string; name: string }>
}

// ------------------------------------------------------------------------------------------------ texto
const STOP = new Set(
  ('a al ante bajo con contra de del desde durante en entre hacia hasta para por segun sin sobre tras el la los las lo un una unos unas ' +
    'y e o u ni no que se me te le les nos os mi mis tu tus su sus nuestro nuestra es son era ser estar esta este esto esa ese eso ' +
    'como cuando donde muy mas pero si ya hay estoy tengo tiene mucho mucha').split(' ')
)
// palabras de la propia búsqueda («versículos sobre…») que no son parte del tema: solo se quitan de lo que escribe el usuario
const META = new Set('tema temas pasaje pasajes versiculo versiculos biblia biblico biblica cita citas quiero busco buscar algo acerca habla hablan dice'.split(' '))
// palabras demasiado generales para reconocer un tema por sí solas
const GENERIC = new Set(['dios', 'senor', 'jesus', 'cristo', 'jehova', 'padre', 'hij', 'vida', 'cosa', 'gent', 'person'])
const SUFFIXES = ['imientos', 'imiento', 'amientos', 'amiento', 'aciones', 'acion', 'iciones', 'icion', 'idades', 'idad', 'mente', 'adora', 'ador',
  'arse', 'erse', 'irse', 'ando', 'iendo', 'adas', 'idas', 'ados', 'idos', 'ada', 'ida', 'ado', 'ido', 'aran', 'eran', 'iran', 'ara', 'era', 'ira',
  'ar', 'er', 'ir', 'as', 'es', 'os', 'an', 'en', 'a', 'e', 'o', 's']

export function normalize(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9ñ ]+/g, ' ').replace(/\s+/g, ' ').trim()
}

export function stem(w: string): string {
  for (const suf of SUFFIXES) if (w.length - suf.length >= 4 && w.endsWith(suf)) return w.slice(0, -suf.length)
  return w
}

/** Raíces de las palabras con contenido. */
export function stems(s: string): string[] {
  return normalize(s).split(' ').filter((w) => w && !STOP.has(w)).map(stem)
}

/** Raíces de lo que escribe el usuario (además se quitan «versículos», «tema», «sobre»…). */
export function queryStems(s: string): string[] {
  return normalize(s).split(' ').filter((w) => w && !STOP.has(w) && !META.has(w)).map(stem)
}

// ------------------------------------------------------------------------------------------------ índice
interface Topic extends TopicDef {
  /** order: posición en la lista revisada (a igual puntuación, manda el orden en que se escribió). */
  refs: Array<{ ref: InsightRef; key: string; level: 1 | 2 | 3; nature: Nature; why: string; order: number }>
  aliasStems: string[][]
  keyStems: string[][]
}

export interface InsightIndex {
  topics: Map<string, Topic>
  revision: string
}

export function buildIndex(packs: InsightPack[] = INSIGHT_PACKS): InsightIndex {
  const map = new Map<string, Topic>()
  for (const pack of packs) {
    for (const t of pack.topics) {
      const prev = map.get(t.id)
      const refs = t.passages.flatMap(([r, level, nature, why], order) => {
        const ref = parseInsightRef(r)
        return ref ? [{ ref, key: refKey(ref), level, nature, why, order }] : []
      })
      const toStems = (list: string[] | undefined): string[][] => (list ?? []).map(stems).filter((x) => x.length)
      if (prev) {
        // un paquete posterior amplía el tema (nuevos alias, relaciones o pasajes)
        prev.aliasStems.push(...toStems(t.aliases))
        prev.keyStems.push(...toStems(t.keys))
        prev.related = [...(prev.related ?? []), ...(t.related ?? [])]
        prev.refs.push(...refs.filter((r) => !prev.refs.some((p) => p.key === r.key)))
      } else {
        map.set(t.id, { ...t, refs, aliasStems: toStems([t.name, ...t.aliases]), keyStems: toStems(t.keys) })
      }
    }
  }
  return { topics: map, revision: packs.map((p) => `${p.id}@${p.revision}`).join('+') }
}

// ------------------------------------------------------------------------------------------------ búsqueda
const LEVEL_W = { 1: 1, 2: 0.72, 3: 0.48 } as const
const REL_W: Record<Relation, number> = { eq: 0.8, sub: 0.6, rel: 0.45 }

function contains(query: string[], phrase: string[]): boolean {
  return phrase.every((p) => query.includes(p))
}

/** Puntuación de un tema para la búsqueda (0 = nada que ver) y palabras de la búsqueda que explica. */
function topicScore(t: Topic, q: string[]): { score: number; words: Set<string> } {
  let best = 0
  let hits = 0
  const words = new Set<string>()
  for (const a of t.aliasStems) {
    if (a.every((w) => GENERIC.has(w))) continue
    if (contains(q, a)) {
      best = Math.max(best, 1 + 0.08 * (a.length - 1))
      hits++
      a.forEach((w) => words.add(w))
    }
  }
  for (const k of t.keyStems) {
    if (k.every((w) => GENERIC.has(w))) continue
    if (contains(q, k)) {
      best = Math.max(best, 0.62 + 0.08 * (k.length - 1))
      hits++
      k.forEach((w) => words.add(w))
    }
  }
  return { score: best ? Math.min(1.3, best + 0.05 * (hits - 1)) : 0, words }
}

/** Distancia de edición (para palabras mal oídas: «repentimiento», «repeldimento» → «arrepentimiento»). */
function editDistance(a: string, b: string): number {
  const d = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0]
    d[0] = i
    for (let j = 1; j <= b.length; j++) {
      const tmp = d[j]
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1))
      prev = tmp
    }
  }
  return d[b.length]
}

/** Sin ningún tema: cada palabra larga se cambia por la palabra de los temas más parecida (si se parece de verdad). */
function fuzzyStems(index: InsightIndex, q: string[]): string[] {
  const vocab = new Set<string>()
  for (const t of index.topics.values()) for (const list of [t.aliasStems, t.keyStems]) for (const p of list) p.forEach((w) => vocab.add(w))
  return q.map((w) => {
    // solo palabras largas: una corta o a medias («humil») da sugerencias, no resultados
    if (w.length < 6 || vocab.has(w)) return w
    let best = w
    let bestD = Infinity
    for (const v of vocab) {
      if (v.length < 4) continue
      // una contiene a la otra («repentim» dentro de «arrepentim») o casi iguales (hasta 1 fallo cada 4 letras)
      const d = (v.includes(w) || w.includes(v)) && Math.abs(v.length - w.length) <= 3 ? Math.abs(v.length - w.length) * 0.25 : editDistance(w, v)
      if (d < bestD && d <= Math.max(1, Math.floor(Math.max(w.length, v.length) / 4))) {
        best = v
        bestD = d
      }
    }
    return best
  })
}

export function search(index: InsightIndex, query: string): InsightAnswer {
  let q = queryStems(query)
  const score = (qq: string[]) => [...index.topics.values()].map((t) => ({ t, ...topicScore(t, qq) })).filter((x) => x.score > 0)
  let scored = score(q)
  if (!scored.length) {
    q = fuzzyStems(index, q)
    scored = score(q)
  }
  // un tema más concreto manda: si otro solo explica una parte de sus palabras («fe» dentro de «fe en tiempos difíciles»),
  // ese otro queda como apoyo
  for (const x of scored) {
    for (const y of scored) {
      if (x !== y && y.words.size > x.words.size && [...x.words].every((w) => y.words.has(w))) {
        x.score *= 0.55
        break
      }
    }
  }
  const found = scored.sort((a, b) => b.score - a.score)
  // si un tema coincide con fuerza, los que solo coinciden por una clave suelta quedan como apoyo
  const top = found[0]?.score ?? 0
  const direct = found.filter((x) => x.score >= Math.min(0.9, top * 0.6))
  return answer(index, query, direct, q)
}

function answer(index: InsightIndex, query: string, direct: Array<{ t: Topic; score: number }>, q: string[]): InsightAnswer {

  const acc = new Map<string, InsightResult>()
  const add = (t: Topic, p: Topic['refs'][number], score: number, indirect: boolean): void => {
    const cur = acc.get(p.key)
    if (!cur) {
      acc.set(p.key, { ref: p.ref, key: p.key, score, relevance: 'baja', nature: p.nature, why: p.why, topicId: t.id, topicName: t.name, indirect, alsoIn: [], order: p.order, level: p.level })
      return
    }
    if (!cur.alsoIn.includes(t.name) && cur.topicName !== t.name) cur.alsoIn.push(t.name)
    if (score > cur.score) {
      Object.assign(cur, { score: score + 0.06 * cur.alsoIn.length, nature: p.nature, why: p.why, topicId: t.id, topicName: t.name, indirect, order: p.order, level: p.level })
    } else cur.score = Math.min(cur.score + 0.06, cur.score * 1.08)
  }

  for (const { t, score } of direct) for (const p of t.refs) add(t, p, score * LEVEL_W[p.level], false)
  const directIds = new Set(direct.map((d) => d.t.id))
  for (const { t, score } of direct) {
    for (const [rid, kind] of t.related ?? []) {
      const r = index.topics.get(rid)
      if (!r || directIds.has(rid)) continue
      // de un tema relacionado solo entran sus pasajes más claros
      for (const p of r.refs) if (p.level === 1) add(r, p, score * REL_W[kind] * LEVEL_W[p.level], true)
    }
  }
  // la etiqueta nunca supera el nivel revisado del pasaje, y lo que llega por un tema relacionado no pasa de «Relacionado»
  const RANK: Relevance[] = ['baja', 'media', 'alta']
  const results = [...acc.values()]
    .map((r) => {
      const byScore = r.score >= 0.85 ? 2 : r.score >= 0.5 ? 1 : 0
      const byLevel = 3 - r.level
      const cap = r.indirect ? 1 : 2
      return { ...r, score: Math.round(r.score * 1000) / 1000, relevance: RANK[Math.min(byScore, byLevel, cap)] }
    })
    .filter((r) => r.score >= 0.25)
    .sort((a, b) => b.score - a.score || a.order - b.order || a.ref.book - b.ref.book)

  const related: InsightAnswer['related'] = []
  for (const { t } of direct) {
    for (const [rid, kind] of t.related ?? []) {
      const r = index.topics.get(rid)
      if (r && !directIds.has(rid) && !related.some((x) => x.id === rid)) related.push({ id: rid, name: r.name, kind })
    }
  }
  related.sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'eq' ? -1 : b.kind === 'eq' ? 1 : a.kind === 'sub' ? -1 : 1))

  return {
    query,
    topics: direct.map(({ t, score }) => ({ id: t.id, name: t.name, score })),
    results,
    related,
    suggestions: direct.length ? [] : suggest(index, q)
  }
}

/** Temas parecidos cuando no se reconoce ninguno (comparten el principio de alguna palabra). */
function suggest(index: InsightIndex, q: string[]): Array<{ id: string; name: string }> {
  const words = q.filter((w) => w.length >= 3)
  const scored = [...index.topics.values()].map((t) => {
    let s = 0
    for (const list of [...t.aliasStems, ...t.keyStems]) for (const a of list) for (const w of words) if (a.startsWith(w.slice(0, 4)) || w.startsWith(a.slice(0, 4))) s++
    return { id: t.id, name: t.name, s }
  })
  return scored.filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 6).map(({ id, name }) => ({ id, name }))
}

/** Lista de temas (para «Explorar temas»). */
export function allTopics(index: InsightIndex): Array<{ id: string; name: string; count: number }> {
  return [...index.topics.values()].map((t) => ({ id: t.id, name: t.name, count: t.refs.length })).sort((a, b) => a.name.localeCompare(b.name, 'es'))
}

/** Búsqueda directa de un tema por su id (al pulsar un concepto relacionado). */
export function searchTopic(index: InsightIndex, id: string): InsightAnswer {
  const t = index.topics.get(id)
  return t ? answer(index, t.name, [{ t, score: 1 }], []) : search(index, id)
}
