/**
 * GOD'S FAM CHECK: tipos y reglas puras (sin Electron ni archivos) para poder probarlas.
 * La comprobación NUNCA cambia nada: solo informa de qué pasa y cómo arreglarlo.
 */
import { sectionLabel, unknownOrderParts } from './slides'

export type CheckLevel = 'error' | 'warning' | 'tip'
export type CheckArea = 'songs' | 'bible' | 'media' | 'screens' | 'feeds' | 'service' | 'system' | 'sion'

export interface CheckItem {
  level: CheckLevel
  area: CheckArea
  /** Qué ocurre (una frase). */
  title: string
  /** Detalle: qué canción, qué archivo… */
  detail?: string
  /** Cómo solucionarlo. */
  fix: string
}

export interface CheckReport {
  ranAt: number
  items: CheckItem[]
  /** Comprobaciones que no se pudieron hacer (se informa y se sigue). */
  skipped: string[]
  /** Lo comprobado que está bien (se enseña para que se vea qué se revisó; p. ej. el asistente de voz). */
  passed?: string[]
}

/** Clave estable de un aviso del informe, para poder ocultarlo para siempre. */
export const checkItemKey = (i: Pick<CheckItem, 'area' | 'title'>): string => `item:${i.area}|${i.title}`
/** Clave de un aviso del equipo (temperatura, uso…). */
export const alertHideKey = (k: string): string => `alert:${k}`

export const CHECK_AREA_LABEL: Record<CheckArea, string> = {
  songs: 'Canciones', bible: 'Biblia', media: 'Imágenes y vídeos', screens: 'Pantallas y proyección',
  feeds: 'Cámaras y fuentes', service: 'Servicio', system: 'Equipo', sion: 'Asistente de voz'
}

// ---------------------------------------------------------------- letra

const MAX_LINES = 8
const MAX_CHARS = 420
const LONG_LINE = 70

/** Problemas de una letra: vacía, secciones sin texto, diapositivas demasiado largas, orden con secciones que no existen. */
export function lyricsIssues(title: string, lyrics: string, order = ''): CheckItem[] {
  const out: CheckItem[] = []
  const lines = lyrics.replace(/\r\n?/g, '\n').split('\n')
  if (!lines.some((l) => l.trim() && !sectionLabel(l))) {
    return [{ level: 'error', area: 'songs', title: `«${title}» no tiene letra`, fix: 'Ábrela con «Editar» y escribe o pega la letra.' }]
  }
  // secciones sin texto (etiqueta seguida de otra etiqueta o del final)
  let label: string | null = null
  let has = false
  const empty: string[] = []
  const closeLabel = (): void => {
    if (label && !has) empty.push(label)
  }
  for (const l of lines) {
    const lab = sectionLabel(l)
    if (lab) {
      closeLabel()
      label = lab
      has = false
    } else if (l.trim()) has = true
  }
  closeLabel()
  if (empty.length)
    out.push({ level: 'warning', area: 'songs', title: `«${title}» tiene secciones vacías`, detail: empty.join(', '), fix: 'Escribe su texto o borra la etiqueta en el editor; si no, saldrá una diapositiva sin letra.' })
  // diapositivas largas: la letra saldría pequeña
  const blocks: string[][] = []
  let cur: string[] = []
  for (const l of lines) {
    if (sectionLabel(l) || !l.trim()) {
      if (cur.length) blocks.push(cur)
      cur = []
    } else cur.push(l.trim())
  }
  if (cur.length) blocks.push(cur)
  const long = blocks.map((b, i) => ({ i, b })).filter(({ b }) => b.length > MAX_LINES || b.join(' ').length > MAX_CHARS)
  if (long.length)
    out.push({ level: 'warning', area: 'songs', title: `«${title}»: ${long.length === 1 ? 'una diapositiva tiene' : `${long.length} diapositivas tienen`} demasiado texto`, detail: `Diapositiva ${long.map((x) => x.i + 1).join(', ')}`, fix: 'Divídela con una línea en blanco (o «Dividir cada 2/4 líneas» en el editor) para que la letra se lea grande.' })
  const longLines = blocks.flat().filter((l) => l.length > LONG_LINE)
  if (longLines.length)
    out.push({ level: 'tip', area: 'songs', title: `«${title}» tiene líneas muy largas`, detail: longLines.slice(0, 2).map((l) => `«${l.slice(0, 60)}…»`).join(' · '), fix: 'Pártelas en dos líneas: se leen mejor desde lejos.' })
  const unknown = order.trim() ? unknownOrderParts(lyrics, order) : []
  if (unknown.length)
    out.push({ level: 'warning', area: 'songs', title: `«${title}»: el orden de proyección nombra secciones que no existen`, detail: unknown.join(', '), fix: 'Corrige «Orden al proyectar» en el editor; esas partes no se proyectarán.' })
  return out
}

