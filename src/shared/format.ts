/**
 * Formato de la letra de las canciones, como en un procesador de textos: tamaño, color, negrita, cursiva y subrayado
 * en trozos concretos, más la posición y el tamaño del cuadro del texto en cada diapositiva.
 *
 * La letra NO se toca (sigue siendo texto normal para buscar, External, el corrector…): el formato son marcas por
 * diapositiva { start, end, text, … } igual que GOD'S FAM MOTION, y si la letra cambia las marcas siguen a su trozo.
 */
import { z } from 'zod'

export interface FormatMark {
  start: number
  end: number
  /** el texto marcado (para comprobar que sigue ahí y volver a encontrarlo si la letra cambia) */
  text: string
  /** grosor: 'bold' o 'normal' (respecto al estilo general, que ya puede ser grueso) */
  w?: 'bold' | 'normal'
  i?: boolean
  u?: boolean
  /** color #rrggbb */
  color?: string
  /** tamaño respecto al resto de la letra (1 = igual) */
  size?: number
}

/** Cuadro del texto, en % del lienzo (0-100). */
export interface SlideBox {
  x: number
  y: number
  w: number
  h: number
}

export interface SongFormat {
  slides: Record<string, FormatMark[]>
  boxes: Record<string, SlideBox>
}

export type FormatPatch = { w?: 'bold' | 'normal' | null; i?: boolean | null; u?: boolean | null; color?: string | null; size?: number | null }

export const FORMAT_SIZES = [0.5, 0.65, 0.8, 1, 1.2, 1.4, 1.7, 2] as const
export const SIZE_MIN = 0.4
export const SIZE_MAX = 2.5

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/)
export const FormatMarkSchema = z.object({
  start: z.number().int().min(0).max(20_000),
  end: z.number().int().min(1).max(20_000),
  text: z.string().max(5000),
  w: z.enum(['bold', 'normal']).optional(),
  i: z.boolean().optional(),
  u: z.boolean().optional(),
  color: hex.optional(),
  size: z.number().min(SIZE_MIN).max(SIZE_MAX).optional()
})
export const SlideBoxSchema = z.object({ x: z.number().min(0).max(100), y: z.number().min(0).max(100), w: z.number().min(5).max(100), h: z.number().min(5).max(100) })
const key = z.string().regex(/^\d{1,4}$/)
export const SongFormatSchema = z.object({ slides: z.record(key, z.array(FormatMarkSchema).max(200)), boxes: z.record(key, SlideBoxSchema) })

export const EMPTY_FORMAT: SongFormat = { slides: {}, boxes: {} }

const hasStyle = (m: Omit<FormatMark, 'start' | 'end' | 'text'>): boolean => !!(m.w || m.i || m.u || m.color || (m.size && m.size !== 1))

/** Lee lo guardado (BD o archivo importado): lo que no sea válido se descarta, nunca da error. */
export function parseFormat(v: unknown): SongFormat {
  let raw = v
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw)
    } catch {
      return { slides: {}, boxes: {} }
    }
  }
  const out: SongFormat = { slides: {}, boxes: {} }
  if (!raw || typeof raw !== 'object') return out
  const o = raw as { slides?: unknown; boxes?: unknown }
  if (o.slides && typeof o.slides === 'object')
    for (const [k, list] of Object.entries(o.slides as Record<string, unknown>)) {
      if (!/^\d{1,4}$/.test(k) || !Array.isArray(list)) continue
      const ok = list.flatMap((m) => {
        const r = FormatMarkSchema.safeParse(m)
        return r.success && r.data.end > r.data.start && hasStyle(r.data) ? [r.data as FormatMark] : []
      })
      const clean = noOverlaps(ok)
      if (clean.length) out.slides[k] = clean
    }
  if (o.boxes && typeof o.boxes === 'object')
    for (const [k, b] of Object.entries(o.boxes as Record<string, unknown>)) {
      const r = SlideBoxSchema.safeParse(b)
      if (/^\d{1,4}$/.test(k) && r.success) out.boxes[k] = clampBox(r.data)
    }
  return out
}

