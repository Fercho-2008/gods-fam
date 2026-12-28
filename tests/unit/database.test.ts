import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { openDatabase, type Database } from '@database/index'
import { Db } from '@database/db'
import { migrate, LATEST_VERSION } from '@database/migrations'
import { createBackup, listBackups, verifyBackup } from '@database/backup'
import { toFtsQuery } from '@database/repositories/songs'

let dir: string
let d: Database
const open = () => openDatabase(join(dir, 'data', 'godsfam.db'), join(dir, 'backups'))

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'gf-'))
  d = open()
})
afterEach(() => {
  d.db.close()
  rmSync(dir, { recursive: true, force: true })
})

describe('base de datos y migraciones', () => {
  it('crea el esquema en la última versión y pasa la comprobación de integridad', () => {
    expect(d.db.userVersion).toBe(LATEST_VERSION)
    expect(d.integrity.ok).toBe(true)
    expect(d.status().schemaVersion).toBe(LATEST_VERSION)
  })

  it('reabrir no vuelve a migrar y conserva los datos', () => {
    d.songs.create({ title: 'Persistente' })
    d.db.close()
    d = open()
    expect(d.applied).toEqual([])
    expect(d.songs.list().map((s) => s.title)).toEqual(['Persistente'])
  })

  it('rechaza una base de datos de una versión más nueva', () => {
    const db = new Db(':memory:')
    db.userVersion = 999
    expect(() => migrate(db)).toThrow(/más nueva/)
    db.close()
  })

  it('una migración que falla no deja cambios a medias', () => {
    const db = new Db(':memory:')
    expect(() =>
      migrate(db, [{ version: 1, name: 'rota', up: (x) => x.exec('CREATE TABLE a(x); CREATE TABLE a(x);') }])
    ).toThrow()
    expect(db.userVersion).toBe(0)
    expect(db.all("SELECT name FROM sqlite_master WHERE name = 'a'")).toHaveLength(0)
    db.close()
  })
})

describe('configuración', () => {
  it('devuelve valores por defecto y guarda cambios parciales', () => {
    const s = d.settings.get()
    expect(s.autosave.intervalSec).toBe(30)
    expect(s.outputs.projectionDisplayId).toBeNull()
    expect(s.projection).toEqual({ songFont: 'Tahoma', bibleFont: 'Tahoma', bibleVersesPerSlide: 1, bibleNumbers: true, bibleStyle: 'sombra', textMax: 110, refScale: 0.82, textPos: 'center', songBackgroundId: null, bibleBackgroundId: null,
        timerBackgroundId: null, logoId: null, transitionMs: 500 })
    expect(s.bible.currentId).toBeNull()
    const n = d.settings.update({ outputs: { projectionDisplayId: 2 } })
    expect(n.outputs.projectionDisplayId).toBe(2)
    expect(n.outputs.stageDisplayId).toBeNull()
    expect(d.settings.get().outputs.projectionDisplayId).toBe(2)
  })

  it('el Estilo Mac es el diseño por defecto, también para ajustes guardados antes (una sola vez)', () => {
    expect(d.settings.get().ui.look).toBe('mac')
    // ajustes de una versión anterior con «clásico» guardado → pasan a Mac
    d.db.run("UPDATE settings SET value = json_set(value, '$.ui.look', 'clasico', '$.ui.lookV', NULL) WHERE key = 'app'")
    d.db.run("UPDATE settings SET value = json_remove(value, '$.ui.lookV') WHERE key = 'app'")
    expect(d.settings.get().ui.look).toBe('mac')
    // si después el usuario elige otro, se respeta
    d.settings.update({ ui: { look: 'clasico' } })
    expect(d.settings.get().ui.look).toBe('clasico')
    d.settings.update({ ui: { look: 'mac' } })
  })

  it('rechaza valores inválidos sin estropear lo guardado', () => {
    expect(() => d.settings.update({ autosave: { intervalSec: 1 } })).toThrow()
    expect(d.settings.get().autosave.intervalSec).toBe(30)
  })
})

