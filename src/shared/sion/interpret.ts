/**
 * Intérprete de órdenes habladas: texto reconocido → intención. Reglas propias, sin IA ni red.
 * No ejecuta nada: el ejecutor decide con el estado real de GOD'S FAM. Regla de oro: PREPARAR ≠ PROYECTAR;
 * solo hay proyección si la frase lo pide expresamente («proyecta…», «ponlo en directo»…).
 * Para añadir una orden nueva basta con una regla más en `RULES` o en `contentIntent`.
 */
import { BOOKS } from '../insight/books'

export interface BibleTarget {
  book: number
  chapter: number
  /** null = capítulo entero */
  from: number | null
  to: number | null
}

export type Intent =
  | { kind: 'bible'; ref: BibleTarget; translation?: string; project: boolean }
  | { kind: 'song'; query: string; project: boolean }
  | { kind: 'media'; query: string; media?: 'video' | 'image'; project: boolean }
  | { kind: 'project' }
  | { kind: 'next' }
  | { kind: 'prev' }
  | { kind: 'screen'; mode: 'black' | 'white' | 'logo' | 'clear' }
  | { kind: 'video'; action: 'play' | 'pause' | 'stop' | 'restart' }
  | { kind: 'status'; what: 'prepared' | 'live' | 'assistant' }
  | { kind: 'verse'; verse: number; to?: number }
  | { kind: 'chapter'; chapter: number }
  | { kind: 'choose'; index: number }
  | { kind: 'yes' }
  | { kind: 'no' }
  | { kind: 'disable' }
  /** Orden probable pero no segura: el asistente pregunta («¿Quiere la pantalla en negro?») y solo actúa con un «sí». */
  | { kind: 'maybe'; intent: Intent; question: string }
  | { kind: 'unknown'; text: string }

/** minúsculas, sin acentos ni signos, espacios simples */
export function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9ñ: ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

// ---------------------------------------------------------------- números dichos en voz alta

const UNITS: Record<string, number> = {
  cero: 0, un: 1, uno: 1, una: 1, primero: 1, primer: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9,
  diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19,
  veinte: 20, veintiun: 21, veintiuno: 21, veintiuna: 21, veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25,
  veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29
}
const TENS: Record<string, number> = { treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90 }

/** Lee un número a partir de tokens[i] («ciento diecinueve», «treinta y uno», «28»). */
export function readNumber(t: string[], i: number): { value: number; next: number } | null {
  if (i >= t.length) return null
  if (/^\d{1,3}$/.test(t[i])) return { value: Number(t[i]), next: i + 1 }
  let value = 0
  let j = i
  if (t[j] === 'cien') return { value: 100, next: j + 1 }
  if (t[j] === 'ciento') {
    value = 100
    j++
  } else if (t[j] === 'doscientos') {
    value = 200
    j++
  }
  if (TENS[t[j]] !== undefined) {
    value += TENS[t[j]]
    j++
    if (t[j] === 'y' && UNITS[t[j + 1]] !== undefined && UNITS[t[j + 1]] < 10) {
      value += UNITS[t[j + 1]]
      j += 2
    }
  } else if (UNITS[t[j]] !== undefined) {
    value += UNITS[t[j]]
    j++
  }
  return j > i ? { value, next: j } : null
}

// ---------------------------------------------------------------- libros

const ORDINAL: Record<string, string> = { primera: '1', primer: '1', primero: '1', uno: '1', '1': '1', i: '1', segunda: '2', segundo: '2', dos: '2', '2': '2', ii: '2', tercera: '3', tercero: '3', tres: '3', '3': '3', iii: '3' }
/** nombre hablado (normalizado) → número de libro */
const BOOK_NAMES: [string, number][] = (() => {
  const list: [string, number][] = BOOKS.map(([, name], i) => [norm(name), i + 1])
  const extra: [string, number][] = [
    ['salmo', 19], ['los salmos', 19], ['proverbio', 20], ['cantar de los cantares', 22], ['cantar', 22], ['hechos de los apostoles', 44],
    ['revelacion', 66], ['apocalipsis de juan', 66], ['evangelio de juan', 43], ['evangelio de mateo', 40], ['evangelio de marcos', 41], ['evangelio de lucas', 42],
    ['san juan', 43], ['san mateo', 40], ['san marcos', 41], ['san lucas', 42], ['exodo', 2], ['genesis', 1]
  ]
  return [...list, ...extra].sort((a, b) => b[0].length - a[0].length)
})()

