/**
 * GOD'S FAM UPDATE — reglas puras (sin Electron ni red): versiones, canales, manifiesto firmado y tipos.
 *
 * Cada versión publicada lleva un manifiesto `gods-fam-update.json` firmado con la clave privada del
 * responsable (Ed25519; la firma va en `gods-fam-update.json.sig`). El programa solo acepta un manifiesto
 * cuya firma valide una de sus claves públicas, y solo instala un archivo cuyo SHA-256 coincida con el del
 * manifiesto. Así un archivo dañado, modificado o de otra procedencia nunca se instala.
 */
import { z } from 'zod'

export const UPDATE_REPO = 'Fercho-2008/gods-fam'
export const MANIFEST_NAME = 'gods-fam-update.json'
export const SIGNATURE_NAME = 'gods-fam-update.json.sig'

export type UpdateChannel = 'stable' | 'beta'

const SEMVER = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/

export function parseVersion(v: string): { nums: [number, number, number]; pre: string[] } | null {
  const m = SEMVER.exec(v.trim())
  if (!m) return null
  return { nums: [Number(m[1]), Number(m[2]), Number(m[3])], pre: m[4] ? m[4].split('.') : [] }
}

export const isPrerelease = (v: string): boolean => (parseVersion(v)?.pre.length ?? 1) > 0

/** Compara dos versiones semver: <0 si a es anterior, 0 si iguales, >0 si a es posterior. */
export function compareVersions(a: string, b: string): number {
  const pa = parseVersion(a)
  const pb = parseVersion(b)
  if (!pa || !pb) throw new Error(`Versión no válida: ${!pa ? a : b}`)
  for (let i = 0; i < 3; i++) if (pa.nums[i] !== pb.nums[i]) return pa.nums[i] - pb.nums[i]
  // 1.0.0-beta.1 < 1.0.0
  if (!pa.pre.length || !pb.pre.length) return pb.pre.length - pa.pre.length
  for (let i = 0; i < Math.max(pa.pre.length, pb.pre.length); i++) {
    const x = pa.pre[i]
    const y = pb.pre[i]
    if (x === undefined) return -1
    if (y === undefined) return 1
    const nx = /^\d+$/.test(x)
    const ny = /^\d+$/.test(y)
    if (nx && ny && Number(x) !== Number(y)) return Number(x) - Number(y)
    if (nx !== ny) return nx ? -1 : 1
    if (x !== y) return x < y ? -1 : 1
  }
  return 0
}

const version = z.string().regex(SEMVER, 'versión no válida')

export const UpdateManifestSchema = z.object({
  format: z.literal(1),
  product: z.literal('gods-fam'),
  version,
  channel: z.enum(['stable', 'beta']),
  /** Fecha de publicación (ISO). */
  date: z.string().min(10).max(40),
  /** Versión del esquema de la base de datos que trae (para saber si volver atrás necesita restaurar datos). */
  schema: z.number().int().min(1).max(100_000),
  /** Versión mínima instalada desde la que se puede actualizar directamente. */
  minFrom: version.optional(),
  notes: z.object({
    news: z.array(z.string().max(500)).max(60).default([]),
    fixes: z.array(z.string().max(500)).max(60).default([]),
    known: z.array(z.string().max(500)).max(30).default([])
  }),
  installer: z.object({
    name: z.string().regex(/^[A-Za-z0-9._-]{1,120}\.exe$/, 'nombre de instalador no válido'),
    size: z.number().int().min(1_000_000).max(2_000_000_000),
    sha256: z.string().regex(/^[0-9a-f]{64}$/)
  })
})
export type UpdateManifest = z.infer<typeof UpdateManifestSchema>

/** Un manifiesto de canal de pruebas nunca puede llegar a una instalación estable (ni por error de publicación). */
export function acceptsManifest(m: UpdateManifest, channel: UpdateChannel): boolean {
  if (channel === 'beta') return true
  return m.channel === 'stable' && !isPrerelease(m.version)
}

/** De los manifiestos ya verificados, el mejor para esta instalación (o null si está al día). */
export function pickUpdate(list: UpdateManifest[], current: string, channel: UpdateChannel): UpdateManifest | null {
  let best: UpdateManifest | null = null
  for (const m of list) {
    if (!acceptsManifest(m, channel)) continue
    if (compareVersions(m.version, current) <= 0) continue
    if (m.minFrom && compareVersions(current, m.minFrom) < 0) continue
    if (!best || compareVersions(m.version, best.version) > 0) best = m
  }
  return best
}

/** Dirección de descarga: siempre se construye aquí (no se acepta una URL dentro del manifiesto). */
export const releaseAssetUrl = (tag: string, name: string, repo = UPDATE_REPO): string =>
  `https://github.com/${repo}/releases/download/${encodeURIComponent(tag)}/${encodeURIComponent(name)}`

/** Servidores desde los que se acepta descargar (GitHub y sus servidores de archivos, tras la redirección). */
export const ALLOWED_HOSTS = ['github.com', 'api.github.com', 'objects.githubusercontent.com', 'release-assets.githubusercontent.com']

export function hostAllowed(url: string, hosts: string[] = ALLOWED_HOSTS): boolean {
  try {
    const u = new URL(url)
    return (u.protocol === 'https:' || (u.protocol === 'http:' && u.hostname === '127.0.0.1')) && hosts.includes(u.host)
  } catch {
    return false
  }
}

export type UpdatePhase = 'idle' | 'checking' | 'none' | 'available' | 'downloading' | 'ready' | 'installing' | 'error'
/** installer = instalado con el instalador (se actualiza solo) · portable = ZIP · dev = desarrollo. */
export type InstallKind = 'installer' | 'portable' | 'dev'

export interface UpdateHistoryEntry {
  at: string
  kind: 'actualizacion' | 'vuelta-atras' | 'restauracion'
  from: string
  to: string
  result: 'pendiente' | 'correcto' | 'fallido'
  backup?: string
  migrations?: number[]
  error?: string
}

export interface RollbackInfo {
  /** Versión a la que se volvería. */
  target: string | null
  /** Hace falta devolver la base de datos a como estaba antes de actualizar (la versión anterior no la abriría). */
  needsRestore: boolean
  backup: string | null
  /** Cambios hechos después de actualizar que se perderían al restaurar (se guardan antes en otra copia). */
  newerSongs: number
  newerServices: number
  reason: string | null
}

export interface UpdateStatus {
  version: string
  channel: UpdateChannel
  auto: boolean
  kind: InstallKind
  phase: UpdatePhase
  available: UpdateManifest | null
  progress: { got: number; total: number } | null
  error: string | null
  lastCheck: string | null
  /** Motivo por el que ahora no se puede descargar o instalar (p. ej. se está proyectando). */
  busy: string | null
  /** Si la versión actual no ha conseguido arrancar bien tras actualizar. */
  bootProblem: boolean
  /** Versión anterior a la última actualización (para volver atrás). */
  previous: string | null
}