describe('canciones', () => {
  it('crea, lee, actualiza y elimina', () => {
    const s = d.songs.create({ title: '  Cuán grande es Él ', author: 'Tradicional', tags: ['adoración'] })
    expect(s.title).toBe('Cuán grande es Él')
    expect(d.songs.get(s.id).tags).toEqual(['adoración'])
    const u = d.songs.update(s.id, { lyrics: 'Señor mi Dios', favorite: true })
    expect(u.lyrics).toBe('Señor mi Dios')
    expect(u.favorite).toBe(true)
    expect(u.backgrounds).toEqual({ song: null, slides: {} })
    const b = d.songs.update(s.id, { backgrounds: { song: 'm1', slides: { '2': 'm2' } } })
    expect(d.songs.get(s.id).backgrounds).toEqual({ song: 'm1', slides: { '2': 'm2' } })
    expect(b.lyrics).toBe('Señor mi Dios')
    d.songs.remove(s.id)
    expect(() => d.songs.get(s.id)).toThrow()
  })

  it('busca sin importar acentos, mayúsculas ni palabras a medias', () => {
    d.songs.create({ title: 'Canción de alabanza', lyrics: 'Corazón agradecido' })
    d.songs.create({ title: 'Otra', author: 'José Pérez' })
    d.songs.create({ title: 'Nada que ver' })
    expect(d.songs.list({ q: 'cancion' }).map((s) => s.title)).toEqual(['Canción de alabanza'])
    expect(d.songs.list({ q: 'CORAZON agrad' }).map((s) => s.title)).toEqual(['Canción de alabanza'])
    expect(d.songs.list({ q: 'perez' }).map((s) => s.title)).toEqual(['Otra'])
    expect(d.songs.list({ q: '"; DROP TABLE songs; --' })).toEqual([])
    expect(d.songs.count()).toBe(3)
  })

  it('la búsqueda se actualiza al editar y al borrar', () => {
    const s = d.songs.create({ title: 'Primero' })
    d.songs.update(s.id, { title: 'Renombrada' })
    expect(d.songs.list({ q: 'primero' })).toHaveLength(0)
    expect(d.songs.list({ q: 'renombrada' })).toHaveLength(1)
    d.songs.remove(s.id)
    expect(d.songs.list({ q: 'renombrada' })).toHaveLength(0)
  })

  it('ordena alfabéticamente en español y filtra favoritos', () => {
    for (const t of ['Ñandú', 'Árbol', 'Bueno', 'Nube']) d.songs.create({ title: t, favorite: t === 'Nube' })
    expect(d.songs.list().map((s) => s.title)).toEqual(['Árbol', 'Bueno', 'Nube', 'Ñandú'])
    expect(d.songs.list({ favorites: true }).map((s) => s.title)).toEqual(['Nube'])
  })

  it('convierte la búsqueda en una consulta FTS segura', () => {
    expect(toFtsQuery('Dios es "bueno"*')).toBe('"Dios"* "es"* "bueno"*')
  })
})

describe('servicios', () => {
  it('añade, reordena, duplica y quita elementos manteniendo posiciones', () => {
    const s = d.services.create('Culto domingo')
    let r = d.services.addItem(s.id, { kind: 'song', title: 'A' })
    r = d.services.addItem(s.id, { kind: 'song', title: 'B' })
    r = d.services.addItem(s.id, { kind: 'text', title: 'C' }, 0)
    expect(r.items.map((i) => i.title)).toEqual(['C', 'A', 'B'])
    r = d.services.moveItem(r.items[0].id, 2)
    expect(r.items.map((i) => i.title)).toEqual(['A', 'B', 'C'])
    r = d.services.duplicateItem(r.items[0].id)
    expect(r.items.map((i) => i.title)).toEqual(['A', 'A', 'B', 'C'])
    r = d.services.removeItem(r.items[1].id)
    expect(r.items.map((i) => [i.title, i.position])).toEqual([['A', 0], ['B', 1], ['C', 2]])
  })

  it('duplica un servicio completo y al borrarlo se borran sus elementos', () => {
    const s = d.services.create('Original')
    d.services.addItem(s.id, { kind: 'song', title: 'X', data: { a: 1 } })
    const c = d.services.duplicate(s.id)
    expect(c.name).toBe('Original (copia)')
    expect(c.items[0].data).toEqual({ a: 1 })
    d.services.remove(c.id)
    expect(d.db.all('SELECT * FROM service_items WHERE service_id = ?', [c.id])).toHaveLength(0)
    expect(d.services.get(s.id).items).toHaveLength(1)
  })
})

describe('copias de seguridad', () => {
  it('crea copias válidas, las lista y conserva solo las N automáticas más recientes', () => {
    d.songs.create({ title: 'En la copia' })
    const bdir = join(dir, 'backups')
    for (let i = 0; i < 4; i++) createBackup(d.db, bdir, 'inicio', 2)
    createBackup(d.db, bdir, 'manual', 2)
    const list = listBackups(bdir)
    expect(list.filter((b) => b.reason.startsWith('inicio'))).toHaveLength(2)
    expect(list.filter((b) => b.reason === 'manual')).toHaveLength(1)
    const copy = new Db(list[0].path)
    expect(copy.quickCheck().ok).toBe(true)
    expect(copy.all('SELECT title FROM songs')).toEqual([{ title: 'En la copia' }])
    copy.close()
  })

  it('nunca borra las copias previas a una migración (R1) y verifica cada copia (R2)', () => {
    const bdir = join(dir, 'backups-r1')
    createBackup(d.db, bdir, 'pre-migracion-v1', 2)
    for (let i = 0; i < 12; i++) createBackup(d.db, bdir, 'inicio', 2)
    const list = listBackups(bdir)
    expect(list.filter((b) => b.reason === 'pre-migracion-v1')).toHaveLength(1)
    expect(list.filter((b) => b.reason === 'inicio')).toHaveLength(2)
    expect(verifyBackup(list[0].path).ok).toBe(true)
    expect(verifyBackup(join(bdir, 'no-existe.db')).ok).toBe(false)
  })
})
