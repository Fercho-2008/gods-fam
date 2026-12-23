import { createHash, generateKeyPairSync, sign } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { acceptsManifest, compareVersions, hostAllowed, pickUpdate, type UpdateManifest } from '../../src/shared/update'
import { Updater, type UpdaterDeps } from '../../src/main/update/updater'
import { openDatabase } from '../../src/database/index'
import { Db } from '../../src/database/db'
import { migrate, migrations } from '../../src/database/migrations'

const keys = generateKeyPairSync('ed25519')
const other = generateKeyPairSync('ed25519')
const PUB = keys.publicKey.export({ type: 'spki', format: 'pem' }).toString()

const installer = Buffer.alloc(3_000_000, 7)
installer.write('instalador de prueba', 0)
const sha = (b: Buffer): string => createHash('sha256').update(b).digest('hex')

function manifest(version: string, over: Partial<UpdateManifest> = {}): UpdateManifest {
  return {
    format: 1,
    product: 'gods-fam',
    version,
    channel: version.includes('-') ? 'beta' : 'stable',
    date: '2026-12-22T10:00:00Z',
    schema: 11,
    notes: { news: ['Novedad'], fixes: ['Corrección'], known: [] },
    installer: { name: `GodsFam-Setup-${version}-x64.exe`, size: installer.length, sha256: sha(installer) },
    ...over
  }
}
const signed = (m: UpdateManifest, key = keys.privateKey): { json: Buffer; sig: Buffer } => {
  const json = Buffer.from(JSON.stringify(m))
  return { json, sig: Buffer.from(sign(null, json, key).toString('base64')) }
}

// ── servidor de pruebas: /releases/latest/download/…, /releases/download/<tag>/…, /list
type Route = { status?: number; body?: Buffer; cut?: number; range?: boolean }
let routes: Record<string, Route> = {}
const hits: string[] = []
let server: Server
let base = ''

beforeAll(async () => {
  server = createServer((req, res) => {
    const url = decodeURIComponent(req.url ?? '')
    hits.push(`${url} ${req.headers.range ?? ''}`)
    const r = routes[url]
    if (!r) return res.writeHead(404).end()
    let body = r.body ?? Buffer.alloc(0)
    const m = /bytes=(\d+)-/.exec(String(req.headers.range ?? ''))
    if (m && r.range !== false) {
      body = body.subarray(Number(m[1]))
      res.writeHead(206, { 'Content-Length': body.length })
    } else res.writeHead(r.status ?? 200, { 'Content-Length': body.length })
    if (r.cut) {
      res.write(body.subarray(0, r.cut))
      setTimeout(() => res.destroy(), 30)
      return
    }
    res.end(body)
  })
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok))
  const a = server.address() as { port: number }
  base = `http://127.0.0.1:${a.port}`
})
afterAll(() => server.close())

let dir: string
let calls: { launched: Array<[string, boolean]>; quit: number; backups: string[]; restored: string[] }
let busy: string | null
let channel: 'stable' | 'beta'
let schema: number
let changed: { songs: number; services: number }

function make(version = '1.0.0', over: Partial<UpdaterDeps> = {}): Updater {
  return new Updater({
    dir,
    version,
    kind: 'installer',
    log: { info: () => {}, warn: () => {}, error: () => {} },
    publicKeys: [PUB],
    settings: () => ({ auto: true, channel }),
    busy: () => busy,
    backup: (r) => {
      calls.backups.push(r)
      return join(dir, `copia-${r}.db`)
    },
    schemaVersion: () => schema,
    changedSince: () => changed,
    restoreDb: (p) => calls.restored.push(p),
    launchInstaller: (p, s) => calls.launched.push([p, s]),
    quit: () => calls.quit++,
    onStatus: () => {},
    releasesBase: `${base}/releases`,
    listUrl: `${base}/list`,
    hosts: [base.slice(7)],
    idleMs: 2000,
    ...over
  })
}

