import { Group, Panel, Separator, useDefaultLayout } from 'react-resizable-panels'
import { ErrorBoundary } from '../components/ErrorBoundary'
import { LibraryPanel } from '../modules/library/LibraryPanel'
import { LivePanel, PreviewPanel } from '../modules/projection/OutputPanels'
import { ServicePanel } from '../modules/services/ServicePanel'

export const LAYOUT_KEYS = [
  'react-resizable-panels:gf-main',
  'react-resizable-panels:gf-top'
]

/**
 * Distribución familiar:
 *   arriba  → Servicio | Preparado | En directo
 *   abajo   → Biblioteca (pestañas a la izquierda, lista y detalle)
 * Todos los separadores se arrastran y los tamaños se recuerdan.
 */
export function Workspace(): JSX.Element {
  const main = useDefaultLayout({ id: 'gf-main', storage: localStorage })
  const top = useDefaultLayout({ id: 'gf-top', storage: localStorage })
  return (
    <div className="workspace">
      <Group orientation="vertical" id="gf-main" defaultLayout={main.defaultLayout} onLayoutChanged={main.onLayoutChanged}>
        <Panel id="top" defaultSize="58" minSize="30">
          <Group orientation="horizontal" id="gf-top" defaultLayout={top.defaultLayout} onLayoutChanged={top.onLayoutChanged}>
            <Panel id="service" defaultSize="22" minSize="14">
              <ErrorBoundary name="Servicio">
                <ServicePanel />
              </ErrorBoundary>
            </Panel>
            <Separator />
            <Panel id="preview" defaultSize="39" minSize="22">
              <ErrorBoundary name="Preparado">
                <PreviewPanel />
              </ErrorBoundary>
            </Panel>
            <Separator />
            <Panel id="live" defaultSize="39" minSize="22">
              <ErrorBoundary name="En directo">
                <LivePanel />
              </ErrorBoundary>
            </Panel>
          </Group>
        </Panel>
        <Separator />
        <Panel id="library" defaultSize="42" minSize="20">
          <ErrorBoundary name="Biblioteca">
            <LibraryPanel />
          </ErrorBoundary>
        </Panel>
      </Group>
    </div>
  )
}
