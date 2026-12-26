/** Biblioteca de medios en el renderer: lista compartida, fondos por defecto y acciones. */
import { useEffect, useState } from 'react'
import type { Background, DefaultBackgrounds, FolderPlace, MediaFolder, MediaItem, MediaKind, MediaLib, Settings } from '@shared/types'
import { api } from '../api'
import { emit, listen } from '../utils/events'
import { projection } from './projection'

export const mediaUrl = (m: { id: string }): string => `gfmedia://${m.id}/`

/** A qué se aplica un fondo elegido. */
export type BgTarget = 'both' | 'song' | 'bible' | 'timer' | 'logo'
export const BG_TARGET_LABEL: Record<BgTarget, string> = { both: 'Canciones y Biblia', song: 'Solo canciones', bible: 'Solo Biblia', timer: 'Temporizadores', logo: 'Logo' }

// Copia en memoria de la biblioteca, para resolver los fondos de canciones y diapositivas sin preguntar cada vez.
let index: Map<string, MediaItem> | null = null
export async function mediaIndex(): Promise<Map<string, MediaItem>> {
  if (!index) index = new Map((await api('media:list')).map((m) => [m.id, m]))
  return index
}
export const toBackground = (m: MediaItem | undefined | null): Background | null =>
  m ? { mediaId: m.id, kind: m.kind, ...(m.fit ? { fit: m.fit } : {}), ...(m.online ? { live: m.online } : {}) } : null
export const resolverFor = (idx: Map<string, MediaItem>) => (id: string | null | undefined): Background | null =>
  id ? toBackground(idx.get(id)) : null

export function useMedia(kind?: MediaKind, lib?: MediaLib): { items: MediaItem[]; reload(): void } {
  const [items, setItems] = useState<MediaItem[]>([])
  const reload = (): void => void api('media:list', kind, lib).then(setItems).catch(() => setItems([]))
  useEffect(() => {
    reload()
    return listen('media-changed', reload)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, lib])
  return { items, reload }
}

/** Carpetas de Fondos o de Medios → Imágenes / Vídeos. */
export function useFolders(place: FolderPlace): { folders: MediaFolder[]; reload(): void } {
  const [folders, setFolders] = useState<MediaFolder[]>([])
  const reload = (): void => void api('media:folders', place).then(setFolders).catch(() => setFolders([]))
  useEffect(() => {
    reload()
    return listen('media-changed', reload)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [place])
  return { folders, reload }
}

export const mediaChanged = (): void => {
  index = null
  emit('media-changed')
}

/** Pone (o quita) el fondo por defecto de canciones, de la Biblia o de ambos, y lo recuerda. */
export async function applyBackground(m: MediaItem | null, target: BgTarget, save: (patch: Record<string, unknown>) => Promise<void>): Promise<void> {
  const bg = toBackground(m)
  const patch: Partial<DefaultBackgrounds> = {}
  const saved: Record<string, string | null> = {}
  // el logo cambia enseguida también en la pantalla (solo se ve al pulsar «Logo»)
  if (target === 'logo') {
    projection.setLogo(bg)
    await save({ projection: { logoId: m?.id ?? null } })
    return
  }
  if (target === 'timer') {
    patch.timer = bg
    saved.timerBackgroundId = m?.id ?? null
  }
  if (target === 'both' || target === 'song') {
    patch.song = bg
    saved.songBackgroundId = m?.id ?? null
  }
  if (target === 'both' || target === 'bible') {
    patch.bible = bg
    saved.bibleBackgroundId = m?.id ?? null
  }
  projection.setBackgrounds(patch)
  await save({ projection: saved })
}

/** Al arrancar: recupera los fondos guardados en la configuración. */
export async function restoreBackgrounds(s: Settings | null): Promise<void> {
  if (!s) return
  const r = resolverFor(await mediaIndex())
  projection.setBackgrounds({ song: r(s.projection.songBackgroundId), bible: r(s.projection.bibleBackgroundId), timer: r(s.projection.timerBackgroundId), logo: r(s.projection.logoId) }, true)
}