function publish(m: UpdateManifest, opts: { latest?: boolean; sig?: Buffer; json?: Buffer; file?: Route } = {}): void {
  const s = signed(m)
  const json = opts.json ?? s.json
  const sig = opts.sig ?? s.sig
  const tag = `v${m.version}`
  routes[`/releases/download/${tag}/gods-fam-update.json`] = { body: json }
  routes[`/releases/download/${tag}/gods-fam-update.json.sig`] = { body: sig }
  routes[`/releases/download/${tag}/${m.installer.name}`] = opts.file ?? { body: installer }
  if (opts.latest !== false) {
    routes['/releases/latest/download/gods-fam-update.json'] = { body: json }
    routes['/releases/latest/download/gods-fam-update.json.sig'] = { body: sig }
  }
}

beforeEach(() => {
  routes = {}
  hits.length = 0
  dir = mkdtempSync(join(tmpdir(), 'gf-upd-'))
  calls = { launched: [], quit: 0, backups: [], restored: [] }
  busy = null
  channel = 'stable'
  schema = 11
  changed = { songs: 0, services: 0 }
})

describe('reglas de versiones y canales', () => {
  it('compara versiones semver (las de prueba van antes que la estable)', () => {
    expect(compareVersions('1.2.0', '1.10.0')).toBeLessThan(0)
    expect(compareVersions('1.0.0-beta.2', '1.0.0')).toBeLessThan(0)
    expect(compareVersions('1.0.0-beta.10', '1.0.0-beta.2')).toBeGreaterThan(0)
    expect(compareVersions('2.0.0', '2.0.0')).toBe(0)
  })
  it('una versión de prueba nunca llega a una instalación estable', () => {
    expect(acceptsManifest(manifest('1.1.0-beta.1'), 'stable')).toBe(false)
    expect(acceptsManifest(manifest('1.1.0', { channel: 'beta' }), 'stable')).toBe(false)
    expect(acceptsManifest(manifest('1.1.0-beta.1'), 'beta')).toBe(true)
    const list = [manifest('1.1.0'), manifest('1.2.0-beta.1'), manifest('0.9.0')]
    expect(pickUpdate(list, '1.0.0', 'stable')?.version).toBe('1.1.0')
    expect(pickUpdate(list, '1.0.0', 'beta')?.version).toBe('1.2.0-beta.1')
    expect(pickUpdate([manifest('1.1.0', { minFrom: '1.0.5' })], '1.0.0', 'stable')).toBeNull()
  })
  it('solo se descarga de los orígenes autorizados', () => {
    expect(hostAllowed('https://github.com/x')).toBe(true)
    expect(hostAllowed('http://github.com/x')).toBe(false)
    expect(hostAllowed('https://github.com.evil.com/x')).toBe(false)
    expect(hostAllowed('https://evil.com/x')).toBe(false)
  })
})

describe('buscar actualizaciones', () => {
  it('sin versión nueva → «al día»', async () => {
    publish(manifest('1.0.0'))
    expect((await make().check(true)).phase).toBe('none')
  })
  it('con versión nueva → disponible con novedades, fecha y tamaño', async () => {
    publish(manifest('1.1.0'))
    const s = await make().check(true)
    expect(s.phase).toBe('available')
    expect(s.available?.version).toBe('1.1.0')
    expect(s.available?.notes.news).toEqual(['Novedad'])
    expect(s.available?.installer.size).toBe(installer.length)
  })
  it('firma de otra clave → se descarta', async () => {
    const m = manifest('1.1.0')
    publish(m, { sig: signed(m, other.privateKey).sig })
    const s = await make().check(true)
    expect(s.phase).toBe('error')
    expect(s.available).toBeNull()
    expect(s.error).toMatch(/firma/)
  })
  it('manifiesto modificado después de firmarlo → se descarta', async () => {
    const m = manifest('1.1.0')
    const { sig } = signed(m)
    publish(m, { sig, json: Buffer.from(JSON.stringify({ ...m, installer: { ...m.installer, sha256: 'a'.repeat(64) } })) })
    expect((await make().check(true)).error).toMatch(/firma/)
  })
  it('sin firma publicada → no se acepta', async () => {
    publish(manifest('1.1.0'))
    delete routes['/releases/latest/download/gods-fam-update.json.sig']
    expect((await make().check(true)).error).toMatch(/firma/)
  })
  it('sin Internet → aviso tranquilo, sin romper nada', async () => {
    const u = make('1.0.0', { releasesBase: 'http://127.0.0.1:1/releases', hosts: ['127.0.0.1:1'] })
    const s = await u.check(true)
    expect(s.phase).toBe('error')
    expect(s.error).toMatch(/sin Internet/)
  })
  it('la búsqueda automática no se hace mientras se proyecta', async () => {
    publish(manifest('1.1.0'))
    busy = 'Se está proyectando.'
    expect((await make().check(false)).phase).toBe('idle')
    expect(hits.length).toBe(0)
  })
  it('canal de pruebas: elige la versión de prueba más nueva de la lista', async () => {
    channel = 'beta'
    publish(manifest('1.1.0'))
    publish(manifest('1.2.0-beta.1'), { latest: false })
    routes['/list'] = { body: Buffer.from(JSON.stringify([{ tag_name: 'v1.2.0-beta.1' }, { tag_name: 'v1.1.0' }, { tag_name: 'v9.0.0', draft: true }])) }
    expect((await make().check(true)).available?.version).toBe('1.2.0-beta.1')
  })
})

