import { describe, expect, it } from 'vitest'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openDatabase } from '../../src/database'

describe('carpetas de Fondos, Imágenes y Vídeos', () => {
  const dir = mkdtempSync(join(tmpdir(), 'gf-carpetas-'))
  const file = (n: string): string => {
    const p = join(dir, n)
    writeFileSync(p, 'x')
    return p
  }

  it('crea, renombra, mueve y borra sin perder archivos', () => {
    const d = openDatabase(':memory:', '')
    const [img, vid] = d.media.add([file('a.jpg'), file('b.mp4')], 'backgrounds')
    const bg = d.media.saveFolder('backgrounds', '  Navidad ')
    expect(bg.name).toBe('Navidad')
    expect(d.media.folders('backgrounds').map((f) => f.name)).toEqual(['Navidad'])
    expect(d.media.folders('image')).toEqual([])

    expect(d.media.move([img.id, vid.id], 'backgrounds', bg.id)).toBe(2)
    expect(d.media.get(img.id)!.folderBg).toBe(bg.id)
    expect(d.media.get(img.id)!.folderMedia).toBeNull()

    d.media.saveFolder('backgrounds', 'Navidad 2026', bg.id)
    expect(d.media.folders('backgrounds')[0].name).toBe('Navidad 2026')
    expect(() => d.media.saveFolder('backgrounds', '   ')).toThrow()

    // borrar la carpeta no quita nada de la biblioteca
    d.media.removeFolder(bg.id)
    expect(d.media.folders('backgrounds')).toEqual([])
    expect(d.media.list(undefined, 'backgrounds').map((m) => m.folderBg)).toEqual([null, null])
  })

  it('en Medios la carpeta es de su tipo: una imagen no entra en una carpeta de vídeos', () => {
    const d = openDatabase(':memory:', '')
    const [img] = d.media.add([file('c.png')], 'media')
    const vids = d.media.saveFolder('video', 'Testimonios')
    const imgs = d.media.saveFolder('image', 'Anuncios')
    expect(d.media.move([img.id], 'media', vids.id)).toBe(0)
    expect(d.media.move([img.id], 'media', imgs.id)).toBe(1)
    expect(d.media.get(img.id)!.folderMedia).toBe(imgs.id)
    // una carpeta de Fondos no vale en Medios
    const bg = d.media.saveFolder('backgrounds', 'Fondos')
    expect(d.media.move([img.id], 'media', bg.id)).toBe(0)
    expect(() => d.media.move([img.id], 'media', 'no-existe')).toThrow()
  })

  it('añadir dentro de una carpeta y salir de la biblioteca la olvida', () => {
    const d = openDatabase(':memory:', '')
    const f = d.media.saveFolder('backgrounds', 'Pascua')
    const [m] = d.media.add([file('d.webp')], 'backgrounds', f.id)
    expect(m.folderBg).toBe(f.id)
    // también está en Medios: al quitarlo de Fondos pierde la carpeta de Fondos
    d.media.setLibrary(m.id, 'media', true)
    d.media.setLibrary(m.id, 'backgrounds', false)
    expect(d.media.get(m.id)!.folderBg).toBeNull()
    // al volver a Fondos no reaparece en la carpeta vieja
    d.media.add([m.path], 'backgrounds')
    expect(d.media.get(m.id)!.folderBg).toBeNull()
  })
})