// ---------------------------------------------------------------- ortografía (sin Internet)

export const stripAccents = (w: string): string => w.normalize('NFD').replace(/[\u0300-\u0302\u0304-\u036f]/g, '').normalize('NFC')
const WORD = /[a-záéíóúüñ]+/gi

/** Palabras (en minúscula) de un texto. */
export function words(text: string): string[] {
  return (text.toLowerCase().match(WORD) ?? []) as string[]
}

export interface Vocab {
  words: Set<string>
  /** Forma sin tildes → forma correcta, solo cuando la forma sin tildes no existe por sí misma («corazon» → «corazón»). */
  accents: Map<string, string>
}

export function buildVocab(texts: Iterable<string>): Vocab {
  const set = new Set<string>()
  for (const t of texts) for (const w of words(t)) set.add(w)
  const accents = new Map<string, string>()
  for (const w of set) {
    const plain = stripAccents(w)
    if (plain !== w && !set.has(plain)) accents.set(plain, w)
  }
  return { words: set, accents }
}

const LETTERS = 'abcdefghijklmnopqrstuvwxyzáéíóúüñ'
/** Palabra del vocabulario a una letra de distancia (cambiar, quitar, añadir o intercambiar dos letras). */
function nearest(w: string, v: Vocab): string | null {
  for (let i = 0; i <= w.length; i++) {
    for (const c of LETTERS) {
      const sub = w.slice(0, i) + c + w.slice(i + 1)
      if (i < w.length && sub !== w && v.words.has(sub)) return sub
      const ins = w.slice(0, i) + c + w.slice(i)
      if (v.words.has(ins)) return ins
    }
    if (i < w.length) {
      const del = w.slice(0, i) + w.slice(i + 1)
      if (del.length > 2 && v.words.has(del)) return del
    }
    if (i < w.length - 1) {
      const sw = w.slice(0, i) + w[i + 1] + w[i] + w.slice(i + 2)
      if (v.words.has(sw)) return sw
    }
  }
  return null
}

export interface Misspelling {
  word: string
  suggestion: string | null
}

/**
 * Posibles faltas: palabras que no aparecen en las Biblias instaladas ni en otras canciones de la biblioteca.
 * `known` = palabras que se dan por buenas (las que salen en 2 o más canciones).
 * Solo se avisa si hay una sugerencia (falta de tilde o una letra cambiada): así casi no hay falsos avisos.
 */
export function spellingIssues(text: string, v: Vocab, known: Set<string>): Misspelling[] {
  const out = new Map<string, Misspelling>()
  for (const w of words(text)) {
    if (w.length < 4 || v.words.has(w) || known.has(w) || out.has(w)) continue
    const s = v.accents.get(w) ?? nearest(w, v)
    if (s) out.set(w, { word: w, suggestion: s })
  }
  return [...out.values()]
}

/**
 * Cambia una palabra entera por su corrección en todo el texto, respetando la mayúscula inicial o todo en mayúsculas
 * («corazon» → «corazón», «Corazon» → «Corazón», «CORAZON» → «CORAZÓN»). No toca palabras que la contienen.
 */
export function replaceWord(text: string, word: string, fix: string): string {
  const esc = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return text.replace(new RegExp(`(?<![\\p{L}])${esc}(?![\\p{L}])`, 'giu'), (m) =>
    m === m.toUpperCase() && m.length > 1 ? fix.toUpperCase() : m[0] === m[0].toUpperCase() ? fix[0].toUpperCase() + fix.slice(1) : fix
  )
}

// ---------------------------------------------------------------- vigilancia del equipo

export interface MonitorReading {
  /** null = «No disponible» (nunca se inventa). */
  cpuUse: number | null
  cpuTemp: number | null
  /** De dónde sale la temperatura de la CPU (sensor ACPI de la placa, no la de los núcleos). */
  cpuTempSource: string | null
  gpuUse: number | null
  gpuTemp: number | null
  gpuName: string | null
  ramUse: number | null
  /** Retraso del proceso principal (ms): si sube, el programa va a tirones. */
  lagMs: number | null
  /** % de fotogramas de vídeo perdidos en la proyección (último intervalo); null si no hay vídeo. */
  droppedPct: number | null
}

export type AlertKey = 'cpuUse' | 'cpuTemp' | 'gpuUse' | 'gpuTemp' | 'lag' | 'dropped' | 'ram'

