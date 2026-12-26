import { useEffect, useRef } from 'react'

/**
 * Atajos globales del tipo "Ctrl+N", "F11", "Ctrl+Shift+I". Ignora los que se escriben en campos de texto (salvo Ctrl).
 * `mode` (Configuración → General): todos, solo los que llevan Ctrl (sin los de una tecla, que se pulsan sin querer) o ninguno.
 */
export function useShortcuts(mode: 'all' | 'ctrl' | 'none', map: Record<string, () => void>): void {
  const ref = useRef(map)
  ref.current = map
  const modeRef = useRef(mode)
  modeRef.current = mode
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const t = e.target as HTMLElement | null
      const typing = !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)
      if (typing && !e.ctrlKey && !e.metaKey && !/^F\d+$/.test(e.key)) return
      // en un campo de texto, Ctrl+Z / Ctrl+Y / Ctrl+A deshacen o seleccionan el TEXTO (lo normal de Windows)
      if (typing && /^[zyaxcv]$/i.test(e.key)) return
      if (document.querySelector('[data-modal-open]') && e.key !== 'Escape') return
      const combo = [e.ctrlKey || e.metaKey ? 'Ctrl' : '', e.shiftKey ? 'Shift' : '', e.altKey ? 'Alt' : '', normKey(e.key)]
        .filter(Boolean)
        .join('+')
      if (modeRef.current === 'none' || (modeRef.current === 'ctrl' && !combo.startsWith('Ctrl+'))) return
      const fn = ref.current[combo]
      if (fn) {
        e.preventDefault()
        fn()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}

function normKey(k: string): string {
  if (k === ' ') return 'Space'
  return k.length === 1 ? k.toUpperCase() : k
}
