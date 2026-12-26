import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { request } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { openDatabase, type Database } from '@database/index'
import { allowedMedia, EXTERNAL_PRESETS, externalUrl, externalView, refText } from '../../src/shared/external'
import { ExternalProjection } from '../../src/main/external/server'
import type { OutputState, Presentation } from '../../src/shared/types'

const ALL = { show: { bible: true, song: true, text: true, alert: true } }
const bible: Presentation = {
  key: 'bible:RVR60:42:19:41', title: 'Lucas 19:41', style: 'bible', font: 'Tahoma',
  slides: [{ id: 'a', text: 'Y cuando llegó cerca de la ciudad, al verla, lloró sobre ella,', parts: [{ number: '41', text: 'Y cuando llegó cerca de la ciudad, al verla, lloró sobre ella,' }], footer: 'Lucas 19:41', abbrev: 'RVR' }]
}
const song: Presentation = { key: 'song:1', title: 'Sublime gracia', style: 'song', font: 'Tahoma', slides: [{ id: 's', text: 'Sublime gracia del Señor' }] }
const show = (p: Presentation | null, extra: Partial<OutputState> = {}): OutputState => ({ mode: 'show', presentation: p, index: 0, ...extra })

describe('External Projection: qué sale (va sola)', () => {
  it('versículos y canciones salen con su cita', () => {
    const v = externalView(show(bible), ALL)
    expect(v.slide?.kind).toBe('bible')
    expect(v.slide && refText(v.slide)).toBe('Lucas 19:41 (RVR)')
    expect(externalView(show(song), ALL).slide?.text).toBe('Sublime gracia del Señor')
  })
  it('con Negro, Logo o Limpiar no sale nada', () => {
    for (const mode of ['black', 'logo', 'clear'] as const) expect(externalView(show(bible, { mode }), ALL).slide).toBeNull()
  })
  it('temporizadores, vídeos, imágenes, cámaras y presentaciones nunca salen', () => {
    const media: Presentation = { key: 'media:1', title: 'v', style: 'media', font: 'Arial', slides: [{ id: 'm', text: '', media: { mediaId: 'x', kind: 'video' } }] }
    const timer: Presentation = { key: 'timer:1', title: 't', style: 'timer', font: 'Arial', slides: [{ id: 't', text: '05:00' }] }
    const feed: Presentation = { key: 'camera:1', title: 'c', style: 'song', font: 'Arial', slides: [{ id: 'f', text: 'Cámara', feed: { videoId: '', videoLabel: '', audioId: '', audioLabel: '' } as never }] }
    for (const p of [media, timer, feed]) expect(externalView(show(p), ALL).slide).toBeNull()
  })
  it('se puede quitar cada tipo y las alertas salen aunque no haya texto', () => {
    expect(externalView(show(song), { show: { ...ALL.show, song: false } }).slide).toBeNull()
    const alert = { text: 'El coche 1234 tiene las luces encendidas', mode: 'scroll', pos: 'bottom', color: '#fff', bg: '#b30d0c', size: 'medium', repeat: 2, seconds: 15, run: 'r', startedAt: 0 } as const
    expect(externalView(show(null, { alert }), ALL).alert?.text).toMatch(/coche/)
  })
  it('solo se pueden pedir los fondos que se ven (nada más de la biblioteca)', () => {
    const v = externalView(show({ ...bible, background: { mediaId: 'fondo1', kind: 'image' } }), ALL)
    expect([...allowedMedia(v, { style: 'mirror', bg: 'color', bgMediaId: 'marco' })]).toEqual(['fondo1'])
    expect([...allowedMedia(v, { style: 'frame', bg: 'media', bgMediaId: 'marco' })]).toEqual(['marco'])
    expect([...allowedMedia(v, { style: 'band', bg: 'color', bgMediaId: 'marco' })]).toEqual([])
    // «igual que la proyección» sin fondo: no se sirve ningún fondo
    expect([...allowedMedia(v, { style: 'mirror', bg: 'color', bgMediaId: 'marco', mirrorBg: false })]).toEqual([])
  })
  it('enlace fijo en este ordenador; con clave desde otro', () => {
    expect(externalUrl({ network: 'local', port: 8766, key: '' })).toBe('http://127.0.0.1:8766/')
    expect(externalUrl({ network: 'lan', port: 8766, key: 'abc' }, '192.168.1.20')).toBe('http://192.168.1.20:8766/?k=abc')
    expect(EXTERNAL_PRESETS.map((p) => p.id)).toEqual(['band', 'frame', 'mirror'])
  })
})

