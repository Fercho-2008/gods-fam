/** Temporizadores: lista compartida por la biblioteca y el editor. */
import { useEffect, useState } from 'react'
import type { Timer } from '@shared/types'
import { api } from '../api'
import { emit, listen } from '../utils/events'

export function useTimers(): Timer[] {
  const [items, setItems] = useState<Timer[]>([])
  useEffect(() => {
    const reload = (): void => void api('timers:list').then(setItems).catch(() => setItems([]))
    reload()
    return listen('timers-changed', reload)
  }, [])
  return items
}

export const timersChanged = (): void => emit('timers-changed')
