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
  },
  {
    version: 2,
    name: 'Biblias: traducciones, libros, versículos, búsqueda y marcadores',
    up: (db) =>
      db.exec(`
        CREATE TABLE bibles (
          id          TEXT PRIMARY KEY,
          name        TEXT NOT NULL,
          abbrev      TEXT NOT NULL,
          lang        TEXT NOT NULL DEFAULT 'ES',
          copyright   TEXT NOT NULL DEFAULT '',
          source      TEXT NOT NULL DEFAULT '',
          verse_count INTEGER NOT NULL DEFAULT 0,
          position    INTEGER NOT NULL DEFAULT 0,
          imported_at TEXT NOT NULL
        );

        CREATE TABLE bible_books (
          bible_id TEXT NOT NULL REFERENCES bibles(id) ON DELETE CASCADE,
          number   INTEGER NOT NULL,
          name     TEXT NOT NULL,
          abbrev   TEXT NOT NULL DEFAULT '',
          alt_name TEXT NOT NULL DEFAULT '',
          chapters INTEGER NOT NULL,
          PRIMARY KEY (bible_id, number)
        );

        -- verse_to > verse cuando la traducción agrupa varios versículos en un solo texto (p. ej. TLA).
        CREATE TABLE bible_verses (
          id       INTEGER PRIMARY KEY,
          bible_id TEXT NOT NULL REFERENCES bibles(id) ON DELETE CASCADE,
          book     INTEGER NOT NULL,
          chapter  INTEGER NOT NULL,
          verse    INTEGER NOT NULL,
          verse_to INTEGER NOT NULL,
          text     TEXT NOT NULL
        );
        CREATE INDEX bible_verses_ref ON bible_verses(bible_id, book, chapter, verse);

        CREATE VIRTUAL TABLE bible_fts USING fts5(
          text, content='bible_verses', content_rowid='id',
          tokenize='unicode61 remove_diacritics 2'
        );
        CREATE TRIGGER bible_verses_ai AFTER INSERT ON bible_verses BEGIN
          INSERT INTO bible_fts(rowid, text) VALUES (new.id, new.text);
        END;
        CREATE TRIGGER bible_verses_ad AFTER DELETE ON bible_verses BEGIN
          INSERT INTO bible_fts(bible_fts, rowid, text) VALUES ('delete', old.id, old.text);
        END;

        CREATE TABLE bible_marks (
          id         TEXT PRIMARY KEY,
          kind       TEXT NOT NULL CHECK (kind IN ('recent', 'favorite')),
          book       INTEGER NOT NULL,
          chapter    INTEGER NOT NULL,
          verse_from INTEGER NOT NULL,
          verse_to   INTEGER NOT NULL,
          label      TEXT NOT NULL,
          created_at TEXT NOT NULL
        );
        CREATE UNIQUE INDEX bible_marks_unique ON bible_marks(kind, book, chapter, verse_from, verse_to);
      `)
  },
  {
    version: 3,
    name: 'Biblioteca de medios (imágenes y vídeos enlazados, no copiados)',
    up: (db) =>
      db.exec(`
        CREATE TABLE media (
          id         TEXT PRIMARY KEY,
          kind       TEXT NOT NULL CHECK (kind IN ('image', 'video')),
          name       TEXT NOT NULL,
          path       TEXT NOT NULL UNIQUE,
          created_at TEXT NOT NULL
        );
      `)
  },
  {
    version: 4,
    name: 'Fondos propios de cada canción y de cada diapositiva',
    up: (db) => db.exec(`ALTER TABLE songs ADD COLUMN backgrounds TEXT NOT NULL DEFAULT '{}';`)
  },
  {
    version: 5,
    name: 'Orden de las estrofas y repeticiones de cada canción',
    up: (db) => db.exec(`ALTER TABLE songs ADD COLUMN song_order TEXT NOT NULL DEFAULT '';`)
  },
  {
    version: 6,
    name: 'Vídeos en bucle o una sola vez',
    up: (db) => db.exec(`ALTER TABLE media ADD COLUMN loop INTEGER NOT NULL DEFAULT 0;`)
  },
  {
    version: 7,
    name: 'Medios y Fondos como bibliotecas separadas',
    // lo que ya había estaba en las dos (antes era una sola lista)
    up: (db) =>
      db.exec(`ALTER TABLE media ADD COLUMN in_media INTEGER NOT NULL DEFAULT 1;
               ALTER TABLE media ADD COLUMN in_backgrounds INTEGER NOT NULL DEFAULT 1;`)
  },
  {
    version: 8,
    name: 'Miniatura elegida de cada vídeo y ajuste a la pantalla (mantener, estirar, ampliar)',
    up: (db) =>
      db.exec(`ALTER TABLE media ADD COLUMN thumb_at REAL;
               ALTER TABLE media ADD COLUMN fit TEXT;`)
  },
  {
    version: 9,
    name: 'Fuentes de vídeo en directo (cámaras y capturadoras)',
    up: (db) =>
      db.exec(`
        CREATE TABLE feeds (
          id         TEXT PRIMARY KEY,
          name       TEXT NOT NULL,
          config     TEXT NOT NULL DEFAULT '{}',
          created_at TEXT NOT NULL
        );
      `)
  },
  {
    version: 10,
    name: 'Temporizadores (cuentas atrás, cronómetros y relojes para proyectar)',
    up: (db) =>
      db.exec(`
        CREATE TABLE timers (
          id         TEXT PRIMARY KEY,
          name       TEXT NOT NULL,
          config     TEXT NOT NULL DEFAULT '{}',
          created_at TEXT NOT NULL
        );
      `)
  },
  {
    version: 11,
    name: 'Registro de migraciones (qué versión del programa aplicó cada cambio y con qué copia previa)',
    up: (db) => {
      db.exec(`
        CREATE TABLE schema_history (
          version     INTEGER PRIMARY KEY,
          name        TEXT NOT NULL,
          app_version TEXT,
          applied_at  TEXT,
          backup_file TEXT
        );
      `)
      // las anteriores se aplicaron antes de existir este registro
      for (const m of migrations) if (m.version < 11) db.run('INSERT INTO schema_history (version, name) VALUES (?, ?)', [m.version, m.name])
    }
  },
  {
    version: 12,
    name: 'Alertas guardadas y presentaciones importadas (PowerPoint y PDF convertidos en imágenes)',
    up: (db) =>
      db.exec(`
        CREATE TABLE alerts (
          id         TEXT PRIMARY KEY,
          name       TEXT NOT NULL,
          config     TEXT NOT NULL DEFAULT '{}',
          created_at TEXT NOT NULL
        );
        CREATE TABLE presentations (
          id         TEXT PRIMARY KEY,
          name       TEXT NOT NULL,
          source     TEXT NOT NULL,
          file_name  TEXT NOT NULL,
          slides     INTEGER NOT NULL,
          ratio      REAL NOT NULL DEFAULT 1.7778,
          created_at TEXT NOT NULL
        );
      `)
  },
  {
    version: 13,
    name: 'Plantillas de texto, plantilla por canción y papelera (canciones y servicios borrados se pueden recuperar)',
    up: (db) =>
      db.exec(`
        CREATE TABLE templates (
          id         TEXT PRIMARY KEY,
          name       TEXT NOT NULL,
          config     TEXT NOT NULL DEFAULT '{}',
          created_at TEXT NOT NULL
        );
        ALTER TABLE songs ADD COLUMN template_id TEXT;
        CREATE TABLE trash (
          id         TEXT PRIMARY KEY,
          kind       TEXT NOT NULL CHECK (kind IN ('song', 'service')),
          title      TEXT NOT NULL,
          data       TEXT NOT NULL,
          deleted_at TEXT NOT NULL
        );
        CREATE INDEX trash_deleted ON trash(deleted_at);
      `)
  },
  {
    version: 14,
    name: "GOD'S FAM MOTION: animaciones de fragmentos de las canciones",
    up: (db) => db.exec(`ALTER TABLE songs ADD COLUMN motion TEXT NOT NULL DEFAULT '{}';`)
  },
  {
    version: 15,
    name: "GOD'S FAM MEDIA: fondos en línea (se dibujan en vivo desde la galería y solo con Internet)",
    up: (db) => db.exec(`ALTER TABLE media ADD COLUMN online TEXT;`)
  },
  {
    version: 16,
    name: 'Carpetas en Fondos, Imágenes y Vídeos',
    up: (db) =>
      db.exec(`
        CREATE TABLE media_folders (
          id TEXT PRIMARY KEY,
          place TEXT NOT NULL CHECK (place IN ('backgrounds', 'image', 'video')),
          name TEXT NOT NULL,
          created_at TEXT NOT NULL
        );
        ALTER TABLE media ADD COLUMN folder_media TEXT;
        ALTER TABLE media ADD COLUMN folder_bg TEXT;
      `)
  },
  {
    version: 17,
    name: 'Carpetas dentro de carpetas, también en Fuentes y Temporizadores',
    // la restricción CHECK no se puede cambiar en SQLite: tabla nueva con los datos de la anterior
    up: (db) =>
      db.exec(`
        CREATE TABLE media_folders_new (
          id TEXT PRIMARY KEY,
          place TEXT NOT NULL CHECK (place IN ('backgrounds', 'image', 'video', 'feeds', 'timers')),
          name TEXT NOT NULL,
          parent_id TEXT,
          created_at TEXT NOT NULL
        );
        INSERT INTO media_folders_new (id, place, name, parent_id, created_at) SELECT id, place, name, NULL, created_at FROM media_folders;
        DROP TABLE media_folders;
        ALTER TABLE media_folders_new RENAME TO media_folders;
        ALTER TABLE feeds ADD COLUMN folder_id TEXT;
        ALTER TABLE timers ADD COLUMN folder_id TEXT;
      `)
  },
  {
    version: 18,
    name: 'Formato de la letra de las canciones (tamaño, color, negrita…) y cuadro del texto por diapositiva',
    up: (db) => db.exec(`ALTER TABLE songs ADD COLUMN format TEXT NOT NULL DEFAULT '{}';`)
  }
]

export const LATEST_VERSION = migrations[migrations.length - 1].version

/** Aplica las migraciones pendientes. Devuelve las versiones aplicadas. */
export function migrate(db: Db, list: Migration[] = migrations, info: { appVersion?: string; backupFile?: string } = {}): number[] {
  const current = db.userVersion
  if (current > list[list.length - 1].version) {
    throw new Error(
      `Esta base de datos es de una versión más nueva de GOD'S FAM (esquema ${current}) y esta versión no la puede abrir. ` +
        `Instala la versión más reciente de GOD'S FAM o vuelve a una copia anterior desde la carpeta «backups». No se ha modificado nada.`
    )
  }
  const applied: number[] = []
  for (const m of list) {
    if (m.version <= current) continue
    db.tx(() => {
      m.up(db)
      if (db.get("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'schema_history'"))
        db.run('INSERT OR REPLACE INTO schema_history (version, name, app_version, applied_at, backup_file) VALUES (?, ?, ?, ?, ?)', [
          m.version,
          m.name,
          info.appVersion ?? null,
          new Date().toISOString(),
          info.backupFile ?? null
        ])
      db.userVersion = m.version
    })
    applied.push(m.version)
  }
  return applied
}
