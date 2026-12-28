/** Tipos de dominio compartidos por proceso principal, preload y renderer. */
import type { AlertRun, ClockConfig } from './overlay'
import type { MotionConfig, MotionFx, MotionMark, SongMotion } from './motion'
import type { FormatMark, SlideBox, SongFormat } from './format'

export interface AppInfo {
  name: string
  version: string
  electron: string
  chrome: string
  node: string
  sqlite: string
  platform: string
  arch: string
  dataDir: string
  isPackaged: boolean
  /** Cuándo se abrió el programa (para distinguir una sesión nueva de una recarga de la ventana). */
  startedAt: number
}

export interface DisplayInfo {
  id: number
  label: string
  bounds: { x: number; y: number; width: number; height: number }
  scaleFactor: number
  isPrimary: boolean
  refreshRate: number
}

export interface DbStatus {
  path: string
  schemaVersion: number
  integrity: 'ok' | 'error'
  integrityDetail?: string
  sizeBytes: number
}

export interface BackupInfo {
  file: string
  path: string
  sizeBytes: number
  createdAt: string
  reason: string
}

export interface Folder {
  id: string
  kind: LibraryKind
  name: string
  parentId: string | null
}

export type LibraryKind =
  | 'songs'
  | 'bible'
  | 'presentations'
  | 'media'
  | 'backgrounds'
  | 'cameras'
  | 'alerts'

export interface Song {
  id: string
  title: string
  author: string
  copyright: string
  ccli: string
  lyrics: string
  tags: string[]
  notes: string
  folderId: string | null
  favorite: boolean
  /** Fondos propios: de toda la canción y de diapositivas concretas (por número, desde 0). */
  backgrounds: SongBackgrounds
  /** Orden de proyección por secciones («Verso 1, Coro, Verso 2, Coro»); vacío = el orden de la letra. */
  order: string
  /** Plantilla de texto propia (null = la general de Ajustes). */
  templateId: string | null
  /** GOD'S FAM MOTION: animaciones de fragmentos por diapositiva (nunca cambia la letra) */
  motion: SongMotion
  /** Formato tipo procesador de textos (tamaño, color, negrita…) y cuadro del texto por diapositiva */
  format: SongFormat
  createdAt: string
  updatedAt: string
}

export type SongSummary = Pick<Song, 'id' | 'title' | 'author' | 'tags' | 'favorite' | 'folderId' | 'updatedAt'>

export interface SongQuery {
  q?: string
  folderId?: string | null
  favorites?: boolean
  limit?: number
}

export type SongInput = Partial<Omit<Song, 'id' | 'createdAt' | 'updatedAt'>> & { title: string }

export type ServiceItemKind =
  | 'song'
  | 'bible'
  | 'text'
  | 'image'
  | 'video'
  | 'presentation'
  | 'alert'
  | 'camera'
  | 'timer'

export interface ServiceItem {
  id: string
  serviceId: string
  position: number
  kind: ServiceItemKind
  refId: string | null
  title: string
  data: Record<string, unknown>
}

export interface Service {
  id: string
  name: string
  date: string | null
  notes: string
  createdAt: string
  updatedAt: string
}

export interface ServiceWithItems extends Service {
  items: ServiceItem[]
}

export interface ServiceItemInput {
  kind: ServiceItemKind
  refId?: string | null
  title: string
  data?: Record<string, unknown>
}

export type UiLook = 'clasico' | 'moderno' | 'mac'

