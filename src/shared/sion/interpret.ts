/**
 * Intérprete de órdenes habladas: texto reconocido → intención. Reglas propias, sin IA ni red.
 * No ejecuta nada: el ejecutor decide con el estado real de GOD'S FAM. Regla de oro: PREPARAR ≠ PROYECTAR;
 * solo hay proyección si la frase lo pide expresamente («proyecta…», «ponlo en directo»…).
 * Para añadir una orden nueva basta con una regla más en `RULES` o en `contentIntent`.
 */
import { howToQuestion } from './help'
import { BOOKS } from '../insight/books'
import { ASSISTANTS, type AssistantId } from './assistants'

export type NamedHint = 'song' | 'video' | 'image' | 'camera' | 'timer'

export interface BibleTarget {
  book: number
  chapter: number
  /** null = capítulo entero */
  from: number | null
  to: number | null
}

export type Intent =
  | { kind: 'bible'; ref: BibleTarget; translation?: string; project: boolean }
  /** Contenido por su nombre: canción, vídeo, imagen, cámara o fuente (el ejecutor busca en todo lo que hay). */
  | { kind: 'named'; query: string; hint?: NamedHint; project: boolean }
  | { kind: 'project' }
  | { kind: 'next' }
  | { kind: 'prev' }
  /** Diapositiva concreta (1 = la primera, -1 = la última) de lo preparado o, al proyectar, de lo que está en directo. */
  | { kind: 'slide'; index: number; project: boolean }
  | { kind: 'screen'; mode: 'black' | 'white' | 'logo' | 'clear' }
  | { kind: 'video'; action: 'play' | 'pause' | 'stop' | 'restart' }
  | { kind: 'status'; what: 'prepared' | 'live' | 'assistant' }
  | { kind: 'verse'; verse: number; to?: number }
  | { kind: 'chapter'; chapter: number }
  | { kind: 'choose'; index: number }
  | { kind: 'yes' }
  | { kind: 'no' }
  | { kind: 'disable' }
  /** Cambiar la traducción de la Biblia en uso («cambia a la NVI»). */
  | { kind: 'translation'; name: string }
  /** Crear una canción nueva: abre el editor con ese título (la letra se escribe allí). */
  | { kind: 'newSong'; title: string }
  /** Cambiar al otro asistente («quiero cambiar a shalom»). */
  | { kind: 'assistant'; id: AssistantId }
  /** Orden probable pero no segura: el asistente pregunta («¿Quiere la pantalla en negro?») y solo actúa con un «sí». */
  | { kind: 'maybe'; intent: Intent; question: string }
  /** Servicio abierto: añadir una o varias cosas («añade sublime gracia y juan 3 16 al servicio»). */
  | { kind: 'serviceAdd'; items: Intent[] }
  /** Quitar del servicio: lo último añadido («borra eso del servicio») o por su nombre. */
  | { kind: 'serviceRemove'; query: string }
  | { kind: 'serviceList' }
  | { kind: 'verseRead'; ref: BibleTarget; explain: boolean }
  | { kind: 'verseExplain'; ref: BibleTarget; label: string; text: string }
  | { kind: 'explainLast' }
  | { kind: 'howTo'; question: string }
  | { kind: 'about' }
  | { kind: 'identity' }
  | { kind: 'serviceClear'; sure?: boolean }
  | { kind: 'serviceDelete'; query: string; sure?: boolean }
  /** Fondo por defecto («pon de fondo montañas», «quita el fondo de la biblia»). query vacío = quitarlo. */
  | { kind: 'background'; query: string; target: 'both' | 'song' | 'bible' }
  /** Aviso encima de lo proyectado; text vacío = quitarlo. */
  | { kind: 'alert'; text: string }
  | { kind: 'clock'; on: boolean }
  /** Abrir GOD'S FAM CHECK. */
  | { kind: 'check' }
  /** OBS: escena por nombre, transición (nombre y/o duración), grabar, emitir, lista de escenas. Parar se pregunta antes (`sure`). */
  | { kind: 'obsScene'; query: string }
  | { kind: 'obsScenes' }
  | { kind: 'obsTransition'; query: string; ms?: number }
  | { kind: 'obsRecord'; on: boolean; sure?: boolean }
  | { kind: 'obsStream'; on: boolean; sure?: boolean }
  /** «Prepara el servicio»: pregunta canciones, fuentes y medios; `prepAnswer` = la respuesta tal cual. */
  | { kind: 'prepare' }
  | { kind: 'prepAnswer'; text: string }
  /** Pantalla como estaba antes del último cambio. */
  | { kind: 'back' }
  /** Deshacer / rehacer lo último que hizo el asistente. */
  | { kind: 'undo' }
  | { kind: 'redo' }
  /** «¿Qué has hecho hoy?» */
  | { kind: 'log' }
  /** Guardar como favorito con un nombre («guarda este fondo como el de siempre», «guarda este aviso como ofrenda»). */
  | { kind: 'favSave'; what: 'background' | 'alert'; name: string }
  /** Volver a abrir las cámaras (tras desconectarse). label = la que se desconectó, si se sabe. */
  | { kind: 'reopenCamera'; label?: string }
  | { kind: 'memAdd'; text: string }
  | { kind: 'memList' }
  | { kind: 'memForget'; query: string }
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
  [/^(pantalla negra|pon negro|negro|pon la pantalla en negro|pantalla en negro|fundido a negro|a negro|todo negro|apaga la pantalla|apaga pantalla|corta la pantalla|oscurece|oscuro)$/, { kind: 'screen', mode: 'black' }],
  [/^(pantalla blanca|pon blanco|blanco|pantalla en blanco|a blanco|todo blanco)$/, { kind: 'screen', mode: 'white' }],
  [/^(logo|el logo|pon el logo|muestra el logo|mostrar logo|mostrar el logo|saca el logo)$/, { kind: 'screen', mode: 'logo' }],
  [/^(limpia|limpiar|limpia la pantalla|limpiar pantalla|limpiar la pantalla|quita el texto|quita la letra|pantalla limpia|quita eso|quitalo|quitala|quita todo|fuera|fuera texto|borra|borra la pantalla|sin texto|vacia la pantalla)$/, { kind: 'screen', mode: 'clear' }],
  [/^(siguiente|la siguiente|siguiente diapositiva|diapositiva siguiente|pasa|pasa de diapositiva|adelante una|otra|la otra|siguiente estrofa|sigue|avanza|avanzar|pasala|pasa la|la proxima|proxima|la que sigue|siguiente parte|pasa a la siguiente)$/, { kind: 'next' }],
  [/^(vuelve atras|vuelve hacia atras|vuelve a lo de antes|vuelve a lo que habia|pon lo de antes|pon lo que habia( antes)?|lo de antes|deja lo de antes|vuelve como estaba|dejalo como estaba)$/, { kind: 'back' }],
  // «deshaz eso» lo oye el reconocimiento clásico como «de esa eso», «desaz eso»…
  [/^((deshaz|desaz|deshace|deshacer|de esa|de esas|de shaz|desas|desa)( eso| lo ultimo| esto)?|deshazlo|anula eso|anulalo|anula lo ultimo|eso no era|no era eso|me he equivocado|me equivoque)$/, { kind: 'undo' }],
  [/^(rehaz|rehazlo|rehacer|rehaz eso|vuelve a hacerlo|vuelve a hacer eso|hazlo otra vez|hazlo de nuevo)$/, { kind: 'redo' }],
  [/^((dime )?(que|lo que) (has hecho|hiciste)( hoy| hasta ahora)?|resumen de hoy|que has hecho por hoy)$/, { kind: 'log' }],
  [/^(anterior|la anterior|anterior diapositiva|diapositiva anterior|atras|vuelve a la anterior|retrocede|para atras|una atras|regresa|vuelve)$/, { kind: 'prev' }],
  [/^(reproduce|reproducir|play|dale al play|dale|reproduce el video|continua|continua el video|arranca|arranca el video|sigue el video|quita la pausa|reanuda|reanudar)$/, { kind: 'video', action: 'play' }],
  [/^(pausa|pausar|pausa el video|para el video|pon pausa|pausalo|congela|congela el video|espera el video)$/, { kind: 'video', action: 'pause' }],
  [/^(deten|detener|detenlo|stop|para|parar|deten el video|quita el video)$/, { kind: 'video', action: 'stop' }],
  [/^(reinicia|reiniciar|desde el principio|reinicia el video|empieza de nuevo|otra vez desde el principio)$/, { kind: 'video', action: 'restart' }],
  [/^(que hay preparado|que esta preparado|que tengo preparado|que tienes preparado|que hay en preparado)$/, { kind: 'status', what: 'prepared' }],
  [/^(que hay en directo|que esta en directo|que se esta proyectando|que se ve en pantalla|que hay en pantalla|que estamos proyectando)$/, { kind: 'status', what: 'live' }],
  [/^(estas ahi|estas activado|estas activo|me oyes|me escuchas)$/, { kind: 'status', what: 'assistant' }],
  [/^(desactivate|apagate|desactivar|desactiva el asistente|apaga el asistente|deja de escuchar)$/, { kind: 'disable' }]
]

