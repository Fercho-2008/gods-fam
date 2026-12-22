/**
 * GOD'S FAM SUNDAY en la ventana principal: convierte el estado real (servicio + motor de proyección) en la «foto»
 * de Sunday y ejecuta sus órdenes con las mismas funciones que los botones de Producción. No hay otro motor.
 */
import { nextItemId, SundayActionSchema, toSundayPres, type SundayAction, type SundayItem, type SundayState } from '@shared/sunday'
import type { ServiceWithItems } from '@shared/types'
import { projection, type ProjectionState } from './projection'

export function buildSundayState(service: ServiceWithItems | null, p: ProjectionState): SundayState {
  const items: SundayItem[] = service?.items.map((i) => ({ id: i.id, title: i.title, kind: i.kind })) ?? []
  const liveSlide = p.live?.slides[p.liveIndex]
  return {
    service: service ? { name: service.name, items } : null,
    previewItemId: p.previewItemId,
    liveItemId: p.liveItemId,
    nextItemId: nextItemId(items, p.liveItemId ?? p.previewItemId),
    preview: toSundayPres(p.preview, p.previewIndex),
    live: toSundayPres(p.live, p.liveIndex),
    mode: p.mode,
    projectionOpen: p.status.open,
    video: { active: liveSlide?.media?.kind === 'video', paused: p.video.paused, volume: p.video.volume },
    timer: { active: !!liveSlide?.timer && liveSlide.timer.kind !== 'clock', paused: !!p.timer.pausedAt }
  }
}

/** Ejecuta una orden de Sunday. Devuelve false si no se pudo (orden no válida o sin efecto posible). */
export function runSundayAction(raw: unknown, ctx: { service: ServiceWithItems | null; selectItem(id: string | null): void }): boolean {
  const parsed = SundayActionSchema.safeParse(raw)
  if (!parsed.success) return false
  const a: SundayAction = parsed.data
  const s = projection.get()
  switch (a.type) {
    case 'next':
      projection.next()
      return !!s.live
    case 'prev':
      projection.prev()
      return !!s.live
    case 'goLive':
      projection.goLive()
      return true
    case 'mode':
      projection.toggleMode(a.mode)
      return true
    case 'gotoLive':
      projection.goTo(a.index)
      return !!s.live
    case 'previewSlide':
      projection.selectPreview(a.index)
      return !!s.preview
    case 'selectItem':
      if (!ctx.service?.items.some((i) => i.id === a.itemId)) return false
      ctx.selectItem(a.itemId)
      return true
    case 'prepareNext': {
      const items = ctx.service?.items ?? []
      const id = nextItemId(items.map((i) => ({ id: i.id, title: i.title, kind: i.kind })), s.liveItemId ?? s.previewItemId)
      if (!id) return false
      ctx.selectItem(id)
      return true
    }
    case 'videoPlayPause':
      projection.videoPlayPause()
      return true
    case 'videoVolume':
      projection.videoVolume(a.volume)
      return true
    case 'timerPlayPause':
      projection.timerPlayPause()
      return true
  }
}
