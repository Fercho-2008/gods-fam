/**
 * GOD'S FAM MEDIA — paquete de la galería: copia del programa + copia descargada (firmada) y búsqueda de una nueva.
 * Sin Internet no pasa nada: se sigue usando lo que hay. Nada descargado se usa sin firma válida.
 */
import { createPublicKey, verify } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { ALLOWED_HOSTS, hostAllowed, UPDATE_REPO } from '@shared/update'
import {
  choosePackage,
  safeShopPath,
  SHOP_FILE,
  SHOP_MAX_BYTES,
  SHOP_SIG,
  SHOP_TAG,
  ShopPackageSchema,
  shopCompatible,
  shopMime,
  type ShopInfo,
  type ShopPackage
} from '@shared/shop'

export interface ShopCatalogDeps {
  /** %APPDATA%\GodsFam\media-shop */
  dir: string
  /** Carpeta del paquete que viene con el programa (resources/media). */
  builtInDir: string
  version: string
  publicKeys: string[]
  log: { info(m: string): void; warn(m: string): void }
  // — sustituibles en las pruebas
  base?: string
  hosts?: string[]
  fetch?: typeof fetch
}

/** Firma Ed25519 (base64) con alguna de las claves públicas del programa. */
export function verifySigned(json: Buffer, sig: Buffer, keys: string[]): boolean {
  let raw: Buffer
  try {
    raw = Buffer.from(sig.toString('utf8').trim(), 'base64')
  } catch {
    return false
  }
  if (raw.length !== 64) return false
  return keys.some((pem) => {
    try {
      return verify(null, json, createPublicKey(pem), raw)
    } catch {
      return false
    }
  })
}

/** Lee la carpeta del paquete del programa: todos sus archivos de texto + paquete.json ({rev, minApp, date}). */
export function readPackageDir(dir: string): ShopPackage {
  const meta = JSON.parse(readFileSync(join(dir, 'paquete.json'), 'utf8')) as { rev: number; minApp: string; date?: string }
  const files: Record<string, string> = {}
  const walk = (d: string): void => {
    for (const name of readdirSync(d)) {
      const full = join(d, name)
      if (statSync(full).isDirectory()) walk(full)
      else {
        const rel = relative(dir, full).split(sep).join('/')
        if (rel !== 'paquete.json' && safeShopPath(rel)) files[rel] = readFileSync(full, 'utf8')
      }
    }
  }
  walk(dir)
  return ShopPackageSchema.parse({ format: 1, product: 'gods-fam-media', rev: meta.rev, minApp: meta.minApp, date: meta.date ?? '', files })
}

export class ShopCatalog {
  private pkg: ShopPackage | null = null
  private source: ShopInfo['source'] = 'programa'
  private lastCheck: string | null = null
  private online: boolean | null = null
  private checking: Promise<boolean> | null = null
  private readonly base: string
  private readonly hosts: string[]
  private readonly fetch: typeof fetch

  constructor(private d: ShopCatalogDeps) {
    this.base = d.base ?? `https://github.com/${UPDATE_REPO}/releases/download/${SHOP_TAG}`
    this.hosts = d.hosts ?? ALLOWED_HOSTS
    this.fetch = d.fetch ?? fetch
  }

  private builtIn(): ShopPackage | null {
    try {
      return readPackageDir(this.d.builtInDir)
    } catch (e) {
      this.d.log.warn(`MEDIA: no se pudo leer la galería del programa: ${e instanceof Error ? e.message : e}`)
      return null
    }
  }

  private cached(): ShopPackage | null {
    try {
      const json = readFileSync(join(this.d.dir, SHOP_FILE))
      const sig = readFileSync(join(this.d.dir, SHOP_SIG))
      return this.parse(json, sig)
    } catch {
      return null
    }
  }

  parse(json: Buffer, sig: Buffer): ShopPackage {
    if (json.length > SHOP_MAX_BYTES) throw new Error('El paquete de la galería es demasiado grande')
    if (!verifySigned(json, sig, this.d.publicKeys)) throw new Error('La firma de la galería no es válida: se ha descartado')
    return ShopPackageSchema.parse(JSON.parse(json.toString('utf8')))
  }

