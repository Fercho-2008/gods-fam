import { type DragEvent, useEffect, useRef, useState } from 'react'
import { ArrowRightToLine, ChevronLeft, Folder, FolderPlus, ListPlus, MonitorPlay, MoveHorizontal, Plus, Repeat, Shrink, Trash2, ZoomIn } from 'lucide-react'
import { Dialog } from '../../components/Dialog'
import { mediaPresentation } from '@shared/slides'
import type { Background, FolderPlace, MediaFit, MediaFolder, MediaItem, MediaKind } from '@shared/types'
import { api } from '../../api'
import { useApp } from '../../state/AppState'
import { applyBackground, mediaChanged, toBackground, useFolders, useMedia, type BgTarget } from '../../state/media'
import { projection, useProjection } from '../../state/projection'
import { Badges, ContextMenu, MediaThumb } from './MediaTile'
import { backgroundMenu } from './BackgroundPicker'
import { serviceDrag } from '../../utils/serviceDrag'
import { armPrepared, enterPrepared, projectIfArmed, typeAhead } from '../../utils/prepareThenProject'

const plural = (n: number): string => (n === 1 ? '1 archivo' : `${n} archivos`)
/** Arrastrar un archivo de la biblioteca encima de una carpeta (tipo propio: no se confunde con los del explorador). */
const MEDIA_DRAG = 'application/x-godsfam-media'

/**
 * Biblioteca de medios (pestañas Imágenes, Vídeos y Fondos). Los archivos se enlazan por su ruta, no se copian.
 * En «Fondos» arriba se ven los fondos por defecto de canciones y Biblia; elige uno y pulsa dónde aplicarlo.
 * Doble clic = canciones y Biblia.
 */
