import { randomUUID } from 'node:crypto'
import { type Db, nowIso } from '../db'

interface Row { id: string; name: string; config: string; created_at: string; folder_id?: string | null }

/**
 * Elementos con nombre + ajustes en JSON (fuentes, temporizadores…).
 * Los ajustes guardados se completan con los valores por defecto: así un ajuste nuevo nunca rompe uno antiguo.
 */
export class ConfigItemsRepo<C extends object> {
  constructor(
    protected db: Db,
    private table: 'feeds' | 'timers' | 'alerts' | 'templates',
    private defaults: C,
    private msg: { noName: string; missing: string }
  ) {}

  private toItem(r: Row): C & { id: string; name: string; createdAt: string; folder?: string | null } {
    let cfg: Partial<C> = {}
    try {
      cfg = JSON.parse(r.config) as Partial<C>
    } catch {
      /* ajustes ilegibles: valores por defecto */
    }
    delete (cfg as { folder?: unknown }).folder
    return { ...this.defaults, ...cfg, id: r.id, name: r.name, createdAt: r.created_at, ...(r.folder_id !== undefined ? { folder: r.folder_id } : {}) }
  }

  list(): (C & { id: string; name: string; createdAt: string; folder?: string | null })[] {
    return this.db.all<Row>(`SELECT * FROM ${this.table} ORDER BY name COLLATE NOCASE`).map((r) => this.toItem(r))
  }

  get(id: string): C & { id: string; name: string; createdAt: string; folder?: string | null } {
    const r = this.db.get<Row>(`SELECT * FROM ${this.table} WHERE id = ?`, [id])
    if (!r) throw new Error(this.msg.missing)
    return this.toItem(r)
  }

  save(input: C & { name: string }, id?: string): C & { id: string; name: string; createdAt: string; folder?: string | null } {
    const name = input.name.trim()
    if (!name) throw new Error(this.msg.noName)
    const { name: _n, ...rest } = input as C & { name: string; id?: unknown; createdAt?: unknown }
    delete (rest as { id?: unknown }).id
    delete (rest as { createdAt?: unknown }).createdAt
    delete (rest as { folder?: unknown }).folder
    const config = JSON.stringify({ ...this.defaults, ...rest })
    if (id) {
      const r = this.db.run(`UPDATE ${this.table} SET name = ?, config = ? WHERE id = ?`, [name, config, id])
      if (!r.changes) throw new Error(this.msg.missing)
      return this.get(id)
    }
    const nid = randomUUID()
    this.db.run(`INSERT INTO ${this.table} (id, name, config, created_at) VALUES (?, ?, ?, ?)`, [nid, name, config, nowIso()])
    return this.get(nid)
  }

  remove(id: string): void {
    this.db.run(`DELETE FROM ${this.table} WHERE id = ?`, [id])
  }
}
