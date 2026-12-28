import { randomUUID } from 'node:crypto'
import type { Song, SongBackgrounds, SongInput, SongQuery, SongSummary } from '@shared/types'
import { parseMotion } from '@shared/motion'
import { parseFormat } from '@shared/format'
import { type Db, nowIso } from '../db'

interface Row {
  id: string
  title: string
  author: string
  copyright: string
  ccli: string
  lyrics: string
  tags: string
  notes: string
  folder_id: string | null
  favorite: number
  backgrounds: string
  song_order: string
  template_id: string | null
  motion: string | null
  format: string | null
  created_at: string
  updated_at: string
}

function parseTags(s: string): string[] {
  try {
    const v = JSON.parse(s)
    return Array.isArray(v) ? v.map(String) : []
  } catch {
    return []
  }
}

function parseBackgrounds(s: string): SongBackgrounds {
  try {
    const v = JSON.parse(s) as Partial<SongBackgrounds>
    return { song: typeof v.song === 'string' ? v.song : null, slides: v.slides && typeof v.slides === 'object' ? v.slides : {} }
  } catch {
    return { song: null, slides: {} }
  }
}

const toSong = (r: Row): Song => ({
  id: r.id,
  title: r.title,
  author: r.author,
  copyright: r.copyright,
  ccli: r.ccli,
  lyrics: r.lyrics,
  tags: parseTags(r.tags),
  notes: r.notes,
  folderId: r.folder_id,
  favorite: !!r.favorite,
  backgrounds: parseBackgrounds(r.backgrounds),
  order: r.song_order ?? '',
  templateId: r.template_id ?? null,
  motion: parseMotion(r.motion ?? '{}'),
  format: parseFormat(r.format ?? '{}'),
  createdAt: r.created_at,
  updatedAt: r.updated_at
})

/**
 * Convierte lo que escribe el usuario en una consulta FTS5 segura:
 * cada palabra se busca como prefijo y todas deben aparecer.
 */
export function toFtsQuery(q: string): string {
  const words = q
    .normalize('NFC')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .slice(0, 12)
  return words.map((w) => `"${w.replace(/"/g, '')}"*`).join(' ')
}

const collator = new Intl.Collator('es', { sensitivity: 'base', numeric: true })

export class SongsRepo {
  constructor(private db: Db) {}

  list(query: SongQuery = {}): SongSummary[] {
    const where: string[] = []
    const params: Record<string, string | number | null> = {}
    let from = 'songs s'
    const fts = query.q ? toFtsQuery(query.q) : ''
    if (fts) {
      from = 'songs_fts f JOIN songs s ON s.rowid = f.rowid'
      where.push('songs_fts MATCH :fts')
      params.fts = fts
    }
    if (query.favorites) where.push('s.favorite = 1')
    if (query.folderId !== undefined) {
      if (query.folderId === null) where.push('s.folder_id IS NULL')
      else {
        where.push('s.folder_id = :folder')
        params.folder = query.folderId
      }
    }
    params.limit = query.limit ?? 2000
    const sql = `SELECT s.id, s.title, s.author, s.tags, s.favorite, s.folder_id, s.updated_at
      FROM ${from} ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
      ${fts ? 'ORDER BY bm25(songs_fts, 10, 4, 1, 3)' : ''} LIMIT :limit`
    const rows = this.db.all<Pick<Row, 'id' | 'title' | 'author' | 'tags' | 'favorite' | 'folder_id' | 'updated_at'>>(
      sql,
      params
    )
    const out = rows.map((r) => ({
      id: r.id,
      title: r.title,
      author: r.author,
      tags: parseTags(r.tags),
      favorite: !!r.favorite,
      folderId: r.folder_id,
      updatedAt: r.updated_at
    }))
    // Sin búsqueda: orden alfabético español (á = a, ñ después de n).
    if (!fts) out.sort((a, b) => collator.compare(a.title, b.title))
    return out
  }

  get(id: string): Song {
    const r = this.db.get<Row>('SELECT * FROM songs WHERE id = ?', [id])
    if (!r) throw new Error('La canción no existe o fue eliminada')
    return toSong(r)
  }

  create(input: SongInput): Song {
    const id = randomUUID()
    const t = nowIso()
    this.db.run(
      `INSERT INTO songs (id, title, author, copyright, ccli, lyrics, tags, notes, folder_id, favorite, backgrounds, song_order, template_id, motion, format, created_at, updated_at)
       VALUES (:id, :title, :author, :copyright, :ccli, :lyrics, :tags, :notes, :folder, :fav, :bgs, :ord, :tpl, :mo, :fmt, :t, :t)`,
      {
        id,
        title: input.title.trim(),
        author: input.author ?? '',
        copyright: input.copyright ?? '',
        ccli: input.ccli ?? '',
        lyrics: input.lyrics ?? '',
        tags: JSON.stringify(input.tags ?? []),
        notes: input.notes ?? '',
        folder: input.folderId ?? null,
        fav: input.favorite ?? false,
        bgs: JSON.stringify(input.backgrounds ?? { song: null, slides: {} }),
        ord: (input.order ?? '').trim(),
        tpl: input.templateId ?? null,
        mo: JSON.stringify(parseMotion(input.motion ?? {})),
        fmt: JSON.stringify(parseFormat(input.format ?? {})),
        t
      }
    )
    return this.get(id)
  }

  update(id: string, patch: Partial<SongInput>): Song {
    const cur = this.get(id)
    const next = { ...cur, ...patch }
    this.db.run(
      `UPDATE songs SET title=:title, author=:author, copyright=:copyright, ccli=:ccli, lyrics=:lyrics,
       tags=:tags, notes=:notes, folder_id=:folder, favorite=:fav, backgrounds=:bgs, song_order=:ord, template_id=:tpl, motion=:mo, format=:fmt, updated_at=:t WHERE id=:id`,
      {
        id,
        title: next.title.trim(),
        author: next.author,
        copyright: next.copyright,
        ccli: next.ccli,
        lyrics: next.lyrics,
        tags: JSON.stringify(next.tags),
        notes: next.notes,
        folder: next.folderId,
        fav: next.favorite,
        bgs: JSON.stringify(next.backgrounds),
        ord: (next.order ?? '').trim(),
        tpl: next.templateId ?? null,
        mo: JSON.stringify(parseMotion(next.motion ?? {})),
        fmt: JSON.stringify(parseFormat(next.format ?? {})),
        t: nowIso()
      }
    )
    return this.get(id)
  }

  setFavorite(id: string, fav: boolean): void {
    const r = this.db.run('UPDATE songs SET favorite = ?, updated_at = ? WHERE id = ?', [fav, nowIso(), id])
    if (!r.changes) throw new Error('La canción no existe')
  }

  remove(id: string): void {
    this.db.run('DELETE FROM songs WHERE id = ?', [id])
  }

  count(): number {
    return Number(this.db.get<{ n: number }>('SELECT COUNT(*) AS n FROM songs')?.n ?? 0)
  }
}
