import { lazy, Suspense, useEffect, useRef, useState, type DragEvent } from 'react'
import { Cctv, FolderPlus, ListPlus, MonitorPlay, Plus } from 'lucide-react'
import { feedPresentation } from '@shared/slides'
import type { Feed, MediaFit } from '@shared/types'
import { api } from '../../api'
import { useApp } from '../../state/AppState'
import { acquireFeed, feedsChanged, releaseFeed, useFeeds } from '../../state/feeds'
import { projection } from '../../state/projection'
import { ContextMenu } from '../media/MediaTile'
import { DEFAULT_FIT, FIT_ICON, FIT_LABEL } from '../media/MediaLibrary'
import { FeedVideo } from '../../components/FeedVideo'
import { Dialog } from '../../components/Dialog'
import { FolderBar, FolderTiles, ITEM_DRAG, RenameBox, sortItems, sortMenu, useFolderNav, useSort } from '../../components/LibFolders'
// se carga la primera vez que se abre (menos memoria al arrancar)
const FeedEditor = lazy(() => import('./FeedEditor').then((m) => ({ default: m.FeedEditor })))
import { serviceDrag } from '../../utils/serviceDrag'

/** Foto fija pequeña (JPEG 320 px de ancho) de lo que se ve en un vídeo; null si aún no hay imagen. */
export function captureFrame(v: HTMLVideoElement | null | undefined): string | null {
  if (!v || !v.videoWidth) return null
  const w = 320
  const h = Math.round((w * v.videoHeight) / v.videoWidth)
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  c.getContext('2d')!.drawImage(v, 0, 0, w, h)
  return c.toDataURL('image/jpeg', 0.78)
}

const inputOf = (f: Feed): Omit<Feed, 'id' | 'createdAt' | 'folder'> => {
  const { id: _i, createdAt: _c, folder: _f, ...rest } = f
  return rest
}

/**
 * Fuentes en directo (lateral de Medios): cámaras, capturadoras HDMI→USB, cámara virtual de OBS, NVIDIA Broadcast…
 * Clic = a Preparado · doble clic = proyectar ahora · clic derecho = editar, nombre, miniatura, carpetas, ordenar.
 * Miniatura: una foto fija de la cámara (se saca sola la primera vez que se elige; se puede cambiar).
 */
