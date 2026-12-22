import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { openDatabase } from '../../src/database'
import { DEFAULT_TEMPLATE } from '../../src/database/repositories/templates'
import { applyTemplate, textPresentation } from '../../src/shared/slides'
import { buildServiceExport, importServiceFile, importSongTexts, writeServiceExport } from '../../src/main/transfer'

const tmp = mkdtempSync(join(tmpdir(), 'gf-v030-'))
afterAll(() => rmSync(tmp, { recursive: true, force: true }))

describe('diapositiva de texto y plantillas', () => {
  it('cada bloque separado por una línea en blanco es una diapositiva', () => {
    const p = textPresentation('k', 'Avisos', 'Bienvenidos\n\n\nMiércoles 19:00\noración\n\n', 'Tahoma')
    expect(p.slides.map((s) => s.text)).toEqual(['Bienvenidos', 'Miércoles 19:00\noración'])
    expect(p.style).toBe('song')
  })
  it('la plantilla cambia letra, aspecto, color y mayúsculas', () => {
    const p = applyTemplate(textPresentation('k', 'T', 'Hola', 'Tahoma'), { ...DEFAULT_TEMPLATE, font: 'Arial', variant: 'franja', max: 90, pos: 'bottom', color: '#ffe08a', upper: true })
    expect(p.font).toBe('Arial')
    expect(p.look).toMatchObject({ variant: 'franja', max: 90, pos: 'bottom', color: '#ffe08a', upper: true })
    // el blanco normal no se guarda como color propio
    expect(applyTemplate(p, DEFAULT_TEMPLATE).look?.color).toBeUndefined()
    expect(applyTemplate(p, null)).toBe(p)
  })
  it('quitar una plantilla deja las canciones con la general', () => {
    const d = openDatabase(':memory:', '')
    const t = d.templates.save({ ...DEFAULT_TEMPLATE, name: 'Himnos' })
    const s = d.songs.create({ title: 'Santo', lyrics: 'Santo, santo', templateId: t.id })
    expect(d.songs.get(s.id).templateId).toBe(t.id)
    d.templates.remove(t.id)
    expect(d.songs.get(s.id).templateId).toBeNull()
  })
})

describe('papelera', () => {
  it('una canción borrada se recupera igual, con su id', () => {
    const d = openDatabase(':memory:', '')
    const s = d.songs.create({ title: 'Cuán grande es Él', lyrics: 'Señor mi Dios', tags: ['himno'], order: 'Verso 1' })
    d.trash.trashSong(s.id)
    expect(() => d.songs.get(s.id)).toThrow()
    const [t] = d.trash.list()
    expect(t).toMatchObject({ kind: 'song', title: 'Cuán grande es Él' })
    d.trash.restore(t.id)
    expect(d.songs.get(s.id)).toMatchObject({ title: 'Cuán grande es Él', lyrics: 'Señor mi Dios', tags: ['himno'], order: 'Verso 1' })
    expect(d.trash.list()).toEqual([])
  })
  it('un servicio borrado vuelve con todos sus elementos', () => {
    const d = openDatabase(':memory:', '')
    const sv = d.services.create('Domingo')
    d.services.addItem(sv.id, { kind: 'text', title: 'Avisos', data: { text: 'Hola' } })
    d.services.addItem(sv.id, { kind: 'text', title: 'Oración', data: { text: 'Oremos' } })
    d.trash.trashService(sv.id)
    expect(() => d.services.get(sv.id)).toThrow()
    d.trash.restore(d.trash.list()[0].id)
    expect(d.services.get(sv.id).items.map((i) => i.title)).toEqual(['Avisos', 'Oración'])
  })
  it('borrar para siempre', () => {
    const d = openDatabase(':memory:', '')
    const s = d.songs.create({ title: 'X', lyrics: 'x' })
    d.trash.trashSong(s.id)
    d.trash.purge(d.trash.list()[0].id)
    expect(d.trash.list()).toEqual([])
  })
})

describe('deshacer en el servicio (setItems)', () => {
  it('vuelve a poner la lista tal cual, con los mismos ids', () => {
    const d = openDatabase(':memory:', '')
    const sv = d.services.create('Domingo')
    d.services.addItem(sv.id, { kind: 'text', title: 'A', data: { text: 'a' } })
    const two = d.services.addItem(sv.id, { kind: 'text', title: 'B', data: { text: 'b' } })
    const before = two.items.map(({ id, kind, refId, title, data }) => ({ id, kind, refId, title, data }))
    d.services.removeItem(two.items[0].id)
    const back = d.services.setItems(sv.id, before)
    expect(back.items.map((i) => [i.id, i.title])).toEqual(before.map((i) => [i.id, i.title]))
    const edited = d.services.updateItem(back.items[1].id, { title: 'B2', data: { text: 'bb' } })
    expect(edited.items[1]).toMatchObject({ title: 'B2', data: { text: 'bb' } })
  })
})

