import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openDatabase, type Database } from '@database/index'
import { DEFAULT_TIMER } from '@shared/timer'

let d: Database
beforeEach(() => {
  const dir = mkdtempSync(join(tmpdir(), 'gf-fold-'))
  d = openDatabase(join(dir, 'g.db'), join(dir, 'b'))
})
afterEach(() => d.db.close())

describe('Carpetas dentro de carpetas', () => {
  it('crear dentro, mover sin bucles y borrar sube lo de dentro un nivel', () => {
    const m = d.media
    const a = m.saveFolder('video', 'Bodas')
    const b = m.saveFolder('video', '2026', undefined, a.id)
    const c = m.saveFolder('video', 'Junio', undefined, b.id)
    expect(b.parentId).toBe(a.id)
    expect(() => m.saveFolder('image', 'x', undefined, a.id)).toThrow() // la de otro sitio no vale
    expect(() => m.moveFolder(a.id, c.id)).toThrow(/sí misma/) // dentro de una suya: no
    m.moveFolder(c.id, null)
    expect(m.folders('video').find((f) => f.id === c.id)!.parentId).toBeNull()
    m.moveFolder(c.id, b.id)
    const [v] = m.add(['C:/v/boda.mp4'], 'media', c.id)
    expect(v.folderMedia).toBe(c.id)
    m.removeFolder(b.id) // «Junio» y lo suyo pasan a «Bodas»
    expect(m.folders('video').find((f) => f.id === c.id)!.parentId).toBe(a.id)
    m.removeFolder(c.id) // el vídeo sube a «Bodas»
    expect(m.get(v.id)!.folderMedia).toBe(a.id)
  })

  it('Fuentes y Temporizadores también tienen carpetas', () => {
    const t = d.timers.save({ ...DEFAULT_TIMER, name: 'Cuenta atrás' })
    expect(t.folder).toBeNull()
    const f = d.media.saveFolder('timers', 'Culto')
    expect(d.media.move([t.id], 'timers', f.id)).toBe(1)
    expect(d.timers.get(t.id).folder).toBe(f.id)
    // editar el temporizador no lo saca de su carpeta
    d.timers.save({ ...d.timers.get(t.id), name: 'Cuenta atrás 5 min' }, t.id)
    expect(d.timers.get(t.id).folder).toBe(f.id)
    expect(d.media.move([t.id], 'feeds', f.id)).toBe(0) // carpeta de otra biblioteca
    d.media.removeFolder(f.id)
    expect(d.timers.get(t.id).folder).toBeNull()
    const feed = d.feeds.save({ videoDeviceId: null, videoLabel: '', audioDeviceId: null, audioLabel: '', width: null, height: null, fps: null, aspect: 'auto', volume: 1, muted: false, name: 'Cámara' })
    const ff = d.media.saveFolder('feeds', 'Escenario')
    d.media.move([feed.id], 'feeds', ff.id)
    expect(d.feeds.get(feed.id).folder).toBe(ff.id)
  })
})
