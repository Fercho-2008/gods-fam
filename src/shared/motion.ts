/**
 * GOD'S FAM MOTION — animaciones de fragmentos de texto en las diapositivas de las canciones.
 *
 * Reglas puras (sin React ni Electron) que comparten el editor, la proyección y las pruebas:
 * - formato guardado (solo datos validados, nunca HTML ni código) y su limpieza;
 * - pasar la selección del cuadro de la letra a «diapositiva + posición»;
 * - mantener las marcas al editar la letra (o descartarlas si el fragmento ya no existe);
 * - el reparto en el tiempo (una tras otra) con los límites de Configuración.
 * La letra de la canción NUNCA se modifica: una marca solo guarda posición y el texto marcado para comprobarla.
 */
import { z } from 'zod'
import { sectionLabel } from './slides'

export const MOTION_FX = ['type', 'shake', 'float', 'zoom', 'reveal', 'words', 'pulse', 'shine'] as const
export type MotionFx = (typeof MOTION_FX)[number]
export type MotionDir = 'up' | 'down' | 'left' | 'right'
/** 1 = lenta/sutil · 2 = normal/media · 3 = rápida/marcada */
export type Level = 1 | 2 | 3

export interface MotionMark {
  /** posición dentro del texto de la diapositiva (fin excluido) */
  start: number
  end: number
  /** texto marcado: si al editar la letra ya no coincide, se busca otra vez o la marca se descarta */
  text: string
  fx: MotionFx
  speed: Level
  int: Level
  /** retraso antes de empezar, en ms */
  delay: number
  dir?: MotionDir
  /** máquina de escribir: por letras o por palabras */
  by?: 'char' | 'word'
}

/** Marcas por diapositiva (clave = número de diapositiva en el orden de la letra, como los fondos). */
export interface SongMotion {
  slides: Record<string, MotionMark[]>
}

export interface MotionConfig {
  /** apagado = letras normales en la proyección (lo guardado en cada canción no se toca) */
  on: boolean
  /** Pulso, Agitación y Brillo siguen mientras se vea la diapositiva (si no, 2 veces y quietos) */
  loop: boolean
  /** duración máxima de cada animación, en ms */
  max: number
}
export const MOTION_DEFAULTS = { enabled: true, defaultFx: 'float' as MotionFx, continuous: false, maxMs: 4000 }

const lv = z.union([z.literal(1), z.literal(2), z.literal(3)])
export const MotionMarkSchema = z.object({
  start: z.number().int().min(0).max(20_000),
  end: z.number().int().min(1).max(20_000),
  text: z.string().min(1).max(5000),
  fx: z.enum(MOTION_FX),
  speed: lv,
  int: lv,
  delay: z.number().int().min(0).max(10_000),
  dir: z.enum(['up', 'down', 'left', 'right']).optional(),
  by: z.enum(['char', 'word']).optional()
})
export const SongMotionSchema = z.object({ slides: z.record(z.string().regex(/^\d{1,4}$/), z.array(MotionMarkSchema).max(40)) })
export const MotionConfigSchema = z.object({ on: z.boolean(), loop: z.boolean(), max: z.number().int().min(500).max(15_000) })

export const EMPTY_MOTION: SongMotion = { slides: {} }

/** Lee lo guardado (BD o archivo importado): lo que no sea válido se descarta, nunca da error. */
export function parseMotion(v: unknown): SongMotion {
  let raw = v
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw)
    } catch {
      return { slides: {} }
    }
  }
  const slides: Record<string, MotionMark[]> = {}
  const obj = raw && typeof raw === 'object' ? (raw as { slides?: unknown }).slides : null
  if (!obj || typeof obj !== 'object') return { slides }
  for (const [k, list] of Object.entries(obj as Record<string, unknown>)) {
    if (!/^\d{1,4}$/.test(k) || !Array.isArray(list)) continue
    const ok = list.flatMap((m) => {
      const r = MotionMarkSchema.safeParse(m)
      return r.success && r.data.end > r.data.start ? [r.data as MotionMark] : []
    })
    const clean = withoutOverlaps(ok)
    if (clean.length) slides[k] = clean
  }
  return { slides }
}

