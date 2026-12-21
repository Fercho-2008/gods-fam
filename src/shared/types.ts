/** Tipos de dominio compartidos por proceso principal, preload y renderer. */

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
  | 'images'
  | 'videos'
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

export interface Settings {
  outputs: {
    projectionDisplayId: number | null
    stageDisplayId: number | null
  }
  service: { currentServiceId: string | null }
  autosave: { intervalSec: number }
  backups: { onStartup: boolean; keep: number }
  updates: { checkOnStartup: boolean }
  projection: { songFont: string; bibleFont: string }
  ui: { thumbSize: number }
}

/** Respuesta uniforme de IPC: el renderer nunca recibe excepciones crudas. */
export type IpcResult<T> = { ok: true; data: T } | { ok: false; error: string }
