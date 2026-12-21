/**
 * Contrato IPC: esquemas de validación (los aplica el proceso principal)
 * y tipos de resultado (los usa el renderer).
 */
import { z } from 'zod'
import type { InvokeChannel } from './channels'
import type {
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
  favorite: z.boolean().optional()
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
  'song', 'bible', 'text', 'image', 'video', 'presentation', 'alert', 'camera'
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
      stageDisplayId: z.number().int().nullable().default(null)
    })
    .prefault({}),
  service: z.object({ currentServiceId: id.nullable().default(null) }).prefault({}),
  autosave: z.object({ intervalSec: z.number().int().min(5).max(600).default(30) }).prefault({}),
  backups: z
    .object({
      onStartup: z.boolean().default(true),
      keep: z.number().int().min(1).max(100).default(10)
    })
    .prefault({}),
  updates: z.object({ checkOnStartup: z.boolean().default(false) }).prefault({}),
  /** Texto proyectado: Tahoma por defecto para canciones y versículos. */
  projection: z
    .object({
      songFont: z.string().trim().min(1).max(80).default('Tahoma'),
      bibleFont: z.string().trim().min(1).max(80).default('Tahoma')
    })
    .prefault({}),
  ui: z.object({ thumbSize: z.number().int().min(80).max(320).default(140) }).prefault({})
})

const patch = z.record(z.string(), z.unknown())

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
  'services:duplicateItem': z.tuple([id])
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
}