/** Ordena por posición y quita las que se pisan (se queda la primera). */
export function withoutOverlaps(marks: MotionMark[]): MotionMark[] {
  const out: MotionMark[] = []
  for (const m of [...marks].sort((a, b) => a.start - b.start)) if (!out.length || m.start >= out[out.length - 1].end) out.push(m)
  return out.slice(0, 40)
}

/** Marcas que siguen valiendo para este texto (posición dentro y mismo texto marcado). */
export function validMarks(text: string, marks: MotionMark[] | undefined): MotionMark[] {
  if (!marks?.length) return []
  return withoutOverlaps(marks.filter((m) => m.start >= 0 && m.end <= text.length && m.end > m.start && text.slice(m.start, m.end) === m.text))
}

/** Añade o sustituye una marca: las que se pisan con ella se quitan. */
export function putMark(marks: MotionMark[] | undefined, m: MotionMark): MotionMark[] {
  return withoutOverlaps([...(marks ?? []).filter((x) => x.end <= m.start || x.start >= m.end), m])
}

// ------------------------------------------------------------------ selección en el cuadro de la letra

interface LineInfo {
  slide: number
  /** dónde empieza el texto (ya sin espacios delante) dentro de la letra */
  from: number
  /** dónde empieza esta línea dentro del texto de la diapositiva */
  at: number
  len: number
}

/** Mapa de cada línea con texto: a qué diapositiva va y en qué posición (igual que parseLyrics). */
function lineMap(lyrics: string): LineInfo[] {
  const out: LineInfo[] = []
  let slide = -1
  let open = false
  let at = 0
  let pos = 0
  for (const rawLine of lyrics.split('\n')) {
    const raw = rawLine.replace(/\r$/, '')
    const line = raw.replace(/\s+$/, '')
    const lab = sectionLabel(line)
    if (lab || line.trim() === '') open = false
    else {
      if (!open) {
        slide++
        open = true
        at = 0
      }
      const lead = line.length - line.trimStart().length
      const len = line.trim().length
      out.push({ slide, from: pos + lead, at, len })
      at += len + 1
    }
    pos += rawLine.length + 1
  }
  return out
}

export type SelectionResult = { slide: number; start: number; end: number; text: string } | { error: 'empty' | 'several' }

/** Convierte la selección del cuadro de la letra en «diapositiva + posición». */
export function lyricsSelection(lyrics: string, a: number, b: number, slideText: (i: number) => string | undefined): SelectionResult {
  const [s, e] = a <= b ? [a, b] : [b, a]
  const hit = lineMap(lyrics).filter((l) => e > l.from && s < l.from + l.len)
  if (!hit.length || e <= s) return { error: 'empty' }
  if (new Set(hit.map((l) => l.slide)).size > 1) return { error: 'several' }
  const first = hit[0]
  const last = hit[hit.length - 1]
  let start = first.at + Math.max(0, s - first.from)
  let end = last.at + Math.min(last.len, e - last.from)
  const text = slideText(first.slide) ?? ''
  while (start < end && /\s/.test(text[start])) start++
  while (end > start && /\s/.test(text[end - 1])) end--
  if (end <= start) return { error: 'empty' }
  return { slide: first.slide, start, end, text: text.slice(start, end) }
}

/**
 * Igual que lyricsSelection pero la selección puede abarcar varias diapositivas (formato de la letra):
 * un trozo por diapositiva tocada, en posiciones de su texto.
 */
export function lyricsSlices(lyrics: string, a: number, b: number): { slide: number; start: number; end: number }[] {
  const [s, e] = a <= b ? [a, b] : [b, a]
  const out: { slide: number; start: number; end: number }[] = []
  for (const l of lineMap(lyrics)) {
    if (!(e > l.from && s < l.from + l.len)) continue
    const start = l.at + Math.max(0, s - l.from)
    const end = l.at + Math.min(l.len, e - l.from)
    const last = out[out.length - 1]
    if (last && last.slide === l.slide) last.end = end
    else out.push({ slide: l.slide, start, end })
  }
  return out.filter((x) => x.end > x.start)
}

