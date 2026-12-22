/** Alertas guardadas: lista compartida por la pestaña Alertas y el botón de la barra. */
import { useEffect, useState } from 'react'
import type { Alert, AlertConfig } from '@shared/overlay'
import { api } from '../api'
import { emit, listen } from '../utils/events'

export function useAlerts(): Alert[] {
  const [items, setItems] = useState<Alert[]>([])
  useEffect(() => {
    const reload = (): void => void api('alerts:list').then(setItems).catch(() => setItems([]))
    reload()
    return listen('alerts-changed', reload)
  }, [])
  return items
}

export const alertsChanged = (): void => emit('alerts-changed')

/** Solo los ajustes de la alerta (sin id, nombre ni fecha). */
export function alertConfig(a: Alert | AlertConfig): AlertConfig {
  const { text, mode, pos, color, bg, size, repeat, seconds } = a
  return { text, mode, pos, color, bg, size, repeat, seconds }
}

/** Colores de la franja que se ofrecen con un clic (fondo, texto). */
export const ALERT_COLORS: { bg: string; color: string; label: string }[] = [
  { bg: '#b30d0c', color: '#ffffff', label: 'Rojo GOD\'S FAM' },
  { bg: '#111317', color: '#ffffff', label: 'Negro' },
  { bg: '#1d4f91', color: '#ffffff', label: 'Azul' },
  { bg: '#1f7a4d', color: '#ffffff', label: 'Verde' },
  { bg: '#f2c230', color: '#16181c', label: 'Amarillo' },
  { bg: '#ffffff', color: '#16181c', label: 'Blanco' }
]
