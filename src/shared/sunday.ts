/**
 * GOD'S FAM SUNDAY: lo que ve y puede hacer un voluntario, igual en el ordenador y en el control remoto.
 * El estado es una «foto» del motor de proyección (que vive en la ventana principal) y las órdenes son una lista cerrada:
 * el control remoto nunca ejecuta nada que no esté aquí.
 */
import { z } from 'zod'
import type { OutputMode, Presentation, ServiceItemKind } from './types'

export interface SundaySlide {
  label?: string
  text: string
}

export interface SundayPres {
  title: string
  style: Presentation['style']
  /** Imagen, vídeo, cámara o temporizador (sin texto que leer). */
  kind: 'text' | 'image' | 'video' | 'camera' | 'timer'
  slides: SundaySlide[]
  index: number
}

export interface SundayItem {
  id: string
  title: string
  kind: ServiceItemKind
}

export interface SundayState {
  service: { name: string; items: SundayItem[] } | null
  previewItemId: string | null
  liveItemId: string | null
  /** Elemento siguiente del servicio (tras el que está en directo o preparado). */
  nextItemId: string | null
  preview: SundayPres | null
  live: SundayPres | null
  mode: OutputMode
  projectionOpen: boolean
  video: { active: boolean; paused: boolean; volume: number }
  timer: { active: boolean; paused: boolean }
  /** Asistente de voz del ordenador (null = apagado): el móvil puede hablarle y ve lo que responde. */
  assistant?: { name: string; color: string; status: string; text: string } | null
}

/** Órdenes permitidas (se validan siempre, también las del propio ordenador). */
export const SundayActionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('next') }),
  z.object({ type: z.literal('prev') }),
  z.object({ type: z.literal('goLive') }),
  z.object({ type: z.literal('mode'), mode: z.enum(['black', 'white', 'logo', 'clear']) }),
  z.object({ type: z.literal('gotoLive'), index: z.number().int().min(0).max(5000) }),
  z.object({ type: z.literal('previewSlide'), index: z.number().int().min(0).max(5000) }),
  z.object({ type: z.literal('selectItem'), itemId: z.string().min(1).max(64) }),
  z.object({ type: z.literal('prepareNext') }),
  z.object({ type: z.literal('videoPlayPause') }),
  z.object({ type: z.literal('videoVolume'), volume: z.number().min(0).max(1) }),
  z.object({ type: z.literal('timerPlayPause') })
])
export type SundayAction = z.infer<typeof SundayActionSchema>

export function presKind(p: Presentation): SundayPres['kind'] {
  if (p.style === 'timer') return 'timer'
  if (p.style !== 'media') return 'text'
  const s = p.slides[0]
  return s?.feed ? 'camera' : s?.media?.kind === 'video' ? 'video' : 'image'
}

export function toSundayPres(p: Presentation | null, index: number): SundayPres | null {
  if (!p) return null
  return {
    title: p.title,
    style: p.style,
    kind: presKind(p),
    slides: p.slides.map((s) => ({ label: s.label ?? (p.style === 'bible' ? s.footer : undefined), text: s.text })),
    index
  }
}

/** Elemento siguiente del servicio tras `fromId` (o el primero si no hay ninguno). */
export function nextItemId(items: SundayItem[], fromId: string | null): string | null {
  if (!items.length) return null
  const i = fromId ? items.findIndex((x) => x.id === fromId) : -1
  return items[i + 1]?.id ?? null
}

export const MODE_LABEL: Record<Exclude<OutputMode, 'show'>, string> = { black: 'Negro', white: 'Blanco', logo: 'Logo', clear: 'Limpiar' }