/** Lee el libro al principio de los tokens («primera de corintios», «salmo», «romanos»). */
export function readBook(t: string[]): { book: number; next: number } | null {
  let j = 0
  let prefix = ''
  if (ORDINAL[t[0]] && t.length > 1) {
    prefix = ORDINAL[t[0]] + ' '
    j = 1
    if (t[j] === 'de' || t[j] === 'a') j++
    if (t[j] === 'los' || t[j] === 'la') j++
  }
  if (t[j] === 'el' || t[j] === 'libro') j++
  if (t[j] === 'de') j++
  const rest = t.slice(j).join(' ')
  for (const [name, book] of BOOK_NAMES) {
    const full = norm(name)
    const want = prefix ? full : full.replace(/^\d /, '')
    if (prefix && !full.startsWith(prefix)) continue
    if (!prefix && /^\d /.test(full)) continue
    const bare = prefix ? want.slice(2) : want
    if (rest === bare || rest.startsWith(bare + ' ')) return { book, next: j + bare.split(' ').length }
  }
  return null
}

/** «juan tres dieciseis», «romanos ocho versiculo veintiocho al treinta», «salmo veintitres», «juan 3:16» */
export function readBibleRef(text: string): BibleTarget | null {
  const t = norm(text).replace(/(\d+):(\d+)/g, '$1 versiculo $2').split(' ')
  const b = readBook(t)
  if (!b) return null
  let j = b.next
  if (t[j] === 'capitulo') j++
  const ch = readNumber(t, j)
  if (!ch || ch.value < 1 || ch.value > 150) return null
  j = ch.next
  for (;;) {
    if (['versiculo', 'versiculos', 'verso', 'vers', 'y', 'coma'].includes(t[j])) j++
    else if (t[j] === 'dos' && t[j + 1] === 'puntos') j += 2
    else break
  }
  const v = readNumber(t, j)
  if (!v) return { book: b.book, chapter: ch.value, from: null, to: null }
  j = v.next
  let to = v.value
  if (['al', 'a', 'hasta', 'guion'].includes(t[j])) {
    if (t[j + 1] === 'el' || t[j + 1] === 'versiculo') j++
    const v2 = readNumber(t, j + 1)
    if (v2 && v2.value >= v.value) to = v2.value
  }
  if (v.value < 1 || v.value > 176) return null
  return { book: b.book, chapter: ch.value, from: v.value, to }
}

// ---------------------------------------------------------------- órdenes

const TRANSLATIONS: [RegExp, string][] = [
  [/\b(reina valera|rvr|reina valera sesenta)\b/, 'RVR'], [/\bnueva version internacional\b|\bnvi\b/, 'NVI'], [/\bnueva traduccion viviente\b|\bntv\b/, 'NTV'],
  [/\bla biblia de las americas\b|\blbla\b/, 'LBLA'], [/\bdios habla hoy\b|\bdhh\b/, 'DHH'], [/\blenguaje actual\b|\btla\b/, 'TLA'], [/\bpalabra de dios para todos\b|\bpdt\b/, 'PDT']
]

const PROJECT_ALONE = /^(proyecta|proyectalo|proyectala|proyectar|ponlo en directo|ponla en directo|en directo|al directo|a directo|mandalo a pantalla|mandala a pantalla|mandalo a directo|envialo a directo|enviar a directo|muestralo|muestrala|sacalo|sacalo en pantalla|ponlo en pantalla|ponla en pantalla)$/
const RULES: [RegExp, Intent][] = [
  [/^(si|vale|claro|adelante|hazlo|venga|de acuerdo|si por favor|si claro|correcto|eso es|exacto|perfecto)$/, { kind: 'yes' }],
  [/^(no|nada|dejalo|dejala|cancela|cancelar|no gracias|olvidalo|todavia no|aun no|ahora no|espera)$/, { kind: 'no' }],
  [/^(pantalla negra|pon negro|negro|pon la pantalla en negro|pantalla en negro|fundido a negro)$/, { kind: 'screen', mode: 'black' }],
  [/^(pantalla blanca|pon blanco|blanco|pantalla en blanco)$/, { kind: 'screen', mode: 'white' }],
  [/^(logo|el logo|pon el logo|muestra el logo|mostrar logo|mostrar el logo|saca el logo)$/, { kind: 'screen', mode: 'logo' }],
  [/^(limpia|limpiar|limpia la pantalla|limpiar pantalla|limpiar la pantalla|quita el texto|quita la letra|pantalla limpia)$/, { kind: 'screen', mode: 'clear' }],
  [/^(siguiente|la siguiente|siguiente diapositiva|diapositiva siguiente|pasa|pasa de diapositiva|adelante una|otra|la otra|siguiente estrofa)$/, { kind: 'next' }],
  [/^(anterior|la anterior|anterior diapositiva|diapositiva anterior|atras|vuelve atras|vuelve a la anterior)$/, { kind: 'prev' }],
  [/^(reproduce|reproducir|play|dale al play|dale|reproduce el video|continua|continua el video)$/, { kind: 'video', action: 'play' }],
  [/^(pausa|pausar|pausa el video|para el video|pon pausa)$/, { kind: 'video', action: 'pause' }],
  [/^(deten|detener|detenlo|stop|para|parar|deten el video|quita el video)$/, { kind: 'video', action: 'stop' }],
  [/^(reinicia|reiniciar|desde el principio|reinicia el video|empieza de nuevo|otra vez desde el principio)$/, { kind: 'video', action: 'restart' }],
  [/^(que hay preparado|que esta preparado|que tengo preparado|que tienes preparado|que hay en preparado)$/, { kind: 'status', what: 'prepared' }],
  [/^(que hay en directo|que esta en directo|que se esta proyectando|que se ve en pantalla|que hay en pantalla|que estamos proyectando)$/, { kind: 'status', what: 'live' }],
  [/^(estas ahi|estas activado|estas activo|me oyes|me escuchas)$/, { kind: 'status', what: 'assistant' }],
  [/^(desactivate|apagate|desactivar|desactiva el asistente|apaga el asistente|deja de escuchar)$/, { kind: 'disable' }]
]

