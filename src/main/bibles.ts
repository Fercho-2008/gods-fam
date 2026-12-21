import { mkdirSync, readdirSync, renameSync } from 'node:fs'
import { join } from 'node:path'
import type { Database } from '@database/index'
import { loadBibleFile } from '@database/bible/loadBible'
import type { Logger } from './logger'

/**
 * Instala las Biblias .gfb que se dejen en la carpeta «bibles» de los datos (%APPDATA%\GodsFam\bibles).
 * Cada archivo instalado se mueve a «bibles\instaladas» para no volver a instalarlo (si el usuario quita
 * una traducción desde el programa, no reaparece). Un archivo que falla se deja donde está y se anota en el registro.
 */
export function installBibles(data: Database, dir: string, log: Logger): string[] {
  let files: string[] = []
  try {
    files = readdirSync(dir).filter((f) => f.toLowerCase().endsWith('.gfb'))
  } catch {
    return []
  }
  if (!files.length) return []
  const done = join(dir, 'instaladas')
  mkdirSync(done, { recursive: true })
  const ok: string[] = []
  const hadCurrent = !!data.settings.get().bible.currentId
  for (const f of files) {
    try {
      const info = data.bibles.importParsed(loadBibleFile(join(dir, f)), f)
      renameSync(join(dir, f), join(done, f))
      ok.push(info.abbrev)
      log.info(`Biblia instalada: ${info.abbrev} (${info.verseCount} versículos) desde ${f}`)
    } catch (e) {
      log.warn(`No se pudo instalar la Biblia ${f}: ${e instanceof Error ? e.message : e}`)
    }
  }
  if (!hadCurrent && ok.length) {
    const first = data.bibles.list().find((b) => b.abbrev === 'RVR60') ?? data.bibles.list()[0]
    if (first) data.settings.update({ bible: { currentId: first.id } })
  }
  return ok
}
