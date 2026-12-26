import { describe, expect, it } from 'vitest'
import { generateKeyPairSync, sign } from 'node:crypto'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ShopCatalog, readPackageDir, verifySigned } from '../../src/main/shop/catalog'
import { choosePackage, liveSpec, parseLiveSpec, safeShopPath, shopFileName, ShopPackageSchema } from '../../src/shared/shop'
import { openDatabase } from '../../src/database'
import { shopCsp } from '../../src/main/shop/window'

const keys = generateKeyPairSync('ed25519')
const pub = keys.publicKey.export({ type: 'spki', format: 'pem' }).toString()
const other = generateKeyPairSync('ed25519')
const signWith = (k: typeof keys, json: Buffer): Buffer => Buffer.from(sign(null, json, k.privateKey).toString('base64'))
const pkg = (rev: number, extra: Record<string, unknown> = {}): Buffer =>
  Buffer.from(JSON.stringify({ format: 1, product: 'gods-fam-media', rev, date: '2026-12-26', minApp: '0.7.0', files: { 'index.html': `<p>rev ${rev}</p>` }, ...extra }))
const log = { info: () => {}, warn: () => {} }
const builtIn = join(process.cwd(), 'resources', 'media')

/** fetch falso: sirve el paquete y la firma indicados. */
function feed(json: Buffer | null, sig: Buffer | null): typeof fetch {
  return (async (url: string) => {
    const body = url.endsWith('.sig') ? sig : json
    return { status: body ? 200 : 404, url, arrayBuffer: async () => (body ?? Buffer.alloc(0)).buffer.slice(body?.byteOffset ?? 0, (body?.byteOffset ?? 0) + (body?.length ?? 0)) } as unknown as Response
  }) as unknown as typeof fetch
}
const catalog = (f: typeof fetch, dir = mkdtempSync(join(tmpdir(), 'gf-shop-')), version = '0.7.0'): ShopCatalog =>
  new ShopCatalog({ dir, builtInDir: builtIn, version, publicKeys: [pub], log, fetch: f, base: 'http://127.0.0.1:9/media', hosts: ['127.0.0.1:9'] })

describe('GOD\'S FAM MEDIA — paquete de la galería', () => {
  it('solo acepta rutas sencillas de archivos de texto', () => {
    for (const p of ['index.html', 'designs/luces.js', 'a/b-c_d.min.css']) expect(safeShopPath(p)).toBe(true)
    for (const p of ['../x.js', '/abs.js', 'a/../b.js', 'x.exe', 'C:\\x.js', 'a//b.js', '.oculto.js', 'x.js?y']) expect(safeShopPath(p)).toBe(false)
    expect(ShopPackageSchema.safeParse(JSON.parse(pkg(1, { files: { 'index.html': '', '../evil.js': '' } }).toString())).success).toBe(false)
    expect(ShopPackageSchema.safeParse(JSON.parse(pkg(1, { files: { 'app.js': '' } }).toString())).success).toBe(false)
  })

  it('elige el paquete más nuevo que sirva para esta versión (con empate, el del programa)', () => {
    const a = { rev: 3, minApp: '0.7.0', id: 'programa' }
    const b = { rev: 5, minApp: '9.0.0', id: 'futuro' }
    const c = { rev: 3, minApp: '0.7.0', id: 'descargado' }
    expect(choosePackage([a, b, c], '0.7.0')?.id).toBe('programa')
    expect(choosePackage([a, { ...c, rev: 4 }], '0.7.0')?.id).toBe('descargado')
    expect(choosePackage([null, b], '0.7.0')).toBeNull()
  })

  it('nombres de archivo válidos en Windows', () => {
    expect(shopFileName('Luces: "gloria"/Carmesí?', 'webm', '20261226')).toBe('Luces gloria Carmesí 20261226.webm')
    expect(shopFileName('...', 'png', '1')).toBe("GOD'S FAM MEDIA 1.png")
  })

  it('la galería del programa se puede leer y es válida', () => {
    const p = readPackageDir(builtIn)
    expect(p.files['index.html']).toContain('core.js')
    for (const m of p.files['index.html'].matchAll(/<script src="([^"]+)"/g)) expect(p.files[m[1]], m[1]).toBeTypeOf('string')
  })

  it('firma: válida con la clave del programa, rechazada con otra o modificada', () => {
    const json = pkg(2)
    expect(verifySigned(json, signWith(keys, json), [pub])).toBe(true)
    expect(verifySigned(json, signWith(other, json), [pub])).toBe(false)
    expect(verifySigned(pkg(3), signWith(keys, json), [pub])).toBe(false)
    expect(verifySigned(json, Buffer.from('basura'), [pub])).toBe(false)
  })

  it('descarga una galería nueva firmada, la guarda y la usa (también tras reiniciar)', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'gf-shop-'))
    const json = pkg(1000)
    const c = catalog(feed(json, signWith(keys, json)), dir)
    expect(c.info().source).toBe('programa')
    expect(await c.check()).toBe(true)
    expect(c.info()).toMatchObject({ rev: 1000, source: 'descargado', online: true })
    expect(c.file('index.html')?.body).toBe('<p>rev 1000</p>')
    expect(readFileSync(join(dir, 'gods-fam-media.json')).equals(json)).toBe(true)
    // sin Internet al volver a abrir: sigue la descargada
    const again = catalog(feed(null, null), dir)
    expect(again.info()).toMatchObject({ rev: 1000, source: 'descargado' })
    expect(await again.check()).toBe(false)
  })

  it('rechaza firma mala, paquete viejo, paquete para versiones futuras y guardado manipulado', async () => {
    const json = pkg(1000)
    const bad = catalog(feed(json, signWith(other, json)))
    expect(await bad.check()).toBe(false)
    expect(bad.info().source).toBe('programa')
    const old = pkg(1)
    expect(await catalog(feed(old, signWith(keys, old))).check()).toBe(false)
    const future = pkg(2000, { minApp: '9.0.0' })
    expect(await catalog(feed(future, signWith(keys, future))).check()).toBe(false)
    // alguien cambia el archivo guardado: se ignora y se vuelve a la galería del programa
    const dir = mkdtempSync(join(tmpdir(), 'gf-shop-'))
    const c = catalog(feed(json, signWith(keys, json)), dir)
    await c.check()
    writeFileSync(join(dir, 'gods-fam-media.json'), pkg(1001))
    expect(catalog(feed(null, null), dir).info().source).toBe('programa')
  })

  it('sin Internet no lanza: marca «sin conexión»', async () => {
    const off = (async () => {
      throw Object.assign(new Error('fetch failed'), { cause: { code: 'ENOTFOUND' } })
    }) as unknown as typeof fetch
    const c = catalog(off)
    expect(await c.check()).toBe(false)
    expect(c.info().online).toBe(false)
  })
})

