import { useState } from 'react'
import { Cctv, Film, Image, Timer } from 'lucide-react'
import { FeedsLibrary } from '../feeds/FeedsLibrary'
import type { MediaKind } from '@shared/types'
import { ComingSoon } from '../../components/ComingSoon'
import { ErrorBoundary } from '../../components/ErrorBoundary'
import { useApp } from '../../state/AppState'
import { SongsLibrary } from '../songs/SongsLibrary'
import { BibleLibrary } from '../bible/BibleLibrary'
import { MediaLibrary } from '../media/MediaLibrary'

interface TabDef {
  id: string
  label: string
  phase?: string
  text?: string
}

// Orden pedido por el usuario: Medios agrupa vídeos, imágenes y fuentes (cámaras y capturas) en un lateral.
const TABS: TabDef[] = [
  { id: 'songs', label: 'Canciones' },
  { id: 'bible', label: 'Biblia' },
  { id: 'media', label: 'Medios' },
  { id: 'backgrounds', label: 'Fondos' },
  { id: 'presentations', label: 'Presentaciones', phase: 'Fase 3', text: 'PDF e imágenes; PowerPoint mediante exportación a PDF o imágenes.' },
  { id: 'alerts', label: 'Alertas', phase: 'Fase 4', text: 'Avisos personalizados con plantillas, duración, colores, posición y animación.' }
]

export function LibraryPanel(): JSX.Element {
  const { libraryTab, setLibraryTab } = useApp()
  const tab = TABS.find((t) => t.id === libraryTab) ?? TABS[0]
  return (
    <section className="panel">
      <div className="lib">
        <nav className="lib-tabs" aria-label="Biblioteca">
          {TABS.map((t) => (
            <button key={t.id} className={'lib-tab' + (t.id === tab.id ? ' on' : '') + (t.phase ? ' soon' : '')} onClick={() => setLibraryTab(t.id)} title={t.phase ? 'Llegará pronto' : undefined}>
              {t.label}
            </button>
          ))}
        </nav>
        <div className="lib-main">
          <ErrorBoundary name={tab.label} key={tab.id}>
            {tab.id === 'songs' ? (
              <SongsLibrary />
            ) : tab.id === 'bible' ? (
              <BibleLibrary />
            ) : tab.id === 'media' ? (
              <MediaTab />
            ) : tab.id === 'backgrounds' ? (
              <MediaLibrary />
            ) : (
              <ComingSoon title={tab.label} phase={tab.phase!}>
                {tab.text}
              </ComingSoon>
            )}
          </ErrorBoundary>
        </div>
      </div>
    </section>
  )
}

type MediaSide = MediaKind | 'sources' | 'timers'

/** Pestaña Medios: a la izquierda se elige Vídeos, Imágenes, Fuentes o Temporizadores (se recuerda la última). */
function MediaTab(): JSX.Element {
  const [kind, setKind] = useState<MediaSide>(() => {
    const k = localStorage.getItem('gf.media.kind')
    return k === 'image' || k === 'sources' || k === 'timers' ? k : 'video'
  })
  const pick = (k: MediaSide): void => {
    setKind(k)
    localStorage.setItem('gf.media.kind', k)
  }
  return (
    <div className="media-tab">
      <nav className="media-side" aria-label="Tipo de medio">
        <button className={kind === 'video' ? 'on' : ''} onClick={() => pick('video')}><Film size={15} /> Vídeos</button>
        <button className={kind === 'image' ? 'on' : ''} onClick={() => pick('image')}><Image size={15} /> Imágenes</button>
        <button className={kind === 'sources' ? 'on' : ''} onClick={() => pick('sources')} title="Cámaras, capturadoras, OBS, NVIDIA Broadcast"><Cctv size={15} /> Fuentes</button>
        <button className={kind === 'timers' ? 'on' : ''} onClick={() => pick('timers')} title="Llegará pronto"><Timer size={15} /> Temporizadores</button>
      </nav>
      <div className="media-main">
        {kind === 'sources' ? (
          <FeedsLibrary />
        ) : kind === 'timers' ? (
          <ComingSoon title="Temporizadores" phase="Más adelante">
            Cuentas atrás y relojes para proyectar (por ejemplo, «el culto empieza en 5:00»). Se configurarán más adelante.
          </ComingSoon>
        ) : (
          <MediaLibrary key={kind} kind={kind} />
        )}
      </div>
    </div>
  )
}
