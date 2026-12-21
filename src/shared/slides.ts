/**
 * Motor de diapositivas (puro, sin dependencias): convierte letras de canciones y pasajes bíblicos
 * en diapositivas. Lo usan el editor, las miniaturas, «Preparado», «En directo» y la pantalla de proyección.
 *
 * Reglas de la letra (fáciles de explicar):
 *  - Una línea en blanco = nueva diapositiva.
 *  - Una etiqueta en su propia línea empieza una sección: «[Coro]», «[Verso 2]» o simplemente «Coro», «Verso 2», «Puente»…
 */
import type { BiblePassage, Presentation, Slide } from './types'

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

export function songPresentation(
  song: { id: string; title: string; lyrics: string; copyright?: string | null; author?: string | null },
  font: string
): Presentation {
  const credits = [song.author, song.copyright].filter(Boolean).join(' · ')
  return { key: `song:${song.id}`, title: song.title, style: 'song', font, copyright: credits || undefined, slides: songSlides(song.lyrics) }
}

/** Estilo fijo de la Biblia: N versículos por diapositiva, número del versículo y referencia abajo. */
export function biblePresentation(p: BiblePassage, versesPerSlide: number, font: string): Presentation {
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
      parts: group.map((v) => ({ number: v.verseTo !== v.verse ? `${v.verse}-${v.verseTo}` : String(v.verse), text: v.text })),
      footer: `${ref} · ${p.bibleAbbrev}`
    })
  }
  return {
    key: `bible:${p.bibleId}:${p.book}:${p.chapter}:${p.from}-${p.to}`,
    title: `${p.reference} (${p.bibleAbbrev})`,
    style: 'bible',
    font,
    copyright: p.copyright || undefined,
    slides
  }
}
