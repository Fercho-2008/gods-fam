/**
 * Piezas de GOD'S FAM UPDATE que tocan el sistema: tipo de instalación, ejecutar el instalador y restaurar la base de datos.
 */
import { spawn } from 'node:child_process'
import { copyFileSync, existsSync, readdirSync, rmSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { app } from 'electron'
import type { InstallKind } from '@shared/update'
import { backupFileName, verifyBackup } from '@database/backup'

/** installer = instalado con el instalador (tiene desinstalador junto al .exe) · portable = ZIP · dev = desarrollo. */
export function installKind(): InstallKind {
  if (!app.isPackaged) return 'dev'
  try {
    const dir = dirname(process.execPath)
    return readdirSync(dir).some((f) => /^Uninstall .*\.exe$/i.test(f)) ? 'installer' : 'portable'
  } catch {
    return 'portable'
  }
}

/**
 * Ejecuta el instalador ya verificado. silent = actualización sin preguntas (el instalador cierra GOD'S FAM,
 * conserva la carpeta de instalación y los datos, y lo vuelve a abrir). En la versión portable se abre normal.
 */
export function launchInstaller(path: string, silent: boolean): void {
  if (!silent) {
    spawn(path, [], { detached: true, stdio: 'ignore' }).unref()
    return
  }
  // No se usa «--force-run» del instalador: vuelve a abrir el programa con el acceso directo del menú Inicio, que en una
  // actualización silenciosa puede no existir (Windows muestra «no se encuentra el archivo»). En su lugar, un cmd oculto
  // espera a que termine el instalador y abre el mismo GodsFam.exe (la carpeta de instalación no cambia al actualizar).
  const exe = process.execPath
  if (/["%&|<>^]/.test(path + exe)) throw new Error('Ruta de instalación no válida')
  const line = `"start "" /wait "${path}" --updated /S & start "" "${exe}""`
  spawn(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', line], { detached: true, stdio: 'ignore', windowsHide: true, windowsVerbatimArguments: true }).unref()
}

/** Canciones y servicios cambiados después de una fecha ISO. */
export function changedSince(dbPath: string, iso: string): { songs: number; services: number } {
  let db: DatabaseSync | null = null
  try {
    db = new DatabaseSync(dbPath, { readOnly: true })
    const n = (t: string): number => Number((db!.prepare(`SELECT count(*) AS n FROM ${t} WHERE updated_at > ?`).get(iso) as { n: number }).n)
    return { songs: n('songs'), services: n('services') }
  } catch {
    return { songs: 0, services: 0 }
  } finally {
    db?.close()
  }
}

/**
 * Restaura una copia: la base de datos ya debe estar cerrada. Antes se guarda la actual como copia protegida
 * («antes-de-restaurar»), así lo hecho después de la copia nunca se pierde del todo.
 */
export function restoreDatabase(dbPath: string, backupsDir: string, backupPath: string): string {
  const check = verifyBackup(backupPath)
  if (!check.ok) throw new Error(`La copia elegida está dañada (${check.detail}); no se restaura`)
  const saved = backupFileName(backupsDir, 'antes-de-restaurar')
  if (existsSync(dbPath)) copyFileSync(dbPath, saved)
  copyFileSync(backupPath, dbPath)
  for (const ext of ['-wal', '-shm']) rmSync(dbPath + ext, { force: true })
  return saved
}