describe('descargar e instalar', () => {
  it('descarga, comprueba el SHA-256 y queda lista', async () => {
    publish(manifest('1.1.0'))
    const u = make()
    await u.check(true)
    const s = await u.download()
    expect(s.phase).toBe('ready')
    expect(readFileSync(join(dir, 'download', '1.1.0', 'GodsFam-Setup-1.1.0-x64.exe')).equals(installer)).toBe(true)
  })
  it('archivo dañado → se borra y no se instala', async () => {
    const bad = Buffer.from(installer)
    bad[1000] ^= 1
    publish(manifest('1.1.0'), { file: { body: bad } })
    const u = make()
    await u.check(true)
    const s = await u.download()
    expect(s.phase).toBe('error')
    expect(s.error).toMatch(/no coincide/)
    expect(existsSync(join(dir, 'download', '1.1.0', 'GodsFam-Setup-1.1.0-x64.exe.part'))).toBe(false)
    await expect(u.install()).rejects.toThrow()
    expect(calls.launched).toHaveLength(0)
  })
  it('descarga cortada → al reintentar sigue donde se quedó (Range)', async () => {
    const m = manifest('1.1.0')
    publish(m, { file: { body: installer, cut: 1_000_000 } })
    const u = make()
    await u.check(true)
    expect((await u.download()).phase).toBe('error')
    expect(existsSync(join(dir, 'download', '1.1.0', `${m.installer.name}.part`))).toBe(true)
    routes[`/releases/download/v1.1.0/${m.installer.name}`] = { body: installer }
    expect((await u.download()).phase).toBe('ready')
    expect(hits.some((h) => /bytes=\d+-/.test(h))).toBe(true)
  })
  it('no descarga ni instala mientras se proyecta', async () => {
    publish(manifest('1.1.0'))
    const u = make()
    await u.check(true)
    busy = 'Se está proyectando.'
    await expect(u.download()).rejects.toThrow(/proyectando/)
  })
  it('instalar: copia previa verificada, registro y luego el instalador (silencioso); al arrancar la nueva queda «correcto»', async () => {
    publish(manifest('1.1.0'))
    const u = make()
    await u.check(true)
    await u.download()
    await u.install()
    expect(calls.backups).toEqual(['pre-actualizacion-1.1.0'])
    expect(calls.launched[0][1]).toBe(true)
    expect(calls.quit).toBe(1)
    expect(u.history()[0]).toMatchObject({ from: '1.0.0', to: '1.1.0', result: 'pendiente' })
    // arranca la versión nueva
    const nueva = make('1.1.0')
    nueva.startBoot()
    nueva.confirmBoot([11])
    expect(nueva.history()[0]).toMatchObject({ result: 'correcto', migrations: [11] })
    expect(existsSync(join(dir, 'installers', '1.1.0'))).toBe(true)
    expect(nueva.status().previous).toBe('1.0.0')
  })
  it('si falla la copia previa, no se instala nada', async () => {
    publish(manifest('1.1.0'))
    const u = make('1.0.0', {
      backup: () => {
        throw new Error('disco lleno')
      }
    })
    await u.check(true)
    await u.download()
    await expect(u.install()).rejects.toThrow(/disco lleno/)
    expect(calls.launched).toHaveLength(0)
    expect(u.history()).toHaveLength(0)
  })
  it('instalador cambiado después de descargarlo → no se ejecuta', async () => {
    publish(manifest('1.1.0'))
    const u = make()
    await u.check(true)
    await u.download()
    const p = join(dir, 'download', '1.1.0', 'GodsFam-Setup-1.1.0-x64.exe')
    const b = readFileSync(p)
    b[5] ^= 1
    require('node:fs').writeFileSync(p, b)
    await expect(u.install()).rejects.toThrow(/no coincide/)
    expect(calls.launched).toHaveLength(0)
  })
  it('instalación que no se terminó → «fallido» con explicación', async () => {
    publish(manifest('1.1.0'))
    const u = make()
    await u.check(true)
    await u.download()
    await u.install()
    const igual = make('1.0.0')
    igual.startBoot()
    igual.confirmBoot()
    expect(igual.history()[0].result).toBe('fallido')
    expect(igual.history()[0].error).toMatch(/datos no se han tocado/)
  })
})