export function FeedsLibrary(): JSX.Element {
  const { run, notify, service, setService, selectItem } = useApp()
  const feeds = useFeeds()
  const nav = useFolderNav('feeds', 'feeds', feedsChanged)
  const [sort, setSort] = useSort('feeds')
  const shown = sortItems(feeds.filter((f) => nav.isHere(f.folder)), sort)
  const [sel, setSel] = useState<Feed | null>(null)
  const [editor, setEditor] = useState<{ feed?: Feed } | null>(null)
  const [ctx, setCtx] = useState<{ f: Feed; x: number; y: number } | null>(null)
  const [moveFor, setMoveFor] = useState<{ f: Feed; x: number; y: number } | null>(null)
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)
  const [thumbFor, setThumbFor] = useState<Feed | null>(null)

  // la primera vez que se elige una fuente sin miniatura, se guarda una foto fija de lo que se ve
  useEffect(() => {
    if (!sel || sel.thumb) return
    const t = setTimeout(() => {
      const shot = captureFrame(document.querySelector<HTMLVideoElement>(`[data-feed-tile="${sel.id}"] video`))
      if (!shot) return
      void api('feeds:save', { ...inputOf(sel), thumb: shot }, sel.id)
        .then((u) => {
          setSel((s) => (s?.id === u.id ? u : s))
          feedsChanged()
        })
        .catch(() => {})
    }, 1800)
    return () => clearTimeout(t)
  }, [sel])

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
  const save = (f: Feed, patch: Partial<Feed>, ok: string): void =>
    void run(async () => {
      const upd = await api('feeds:save', { ...inputOf(f), ...patch }, f.id)
      feedsChanged()
      setSel(upd)
      refreshOutputs(upd)
    }, ok)
  const rename = (f: Feed, name: string): void => {
    nav.setRenaming(null)
    const n = name.trim()
    if (n && n !== f.name) save(f, { name: n }, `Nombre cambiado: ${n}`)
  }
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
        <button className="mf-new" onClick={() => nav.create()} title="Crea una carpeta aquí. Arrastra fuentes o carpetas encima para guardarlas en ella."><FolderPlus size={15} /> Nueva carpeta</button>
        <span className="tool-sep" />
        <button disabled={!sel || !service} onClick={() => sel && addToService(sel)}><ListPlus size={15} /> Añadir al servicio</button>
        <button className="go-live" disabled={!sel} onClick={() => sel && showNow(sel)} title="Lo pone en pantalla ahora (también con doble clic)"><MonitorPlay size={15} /> Proyectar ahora</button>
        <span className="spacer" />
        <span className="muted" style={{ fontSize: 12 }}>{shown.length === 1 ? '1 fuente' : `${shown.length} fuentes`}</span>
      </div>
      <div
        className="panel-body"
        style={{ flex: 1, minHeight: 0 }}
        onContextMenu={(e) => {
          if ((e.target as HTMLElement).closest('.bgtile')) return
          e.preventDefault()
          setMenu({ x: e.clientX, y: e.clientY })
        }}
      >
        <FolderBar nav={nav} root="Fuentes" />
        {shown.length === 0 && nav.children.length === 0 ? (
          <div className="empty">
            {nav.current ? (
              <>
                <h4>Carpeta vacía</h4>
                Vuelve atrás y arrastra fuentes encima de la carpeta, o crea una carpeta nueva estando dentro.
              </>
            ) : (
              <>
                <h4>Todavía no hay fuentes</h4>
                Pulsa «Nueva fuente» y elige una cámara, una capturadora HDMI→USB, la cámara virtual de OBS o NVIDIA Broadcast.
              </>
            )}
          </div>
        ) : (
          <div className="mgrid v-medium">
            <FolderTiles nav={nav} count={(id) => feeds.filter((f) => f.folder === id).length} />
            {shown.map((f) => {
              const drag = serviceDrag(() => ({ kind: 'camera', refId: f.id, title: f.name }))
              const dragProps =
                nav.renaming !== f.id
                  ? {
                      ...drag,
                      onDragStart: (e: DragEvent) => {
                        drag.onDragStart(e)
                        e.dataTransfer.setData(ITEM_DRAG, f.id)
                        e.dataTransfer.effectAllowed = 'copyMove'
                      }
                    }
                  : {}
              return (
                <div
                  key={f.id}
                  role="button"
                  tabIndex={0}
                  data-feed-tile={f.id}
                  className={'bgtile big feed-tile' + (sel?.id === f.id ? ' sel' : '')}
                  onClick={() => prepare(f)}
                  onDoubleClick={() => showNow(f)}
                  {...dragProps}
                  onKeyDown={(e) => {
                    if (nav.renaming === f.id) return
                    if (e.key === 'Enter') showNow(f)
                    if (e.key === 'F2') nav.setRenaming(f.id)
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault()
                    setSel(f)
                    setCtx({ f, x: e.clientX, y: e.clientY })
                  }}
                  title={`${f.videoLabel || 'Sin dispositivo'}\nClic: a Preparado · Doble clic: proyectar ahora · Clic derecho: más opciones`}
                >
                  {/* la imagen en vivo solo en la seleccionada; las demás, su foto fija (o el icono) */}
                  <span className="mthumb feed-ico">
                    {sel?.id === f.id ? <FeedVideo src={f} /> : f.thumb ? <img src={f.thumb} alt="" draggable={false} /> : <Cctv size={28} />}
                  </span>
                  {nav.renaming === f.id ? <RenameBox value={f.name} onDone={(v) => (v === null ? nav.setRenaming(null) : rename(f, v))} /> : <span className="nm">{f.name}</span>}
                </div>
              )
            })}
          </div>
        )}
        {ctx && (
          <ContextMenu
            at={ctx}
            onClose={() => setCtx(null)}
            items={[
              { label: 'Editar…', onClick: () => setEditor({ feed: ctx.f }) },
              { label: 'Cambiar nombre', onClick: () => nav.setRenaming(ctx.f.id) },
              { label: 'Elegir miniatura…', onClick: () => setThumbFor(ctx.f) },
              {
                label: 'Ajuste a la pantalla',
                icons: (Object.keys(FIT_LABEL) as MediaFit[]).map((k) => ({
                  icon: FIT_ICON[k],
                  title: FIT_LABEL[k] + (k === DEFAULT_FIT ? ' (normal)' : ''),
                  on: (ctx.f.fit ?? DEFAULT_FIT) === k,
                  onClick: () => save(ctx.f, { fit: k }, `${FIT_LABEL[k]}: ${ctx.f.name}`)
                }))
              },
              { label: 'Añadir al servicio', onClick: () => addToService(ctx.f) },
              { label: 'Proyectar ahora', onClick: () => showNow(ctx.f) },
              { label: 'Mover a carpeta…', onClick: () => setMoveFor(ctx) },
              { label: 'Ordenar por…', onClick: () => setMenu({ x: ctx.x, y: ctx.y }) },
              { label: 'Quitar', onClick: () => remove(ctx.f) }
            ]}
          />
        )}
        {moveFor && (
          <ContextMenu
            at={moveFor}
            onClose={() => setMoveFor(null)}
            items={[...nav.moveMenu(moveFor.f.folder ?? null, (to) => nav.moveItems([moveFor.f.id], to)), { label: 'Carpeta nueva aquí', onClick: () => nav.create([moveFor.f.id]) }]}
          />
        )}
        {menu && <ContextMenu at={menu} onClose={() => setMenu(null)} items={sortMenu(sort, setSort)} />}
      </div>
      {thumbFor && (
        <FeedThumbPicker
          f={thumbFor}
          onClose={() => setThumbFor(null)}
          onSave={(shot) => {
            setThumbFor(null)
            save(thumbFor, { thumb: shot }, 'Miniatura guardada')
          }}
        />
      )}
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

/** Sacar la foto fija de la miniatura: se ve la cámara en vivo y se pulsa cuando se ve bien. */
function FeedThumbPicker({ f, onSave, onClose }: { f: Feed; onSave(shot: string): void; onClose(): void }): JSX.Element {
  const video = useRef<HTMLVideoElement>(null)
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    acquireFeed(f, false)
      .then((s) => {
        if (alive && video.current) video.current.srcObject = s
      })
      .catch(() => alive && setErr('No se puede abrir la cámara. ¿Está conectada o la usa otro programa?'))
    return () => {
      alive = false
      releaseFeed(f, false)
    }
  }, [f])
  const take = (): void => {
    const s = captureFrame(video.current)
    if (s) onSave(s)
  }
  return (
    <Dialog
      title={`Miniatura de «${f.name}»`}
      onClose={onClose}
      footer={
        <>
          <button onClick={onClose}>Cancelar</button>
          <button className="primary" disabled={!!err} onClick={take}>Usar esta imagen</button>
        </>
      }
    >
      <div className="thumbpick">
        <video ref={video} autoPlay muted playsInline />
        <span className="muted">{err ?? 'Cuando se vea bien, pulsa «Usar esta imagen». Se guarda una foto fija: para enseñar la miniatura no hace falta abrir la cámara.'}</span>
      </div>
    </Dialog>
  )
}
