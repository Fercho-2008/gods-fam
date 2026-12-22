import { randomUUID } from 'node:crypto'
import type { TrashItem } from '@shared/types'
import { type Db, nowIso } from '../db'

type RowData = Record<string, unknown>
interface TrashRow { id: string; kind: 'song' | 'service'; title: string; data: string; deleted_at: string }

/** Días que se guardan las cosas borradas antes de quitarlas del todo. */
export const TRASH_DAYS = 60

/**
 * Papelera: al borrar una canción o un servicio se guarda una copia exacta de sus filas.
 * «Recuperar» la vuelve a poner con el mismo id (los servicios que usaban la canción vuelven a funcionar).
 */
export class TrashRepo {
  constructor(private db: Db) {}

  list(): TrashItem[] {
    return this.db
      .all<TrashRow>('SELECT id, kind, title, deleted_at FROM trash ORDER BY deleted_at DESC')
      .map((r) => ({ id: r.id, kind: r.kind, title: r.title, deletedAt: r.deleted_at }))
  }

  private put(kind: 'song' | 'service', title: string, data: unknown): void {
    this.db.run('INSERT INTO trash (id, kind, title, data, deleted_at) VALUES (?, ?, ?, ?, ?)', [randomUUID(), kind, title, JSON.stringify(data), nowIso()])
  }

  /** Borra la canción guardando antes una copia en la papelera. */
  trashSong(id: string): void {
    this.db.tx(() => {
      const row = this.db.get<RowData>('SELECT * FROM songs WHERE id = ?', [id])
      if (!row) return
      this.put('song', String(row.title), row)
      this.db.run('DELETE FROM songs WHERE id = ?', [id])
    })
  }

  /** Borra el servicio (y sus elementos) guardando antes una copia en la papelera. */
  trashService(id: string): void {
    this.db.tx(() => {
      const row = this.db.get<RowData>('SELECT * FROM services WHERE id = ?', [id])
      if (!row) return
      const items = this.db.all<RowData>('SELECT * FROM service_items WHERE service_id = ? ORDER BY position', [id])
      this.put('service', String(row.name), { service: row, items })
      this.db.run('DELETE FROM services WHERE id = ?', [id])
    })
  }

  private insert(table: string, row: RowData): void {
    // solo columnas que existen hoy en la tabla (una copia antigua puede tener menos)
    const cols = this.db.all<{ name: string }>(`PRAGMA table_info(${table})`).map((c) => c.name).filter((c) => c in row)
    const vals = cols.map((c) => row[c] as string | number | null)
    this.db.run(`INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`, vals)
  }

  /** Vuelve a poner lo borrado. Devuelve qué era y su id. */
  restore(trashId: string): { kind: 'song' | 'service'; id: string } {
    return this.db.tx(() => {
      const t = this.db.get<TrashRow>('SELECT * FROM trash WHERE id = ?', [trashId])
      if (!t) throw new Error('Ya no está en la papelera')
      const data = JSON.parse(t.data) as RowData
      let id: string
      if (t.kind === 'song') {
        id = String(data.id)
        if (this.db.get('SELECT 1 AS x FROM songs WHERE id = ?', [id])) throw new Error('Esa canción ya existe')
        if (data.folder_id && !this.db.get('SELECT 1 AS x FROM folders WHERE id = ?', [data.folder_id as string])) data.folder_id = null
        if (data.template_id && !this.db.get('SELECT 1 AS x FROM templates WHERE id = ?', [data.template_id as string])) data.template_id = null
        this.insert('songs', data)
      } else {
        const svc = data.service as RowData
        const items = (data.items as RowData[]) ?? []
        id = String(svc.id)
        if (this.db.get('SELECT 1 AS x FROM services WHERE id = ?', [id])) throw new Error('Ese servicio ya existe')
        this.insert('services', svc)
        for (const it of items) this.insert('service_items', it)
      }
      this.db.run('DELETE FROM trash WHERE id = ?', [trashId])
      return { kind: t.kind, id }
    })
  }

  /** Quita de la papelera para siempre. */
  purge(trashId: string): void {
    this.db.run('DELETE FROM trash WHERE id = ?', [trashId])
  }

  /** Quita lo que lleva más de TRASH_DAYS días (se llama al arrancar). */
  purgeOld(days = TRASH_DAYS): number {
    const limit = new Date(Date.now() - days * 86_400_000).toISOString()
    return Number(this.db.run('DELETE FROM trash WHERE deleted_at < ?', [limit]).changes)
  }
}
