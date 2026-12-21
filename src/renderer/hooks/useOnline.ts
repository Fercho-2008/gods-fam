import { useEffect, useState } from 'react'

/** Estado de la red del sistema. Solo informativo: GOD'S FAM no necesita Internet. */
export function useOnline(): boolean {
  const [on, setOn] = useState(navigator.onLine)
  useEffect(() => {
    const up = (): void => setOn(true)
    const down = (): void => setOn(false)
    window.addEventListener('online', up)
    window.addEventListener('offline', down)
    return () => {
      window.removeEventListener('online', up)
      window.removeEventListener('offline', down)
    }
  }, [])
  return on
}
