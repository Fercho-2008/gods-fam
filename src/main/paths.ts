import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { app } from 'electron'

/**
 * Carpeta de datos SIN apóstrofo (%APPDATA%\GodsFam) para evitar problemas
 * de rutas en scripts y herramientas de Windows. Se puede forzar con
 * GODSFAM_DATA_DIR (lo usan las pruebas automáticas).
 */
export function setupPaths(): Paths {
  const root = process.env.GODSFAM_DATA_DIR || join(app.getPath('appData'), 'GodsFam')
  app.setPath('userData', join(root, 'chromium'))
  const p: Paths = {
    root,
    db: join(root, 'data', 'godsfam.db'),
    backups: join(root, 'backups'),
    logs: join(root, 'logs'),
    media: join(root, 'media'),
    bibles: join(root, 'bibles'),
    presentations: join(root, 'presentations')
  }
  for (const d of [p.root, join(root, 'data'), p.backups, p.logs, p.media, p.bibles, p.presentations]) mkdirSync(d, { recursive: true })
  return p
}

export interface Paths {
  root: string
  db: string
  backups: string
  logs: string
  media: string
  bibles: string
  /** Imágenes de las presentaciones importadas (una carpeta por presentación). */
  presentations: string
}