export function MediaLibrary({ kind }: { kind?: MediaKind }): JSX.Element {
  const { run, updateSettings, notify, service, setService, selectItem, setLibraryTab } = useApp()
  // En Medios (imágenes y vídeos) cada archivo es un elemento que se proyecta solo (los vídeos con sonido);
  // en Fondos se elige el fondo de canciones y versículos.
  const asItem = !!kind
  const lib = asItem ? 'media' : 'backgrounds'
  const { backgrounds } = useProjection()
  const { items } = useMedia(kind, lib)
  // carpetas: en Fondos, las de Fondos; en Medios, las de Imágenes o las de Vídeos
  const place: FolderPlace = kind ?? 'backgrounds'
  const { folders } = useFolders(place)
  const [folder, setFolder] = useState<string | null>(null)
  const [folderCtx, setFolderCtx] = useState<{ f: MediaFolder; x: number; y: number } | null>(null)
  const [moveFor, setMoveFor] = useState<{ m: MediaItem; x: number; y: number } | null>(null)
  const [dropOn, setDropOn] = useState<string | null>(null)
  const folderOf = (m: MediaItem): string | null => (lib === 'media' ? m.folderMedia : m.folderBg)
  const openFolder = folder ? folders.find((x) => x.id === folder) ?? null : null
  useEffect(() => {
    if (folder && !folders.some((x) => x.id === folder)) setFolder(null)
  }, [folders, folder])
  const known = new Set(folders.map((x) => x.id))
  const shown = items.filter((m) => {
    const f = folderOf(m)
    return folder ? f === folder : !f || !known.has(f)
  })
  const countIn = (id: string): number => items.filter((m) => folderOf(m) === id).length
  const [sel, setSel] = useState<MediaItem | null>(null)
  const [ctx, setCtx] = useState<{ m: MediaItem; x: number; y: number } | null>(null)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [thumbFor, setThumbFor] = useState<MediaItem | null>(null)
  const [fileOver, setFileOver] = useState(false)
  const [viewMenu, setViewMenu] = useState<{ x: number; y: number } | null>(null)
  const [view, setViewState] = useState<MediaView>(savedView)
  const setView = (v: MediaView): void => {
    setViewState(v)
    localStorage.setItem('gf.media.view', v)
  }
  const what = kind === 'image' ? 'imágenes' : kind === 'video' ? 'vídeos' : 'imágenes o vídeos'

  const add = (): void =>
    void run(async () => {
      const added = await api('media:add', kind ?? 'any', lib, folder)
      if (added.length) {
        mediaChanged()
        setSel(added[0])
        notify(added.length === 1 ? `Añadido: ${added[0].name}` : `Añadidos ${added.length} archivos`)
      }
    })
  const remove = (m: MediaItem): void => {
    const where = asItem ? 'Medios' : 'Fondos'
    if (!confirm(`¿Quitar «${m.name}» de ${where}? El archivo no se borra del ordenador.`)) return
    void run(async () => {
      await api('media:remove', m.id, lib)
      if (backgrounds.song?.mediaId === m.id) await applyBackground(null, 'song', updateSettings)
      if (backgrounds.bible?.mediaId === m.id) await applyBackground(null, 'bible', updateSettings)
      if (backgrounds.timer?.mediaId === m.id) await applyBackground(null, 'timer', updateSettings)
      setSel(null)
      mediaChanged()
    })
  }
  const use = (m: MediaItem | null, t: BgTarget): void => {
    if (t === 'logo') {
      void run(() => applyBackground(m, t, updateSettings), m ? `Logo: ${m.name}. Se verá al pulsar «Logo».` : 'Vuelve el logo de GOD\'S FAM')
      return
    }
    const where = t === 'both' ? 'canciones y versículos' : t === 'song' ? 'canciones' : t === 'timer' ? 'temporizadores' : 'versículos'
    void run(() => applyBackground(m, t, updateSettings), m ? `Fondo de ${where}: ${m.name}` : `Sin fondo en ${where}`)
  }
  const prepare = (m: MediaItem): void => {
    setSel(m)
    selectItem(null)
    projection.setPreview(mediaPresentation(m))
  }
  const showNow = (m: MediaItem): void => {
    selectItem(null)
    projection.showNow(mediaPresentation(m))
  }
  const addToService = (m: MediaItem): void => {
    if (!service) return
    void run(async () => {
      setService(await api('services:addItem', service.id, { kind: m.kind, refId: m.id, title: m.name }))
      notify(`Añadido al servicio: ${m.name}`)
    })
  }
  const addToBackgrounds = (m: MediaItem): void =>
    void run(async () => {
      await api('media:setLibrary', m.id, 'backgrounds', true)
      mediaChanged()
    }, `Añadido a Fondos: ${m.name}`)
  const rename = (m: MediaItem, name: string): void => {
    setRenaming(null)
    const n = name.trim()
    if (!n || n === m.name) return
    void run(async () => {
      const upd = await api('media:update', m.id, { name: n })
      mediaChanged()
      if (sel?.id === m.id) setSel(upd)
    }, `Nombre cambiado: ${n}`)
  }
  // Todo llena la pantalla de proyección sin deformar (ampliar). Cada archivo puede tener el suyo (clic derecho).
  const defaultFit: MediaFit = DEFAULT_FIT
  const setFit = (m: MediaItem, fit: MediaFit | null): void =>
    void run(async () => {
      const upd = await api('media:update', m.id, { fit })
      mediaChanged()
      const p = projection.get()
      if (p.preview?.key === `media:${m.id}`) projection.setPreview(mediaPresentation(upd), p.previewItemId, p.previewIndex)
      if (p.live?.key === `media:${m.id}`) projection.showNow(mediaPresentation(upd), p.liveIndex)
      // si es un fondo por defecto, se ve al momento con el ajuste nuevo
      const patch: Record<string, ReturnType<typeof toBackground>> = {}
      if (p.backgrounds.song?.mediaId === m.id) patch.song = toBackground(upd)
      if (p.backgrounds.bible?.mediaId === m.id) patch.bible = toBackground(upd)
      if (p.backgrounds.timer?.mediaId === m.id) patch.timer = toBackground(upd)
      if (Object.keys(patch).length) projection.setBackgrounds(patch, true)
    }, `${FIT_LABEL[fit ?? defaultFit]}: ${m.name}`)
  const saveThumb = (m: MediaItem, t: number | null): void => {
    setThumbFor(null)
    void run(async () => {
      await api('media:update', m.id, { thumbAt: t })
      mediaChanged()
    }, t === null ? 'Miniatura automática' : 'Miniatura guardada')
  }
  const setLoop = (m: MediaItem, loop: boolean): void =>
    void run(async () => {
      const upd = await api('media:setLoop', m.id, loop)
      mediaChanged()
      if (sel?.id === m.id) setSel(upd)
      // si está en Preparado, se actualiza para que al enviarlo a directo ya vaya con el modo nuevo
      if (projection.get().preview?.key === `media:${m.id}`) projection.setPreview(mediaPresentation(upd), projection.get().previewItemId)
    }, loop ? `En bucle: ${m.name}` : `Una sola vez: ${m.name}`)
  // --- carpetas
  const newFolder = (moveIds: string[] = []): void =>
    void run(async () => {
      const f = await api('media:folderSave', place, 'Carpeta nueva')
      if (moveIds.length) await api('media:move', moveIds, lib, f.id)
      mediaChanged()
      setFolder(null)
      setRenaming('f:' + f.id)
    })
  const renameFolder = (f: MediaFolder, name: string): void => {
    setRenaming(null)
    const n = name.trim()
    if (!n || n === f.name) return
    void run(async () => {
      await api('media:folderSave', place, n, f.id)
      mediaChanged()
    }, `Carpeta: ${n}`)
  }
  const removeFolder = (f: MediaFolder): void => {
    const n = countIn(f.id)
    if (!confirm(`¿Borrar la carpeta «${f.name}»?${n ? ` Sus ${plural(n)} no se borran: vuelven fuera de carpetas.` : ''}`)) return
    void run(async () => {
      await api('media:folderRemove', f.id)
      if (folder === f.id) setFolder(null)
      mediaChanged()
    }, `Carpeta borrada: ${f.name}`)
  }
  const moveTo = (ids: string[], to: string | null): void =>
    void run(async () => {
      await api('media:move', ids, lib, to)
      mediaChanged()
    }, to ? `Movido a «${folders.find((x) => x.id === to)?.name ?? 'la carpeta'}»` : 'Movido fuera de carpetas')
  // arrastrar un archivo: al servicio (solo Medios) y encima de una carpeta (Medios y Fondos)
  const dragProps = (m: MediaItem): { draggable: true; onDragStart(e: DragEvent): void; onDragEnd(): void } => {
    const base = asItem ? serviceDrag(() => ({ kind: m.kind, refId: m.id, title: m.name })) : null
    return {
      draggable: true,
      onDragStart(e) {
        base?.onDragStart(e)
        if (e.defaultPrevented) return
        e.dataTransfer.setData(MEDIA_DRAG, m.id)
        if (!base) e.dataTransfer.setData('text/plain', m.name)
        e.dataTransfer.effectAllowed = 'copyMove'
      },
      onDragEnd() {
        base?.onDragEnd()
        setDropOn(null)
      }
    }
  }
  const dropProps = (to: string | null, key: string): { onDragOver(e: DragEvent): void; onDragLeave(e: DragEvent): void; onDrop(e: DragEvent): void } => ({
    onDragOver(e) {
      if (!e.dataTransfer.types.includes(MEDIA_DRAG)) return
      e.preventDefault()
      e.stopPropagation()
      e.dataTransfer.dropEffect = 'move'
      setDropOn(key)
    },
    onDragLeave(e) {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDropOn(null)
    },
    onDrop(e) {
      const id = e.dataTransfer.getData(MEDIA_DRAG)
      setDropOn(null)
      if (!id) return
      e.preventDefault()
      e.stopPropagation()
      moveTo([id], to)
    }
  })
  const byId = (b: Background | null): MediaItem | undefined => (b ? items.find((m) => m.id === b.mediaId) : undefined)

  return (
    <>
      <div className="lib-tools">
        <button className="primary" onClick={add}><Plus size={15} /> Añadir {what}…</button>
        <button className="mf-new" onClick={() => newFolder()} title="Crea una carpeta para ordenar los archivos. Arrastra archivos encima para guardarlos en ella."><FolderPlus size={15} /> Nueva carpeta</button>
        <span className="tool-sep" />
        {asItem ? (
          <>
            <button disabled={!sel || !service} onClick={() => sel && addToService(sel)} title="Añade el archivo elegido al servicio"><ListPlus size={15} /> Añadir al servicio</button>
            <button className="go-live" disabled={!sel} onClick={() => sel && showNow(sel)} title="Lo pone en pantalla ahora (también con doble clic)"><MonitorPlay size={15} /> Proyectar ahora</button>
            <span className="muted" style={{ fontSize: 12 }}>{kind === 'video' ? 'Los vídeos de Medios suenan; los de Fondos, no.' : 'Clic derecho: añadir a Fondos'}</span>
          </>
        ) : (
          <>
            <span className="muted" style={{ fontSize: 12 }}>Usar el elegido en:</span>
            <button disabled={!sel} onClick={() => sel && use(sel, 'both')} title="También con doble clic">Canciones y versículos</button>
            <button disabled={!sel} onClick={() => sel && use(sel, 'song')}>Solo canciones</button>
            <button disabled={!sel} onClick={() => sel && use(sel, 'bible')}>Solo versículos</button>
            <button disabled={!sel} onClick={() => sel && use(sel, 'timer')} title="Fondo por defecto de los temporizadores">Temporizadores</button>
          </>
        )}
        <button className="icon danger" disabled={!sel} onClick={() => sel && remove(sel)} title="Quitar de la biblioteca (el archivo no se borra)"><Trash2 size={15} /></button>
        <span className="spacer" />
        <span className="muted" style={{ fontSize: 12 }}>{plural(shown.length)}</span>
      </div>
      {!kind && (
        <div className="bgdefaults">
          <DefaultSlot label="Fondo de las canciones" m={byId(backgrounds.song)} onClear={() => use(null, 'song')} />
          <DefaultSlot label="Fondo de los versículos" m={byId(backgrounds.bible)} onClear={() => use(null, 'bible')} />
          <DefaultSlot label="Fondo de los temporizadores" m={byId(backgrounds.timer ?? null)} onClear={() => use(null, 'timer')} />
          <span className="muted">Las canciones y diapositivas con fondo propio (se elige en el editor de la canción) mantienen el suyo.</span>
        </div>
      )}
      <div
        className={'panel-body' + (fileOver ? ' file-over' : '')}
        style={{ flex: 1, minHeight: 0 }}
        data-drop-hint={`Suelte aquí para añadir a ${asItem ? (kind === 'image' ? 'Imágenes' : kind === 'video' ? 'Vídeos' : 'Medios') : 'Fondos'}`}
        onDragOver={(e) => {
          // archivos arrastrados desde el explorador de Windows
          if (!e.dataTransfer.types.includes('Files')) return
          e.preventDefault()
          e.dataTransfer.dropEffect = 'copy'
          setFileOver(true)
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFileOver(false)
        }}
        onDrop={(e) => {
          if (!e.dataTransfer.files.length) return
          e.preventDefault()
          setFileOver(false)
          const paths = [...e.dataTransfer.files].map((f) => window.gf.pathFor(f)).filter(Boolean)
          void run(async () => {
            const added = await api('media:addPaths', paths, kind ?? 'any', lib, folder)
            if (!added.length) {
              notify(`Ninguno de esos archivos es ${kind === 'image' ? 'una imagen' : kind === 'video' ? 'un vídeo' : 'una imagen o un vídeo'} que se pueda usar.`, 'error')
              return
            }
            mediaChanged()
            setSel(added[0])
            notify(added.length === 1 ? `Añadido: ${added[0].name}` : `Añadidos ${added.length} archivos`)
          })
        }}
        onContextMenu={(e) => {
          // clic derecho en el hueco (no en un archivo): tamaño de los iconos
          if ((e.target as HTMLElement).closest('.bgtile')) return
          e.preventDefault()
          setViewMenu({ x: e.clientX, y: e.clientY })
        }}
      >
        {openFolder && (
          <div className={'mf-bar' + (dropOn === 'root' ? ' drop' : '')} {...dropProps(null, 'root')}>
            <button className="ghost" onClick={() => setFolder(null)} title="Volver. Arrastra aquí un archivo para sacarlo de la carpeta.">
              <ChevronLeft size={15} /> {asItem ? (kind === 'image' ? 'Imágenes' : 'Vídeos') : 'Fondos'}
            </button>
            <Folder size={15} />
            <b>{openFolder.name}</b>
          </div>
        )}
        {shown.length === 0 && (folder || folders.length === 0) ? (
          <div className="empty">
            {folder ? (
              <>
                <h4>Carpeta vacía</h4>
                Añade archivos con «Añadir» estando dentro, o vuelve atrás y arrástralos encima de la carpeta.
              </>
            ) : (
              <>
                <h4>Todavía no hay {what}</h4>
                Añade archivos con el botón «Añadir». Se enlazan desde su carpeta (no se copian), así que no los muevas ni los borres.
              </>
            )}
          </div>
        ) : (
          <div
            className={'mgrid v-' + view}
            onKeyDown={(e) => {
              // buscar escribiendo: «coro» salta al primer archivo que empiece así
              if (renaming || (e.target as HTMLElement).tagName === 'INPUT') return
              const i = typeAhead(e, shown.map((x) => x.name))
              if (i === null) return
              e.preventDefault()
              e.stopPropagation()
              if (i < 0) return
              const it = shown[i]
              if (asItem) prepare(it)
              else setSel(it)
              const el = document.querySelector<HTMLElement>(`[data-media-tile="${it.id}"]`)
              el?.focus()
              el?.scrollIntoView({ block: 'nearest' })
            }}
          >
            {!folder &&
              folders.map((fo) => (
                <div
                  key={fo.id}
                  role="button"
                  tabIndex={0}
                  className={'bgtile big mf-tile' + (dropOn === fo.id ? ' drop' : '')}
                  data-media-folder={fo.id}
                  onClick={() => renaming !== 'f:' + fo.id && setFolder(fo.id)}
                  onKeyDown={(e) => {
                    if (renaming === 'f:' + fo.id) return
                    if (e.key === 'Enter') setFolder(fo.id)
                    if (e.key === 'F2') setRenaming('f:' + fo.id)
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault()
                    setFolderCtx({ f: fo, x: e.clientX, y: e.clientY })
                  }}
                  title={`Carpeta «${fo.name}»\nClic: abrir · Arrastra archivos encima para guardarlos aquí · Clic derecho: más opciones`}
                  {...dropProps(fo.id, fo.id)}
                >
                  <span className="mthumb mf-ico">
                    <Folder size={38} strokeWidth={1.3} />
                    <span className="mf-n">{countIn(fo.id)}</span>
                  </span>
                  {renaming === 'f:' + fo.id ? (
                    <RenameBox value={fo.name} onDone={(v) => (v === null ? setRenaming(null) : renameFolder(fo, v))} />
                  ) : (
                    <span className="nm">{fo.name}</span>
                  )}
                </div>
              ))}
            {shown.map((m) => (
              <div
                key={m.id}
                role="button"
                tabIndex={0}
                className={'bgtile big' + (sel?.id === m.id ? ' sel' : '')}
                data-media-tile={m.id}
                onKeyDown={(e) => {
                  if (renaming === m.id) return
                  if (e.key === 'Enter') asItem ? enterPrepared(`media:${m.id}`, () => prepare(m)) : use(m, 'both')
                  if (e.key === 'F2') setRenaming(m.id)
                }}
                onMouseDown={(e) => asItem && armPrepared(e, (k) => k === `media:${m.id}`)}
                onClick={() => (asItem ? prepare(m) : setSel(m))}
                onDoubleClick={() => (asItem ? projectIfArmed() : use(m, 'both'))}
                {...(renaming !== m.id ? dragProps(m) : {})}
                onContextMenu={(e) => {
                  e.preventDefault()
                  setSel(m)
                  setCtx({ m, x: e.clientX, y: e.clientY })
                }}
                title={asItem ? `${m.path}\nClic: a Preparado · Doble clic: proyectar · Escribir: buscar · Clic derecho: más opciones` : `${m.path}\nDoble clic: canciones y versículos · Clic derecho: más opciones`}
              >
                <MediaThumb m={m} />
                {asItem && m.kind === 'video' && m.loop && <span className="loop-badge" title="En bucle"><Repeat size={12} /></span>}
                <Badges list={[...(backgrounds.song?.mediaId === m.id ? (['song'] as const) : []), ...(backgrounds.bible?.mediaId === m.id ? (['bible'] as const) : []), ...(backgrounds.timer?.mediaId === m.id ? (['timer'] as const) : []), ...(backgrounds.logo?.mediaId === m.id ? (['logo'] as const) : [])]} />
                {renaming === m.id ? (
                  <RenameBox value={m.name} onDone={(v) => (v === null ? setRenaming(null) : rename(m, v))} />
                ) : (
                  <span className="nm">{m.name}</span>
                )}
              </div>
            ))}
          </div>
        )}
        {ctx && (
          <ContextMenu
            at={ctx}
            onClose={() => setCtx(null)}
            items={[
              ...(asItem && ctx.m.kind === 'video'
                ? [{
                    label: 'Reproducción del vídeo',
                    icons: [
                      { icon: <ArrowRightToLine size={16} />, title: 'Una sola vez (al terminar se queda en el último fotograma)', on: !ctx.m.loop, onClick: () => setLoop(ctx.m, false) },
                      { icon: <Repeat size={16} />, title: 'En bucle', on: ctx.m.loop, onClick: () => setLoop(ctx.m, true) }
                    ]
                  }]
                : []),
              {
                label: 'Ajuste a la pantalla',
                icons: (Object.keys(FIT_LABEL) as MediaFit[]).map((f) => ({
                  icon: FIT_ICON[f],
                  title: FIT_LABEL[f] + (f === defaultFit ? ' (normal)' : ''),
                  on: (ctx.m.fit ?? defaultFit) === f,
                  onClick: () => setFit(ctx.m, f === defaultFit ? null : f)
                }))
              },
              ...(asItem ? [{ label: 'Añadir al servicio', onClick: () => addToService(ctx.m) }, { label: 'Proyectar ahora', onClick: () => showNow(ctx.m) }] : []),
              ...(asItem
                ? [ctx.m.inBackgrounds
                    ? { label: 'Ver en Fondos', onClick: () => setLibraryTab('backgrounds') }
                    : { label: 'Añadir a fondos', onClick: () => addToBackgrounds(ctx.m) }]
                : backgroundMenu(ctx.m, (m, t) => use(m, t), backgrounds.logo?.mediaId)),
              { label: 'Mover a carpeta…', onClick: () => setMoveFor(ctx) },
              { label: 'Cambiar nombre', onClick: () => setRenaming(ctx.m.id) },
              ...(ctx.m.kind === 'video' ? [{ label: 'Elegir miniatura…', onClick: () => setThumbFor(ctx.m) }] : []),
              { label: asItem ? 'Quitar de Medios' : 'Quitar de Fondos', onClick: () => remove(ctx.m) }
            ]}
          />
        )}
        {moveFor && (
          <ContextMenu
            at={moveFor}
            onClose={() => setMoveFor(null)}
            items={[
              ...(folderOf(moveFor.m) ? [{ label: 'Fuera de carpetas', onClick: () => moveTo([moveFor.m.id], null) }] : []),
              ...folders.filter((x) => x.id !== folderOf(moveFor.m)).map((x) => ({ label: `«${x.name}»`, onClick: () => moveTo([moveFor.m.id], x.id) })),
              { label: 'Carpeta nueva', onClick: () => newFolder([moveFor.m.id]) }
            ]}
          />
        )}
        {folderCtx && (
          <ContextMenu
            at={folderCtx}
            onClose={() => setFolderCtx(null)}
            items={[
              { label: 'Abrir', onClick: () => setFolder(folderCtx.f.id) },
              { label: 'Cambiar nombre', onClick: () => setRenaming('f:' + folderCtx.f.id) },
              { label: 'Borrar carpeta', onClick: () => removeFolder(folderCtx.f) }
            ]}
          />
        )}
        {viewMenu && (
          <ContextMenu
            at={viewMenu}
            onClose={() => setViewMenu(null)}
            items={(Object.keys(VIEW_LABEL) as MediaView[]).map((v) => ({ label: (v === view ? '✓ ' : '\u2003') + VIEW_LABEL[v], onClick: () => setView(v) }))}
          />
        )}
        {thumbFor && <ThumbPicker m={thumbFor} onSave={(t) => saveThumb(thumbFor, t)} onClose={() => setThumbFor(null)} />}
      </div>
    </>
  )
}

