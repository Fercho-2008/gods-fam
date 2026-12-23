/**
 * Página de la ventana de proyección: muestra lo que está en directo con el componente compartido SlideView.
 * No tiene controles: todo se maneja desde la ventana principal.
 */
import { Component, StrictMode, useEffect, useState, type ReactNode } from 'react'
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
    // GOD'S FAM CHECK: cada 5 s, fotogramas de vídeo perdidos (solo si hay un vídeo reproduciéndose; coste casi nulo)
    let prev = { dropped: 0, total: 0 }
    const perf = setInterval(() => {
      let dropped = 0
      let total = 0
      document.querySelectorAll('video').forEach((v) => {
        if (v.paused || !v.getVideoPlaybackQuality) return
        const q = v.getVideoPlaybackQuality()
        dropped += q.droppedVideoFrames
        total += q.totalVideoFrames
      })
      const d = { dropped: dropped - prev.dropped, total: total - prev.total }
      prev = { dropped, total }
      if (d.total > 0 && d.dropped >= 0) void api('perf:report', d.dropped, d.total).catch(() => {})
    }, 5000)
    return () => {
      clearInterval(perf)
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
        alert={s.alert}
        clock={s.clock}
        transition={s.transitionMs ?? 500}
        animate={s.motion ?? { on: true, loop: false, max: 4000 }}
        fill
      />
    </div>
  )
}

/** Si una diapositiva falla al dibujarse, la proyección muestra negro (nunca un error) y lo intenta otra vez al cambiar. */
class Guard extends Component<{ children: ReactNode }, { failed: number }> {
  state = { failed: 0 }
  private off: (() => void) | null = null
  static getDerivedStateFromError(): { failed: number } {
    return { failed: Date.now() }
  }
  componentDidCatch(e: unknown): void {
    console.error('Fallo al dibujar la proyección', e)
    this.off?.()
    this.off = window.gf.on('output:state', () => {
      this.off?.()
      this.off = null
      this.setState({ failed: 0 })
    })
  }
  render(): ReactNode {
    return this.state.failed ? <div style={{ position: 'fixed', inset: 0, background: '#000' }} /> : this.props.children
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Guard>
      <Output />
    </Guard>
  </StrictMode>
)
