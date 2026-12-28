/**
 * Motor de diapositivas (puro, sin dependencias): convierte letras de canciones y pasajes bíblicos
 * en diapositivas. Lo usan el editor, las miniaturas, «Preparado», «En directo» y la pantalla de proyección.
 *
 * Reglas de la letra (fáciles de explicar):
 *  - Una línea en blanco = nueva diapositiva.
 *  - Una etiqueta en su propia línea empieza una sección: «[Coro]», «[Verso 2]» o simplemente «Coro», «Verso 2», «Puente»…
 */
import type { Feed, Timer, PresentationFile, TemplateConfig, BiblePassage, Presentation, Slide, Background, SongBackgrounds, TextLook } from './types'
import { validMarks, type SongMotion } from './motion'
import { validFormat, type SongFormat } from './format'

export const SECTION_NAMES = [
  'Verso', 'Coro', 'Pre-coro', 'Puente', 'Intro', 'Final', 'Estribillo', 'Interludio', 'Tag', 'Estrofa'
] as const

const LABEL_WORDS =
  /^(verso|verse|coro|chorus|pre-?coro|pre-?chorus|puente|bridge|intro|final|ending|outro|estribillo|interludio|tag|estrofa|vamp)(\s+\d{1,2})?\s*:?$/i

/** Devuelve la etiqueta si la línea es una etiqueta de sección; si no, null. */
export function sectionLabel(line: string): string | null {
  const t = line.trim()
  const br = /^\[(.{1,40})\]$/.exec(t)
  if (br) return br[1].trim()
  const m = LABEL_WORDS.exec(t)
  if (!m) return null
  const word = t.replace(/:$/, '').trim()
  return word.charAt(0).toUpperCase() + word.slice(1)
}

export interface LyricsBlock {
  label?: string
  lines: string[]
}

/** Divide la letra en bloques (= diapositivas) con su etiqueta. */
export function parseLyrics(lyrics: string): LyricsBlock[] {
  const out: LyricsBlock[] = []
  let label: string | undefined
  let cur: string[] = []
  const flush = (): void => {
    if (cur.length) out.push({ label, lines: cur })
    cur = []
  }
  for (const raw of lyrics.replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.replace(/\s+$/, '')
    const lab = sectionLabel(line)
    if (lab) {
      flush()
      label = lab
    } else if (line.trim() === '') flush()
    else cur.push(line.trim())
  }
  flush()
  return out
}

export function songSlides(lyrics: string): Slide[] {
  return parseLyrics(lyrics).map((b, i) => ({ id: `s${i}`, label: b.label, text: b.lines.join('\n') }))
}

/** Vuelve a escribir la letra dividiendo cada diapositiva en grupos de `n` líneas (conserva las etiquetas). */
export function splitEvery(lyrics: string, n: number): string {
  const size = Math.max(1, Math.floor(n))
  const parts: string[] = []
  let last: string | undefined
  for (const b of parseLyrics(lyrics)) {
    if (b.label && b.label !== last) parts.push(`[${b.label}]`)
    last = b.label
    for (let i = 0; i < b.lines.length; i += size) parts.push(b.lines.slice(i, i + size).join('\n') + '\n')
  }
  return parts.join('\n').replace(/\n+$/, '\n').replace(/\]\n\n/g, ']\n')
}

/** Siguiente número libre para una sección («Verso 3» si ya hay Verso 1 y 2). */
export function nextSectionLabel(lyrics: string, name: string): string {
  if (name !== 'Verso' && name !== 'Estrofa') return name
  const used = parseLyrics(lyrics)
    .map((b) => b.label ?? '')
    .filter((l) => l.toLowerCase().startsWith(name.toLowerCase()))
  const nums = used.map((l) => Number(/\d+/.exec(l)?.[0] ?? 1))
  return `${name} ${nums.length ? Math.max(...nums) + 1 : 1}`
}

const normLabel = (s: string): string => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim()

/** Secciones de la letra, en su orden y sin repetir («Verso 1», «Coro», «Verso 2»…). */
export function sectionNames(lyrics: string): string[] {
  const out: string[] = []
  for (const b of parseLyrics(lyrics)) if (b.label && !out.some((x) => normLabel(x) === normLabel(b.label!))) out.push(b.label)
  return out
}

