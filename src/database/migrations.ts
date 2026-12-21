/**
 * Migraciones numeradas. REGLAS:
 *  - Nunca modificar una migración publicada; añadir una nueva.
 *  - Nunca borrar datos sin copia previa (index.ts hace copia antes de migrar).
 *  - Cada migración se ejecuta dentro de una transacción.
 */
import type { Db } from './db'

export interface Migration {
  version: number
  name: string
  up: (db: Db) => void
}

export const migrations: Migration[] = [
  {
    version: 1,
    name: 'Esquema inicial: configuración, carpetas, canciones, servicios',
    up: (db) =>
      db.exec(`
        CREATE TABLE settings (
          key   TEXT PRIMARY KEY,
          value TEXT NOT NULL
        );

        CREATE TABLE folders (
          id        TEXT PRIMARY KEY,
          kind      TEXT NOT NULL,
          name      TEXT NOT NULL,
          parent_id TEXT REFERENCES folders(id) ON DELETE CASCADE
        );
        CREATE INDEX folders_kind ON folders(kind);

        CREATE TABLE songs (
          id         TEXT PRIMARY KEY,
          title      TEXT NOT NULL,
          author     TEXT NOT NULL DEFAULT '',
          copyright  TEXT NOT NULL DEFAULT '',
          ccli       TEXT NOT NULL DEFAULT '',
          lyrics     TEXT NOT NULL DEFAULT '',
          tags       TEXT NOT NULL DEFAULT '[]',
          notes      TEXT NOT NULL DEFAULT '',
          folder_id  TEXT REFERENCES folders(id) ON DELETE SET NULL,
          favorite   INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
        CREATE INDEX songs_title ON songs(title COLLATE NOCASE);

        CREATE VIRTUAL TABLE songs_fts USING fts5(
          title, author, lyrics, tags,
          content='songs', content_rowid='rowid',
          tokenize='unicode61 remove_diacritics 2'
        );
        CREATE TRIGGER songs_ai AFTER INSERT ON songs BEGIN
          INSERT INTO songs_fts(rowid, title, author, lyrics, tags)
          VALUES (new.rowid, new.title, new.author, new.lyrics, new.tags);
        END;
        CREATE TRIGGER songs_ad AFTER DELETE ON songs BEGIN
          INSERT INTO songs_fts(songs_fts, rowid, title, author, lyrics, tags)
          VALUES ('delete', old.rowid, old.title, old.author, old.lyrics, old.tags);
        END;
        CREATE TRIGGER songs_au AFTER UPDATE ON songs BEGIN
          INSERT INTO songs_fts(songs_fts, rowid, title, author, lyrics, tags)
          VALUES ('delete', old.rowid, old.title, old.author, old.lyrics, old.tags);
          INSERT INTO songs_fts(rowid, title, author, lyrics, tags)
          VALUES (new.rowid, new.title, new.author, new.lyrics, new.tags);
        END;

        CREATE TABLE services (
          id         TEXT PRIMARY KEY,
          name       TEXT NOT NULL,
          date       TEXT,
          notes      TEXT NOT NULL DEFAULT '',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE service_items (
          id         TEXT PRIMARY KEY,
          service_id TEXT NOT NULL REFERENCES services(id) ON DELETE CASCADE,
          position   INTEGER NOT NULL,
          kind       TEXT NOT NULL,
          ref_id     TEXT,
          title      TEXT NOT NULL,
          data       TEXT NOT NULL DEFAULT '{}'
        );
        CREATE INDEX service_items_service ON service_items(service_id, position);
      `)
  }
]

export const LATEST_VERSION = migrations[migrations.length - 1].version

/** Aplica las migraciones pendientes. Devuelve las versiones aplicadas. */
export function migrate(db: Db, list: Migration[] = migrations): number[] {
  const current = db.userVersion
  if (current > list[list.length - 1].version) {
    throw new Error(
      `La base de datos es de una versión más nueva de GOD'S FAM (esquema ${current}). Actualiza el programa.`
    )
  }
  const applied: number[] = []
  for (const m of list) {
    if (m.version <= current) continue
    db.tx(() => {
      m.up(db)
      db.userVersion = m.version
    })
    applied.push(m.version)
  }
  return applied
}
