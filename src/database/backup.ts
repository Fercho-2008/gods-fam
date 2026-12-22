import { mkdirSync, readdirSync, statSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import type { BackupInfo } from '@shared/types'
import type { Db } from './db'

const RE = /^godsfam-(\d{8})-(\d{6})-(\d{3})-([a-z0-9-]+)\.db$/

function stamp(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}-${String(d.getMilliseconds()).padStart(3, '0')}`
}

/** Copia en caliente y consistente con VACUUM INTO. */
export function createBackup(db: Db, dir: string, reason: string, keep = 10): BackupInfo {
  mkdirSync(dir, { recursive: true })
  const safe = reason.toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 24) || 'manual'
  // El nombre lleva fecha con milisegundos: el orden alfabético es el cronológico.
  const existing = new Set(readdirSync(dir).map((f) => f.slice(0, 27)))
  let t = Date.now()
  while (existing.has(`godsfam-${stamp(new Date(t))}`)) t++
  const file = `godsfam-${stamp(new Date(t))}-${safe}.db`
  const path = join(dir, file)
  db.exec(`VACUUM INTO '${path.replace(/'/g, "''")}'`)
  // R2: una copia que no se puede abrir no sirve; se comprueba antes de darla por buena.
  const check = verifyBackup(path)
  if (!check.ok) {
    try {
      unlinkSync(path)
    } catch {
      /* se deja para revisión */
    }
    throw new Error(`La copia de seguridad salió dañada (${check.detail}). No se ha guardado.`)
  }
  prune(dir, keep)
  return toInfo(dir, file)!
}

/** Abre la copia en solo lectura y comprueba su integridad. */
export function verifyBackup(path: string): { ok: boolean; detail: string } {
  let db: DatabaseSync | null = null
  try {
    db = new DatabaseSync(path, { readOnly: true })
    const rows = db.prepare('PRAGMA quick_check').all() as { quick_check: string }[]
    const detail = rows.map((r) => r.quick_check).join('; ')
    return { ok: detail === 'ok', detail }
  } catch (e) {
    return { ok: false, detail: e instanceof Error ? e.message : String(e) }
  } finally {
    db?.close()
  }
}

/** Copias que nunca se borran solas: las manuales y las previas a una actualización de la base de datos (R1). */
export const isProtected = (reason: string): boolean =>
  /^(manual|pre-migracion|pre-actualizacion|pre-vuelta|antes-de-restaurar)/.test(reason)

/** Nombre de archivo de copia para una copia hecha copiando el archivo (con la base de datos cerrada). */
export function backupFileName(dir: string, reason: string): string {
  const safe = reason.toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 24) || 'manual'
  const existing = new Set(readdirSync(dir).map((f) => f.slice(0, 27)))
  let t = Date.now()
  while (existing.has(`godsfam-${stamp(new Date(t))}`)) t++
  return join(dir, `godsfam-${stamp(new Date(t))}-${safe}.db`)
}

function toInfo(dir: string, file: string): BackupInfo | null {
  const m = RE.exec(file)
  if (!m) return null
  const path = join(dir, file)
  const [, d, t, ms, reason] = m
  const createdAt = new Date(
    `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}T${t.slice(0, 2)}:${t.slice(2, 4)}:${t.slice(4, 6)}.${ms}`
  ).toISOString()
  return { file, path, sizeBytes: statSync(path).size, createdAt, reason }
}

export function listBackups(dir: string): BackupInfo[] {
  let files: string[] = []
  try {
    files = readdirSync(dir)
  } catch {
    return []
  }
  return files
    .map((f) => toInfo(dir, f))
    .filter((x): x is BackupInfo => !!x)
    .sort((a, b) => b.file.localeCompare(a.file))
}

/** Borra las copias automáticas más antiguas; nunca las protegidas (manuales y previas a migrar). */
export function prune(dir: string, keep: number): void {
  const auto = listBackups(dir).filter((b) => !isProtected(b.reason))
  for (const b of auto.slice(keep)) {
    try {
      unlinkSync(b.path)
    } catch {
      /* se intentará la próxima vez */
    }
  }
}