describe('GOD\'S FAM MEDIA — fondos en línea', () => {
  it('la descripción del fondo en línea solo admite un diseño y colores', () => {
    expect(liveSpec('luces-de-gloria', ['#AABBCC', '#112233'])).toBe('luces-de-gloria~#aabbcc,#112233')
    expect(parseLiveSpec('luces-de-gloria~#aabbcc,#112233')).toEqual({ design: 'luces-de-gloria', stops: ['#aabbcc', '#112233'] })
    for (const bad of ['', 'x', '../a~#aabbcc', 'a~aabbcc', 'a~#aabbcc;alert(1)', 'A~#aabbcc', 'a~#aabbcc,#a,#b']) expect(parseLiveSpec(bad)).toBeNull()
  })

  it('la base guarda la marca «en línea» y rechaza una no válida', () => {
    const dir = mkdtempSync(join(tmpdir(), 'gf-live-'))
    const png = join(dir, 'muestra.png')
    writeFileSync(png, Buffer.from([0x89, 0x50, 0x4e, 0x47]))
    const d = openDatabase(':memory:', '')
    const [m] = d.media.add([png], 'backgrounds')
    expect(m.online).toBeNull()
    d.media.setOnline(m.id, 'lluvia-de-luz~#123456')
    expect(d.media.get(m.id)?.online).toBe('lluvia-de-luz~#123456')
    expect(() => d.media.setOnline(m.id, 'nada')).toThrow()
    d.media.setOnline(m.id, null)
    expect(d.media.get(m.id)?.online).toBeNull()
  })

  it('live.html trae los mismos diseños que la galería', () => {
    const scripts = (f: string): string[] => [...readFileSync(join(builtIn, f), 'utf8').matchAll(/src="(designs\/[^"]+)"/g)].map((x) => x[1]).sort()
    expect(scripts('live.html').length).toBeGreaterThan(0)
    expect(scripts('live.html')).toEqual(scripts('index.html'))
  })

  it('solo la página en vivo se puede meter en las ventanas de GOD\'S FAM', () => {
    expect(shopCsp('gfshop://app/index.html')).toContain("frame-ancestors 'none'")
    expect(shopCsp('gfshop://app/live.html?d=a~%23aabbcc')).toContain('frame-ancestors file:')
    expect(shopCsp('gfshop://app/live.html.evil')).toContain("frame-ancestors 'none'")
  })
})