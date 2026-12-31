import { request } from 'node:http'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { RemoteServer, newPin } from '../../src/main/remote/server'
import { DEFAULT_LAYOUT, isLocalAddress, layoutFor, LAYOUT_PRESETS, permFor, type RemoteLayout } from '../../src/shared/remote'
import type { SundayAction, SundayState } from '../../src/shared/sunday'

const PORT = 18000 + Math.floor(Math.random() * 2000)
const PIN = '482915'
const actions: SundayAction[] = []
let ready = true
let layout: RemoteLayout = { ...DEFAULT_LAYOUT }

const dir = mkdtempSync(join(tmpdir(), 'gf-remote-'))
mkdirSync(join(dir, 'assets'))
writeFileSync(join(dir, 'remote.html'), '<!doctype html><title>x</title>')
writeFileSync(join(dir, 'assets', 'app.js'), 'console.log(1)')
writeFileSync(join(dir, 'secreto.txt'), 'no')

const quiet = { info() {}, warn() {}, error() {} }
const asked: string[] = []
const server = new RemoteServer({ log: quiet, rendererDir: dir, onAction: (a) => (ready ? (actions.push(a), true) : false), onAsk: async (t) => (ready ? (asked.push(t), 'Hecho: ' + t) : null), onStatus() {}, getPin: () => PIN, getPort: () => PORT, getLayout: () => layout })

interface Res { status: number; body: string; json: Record<string, unknown>; cookie?: string }
function call(method: string, path: string, opt: { body?: unknown; cookie?: string; host?: string; origin?: string | null } = {}): Promise<Res> {
  return new Promise((resolve, reject) => {
    const data = opt.body === undefined ? undefined : JSON.stringify(opt.body)
    const headers: Record<string, string> = { Host: opt.host ?? `127.0.0.1:${PORT}` }
    if (data) headers['Content-Type'] = 'application/json'
    if (opt.cookie) headers.Cookie = opt.cookie
    if (method === 'POST' && opt.origin !== null) headers.Origin = opt.origin ?? `http://127.0.0.1:${PORT}`
    const req = request({ host: '127.0.0.1', port: PORT, method, path, headers }, (res) => {
      let body = ''
      res.on('data', (c) => (body += c))
      res.on('end', () => {
        let json = {}
        try { json = JSON.parse(body) } catch { /* html */ }
        const sc = res.headers['set-cookie']?.[0]
        resolve({ status: res.statusCode ?? 0, body, json, cookie: sc ? sc.split(';')[0] : undefined })
      })
    })
    req.on('error', reject)
    if (data) req.write(data)
    req.end()
  })
}

/** Abre el flujo de eventos y devuelve los eventos que llegan. */
function events(cookie: string): { got: Array<{ event: string; data: unknown }>; close(): void } {
  const got: Array<{ event: string; data: unknown }> = []
  const req = request({ host: '127.0.0.1', port: PORT, path: '/api/events', headers: { Host: `127.0.0.1:${PORT}`, Cookie: cookie } }, (res) => {
    let buf = ''
    res.on('data', (c) => {
      buf += c
      let i
      while ((i = buf.indexOf('\n\n')) >= 0) {
        const block = buf.slice(0, i)
        buf = buf.slice(i + 2)
        const ev = /^event: (.+)$/m.exec(block)?.[1]
        const data = /^data: (.+)$/m.exec(block)?.[1]
        if (ev && data) got.push({ event: ev, data: JSON.parse(data) })
      }
    })
  })
  req.on('error', () => {})
  req.end()
  return { got, close: () => req.destroy() }
}
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))
async function until(f: () => boolean): Promise<void> {
  for (let i = 0; i < 100 && !f(); i++) await wait(20)
  expect(f()).toBe(true)
}
const login = async (name = 'Ana'): Promise<string> => {
  const r = await call('POST', '/api/login', { body: { pin: PIN, name } })
  expect(r.status).toBe(200)
  return r.cookie!
}

beforeAll(async () => {
  await server.start()
  expect(server.running).toBe(true)
})
afterAll(async () => {
  await server.stop()
})

describe('GOD\'S FAM SUNDAY: reglas puras', () => {
  it('solo acepta direcciones de la red local', () => {
    for (const ip of ['192.168.1.20', '10.0.0.5', '172.16.3.1', '172.31.255.1', '127.0.0.1', '::1', '::ffff:192.168.0.7', 'fe80::1', 'fd12::3']) expect(isLocalAddress(ip)).toBe(true)
    for (const ip of ['8.8.8.8', '172.32.0.1', '100.64.0.1', '2001:db8::1', '', 'abc']) expect(isLocalAddress(ip)).toBe(false)
  })
  it('cada orden pide su permiso y el PIN tiene 6 cifras', () => {
    expect(permFor({ type: 'next' })).toBe('project')
    expect(permFor({ type: 'selectItem', itemId: 'x' })).toBe('navigate')
    expect(permFor({ type: 'videoVolume', volume: 1 })).toBe('media')
    for (let i = 0; i < 50; i++) expect(newPin()).toMatch(/^\d{6}$/)
  })
})