/** Dónde está cada fragmento animado dentro de la letra (para marcarlo en el editor). */
export function lyricsRanges(lyrics: string, motion: SongMotion): { from: number; to: number }[] {
  const lines = lineMap(lyrics)
  const out: { from: number; to: number }[] = []
  for (const [k, marks] of Object.entries(motion.slides)) {
    const ls = lines.filter((l) => l.slide === Number(k))
    for (const m of marks)
      for (const l of ls) {
        const a = Math.max(m.start, l.at)
        const b = Math.min(m.end, l.at + l.len)
        if (b > a) out.push({ from: l.from + a - l.at, to: l.from + b - l.at })
      }
  }
  return out.sort((x, y) => x.from - y.from)
}

// ------------------------------------------------------------------ al editar la letra

/** Busca el fragmento en el texto nuevo, lo más cerca posible de donde estaba. */
function relocate(m: MotionMark, text: string): MotionMark | null {
  if (text.slice(m.start, m.end) === m.text) return m
  let best = -1
  for (let i = text.indexOf(m.text); i >= 0; i = text.indexOf(m.text, i + 1)) if (best < 0 || Math.abs(i - m.start) < Math.abs(best - m.start)) best = i
  return best < 0 ? null : { ...m, start: best, end: best + m.text.length }
}

/**
 * Tras editar la letra: cada diapositiva conserva sus animaciones aunque cambie de número (mismo texto)
 * o si se edita (el fragmento se vuelve a buscar). Una diapositiva duplicada (mismo texto) recibe las mismas.
 * Fragmentos que ya no existen se quitan: nunca quedan referencias rotas.
 */
export function remapMotion(motion: SongMotion, oldTexts: string[], newTexts: string[]): SongMotion {
  const slides: Record<string, MotionMark[]> = {}
  newTexts.forEach((t, j) => {
    let src = oldTexts.findIndex((o, i) => o === t && motion.slides[String(i)]?.length)
    if (src < 0 && j < oldTexts.length && motion.slides[String(j)]?.length && !newTexts.includes(oldTexts[j])) src = j
    if (src < 0) return
    const marks = withoutOverlaps((motion.slides[String(src)] ?? []).flatMap((m) => relocate(m, t) ?? []))
    if (marks.length) slides[String(j)] = marks
  })
  // copias de una diapositiva animada (mismo texto) reciben las mismas animaciones
  newTexts.forEach((t, j) => {
    if (slides[String(j)]) return
    const twin = newTexts.findIndex((o, i) => o === t && slides[String(i)])
    if (twin >= 0) slides[String(j)] = slides[String(twin)].map((m) => ({ ...m }))
  })
  return { slides }
}

// ------------------------------------------------------------------ información de cada efecto

export interface FxInfo {
  name: string
  desc: string
  /** se repite (Pulso, Agitación, Brillo): el texto se ve desde el principio */
  repeat: boolean
  /** qué ajustes tiene */
  dirs?: MotionDir[]
  by?: boolean
}
export const FX: Record<MotionFx, FxInfo> = {
  type: { name: 'Máquina de escribir', desc: 'Aparece letra a letra (o palabra a palabra).', repeat: false, by: true },
  shake: { name: 'Agitación suave', desc: 'Un temblor corto y elegante para resaltar.', repeat: true },
  float: { name: 'Flotación', desc: 'Entra flotando y se queda quieto.', repeat: false, dirs: ['up', 'down', 'left', 'right'] },
  zoom: { name: 'Zoom suave', desc: 'Crece suavemente hasta su tamaño.', repeat: false },
  reveal: { name: 'Revelado progresivo', desc: 'Se descubre poco a poco, como una cortina.', repeat: false, dirs: ['right', 'left', 'down', 'up'] },
  words: { name: 'Aparición por palabras', desc: 'Las palabras salen una tras otra.', repeat: false, dirs: ['up', 'down', 'left', 'right'] },
  pulse: { name: 'Pulso suave', desc: 'Late un poco, sin moverse de sitio.', repeat: true },
  shine: { name: 'Brillo sutil', desc: 'Un brillo que cruza el texto.', repeat: true }
}
export const LEVEL_SPEED: Record<Level, string> = { 1: 'Lenta', 2: 'Normal', 3: 'Rápida' }
export const LEVEL_INT: Record<Level, string> = { 1: 'Sutil', 2: 'Media', 3: 'Marcada' }
export const DIR_NAME: Record<MotionDir, string> = { up: 'Desde abajo', down: 'Desde arriba', left: 'Desde la derecha', right: 'Desde la izquierda' }