describe('base de datos: registro de migraciones', () => {
  it('cada migración queda registrada con la versión del programa y la copia previa; nunca se aplica dos veces', () => {
    const p = join(dir, 'vieja.db')
    const old = new Db(p)
    migrate(old, migrations.slice(0, 10))
    old.close()
    const d = openDatabase(p, join(dir, 'backups'), () => {}, '9.9.9')
    expect(d.applied).toEqual(migrations.slice(10).map((m) => m.version))
    const rows = d.db.all<{ version: number; app_version: string | null; backup_file: string | null }>('SELECT version, app_version, backup_file FROM schema_history ORDER BY version')
    expect(rows).toHaveLength(migrations.length)
    expect(rows[11]).toMatchObject({ version: 12, app_version: '9.9.9' })
    expect(rows[10].app_version).toBe('9.9.9')
    expect(rows[10].backup_file).toMatch(/pre-migracion-v10/)
    expect(migrate(d.db)).toEqual([])
    d.db.close()
  })
})

describe('arranques fallidos y volver atrás', () => {
  async function updated(): Promise<Updater> {
    publish(manifest('1.0.0'), { latest: false })
    publish(manifest('1.1.0'))
    const u = make()
    await u.check(true)
    await u.download()
    await u.install()
    const n = make('1.1.0')
    n.startBoot()
    n.confirmBoot()
    return make('1.1.0')
  }
  it('dos arranques seguidos sin llegar a buen puerto → se ofrece volver', async () => {
    const n = await updated()
    expect(n.startBoot().problem).toBe(false)
    expect(n.startBoot().problem).toBe(false)
    expect(n.startBoot().problem).toBe(true)
    n.confirmBoot()
    expect(n.startBoot().problem).toBe(false)
  })
  it('misma base de datos → vuelve sin restaurar nada', async () => {
    const n = await updated()
    const info = await n.rollbackInfo()
    expect(info).toMatchObject({ target: '1.0.0', needsRestore: false })
    await n.rollback(false)
    expect(calls.restored).toHaveLength(0)
    expect(calls.launched.at(-1)![0]).toMatch(/1\.0\.0/)
  })
  it('base de datos más nueva con cambios posteriores → pide confirmar, guarda la actual y restaura', async () => {
    const n = await updated()
    schema = 12
    changed = { songs: 2, services: 1 }
    const info = await n.rollbackInfo()
    expect(info).toMatchObject({ needsRestore: true, newerSongs: 2, newerServices: 1 })
    await expect(n.rollback(false)).rejects.toThrow(/confirma/)
    expect(calls.restored).toHaveLength(0)
    // aceptado: primero se restaura la copia previa (la actual se guarda dentro de restoreDb) y luego se instala
    require('node:fs').writeFileSync(info.backup!, 'copia')
    await n.rollback(true)
    expect(calls.restored).toEqual([info.backup])
    expect(calls.launched.at(-1)![0]).toMatch(/1\.0\.0/)
    expect(n.history()[0]).toMatchObject({ kind: 'vuelta-atras', from: '1.1.0', to: '1.0.0', result: 'pendiente' })
  })
})

afterAll(() => {
  try {
    rmSync(dir, { recursive: true, force: true })
  } catch {
    /* */
  }
})