function noOverlaps(marks: FormatMark[]): FormatMark[] {
  const out: FormatMark[] = []
  for (const m of [...marks].sort((a, b) => a.start - b.start)) if (!out.length || m.start >= out[out.length - 1].end) out.push(m)
  return out.slice(0, 200)
}

/** El cuadro siempre dentro de la pantalla y con un tamaño mínimo. */
export function clampBox(b: SlideBox): SlideBox {
  const r = (n: number): number => Math.round(n * 10) / 10
  const w = Math.min(100, Math.max(5, b.w))
  const h = Math.min(100, Math.max(5, b.h))
  return { x: r(Math.min(100 - w, Math.max(0, b.x))), y: r(Math.min(100 - h, Math.max(0, b.y))), w: r(w), h: r(h) }
}

/** Marcas que siguen valiendo para este texto (posición dentro y mismo texto marcado). */
export function validFormat(text: string, marks: FormatMark[] | undefined): FormatMark[] {
  if (!marks?.length) return []
  return noOverlaps(marks.filter((m) => m.start >= 0 && m.end <= text.length && m.end > m.start && text.slice(m.start, m.end) === m.text))
}

type Style = Omit<FormatMark, 'start' | 'end' | 'text'>
const sameStyle = (a: Style, b: Style): boolean => a.w === b.w && !!a.i === !!b.i && !!a.u === !!b.u && a.color === b.color && (a.size ?? 1) === (b.size ?? 1)

/** Estilo de cada letra del texto. */
function perChar(text: string, marks: FormatMark[]): Style[] {
  const out: Style[] = Array.from({ length: text.length }, () => ({}))
  for (const m of validFormat(text, marks)) for (let i = m.start; i < m.end; i++) out[i] = { w: m.w, i: m.i, u: m.u, color: m.color, size: m.size }
  return out
}

function fromChars(text: string, chars: Style[]): FormatMark[] {
  const out: FormatMark[] = []
  let i = 0
  while (i < chars.length) {
    let j = i + 1
    while (j < chars.length && sameStyle(chars[i], chars[j])) j++
    const st = chars[i]
    if (hasStyle(st)) {
      const m: FormatMark = { start: i, end: j, text: text.slice(i, j) }
      if (st.w) m.w = st.w
      if (st.i) m.i = true
      if (st.u) m.u = true
      if (st.color) m.color = st.color
      if (st.size && st.size !== 1) m.size = st.size
      out.push(m)
    }
    i = j
  }
  return out
}

/** Aplica un cambio de formato a [a, b) del texto de una diapositiva (null en un campo = quitarlo). */
export function applyFormat(text: string, marks: FormatMark[] | undefined, a: number, b: number, patch: FormatPatch): FormatMark[] {
  const chars = perChar(text, marks ?? [])
  for (let i = Math.max(0, a); i < Math.min(text.length, b); i++) {
    const st = { ...chars[i] }
    for (const [k, v] of Object.entries(patch) as [keyof FormatPatch, unknown][]) {
      if (v === undefined) continue
      if (v === null || v === false || (k === 'size' && v === 1)) delete st[k]
      else (st as Record<string, unknown>)[k] = k === 'size' ? Math.min(SIZE_MAX, Math.max(SIZE_MIN, v as number)) : v
    }
    chars[i] = st
  }
  return fromChars(text, chars)
}

/** Estilo común de [a, b): lo que todas las letras (sin contar espacios) tienen igual; si no, undefined en ese campo. */
export function styleOf(text: string, marks: FormatMark[] | undefined, a: number, b: number): Style {
  const chars = perChar(text, marks ?? [])
  const idx: number[] = []
  for (let i = Math.max(0, a); i < Math.min(text.length, b); i++) if (!/\s/.test(text[i])) idx.push(i)
  if (!idx.length) return {}
  const first = chars[idx[0]]
  const all = <K extends keyof Style>(k: K): Style[K] | undefined => (idx.every((i) => chars[i][k] === first[k]) ? first[k] : undefined)
  return { w: all('w'), i: idx.every((i) => chars[i].i) || undefined, u: idx.every((i) => chars[i].u) || undefined, color: all('color'), size: all('size') }
}