const PREPARE_VERBS = /^(pon|ponme|ponnos|prepara|preparame|preparar|preparanos|busca|buscame|buscar|quiero|quiero ver|abre|abreme|carga|cargame|selecciona|ve a|vete a|vamos a|vamos con|llevame a|dame|necesito|tienes|encuentra|encuentrame|ensename|enseñame|muestrame|muestra|mostrar|saca|sacame|cambia a|pasa a|ir a|elige|escoge|lee|leeme|toca|cantamos|vamos a cantar|siguiente es|ahora)\b/
const PROJECT_VERBS = /^(proyecta|proyectame|proyectar|pon en directo|muestra en directo|manda a pantalla|manda a directo|saca en pantalla|envia a directo|lanza|lanzame|sube a pantalla|pon en pantalla|manda)\b/
/** «… en pantalla», «… en directo», «… al aire» al final también es orden expresa de proyectar. */
const PROJECT_TAIL = /\s+(en pantalla|a pantalla|en directo|al directo|a directo|al aire|ya en pantalla)$/
const ORDINALS: Record<string, number> = { primera: 1, primero: 1, uno: 1, segunda: 2, segundo: 2, dos: 2, tercera: 3, tercero: 3, tres: 3, cuarta: 4, cuarto: 4, cuatro: 4, quinta: 5, quinto: 5, cinco: 5 }

