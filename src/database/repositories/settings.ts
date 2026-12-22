import { SettingsSchema } from '@shared/ipc'
import type { Settings } from '@shared/types'
import type { Db } from '../db'

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

export function deepMerge<T>(base: T, patch: unknown): T {
  if (!isObj(base) || !isObj(patch)) return (patch === undefined ? base : patch) as T
  const out: Record<string, unknown> = { ...base }
  for (const [k, v] of Object.entries(patch)) out[k] = isObj(v) && isObj(out[k]) ? deepMerge(out[k], v) : v
  return out as T
}

/** Configuración guardada como un único documento JSON validado. */
export class SettingsRepo {
  constructor(private db: Db) {}

  get(): Settings {
    const row = this.db.get<{ value: string }>("SELECT value FROM settings WHERE key = 'app'")
    let stored: unknown = {}
    try {
      stored = row ? JSON.parse(row.value) : {}
    } catch {
      stored = {}
    }
    // Ajustes guardados antes de existir «textMax»: pasan al nuevo aspecto por defecto («Con sombra»), como pidió el usuario.
    const proj = (stored as { projection?: Record<string, unknown> }).projection
    if (proj && proj.textMax === undefined) proj.bibleStyle = 'sombra'
    // Ajustes guardados antes del 22-12-2026: el diseño pasa una vez al «Estilo Mac», el nuevo por defecto (petición del usuario).
    const ui = (stored as { ui?: Record<string, unknown> }).ui
    if (ui && ui.lookV === undefined) {
      ui.look = 'mac'
      ui.lookV = 2
    }
    const parsed = SettingsSchema.safeParse(stored)
    // Si algo guardado no es válido (p. ej. tras un cambio de versión) se usan los valores por defecto.
    return parsed.success ? parsed.data : SettingsSchema.parse({})
  }

  update(patch: Record<string, unknown>): Settings {
    const next = SettingsSchema.parse(deepMerge(this.get(), patch))
    this.db.run(
      "INSERT INTO settings(key, value) VALUES ('app', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
      [JSON.stringify(next)]
    )
    return next
  }
}
