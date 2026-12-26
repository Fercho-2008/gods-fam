import { randomUUID } from 'node:crypto'
import { basename, extname } from 'node:path'
import type { MediaFit, MediaItem, MediaKind, MediaLib } from '@shared/types'
import { type Db, nowIso } from '../db'
import { LIVE_SPEC } from '@shared/shop'

export const IMAGE_EXT = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp']
export const VIDEO_EXT = ['mp4', 'webm', 'mov', 'm4v', 'mkv', 'ogv']

export function mediaKind(path: string): MediaKind | null {
  const e = extname(path).slice(1).toLowerCase()
  return IMAGE_EXT.includes(e) ? 'image' : VIDEO_EXT.includes(e) ? 'video' : null
}

interface Row { online?: string | null; id: string; kind: MediaKind; name: string; path: string; loop: number; in_media: number; in_backgrounds: number; thumb_at: number | null; fit: string | null; created_at: string }
const toItem = (r: Row): MediaItem => ({
  id: r.id, kind: r.kind, online: r.online && LIVE_SPEC.test(r.online) ? r.online : null, name: r.name, path: r.path, loop: !!r.loop, inMedia: !!r.in_media, inBackgrounds: !!r.in_backgrounds, thumbAt: r.thumb_at ?? null,
  fit: r.fit === 'contain' || r.fit === 'fill' || r.fit === 'cover' ? r.fit : null, createdAt: r.created_at
})
const COL: Record<MediaLib, string> = { media: 'in_media', backgrounds: 'in_backgrounds' }

/** Biblioteca de medios: guarda solo la ruta del archivo (los archivos no se copian dentro de la base de datos). */
export class MediaRepo {
  constructor(private db: Db) {}

  /** Sin biblioteca: todos (para resolver fondos y elementos del servicio). */
  list(kind?: MediaKind, lib?: MediaLib): MediaItem[] {
    const where: string[] = []
    const params: string[] = []
    if (kind) {
      where.push('kind = ?')
      params.push(kind)
    }
    if (lib) where.push(`${COL[lib]} = 1`)
    return this.db
      .all<Row>(`SELECT * FROM media ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY kind, name COLLATE NOCASE`, params)
      .map(toItem)
  }

  get(id: string): MediaItem | null {
    const r = this.db.get<Row>('SELECT * FROM media WHERE id = ?', [id])
    return r ? toItem(r) : null
  }

  /** Añade archivos; los que ya estaban se devuelven sin duplicarlos. Los de tipo no admitido se ignoran. */
  add(paths: string[], lib: MediaLib = 'backgrounds'): MediaItem[] {
    const out: MediaItem[] = []
    this.db.tx(() => {
      for (const p of paths) {
        const kind = mediaKind(p)
        if (!kind) continue
        const existing = this.db.get<Row>('SELECT * FROM media WHERE path = ?', [p])
        if (existing) {
          this.db.run(`UPDATE media SET ${COL[lib]} = 1 WHERE id = ?`, [existing.id])
          out.push(this.get(existing.id)!)
          continue
        }
        const id = randomUUID()
        this.db.run('INSERT INTO media (id, kind, name, path, in_media, in_backgrounds, created_at) VALUES (?,?,?,?,?,?,?)', [
          id, kind, basename(p, extname(p)), p, lib === 'media' ? 1 : 0, lib === 'backgrounds' ? 1 : 0, nowIso()
        ])
        out.push(this.get(id)!)
      }
    })
    return out
  }

  /** Marca un elemento como fondo en línea de GOD'S FAM MEDIA (o lo desmarca con null). */
  setOnline(id: string, spec: string | null): void {
    if (spec !== null && !LIVE_SPEC.test(spec)) throw new Error('Fondo en línea no válido')
    this.db.run('UPDATE media SET online = ? WHERE id = ?', [spec, id])
  }

  /** Cambia el nombre que se ve (el archivo del ordenador no se renombra) o el fotograma de la miniatura. */
  update(id: string, patch: { name?: string; thumbAt?: number | null; fit?: MediaFit | null }): MediaItem {
    if (patch.fit !== undefined) this.db.run('UPDATE media SET fit = ? WHERE id = ?', [patch.fit, id])
    if (patch.name !== undefined) {
      const name = patch.name.trim()
      if (!name) throw new Error('El nombre no puede quedar vacío')
      this.db.run('UPDATE media SET name = ? WHERE id = ?', [name, id])
    }
    if (patch.thumbAt !== undefined) this.db.run('UPDATE media SET thumb_at = ? WHERE id = ?', [patch.thumbAt, id])
    const m = this.get(id)
    if (!m) throw new Error('El archivo ya no está en la biblioteca')
    return m
  }

  /** Vídeo en bucle (true) o una sola vez (false, por defecto). */
  setLoop(id: string, loop: boolean): MediaItem {
    this.db.run('UPDATE media SET loop = ? WHERE id = ?', [loop ? 1 : 0, id])
    const m = this.get(id)
    if (!m) throw new Error('El archivo ya no está en la biblioteca')
    return m
  }

  /** Pone o quita el archivo de una biblioteca. Si ya no está en ninguna, se olvida (el archivo del ordenador no se borra). */
  setLibrary(id: string, lib: MediaLib, on: boolean): MediaItem | null {
    this.db.run(`UPDATE media SET ${COL[lib]} = ? WHERE id = ?`, [on ? 1 : 0, id])
    const m = this.get(id)
    if (m && !m.inMedia && !m.inBackgrounds) {
      this.remove(id)
      return null
    }
    return m
  }

  remove(id: string): void {
    this.db.run('DELETE FROM media WHERE id = ?', [id])
  }
}