function contentIntent(rest: string, project: boolean): Intent {
  let r = rest.replace(/^(me |nos |a |por favor )+/, '').trim()
  const tail = PROJECT_TAIL.exec(r)
  if (tail) {
    r = r.slice(0, tail.index).trim()
    project = true
  }
  const tr = TRANSLATIONS.find(([re]) => re.test(r))
  if (tr) r = r.replace(tr[0], '').replace(/\b(en|en la|version)\s*$/, '').trim()
  const called = (s: string): string => s.replace(/^(de |del |de la |que se llama |llamad[oa] )/, '').trim()
  const song = /^(la cancion|cancion|el canto|canto|el himno|himno|la alabanza|alabanza|el coro|la adoracion|adoracion|la letra de|letra de)\s+(.+)$/.exec(r)
  if (song) return { kind: 'named', query: called(song[2]), hint: 'song', project }
  const media = /^(el video|video|la imagen|imagen|la foto|foto|el fondo|la presentacion)\s+(.+)$/.exec(r)
  if (media) return { kind: 'named', query: called(media[2]), hint: /video/.test(media[1]) ? 'video' : 'image', project }
  const tim = /^(el temporizador|temporizador|la cuenta atras|cuenta atras|el contador|contador)\s*(.*)$/.exec(r)
  if (tim) return { kind: 'named', query: called(tim[2]), hint: 'timer', project }
  const cam = /^(la camara|camara|la fuente|fuente|la webcam|webcam|la entrada|entrada|el directo de|la senal de|senal de|el obs|obs)\s*(.*)$/.exec(r)
  if (cam) return { kind: 'named', query: called(cam[2]) || (cam[1].includes('obs') ? 'obs' : ''), hint: 'camera', project }
  const ref = readBibleRef(r)
  if (ref) return { kind: 'bible', ref, translation: tr?.[1], project }
  const cleaned = r.replace(/^(el |la |los |las )/, '').trim()
  return cleaned ? { kind: 'named', query: cleaned, project } : { kind: 'unknown', text: rest }
}

/** Texto reconocido (ya sin «oye …») → intención. */
const REOPEN_CAMERA = /^(vuelve|vuelva|volver)( a)? (abrir|abrirla|abrirlas|abre|conectar|conectarla|poner|ponerla)( la| las| el| los)? ?(camaras?|fuentes?|capturadoras?)$|^(abre|abreme|pon|conecta) (otra vez|de nuevo) (la |las |el )?(camaras?|fuentes?|capturadoras?)$|^(reconecta|reinicia|recarga|reabre)( la| las| el| los)? (camaras?|fuentes?|capturadoras?)$/

/**
 * Respuesta a una pregunta de sí o no, aunque lleve más palabras («sí, vacíalo», «sí explícalo», «vale, hazlo», «claro»,
 * «vacíalo», «no, déjalo»). Lo usa el controlador cuando hay una pregunta pendiente: así no espera al cerebro.
 */
export function yesNo(text: string): 'yes' | 'no' | null {
  const t = norm(text).replace(/\b(por favor|porfa|gracias|senor)\b/g, ' ').replace(/\s+/g, ' ').trim()
  if (!t) return null
  // una palabrita suelta delante, mal oída («se explícamelo», «c explícalo»)
  const w = t.split(' ')
  if (w.length > 1 && w[0].length <= 2 && !/^(si|no)$/.test(w[0])) return yesNo(w.slice(1).join(' '))
  if (/^(no|nop|nada|mejor no|de momento no|ahora no|todavia no|dejalo|deja|para|cancela|olvidalo|ni hablar|tampoco)\b/.test(t)) return 'no'
  if (/^(si|sip|vale|claro|venga|dale|hazlo|adelante|de acuerdo|ok|okey|correcto|exacto|eso es|eso|perfecto|por supuesto|bueno|afirmativo|sin problema)\b/.test(t)) return 'yes'
  // el verbo de lo preguntado con «-lo/-la» («vacíalo», «explícamelo», «proyéctalo», «bórralo», «ponlo», «hazlo»)
  if (t.split(' ').length <= 3 && /^[a-z]+(lo|la|los|las|melo|mela|selo)$/.test(t.split(' ')[0]) && !/^(dilo|repitelo)$/.test(t.split(' ')[0])) return 'yes'
  return null
}

/** Capítulos de cada libro (1 = Génesis … 66 = Apocalipsis), para separar «Juan 316» en 3:16. */
const CHAPTERS = [50, 40, 27, 36, 34, 24, 21, 4, 31, 24, 22, 25, 29, 36, 10, 13, 10, 42, 150, 31, 12, 8, 66, 52, 5, 48, 12, 14, 3, 9, 1, 4, 7, 3, 3, 3, 2, 14, 4, 28, 16, 24, 21, 28, 16, 16, 13, 6, 6, 4, 4, 5, 3, 6, 4, 3, 1, 13, 5, 5, 3, 5, 1, 1, 1, 22]
const chapterOk = (i: Intent): boolean => i.kind === 'bible' && i.ref.chapter != null && i.ref.chapter <= (CHAPTERS[i.ref.book - 1] ?? 150)

