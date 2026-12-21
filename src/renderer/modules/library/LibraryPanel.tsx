import { Bell, BookOpen, Camera, Film, Image, Layers, Music, Presentation } from 'lucide-react'
import { ComingSoon } from '../../components/ComingSoon'
import { ErrorBoundary } from '../../components/ErrorBoundary'
import { useApp } from '../../state/AppState'
import { SongsLibrary } from '../songs/SongsLibrary'

interface TabDef {
  id: string
  label: string
  icon: JSX.Element
  phase?: string
  text?: string
}

const TABS: TabDef[] = [
  { id: 'songs', label: 'Canciones', icon: <Music size={16} /> },
  { id: 'bible', label: 'Biblia', icon: <BookOpen size={16} />, phase: 'Fase 2', text: 'Traducciones importables y offline, búsqueda por referencia y por palabras, rangos, favoritos y recientes.' },
  { id: 'presentations', label: 'Presentaciones', icon: <Presentation size={16} />, phase: 'Fase 3', text: 'PDF e imágenes; PowerPoint mediante exportación a PDF o imágenes.' },
  { id: 'images', label: 'Imágenes', icon: <Image size={16} />, phase: 'Fase 3', text: 'JPG, PNG, GIF y WebP. Los archivos se enlazan, no se copian dentro de la base de datos.' },
  { id: 'videos', label: 'Vídeos', icon: <Film size={16} />, phase: 'Fase 3', text: 'MP4, MOV, MKV y AVI según los códecs disponibles, con reproducción en la pantalla de proyección.' },
  { id: 'backgrounds', label: 'Fondos', icon: <Layers size={16} />, phase: 'Fase 2–3', text: 'Fondos estáticos y vídeos en bucle, globales o por elemento, con oscurecimiento y ajuste.' },
  { id: 'cameras', label: 'Cámaras', icon: <Camera size={16} />, phase: 'Fase 4', text: 'Cámaras USB, capturadoras HDMI/UVC, OBS Virtual Camera y captura de pantalla. NDI, más adelante.' },
  { id: 'alerts', label: 'Alertas', icon: <Bell size={16} />, phase: 'Fase 4', text: 'Avisos personalizados con plantillas, duración, colores, posición y animación.' }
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
              {t.icon}
              {t.label}
            </button>
          ))}
        </nav>
        <div className="lib-main">
          <ErrorBoundary name={tab.label} key={tab.id}>
            {tab.id === 'songs' ? (
              <SongsLibrary />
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
