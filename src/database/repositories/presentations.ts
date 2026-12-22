import { randomUUID } from 'node:crypto'
import type { PresentationFile } from '@shared/types'
import { type Db, nowIso } from '../db'

interface Row { id: string; name: string; source: string; file_name: string; slides: number; ratio: number; created_at: string }

const toItem = (r: Row): PresentationFile => ({
  id: r.id,
  name: r.name,
  source: r.source === 'pdf' ? 'pdf' : 'powerpoint',
  fileName: r.file_name,
  slides: r.slides,
  ratio: r.ratio,
  createdAt: r.created_at
})

/** Presentaciones importadas: cada diapositiva es una imagen en %APPDATA%\GodsFam\presentations\<id>\001.png… */
export class PresentationsRepo {
  constructor(private db: Db) {}

  list(): PresentationFile[] {
    return this.db.all<Row>('SELECT * FROM presentations ORDER BY name COLLATE NOCASE').map(toItem)
  }

  get(id: string): PresentationFile {
    const r = this.db.get<Row>('SELECT * FROM presentations WHERE id = ?', [id])
    if (!r) throw new Error('La presentación ya no existe')
    return toItem(r)
  }

  /** Id nuevo (la carpeta de imágenes se crea con él antes de guardar la fila). */
  newId(): string {
    return randomUUID()
  }

  add(p: Omit<PresentationFile, 'createdAt'>): PresentationFile {
    this.db.run('INSERT INTO presentations (id, name, source, file_name, slides, ratio, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [
      p.id, p.name, p.source, p.fileName, p.slides, p.ratio, nowIso()
    ])
    return this.get(p.id)
  }

  rename(id: string, name: string): PresentationFile {
    const n = name.trim()
    if (!n) throw new Error('Ponle un nombre')
    this.db.run('UPDATE presentations SET name = ? WHERE id = ?', [n, id])
    return this.get(id)
  }

  remove(id: string): void {
    this.db.run('DELETE FROM presentations WHERE id = ?', [id])
  }
}
