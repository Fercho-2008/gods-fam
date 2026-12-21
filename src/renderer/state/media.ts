/** Biblioteca de medios en el renderer: lista compartida, fondo actual y acciones. */
import { useEffect, useState } from 'react'
import type { MediaItem, MediaKind } from '@shared/types'
import { api } from '../api'
import { emit, listen } from '../utils/events'
import { projection } from './projection'

export const mediaUrl = (m: { id: string }): string => `gfmedia://${m.id}/`

export function useMedia(kind?: MediaKind): { items: MediaItem[]; reload(): void } {
  const [items, setItems] = useState<MediaItem[]>([])
  const reload = (): void => void api('media:list', kind).then(setItems).catch(() => setItems([]))
  useEffect(() => {
    reload()
    return listen('media-changed', reload)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind])
  return { items, reload }
}

export const mediaChanged = (): void => emit('media-changed')

/** Pone (o quita) el fondo de la proyección y lo recuerda para la próxima vez. */
export async function applyBackground(m: MediaItem | null, save: (patch: Record<string, unknown>) => Promise<void>): Promise<void> {
  projection.setBackground(m ? { mediaId: m.id, kind: m.kind } : null)
  await save({ projection: { backgroundId: m?.id ?? null } })
}

/** Al arrancar: recupera el fondo guardado en la configuración. */
export async function restoreBackground(id: string | null): Promise<void> {
  if (!id) return
  const m = (await api('media:list')).find((x) => x.id === id)
  if (m) projection.setBackground({ mediaId: m.id, kind: m.kind })
}
