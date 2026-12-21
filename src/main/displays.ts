import { screen } from 'electron'
import type { DisplayInfo } from '@shared/types'

export function listDisplays(): DisplayInfo[] {
  const primary = screen.getPrimaryDisplay().id
  return screen.getAllDisplays().map((d, i) => ({
    id: d.id,
    label: d.label || `Pantalla ${i + 1}`,
    bounds: d.bounds,
    scaleFactor: d.scaleFactor,
    isPrimary: d.id === primary,
    refreshRate: d.displayFrequency ?? 0
  }))
}

/** Avisa cuando se conecta, desconecta o cambia un monitor. */
export function watchDisplays(onChange: (list: DisplayInfo[]) => void): void {
  const fire = (): void => onChange(listDisplays())
  screen.on('display-added', fire)
  screen.on('display-removed', fire)
  screen.on('display-metrics-changed', fire)
}
