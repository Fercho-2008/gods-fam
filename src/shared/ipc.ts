import type { RollbackInfo, UpdateHistoryEntry, UpdateStatus } from './update'
import { MOTION_FX, MotionConfigSchema, MotionMarkSchema, SongMotionSchema } from './motion'
import { FormatMarkSchema, SlideBoxSchema, SongFormatSchema } from './format'
/**
 * Contrato IPC: esquemas de validación (los aplica el proceso principal)
 * y tipos de resultado (los usa el renderer).
 */
import { z } from 'zod'
import { LIVE_SPEC } from './shop'
import type { InvokeChannel } from './channels'
import type { CheckReport, MonitorSnapshot } from './check'
import type { RemoteStatus } from './remote'
import type { ExternalStatus } from './external'
import type { ObsResult, ObsStatus } from './obs'
import type { BrainStatus } from './sion/brain'
import type { EarsStatus } from './sion/ears'
import type { VoiceStatus } from './sion/voices'
import type { Alert } from './overlay'
import type {
  Feed,
  Timer,
  PresentationFile,
  TextTemplate,
  TrashItem,
  BibleBook, BibleImportResult, BibleInfo, BibleMark, BiblePassage, BibleSearchResult, BibleVerse,
  OutputState, OutputStatus, MediaItem,
  AppInfo, BackupInfo, DbStatus, DisplayInfo, Service, ServiceWithItems, Settings, Song, SongSummary
} from './types'

const id = z.string().min(1).max(64)
const text = (max: number) => z.string().max(max)

export const SongInputSchema = z.object({
  title: z.string().trim().min(1, 'El título es obligatorio').max(200),
  author: text(200).optional(),
  copyright: text(300).optional(),
  ccli: text(40).optional(),
  lyrics: text(100_000).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(30).optional(),
  notes: text(10_000).optional(),
  folderId: id.nullable().optional(),
  favorite: z.boolean().optional(),
  backgrounds: z.object({ song: id.nullable().default(null), slides: z.record(z.string().regex(/^\d{1,4}$/), id).default({}) }).optional(),
  order: text(2000).optional(),
  templateId: id.nullable().optional(),
  motion: SongMotionSchema.optional(),
  format: SongFormatSchema.optional()
})

export const SongQuerySchema = z
  .object({
    q: text(200).optional(),
    folderId: id.nullable().optional(),
    favorites: z.boolean().optional(),
    limit: z.number().int().min(1).max(5000).optional()
  })
  .optional()

export const ServiceItemKindSchema = z.enum([
  'song', 'bible', 'text', 'image', 'video', 'presentation', 'alert', 'camera', 'timer'
])

export const ServiceItemInputSchema = z.object({
  kind: ServiceItemKindSchema,
  refId: id.nullable().optional(),
  title: z.string().trim().min(1).max(300),
  data: z.record(z.string(), z.unknown()).optional()
})