/**
 * Entiende una frase. Whisper escribe las citas juntas («Proyecta Juan 316»): si el número no cabe como capítulo de ese
 * libro, se prueba a partirlo (3:16, 31:6) y se queda la primera forma que existe.
 */
export function interpret(text: string): Intent {
  const r = interpretRaw(text)
  const m = /^(.*\D)(\d{3,4})(\D*)$/.exec(norm(text))
  if (!m || (r.kind === 'bible' && chapterOk(r)) || (r.kind !== 'bible' && r.kind !== 'named' && r.kind !== 'unknown')) return r
  for (let cut = 1; cut < m[2].length; cut++) {
    const alt = interpretRaw(`${m[1]}${m[2].slice(0, cut)} ${m[2].slice(cut)}${m[3]}`)
    if (alt.kind === 'bible' && chapterOk(alt) && alt.ref.from != null) return alt
  }
  return r
}

function interpretRaw(text: string): Intent {
  const t = norm(text)
    // Whisper junta «qué dice» → «quedice»; el reconocedor oye «se explícamelo», «c explícalo»
    .replace(/\bquedice\b/g, 'que dice')
    .replace(/^(se|c|ce|si) (explica\w*|vacia\w*|borra\w*)/, '$2')
    .replace(/\b(por favor|porfa|a ver|eh|em|oye)\b/g, ' ')
    // el reconocimiento separa «proyéctalo» en «proyecta lo»: se vuelven a unir (solo al final: «pon la canción…» no)
    .replace(/\b(proyecta|muestra|quita|manda|desactiva|apaga|pasa|saca|pon|deja|olvida|detén|deten|pausa|vacia|borra|elimina|explica|explicame) (lo|la|le|me|te|nos)$/, '$1$2')
    .replace(/\s+/g, ' ')
    .trim()
  if (!t) return { kind: 'unknown', text }
  // «¿cómo se proyecta un versículo?», «¿dónde está…?»: pregunta de ayuda, ANTES que las órdenes (si no, «cómo proyecto…» proyectaría)
  // «¿quién eres?»: respuesta fija (el cerebro pequeño contestaba cosas raras)
  if (/^(quien eres|quien es usted|que eres|como te llamas|como se llama|cual es tu nombre|presentate|preséntate|quien te (ha )?(hecho|creado|programado)|de donde eres|eres una (ia|inteligencia artificial)|eres un robot)( tu| usted)?$/.test(t)) return { kind: 'identity' }
  if (/^(para que sirve|que es|que hace) (este programa|el programa|gods? fam|god s fam|esto)$|^que (puedes|sabes) hacer$/.test(t)) return { kind: 'about' }
  const how = howToQuestion(t)
  if (how) return { kind: 'howTo', question: text }
  const mem = memoryIntent(text, t)
  if (mem) return mem
  if (PROJECT_ALONE.test(t)) return { kind: 'project' }
  // antes que «vuelve atrás»: el reconocimiento oye «vuelve abrirla cámara», «vuelve a abrir la cámara»…
  if (REOPEN_CAMERA.test(t)) return { kind: 'reopenCamera' }
  const fav = /^(guarda|guardame|apunta) (este|el|esta|la) (fondo|aviso|alerta)( de ahora| que hay)? como (el |la |los |las )?(.+)$/.exec(t)
  if (fav) return { kind: 'favSave', what: fav[3] === 'fondo' ? 'background' : 'alert', name: fav[6] }
  if (/^(prepara|preparame|preparemos|vamos a preparar|ayudame a preparar|quiero preparar|monta|montame|montemos|organiza|organizame)( el| un| los| la)? (servicio|culto|reunion|programa|cultos)( de hoy| del domingo| de manana| entero| completo| de esta semana)?$/.test(t)) return { kind: 'prepare' }
  // «¿qué dice Juan 3:16?» (lo lee y ofrece explicarlo), «explícame Juan 3:16», «qué significa Romanos 8:28» (lo lee y lo explica)
  // «explícalo», «¿qué significa eso?»: el último versículo del que se habló
  if (/^(?:si |vale |venga )?(?:explicalo|explicamelo|explicame(?:lo)?|explica(?:lo|melo)?|me lo explicas|que significa(?: eso| esto)?|que quiere decir(?: eso| esto)?|explicame (?:eso|esto|el versiculo|el verso|ese versiculo|ese verso))$/.test(t)) return { kind: 'explainLast' }
  const vr = /^(?:que dice|dime que dice|que pone(?: en)?|leeme|lee me|lee|leemelo|que significa|que quiere decir|explicame|explica me|explica|me explicas|me puedes explicar|puedes explicarme)\s+(?:el versiculo |el verso |el pasaje |el texto |la cita )?(?:de |en )?(.+)$/.exec(t)
  if (vr) {
    const sub = interpret(vr[1])
    if (sub.kind === 'bible') return { kind: 'verseRead', ref: sub.ref, explain: /significa|quiere decir|explica/.test(t) }
  }
  const obs = obsIntent(t)
  if (obs) return obs
  for (const [re, intent] of RULES) if (re.test(t)) return intent
  const svc = serviceIntent(t) ?? toolIntent(t)
  if (svc) return svc
  const as = assistantIntent(t)
  if (as) return as
  const tr = translationIntent(t)
  if (tr) return tr
  const ns = newSongIntent(t)
  if (ns) return ns
  const sl = slideIntent(t)
  if (sl) return sl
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
  if (TRANSLATIONS.some(([re]) => re.test(t))) {
    const c = contentIntent(t, false)
    if (c.kind === 'bible') return c
  }
  const ref = readBibleRef(t)
  if (ref) return { kind: 'bible', ref, project: false }
  if (/^(la cancion|cancion|el himno|himno|el canto|canto|el video|video|la imagen|imagen|la camara|camara|la fuente|fuente) /.test(t)) return contentIntent(t, false)
  if (PROJECT_TAIL.test(t)) return contentIntent(t, false)
  return looseIntent(t) ?? { kind: 'unknown', text }
}