export interface Settings {
  outputs: {
    projectionDisplayId: number | null
    projectionDisplayLabel: string
    stageDisplayId: number | null
    openOnStartup: boolean
  }
  service: { currentServiceId: string | null }
  autosave: { intervalSec: number }
  backups: { onStartup: boolean; keep: number }
  updates: { checkOnStartup: boolean; channel: 'stable' | 'beta' }
  projection: { songFont: string; bibleFont: string; bibleVersesPerSlide: number; bibleNumbers: boolean; bibleStyle: BibleStyle; textMax: number; refScale: number; textPos: TextPos; songBackgroundId: string | null; bibleBackgroundId: string | null; timerBackgroundId: string | null; logoId: string | null; transitionMs: number }
  bible: { currentId: string | null; order: string[]; hidden: string[]; showBooks: boolean; showChapters: boolean }
  songs: { autoCaps: boolean; showCredits: boolean; capsExtra: string[]; capsOff: string[] }
  clock: ClockConfig
  emergency: { text: string }
  displayProfiles: DisplayProfile[]
  ui: { thumbSize: number; look: UiLook; lookV: number; /** guía rápida del primer arranque ya vista */ tourDone: boolean; light: boolean; hints: boolean; /** atajos de teclado: todos, solo los de Ctrl, ninguno */ keys: 'all' | 'ctrl' | 'none'; mode: 'produccion' | 'sunday' }
  /** GOD'S FAM MOTION (Configuración → General): lo global nunca cambia lo guardado en cada canción */
  motion: { enabled: boolean; defaultFx: MotionFx; continuous: boolean; maxMs: number }
  check: { onStartup: boolean; monitor: boolean; cpuMax: number; gpuMax: number; cpuTempMax: number; gpuTempMax: number; dropMax: number; sustainSec: number; repeatMin: number; hidden: string[] }
  assistant: { songsOnStartup: boolean }
  remote: { enabled: boolean; port: number; pin: string; layout: import('./remote').RemoteLayout }
  obs: { enabled: boolean; port: number; pass: string }
  /** EXTERNAL PROJECTION (letra para OBS, vMix…). */
  external: import('./external').ExternalConfig
  /** Asistente de voz (SION / SHALOM / EDÉN). */
  sion: {
    enabled: boolean
    wake: boolean
    button: boolean
    assistant: import('./sion/assistants').AssistantId
    /** modo avanzado (cerebro local con IA) */
    advanced: boolean
    humor: 'none' | 'subtle' | 'more'
    /** texto de lo que dice junto a la esfera (si no, solo el estado) */
    showText: boolean
    ears: boolean
    natural: boolean
    silent: boolean
    alerts: boolean
    favorites: import('./sion/log').Favorite[]
    reminders: { on: boolean; lead: number; times: import('./sion/reminders').ServiceTime[] }
    micId: string
    micLabel: string
    outId: string
    outLabel: string
    volume: number
    rate: number
    sensitivity: number
    size: number
    tint: number
    position: 'bc' | 'br' | 'bl' | 'c' | 'tr' | 'free'
    posX: number
    posY: number
  }
}

/** Respuesta uniforme de IPC: el renderer nunca recibe excepciones crudas. */
export type IpcResult<T> = { ok: true; data: T } | { ok: false; error: string }

// ---------------- Biblia ----------------
export interface BibleInfo {
  id: string
  name: string
  abbrev: string
  lang: string
  copyright: string
  verseCount: number
}

export interface BibleBook {
  number: number
  name: string
  abbrev: string
  altName: string
  chapters: number
}

export interface BibleVerse {
  book: number
  chapter: number
  /** Primer versículo del texto. */
  verse: number
  /** Último versículo que cubre el texto (igual a verse salvo en traducciones que agrupan). */
  verseTo: number
  text: string
}

export interface BibleRef {
  book: number
  chapter: number
  from: number
  to: number
}

export interface BiblePassage extends BibleRef {
  bibleId: string
  bibleAbbrev: string
  bookName: string
  reference: string
  copyright: string
  verses: BibleVerse[]
}

export interface BibleHit extends BibleVerse {
  bookName: string
  reference: string
}

export type BibleSearchResult =
  | { kind: 'passage'; passage: BiblePassage }
  | { kind: 'words'; hits: BibleHit[]; total: number }
  | { kind: 'none'; message: string }

export interface BibleMark extends BibleRef {
  id: string
  kind: 'recent' | 'favorite'
  label: string
}