export const SettingsSchema = z.object({
  outputs: z
    .object({
      projectionDisplayId: z.number().int().nullable().default(null),
      /** Nombre de esa pantalla: Windows puede cambiarle el número (ver shared/screens.ts). */
      projectionDisplayLabel: z.string().max(200).default(''),
      stageDisplayId: z.number().int().nullable().default(null),
      /** Abrir la proyección al iniciar el programa (solo si hay una segunda pantalla). */
      openOnStartup: z.boolean().default(true)
    })
    .prefault({}),
  /** Perfiles de pantalla: qué pantalla se usa y cómo se ve el texto (p. ej. «Culto domingo», «Jóvenes con TV»). */
  displayProfiles: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(80),
        projectionDisplayId: z.number().int().nullable(),
        projectionLabel: z.string().max(200).default(''),
        textMax: z.number().int().min(60).max(200),
        textPos: z.enum(['top', 'center', 'bottom']),
        bibleStyle: z.enum(['sombra', 'contorno', 'limpio', 'franja']),
        songFont: z.string().trim().min(1).max(80),
        bibleFont: z.string().trim().min(1).max(80)
      })
    )
    .max(20)
    .default([]),
  service: z.object({ currentServiceId: id.nullable().default(null) }).prefault({}),
  autosave: z.object({ intervalSec: z.number().int().min(5).max(600).default(30) }).prefault({}),
  backups: z
    .object({
      onStartup: z.boolean().default(true),
      keep: z.number().int().min(1).max(100).default(10)
    })
    .prefault({}),
  updates: z
    .object({
      /** Buscar versiones nuevas al abrir (y cada 12 h) — sin Internet no pasa nada. */
      checkOnStartup: z.boolean().default(true),
      /** stable = solo versiones estables · beta = también versiones de prueba (lo decide el usuario). */
      channel: z.enum(['stable', 'beta']).default('stable')
    })
    .prefault({}),
  /** Texto proyectado: Tahoma por defecto para canciones y versículos. */
  projection: z
    .object({
      songFont: z.string().trim().min(1).max(80).default('Tahoma'),
      bibleFont: z.string().trim().min(1).max(80).default('Tahoma'),
      bibleVersesPerSlide: z.number().int().min(1).max(4).default(1),
      /** Número de cada versículo delante de su texto (como EasyWorship). Activado por defecto. */
      bibleNumbers: z.boolean().default(true),
      /** Aspecto de los versículos. */
      bibleStyle: z.enum(['sombra', 'contorno', 'limpio', 'franja']).default('sombra'),
      /** Tamaño máximo de la letra proyectada (px del lienzo de 1920). */
      textMax: z.number().int().min(60).max(200).default(110),
      /** Tamaño de la cita y la traducción respecto al texto (0,5 – 1). */
      refScale: z.number().min(0.5).max(1).default(0.82),
      textPos: z.enum(['top', 'center', 'bottom']).default('center'),
      /** Fondos por defecto (imagen o vídeo de la biblioteca de medios); null = degradado oscuro. */
      songBackgroundId: id.nullable().default(null),
      bibleBackgroundId: id.nullable().default(null),
      timerBackgroundId: id.nullable().default(null),
      /** Imagen de la biblioteca de fondos que se ve con «Logo» (null = logotipo de GOD'S FAM). */
      logoId: id.nullable().default(null),
      /** Fundido entre todo lo que se proyecta (ms). 0 = sin transición. */
      transitionMs: z.number().int().min(0).max(3000).default(500)
    })
    .prefault({}),
  bible: z.object({
    currentId: id.nullable().default(null),
    /** Orden de las pestañas de traducciones (arrastrándolas). */
    order: z.array(id).max(200).default([]),
    /** Traducciones ocultas (clic derecho en la pestaña); nunca se borran. */
    hidden: z.array(id).max(200).default([]),
    /** Columnas opcionales de libros y capítulos (desactivadas: más sitio para leer). */
    showBooks: z.boolean().default(false),
    showChapters: z.boolean().default(false)
  }).prefault({}),
  /** Editor de canciones: mayúsculas automáticas (palabras referidas a Dios, nombres bíblicos…). */
  songs: z
    .object({
      autoCaps: z.boolean().default(true),
    // autor y copyright debajo de la letra (primera diapositiva): por defecto no sale nada (decisión del usuario)
    showCredits: z.boolean().default(false),
      capsExtra: z.array(z.string().trim().min(1).max(60)).max(500).default([]),
      capsOff: z.array(z.string().trim().min(1).max(60)).max(500).default([])
    })
    .prefault({}),
  /** Modo emergencia: texto del mensaje (Mayús+F9). */
  emergency: z.object({ text: z.string().trim().min(1).max(300).default('Volvemos en un momento') }).prefault({}),
  /** Reloj de esquina (botón «Reloj»): hora actual o cuenta atrás hasta una hora. */
  clock: z
    .object({
      kind: z.enum(['time', 'until']).default('time'),
      until: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).default('11:00'),
      pos: z.enum(['tl', 'tr', 'bl', 'br']).default('br'),
      size: z.enum(['small', 'medium', 'large']).default('medium'),
      seconds: z.boolean().default(false)
    })
    .prefault({}),
  /**
   * look = diseño del programa (solo aspecto): clásico (el de siempre), moderno o estilo Mac.
   * light = modo ligero para ordenadores lentos: sin efectos en la ventana y sin vídeo repetido en el monitor «En directo».
   */
  motion: z.object({ enabled: z.boolean().default(true), defaultFx: z.enum(MOTION_FX).default('float'), continuous: z.boolean().default(false), maxMs: z.number().int().min(1000).max(10_000).default(4000) }).prefault({}),
  ui: z.object({ thumbSize: z.number().int().min(80).max(320).default(140), look: z.enum(['clasico', 'moderno', 'mac']).default('mac'), lookV: z.number().int().default(2), tourDone: z.boolean().default(false), light: z.boolean().default(false), hints: z.boolean().default(true), keys: z.enum(['all', 'ctrl', 'none']).default('all'), mode: z.enum(['produccion', 'sunday']).default('produccion') }).prefault({}),
  /** GOD'S FAM CHECK y vigilancia del equipo. */
  check: z
    .object({
      onStartup: z.boolean().default(true),
      monitor: z.boolean().default(true),
      cpuMax: z.number().int().min(50).max(100).default(90),
      gpuMax: z.number().int().min(50).max(100).default(95),
      cpuTempMax: z.number().int().min(50).max(110).default(90),
      gpuTempMax: z.number().int().min(50).max(110).default(87),
      dropMax: z.number().int().min(1).max(50).default(10),
      sustainSec: z.number().int().min(5).max(300).default(30),
      /** Minutos antes de volver a mostrar un aviso que se cerró. */
      repeatMin: z.number().int().min(1).max(120).default(10),
      /** Avisos y recomendaciones que el usuario ocultó para siempre (se reactivan en la ventana de Check). */
      hidden: z.array(z.string().max(400)).max(500).default([])
    })
    .prefault({}),
  /** Asistente «¿Qué canciones tenemos para hoy?» al abrir. */
  assistant: z.object({ songsOnStartup: z.boolean().default(true) }).prefault({}),
  /** GOD'S FAM SUNDAY: control remoto por la red local. Apagado por defecto; el PIN se crea al encenderlo. */
  remote: z
    .object({
      enabled: z.boolean().default(false),
      port: z.number().int().min(1024).max(65535).default(8765),
      pin: z.string().regex(/^(\d{6})?$/).default(''),
      /** Qué aparece en el móvil. */
      layout: z.object(Object.fromEntries(['live', 'preview', 'service', 'next', 'golive', 'arrows', 'black', 'white', 'logo', 'clear', 'media'].map((k) => [k, z.boolean().default(true)])) as Record<'live' | 'preview' | 'service' | 'next' | 'golive' | 'arrows' | 'black' | 'white' | 'logo' | 'clear' | 'media', z.ZodDefault<z.ZodBoolean>>).prefault({})
    })
    .prefault({}),
  /** Conexión con OBS (obs-websocket, solo 127.0.0.1). `pass` = contraseña cifrada con la protección de Windows (safeStorage). */
  obs: z
    .object({
      enabled: z.boolean().default(false),
      port: z.number().int().min(1024).max(65535).default(4455),
      pass: z.string().max(2000).default('')
    })
    .prefault({}),
  /** EXTERNAL PROJECTION: la letra para OBS, vMix, Streamlabs… (src/shared/external.ts). Apagada por defecto. */
  external: z
    .object({
      enabled: z.boolean().default(false),
      network: z.enum(['local', 'lan']).default('local'),
      port: z.number().int().min(1024).max(65535).default(8766),
      key: z.string().regex(/^[a-z0-9]{0,32}$/).default(''),
      style: z.enum(['band', 'frame', 'mirror']).default('band'),
      bg: z.enum(['transparent', 'color', 'media']).default('color'),
      bgColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#0b1a3a'),
      bgMediaId: z.string().max(64).default(''),
      bgOpacity: z.number().min(0).max(1).default(0.92),
      height: z.number().min(10).max(100).default(26),
      position: z.enum(['bottom', 'top']).default('bottom'),
      frame: z.enum(['none', 'box', 'lines', 'top', 'bottom']).default('none'),
      frameColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#d8b25a'),
      frameWidth: z.number().int().min(1).max(30).default(4),
      frameRadius: z.number().int().min(0).max(80).default(0),
      margin: z.number().int().min(0).max(300).default(0),
      font: z.string().trim().min(1).max(80).default('Arial'),
      size: z.number().int().min(20).max(120).default(46),
      color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#ffffff'),
      bold: z.boolean().default(false),
      effect: z.enum(['none', 'shadow', 'outline', 'shadowStrong', 'outlineThick', 'outlineShadow', 'glow']).default('none'),
      refPos: z.enum(['below', 'right', 'inline']).default('below'),
      verseNumbers: z.boolean().default(true),
      mirrorBg: z.boolean().default(true),
      show: z.object({ bible: z.boolean().default(true), song: z.boolean().default(true), text: z.boolean().default(true), alert: z.boolean().default(true) }).prefault({})
    })
    .prefault({}),
  /** Asistente de voz (SION, SHALOM o EDÉN). Desactivado por defecto; todo local. */
  sion: z
    .object({
      enabled: z.boolean().default(false),
      /** Escuchar «Oye …» (si no, solo con el botón). */
      wake: z.boolean().default(true),
      button: z.boolean().default(true),
      assistant: z.enum(['sion', 'shalom', 'eden']).default('sion'),
      /** Modo avanzado (cerebro local con IA). Apagado por defecto; apagado = el cerebro no existe (0 MB). */
      advanced: z.boolean().default(false),
      /** Humor del modo avanzado: sin bromas, sutil (por defecto) o algo más. */
      humor: z.enum(['none', 'subtle', 'more']).default('subtle'),
      /** Oídos mejorados (Whisper): en los dos modos; ACTIVADOS por defecto (petición del usuario). Sin descargar, siguen los de siempre. */
      ears: z.boolean().default(true),
      /** Voz natural (Piper) en los dos modos; ACTIVADA por defecto. Sin descargar, habla la voz de Windows. */
      natural: z.boolean().default(true),
      /** Modo silencioso (botón SILENCIAR SION): hace las cosas pero no habla; responde por escrito. */
      silent: z.boolean().default(false),
      /** Avisos hablados del directo: temporizador a 10 s, vídeo que acaba, cámara desconectada. */
      alerts: z.boolean().default(true),
      /** Favoritos por voz: nombre → fondo («pon el fondo de siempre»). Los avisos se guardan en la biblioteca de alertas. */
      favorites: z.array(z.object({ name: z.string().trim().min(1).max(80), kind: z.literal('background'), mediaId: z.string().min(1).max(64) })).max(30).default([]),
      /** Recordatorios amables antes del culto (opcionales, apagados): hora de cada culto por día y antelación. */
      reminders: z
        .object({
          on: z.boolean().default(false),
          lead: z.number().int().min(5).max(120).default(30),
          times: z.array(z.object({ day: z.number().int().min(0).max(6), time: z.string().regex(/^\d{1,2}:\d{2}$/) })).max(14).default([{ day: 0, time: '11:00' }])
        })
        .prefault({}),
      /** Dispositivos elegidos (id del navegador + nombre para reencontrarlo si cambia el id). Vacío = sin elegir. */
      micId: z.string().max(300).default(''),
      micLabel: z.string().max(300).default(''),
      outId: z.string().max(300).default(''),
      outLabel: z.string().max(300).default(''),
      volume: z.number().min(0).max(1).default(0.9),
      rate: z.number().min(0.6).max(1.6).default(1),
      /** 1 = muy tolerante … 5 = muy exigente al reconocer «Oye …». */
      sensitivity: z.number().int().min(1).max(5).default(3),
      size: z.number().int().min(160).max(400).default(280),
      /** Intensidad del tinte de pantalla y la línea del borde (0,3 suave – 1,6 fuerte; 1 = normal). */
      tint: z.number().min(0.3).max(1.6).default(1),
      /** Texto de lo que dice junto a la esfera (por defecto sí); sin él solo se ve el estado: Escuchando…, Pensando…, Respondiendo… */
      showText: z.boolean().default(true),
      position: z.enum(['bc', 'br', 'bl', 'c', 'tr', 'free']).default('bc'),
    /** centro de la esfera en % de la ventana (posición «free», colocada arrastrando) */
    posX: z.number().min(0).max(100).default(50),
    posY: z.number().min(0).max(100).default(70)
    })
    .prefault({})
})

