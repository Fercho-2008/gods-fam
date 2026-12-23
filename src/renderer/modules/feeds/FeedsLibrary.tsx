import { lazy, Suspense, useState } from 'react'
import { Cctv, ListPlus, MonitorPlay, Plus } from 'lucide-react'
import { feedPresentation } from '@shared/slides'
import type { Feed, MediaFit } from '@shared/types'
import { api } from '../../api'
import { useApp } from '../../state/AppState'
import { feedsChanged, useFeeds } from '../../state/feeds'
import { projection } from '../../state/projection'
import { ContextMenu } from '../media/MediaTile'
import { DEFAULT_FIT, FIT_ICON, FIT_LABEL } from '../media/MediaLibrary'
import { FeedVideo } from '../../components/FeedVideo'
// se carga la primera vez que se abre (menos memoria al arrancar)
const FeedEditor = lazy(() => import('./FeedEditor').then((m) => ({ default: m.FeedEditor })))
import { serviceDrag } from '../../utils/serviceDrag'

/**
 * Fuentes en directo (lateral de Medios): cámaras, capturadoras HDMI→USB, cámara virtual de OBS, NVIDIA Broadcast…
 * Clic = a Preparado · doble clic = proyectar ahora · clic derecho = editar, añadir al servicio, quitar.
 */
export function FeedsLibrary(): JSX.Element {
  const { run, notify, service, setService, selectItem } = useApp()
  const feeds = useFeeds()
  const [sel, setSel] = useState<Feed | null>(null)
  const [editor, setEditor] = useState<{ feed?: Feed } | null>(null)
  const [ctx, setCtx] = useState<{ f: Feed; x: number; y: number } | null>(null)

  const prepare = (f: Feed): void => {
    setSel(f)
    selectItem(null)
    projection.setPreview(feedPresentation(f))
  }
  const showNow = (f: Feed): void => {
    selectItem(null)
    projection.showNow(feedPresentation(f))
  }
  const addToService = (f: Feed): void => {
    if (!service) return
    void run(async () => {
      setService(await api('services:addItem', service.id, { kind: 'camera', refId: f.id, title: f.name }))
      notify(`Añadida al servicio: ${f.name}`)
    })
  }
  /** Si estaba en Preparado o en directo, se actualiza con los ajustes nuevos. */
  const refreshOutputs = (f: Feed): void => {
    const p = projection.get()
    if (p.preview?.key === `feed:${f.id}`) projection.setPreview(feedPresentation(f), p.previewItemId)
    if (p.live?.key === `feed:${f.id}`) projection.showNow(feedPresentation(f))
  }
  const setFit = (f: Feed, fit: MediaFit): void =>
    void run(async () => {
      const { id, createdAt: _c, ...input } = f
      const upd = await api('feeds:save', { ...input, fit }, id)
      feedsChanged()
      setSel(upd)
      refreshOutputs(upd)
    }, `${FIT_LABEL[fit]}: ${f.name}`)
  const remove = (f: Feed): void => {
    if (!confirm(`¿Quitar la fuente «${f.name}»? La cámara no se ve afectada.`)) return
    void run(async () => {
      await api('feeds:remove', f.id)
      setSel(null)
      feedsChanged()
    }, 'Fuente quitada')
  }

  return (
    <>
      <div className="lib-tools">
        <button className="primary" onClick={() => setEditor({})}><Plus size={15} /> Nueva fuente…</button>
        <span className="tool-sep" />
        <button disabled={!sel || !service} onClick={() => sel && addToService(sel)}><ListPlus size={15} /> Añadir al servicio</button>
        <button className="go-live" disabled={!sel} onClick={() => sel && showNow(sel)} title="Lo pone en pantalla ahora (también con doble clic)"><MonitorPlay size={15} /> Proyectar ahora</button>
        <span className="spacer" />
        <span className="muted" style={{ fontSize: 12 }}>{feeds.length === 1 ? '1 fuente' : `${feeds.length} fuentes`}</span>
      </div>
      <div className="panel-body" style={{ flex: 1, minHeight: 0 }}>
        {feeds.length === 0 ? (
          <div className="empty">
            <h4>Todavía no hay fuentes</h4>
            Pulsa «Nueva fuente» y elige una cámara, una capturadora HDMI→USB, la cámara virtual de OBS o NVIDIA Broadcast.
          </div>
        ) : (
          <div className="mgrid v-medium">
            {feeds.map((f) => (
              <div
                key={f.id}
                role="button"
                tabIndex={0}
                className={'bgtile big feed-tile' + (sel?.id === f.id ? ' sel' : '')}
                onClick={() => prepare(f)}
                onDoubleClick={() => showNow(f)}
                {...serviceDrag(() => ({ kind: 'camera', refId: f.id, title: f.name }))}
                onKeyDown={(e) => e.key === 'Enter' && showNow(f)}
                onContextMenu={(e) => {
                  e.preventDefault()
                  setSel(f)
                  setCtx({ f, x: e.clientX, y: e.clientY })
                }}
                title={`${f.videoLabel || 'Sin dispositivo'}\nClic: a Preparado · Doble clic: proyectar ahora · Clic derecho: más opciones`}
              >
                {/* la imagen en vivo solo en la seleccionada; las demás, en negro con su icono */}
                <span className="mthumb feed-ico">{sel?.id === f.id ? <FeedVideo src={f} /> : <Cctv size={28} />}</span>
                <span className="nm">{f.name}</span>
              </div>
            ))}
          </div>
        )}
        {ctx && (
          <ContextMenu
            at={ctx}
            onClose={() => setCtx(null)}
            items={[
              {
                label: 'Ajuste a la pantalla',
                icons: (Object.keys(FIT_LABEL) as MediaFit[]).map((k) => ({
                  icon: FIT_ICON[k],
                  title: FIT_LABEL[k] + (k === DEFAULT_FIT ? ' (normal)' : ''),
                  on: (ctx.f.fit ?? DEFAULT_FIT) === k,
                  onClick: () => setFit(ctx.f, k)
                }))
              },
              { label: 'Editar…', onClick: () => setEditor({ feed: ctx.f }) },
              { label: 'Añadir al servicio', onClick: () => addToService(ctx.f) },
              { label: 'Proyectar ahora', onClick: () => showNow(ctx.f) },
              { label: 'Quitar', onClick: () => remove(ctx.f) }
            ]}
          />
        )}
      </div>
      <Suspense fallback={null}>
      {editor && (
        <FeedEditor
          feed={editor.feed}
          onClose={() => setEditor(null)}
          onSaved={(f) => {
            setSel(f)
            refreshOutputs(f)
          }}
        />
      )}
      </Suspense>
    </>
  )
}
