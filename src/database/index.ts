import { existsSync, mkdirSync, statSync } from 'node:fs'
import { dirname } from 'node:path'
import type { DbStatus } from '@shared/types'
import { createBackup } from './backup'
import { Db } from './db'
import { LATEST_VERSION, migrate } from './migrations'
import { BiblesRepo } from './repositories/bibles'
import { ServicesRepo } from './repositories/services'
import { SettingsRepo } from './repositories/settings'
import { SongsRepo } from './repositories/songs'
import { MediaRepo } from './repositories/media'
import { FeedsRepo } from './repositories/feeds'
import { TimersRepo } from './repositories/timers'
import { AlertsRepo } from './repositories/alerts'
import { PresentationsRepo } from './repositories/presentations'
import { TemplatesRepo } from './repositories/templates'
import { TrashRepo } from './repositories/trash'

export interface Database {
  db: Db
  settings: SettingsRepo
  songs: SongsRepo
  services: ServicesRepo
  bibles: BiblesRepo
  media: MediaRepo
  feeds: FeedsRepo
  timers: TimersRepo
  alerts: AlertsRepo
  presentations: PresentationsRepo
  templates: TemplatesRepo
  trash: TrashRepo
  status(): DbStatus
  integrity: { ok: boolean; detail: string }
  applied: number[]
}

/**
 * Abre la base de datos, comprueba integridad, hace copia antes de migrar
 * y aplica migraciones pendientes.
 */
export function openDatabase(path: string, backupDir: string, log: (m: string) => void = () => {}, appVersion?: string): Database {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })
  const isNew = path === ':memory:' || !existsSync(path)
  const db = new Db(path)
  const integrity = db.quickCheck()
  if (!integrity.ok) log(`ATENCIÓN: comprobación de integridad fallida: ${integrity.detail}`)

  const before = db.userVersion
  let backupFile: string | undefined
  if (!isNew && before < LATEST_VERSION) {
    // si la copia no sale bien, createBackup lanza y NO se migra
    const b = createBackup(db, backupDir, `pre-migracion-v${before}`)
    backupFile = b.file
    log(`Copia previa a migración: ${b.file}`)
  }
  const applied = migrate(db, undefined, { appVersion, backupFile })
  if (applied.length) {
    log(`Migraciones aplicadas: ${applied.join(', ')} (esquema ${db.userVersion})`)
    const after = db.quickCheck()
    if (!after.ok || db.userVersion !== LATEST_VERSION) throw new Error(`La actualización de la base de datos no terminó bien (${after.detail}). Restaura la copia ${backupFile ?? ''}.`)
  }

  return {
    db,
    integrity,
    applied,
    settings: new SettingsRepo(db),
    songs: new SongsRepo(db),
    services: new ServicesRepo(db),
    bibles: new BiblesRepo(db),
    media: new MediaRepo(db),
    feeds: new FeedsRepo(db),
    timers: new TimersRepo(db),
    alerts: new AlertsRepo(db),
    presentations: new PresentationsRepo(db),
    templates: new TemplatesRepo(db),
    trash: new TrashRepo(db),
    status: () => ({
      path,
      schemaVersion: db.userVersion,
      integrity: integrity.ok ? 'ok' : 'error',
      integrityDetail: integrity.ok ? undefined : integrity.detail,
      sizeBytes: path === ':memory:' ? 0 : statSync(path).size
    })
  }
}
