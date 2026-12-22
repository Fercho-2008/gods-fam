/**
 * Página de la ventana de proyección: muestra lo que está en directo con el componente compartido SlideView.
 * No tiene controles: todo se maneja desde la ventana principal.
 */
import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { OutputState } from '@shared/types'
import { api } from './api'
import { SlideView } from './components/SlideView'

function Output(): JSX.Element {
  const [s, setS] = useState<OutputState>({ mode: 'show', presentation: null, index: 0 })
  useEffect(() => {
    void api('output:get').then(setS).catch(() => {})
    // Con una sola pantalla la proyección la tapa: Esc vuelve al programa.
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') void api('output:close').catch(() => {})
    }
    window.addEventListener('keydown', onKey)
    const off = window.gf.on('output:state', (x) => setS(x as OutputState))
    return () => {
      off()
      window.removeEventListener('keydown', onKey)
    }
  }, [])
  return (
    <div style={{ position: 'fixed', inset: 0, background: '#000', cursor: 'none' }}>
      <SlideView
        presentation={s.presentation}
        index={s.index}
        mode={s.presentation || s.mode !== 'show' ? s.mode : s.backgrounds?.song ? 'clear' : 'black'}
        backgrounds={s.backgrounds}
        motion
        audio
        video={s.video}
        timer={s.timer}
        transition={s.transitionMs ?? 500}
        fill
      />
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Output />
  </StrictMode>
)
