import { randomUUID } from 'node:crypto'
import { basename, extname } from 'node:path'
import type { FolderPlace, MediaFit, MediaFolder, MediaItem, MediaKind, MediaLib } from '@shared/types'
import { type Db, nowIso } from '../db'
import { LIVE_SPEC } from '@shared/shop'

export const IMAGE_EXT = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp']
export const VIDEO_EXT = ['mp4', 'webm', 'mov', 'm4v', 'mkv', 'ogv']

export function mediaKind(path: string): MediaKind | null {
  const e = extname(path).slice(1).toLowerCase()
  return IMAGE_EXT.includes(e) ? 'image' : VIDEO_EXT.includes(e) ? 'video' : null
}

interface Row { folder_media?: string | null; folder_bg?: string | null; online?: string | null; id: string; kind: MediaKind; name: string; path: string; loop: number; in_media: number; in_backgrounds: number; thumb_at: number | null; fit: string | null; created_at: string }
const toItem = (r: Row): MediaItem => ({
  id: r.id, kind: r.kind, online: r.online && LIVE_SPEC.test(r.online) ? r.online : null, name: r.name, path: r.path, loop: !!r.loop, inMedia: !!r.in_media, inBackgrounds: !!r.in_backgrounds, folderMedia: r.folder_media ?? null, folderBg: r.folder_bg ?? null, thumbAt: r.thumb_at ?? null,
  fit: r.fit === 'contain' || r.fit === 'fill' || r.fit === 'cover' ? r.fit : null, createdAt: r.created_at
})
const COL: Record<MediaLib, string> = { media: 'in_media', backgrounds: 'in_backgrounds' }
const FOLDER_COL: Record<MediaLib, string> = { media: 'folder_media', backgrounds: 'folder_bg' }
/** En qué sitio puede estar la carpeta de un archivo: en Fondos, la de Fondos; en Medios, la de su tipo. */
const placeFor = (lib: MediaLib, kind: MediaKind): FolderPlace => (lib === 'backgrounds' ? 'backgrounds' : kind)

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
  add(paths: string[], lib: MediaLib = 'backgrounds', folderId: string | null = null): MediaItem[] {
    const out: MediaItem[] = []
    this.db.tx(() => {
      for (const p of paths) {
        const kind = mediaKind(p)
        if (!kind) continue
        const existing = this.db.get<Row>('SELECT * FROM media WHERE path = ?', [p])
        if (existing) {
          this.db.run(`UPDATE media SET ${COL[lib]} = 1 WHERE id = ?`, [existing.id])
          if (folderId) this.move([existing.id], lib, folderId)
          out.push(this.get(existing.id)!)
          continue
        }
        const id = randomUUID()
        this.db.run('INSERT INTO media (id, kind, name, path, in_media, in_backgrounds, created_at) VALUES (?,?,?,?,?,?,?)', [
          id, kind, basename(p, extname(p)), p, lib === 'media' ? 1 : 0, lib === 'backgrounds' ? 1 : 0, nowIso()
        ])
        if (folderId) this.move([id], lib, folderId)
        out.push(this.get(id)!)
      }
    })
    return out
  }

  // --- carpetas (un solo nivel, como en los programas de proyección de siempre)
  folders(place: FolderPlace): MediaFolder[] {
    return this.db.all<MediaFolder>('SELECT id, place, name FROM media_folders WHERE place = ? ORDER BY name COLLATE NOCASE', [place])
  }

  /** Crea una carpeta o le cambia el nombre. */
  saveFolder(place: FolderPlace, name: string, id?: string): MediaFolder {
    const n = name.trim()
    if (!n) throw new Error('La carpeta necesita un nombre')
    if (id) {
      if (!this.db.run('UPDATE media_folders SET name = ? WHERE id = ?', [n, id]).changes) throw new Error('Esa carpeta ya no existe')
    } else {
      id = randomUUID()
      this.db.run('INSERT INTO media_folders (id, place, name, created_at) VALUES (?,?,?,?)', [id, place, n, nowIso()])
    }
    return this.db.get<MediaFolder>('SELECT id, place, name FROM media_folders WHERE id = ?', [id])!
  }

  /** Borra la carpeta; lo que tenía dentro vuelve fuera de carpetas (no se quita nada de la biblioteca). */
  removeFolder(id: string): void {
    this.db.tx(() => {
      this.db.run('UPDATE media SET folder_media = NULL WHERE folder_media = ?', [id])
      this.db.run('UPDATE media SET folder_bg = NULL WHERE folder_bg = ?', [id])
      this.db.run('DELETE FROM media_folders WHERE id = ?', [id])
    })
  }

  /** Mueve archivos a una carpeta de esa biblioteca (null = fuera de carpetas). Los que no encajan se dejan como están. */
  move(ids: string[], lib: MediaLib, folderId: string | null): number {
    const folder = folderId ? this.db.get<{ place: FolderPlace }>('SELECT place FROM media_folders WHERE id = ?', [folderId]) : null
    if (folderId && !folder) throw new Error('Esa carpeta ya no existe')
    let n = 0
    for (const id of ids) {
      const m = this.get(id)
      if (!m || (folder && folder.place !== placeFor(lib, m.kind))) continue
      n += this.db.run(`UPDATE media SET ${FOLDER_COL[lib]} = ? WHERE id = ?`, [folderId, id]).changes
    }
    return n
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
    if (!on) this.db.run(`UPDATE media SET ${FOLDER_COL[lib]} = NULL WHERE id = ?`, [id])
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