function DefaultSlot({ label, m, onClear }: { label: string; m?: MediaItem; onClear(): void }): JSX.Element {
  return (
    <div className="bgslot">
      {m ? <MediaThumb m={m} /> : <span className="mthumb none" />}
      <div>
        <div className="lbl">{label}</div>
        <div className="nm">{m ? m.name : 'Ninguno (degradado oscuro)'}</div>
        {m && <button className="ghost" onClick={onClear}>Quitar</button>}
      </div>
    </div>
  )
}

export const DEFAULT_FIT: MediaFit = 'cover'
export const FIT_LABEL: Record<MediaFit, string> = {
  contain: 'Mantener (se ve entera, con franjas si no encaja)',
  fill: 'Estirar (llena la pantalla deformando)',
  cover: 'Ampliar (llena la pantalla recortando los bordes)'
}
export const FIT_ICON: Record<MediaFit, JSX.Element> = { contain: <Shrink size={16} />, fill: <MoveHorizontal size={16} />, cover: <ZoomIn size={16} /> }

type MediaView = 'large' | 'medium' | 'small'
const VIEW_LABEL: Record<MediaView, string> = { large: 'Iconos grandes', medium: 'Iconos medianos', small: 'Iconos pequeños' }
// por defecto medianos: caben más
const savedView = (): MediaView => {
  const v = localStorage.getItem('gf.media.view')
  return v === 'large' || v === 'small' ? v : 'medium'
}