export interface BibleImportResult {
  imported: BibleInfo[]
  errors: { file: string; error: string }[]
}

/** Una diapositiva ya preparada para proyectar (mismo formato en miniaturas y en la pantalla). */
export interface Slide {
  id: string
  /** Etiqueta de sección: «Verso 1», «Coro»… */
  label?: string
  text: string
  /** Versículos con su número (Biblia). */
  parts?: { number: string; text: string }[]
  /** Pie: referencia bíblica, etc. */
  footer?: string
  /** Abreviatura de la traducción, que se escribe al final del texto: «(RVR)». */
  abbrev?: string
  /** Fondo propio de esta diapositiva. */
  background?: Background | null
  /** Imagen o vídeo a pantalla completa (elemento «Imagen»/«Vídeo» del servicio). Los vídeos así SÍ suenan. */
  media?: Background
  /** Fuente en directo (cámara o capturadora) a pantalla completa. */
  feed?: FeedSource
  /** Temporizador a pantalla completa. */
  timer?: TimerConfig
  /** Diapositiva de una presentación importada (imagen gfmedia://<id>/p/<n>). */
  pres?: { id: string; n: number }
  /** GOD'S FAM MOTION: fragmentos animados de esta diapositiva */
  motion?: MotionMark[]
  /** Formato de trozos de la letra (canciones) */
  format?: FormatMark[]
  /** Cuadro del texto en % de la pantalla (canciones); sin él, el de siempre */
  box?: SlideBox
}

export interface Presentation {
  /** Identifica el origen (p. ej. «song:<id>» o «bible:RVR60:43:3:16-18»). */
  key: string
  title: string
  /** Estilo fijo: canciones, Biblia o un medio (imagen o vídeo a pantalla completa). */
  style: 'song' | 'bible' | 'media' | 'timer'
  /** Aspecto de la letra (Ajustes → General). */
  look?: TextLook
  font: string
  copyright?: string
  slides: Slide[]
  /** Fondo propio de este elemento (p. ej. de una canción). Si no, el fondo por defecto de su tipo. */
  background?: Background | null
}

// ---------------- Medios ----------------
export type MediaKind = 'image' | 'video'
/** Biblioteca: Medios (elementos que se proyectan) o Fondos. Son independientes. */
export type MediaLib = 'media' | 'backgrounds'
/** Dónde vive una carpeta: en Fondos, o en Medios → Imágenes / Vídeos. */
export type FolderPlace = 'backgrounds' | 'image' | 'video' | 'feeds' | 'timers'
/** Dónde se guarda en qué carpeta está algo: Medios, Fondos, Fuentes o Temporizadores. */
export type FolderLib = MediaLib | 'feeds' | 'timers'
export interface MediaFolder {
  id: string
  place: FolderPlace
  name: string
  /** Carpeta que la contiene (null = arriba del todo). */
  parentId: string | null
}
/** Mantener (entera, con franjas), Estirar (deforma para llenar) o Ampliar (llena recortando bordes). */
export type MediaFit = 'contain' | 'fill' | 'cover'

export interface MediaItem {
  id: string
  kind: MediaKind
  name: string
  /** GOD'S FAM MEDIA en línea: «diseño~#color,#color» (el archivo es solo su miniatura); null = archivo normal. */
  online: string | null
  /** Ruta del archivo en el ordenador (los archivos no se copian). */
  path: string
  /** Vídeo: repetir al terminar (por defecto, una sola vez y se queda en el último fotograma). */
  loop: boolean
  /** Está en la pestaña Medios (se proyecta como elemento propio). */
  inMedia: boolean
  /** Está en la pestaña Fondos (se puede usar de fondo). */
  inBackgrounds: boolean
  /** Carpeta dentro de Medios (null = fuera de carpetas). */
  folderMedia: string | null
  /** Carpeta dentro de Fondos (null = fuera de carpetas). */
  folderBg: string | null
  /** Vídeo: segundo del fotograma que se usa de miniatura (null = el automático). */
  thumbAt: number | null
  /** Cómo llena la pantalla; null = el normal (Medios: mantener; Fondos: ampliar). */
  fit: MediaFit | null
  createdAt: string
}