const patch = z.record(z.string(), z.unknown())
const num = (max: number) => z.number().int().min(1).max(max)
export const BibleRefSchema = z.object({ book: num(90), chapter: num(200), from: num(255), to: num(255) })
const markKind = z.enum(['recent', 'favorite'])

const FitSchema = z.enum(['contain', 'fill', 'cover'])
const FeedConfigSchema = z.object({
  videoDeviceId: z.string().max(400).nullable(),
  videoLabel: z.string().max(300),
  audioDeviceId: z.string().max(400).nullable(),
  audioLabel: z.string().max(300),
  width: z.number().int().min(16).max(8192).nullable(),
  height: z.number().int().min(16).max(8192).nullable(),
  fps: z.number().min(1).max(240).nullable(),
  aspect: z.enum(['auto', '16:9', '4:3']),
  fit: FitSchema.optional(),
  volume: z.number().min(0).max(1),
  muted: z.boolean(),
  // miniatura fija sacada de la cámara (JPEG pequeño)
  thumb: z.string().max(300_000).regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/).optional()
})
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/)
const TimerConfigSchema = z.object({
  kind: z.enum(['countdown', 'until', 'countup', 'clock']),
  seconds: z.number().int().min(1).max(24 * 3600),
  until: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  style: z.enum(['simple', 'ring', 'dial', 'bar', 'flip', 'led', 'dots']),
  font: z.string().min(1).max(80),
  color: hex,
  textColor: hex,
  title: z.string().max(120),
  end: z.enum(['zero', 'text', 'negative']),
  endText: z.string().max(120),
  anim: z.enum(['none', 'pulse', 'glow', 'slide']),
  showSeconds: z.boolean(),
  bg: hex.nullable()
})
const AlertConfigSchema = z.object({
  text: z.string().trim().min(1, 'Escribe el texto de la alerta').max(300),
  mode: z.enum(['scroll', 'fixed']),
  pos: z.enum(['top', 'bottom']),
  color: hex,
  bg: hex,
  size: z.enum(['small', 'medium', 'large']),
  repeat: z.number().int().min(1).max(20),
  seconds: z.number().int().min(3).max(600)
})
const AlertRunSchema = AlertConfigSchema.extend({ run: z.string().min(1).max(80), startedAt: z.number() })
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)
export const ClockConfigSchema = z.object({
  kind: z.enum(['time', 'until']),
  until: hhmm,
  pos: z.enum(['tl', 'tr', 'bl', 'br']),
  size: z.enum(['small', 'medium', 'large']),
  seconds: z.boolean()
})
const TemplateConfigSchema = z.object({
  font: z.string().trim().min(1).max(80),
  variant: z.enum(['sombra', 'contorno', 'limpio', 'franja']),
  max: z.number().int().min(60).max(200),
  pos: z.enum(['top', 'center', 'bottom']),
  color: hex,
  upper: z.boolean()
})
const BgSchema = z.object({ mediaId: id, kind: z.enum(['image', 'video']), live: z.string().regex(LIVE_SPEC).optional(), fit: FitSchema.optional() })
const SlideSchema = z.object({
  id: text(80),
  label: text(80).optional(),
  text: text(20_000),
  parts: z.array(z.object({ number: text(20), text: text(5000) })).max(20).optional(),
  footer: text(400).optional(),
  abbrev: text(40).optional(),
  background: z.object({ mediaId: id, kind: z.enum(['image', 'video']), live: z.string().regex(LIVE_SPEC).optional(), fit: FitSchema.optional() }).nullable().optional(),
  media: z.object({ mediaId: id, kind: z.enum(['image', 'video']), live: z.string().regex(LIVE_SPEC).optional(), loop: z.boolean().optional(), thumbAt: z.number().min(0).optional(), fit: FitSchema.optional() }).optional(),
  feed: FeedConfigSchema.extend({ feedId: id }).optional(),
  timer: TimerConfigSchema.optional(),
  pres: z.object({ id, n: z.number().int().min(1).max(9999) }).optional(),
  motion: z.array(MotionMarkSchema).max(40).optional(),
  format: z.array(FormatMarkSchema).max(200).optional(),
  box: SlideBoxSchema.optional()
})
export const OutputStateSchema = z.object({
  mode: z.enum(['show', 'black', 'white', 'logo', 'clear']),
  presentation: z
    .object({
      key: text(200),
      title: text(300),
      style: z.enum(['song', 'bible', 'media', 'timer']),
      font: text(80),
      copyright: text(1000).optional(),
      slides: z.array(SlideSchema).max(2000),
      background: z.object({ mediaId: id, kind: z.enum(['image', 'video']), live: z.string().regex(LIVE_SPEC).optional(), fit: FitSchema.optional() }).nullable().optional(),
      look: z.object({ variant: z.enum(['sombra', 'contorno', 'limpio', 'franja']), max: z.number().min(40).max(240), refScale: z.number().min(0.4).max(1), pos: z.enum(['top', 'center', 'bottom']).optional(), color: hex.optional(), upper: z.boolean().optional() }).optional()
    })
    .nullable(),
  index: z.number().int().min(0),
  backgrounds: z.object({ song: BgSchema.nullable(), bible: BgSchema.nullable(), timer: BgSchema.nullable().optional(), logo: BgSchema.nullable().optional() }).optional(),
  transitionMs: z.number().int().min(0).max(3000).optional(),
  motion: MotionConfigSchema.optional(),
  video: z.object({ paused: z.boolean(), volume: z.number().min(0).max(1), loop: z.boolean(), restart: z.number().int().min(0), at: z.number().min(0).optional() }).optional(),
  timer: z.object({ startedAt: z.number(), pausedAt: z.number().nullable() }).optional(),
  alert: AlertRunSchema.nullable().optional(),
  clock: ClockConfigSchema.nullable().optional()
})