// ---------------------------------------------------------------- servicio abierto

const SVC = '(?:al|el|en el|a el)\\s+(?:servicio|culto|orden del culto|programa)'
const ADD_RE = new RegExp(`^(?:anade|anademe|agrega|agregame|mete|meteme|incluye|pon|ponme|apunta)\\s+(?:en el servicio\\s+|al servicio\\s+)?(.+?)\\s+`+ SVC + '$')
const ADD_FIRST_RE = new RegExp('^(?:anade|anademe|agrega|agregame|mete|meteme|incluye|apunta)\\s+(?:al|en el)\\s+(?:servicio|culto)\\s+(.+)$')
const REMOVE_RE = /^(?:quita|quitame|borra|borrame|elimina|saca)\s+(.+?)\s+(?:del|de el)\s+(?:servicio|culto|programa)$/
const LIST_RE = /^(?:que hay|que tenemos|que tengo|que lleva|que queda|lee|leeme|dime|repasa|repasame)(?: en)?\s+(?:el|del)?\s*(?:servicio|culto|orden del culto|programa)(?: de hoy)?$/

/** «añade sublime gracia y juan 3 16 al servicio», «borra eso del servicio», «qué hay en el servicio» */
const SVC_WORD = '(servicio|culto|programa)'
/** «vacía el servicio», «borra todo lo del servicio», «quita todo del servicio» → dejarlo sin elementos. */
const CLEAR_SVC_RE = new RegExp(`^(vacia|vaciar|vaciame|limpia|limpiame|borra todo( lo)?( de| del)?|quita todo( lo)?( de| del)?|elimina todo( lo)?( de| del)?)( el| este)? ${SVC_WORD}( entero| de hoy)?$|^(borra|quita|elimina) todo lo que hay en el ${SVC_WORD}$`)
/** «borra el servicio», «elimina el servicio del domingo», «borra este servicio» → a la papelera. */
const DELETE_SVC_RE = new RegExp(`^(borra|borrar|borrame|elimina|eliminar|eliminame|tira|quita)( el| este| ese)? ${SVC_WORD}(?: (?:de |del |que se llama |llamado )?(.+))?$`)

function serviceIntent(t: string): Intent | null {
  if (CLEAR_SVC_RE.test(t)) return { kind: 'serviceClear' }
  const del = DELETE_SVC_RE.exec(t)
  if (del) return { kind: 'serviceDelete', query: /^(ahora|actual|abierto|de ahora|de hoy|este|entero)$/.test(del[4] ?? '') ? '' : (del[4] ?? '').trim() }
  if (LIST_RE.test(t)) return { kind: 'serviceList' }
  const rm = REMOVE_RE.exec(t)
  if (rm) return { kind: 'serviceRemove', query: /^(eso|esto|lo ultimo|el ultimo|la ultima|lo de antes)$/.test(rm[1]) ? '' : rm[1].replace(/^(el|la|los|las) /, '') }
  const add = ADD_RE.exec(t) ?? ADD_FIRST_RE.exec(t)
  if (!add) return null
  const parts = add[1].split(/\s+(?=(?:la |el )(?:cancion|video|imagen|camara|fuente) )|\s+y\s+(?=(?:la |el |los |las )?(?:cancion|video|imagen|camara|fuente|salmo|salmos|\d|[a-z]+ \d))/).map((p) => p.trim()).filter(Boolean)
  const items = parts.map((p) => contentIntent(p, false)).filter((x) => x.kind !== 'unknown')
  return items.length ? { kind: 'serviceAdd', items } : null
}

// ---------------------------------------------------------------- OBS

