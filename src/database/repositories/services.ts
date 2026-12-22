import { randomUUID } from 'node:crypto'
import type { Service, ServiceItem, ServiceItemInput, ServiceWithItems } from '@shared/types'
import { type Db, nowIso } from '../db'

interface ServiceRow {
  id: string
  name: string
  date: string | null
  notes: string
  created_at: string
  updated_at: string
}
interface ItemRow {
  id: string
  service_id: string
  position: number
  kind: ServiceItem['kind']
  ref_id: string | null
  title: string
  data: string
}

const toService = (r: ServiceRow): Service => ({
  id: r.id,
  name: r.name,
  date: r.date,
  notes: r.notes,
  createdAt: r.created_at,
  updatedAt: r.updated_at
})

const toItem = (r: ItemRow): ServiceItem => {
  let data: Record<string, unknown> = {}
  try {
    data = JSON.parse(r.data)
  } catch {
    data = {}
  }
  return { id: r.id, serviceId: r.service_id, position: r.position, kind: r.kind, refId: r.ref_id, title: r.title, data }
}

export { defaultServiceName } from '@shared/serviceDay'

export class ServicesRepo {
  constructor(private db: Db) {}

  list(): Service[] {
    return this.db.all<ServiceRow>('SELECT * FROM services ORDER BY updated_at DESC').map(toService)
  }

  exists(id: string): boolean {
    return !!this.db.get('SELECT 1 AS x FROM services WHERE id = ?', [id])
  }

  get(id: string): ServiceWithItems {
    const r = this.db.get<ServiceRow>('SELECT * FROM services WHERE id = ?', [id])
    if (!r) throw new Error('El servicio no existe')
    const items = this.db
      .all<ItemRow>('SELECT * FROM service_items WHERE service_id = ? ORDER BY position', [id])
      .map(toItem)
    return { ...toService(r), items }
  }

  create(name: string): ServiceWithItems {
    const id = randomUUID()
    const t = nowIso()
    this.db.run('INSERT INTO services (id, name, date, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)', [
      id,
      name.trim(),
      t.slice(0, 10),
      '',
      t,
      t
    ])
    return this.get(id)
  }

  private touch(id: string): void {
    this.db.run('UPDATE services SET updated_at = ? WHERE id = ?', [nowIso(), id])
  }

  rename(id: string, name: string): ServiceWithItems {
    this.db.run('UPDATE services SET name = ?, updated_at = ? WHERE id = ?', [name.trim(), nowIso(), id])
    return this.get(id)
  }

  remove(id: string): void {
    this.db.run('DELETE FROM services WHERE id = ?', [id])
  }

  duplicate(id: string): ServiceWithItems {
    return this.db.tx(() => {
      const src = this.get(id)
      const copy = this.create(src.name + ' (copia)')
      for (const it of src.items) this.insertItem(copy.id, it, it.position)
      return this.get(copy.id)
    })
  }

  private insertItem(serviceId: string, item: ServiceItemInput, position: number): string {
    const id = randomUUID()
    this.db.run(
      'INSERT INTO service_items (id, service_id, position, kind, ref_id, title, data) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [id, serviceId, position, item.kind, item.refId ?? null, item.title, JSON.stringify(item.data ?? {})]
    )
    return id
  }

  private renumber(serviceId: string, orderedIds: string[]): void {
    orderedIds.forEach((itemId, i) =>
      this.db.run('UPDATE service_items SET position = ? WHERE id = ? AND service_id = ?', [i, itemId, serviceId])
    )
  }

  private itemIds(serviceId: string): string[] {
    return this.db
      .all<{ id: string }>('SELECT id FROM service_items WHERE service_id = ? ORDER BY position', [serviceId])
      .map((r) => r.id)
  }

  private itemService(itemId: string): string {
    const r = this.db.get<{ service_id: string }>('SELECT service_id FROM service_items WHERE id = ?', [itemId])
    if (!r) throw new Error('El elemento ya no está en el servicio')
    return r.service_id
  }

  addItem(serviceId: string, item: ServiceItemInput, index?: number): ServiceWithItems {
    return this.db.tx(() => {
      if (!this.exists(serviceId)) throw new Error('El servicio no existe')
      const ids = this.itemIds(serviceId)
      const newId = this.insertItem(serviceId, item, ids.length)
      const at = index === undefined ? ids.length : Math.min(index, ids.length)
      ids.splice(at, 0, newId)
      this.renumber(serviceId, ids)
      this.touch(serviceId)
      return this.get(serviceId)
    })
  }

  removeItem(itemId: string): ServiceWithItems {
    return this.db.tx(() => {
      const sid = this.itemService(itemId)
      this.db.run('DELETE FROM service_items WHERE id = ?', [itemId])
      this.renumber(sid, this.itemIds(sid))
      this.touch(sid)
      return this.get(sid)
    })
  }

  moveItem(itemId: string, toIndex: number): ServiceWithItems {
    return this.db.tx(() => {
      const sid = this.itemService(itemId)
      const ids = this.itemIds(sid).filter((x) => x !== itemId)
      ids.splice(Math.min(toIndex, ids.length), 0, itemId)
      this.renumber(sid, ids)
      this.touch(sid)
      return this.get(sid)
    })
  }

  /** Cambia el título o los datos de un elemento (p. ej. el texto de una diapositiva de texto). */
  updateItem(itemId: string, patch: { title?: string; data?: Record<string, unknown> }): ServiceWithItems {
    return this.db.tx(() => {
      const sid = this.itemService(itemId)
      const it = this.get(sid).items.find((x) => x.id === itemId)!
      this.db.run('UPDATE service_items SET title = ?, data = ? WHERE id = ?', [(patch.title ?? it.title).trim(), JSON.stringify(patch.data ?? it.data), itemId])
      this.touch(sid)
      return this.get(sid)
    })
  }

  /** Pone exactamente esta lista de elementos (deshacer / rehacer). Conserva los ids para no perder la selección. */
  setItems(serviceId: string, items: (ServiceItemInput & { id?: string })[]): ServiceWithItems {
    return this.db.tx(() => {
      if (!this.exists(serviceId)) throw new Error('El servicio no existe')
      this.db.run('DELETE FROM service_items WHERE service_id = ?', [serviceId])
      items.forEach((it, i) => {
        const id = it.id && !this.db.get('SELECT 1 AS x FROM service_items WHERE id = ?', [it.id]) ? it.id : randomUUID()
        this.db.run('INSERT INTO service_items (id, service_id, position, kind, ref_id, title, data) VALUES (?, ?, ?, ?, ?, ?, ?)', [
          id, serviceId, i, it.kind, it.refId ?? null, it.title, JSON.stringify(it.data ?? {})
        ])
      })
      this.touch(serviceId)
      return this.get(serviceId)
    })
  }

  duplicateItem(itemId: string): ServiceWithItems {
    return this.db.tx(() => {
      const sid = this.itemService(itemId)
      const it = this.get(sid).items.find((x) => x.id === itemId)!
      return this.addItem(sid, it, it.position + 1)
    })
  }
}