/** Argumentos de cada canal (tupla). */
export const ipcSchemas = {
  'app:info': z.tuple([]),
  'app:openDataFolder': z.tuple([]),
  'app:quit': z.tuple([]),
  'app:toggleFullscreen': z.tuple([]),
  'app:toggleDevTools': z.tuple([]),
  'app:reload': z.tuple([]),
  'app:logError': z.tuple([text(20_000)]),
  'db:status': z.tuple([]),
  'backup:now': z.tuple([]),
  'backup:list': z.tuple([]),
  'settings:get': z.tuple([]),
  'settings:update': z.tuple([patch]),
  'displays:list': z.tuple([]),
  'songs:list': z.tuple([SongQuerySchema]),
  'songs:get': z.tuple([id]),
  'songs:create': z.tuple([SongInputSchema]),
  'songs:update': z.tuple([id, SongInputSchema.partial()]),
  'songs:remove': z.tuple([id]),
  'songs:setFavorite': z.tuple([id, z.boolean()]),
  'services:current': z.tuple([]),
  'services:list': z.tuple([]),
  'services:create': z.tuple([z.string().trim().min(1).max(200)]),
  'services:open': z.tuple([id]),
  'services:rename': z.tuple([id, z.string().trim().min(1).max(200)]),
  'services:duplicate': z.tuple([id]),
  'services:remove': z.tuple([id]),
  'services:addItem': z.tuple([id, ServiceItemInputSchema, z.number().int().min(0).optional()]),
  'services:removeItem': z.tuple([id]),
  'services:moveItem': z.tuple([id, z.number().int().min(0)]),
  'services:duplicateItem': z.tuple([id]),
  'services:updateItem': z.tuple([id, z.object({ title: z.string().trim().min(1).max(300).optional(), data: z.record(z.string(), z.unknown()).optional() })]),
  'services:setItems': z.tuple([id, z.array(ServiceItemInputSchema.extend({ id: id.optional() })).max(500)]),
  'output:restart': z.tuple([]),
  'services:export': z.tuple([id]),
  'services:import': z.tuple([]),
  'songs:importText': z.tuple([]),
  'trash:list': z.tuple([]),
  'trash:restore': z.tuple([id]),
  'trash:purge': z.tuple([id]),
  'templates:list': z.tuple([]),
  'templates:save': z.tuple([TemplateConfigSchema.extend({ name: z.string().trim().min(1).max(200) }), id.optional()]),
  'templates:remove': z.tuple([id]),
  'bibles:list': z.tuple([]),
  'bibles:import': z.tuple([]),
  'bibles:remove': z.tuple([id]),
  'bibles:books': z.tuple([id]),
  'bibles:chapter': z.tuple([id, num(90), num(200)]),
  'bibles:book': z.tuple([id, num(90)]),
  'bibles:passage': z.tuple([id, BibleRefSchema]),
  'bibles:search': z.tuple([id, text(300), z.enum(['auto', 'ref', 'words']).optional()]),
  'bibles:marks': z.tuple([markKind]),
  'bibles:addMark': z.tuple([markKind, BibleRefSchema, text(200)]),
  'bibles:removeMark': z.tuple([id]),
  'output:open': z.tuple([]),
  'output:close': z.tuple([]),
  'output:status': z.tuple([]),
  'output:update': z.tuple([OutputStateSchema]),
  'output:get': z.tuple([]),
  'media:list': z.tuple([z.enum(['image', 'video']).optional(), z.enum(['media', 'backgrounds']).optional()]),
  'media:add': z.tuple([z.enum(['image', 'video', 'any']), z.enum(['media', 'backgrounds']).optional(), id.nullable().optional()]),
  'media:addPaths': z.tuple([z.array(z.string().min(1).max(1000)).max(200), z.enum(['image', 'video', 'any']), z.enum(['media', 'backgrounds']), id.nullable().optional()]),
  'media:folders': z.tuple([z.enum(['backgrounds', 'image', 'video', 'feeds', 'timers'])]),
  'media:folderSave': z.tuple([z.enum(['backgrounds', 'image', 'video', 'feeds', 'timers']), z.string().trim().min(1).max(100), id.optional(), id.nullable().optional()]),
  'media:folderMove': z.tuple([id, id.nullable()]),
  'media:folderRemove': z.tuple([id]),
  'media:move': z.tuple([z.array(id).min(1).max(500), z.enum(['media', 'backgrounds', 'feeds', 'timers']), id.nullable()]),
  'media:remove': z.tuple([id, z.enum(['media', 'backgrounds']).optional()]),
  'media:setLibrary': z.tuple([id, z.enum(['media', 'backgrounds']), z.boolean()]),
  'feeds:list': z.tuple([]),
  'feeds:save': z.tuple([FeedConfigSchema.extend({ name: z.string().trim().min(1).max(200) }), id.optional()]),
  'feeds:remove': z.tuple([id]),
  'timers:list': z.tuple([]),
  'timers:save': z.tuple([TimerConfigSchema.extend({ name: z.string().trim().min(1).max(200) }), id.optional()]),
  'timers:remove': z.tuple([id]),
  'alerts:list': z.tuple([]),
  'alerts:save': z.tuple([AlertConfigSchema.extend({ name: z.string().trim().min(1).max(200) }), id.optional()]),
  'alerts:remove': z.tuple([id]),
  'presentations:list': z.tuple([]),
  'presentations:import': z.tuple([]),
  'presentations:rename': z.tuple([id, z.string().trim().min(1).max(200)]),
  'presentations:remove': z.tuple([id]),
  'media:update': z.tuple([id, z.object({ name: z.string().trim().min(1).max(200).optional(), thumbAt: z.number().min(0).max(86_400).nullable().optional(), fit: FitSchema.nullable().optional() })]),
  'media:setLoop': z.tuple([id, z.boolean()]),
  'check:run': z.tuple([]),
  'songs:spelling': z.tuple([z.string().max(100_000)]),
  'monitor:get': z.tuple([]),
  'perf:report': z.tuple([z.number().int().min(0).max(1e9), z.number().int().min(0).max(1e9)]),
  'remote:status': z.tuple([]),
  'remote:setEnabled': z.tuple([z.boolean()]),
  'obs:status': z.tuple([]),
  /** Guarda la contraseña de OBS (cifrada). Vacía = quitarla. Nunca se devuelve a la ventana. */
  'obs:setPassword': z.tuple([z.string().max(200)]),
  'obs:do': z.tuple([
    z.discriminatedUnion('type', [
      z.object({ type: z.literal('scenes') }),
      z.object({ type: z.literal('setScene'), name: z.string().min(1).max(300) }),
      z.object({ type: z.literal('transitions') }),
      z.object({ type: z.literal('setTransition'), name: z.string().min(1).max(300).optional(), ms: z.number().int().min(50).max(20000).optional() }),
      z.object({ type: z.literal('record'), on: z.boolean() }),
      z.object({ type: z.literal('stream'), on: z.boolean() })
    ])
  ]),
  'remote:newPin': z.tuple([]),
  'remote:setPort': z.tuple([z.number().int().min(1024).max(65535)]),
  'remote:kick': z.tuple([z.string().min(1).max(64)]),
  'remote:perms': z.tuple([z.string().min(1).max(64), z.object({ project: z.boolean(), navigate: z.boolean(), media: z.boolean() })]),
  'remote:state': z.tuple([z.record(z.string(), z.unknown())]),
  'remote:askReply': z.tuple([z.string().uuid(), z.string().max(2000)]),
  'remote:layout': z.tuple([z.record(z.string(), z.boolean())]),
  'external:status': z.tuple([]),
  'external:newKey': z.tuple([]),
  'sion:voices': z.tuple([]),
  'sion:speak': z.tuple([z.string().trim().min(1).max(400), z.string().max(40), z.number().min(0.6).max(1.6)]),
  'sion:stop': z.tuple([]),
  'sion:engine': z.tuple([
    z.discriminatedUnion('cmd', [
      z.object({ cmd: z.literal('start'), micId: z.string().max(300), micLabel: z.string().max(300), wake: z.boolean(), sensitivity: z.number().int().min(1).max(5) }),
      z.object({ cmd: z.literal('configure'), wake: z.boolean(), sensitivity: z.number().int().min(1).max(5) }),
      z.object({ cmd: z.literal('vocab'), words: z.array(z.string().min(1).max(40)).max(6000) }),
      z.object({ cmd: z.enum(['listen', 'mute', 'resume', 'cancel', 'stop']) })
    ])
  ]),
  'sion:brain': z.tuple([]),
  'sion:brainDownload': z.tuple([]),
  /** conversación con el cerebro: mensajes (formato chat) y herramientas permitidas; el cerebro solo PIDE herramientas */
  'sion:brainChat': z.tuple([
    z.array(z.looseObject({ role: z.enum(['system', 'user', 'assistant', 'tool']), content: z.string().max(20000).nullable().optional() })).min(1).max(80),
    z.array(z.looseObject({ type: z.literal('function') })).max(40),
    z.number().int().min(16).max(2000).optional(),
    /** creatividad (0,25 órdenes y servicio; más alta en explicaciones con humor, para que no repita las mismas bromas) */
    z.number().min(0).max(1.2).optional()
  ]),
  'sion:brainStop': z.tuple([]),
  'sion:ears': z.tuple([]),
  'sion:natural': z.tuple([]),
  'sion:naturalDownload': z.tuple([]),
  'sion:float': z.tuple([
    z.object({
      status: z.enum(['off', 'idle', 'waking', 'listening', 'processing', 'executing', 'speaking', 'error']),
      text: z.string().max(600),
      level: z.number().min(0).max(1),
      voice: z.number().min(0).max(4).nullable(),
      assistant: z.string().max(20),
      size: z.number().min(60).max(800),
      position: z.string().max(10),
      posX: z.number().min(0).max(100),
      posY: z.number().min(0).max(100),
      tint: z.number().min(0.3).max(1.6),
      focused: z.boolean()
    })
  ]),
  'sion:earsDownload': z.tuple([]),
  'sion:memList': z.tuple([]),
  'sion:memAdd': z.tuple([z.string().trim().min(1).max(300)]),
  'sion:memRemove': z.tuple([z.string().min(1).max(64)]),
  'update:status': z.tuple([]),
  'update:check': z.tuple([]),
  'shop:open': z.tuple([]),
  'update:download': z.tuple([]),
  'update:cancel': z.tuple([]),
  'update:install': z.tuple([]),
  'update:history': z.tuple([]),
  'update:rollbackInfo': z.tuple([]),
  'update:rollback': z.tuple([z.boolean()]),
  'update:report': z.tuple([]),
  'backup:restoreInfo': z.tuple([z.string().min(1).max(200)]),
  'backup:restore': z.tuple([z.string().min(1).max(200)])
} satisfies Record<InvokeChannel, z.ZodTuple>

