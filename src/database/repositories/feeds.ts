import { randomUUID } from 'node:crypto'
import type { Feed, FeedConfig, FeedInput } from '@shared/types'
import { type Db, nowIso } from '../db'

interface Row { id: string; name: string; config: string; created_at: string }

export const DEFAULT_FEED: FeedConfig = {
  videoDeviceId: null, videoLabel: '', audioDeviceId: null, audioLabel: '', width: null, height: null, fps: null, aspect: 'auto', volume: 1, muted: false
}

function parseConfig(s: string): FeedConfig {
  try {
    return { ...DEFAULT_FEED, ...(JSON.parse(s) as Partial<FeedConfig>) }
  } catch {
    return { ...DEFAULT_FEED }
  }
}

const toFeed = (r: Row): Feed => ({ ...parseConfig(r.config), id: r.id, name: r.name, createdAt: r.created_at })
const configOf = (f: FeedInput): FeedConfig => {
  const { name: _n, ...rest } = f
  return { ...DEFAULT_FEED, ...rest }
}

/** Fuentes en directo: solo se guardan sus ajustes (qué dispositivo, resolución, sonido…). */
export class FeedsRepo {
  constructor(private db: Db) {}

  list(): Feed[] {
    return this.db.all<Row>('SELECT * FROM feeds ORDER BY name COLLATE NOCASE').map(toFeed)
  }

  get(id: string): Feed {
    const r = this.db.get<Row>('SELECT * FROM feeds WHERE id = ?', [id])
    if (!r) throw new Error('La fuente ya no existe')
    return toFeed(r)
  }

  save(input: FeedInput, id?: string): Feed {
    const name = input.name.trim()
    if (!name) throw new Error('Ponle un nombre a la fuente')
    const config = JSON.stringify(configOf(input))
    if (id) {
      const r = this.db.run('UPDATE feeds SET name = ?, config = ? WHERE id = ?', [name, config, id])
      if (!r.changes) throw new Error('La fuente ya no existe')
      return this.get(id)
    }
    const nid = randomUUID()
    this.db.run('INSERT INTO feeds (id, name, config, created_at) VALUES (?, ?, ?, ?)', [nid, name, config, nowIso()])
    return this.get(nid)
  }

  remove(id: string): void {
    this.db.run('DELETE FROM feeds WHERE id = ?', [id])
  }
}