/** Partes de un orden escrito «Verso 1, Coro, Verso 2, Coro» (también separado por líneas o «/»). */
export function orderParts(order: string): string[] {
  return order.split(/[,\n/;]+/).map((x) => x.trim()).filter(Boolean)
}

/**
 * Reordena las diapositivas según el orden de secciones; una sección puede salir varias veces (el coro tras cada verso).
 * Nombres que no existen se ignoran; si no queda nada se usa el orden de la letra. «Verso» vale también por «Verso 1».
 */
export function arrangeSlides(slides: Slide[], order: string): Slide[] {
  const parts = orderParts(order)
  if (!parts.length) return slides
  const out: Slide[] = []
  parts.forEach((p, k) => {
    const want = normLabel(p)
    let group = slides.filter((s) => s.label && normLabel(s.label) === want)
    if (!group.length) group = slides.filter((s) => s.label && normLabel(s.label) === want + ' 1')
    group.forEach((s) => out.push({ ...s, id: `${s.id}r${k}` }))
  })
  return out.length ? out : slides
}

/** Secciones del orden que no existen en la letra (para avisar en el editor). */
export function unknownOrderParts(lyrics: string, order: string): string[] {
  const names = sectionNames(lyrics).map(normLabel)
  return orderParts(order).filter((p) => !names.includes(normLabel(p)) && !names.includes(normLabel(p) + ' 1'))
}

/** Sin el ajuste «Mostrar autor y copyright en pantalla» (desactivado por defecto) la canción va sin ellos. */
export function withCredits(p: Presentation, show: boolean | undefined): Presentation {
  return show || !p.copyright ? p : { ...p, copyright: undefined }
}

export function songPresentation(
  song: { id: string; title: string; lyrics: string; copyright?: string | null; author?: string | null; backgrounds?: SongBackgrounds; order?: string; motion?: SongMotion; format?: SongFormat },
  font: string,
  /** Convierte el id de un medio en fondo (null si ya no existe en la biblioteca). */
  resolveBg?: (mediaId: string | null | undefined) => Background | null,
  /** Mismo aspecto que los versículos (Ajustes → General). */
  look?: TextLook
): Presentation {
  const credits = [song.author, song.copyright].filter(Boolean).join(' · ')
  const slides = songSlides(song.lyrics)
  const bgs = song.backgrounds
  if (resolveBg && bgs) slides.forEach((s, i) => {
    const b = resolveBg(bgs.slides[String(i)])
    if (b) s.background = b
  })
  // GOD'S FAM MOTION: cada diapositiva lleva sus fragmentos animados (solo los que siguen coincidiendo con el texto)
  if (song.motion) slides.forEach((s, i) => {
    const m = validMarks(s.text, song.motion!.slides[String(i)])
    if (m.length) s.motion = m
  })
  // formato tipo procesador de textos (solo lo que sigue coincidiendo con el texto) y cuadro propio de cada diapositiva
  if (song.format) slides.forEach((s, i) => {
    const f = validFormat(s.text, song.format!.slides[String(i)])
    if (f.length) s.format = f
    const b = song.format!.boxes[String(i)]
    if (b) s.box = b
  })
  return {
    key: `song:${song.id}`, title: song.title, style: 'song', look, font, copyright: credits || undefined,
    // con orden propio, las secciones se proyectan en ese orden (repetidas si hace falta); cada copia lleva su fondo
    slides: song.order ? arrangeSlides(slides, song.order) : slides,
    background: resolveBg && bgs ? resolveBg(bgs.song) : null
  }
}

/**
 * Tras editar la letra, mantiene cada fondo de diapositiva con su diapositiva aunque cambie de número:
 * primero busca una diapositiva con el mismo texto; si no, se queda en el mismo número.
 */