/** Marca nueva con los valores por defecto (intensidad sutil, velocidad normal: preferencia del usuario). */
export function newMark(fx: MotionFx, sel: { start: number; end: number; text: string }): MotionMark {
  return { start: sel.start, end: sel.end, text: sel.text, fx, speed: 2, int: 1, delay: 0, ...(FX[fx].dirs ? { dir: FX[fx].dirs![0] } : {}), ...(FX[fx].by ? { by: 'char' as const } : {}) }
}

// ------------------------------------------------------------------ tiempos

/** Trozos del texto de la diapositiva: normales o con su marca. */
export function segments(text: string, marks: MotionMark[]): { text: string; mark?: MotionMark }[] {
  const out: { text: string; mark?: MotionMark }[] = []
  let at = 0
  for (const m of validMarks(text, marks)) {
    if (m.start > at) out.push({ text: text.slice(at, m.start) })
    out.push({ text: m.text, mark: m })
    at = m.end
  }
  if (at < text.length) out.push({ text: text.slice(at) })
  return out
}

/** Unidades que se animan por separado (palabras, o letras en la máquina de escribir). */
export function unitsOf(m: MotionMark): number {
  if (m.fx === 'type' && m.by !== 'word') return m.text.replace(/\s/g, '').length
  return m.text.split(/\s+/).filter(Boolean).length
}

export interface Timing {
  /** cuándo empieza (ms desde que sale la diapositiva) */
  at: number
  /** separación entre unidades (palabras o letras) */
  step: number
  /** duración de la animación de cada unidad (o de una vuelta en los que se repiten) */
  each: number
  /** vueltas (Infinity = mientras se vea) */
  times: number
  /** cuánto ocupa antes de que empiece la siguiente */
  span: number
  /** tamaño del movimiento en px del lienzo de 1920 (o escala) */
  amount: number
}

const by3 = (l: Level, a: number, b: number, c: number): number => (l === 1 ? a : l === 2 ? b : c)

/** Reparto en el tiempo: una tras otra, en el orden del texto, respetando el máximo de Configuración. */
export function plan(marks: MotionMark[], cfg: Pick<MotionConfig, 'loop' | 'max'>): Timing[] {
  let t = 0
  return marks.map((m) => {
    const n = Math.max(1, unitsOf(m))
    let step = 0
    let each = 0
    let times = 1
    let amount = 0
    const sp = m.speed
    switch (m.fx) {
      case 'type':
        step = m.by === 'word' ? by3(sp, 260, 190, 130) : by3(sp, 55, 40, 28)
        each = 1
        break
      case 'words':
        step = by3(sp, 380, 260, 170)
        each = by3(sp, 700, 520, 380)
        amount = by3(m.int, 14, 28, 48)
        break
      case 'reveal': {
        const total = by3(sp, 1400, 1000, 650)
        step = total / n
        each = step * 1.6
        break
      }
      case 'float':
        each = by3(sp, 1100, 800, 550)
        amount = by3(m.int, 24, 48, 80)
        break
      case 'zoom':
        each = by3(sp, 1000, 700, 480)
        amount = by3(m.int, 0.9, 0.8, 0.65)
        break
      case 'shake':
        each = by3(sp, 700, 520, 380)
        amount = by3(m.int, 3, 6, 10)
        times = 2
        break
      case 'pulse':
        each = by3(sp, 1300, 1000, 750)
        amount = by3(m.int, 1.03, 1.06, 1.1)
        times = 2
        break
      case 'shine':
        each = by3(sp, 1600, 1200, 850)
        step = (each * 0.5) / n
        amount = by3(m.int, 10, 18, 28)
        times = 2
        break
    }
    // límite de Configuración: la animación entera (sin el retraso) nunca dura más que el máximo
    const whole = step * (n - 1) + each * times
    if (whole > cfg.max) {
      const k = cfg.max / whole
      step *= k
      each *= k
    }
    const at = t + Math.min(m.delay, 10_000)
    const span = Math.min(cfg.max, step * (n - 1) + each * times)
    if (FX[m.fx].repeat && cfg.loop) times = Infinity
    t = at + span
    return { at: Math.round(at), step: Math.round(step * 10) / 10, each: Math.max(1, Math.round(each)), times, span: Math.round(span), amount }
  })
}