/** Trozos del texto con su formato (para pintarlo). */
export function formatSegments(text: string, marks: FormatMark[] | undefined): { text: string; mark?: FormatMark }[] {
  const ms = validFormat(text, marks)
  if (!ms.length) return [{ text }]
  const out: { text: string; mark?: FormatMark }[] = []
  let at = 0
  for (const m of ms) {
    if (m.start > at) out.push({ text: text.slice(at, m.start) })
    out.push({ text: m.text, mark: m })
    at = m.end
  }
  if (at < text.length) out.push({ text: text.slice(at) })
  return out
}

/** Estilo CSS de una marca. */
export function markCss(m: FormatMark): Record<string, string> {
  const s: Record<string, string> = {}
  if (m.w) s.fontWeight = m.w === 'bold' ? 'bold' : 'normal'
  if (m.i) s.fontStyle = 'italic'
  if (m.u) s.textDecoration = 'underline'
  if (m.color) s.color = m.color
  if (m.size && m.size !== 1) s.fontSize = `${m.size}em`
  return s
}

// ------------------------------------------------------------------ al editar la letra

function relocate(m: FormatMark, text: string): FormatMark | null {
  if (text.slice(m.start, m.end) === m.text) return m
  let best = -1
  for (let i = text.indexOf(m.text); i >= 0; i = text.indexOf(m.text, i + 1)) if (best < 0 || Math.abs(i - m.start) < Math.abs(best - m.start)) best = i
  return best < 0 ? null : { ...m, start: best, end: best + m.text.length }
}

/**
 * Tras editar la letra: cada diapositiva conserva su formato y su cuadro aunque cambie de número (mismo texto) o si
 * se edita (los trozos se vuelven a buscar). Lo que ya no existe se quita: nunca quedan marcas rotas.
 */
export function remapFormat(f: SongFormat, oldTexts: string[], newTexts: string[]): SongFormat {
  const slides: Record<string, FormatMark[]> = {}
  const boxes: Record<string, SlideBox> = {}
  const used = new Set<number>()
  const has = (i: number): boolean => !!(f.slides[String(i)]?.length || f.boxes[String(i)])
  const words = (s: string): Set<string> => new Set(s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean))
  const alike = (a: string, b: string): number => {
    const x = words(a)
    const y = words(b)
    const both = [...x].filter((w) => y.has(w)).length
    return x.size + y.size - both ? both / (x.size + y.size - both) : 0
  }
  // 1.º las diapositivas que no han cambiado (aunque cambien de número)
  const src = newTexts.map((t) => {
    const i = oldTexts.findIndex((o, k) => o === t && !used.has(k) && has(k))
    if (i >= 0) used.add(i)
    return i
  })
  // 2.º las editadas: la antigua que más se le parece (palabras en común), mejor si está en el mismo sitio
  newTexts.forEach((t, j) => {
    if (src[j] >= 0) return
    let best = -1
    let score = 0
    oldTexts.forEach((o, i) => {
      if (used.has(i) || !has(i) || newTexts.includes(o)) return
      const s = alike(o, t) + (i === j ? 0.15 : 0)
      if (s > score) {
        score = s
        best = i
      }
    })
    if (best >= 0 && score >= 0.4) {
      used.add(best)
      src[j] = best
    }
  })
  newTexts.forEach((t, j) => {
    const from = src[j]
    if (from < 0) return
    const marks = noOverlaps((f.slides[String(from)] ?? []).flatMap((m) => relocate(m, t) ?? []))
    if (marks.length) slides[String(j)] = marks
    const b = f.boxes[String(from)]
    if (b) boxes[String(j)] = { ...b }
  })
  return { slides, boxes }
}

/** Solo lo de las diapositivas que existen (al guardar). */
export function trimFormat(f: SongFormat, total: number): SongFormat {
  const keep = <T>(r: Record<string, T>): Record<string, T> => Object.fromEntries(Object.entries(r).filter(([k]) => Number(k) < total))
  return { slides: keep(f.slides), boxes: keep(f.boxes) }
}