/** Cuadro para escribir el nombre nuevo en la propia miniatura. Intro guarda, Esc cancela. */
function RenameBox({ value, onDone }: { value: string; onDone(v: string | null): void }): JSX.Element {
  const ref = useRef<HTMLInputElement>(null)
  const done = useRef(false)
  useEffect(() => ref.current?.select(), [])
  const finish = (v: string | null): void => {
    if (done.current) return
    done.current = true
    onDone(v)
  }
  return (
    <input
      ref={ref}
      className="nm-edit"
      defaultValue={value}
      autoFocus
      aria-label="Nombre nuevo"
      maxLength={200}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.key === 'Enter') finish(e.currentTarget.value)
        if (e.key === 'Escape') finish(null)
      }}
      onBlur={(e) => finish(e.currentTarget.value)}
    />
  )
}

const clock = (t: number): string => (Number.isFinite(t) ? `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}` : '0:00')

/** Elegir el fotograma del vídeo que se usa de miniatura, moviendo la barra. */
function ThumbPicker({ m, onSave, onClose }: { m: MediaItem; onSave(t: number | null): void; onClose(): void }): JSX.Element {
  const video = useRef<HTMLVideoElement>(null)
  const [dur, setDur] = useState(0)
  const [t, setT] = useState(m.thumbAt ?? 0.5)
  useEffect(() => {
    if (video.current && Math.abs(video.current.currentTime - t) > 0.01) video.current.currentTime = t
  }, [t])
  return (
    <Dialog
      title={`Miniatura de «${m.name}»`}
      onClose={onClose}
      footer={
        <>
          <button onClick={() => onSave(null)} style={{ marginRight: 'auto' }} title="Vuelve al fotograma automático">Automática</button>
          <button onClick={onClose}>Cancelar</button>
          <button className="primary" onClick={() => onSave(Math.round(t * 100) / 100)}>Usar este fotograma</button>
        </>
      }
    >
      <div className="thumbpick">
        <video
          ref={video}
          src={`gfmedia://${m.id}/`}
          muted
          preload="auto"
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration
            setDur(Number.isFinite(d) ? d : 0)
            e.currentTarget.currentTime = Math.min(t, Number.isFinite(d) ? d : t)
          }}
        />
        <div className="thumbpick-bar">
          <input type="range" min={0} max={Math.max(0.1, dur)} step={0.04} value={Math.min(t, Math.max(0.1, dur))} onChange={(e) => setT(Number(e.target.value))} aria-label="Momento del vídeo" />
          <span>{clock(t)} / {clock(dur)}</span>
        </div>
        <span className="muted">Mueve la barra hasta el momento que quieras ver en la miniatura.</span>
      </div>
    </Dialog>
  )
}