const EMIT = '(la emision|el directo|la transmision|el stream|la retransmision|el en vivo)'
function obsIntent(t: string): Intent | null {
  if (/^(empieza|empezar|comienza|inicia|iniciar|arranca|dale a|pon|activa)( a)? (grabar|la grabacion|grabacion)( en obs| de obs)?$|^(graba|grabar|ponte a grabar)( en obs)?$/.test(t)) return { kind: 'obsRecord', on: true }
  if (/^(para|parar|deten|detener|termina|terminar|corta|cortar|acaba|quita|apaga)( la)? (grabacion|de grabar)( de obs)?$|^(deja|deja ya) de grabar$/.test(t)) return { kind: 'obsRecord', on: false }
  if (new RegExp(`^(empieza|empezar|comienza|inicia|iniciar|arranca|pon|activa|abre)( a)? (${EMIT.slice(1, -1)}|emitir|transmitir|retransmitir)( en obs| de obs)?$|^(emite|emitir|transmite|ponte a emitir|sal en directo|salimos en directo)$`).test(t)) return { kind: 'obsStream', on: true }
  if (new RegExp(`^(para|parar|deten|detener|termina|terminar|corta|cortar|acaba|quita|apaga|cierra)( la| el)? (${EMIT.slice(1, -1).replace(/(la |el )/g, '')})( de obs)?$|^(deja|deja ya) de (emitir|transmitir)$`).test(t)) return { kind: 'obsStream', on: false }
  if (/^(que|cuales) escenas (hay|tienes|tiene obs|hay en obs)$|^(dime|lee|lista) (las )?escenas( de obs)?$/.test(t)) return { kind: 'obsScenes' }
  const sc = /^(?:cambia|cambiar|pasa|pasar|ve|vete|pon|ponme|muestra|cambia de escena)(?: a)?(?: la)? escena(?: a)? (.+)$|^escena (.+)$|^cambia de escena a (.+)$/.exec(t)
  if (sc) return { kind: 'obsScene', query: (sc[1] ?? sc[2] ?? sc[3]).replace(/ en obs$/, '').trim() }
  const tr = /^(?:pon|ponme|usa|cambia|cambiar)(?: la)? transicion(?: a| de| en)? (.+)$|^cambia con (?:un |una )?(.+)$|^transicion (.+)$/.exec(t)
  if (tr) {
    const body = (tr[1] ?? tr[2] ?? tr[3]).trim()
    const n = /(\d+(?:[.,]\d+)?|medio|un|una|dos|tres|cuatro|cinco)\s*(segundos?|milisegundos?|ms)\b/.exec(body)
    const words: Record<string, number> = { medio: 0.5, un: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5 }
    const val = n ? (words[n[1]] ?? Number(n[1].replace(',', '.'))) : undefined
    const ms = val != null && n ? Math.round(/^m/.test(n[2]) ? val : val * 1000) : undefined
    const query = body.replace(/(de |con |en )?(\d+(?:[.,]\d+)?|medio|un|una|dos|tres|cuatro|cinco)\s*(segundos?|milisegundos?|ms)\b/, '').replace(/\s+(de|con)$/, '').trim()
    return { kind: 'obsTransition', query, ms }
  }
  return null
}

// ---------------------------------------------------------------- fondos, avisos, reloj y CHECK

const BG_FOR = /\s+(?:para|de|en)\s+(?:las |los )?(canciones|cantos|alabanzas|biblia|la biblia|versiculos|todo)$/
function bgTarget(s: string): 'both' | 'song' | 'bible' {
  return /biblia|versiculos/.test(s) ? 'bible' : /canciones|cantos|alabanzas/.test(s) ? 'song' : 'both'
}

function toolIntent(t: string): Intent | null {
  if (/^(haz|hazme|hace|haga|hagame|pasa|pasame|lanza|abre|ejecuta)\s+((el|un|una)\s+)?(check|chequeo|chek|control|comprobacion|revision)(\s+(de antes del culto|general|de todo))?$|^(comprueba|revisa|chequea)\s+(todo|el sistema|que todo (va|este|esta) bien|los equipos)$|^(esta|va) todo (bien|listo)$/.test(t)) return { kind: 'check' }
  // «chequea el ordenador», «haz check del pc», «revisa el equipo» (el reconocedor oye también «haz jack el ordenador»)
  if (/^((haz|hazme|haga|pasa|pasame|lanza|ejecuta)\s+((el|un|una)\s+)?(check|chequeo|chek|jack|chec|cheque|revision|comprobacion)|chequea|chequeame|revisa|revisame|comprueba|compruebame|analiza)\s+(del?|al|el|a la|la|mi|este|tu)?\s*(pc|ordenador|ordenata|computador|computadora|equipo|sistema|programa)$/.test(t)) return { kind: 'check' }
  if (/^(pon|ponme|muestra|saca|activa)\s+(el reloj|la hora)(\s+en pantalla)?$/.test(t)) return { kind: 'clock', on: true }
  if (/^(quita|quitame|oculta|apaga|desactiva)\s+(el reloj|la hora)$/.test(t)) return { kind: 'clock', on: false }
  if (/^(quita|quitame|oculta|borra)\s+(el aviso|la alerta|el mensaje|el anuncio)$/.test(t)) return { kind: 'alert', text: '' }
  const al = /^(?:pon|ponme|muestra|saca|lanza|manda)\s+(?:el|un|la|una)\s+(?:aviso|alerta|mensaje|anuncio)\s+(?:que diga\s+|diciendo\s+|de\s+)?(.+)$|^avisa (?:de )?que\s+(.+)$/.exec(t)
  if (al) return { kind: 'alert', text: (al[1] ?? al[2]).trim() }
  const bgOff = /^(?:quita|quitame|borra)\s+el fondo(.*)$/.exec(t)
  if (bgOff) return { kind: 'background', query: '', target: bgTarget(bgOff[1]) }
  const bg = /^(?:pon|ponme|usa|cambia|cambiame)\s+(?:de fondo|como fondo|el fondo a|el fondo|fondo)\s+(?:a\s+|el\s+|la\s+)?(.+)$/.exec(t)
  if (bg) {
    const f = BG_FOR.exec(bg[1])
    return { kind: 'background', query: (f ? bg[1].slice(0, f.index) : bg[1]).trim(), target: f ? bgTarget(f[1]) : 'both' }
  }
  return null
}