export interface MonitorAlert {
  key: AlertKey
  title: string
  detail: string
  fix: string
  since: number
}

export interface MonitorSnapshot {
  reading: MonitorReading
  alerts: MonitorAlert[]
  at: number
}

export interface Thresholds {
  cpuMax: number
  gpuMax: number
  cpuTempMax: number
  gpuTempMax: number
  dropMax: number
  sustainSec: number
}

/**
 * Decide qué avisos están activos. Un valor alto solo cuenta si se mantiene `sustainSec` segundos
 * (los picos momentáneos no avisan) y el aviso se retira al bajar un margen por debajo del límite durante 10 s.
 */
export class AlertTracker {
  private over = new Map<AlertKey, number>()
  private under = new Map<AlertKey, number>()
  private active = new Map<AlertKey, MonitorAlert>()

  update(r: MonitorReading, t: Thresholds, now: number): MonitorAlert[] {
    const rules: { key: AlertKey; value: number | null; max: number; margin: number; make(v: number): Omit<MonitorAlert, 'key' | 'since'> }[] = [
      { key: 'cpuUse', value: r.cpuUse, max: t.cpuMax, margin: 8, make: (v) => ({ title: `Procesador muy ocupado (${Math.round(v)} %)`, detail: `El uso del procesador lleva más de ${t.sustainSec} s por encima del ${t.cpuMax} %.`, fix: 'Cierra otros programas abiertos (navegador, OBS si no se usa…) y evita vídeos 4K. Si sigue alto, revisa en el Administrador de tareas qué lo usa.' }) },
      { key: 'gpuUse', value: r.gpuUse, max: t.gpuMax, margin: 8, make: (v) => ({ title: `Tarjeta gráfica muy ocupada (${Math.round(v)} %)`, detail: `El uso de la gráfica lleva más de ${t.sustainSec} s por encima del ${t.gpuMax} %.`, fix: 'Usa vídeos de fondo de 1080p o menos, cierra la vista previa de cámaras que no uses y evita tener varios vídeos a la vez.' }) },
      { key: 'cpuTemp', value: r.cpuTemp, max: t.cpuTempMax, margin: 4, make: (v) => ({ title: `Temperatura alta del equipo (${Math.round(v)} °C)`, detail: `Medida por ${r.cpuTempSource ?? 'el sensor del equipo'}. Límite: ${t.cpuTempMax} °C.`, fix: 'Comprueba que las rejillas de ventilación no estén tapadas y que el ventilador funciona. Bajar la carga (vídeos, cámaras) ayuda.' }) },
      { key: 'gpuTemp', value: r.gpuTemp, max: t.gpuTempMax, margin: 4, make: (v) => ({ title: `Tarjeta gráfica caliente (${Math.round(v)} °C)`, detail: `Límite: ${t.gpuTempMax} °C.`, fix: 'Ventila el equipo y reduce los vídeos de fondo pesados. Si se calienta siempre, puede necesitar limpieza.' }) },
      { key: 'dropped', value: r.droppedPct, max: t.dropMax, margin: 3, make: (v) => ({ title: `El vídeo proyectado va a tirones (${Math.round(v)} % de fotogramas perdidos)`, detail: 'La proyección no consigue dibujar todos los fotogramas del vídeo.', fix: 'Usa una versión del vídeo en 1080p y formato MP4 (H.264), y cierra otros programas.' }) },
      { key: 'lag', value: r.lagMs, max: 400, margin: 150, make: (v) => ({ title: 'El programa responde con retraso', detail: `El proceso principal tarda ${Math.round(v)} ms en responder.`, fix: 'Espera a que termine lo que esté cargando (importar Biblias, vídeos grandes). Si se repite, reinicia el programa al acabar el culto.' }) }
    ]
    for (const rule of rules) {
      const { key, value, max } = rule
      if (value == null) {
        this.over.delete(key)
        this.under.delete(key)
        this.active.delete(key)
        continue
      }
      if (value > max) {
        this.under.delete(key)
        const since = this.over.get(key) ?? now
        this.over.set(key, since)
        if (now - since >= t.sustainSec * 1000) {
          const prev = this.active.get(key)
          this.active.set(key, { key, since: prev?.since ?? now, ...rule.make(value) })
        }
      } else {
        this.over.delete(key)
        if (!this.active.has(key)) continue
        if (value > max - rule.margin) continue
        const since = this.under.get(key) ?? now
        this.under.set(key, since)
        if (now - since >= 10_000) {
          this.active.delete(key)
          this.under.delete(key)
        }
      }
    }
    return [...this.active.values()]
  }
}
