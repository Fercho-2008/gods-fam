import { appendFileSync, existsSync, renameSync, statSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'

const MAX = 2 * 1024 * 1024
const KEEP = 5

/** Registro sencillo en archivo con rotación (main.log, main.1.log … main.4.log). */
export class Logger {
  private file: string
  constructor(private dir: string) {
    this.file = join(dir, 'main.log')
  }

  private rotate(): void {
    try {
      if (!existsSync(this.file) || statSync(this.file).size < MAX) return
      const last = join(this.dir, `main.${KEEP - 1}.log`)
      if (existsSync(last)) unlinkSync(last)
      for (let i = KEEP - 2; i >= 1; i--) {
        const f = join(this.dir, `main.${i}.log`)
        if (existsSync(f)) renameSync(f, join(this.dir, `main.${i + 1}.log`))
      }
      renameSync(this.file, join(this.dir, 'main.1.log'))
    } catch {
      /* el registro nunca debe tumbar la aplicación */
    }
  }

  write(level: 'INFO' | 'WARN' | 'ERROR', msg: string): void {
    const line = `${new Date().toISOString()} [${level}] ${msg}\n`
    if (level === 'ERROR') process.stderr.write(line)
    else if (process.env.NODE_ENV === 'development') process.stdout.write(line)
    try {
      this.rotate()
      appendFileSync(this.file, line)
    } catch {
      /* sin disco: seguimos funcionando */
    }
  }

  info = (m: string): void => this.write('INFO', m)
  warn = (m: string): void => this.write('WARN', m)
  error = (m: string, e?: unknown): void =>
    this.write('ERROR', e ? `${m}: ${e instanceof Error ? (e.stack ?? e.message) : String(e)}` : m)
}