// ---------------------------------------------------------------- cambiar de asistente

const ASSIST_RE =
  /^(?:quiero |vamos a |puedes |me puedes )?(?:cambiar|cambia|cambiame|cambiate|pasar|pasa|pasame|ponme|pon|hablar|habla|llama|llamame|dame|activa|despierta)\s+(?:con |a |al |por |de asistente a |de voz a )?(?:el asistente |la asistente |asistente |la voz de |la voz )?(.+)$/

/** «quiero cambiar a shalom», «pásame con edén», «cambia a sion» */
function assistantIntent(t: string): Intent | null {
  const m = ASSIST_RE.exec(t)
  if (!m) return null
  const who = m[1].trim()
  for (const a of Object.values(ASSISTANTS)) if (norm(a.name) === who || a.variants.some((v) => norm(v) === who)) return { kind: 'assistant', id: a.id }
  return null
}

// ---------------------------------------------------------------- traducción de la Biblia y canción nueva

const TR_RE =
  /^(?:(?:cambia|cambiar|cambiame|pasa|pasame|pon|ponme|usa|usar|abre|abreme|quiero)\s+)?(?:(?:a|de|la|el)\s+)*(?:(?:traduccion|version|biblia)\s+)?(?:(?:a|de|la|en)\s+)*(.+?)(?:\s+(?:por favor|traduccion|version))?$/

/** «cambia a la NVI», «pon la Reina Valera», «usa la NTV», «cambia de traducción a la DHH», «en la LBLA» */
function translationIntent(t: string): Intent | null {
  const m = TR_RE.exec(t)
  if (!m) return null
  const rest = m[1].trim()
  const hit = TRANSLATIONS.find(([re]) => re.test(rest) && rest.replace(re, '').replace(/\b(la|el|de|en|biblia|version|sesenta)\b/g, '').trim() === '')
  return hit ? { kind: 'translation', name: hit[1] } : null
}

const NEW_SONG_RE = /^(?:(?:crea|crear|creame|haz|hazme|añade|anade|agrega|nueva|quiero crear|vamos a crear)\s+)(?:una\s+)?(?:nueva\s+)?(?:cancion|canto|alabanza|letra)(?:\s+nueva)?(?:\s+(?:que se llama|llamada|con el titulo|titulada|de nombre|con nombre))?(?:\s+(.+))?$/

/** «crea una canción nueva llamada Dios es fiel», «nueva canción Gracia sublime», «crear canción» */
function newSongIntent(t: string): Intent | null {
  const m = NEW_SONG_RE.exec(t)
  return m ? { kind: 'newSong', title: (m[1] ?? '').trim() } : null
}

// ---------------------------------------------------------------- diapositiva concreta

const SLIDE_ORD: Record<string, number> = { primera: 1, segunda: 2, tercera: 3, cuarta: 4, quinta: 5, sexta: 6, septima: 7, octava: 8, novena: 9, decima: 10, ultima: -1 }
const SLIDE_RE =
  /^(?:(proyecta\w*|manda\w*|lanza\w*|pon|ponme|ve a|vete a|pasa a|ir a|salta a|vamos a|muestra|muestrame|ensename|enseñame|selecciona|prepara)\s+)?(?:a\s+)?(?:la\s+)?(?:(primera|segunda|tercera|cuarta|quinta|sexta|septima|octava|novena|decima|ultima)\s+(?:diapositiva|estrofa|parte|pantalla)|(?:diapositiva|estrofa|parte)\s+(?:numero\s+)?(.+?))(\s+(?:en pantalla|a pantalla|en directo|al directo|a directo|al aire))?$/