export type IpcArgs<C extends InvokeChannel> = z.input<(typeof ipcSchemas)[C]>

export interface IpcResults {
  'app:info': AppInfo
  'app:openDataFolder': void
  'app:quit': void
  'app:toggleFullscreen': boolean
  'app:toggleDevTools': void
  'app:reload': void
  'app:logError': void
  'db:status': DbStatus
  'backup:now': BackupInfo
  'backup:list': BackupInfo[]
  'settings:get': Settings
  'settings:update': Settings
  'displays:list': DisplayInfo[]
  'songs:list': SongSummary[]
  'songs:get': Song
  'songs:create': Song
  'songs:update': Song
  'songs:remove': void
  'songs:setFavorite': void
  'services:current': ServiceWithItems
  'services:list': Service[]
  'services:create': ServiceWithItems
  'services:open': ServiceWithItems
  'services:rename': ServiceWithItems
  'services:duplicate': ServiceWithItems
  'services:remove': ServiceWithItems
  'services:addItem': ServiceWithItems
  'services:removeItem': ServiceWithItems
  'services:moveItem': ServiceWithItems
  'services:duplicateItem': ServiceWithItems
  'services:updateItem': ServiceWithItems
  'services:setItems': ServiceWithItems
  'output:restart': OutputStatus
  'services:export': string | null
  'services:import': { service: ServiceWithItems; warnings: string[] } | null
  'songs:importText': { added: number; skipped: string[] } | null
  'trash:list': TrashItem[]
  'trash:restore': { kind: 'song' | 'service'; id: string }
  'trash:purge': void
  'templates:list': TextTemplate[]
  'templates:save': TextTemplate
  'templates:remove': void
  'bibles:list': BibleInfo[]
  'bibles:import': BibleImportResult | null
  'bibles:remove': void
  'bibles:books': BibleBook[]
  'bibles:chapter': BibleVerse[]
  'bibles:book': BibleVerse[]
  'bibles:passage': BiblePassage
  'bibles:search': BibleSearchResult
  'bibles:marks': BibleMark[]
  'bibles:addMark': void
  'bibles:removeMark': void
  'output:open': OutputStatus
  'output:close': OutputStatus
  'output:status': OutputStatus
  'output:update': void
  'output:get': OutputState
  'media:list': MediaItem[]
  'media:add': MediaItem[]
  'media:addPaths': MediaItem[]
  'media:folders': import('./types').MediaFolder[]
  'media:folderSave': import('./types').MediaFolder
  'media:folderRemove': void
  'media:folderMove': void
  'media:move': number
  'media:remove': void
  'media:setLibrary': MediaItem | null
  'media:update': MediaItem
  'feeds:list': Feed[]
  'feeds:save': Feed
  'feeds:remove': void
  'timers:list': Timer[]
  'timers:save': Timer
  'timers:remove': void
  'alerts:list': Alert[]
  'alerts:save': Alert
  'alerts:remove': void
  'presentations:list': PresentationFile[]
  'presentations:import': PresentationFile[]
  'presentations:rename': PresentationFile
  'presentations:remove': void
  'media:setLoop': MediaItem
  'check:run': Omit<CheckReport, 'ranAt'>
  'songs:spelling': import('./check').Misspelling[]
  'monitor:get': MonitorSnapshot
  'perf:report': void
  'remote:status': RemoteStatus
  'remote:setEnabled': RemoteStatus
  'obs:status': ObsStatus
  'obs:setPassword': ObsStatus
  'obs:do': ObsResult
  'remote:newPin': RemoteStatus
  'remote:setPort': RemoteStatus
  'remote:kick': void
  'remote:perms': void
  'remote:state': void
  'remote:askReply': void
  'remote:layout': RemoteStatus
  'external:status': ExternalStatus
  'external:newKey': ExternalStatus
  'sion:voices': string[]
  'sion:speak': { wav: string; voice: string; pitch?: number }
  'sion:stop': void
  'sion:engine': void
  'sion:brain': BrainStatus
  'sion:brainDownload': void
  'sion:brainChat': { message: unknown; speed: number | null }
  'sion:brainStop': void
  'sion:ears': EarsStatus
  'sion:natural': VoiceStatus
  'sion:naturalDownload': void
  'sion:float': void
  'sion:earsDownload': void
  'sion:memList': { id: string; text: string; at: string }[]
  'sion:memAdd': { id: string; text: string; at: string }[]
  'sion:memRemove': { id: string; text: string; at: string }[]
  'update:status': UpdateStatus
  'update:check': UpdateStatus
  'shop:open': void
  'update:download': UpdateStatus
  'update:cancel': void
  'update:install': void
  'update:history': UpdateHistoryEntry[]
  'update:rollbackInfo': RollbackInfo
  'update:rollback': void
  'update:report': string | null
  'backup:restoreInfo': { songs: number; services: number; createdAt: string }
  'backup:restore': void
}