describe('GOD\'S FAM SUNDAY: servidor local', () => {
  it('sirve la página y sus archivos, y nada más del disco', async () => {
    expect((await call('GET', '/')).status).toBe(200)
    expect((await call('GET', '/assets/app.js')).status).toBe(200)
    expect((await call('GET', '/secreto.txt')).status).toBe(404)
    expect((await call('GET', '/assets/..%2Fsecreto.txt')).status).toBe(404)
    expect((await call('GET', '/assets/../secreto.txt')).status).toBe(404)
    const r = await call('GET', '/')
    expect(r.status).toBe(200)
  })

  it('rechaza un nombre de equipo que no es este ordenador (DNS rebinding) y órdenes de otra web', async () => {
    expect((await call('GET', '/', { host: 'evil.example:' + PORT })).status).toBe(421)
    expect((await call('POST', '/api/login', { body: { pin: PIN }, origin: 'http://evil.example' })).status).toBe(403)
    expect((await call('POST', '/api/login', { body: { pin: PIN }, origin: null })).status).toBe(403)
  })

  it('sin sesión no se puede hacer nada', async () => {
    expect((await call('GET', '/api/me')).status).toBe(401)
    expect((await call('POST', '/api/action', { body: { id: 'abcdefgh1', action: { type: 'next' } } })).status).toBe(401)
    expect((await call('POST', '/api/action', { body: { id: 'abcdefgh1', action: { type: 'next' } }, cookie: 'gf_s=' + 'a'.repeat(64) })).status).toBe(401)
  })

  it('PIN incorrecto: avisa, y tras 5 intentos bloquea esa dirección un rato', async () => {
    const r1 = await call('POST', '/api/login', { body: { pin: '000000' } })
    expect(r1.status).toBe(401)
    expect(r1.json.left).toBe(4)
    for (let i = 0; i < 3; i++) await call('POST', '/api/login', { body: { pin: '111111' } })
    const r5 = await call('POST', '/api/login', { body: { pin: '222222' } })
    expect(r5.json.wait).toBeGreaterThan(0)
    // bloqueado: ni con el PIN bueno
    const blocked = await call('POST', '/api/login', { body: { pin: PIN } })
    expect(blocked.status).toBe(429)
    // (se desbloquea para seguir probando)
    ;(server as unknown as { fails: Map<string, unknown> }).fails.clear()
  })

  it('con el PIN bueno: sesión, estado en tiempo real, órdenes sin duplicados y permisos', async () => {
    const cookie = await login('Tableta púlpito')
    expect(cookie).toMatch(/^gf_s=[a-f0-9]{64}$/)
    const me = await call('GET', '/api/me', { cookie })
    expect(me.json.name).toBe('Tableta púlpito')

    const sse = events(cookie)
    await until(() => sse.got.some((e) => e.event === 'me'))
    server.setState({ mode: 'show', liveItemId: 'x' } as unknown as SundayState)
    await until(() => sse.got.some((e) => e.event === 'state'))

    actions.length = 0
    const order = { id: 'orden-0001', action: { type: 'next' } }
    expect((await call('POST', '/api/action', { body: order, cookie })).status).toBe(200)
    // la misma orden reenviada (reconexión) no se repite
    const again = await call('POST', '/api/action', { body: order, cookie })
    expect(again.json.repeated).toBe(true)
    expect(actions).toEqual([{ type: 'next' }])
    // fuera de la lista cerrada: rechazada
    expect((await call('POST', '/api/action', { body: { id: 'orden-0002', action: { type: 'borrarTodo' } }, cookie })).status).toBe(400)
    expect((await call('POST', '/api/action', { body: { action: { type: 'next' } }, cookie })).status).toBe(400)

    // sin permiso de proyección
    const dev = server.status(true).devices.find((d) => d.name === 'Tableta púlpito')!
    expect(dev.connected).toBe(true)
    server.setPerms(dev.id, { project: false, navigate: true, media: true })
    expect((await call('POST', '/api/action', { body: { id: 'orden-0003', action: { type: 'goLive' } }, cookie })).status).toBe(403)
    expect((await call('POST', '/api/action', { body: { id: 'orden-0004', action: { type: 'prepareNext' } }, cookie })).status).toBe(200)
    await until(() => sse.got.filter((e) => e.event === 'me').length >= 2)

    // si el programa no está listo, se dice (y no cuenta como hecha)
    ready = false
    expect((await call('POST', '/api/action', { body: { id: 'orden-0005', action: { type: 'prepareNext' } }, cookie })).status).toBe(503)
    ready = true

    // el ordenador lo desconecta: recibe «bye» y la sesión deja de valer
    server.kick(dev.id)
    await until(() => sse.got.some((e) => e.event === 'bye'))
    expect((await call('GET', '/api/me', { cookie })).status).toBe(401)
    sse.close()
  })

  it('orden escrita para el asistente (S.I.O.N. en el mismo PC): una sola vez, con sesión y permiso', async () => {
    expect((await call('POST', '/api/ask', { body: { id: 'pide-0001', text: 'proyecta Juan 3:16' } })).status).toBe(401)
    const cookie = await login('S.I.O.N.')
    expect((await call('POST', '/api/ask', { body: { id: 'pide-0001', text: 'proyecta Juan 3:16' }, cookie, origin: 'http://otra.web' })).status).toBe(403)
    asked.length = 0
    const r = await call('POST', '/api/ask', { body: { id: 'pide-0001', text: '  proyecta Juan 3:16\n' }, cookie })
    expect(r.status).toBe(200)
    expect(r.json.say).toBe('Hecho: proyecta Juan 3:16')
    expect((await call('POST', '/api/ask', { body: { id: 'pide-0001', text: 'proyecta Juan 3:16' }, cookie })).json.repeated).toBe(true)
    expect(asked).toEqual(['proyecta Juan 3:16'])
    expect((await call('POST', '/api/ask', { body: { id: 'pide-0002', text: '   ' }, cookie })).status).toBe(400)
    expect((await call('POST', '/api/ask', { body: { text: 'hola' }, cookie })).status).toBe(400)
    await call('POST', '/api/ask', { body: { id: 'pide-0003', text: 'x'.repeat(500) }, cookie })
    expect(asked[1]).toHaveLength(300)
    const dev = server.status(true).devices.find((d) => d.name === 'S.I.O.N.')!
    server.setPerms(dev.id, { project: false, navigate: true, media: true })
    expect((await call('POST', '/api/ask', { body: { id: 'pide-0004', text: 'pon negro' }, cookie })).status).toBe(403)
    server.kick(dev.id)
  })

  it('lo que se quita del móvil no se ve y tampoco se acepta', async () => {
    expect(layoutFor({ type: 'mode', mode: 'white' })).toBe('white')
    expect(layoutFor({ type: 'next' })).toBe('arrows')
    const solo = LAYOUT_PRESETS.find((p) => p.id === 'pasar')!.layout
    expect(solo.arrows && solo.live && !solo.service && !solo.white).toBe(true)
    const cookie = await login('Móvil del pastor')
    const sse = events(cookie)
    await until(() => sse.got.some((e) => e.event === 'me'))
    layout = { ...DEFAULT_LAYOUT, white: false }
    server.layoutChanged()
    await until(() => sse.got.some((e) => e.event === 'me' && (e.data as { layout: RemoteLayout }).layout.white === false))
    expect((await call('POST', '/api/action', { body: { id: 'capa-0001', action: { type: 'mode', mode: 'white' } }, cookie })).status).toBe(403)
    expect((await call('POST', '/api/action', { body: { id: 'capa-0002', action: { type: 'mode', mode: 'black' } }, cookie })).status).toBe(200)
    layout = { ...DEFAULT_LAYOUT }
    server.kickAll()
    sse.close()
  })

  it('varios dispositivos a la vez reciben el mismo estado', async () => {
    const a = events(await login('Móvil A'))
    const b = events(await login('Móvil B'))
    await until(() => a.got.length > 0 && b.got.length > 0)
    server.setState({ mode: 'black' } as unknown as SundayState)
    await until(() => a.got.some((e) => e.event === 'state' && (e.data as SundayState).mode === 'black'))
    await until(() => b.got.some((e) => e.event === 'state' && (e.data as SundayState).mode === 'black'))
    server.kickAll()
    await until(() => a.got.some((e) => e.event === 'bye') && b.got.some((e) => e.event === 'bye'))
    expect(server.status(true).devices).toHaveLength(0)
    a.close()
    b.close()
  })

  it('cuerpos enormes o rotos no tumban el servidor', async () => {
    const big = await call('POST', '/api/login', { body: { pin: PIN, name: 'x'.repeat(10_000) } }).catch(() => ({ status: 0 }))
    expect([0, 401]).toContain(big.status)
    const ok = await call('GET', '/')
    expect(ok.status).toBe(200)
    ;(server as unknown as { fails: Map<string, unknown> }).fails.clear()
  })

  it('al apagarlo deja de escuchar y se puede volver a encender', async () => {
    await server.stop()
    expect(server.running).toBe(false)
    await expect(call('GET', '/')).rejects.toThrow()
    await server.start()
    expect((await call('GET', '/')).status).toBe(200)
  })
})
