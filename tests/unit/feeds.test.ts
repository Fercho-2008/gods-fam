import { describe, expect, it } from 'vitest'
import { openDatabase } from '../../src/database'
import { feedPresentation } from '../../src/shared/slides'

const base = { videoDeviceId: 'abc', videoLabel: 'OBS Virtual Camera', audioDeviceId: null, audioLabel: '', width: 1920, height: 1080, fps: 30, aspect: 'auto' as const, volume: 0.8, muted: false }

describe('fuentes en directo', () => {
  it('crear, editar, listar y quitar', () => {
    const d = openDatabase(':memory:', '')
    const f = d.feeds.save({ ...base, name: '  Cámara 1 ' })
    expect(f.name).toBe('Cámara 1')
    expect(f.videoLabel).toBe('OBS Virtual Camera')
    const g = d.feeds.save({ ...base, name: 'Púlpito', aspect: '4:3', muted: true }, f.id)
    expect(g.id).toBe(f.id)
    expect(g.aspect).toBe('4:3')
    expect(g.muted).toBe(true)
    expect(d.feeds.list().map((x) => x.name)).toEqual(['Púlpito'])
    expect(() => d.feeds.save({ ...base, name: '  ' })).toThrow()
    d.feeds.remove(f.id)
    expect(d.feeds.list()).toEqual([])
  })
  it('se proyecta como una diapositiva a pantalla completa', () => {
    const p = feedPresentation({ ...base, id: 'x1', name: 'Cámara', createdAt: '' })
    expect(p.style).toBe('media')
    expect(p.slides).toHaveLength(1)
    expect(p.slides[0].feed).toMatchObject({ feedId: 'x1', videoLabel: 'OBS Virtual Camera', volume: 0.8 })
  })
})