  /** Paquete en uso (se elige una vez; check() lo cambia si llega uno nuevo). */
  current(): ShopPackage | null {
    if (!this.pkg) {
      const b = this.builtIn()
      const c = this.cached()
      this.pkg = choosePackage([b, c], this.d.version)
      this.source = this.pkg && this.pkg === c ? 'descargado' : 'programa'
    }
    return this.pkg
  }

  info(): ShopInfo {
    const p = this.current()
    return { rev: p?.rev ?? 0, date: p?.date ?? '', source: this.source, appVersion: this.d.version, lastCheck: this.lastCheck, online: this.online }
  }

  file(path: string): { body: string; mime: string } | null {
    const p = this.current()
    const body = p && safeShopPath(path) ? p.files[path] : undefined
    return typeof body === 'string' ? { body, mime: shopMime(path) } : null
  }

  private async get(url: string, max: number): Promise<{ status: number; body: Buffer }> {
    if (!hostAllowed(url, this.hosts)) throw new Error('Origen no autorizado')
    const res = await this.fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(15_000), headers: { 'User-Agent': 'GodsFam-Media' } })
    if (!hostAllowed(res.url || url, this.hosts)) throw new Error('La respuesta llegó de un origen no autorizado')
    const body = Buffer.from(await res.arrayBuffer())
    if (body.length > max) throw new Error('Respuesta demasiado grande')
    return { status: res.status, body }
  }

  /**
   * ¿Hay Internet? (para los fondos en línea). Pide solo la firma del paquete (unos bytes). Cualquier respuesta del
   * servidor vale; sin respuesta en 8 s = sin conexión.
   */
  async ping(): Promise<boolean> {
    try {
      const url = `${this.base}/${SHOP_SIG}`
      if (!hostAllowed(url, this.hosts)) return false
      const res = await this.fetch(url, { method: 'GET', redirect: 'follow', signal: AbortSignal.timeout(8000), headers: { 'User-Agent': 'GodsFam-Media' } })
      await res.arrayBuffer().catch(() => null)
      this.online = res.status < 500
    } catch {
      this.online = false
    }
    return this.online
  }

  /** Busca un paquete nuevo. Devuelve true si ha llegado uno (y ya está en uso). Nunca lanza. */
  check(): Promise<boolean> {
    if (!this.checking) this.checking = this.doCheck().finally(() => (this.checking = null))
    return this.checking
  }

  private async doCheck(): Promise<boolean> {
    this.lastCheck = new Date().toISOString()
    try {
      const j = await this.get(`${this.base}/${SHOP_FILE}`, SHOP_MAX_BYTES)
      this.online = true
      if (j.status === 404) return false
      if (j.status !== 200) throw new Error(`el servidor respondió ${j.status}`)
      const s = await this.get(`${this.base}/${SHOP_SIG}`, 4096)
      if (s.status !== 200) throw new Error('el paquete publicado no tiene firma')
      const pkg = this.parse(j.body, s.body)
      const now = this.current()
      if (!shopCompatible(pkg, this.d.version)) {
        this.d.log.info(`MEDIA: hay una galería nueva (rev ${pkg.rev}) pero necesita GOD'S FAM ${pkg.minApp}`)
        return false
      }
      if (now && pkg.rev <= now.rev) return false
      mkdirSync(this.d.dir, { recursive: true })
      for (const [name, buf] of [[SHOP_FILE, j.body], [SHOP_SIG, s.body]] as const) {
        writeFileSync(join(this.d.dir, name + '.tmp'), buf)
        renameSync(join(this.d.dir, name + '.tmp'), join(this.d.dir, name))
      }
      this.pkg = pkg
      this.source = 'descargado'
      this.d.log.info(`MEDIA: galería actualizada a la rev ${pkg.rev}`)
      return true
    } catch (e) {
      const m = e instanceof Error ? e.message : String(e)
      if (/fetch failed|ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ETIMEDOUT|timeout/i.test(m + ((e as { cause?: { code?: string } })?.cause?.code ?? ''))) this.online = false
      else this.d.log.warn(`MEDIA: no se pudo comprobar la galería: ${m}`)
      return false
    }
  }
}