const PREPARE_VERBS = /^(pon|ponme|prepara|preparame|preparar|busca|buscame|buscar|quiero|abre|abreme|carga|cargame|selecciona|ve a|vamos a|llevame a|dame|necesito|tienes|encuentra|encuentrame)\b/
const PROJECT_VERBS = /^(proyecta|proyectame|proyectar|pon en directo|muestra en directo|manda a pantalla|manda a directo|saca en pantalla|envia a directo)\b/
const ORDINALS: Record<string, number> = { primera: 1, primero: 1, uno: 1, segunda: 2, segundo: 2, dos: 2, tercera: 3, tercero: 3, tres: 3, cuarta: 4, cuarto: 4, cuatro: 4, quinta: 5, quinto: 5, cinco: 5 }

function contentIntent(rest: string, project: boolean): Intent {
  let r = rest.replace(/^(me |nos |a |por favor )+/, '').trim()
  const tr = TRANSLATIONS.find(([re]) => re.test(r))
  if (tr) r = r.replace(tr[0], '').replace(/\b(en|en la|version)\s*$/, '').trim()
  const song = /^(la cancion|cancion|el canto|canto|el himno|himno|la alabanza|alabanza|el coro)\s+(.+)$/.exec(r)
  if (song) return { kind: 'song', query: song[2].replace(/^(de |que se llama |llamada )/, ''), project }
  const media = /^(el video|video|la imagen|imagen|la foto|foto|el fondo)\s+(.+)$/.exec(r)
  if (media) return { kind: 'media', query: media[2].replace(/^(de |que se llama |llamado |llamada )/, ''), media: /video/.test(media[1]) ? 'video' : 'image', project }
  const ref = readBibleRef(r)
  if (ref) return { kind: 'bible', ref, translation: tr?.[1], project }
  const cleaned = r.replace(/^(el |la |los |las )/, '').trim()
  return cleaned ? { kind: 'song', query: cleaned, project } : { kind: 'unknown', text: rest }
}

/** Texto reconocido (ya sin «oye …») → intención. */
export function interpret(text: string): Intent {
  const t = norm(text).replace(/\b(por favor|porfa|a ver|eh|em|oye)\b/g, ' ').replace(/\s+/g, ' ').trim()
  if (!t) return { kind: 'unknown', text }
  if (PROJECT_ALONE.test(t)) return { kind: 'project' }
  for (const [re, intent] of RULES) if (re.test(t)) return intent
  // respuestas cortas a una pregunta: «la segunda», «el 29», «versículo treinta», «capítulo cinco»
  const choose = /^(la |el |numero |opcion )?(primera|primero|segunda|segundo|tercera|tercero|cuarta|cuarto|quinta|quinto)$/.exec(t)
  if (choose) return { kind: 'choose', index: ORDINALS[choose[2]] }
  const cap = /^(y )?(ahora )?(el )?capitulo (.+)$/.exec(t)
  if (cap) {
    const n = readNumber(cap[4].split(' '), 0)
    if (n) return { kind: 'chapter', chapter: n.value }
  }
  const vers = /^(y )?(ahora )?(el |al )?(versiculo |verso )?(.+)$/.exec(t)
  if (vers && (vers[2] || vers[3] || vers[4] || /^\d+$/.test(vers[5]) || readNumber(vers[5].split(' '), 0)?.next === vers[5].split(' ').length)) {
    const toks = vers[5].split(' ')
    const n = readNumber(toks, 0)
    if (n && n.value >= 1 && n.value <= 176) {
      if (n.next === toks.length) return { kind: 'verse', verse: n.value }
      if (['al', 'a', 'hasta'].includes(toks[n.next])) {
        const m = readNumber(toks, n.next + 1)
        if (m && m.next === toks.length && m.value >= n.value) return { kind: 'verse', verse: n.value, to: m.value }
      }
    }
  }
  const so = screenOnly(t)
  if (so) return so
  const pv = PROJECT_VERBS.exec(t)
  if (pv) return contentIntent(t.slice(pv[0].length).trim(), true)
  const pr = PREPARE_VERBS.exec(t)
  if (pr) return contentIntent(t.slice(pr[0].length).trim(), false)
  // sin verbo: «génesis uno uno», «la canción santo por siempre» → preparar
  const ref = readBibleRef(t)
  if (ref) return { kind: 'bible', ref, project: false }
  if (/^(la cancion|cancion|el himno|himno|el canto|canto) /.test(t)) return contentIntent(t, false)
  return looseIntent(t) ?? { kind: 'unknown', text }
}

