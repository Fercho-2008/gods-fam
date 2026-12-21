import { useState } from 'react'
import { ArrowRightToLine, ListPlus, MonitorPlay, Plus, Repeat, Trash2 } from 'lucide-react'
import { mediaPresentation } from '@shared/slides'
import type { Background, MediaItem, MediaKind } from '@shared/types'
import { api } from '../../api'
import { useApp } from '../../state/AppState'
import { applyBackground, mediaChanged, useMedia, type BgTarget } from '../../state/media'
import { projection, useProjection } from '../../state/projection'
import { Badges, ContextMenu, MediaThumb } from './MediaTile'
import { backgroundMenu } from './BackgroundPicker'

const plural = (n: number): string => (n === 1 ? '1 archivo' : `${n} archivos`)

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
  const [sel, setSel] = useState<MediaItem | null>(null)
  const [ctx, setCtx] = useState<{ m: MediaItem; x: number; y: number } | null>(null)
  const what = kind === 'image' ? 'imágenes' : kind === 'video' ? 'vídeos' : 'imágenes o vídeos'

  const add = (): void =>
    void run(async () => {
      const added = await api('media:add', kind ?? 'any', lib)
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
      setSel(null)
      mediaChanged()
    })
  }
  const use = (m: MediaItem | null, t: BgTarget): void => {
    const where = t === 'both' ? 'canciones y versículos' : t === 'song' ? 'canciones' : 'versículos'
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
  const setLoop = (m: MediaItem, loop: boolean): void =>
    void run(async () => {
      const upd = await api('media:setLoop', m.id, loop)
      mediaChanged()
      if (sel?.id === m.id) setSel(upd)
      // si está en Preparado, se actualiza para que al enviarlo a directo ya vaya con el modo nuevo
      if (projection.get().preview?.key === `media:${m.id}`) projection.setPreview(mediaPresentation(upd), projection.get().previewItemId)
    }, loop ? `En bucle: ${m.name}` : `Una sola vez: ${m.name}`)
  const byId = (b: Background | null): MediaItem | undefined => (b ? items.find((m) => m.id === b.mediaId) : undefined)

  return (
    <>
      <div className="lib-tools">
        <button className="primary" onClick={add}><Plus size={15} /> Añadir {what}…</button>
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
          </>
        )}
        <button className="icon danger" disabled={!sel} onClick={() => sel && remove(sel)} title="Quitar de la biblioteca (el archivo no se borra)"><Trash2 size={15} /></button>
        <span className="spacer" />
        <span className="muted" style={{ fontSize: 12 }}>{plural(items.length)}</span>
      </div>
      {!kind && (
        <div className="bgdefaults">
          <DefaultSlot label="Fondo de las canciones" m={byId(backgrounds.song)} onClear={() => use(null, 'song')} />
          <DefaultSlot label="Fondo de los versículos" m={byId(backgrounds.bible)} onClear={() => use(null, 'bible')} />
          <span className="muted">Las canciones y diapositivas con fondo propio (se elige en el editor de la canción) mantienen el suyo.</span>
        </div>
      )}
      <div className="panel-body" style={{ flex: 1, minHeight: 0 }}>
        {items.length === 0 ? (
          <div className="empty">
            <h4>Todavía no hay {what}</h4>
            Añade archivos con el botón «Añadir». Se enlazan desde su carpeta (no se copian), así que no los muevas ni los borres.
          </div>
        ) : (
          <div className="mgrid">
            {items.map((m) => (
              <button
                key={m.id}
                className={'bgtile big' + (sel?.id === m.id ? ' sel' : '')}
                onClick={() => (asItem ? prepare(m) : setSel(m))}
                onDoubleClick={() => (asItem ? showNow(m) : use(m, 'both'))}
                onContextMenu={(e) => {
                  e.preventDefault()
                  setSel(m)
                  setCtx({ m, x: e.clientX, y: e.clientY })
                }}
                title={asItem ? `${m.path}\nClic: a Preparado · Doble clic: proyectar ahora · Clic derecho: más opciones` : `${m.path}\nDoble clic: canciones y versículos · Clic derecho: más opciones`}
              >
                <MediaThumb m={m} />
                {asItem && m.kind === 'video' && m.loop && <span className="loop-badge" title="En bucle"><Repeat size={12} /></span>}
                <Badges list={[...(backgrounds.song?.mediaId === m.id ? (['song'] as const) : []), ...(backgrounds.bible?.mediaId === m.id ? (['bible'] as const) : [])]} />
                <span className="nm">{m.name}</span>
              </button>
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
              ...(asItem ? [{ label: 'Añadir al servicio', onClick: () => addToService(ctx.m) }, { label: 'Proyectar ahora', onClick: () => showNow(ctx.m) }] : []),
              ...(asItem
                ? [ctx.m.inBackgrounds
                    ? { label: 'Ver en Fondos', onClick: () => setLibraryTab('backgrounds') }
                    : { label: 'Añadir a fondos', onClick: () => addToBackgrounds(ctx.m) }]
                : backgroundMenu(ctx.m, (m, t) => use(m, t))),
              { label: asItem ? 'Quitar de Medios' : 'Quitar de Fondos', onClick: () => remove(ctx.m) }
            ]}
          />
        )}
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