// ------------------------------------------------------------------------------------------ servidor
let dir: string
let d: Database
let ex: ExternalProjection
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'gf-ext-'))
  d = openDatabase(join(dir, 'data', 'godsfam.db'), join(dir, 'backups'))
  mkdirSync(join(dir, 'renderer', 'assets'), { recursive: true })
  writeFileSync(join(dir, 'renderer', 'external.html'), '<!doctype html><title>x</title>')
  ex = new ExternalProjection({ data: d, log: { info() {}, warn() {}, error() {} }, rendererDir: join(dir, 'renderer') })
})
afterEach(async () => {
  await ex.stop()
  d.db.close()
  rmSync(dir, { recursive: true, force: true })
})

function get(port: number, path: string, host = `127.0.0.1:${port}`, method = 'GET'): Promise<{ code: number; body: string; type: string }> {
  return new Promise((ok, ko) => {
    const r = request({ host: '127.0.0.1', port, path, method, headers: { host } }, (res) => {
      if (String(res.headers['content-type']).startsWith('text/event-stream')) {
        let body = ''
        res.on('data', (c) => {
          body += c
          if (body.includes('event: view')) {
            res.destroy()
            ok({ code: res.statusCode ?? 0, body, type: 'sse' })
          }
        })
        return
      }
      let body = ''
      res.on('data', (c) => (body += c))
      res.on('end', () => ok({ code: res.statusCode ?? 0, body, type: String(res.headers['content-type']) }))
    })
    r.on('error', ko)
    r.end()
  })
}

describe('External Projection: servidor', () => {
  it('apagada por defecto; encendida sirve la página y el texto en directo; solo lectura', async () => {
    expect((await ex.apply()).running).toBe(false)
    const port = 20000 + Math.floor(Math.random() * 20000)
    d.settings.update({ external: { enabled: true, port } })
    const st = await ex.apply()
    expect(st.running).toBe(true)
    ex.setState(show(bible))
    expect((await get(port, '/')).code).toBe(200)
    const ev = await get(port, '/api/events')
    expect(ev.body).toMatch(/event: cfg/)
    expect(ev.body).toMatch(/lloró sobre ella/)
    const cfgLine = ev.body.split('\n').find((l) => l.startsWith('data: {"style"')) ?? ''
    expect(cfgLine).toMatch(/"style":"band"/)
    expect(JSON.parse(cfgLine.slice(6))).not.toHaveProperty('key') // la clave nunca va a la página
    expect((await get(port, '/', 'evil.example.com')).code).toBe(421)
    expect((await get(port, '/', undefined, 'POST')).code).toBe(405)
    expect((await get(port, '/api/media/otro')).code).toBe(404)
    expect((await get(port, '/assets/..%2Fexternal.html')).code).toBe(404)
  })
  it('en la red local crea una clave; apagar cierra el servidor', async () => {
    const port = 20000 + Math.floor(Math.random() * 20000)
    d.settings.update({ external: { enabled: true, port, network: 'lan' } })
    const st = await ex.apply()
    expect(st.key).toMatch(/^[a-z0-9]{16}$/)
    const k2 = (await ex.newKey()).key
    expect(k2).not.toBe(st.key)
    d.settings.update({ external: { enabled: false } })
    expect((await ex.apply()).running).toBe(false)
  })
})
