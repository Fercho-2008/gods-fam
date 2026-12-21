import { randomUUID } from 'node:crypto'
import { basename, extname } from 'node:path'
import type { MediaItem, MediaKind } from '@shared/types'
import { type Db, nowIso } from '../db'

export const IMAGE_EXT = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp']
export const VIDEO_EXT = ['mp4', 'webm', 'mov', 'm4v', 'mkv', 'ogv']

export function mediaKind(path: string): MediaKind | null {
  const e = extname(path).slice(1).toLowerCase()
  return IMAGE_EXT.includes(e) ? 'image' : VIDEO_EXT.includes(e) ? 'video' : null
}

interface Row { id: string; kind: MediaKind; name: string; path: string; loop: number; created_at: string }
const toItem = (r: Row): MediaItem => ({ id: r.id, kind: r.kind, name: r.name, path: r.path, loop: !!r.loop, createdAt: r.created_at })

/** Biblioteca de medios: guarda solo la ruta del archivo (los archivos no se copian dentro de la base de datos). */
export class MediaRepo {
  constructor(private db: Db) {}

  list(kind?: MediaKind): MediaItem[] {
    return (kind
      ? this.db.all<Row>('SELECT * FROM media WHERE kind = ? ORDER BY name COLLATE NOCASE', [kind])
      : this.db.all<Row>('SELECT * FROM media ORDER BY kind, name COLLATE NOCASE')
    ).map(toItem)
  }

  get(id: string): MediaItem | null {
    const r = this.db.get<Row>('SELECT * FROM media WHERE id = ?', [id])
    return r ? toItem(r) : null
  }

  /** Añade archivos; los que ya estaban se devuelven sin duplicarlos. Los de tipo no admitido se ignoran. */
  add(paths: string[]): MediaItem[] {
    const out: MediaItem[] = []
    this.db.tx(() => {
      for (const p of paths) {
        const kind = mediaKind(p)
        if (!kind) continue
        const existing = this.db.get<Row>('SELECT * FROM media WHERE path = ?', [p])
        if (existing) {
          out.push(toItem(existing))
          continue
        }
        const id = randomUUID()
        this.db.run('INSERT INTO media (id, kind, name, path, created_at) VALUES (?,?,?,?,?)', [id, kind, basename(p, extname(p)), p, nowIso()])
        out.push(this.get(id)!)
      }
    })
    return out
  }

  /** Vídeo en bucle (true) o una sola vez (false, por defecto). */
  setLoop(id: string, loop: boolean): MediaItem {
    this.db.run('UPDATE media SET loop = ? WHERE id = ?', [loop ? 1 : 0, id])
    const m = this.get(id)
    if (!m) throw new Error('El archivo ya no está en la biblioteca')
    return m
  }

  remove(id: string): void {
    this.db.run('DELETE FROM media WHERE id = ?', [id])
  }
}
