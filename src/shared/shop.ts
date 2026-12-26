/**
 * GOD'S FAM MEDIA — galería de fondos, temporizadores y vídeos que se actualiza por Internet sin publicar una versión
 * nueva del programa. Reglas puras (sin Electron) para poder probarlas.
 *
 * La galería entera (su página, su aspecto y sus diseños) es un «paquete MEDIA»: un único JSON con los archivos de
 * texto dentro, firmado con la misma clave Ed25519 que las actualizaciones. Hay una copia dentro del programa
 * (resources/media) para que funcione sin Internet desde el primer día; la descargada solo se usa si su firma es
 * buena y es más nueva (rev mayor) que la que ya hay.
 */
import { z } from 'zod'
import { compareVersions } from './update'

export const SHOP_SCHEME = 'gfshop'
export const SHOP_ORIGIN = `${SHOP_SCHEME}://app`
/** Etiqueta fija de GitHub Releases donde se publica el paquete (marcada como «prerelease»: nunca es la «última»). */
export const SHOP_TAG = 'media'
export const SHOP_FILE = 'gods-fam-media.json'
export const SHOP_SIG = 'gods-fam-media.json.sig'
export const SHOP_MAX_BYTES = 8 * 1024 * 1024
/** Lo más grande que puede guardar la galería de una vez (un vídeo de 4K largo cabe de sobra). */
export const SHOP_SAVE_MAX = 600 * 1024 * 1024

/** Rutas permitidas dentro del paquete: carpetas y nombres sencillos, sin «..», solo archivos de texto. */
const SAFE_PATH = /^(?:[a-z0-9_-]+\/)*[a-z0-9_-]+(?:\.[a-z0-9_-]+)*\.(?:html|js|css|json|svg)$/i
export const safeShopPath = (p: string): boolean => p.length <= 160 && SAFE_PATH.test(p)

const MIME: Record<string, string> = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8',
  json: 'application/json; charset=utf-8',
  svg: 'image/svg+xml'
}
export const shopMime = (p: string): string => MIME[p.slice(p.lastIndexOf('.') + 1).toLowerCase()] ?? 'application/octet-stream'

export const ShopPackageSchema = z
  .object({
    format: z.literal(1),
    product: z.literal('gods-fam-media'),
    rev: z.number().int().positive(),
    date: z.string().max(40),
    /** Versión mínima del programa que entiende este paquete. */
    minApp: z.string().regex(/^\d+\.\d+\.\d+$/),
    files: z.record(z.string(), z.string().max(4 * 1024 * 1024))
  })
  .refine((p) => Object.keys(p.files).every(safeShopPath), { message: 'Ruta de archivo no permitida en el paquete' })
  .refine((p) => typeof p.files['index.html'] === 'string', { message: 'Falta index.html en el paquete' })
export type ShopPackage = z.infer<typeof ShopPackageSchema>

/** ¿Lo puede usar esta versión del programa? */
export function shopCompatible(p: Pick<ShopPackage, 'minApp'>, appVersion: string): boolean {
  try {
    return compareVersions(appVersion, p.minApp) >= 0
  } catch {
    return false
  }
}

/** Entre la copia del programa y la descargada, la más nueva que sirva para esta versión. */
export function choosePackage<T extends Pick<ShopPackage, 'rev' | 'minApp'>>(candidates: Array<T | null | undefined>, appVersion: string): T | null {
  let best: T | null = null
  for (const c of candidates) if (c && shopCompatible(c, appVersion) && (!best || c.rev > best.rev)) best = c
  return best
}

/** Fondo en línea: «diseño~#color,#color…» (hasta 6 colores). */
export const LIVE_SPEC = /^[a-z0-9][a-z0-9-]{0,59}~#[0-9a-f]{6}(?:,#[0-9a-f]{6}){0,5}$/

/** Lo que la galería pide guardar en la biblioteca. */
export const ShopSaveSchema = z.object({
  kind: z.enum(['video', 'image']),
  lib: z.enum(['backgrounds', 'media']),
  name: z.string().trim().min(1).max(120),
  ext: z.enum(['webm', 'png', 'jpg']),
  loop: z.boolean().default(true),
  /** «Usar en línea»: el archivo es solo la miniatura; se dibuja en vivo y solo con Internet. */
  online: z.string().regex(LIVE_SPEC).optional()
})
export type ShopSave = z.infer<typeof ShopSaveSchema>

/** Nombre de archivo seguro para Windows a partir del nombre que se ve. */
export function shopFileName(name: string, ext: string, stamp: string): string {
  const base = name
    .normalize('NFC')
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/, '')
    .slice(0, 80) || 'GOD\'S FAM MEDIA'
  return `${base} ${stamp}.${ext}`
}

export const liveSpec = (design: string, stops: string[]): string => design + '~' + stops.map((s) => s.toLowerCase()).join(',')
export function parseLiveSpec(spec: string): { design: string; stops: string[] } | null {
  if (!LIVE_SPEC.test(spec)) return null
  const [design, s] = spec.split('~')
  return { design, stops: s.split(',') }
}

export interface ShopInfo {
  rev: number
  date: string
  source: 'programa' | 'descargado'
  appVersion: string
  lastCheck: string | null
  online: boolean | null
}
