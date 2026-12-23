/**
 * INSIGHT para el asistente: búsqueda temática bíblica local (la misma base revisada del panel INSIGHT).
 * Nunca da texto bíblico: solo citas y por qué se relacionan. Decisión del usuario: dice en voz alta los 3 principales
 * y enseña la lista completa por escrito.
 */
import { buildIndex, search, RELEVANCE_LABEL, type InsightIndex } from '../insight/engine'
import { refLabel } from '../insight/books'
import type { BibleTarget } from './interpret'

export interface InsightItem {
  label: string
  ref: BibleTarget
  why: string
  relevance: string
}
export interface InsightFound {
  query: string
  topic: string | null
  items: InsightItem[]
}

let index: InsightIndex | null = null

export function insightFor(query: string, max = 8): InsightFound {
  index ??= buildIndex()
  const a = search(index, query)
  return {
    query,
    topic: a.topics[0]?.name ?? null,
    items: a.results.slice(0, max).map((r) => ({
      label: refLabel(r.ref),
      ref: { book: r.ref.book, chapter: r.ref.chapter, from: r.ref.from, to: r.ref.to },
      why: r.why,
      relevance: RELEVANCE_LABEL[r.relevance]
    }))
  }
}

/** Lo que se dice en voz alta: los 3 principales y una pregunta. */
export function insightSay(f: InsightFound): string {
  if (!f.items.length) return `No tengo pasajes revisados sobre «${f.query}», señor. Pruebe con otra palabra.`
  const top = f.items.slice(0, 3).map((i) => i.label)
  const list = top.length > 1 ? `${top.slice(0, -1).join(', ')} y ${top[top.length - 1]}` : top[0]
  return `Sobre ${f.topic ? f.topic.toLowerCase() : `«${f.query}»`}, señor, los principales son ${list}. ¿Preparo alguno?`
}

/** «¿Qué versículos hablan del perdón?», «pasajes sobre la fe», «versos para el arrepentimiento» → tema. */
const ASK_RE =
  /^(?:(?:que|cuales|dime|dame|busca|buscame|muestrame|ensename)\s+)?(?:(?:los|unos|algunos)\s+)?(?:versiculos|versos|pasajes|textos|citas|lecturas)\s+(?:biblicos\s+)?(?:que\s+)?(?:hablan|hable|habla|van|vayan|traten|tratan)?\s*(?:sobre|de|del|de la|con|con el|con la|para|para el|para la|acerca de)\s+(.+)$/

export function insightQuestion(text: string): string | null {
  const t = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[¿?¡!.,]/g, '').replace(/\s+/g, ' ').trim()
  const m = ASK_RE.exec(t)
  return m ? m[1].replace(/^(el|la|los|las)\s+/, '').trim() || null : null
}