/** Fondo de la proyección: se envía con la dirección segura gfmedia://<id>. */
/** Aspectos de los versículos: con contorno (por defecto), limpio o sobre una franja oscura. */
export type BibleStyle = 'sombra' | 'contorno' | 'limpio' | 'franja'

/** Aspecto de la letra proyectada (Ajustes → General). */
export interface TextLook {
  variant: BibleStyle
  /** Tamaño máximo de letra (px del lienzo de 1920). */
  max: number
  /** Tamaño de la cita y la traducción respecto al texto. */
  refScale: number
  /** Dónde va el texto: arriba (si algo tapa la parte baja de la pantalla), centro o abajo. */
  pos?: TextPos
  /** Color de la letra (plantillas). Sin él, blanco. */
  color?: string
  /** Todo en mayúsculas (plantillas). */
  upper?: boolean
}

/** Plantilla de texto: cómo se ve la letra de una canción o una diapositiva de texto. */
export interface TemplateConfig {
  font: string
  variant: BibleStyle
  max: number
  pos: TextPos
  color: string
  upper: boolean
}
export interface TextTemplate extends TemplateConfig {
  id: string
  name: string
  createdAt: string
}

/** Elemento de la papelera: canción o servicio borrado (se puede recuperar). */
export interface DisplayProfile {
  name: string
  projectionDisplayId: number | null
  /** Nombre de la pantalla (por si Windows le cambia el número). */
  projectionLabel: string
  textMax: number
  textPos: 'top' | 'center' | 'bottom'
  bibleStyle: 'sombra' | 'contorno' | 'limpio' | 'franja'
  songFont: string
  bibleFont: string
}

export interface TrashItem {
  id: string
  kind: 'song' | 'service'
  title: string
  deletedAt: string
}

export type TextPos = 'top' | 'center' | 'bottom'

export interface Background {
  mediaId: string
  kind: MediaKind
  /** Fondo en línea de GOD'S FAM MEDIA (se dibuja en vivo; sin Internet no se ve). */
  live?: string
  /** Solo en vídeos del servicio: en bucle. */
  loop?: boolean
  /** Fotograma de la miniatura (segundos). */
  thumbAt?: number
  fit?: MediaFit
}

/** Fondos por defecto: uno para las canciones y otro para la Biblia. */
export interface DefaultBackgrounds {
  song: Background | null
  bible: Background | null
  /** Fondo de los temporizadores. */
  timer?: Background | null
  /** Imagen propia para el botón «Logo» (null = el logotipo de GOD'S FAM). */
  logo?: Background | null
}

export interface SongBackgrounds {
  song: string | null
  slides: Record<string, string>
}

// ---------------- Fuentes (cámaras, capturadoras HDMI/USB, cámara virtual de OBS) ----------------
export type FeedAspect = 'auto' | '16:9' | '4:3'

/** Ajustes de una fuente. El dispositivo se busca por su id y, si cambió, por su nombre. */
export interface FeedConfig {
  /** Miniatura fija (foto JPEG pequeña sacada de la cámara, en data: URL). */
  thumb?: string
  videoDeviceId: string | null
  videoLabel: string
  /** Sonido: un micrófono o la entrada de audio de la capturadora (null = sin sonido). */
  audioDeviceId: string | null
  audioLabel: string
  /** Resolución pedida (null = la que dé el dispositivo). */
  width: number | null
  height: number | null
  fps: number | null
  aspect: FeedAspect
  /** Ajuste a la pantalla (por defecto ampliar: llena sin deformar). */
  fit?: MediaFit
  /** 0 a 1. */
  volume: number
  muted: boolean
}

