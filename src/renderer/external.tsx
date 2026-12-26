/**
 * Página de la EXTERNAL PROJECTION: la abre el programa de directo (OBS, vMix, Streamlabs…) como fuente «Navegador».
 * No usa Electron: recibe el texto y el aspecto del servidor propio por Server-Sent Events y se reconecta sola.
 * Fondo transparente: encima de la cámara solo se ve la franja con la letra.
 */
import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { EXTERNAL_DEFAULTS, type ExternalView } from '@shared/external'
import { ExternalStage, type StageCfg } from './modules/external/ExternalStage'
import { setLiveSrc, setMediaSrc } from './components/mediaSrc'

// la clave del enlace (solo hace falta desde otro ordenador) se pasa a todo lo que se pide
const key = new URLSearchParams(location.search).get('k') ?? ''
const q = key ? `?k=${encodeURIComponent(key)}` : ''
const mediaUrl = (id: string): string => `/api/media/${encodeURIComponent(id)}${q}`
setMediaSrc((id) => mediaUrl(id))
setLiveSrc((spec) => `/live/live.html?d=${encodeURIComponent(spec)}`)

const { key: _k, port: _p, network: _n, enabled: _e, ...BASE } = EXTERNAL_DEFAULTS
void _k, void _p, void _n, void _e

function External(): JSX.Element {
  const [cfg, setCfg] = useState<StageCfg & { bgKind?: 'image' | 'video' }>(BASE)
  const [view, setView] = useState<ExternalView>({ slide: null, alert: null, mirror: null })
  const [scale, setScale] = useState(1)
  useEffect(() => {
    const es = new EventSource('/api/events' + q)
    es.addEventListener('cfg', (e) => setCfg(JSON.parse((e as MessageEvent).data)))
    es.addEventListener('view', (e) => setView(JSON.parse((e as MessageEvent).data)))
    const fit = (): void => setScale(Math.min(window.innerWidth / 1920, window.innerHeight / 1080))
    fit()
    window.addEventListener('resize', fit)
    return () => {
      es.close()
      window.removeEventListener('resize', fit)
    }
  }, [])
  return (
    <div style={{ position: 'fixed', left: 0, top: 0, width: 1920 * scale, height: 1080 * scale, overflow: 'hidden' }}>
      <div style={{ transform: `scale(${scale})`, transformOrigin: '0 0' }}>
        <ExternalStage cfg={cfg} view={view} mediaUrl={mediaUrl} mediaKind={cfg.bgKind} />
      </div>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <External />
  </StrictMode>
)
