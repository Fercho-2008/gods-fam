import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { dirname } from 'node:path'
import type { Logger } from '../logger'

export interface MemoryItem {
  id: string
  text: string
  at: string
}

const MAX = 60

/**
 * Memoria duradera de SION (compartida por SION, SHALOM y EDÉN): solo lo que el usuario pide recordar.
 * Archivo JSON en los datos del usuario (%APPDATA%\GodsFam\sion\memoria.json), escrito de forma segura (temporal + renombrar).
 */
export class SionMemory {
  constructor(
    private file: string,
    private log: Logger
  ) {}

  list(): MemoryItem[] {
    try {
      if (!existsSync(this.file)) return []
      const j = JSON.parse(readFileSync(this.file, 'utf8')) as { items?: MemoryItem[] }
      return Array.isArray(j.items) ? j.items.filter((x) => x && typeof x.text === 'string' && typeof x.id === 'string') : []
    } catch (e) {
      this.log.warn(`SION memoria: no se pudo leer (${e instanceof Error ? e.message : e})`)
      return []
    }
  }

  private save(items: MemoryItem[]): void {
    mkdirSync(dirname(this.file), { recursive: true })
    const tmp = this.file + '.tmp'
    writeFileSync(tmp, JSON.stringify({ version: 1, items }, null, 2), 'utf8')
    renameSync(tmp, this.file)
  }

  add(text: string): MemoryItem[] {
    const t = text.trim().replace(/\s+/g, ' ')
    const items = this.list()
    if (t && !items.some((x) => x.text.toLowerCase() === t.toLowerCase())) {
      items.push({ id: randomUUID(), text: t, at: new Date().toISOString() })
      this.save(items.slice(-MAX))
    }
    return this.list()
  }

  remove(id: string): MemoryItem[] {
    const items = this.list()
    const next = items.filter((x) => x.id !== id)
    if (next.length !== items.length) this.save(next)
    return next
  }
}