// ---------------------------------------------------------------- frases libres («pasa a blanco», «cambia a negro»…)

const FILLER = /\b(la|el|lo|pantalla|de|color|todo|ya|ahora|rapido|pon|ponme|ponlo|ponla|pasa|pasate|cambia|cambiate|vete|ve|ir|vamos|quiero|haz|deja|dejalo|dejala|muestra|mostrar|saca|activa|a|al|en|modo|fondo|y)\b/g

/** Frase que SOLO habla de la pantalla («pasa a blanco», «ponme el negro», «cambia la pantalla a logo»). */
function screenOnly(t: string): Intent | null {
  const hits = SCREEN_WORDS.filter(([re]) => re.test(t))
  if (hits.length !== 1) return null
  const rest = hits.reduce((s, [re]) => s.replace(new RegExp(re.source, 'g'), ' '), t).replace(FILLER, ' ').trim()
  return rest ? null : { kind: 'screen', mode: hits[0][1] }
}

const SCREEN_WORDS: [RegExp, 'black' | 'white' | 'logo' | 'clear', string][] = [
  [/\bnegr[oa]s?\b|\boscur[oa]\b|\bapaga la pantalla\b/, 'black', '¿Quiere la pantalla en negro?'],
  [/\bblanc[oa]s?\b/, 'white', '¿Quiere la pantalla en blanco?'],
  [/\blogo(tipo)?\b/, 'logo', '¿Quiere mostrar el logo?'],
  [/\blimpi[aeo]r?\b|\bquita(r)? (el|la|los) (texto|letra|versiculo)s?\b|\bsin texto\b/, 'clear', '¿Quiere limpiar la pantalla?']
]
const ACTION_WORDS = /\b(pasa|pasate|cambia|cambiate|pon|ponme|ponlo|ponla|vete|ve|ir|vamos|quiero|haz|deja|dejalo|dejala|muestra|saca|mete|activa|a|al|en)\b/

/**
 * Último recurso, por palabras clave. Frase corta y con una sola idea clara → se hace; si es larga o mezcla ideas
 * → se pregunta. Nunca proyecta contenido nuevo por palabras sueltas.
 */
function looseIntent(t: string): Intent | null {
  const words = t.split(' ').length
  const screens = SCREEN_WORDS.filter(([re]) => re.test(t))
  if (screens.length === 1) {
    const [, mode, question] = screens[0]
    const intent: Intent = { kind: 'screen', mode }
    return screenOnly(t) ?? (words <= 5 && ACTION_WORDS.test(t) ? intent : { kind: 'maybe', intent, question })
  }
  if (screens.length > 1) return null // «negro o blanco»: no se adivina
  const next = /\b(siguiente|sigue|la que sigue|adelante|avanza|pasa de)\b/.test(t)
  const prev = /\b(anterior|atras|retrocede|vuelve)\b/.test(t)
  if (next !== prev) {
    const intent: Intent = next ? { kind: 'next' } : { kind: 'prev' }
    return words <= 5 ? intent : { kind: 'maybe', intent, question: next ? '¿Quiere preparar la siguiente diapositiva?' : '¿Quiere preparar la diapositiva anterior?' }
  }
  if (/\b(proyecta\w*|en directo|a directo|al directo|a pantalla|en pantalla)\b/.test(t)) return { kind: 'maybe', intent: { kind: 'project' }, question: '¿Quiere proyectar lo que está preparado?' }
  if (/\b(pausa|para el|deten)\b/.test(t) && /\bvideo\b/.test(t)) return { kind: 'video', action: 'pause' }
  return null
}
