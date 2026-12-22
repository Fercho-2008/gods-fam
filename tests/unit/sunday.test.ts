import { describe, expect, it } from 'vitest'
import { nextItemId, presKind, SundayActionSchema, toSundayPres } from '../../src/shared/sunday'
import type { Presentation } from '../../src/shared/types'

const items = [
  { id: 'a', title: 'Uno', kind: 'song' as const },
  { id: 'b', title: 'Dos', kind: 'bible' as const },
  { id: 'c', title: 'Tres', kind: 'video' as const }
]

describe('GOD\'S FAM SUNDAY', () => {
  it('elemento siguiente del servicio', () => {
    expect(nextItemId(items, null)).toBe('a')
    expect(nextItemId(items, 'a')).toBe('b')
    expect(nextItemId(items, 'c')).toBeNull()
    expect(nextItemId(items, 'no-existe')).toBe('a')
    expect(nextItemId([], null)).toBeNull()
  })

  it('solo acepta las órdenes de la lista y con datos válidos', () => {
    expect(SundayActionSchema.safeParse({ type: 'next' }).success).toBe(true)
    expect(SundayActionSchema.safeParse({ type: 'mode', mode: 'black' }).success).toBe(true)
    expect(SundayActionSchema.safeParse({ type: 'videoVolume', volume: 0.5 }).success).toBe(true)
    // órdenes que no existen o con datos fuera de rango
    expect(SundayActionSchema.safeParse({ type: 'deleteSong', id: 'x' }).success).toBe(false)
    expect(SundayActionSchema.safeParse({ type: 'mode', mode: 'show' }).success).toBe(false)
    expect(SundayActionSchema.safeParse({ type: 'videoVolume', volume: 7 }).success).toBe(false)
    expect(SundayActionSchema.safeParse({ type: 'gotoLive', index: -1 }).success).toBe(false)
    expect(SundayActionSchema.safeParse({ type: 'selectItem', itemId: '' }).success).toBe(false)
    expect(SundayActionSchema.safeParse('next').success).toBe(false)
    expect(SundayActionSchema.safeParse(null).success).toBe(false)
  })

  it('convierte una presentación en la foto ligera de Sunday', () => {
    const p = { title: 'Canción', style: 'song', slides: [{ label: 'Verso 1', text: 'a\nb' }, { label: 'Coro', text: 'c' }] } as unknown as Presentation
    expect(toSundayPres(p, 1)).toEqual({ title: 'Canción', style: 'song', kind: 'text', index: 1, slides: [{ label: 'Verso 1', text: 'a\nb' }, { label: 'Coro', text: 'c' }] })
    expect(toSundayPres(null, 0)).toBeNull()
    const v = { title: 'Vídeo', style: 'media', slides: [{ text: '', media: { kind: 'video' } }] } as unknown as Presentation
    expect(presKind(v)).toBe('video')
  })
})
