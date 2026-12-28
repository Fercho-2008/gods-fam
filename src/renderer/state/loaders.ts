/** Convierte canciones, pasajes y elementos del servicio en presentaciones listas para proyectar. */
import { biblePresentation, timerPresentation, feedPresentation, mediaPresentation, presentationSlides, songPresentation, lookOf, textPresentation, applyTemplate, withCredits } from '@shared/slides'
import type { BibleRef, Presentation, ServiceItem, Settings, TemplateConfig } from '@shared/types'
import { api } from '../api'
import { mediaIndex, resolverFor } from './media'

export interface BibleItemData extends BibleRef {
  bibleId: string
}

/** Plantilla por id (null si no hay o ya no existe: entonces se usa la general). */
export async function templateById(id: string | null | undefined): Promise<TemplateConfig | null> {
  if (!id) return null
  return (await api('templates:list')).find((t) => t.id === id) ?? null
}

export async function songToPresentation(id: string, s: Settings | null): Promise<Presentation> {
  const [song, idx] = await Promise.all([api('songs:get', id), mediaIndex()])
  const p = songPresentation(song, s?.projection.songFont ?? 'Tahoma', resolverFor(idx), lookOf(s?.projection))
  return withCredits(applyTemplate(p, await templateById(song.templateId)), s?.songs.showCredits)
}

export async function bibleToPresentation(d: BibleItemData, s: Settings | null): Promise<Presentation> {
  const p = await api('bibles:passage', d.bibleId, { book: d.book, chapter: d.chapter, from: d.from, to: d.to })
  return biblePresentation(p, s?.projection.bibleVersesPerSlide ?? 1, s?.projection.bibleFont ?? 'Tahoma', lookOf(s?.projection), s?.projection.bibleNumbers !== false)
}

export function isBibleData(d: unknown): d is BibleItemData {
  const x = d as Partial<BibleItemData> | null
  return !!x && typeof x.bibleId === 'string' && [x.book, x.chapter, x.from, x.to].every((n) => typeof n === 'number')
}

/** null si el elemento todavía no se puede proyectar (vídeos, imágenes…). */
export async function itemToPresentation(item: ServiceItem, s: Settings | null): Promise<Presentation | null> {
  if (item.kind === 'song' && item.refId) return songToPresentation(item.refId, s)
  if (item.kind === 'bible' && isBibleData(item.data)) return bibleToPresentation(item.data, s)
  if (item.kind === 'timer' && item.refId) {
    const t = (await api('timers:list')).find((x) => x.id === item.refId)
    if (!t) throw new Error('el temporizador ya no existe')
    return timerPresentation(t)
  }
  if (item.kind === 'text') {
    const d = item.data as { text?: unknown; templateId?: unknown }
    const p = textPresentation(`text:${item.id}`, item.title, typeof d.text === 'string' ? d.text : '', s?.projection.songFont ?? 'Tahoma', lookOf(s?.projection))
    return applyTemplate(p, await templateById(typeof d.templateId === 'string' ? d.templateId : null))
  }
  if (item.kind === 'presentation' && item.refId) {
    const p = (await api('presentations:list')).find((x) => x.id === item.refId)
    if (!p) throw new Error('la presentación ya no existe')
    return presentationSlides(p)
  }
  if (item.kind === 'camera' && item.refId) {
    const f = (await api('feeds:list')).find((x) => x.id === item.refId)
    if (!f) throw new Error('la fuente ya no existe')
    return feedPresentation(f)
  }
  if ((item.kind === 'image' || item.kind === 'video') && item.refId) {
    const m = (await mediaIndex()).get(item.refId)
    if (!m) throw new Error('el archivo ya no está en la biblioteca de medios')
    return mediaPresentation(m)
  }
  return null
}
