/**
 * Única puerta de acceso a SQLite. Usa `node:sqlite` (incluido en Electron 45 / Node 24),
 * así no hay módulos nativos que compilar. Si algún día hay que cambiar a better-sqlite3,
 * solo se modifica este archivo.
 */
import { DatabaseSync, type SQLInputValue } from 'node:sqlite'

export type Param = SQLInputValue | boolean | undefined
export type Params = Record<string, Param> | Param[]

function normalize(v: Param): SQLInputValue {
  if (v === undefined) return null
  if (typeof v === 'boolean') return v ? 1 : 0
  return v
}

function bind(params?: Params): SQLInputValue[] | [Record<string, SQLInputValue>] {
  if (!params) return []
  if (Array.isArray(params)) return params.map(normalize)
  const o: Record<string, SQLInputValue> = {}
  for (const [k, v] of Object.entries(params)) o[k] = normalize(v)
  return [o]
}

export class Db {
  readonly raw: DatabaseSync
  private depth = 0

  constructor(readonly path: string) {
    this.raw = new DatabaseSync(path)
    if (path !== ':memory:') this.raw.exec('PRAGMA journal_mode = WAL')
    this.raw.exec('PRAGMA foreign_keys = ON; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 3000')
  }

  exec(sql: string): void {
    this.raw.exec(sql)
  }

  run(sql: string, params?: Params): { changes: number } {
    const r = this.raw.prepare(sql).run(...(bind(params) as SQLInputValue[]))
    return { changes: Number(r.changes) }
  }

  get<T>(sql: string, params?: Params): T | undefined {
    return this.raw.prepare(sql).get(...(bind(params) as SQLInputValue[])) as T | undefined
  }

  all<T>(sql: string, params?: Params): T[] {
    return this.raw.prepare(sql).all(...(bind(params) as SQLInputValue[])) as T[]
  }

  /** Transacción anidable (usa SAVEPOINT dentro de otra transacción). */
  tx<T>(fn: () => T): T {
    const sp = `sp${this.depth}`
    this.exec(this.depth === 0 ? 'BEGIN IMMEDIATE' : `SAVEPOINT ${sp}`)
    this.depth++
    try {
      const out = fn()
      this.depth--
      this.exec(this.depth === 0 ? 'COMMIT' : `RELEASE ${sp}`)
      return out
    } catch (e) {
      this.depth--
      this.exec(this.depth === 0 ? 'ROLLBACK' : `ROLLBACK TO ${sp}; RELEASE ${sp}`)
      throw e
    }
  }

  get userVersion(): number {
    return Number(this.get<{ user_version: number }>('PRAGMA user_version')?.user_version ?? 0)
  }

  set userVersion(v: number) {
    this.exec(`PRAGMA user_version = ${Math.trunc(v)}`)
  }

  sqliteVersion(): string {
    return this.get<{ v: string }>('SELECT sqlite_version() AS v')?.v ?? '?'
  }

  quickCheck(): { ok: boolean; detail: string } {
    const rows = this.all<{ quick_check: string }>('PRAGMA quick_check')
    const detail = rows.map((r) => r.quick_check).join('; ')
    return { ok: detail === 'ok', detail }
  }

  close(): void {
    if (this.raw.isOpen) this.raw.close()
  }
}

export const nowIso = (): string => new Date().toISOString()