export interface Feed extends FeedConfig {
  id: string
  name: string
  createdAt: string
  /** Carpeta de Fuentes (null = fuera de carpetas). */
  folder?: string | null
}

export interface FeedInput extends FeedConfig {
  name: string
}

/** Lo que necesita la pantalla para abrir la fuente en directo. */
export interface FeedSource extends FeedConfig {
  feedId: string
}

// ---------------- Temporizadores ----------------
/** countdown = cuenta atrás · until = hasta una hora · countup = cronómetro · clock = hora actual */
export type TimerKind = 'countdown' | 'until' | 'countup' | 'clock'
export type TimerStyle = 'simple' | 'ring' | 'dial' | 'bar' | 'flip' | 'led' | 'dots'
export type TimerAnim = 'none' | 'pulse' | 'glow' | 'slide'
/** Al llegar a cero: se queda en 0:00, muestra un texto o sigue contando en negativo. */
export type TimerEnd = 'zero' | 'text' | 'negative'

export interface TimerConfig {
  kind: TimerKind
  /** Duración de la cuenta atrás (s). */
  seconds: number
  /** Hora de llegada «HH:MM» (tipo «hasta una hora»). */
  until: string
  style: TimerStyle
  font: string
  /** Color de la gráfica (anillo, barra, esfera…). */
  color: string
  textColor: string
  /** Texto encima (p. ej. «Empezamos en»). */
  title: string
  end: TimerEnd
  endText: string
  anim: TimerAnim
  /** Reloj: mostrar los segundos. */
  showSeconds: boolean
  /** Fondo de color liso «#rrggbb»; null = el fondo de los temporizadores (pestaña Fondos). */
  bg: string | null
}

export interface Timer extends TimerConfig {
  id: string
  name: string
  createdAt: string
  /** Carpeta de Temporizadores (null = fuera de carpetas). */
  folder?: string | null
}

export interface TimerInput extends TimerConfig {
  name: string
}

/** Marcha del temporizador en directo (igual en todas las ventanas: misma hora del equipo). */
export interface TimerRun {
  startedAt: number
  /** En pausa desde este momento (null = en marcha). */
  pausedAt: number | null
}

export type OutputMode = 'show' | 'black' | 'white' | 'logo' | 'clear'

export interface OutputState {
  mode: OutputMode
  presentation: Presentation | null
  index: number
  backgrounds?: DefaultBackgrounds
  /** Duración del fundido (ms). */
  transitionMs?: number
  /** GOD'S FAM MOTION: encendido, movimiento continuo y duración máxima */
  motion?: MotionConfig
  /** Control del vídeo en directo (elemento «Vídeo»). */
  video?: VideoControl
  /** Marcha del temporizador en directo. */
  timer?: TimerRun
  /** Alerta que se ve encima de todo (null = ninguna). */
  alert?: AlertRun | null
  /** Reloj de esquina encima de todo (null = apagado). */
  clock?: ClockConfig | null
}

/** Presentación importada (PowerPoint o PDF convertidos en imágenes). */
export interface PresentationFile {
  id: string
  name: string
  source: 'powerpoint' | 'pdf'
  fileName: string
  slides: number
  /** Ancho / alto de las diapositivas. */
  ratio: number
  createdAt: string
}

export interface VideoControl {
  paused: boolean
  /** 0 a 1. */
  volume: number
  /** Repetir al terminar. */
  loop: boolean
  /** Cada vez que aumenta, el vídeo salta al segundo «at» (0 = al principio). */
  restart: number
  /** Segundo al que salta con el último «restart» (línea de tiempo). */
  at?: number
}

export interface OutputStatus {
  open: boolean
  displayId: number | null
  displayLabel: string | null
  /** true si se abrió en ventana porque solo hay una pantalla. */
  windowed: boolean
  /** Tamaño de la pantalla de proyección (la abierta o la que se usará): da la forma 4:3, 16:9… de las vistas previas. */
  width?: number
  height?: number
}
