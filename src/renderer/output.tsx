/**
 * Página de la ventana de proyección. PROVISIONAL: muestra el texto en directo de forma básica.
 * Pendiente: usar el componente SlideView compartido (estilos fijos de canción y de Biblia, ajuste automático del tamaño).
 */
import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { OutputState } from '@shared/types'
import { api } from './api'
import logo from './assets/logo-256.png'

function Output(): JSX.Element {
  const [s, setS] = useState<OutputState>({ mode: 'show', presentation: null, index: 0 })
  useEffect(() => {
    void api('output:get').then(setS).catch(() => {})
    return window.gf.on('output:state', (x) => setS(x as OutputState))
  }, [])
  const slide = s.presentation?.slides[s.index]
  const bg = s.mode === 'white' ? '#fff' : '#000'
  return (
    <div style={{ position: 'fixed', inset: 0, background: bg, color: '#fff', display: 'grid', placeItems: 'center', fontFamily: `${s.presentation?.font ?? 'Tahoma'}, Tahoma, sans-serif` }}>
      {s.mode === 'logo' && <img src={logo} alt="" style={{ width: '22vw' }} />}
      {s.mode === 'show' && slide && (
        <div style={{ whiteSpace: 'pre-line', textAlign: 'center', fontSize: '5.5vw', lineHeight: 1.25, padding: '5vw', textShadow: '0 0.2vw 0.6vw #000' }}>
          {slide.parts ? slide.parts.map((p) => <span key={p.number}><sup style={{ fontSize: '0.5em' }}>{p.number}</sup> {p.text} </span>) : slide.text}
          {slide.footer && <div style={{ fontSize: '0.5em', marginTop: '2vw', opacity: 0.85 }}>{slide.footer}</div>}
        </div>
      )}
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Output />
  </StrictMode>
)