describe('exportar e importar servicios', () => {
  it('lleva canciones, plantillas, textos y presentaciones a otro ordenador', () => {
    const presA = join(tmp, 'presA')
    const a = openDatabase(':memory:', '')
    const tpl = a.templates.save({ ...DEFAULT_TEMPLATE, name: 'Jóvenes', color: '#ffe08a' })
    const song = a.songs.create({ title: 'Way Maker', lyrics: 'Aquí estás', templateId: tpl.id })
    const pid = a.presentations.newId()
    mkdirSync(join(presA, pid), { recursive: true })
    writeFileSync(join(presA, pid, '001.png'), Buffer.from([137, 80, 78, 71]))
    a.presentations.add({ id: pid, name: 'Misiones', source: 'pdf', fileName: 'misiones.pdf', slides: 1, ratio: 16 / 9 })
    const sv = a.services.create('Culto')
    a.services.addItem(sv.id, { kind: 'song', refId: song.id, title: song.title })
    a.services.addItem(sv.id, { kind: 'text', title: 'Avisos', data: { text: 'Hola', templateId: tpl.id } })
    a.services.addItem(sv.id, { kind: 'presentation', refId: pid, title: 'Misiones' })
    a.services.addItem(sv.id, { kind: 'image', refId: 'no-existe', title: 'foto' })
    const file = join(tmp, 'culto.gfservicio')
    writeServiceExport(file, buildServiceExport(a, sv.id, '0.3.0', presA))

    const presB = join(tmp, 'presB')
    const b = openDatabase(':memory:', '')
    b.songs.create({ title: 'Way Maker', lyrics: 'otra letra distinta' })
    const r = importServiceFile(b, file, presB)
    expect(r.service.name).toBe('Culto (importado)')
    expect(r.service.items.map((i) => i.kind)).toEqual(['song', 'text', 'presentation'])
    const imported = b.songs.get(r.service.items[0].refId!)
    expect(imported.title).toBe('Way Maker (importada)')
    expect(imported.lyrics).toBe('Aquí estás')
    const t2 = b.templates.list()
    expect(t2.map((t) => t.name)).toEqual(['Jóvenes'])
    expect(imported.templateId).toBe(t2[0].id)
    expect(r.service.items[1].data.templateId).toBe(t2[0].id)
    const p2 = r.service.items[2].refId!
    expect(existsSync(join(presB, p2, '001.png'))).toBe(true)
    expect(b.presentations.get(p2).slides).toBe(1)
    // importar otra vez no duplica la canción idéntica
    const again = importServiceFile(b, file, presB)
    expect(again.service.items[0].refId).toBe(imported.id)
  })
  it('rechaza archivos que no son servicios', () => {
    const f = join(tmp, 'malo.gfservicio')
    writeFileSync(f, '{"hola":1}')
    expect(() => importServiceFile(openDatabase(':memory:', ''), f, tmp)).toThrow(/no es un servicio/)
  })
  it('canciones desde .txt (también en ANSI)', () => {
    const d = openDatabase(':memory:', '')
    const u = join(tmp, 'Cuán grande.txt')
    writeFileSync(u, '\uFEFFVerso 1\r\nSeñor mi Dios\r\n\r\nCoro\r\nCuán grande es Él')
    const ansi = join(tmp, 'Canción ANSI.txt')
    writeFileSync(ansi, Buffer.from([0x43, 0x61, 0x6e, 0x63, 0x69, 0xf3, 0x6e])) // «Canción» en Windows-1252
    const r = importSongTexts(d, [u, ansi, join(tmp, 'no-existe.txt')])
    expect(r.added).toBe(2)
    expect(r.skipped).toHaveLength(1)
    const songs = d.songs.list({})
    const s = d.songs.get(songs.find((x) => x.title === 'Cuán grande')!.id)
    expect(s.lyrics).toBe('Verso 1\nSeñor mi Dios\n\nCoro\nCuán grande es Él')
    expect(d.songs.get(songs.find((x) => x.title === 'Canción ANSI')!.id).lyrics).toBe('Canción')
    expect(readFileSync(u).length).toBeGreaterThan(0)
  })
})