export function remapSlideBackgrounds(map: Record<string, string>, oldTexts: string[], newTexts: string[]): Record<string, string> {
  const out: Record<string, string> = {}
  const used = new Set<number>()
  for (const [k, id] of Object.entries(map)) {
    const i = Number(k)
    let j = newTexts[i] === oldTexts[i] ? i : newTexts.findIndex((t, n) => !used.has(n) && t === oldTexts[i])
    if (j < 0) j = i < newTexts.length && !used.has(i) ? i : -1
    if (j >= 0) {
      out[String(j)] = id
      used.add(j)
    }
  }
  return out
}

/** Imagen o vídeo de la biblioteca como elemento propio: una sola diapositiva a pantalla completa. */
export function mediaPresentation(m: { id: string; name: string; kind: 'image' | 'video'; loop?: boolean; thumbAt?: number | null; fit?: 'contain' | 'fill' | 'cover' | null }): Presentation {
  return {
    key: `media:${m.id}`, title: m.name, style: 'media', font: 'Tahoma',
    slides: [{ id: 'm0', label: m.kind === 'video' ? 'Vídeo' : 'Imagen', text: m.name, media: { mediaId: m.id, kind: m.kind, loop: m.kind === 'video' && !!m.loop, ...(m.thumbAt != null ? { thumbAt: m.thumbAt } : {}), ...(m.fit ? { fit: m.fit } : {}) } }]
  }
}

/** Temporizador como elemento propio: una diapositiva a pantalla completa (sobre el fondo de los temporizadores). */
export function timerPresentation(t: Timer): Presentation {
  const { id, name, createdAt: _c, ...cfg } = t
  return { key: `timer:${id}`, title: name, style: 'timer', font: cfg.font, slides: [{ id: 't0', label: 'Temporizador', text: name, timer: cfg }] }
}

/**
 * Diapositiva de texto libre (anuncios, una frase…): cada bloque separado por una línea en blanco es una diapositiva.
 * Se ve con el mismo estilo que las canciones.
 */
export function textPresentation(key: string, title: string, text: string, font: string, look?: TextLook): Presentation {
  const blocks = text.replace(/\r\n/g, '\n').split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean)
  const slides: Slide[] = (blocks.length ? blocks : ['']).map((b, i) => ({ id: `t${i}`, label: blocks.length > 1 ? `Diapositiva ${i + 1}` : 'Texto', text: b }))
  return { key, title, style: 'song', font, look, slides }
}

/** Aplica una plantilla de texto (letra, aspecto, tamaño, posición, color, mayúsculas). Sin plantilla, no cambia nada. */
export function applyTemplate(p: Presentation, t?: TemplateConfig | null): Presentation {
  if (!t) return p
  const base: TextLook = p.look ?? { variant: 'sombra', max: 110, refScale: 0.82, pos: 'center' }
  return {
    ...p,
    font: t.font,
    look: { ...base, variant: t.variant, max: t.max, pos: t.pos, color: t.color.toLowerCase() === '#ffffff' ? undefined : t.color, upper: t.upper || undefined }
  }
}

/** Presentación importada (PowerPoint o PDF): una diapositiva por imagen, entera sobre negro. */
export function presentationSlides(p: PresentationFile): Presentation {
  const slides: Slide[] = []
  for (let n = 1; n <= p.slides; n++) slides.push({ id: `p${n}`, label: `Diapositiva ${n}`, text: '', pres: { id: p.id, n } })
  return { key: `pres:${p.id}`, title: p.name, style: 'media', font: 'Tahoma', slides }
}

/** Fuente en directo (cámara o capturadora) como elemento propio: una diapositiva a pantalla completa. */
export function feedPresentation(f: Feed): Presentation {
  const { id, name, createdAt: _c, ...cfg } = f
  return { key: `feed:${id}`, title: name, style: 'media', font: 'Tahoma', slides: [{ id: 'f0', label: 'Fuente', text: name, feed: { ...cfg, feedId: id } }] }
}