/** «proyecta la segunda diapositiva», «ve a la diapositiva cinco», «la última estrofa en pantalla» */
function slideIntent(t: string): Intent | null {
  const m = SLIDE_RE.exec(t)
  if (!m) return null
  let index: number
  if (m[2]) index = SLIDE_ORD[m[2]]
  else {
    const toks = m[3].split(' ')
    const n = readNumber(toks, 0)
    if (!n || n.next !== toks.length || n.value < 1) return null
    index = n.value
  }
  const project = !!m[4] || /^(proyecta|manda|lanza)/.test(m[1] ?? '')
  return { kind: 'slide', index, project }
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

// ---------------------------------------------------------------- vocabulario para el reconocimiento guiado

const BASE_WORDS = `que dice dime lee leeme explica explicame explicalo explicamelo significa quiere decir vacia vacialo borra borralo elimina
obs escena escenas transicion fundido corte desvanecer graba grabar grabacion emite emitir emision directo transmision transmitir segundos milisegundos
prepara preparame preparemos preparar monta servicio culto reunion ninguna ninguno nada dejalo cancion canciones fuente fuentes video videos imagen imagenes
deshaz deshazlo deshacer rehaz rehazlo rehacer anula equivocado hecho hiciste antes estaba guarda favorito fondo siempre
vuelve volver abrir abrirla reconecta reconectar reinicia reiniciar otra vez cámara cámaras

pon ponme ponlo ponla prepara prepárame busca búscame quiero ver abre ábreme carga selecciona ve vete vamos con llévame dame necesito
encuentra enséñame muéstrame muestra saca sácame cambia pasa ir elige escoge lee léeme toca cantamos cantar siguiente es ahora
proyecta proyectar directo pantalla aire manda mándalo envía envíalo lanza sube
negro negra blanco blanca logo logotipo limpia limpiar limpio quita eso todo fuera borra texto letra sin vacía
apaga corta oscurece oscuro fundido
anterior atrás vuelve retrocede regresa avanza avanzar próxima sigue otra diapositiva estrofa parte una
reproduce reproducir play dale continúa arranca reanuda pausa pausar congela para parar detén detener stop reinicia
principio empieza nuevo de desde el la los las lo un al a en y o que del por favor
canción canto himno alabanza coro adoración vídeo video imagen foto fondo presentación cámara fuente webcam entrada señal obs
biblia versículo versículos verso capítulo hasta guion dos puntos
sí no vale claro adelante hazlo venga acuerdo gracias correcto exacto perfecto nada déjalo cancela olvídalo todavía aún espera
primera primero segunda segundo tercera tercero cuarta cuarto quinta quinto opción número
hay preparado está tengo tienes se ve estamos proyectando estás ahí activado me oyes escuchas asistente
reina valera nueva versión internacional traducción viviente américas dios habla hoy lenguaje actual palabra para todos
san evangelio apóstoles revelación salmo salmos cantares
cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve
veinte veintiuno veintidós veintitrés veinticuatro veinticinco veintiséis veintisiete veintiocho veintinueve treinta cuarenta
cincuenta sesenta setenta ochenta noventa cien ciento doscientos
`

/** Palabras que el modelo de voz no conoce (se oirían como otras): no se le piden. */
const NOT_IN_MODEL = ['miqueas', 'nahúm', 'sofonías', 'hageo']

/**
 * Palabras que el reconocimiento guiado espera oír: las órdenes, los números, los libros de la Biblia y los nombres
 * reales de lo que hay en GOD'S FAM (canciones, vídeos, imágenes, cámaras, fuentes). Sin repetir y en minúsculas.
 */
export function commandVocabulary(names: string[] = []): string[] {
  const out = new Set<string>()
  const addText = (s: string): void => {
    for (const w of s.toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N} ]+/gu, ' ').split(/\s+/)) if (w && w.length <= 30 && !/\d/.test(w)) out.add(w)
  }
  addText(BASE_WORDS)
  for (const [, name] of BOOKS) addText(name)
  for (const n of names) addText(n)
  for (const w of NOT_IN_MODEL) out.delete(w)
  return [...out].slice(0, 6000)
}

/** Cuánto coinciden dos transcripciones de la misma frase (0–1): palabras de `a` que también están en `b`. */
export function textAgreement(a: string, b: string): number {
  const wa = norm(a).split(' ').filter((w) => w.length >= 3)
  const wb = norm(b).split(' ').filter((w) => w.length >= 3)
  if (!wa.length) return norm(a) === norm(b) ? 1 : 0
  if (!wb.length) return 0
  const near = (x: string, y: string): boolean => {
    if (x === y || (x.length >= 4 && (x.startsWith(y) || y.startsWith(x)))) return true
    if (Math.abs(x.length - y.length) > 1 || x.length < 5) return false
    let diff = 0
    for (let i = 0, j = 0; i < x.length && j < y.length; i++, j++) {
      if (x[i] === y[j]) continue
      if (++diff > 1) return false
      if (x.length > y.length) j--
      else if (y.length > x.length) i--
    }
    return true
  }
  return wa.filter((x) => wb.some((y) => near(x, y))).length / wa.length
}

/**
 * Memoria duradera: «recuerda que…», «apunta que…», «qué recuerdas», «olvida lo de…». El texto a recordar se toma de la frase
 * original (con sus acentos y mayúsculas).
 */
function memoryIntent(raw: string, t: string): Intent | null {
  if (/^(que|qué)?\s*(recuerdas|te acuerdas|tienes apuntado|tienes en la memoria|sabes de mi|sabes de nosotros)\b|^(dime|lee)\s+(lo que recuerdas|tu memoria)$/.test(t)) return { kind: 'memList' }
  const f = /^(olvida|olvidate de|borra de tu memoria|borra de la memoria)\s+(lo del?\s+|lo de la\s+|lo que\s+|que\s+)?(.+)$/.exec(t)
  if (f) return { kind: 'memForget', query: f[3] }
  const m = /^\s*(?:(?:oye|por favor)[,\s]+)?(?:recuerda|recuérdalo|acuérdate de|acuerdate de|apunta|apúntate|anota|guarda en tu memoria)\s+(?:que\s+)?(.+?)[.!]?\s*$/i.exec(raw)
  if (m && m[1].trim().length > 2) return { kind: 'memAdd', text: m[1].trim() }
  return null
}