/** Estilo fijo de la Biblia: N versículos por diapositiva, número del versículo y referencia abajo. */
export function biblePresentation(p: BiblePassage, versesPerSlide: number, font: string, look?: TextLook, numbers = true): Presentation {
  const per = Math.max(1, versesPerSlide)
  const slides: Slide[] = []
  for (let i = 0; i < p.verses.length; i += per) {
    const group = p.verses.slice(i, i + per)
    const first = group[0]
    const lastV = group[group.length - 1]
    const end = lastV.verseTo
    const ref = `${p.bookName} ${p.chapter}:${first.verse}${end !== first.verse ? `-${end}` : ''}`
    slides.push({
      id: `v${first.verse}`,
      label: ref,
      text: group.map((v) => v.text).join(' '),
      parts: group.map((v) => ({ number: !numbers ? '' : v.verseTo !== v.verse ? `${v.verse}-${v.verseTo}` : String(v.verse), text: v.text })),
      footer: ref,
      abbrev: p.bibleAbbrev
    })
  }
  return {
    key: `bible:${p.bibleId}:${p.book}:${p.chapter}:${p.from}-${p.to}`,
    title: `${p.reference} (${p.bibleAbbrev})`,
    style: 'bible',
    look,
    font,
    copyright: p.copyright || undefined,
    slides
  }
}

/** Aspecto de la letra a partir de los ajustes. */
export function lookOf(p?: { bibleStyle: TextLook['variant']; textMax: number; refScale: number; textPos?: TextLook['pos'] } | null): TextLook {
  return { variant: p?.bibleStyle ?? 'sombra', max: p?.textMax ?? 110, refScale: p?.refScale ?? 0.82, pos: p?.textPos ?? 'center' }
}

/** Tipo de sección de una etiqueta («Verso 2», «Coro», «Pre-coro»…) para darle su color en las miniaturas. */
export type SectionKind = 'verso' | 'coro' | 'precoro' | 'puente' | 'intro' | 'final' | 'otra'
export function sectionKind(label?: string): SectionKind | null {
  if (!label) return null
  const l = label.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  if (/^pre[\s-]?(coro|estribillo|chorus)/.test(l)) return 'precoro'
  if (/^(verso|estrofa|verse)/.test(l)) return 'verso'
  if (/^(coro|estribillo|chorus)/.test(l)) return 'coro'
  if (/^(puente|bridge)/.test(l)) return 'puente'
  if (/^intro/.test(l)) return 'intro'
  if (/^(final|outro|coda|ending)/.test(l)) return 'final'
  return 'otra'
}

/**
 * Divide en diapositivas una letra pegada, sin poner etiquetas.
 * Respeta las estrofas que ya vengan separadas por líneas en blanco; las muy largas (o la letra entera si viene seguida)
 * se parten en trozos parecidos de hasta `maxLines` líneas, cortando mejor donde una línea acaba en signo de puntuación.
 * Las líneas muy largas cuentan como dos. Las etiquetas que ya traiga se quedan donde están.
 */
export function autoSplit(text: string, maxLines = 4): string {
  const clean = text.replace(/\r\n?/g, '\n').replace(/[ \t]+$/gm, '').trim()
  if (!clean) return ''
  const weight = (l: string): number => (l.length > 42 ? 2 : 1)
  const out: string[] = []
  for (const block of clean.split(/\n\s*\n+/)) {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean)
    const head = lines[0] && /^\[[^\]]+\]$/.test(lines[0]) ? lines.shift()! + '\n' : ''
    const total = lines.reduce((s, l) => s + weight(l), 0)
    // reparto parecido: el tamaño ideal se recalcula con lo que queda (10 líneas → 3 + 4 + 3)
    let partsLeft = Math.ceil(total / maxLines)
    let remaining = total
    const chunks: string[][] = []
    let cur: string[] = []
    let w = 0
    lines.forEach((l, i) => {
      cur.push(l)
      w += weight(l)
      const next = lines[i + 1]
      if (next === undefined) return
      const target = remaining / partsLeft
      const punct = /[.!?;:,]$/.test(l)
      if (w + weight(next) > maxLines || (w >= target - 0.5 && punct) || w >= Math.round(target)) {
        chunks.push(cur)
        remaining -= w
        partsLeft = Math.max(1, partsLeft - 1)
        cur = []
        w = 0
      }
    })
    if (cur.length) chunks.push(cur)
    out.push(head + chunks.map((c) => c.join('\n')).join('\n\n'))
  }
  return out.join('\n\n')
}