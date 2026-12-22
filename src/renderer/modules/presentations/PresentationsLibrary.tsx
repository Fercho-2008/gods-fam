import { useEffect, useState } from 'react'
import { FileUp, ListPlus, MonitorPlay, Presentation as PresIcon } from 'lucide-react'
import { presentationSlides } from '@shared/slides'
import type { PresentationFile } from '@shared/types'
import { api } from '../../api'
import { useApp } from '../../state/AppState'
import { projection } from '../../state/projection'
import { emit, listen } from '../../utils/events'
import { serviceDrag } from '../../utils/serviceDrag'
import { ContextMenu } from '../media/MediaTile'
import './presentations.css'

function usePresentations(): PresentationFile[] {
  const [items, setItems] = useState<PresentationFile[]>([])
  useEffect(() => {
    const reload = (): void => void api('presentations:list').then(setItems).catch(() => setItems([]))
    reload()
    return listen('presentations-changed', reload)
  }, [])
  return items
}

interface Progress { file: number; files: number; done: number; total: number }

/**
 * Pestaña Presentaciones: PowerPoint y PDF importados. Cada diapositiva se convierte en una imagen al importar,
 * así se proyecta en cualquier PC sin abrir PowerPoint. Clic = Preparado · doble clic = proyectar · arrastrar = al servicio.
 */
export function PresentationsLibrary(): JSX.Element {
  const { run, notify, service, setService, selectItem } = useApp()
  const items = usePresentations()
  const [sel, setSel] = useState<PresentationFile | null>(null)
  const [busy, setBusy] = useState<Progress | null>(null)
  const [ctx, setCtx] = useState<{ p: PresentationFile; x: number; y: number } | null>(null)

  useEffect(() => window.gf.on('presentations:progress', (p) => setBusy(p as Progress)), [])

  const importFiles = (): void => {
    void run(async () => {
      try {
        const added = await api('presentations:import')
        if (added.length) {
          emit('presentations-changed')
          setSel(added[added.length - 1])
          projection.setPreview(presentationSlides(added[added.length - 1]))
          notify(added.length === 1 ? `Importada: ${added[0].name} (${added[0].slides} diapositivas)` : `${added.length} presentaciones importadas`)
        }
      } finally {
        setBusy(null)
        emit('presentations-changed')
      }
    })
  }
  const prepare = (p: PresentationFile): void => {
    setSel(p)
    selectItem(null)
    projection.setPreview(presentationSlides(p))
  }
  const showNow = (p: PresentationFile): void => {
    selectItem(null)
    projection.showNow(presentationSlides(p))
  }
  const addToService = (p: PresentationFile): void => {
    if (!service) return
    void run(async () => {
      setService(await api('services:addItem', service.id, { kind: 'presentation', refId: p.id, title: p.name }))
      notify(`Añadido al servicio: ${p.name}`)
    })
  }
  const rename = (p: PresentationFile): void => {
    const name = prompt('Nombre de la presentación', p.name)?.trim()
    if (!name || name === p.name) return
    void run(async () => {
      setSel(await api('presentations:rename', p.id, name))
      emit('presentations-changed')
    })
  }
  const remove = (p: PresentationFile): void => {
    if (!confirm(`¿Quitar la presentación «${p.name}»?\n\nSe borran las imágenes importadas; tu archivo original no se toca.`)) return
    void run(async () => {
      await api('presentations:remove', p.id)
      setSel(null)
      emit('presentations-changed')
    }, 'Presentación quitada')
  }

  return (
    <div className="pr">
      <div className="lib-tools">
        <button className="primary" onClick={importFiles} disabled={!!busy} title="PowerPoint (.pptx, .ppt) o PDF"><FileUp size={15} /> Importar PowerPoint o PDF…</button>
        <span className="tool-sep" />
        <button disabled={!sel || !service} onClick={() => sel && addToService(sel)}><ListPlus size={15} /> Añadir al servicio</button>
        <button className="go-live" disabled={!sel} onClick={() => sel && showNow(sel)} title="La pone en pantalla ahora (también con doble clic)"><MonitorPlay size={15} /> Proyectar ahora</button>
        <span className="spacer" />
        {busy ? (
          <span className="pr-busy" role="status">
            <span className="pr-bar"><i style={{ width: busy.total ? `${Math.round((busy.done / busy.total) * 100)}%` : '8%' }} /></span>
            {busy.files > 1 ? `Archivo ${busy.file} de ${busy.files} · ` : ''}
            {busy.total ? `Convirtiendo diapositiva ${busy.done} de ${busy.total}…` : 'Abriendo el archivo…'}
          </span>
        ) : (
          <span className="muted" style={{ fontSize: 12 }}>{items.length === 1 ? '1 presentación' : `${items.length} presentaciones`}</span>
        )}
      </div>
      <div className="panel-body" style={{ flex: 1, minHeight: 0 }}>
        {items.length === 0 && !busy ? (
          <div className="pr-empty">
            <PresIcon size={34} strokeWidth={1.5} />
            <p>Importa las presentaciones de la predicación o de los anuncios.</p>
            <p className="muted">PowerPoint necesita Microsoft PowerPoint instalado en este ordenador; los PDF funcionan siempre. Las animaciones y los vídeos de dentro del PowerPoint no se conservan.</p>
            <button className="primary" onClick={importFiles}><FileUp size={15} /> Importar PowerPoint o PDF…</button>
          </div>
        ) : (
          <div className="mgrid v-medium">
            {items.map((p) => (
              <div
                key={p.id}
                role="button"
                tabIndex={0}
                className={'bgtile big pr-tile' + (sel?.id === p.id ? ' sel' : '')}
                onClick={() => prepare(p)}
                onDoubleClick={() => showNow(p)}
                onKeyDown={(e) => e.key === 'Enter' && showNow(p)}
                {...serviceDrag(() => ({ kind: 'presentation', refId: p.id, title: p.name }))}
                onContextMenu={(e) => {
                  e.preventDefault()
                  setSel(p)
                  setCtx({ p, x: e.clientX, y: e.clientY })
                }}
                title={`${p.fileName}\nClic: a Preparado · Doble clic: proyectar ahora · Arrastrar: al servicio`}
              >
                <span className="mthumb pr-thumb">
                  <img src={`gfmedia://${p.id}/p/1`} alt="" draggable={false} loading="lazy" />
                  <span className="pr-kind">{p.source === 'pdf' ? 'PDF' : 'PPT'}</span>
                </span>
                <span className="nm">{p.name}</span>
                <span className="pr-sub">{p.slides === 1 ? '1 diapositiva' : `${p.slides} diapositivas`}</span>
              </div>
            ))}
          </div>
        )}
        {ctx && (
          <ContextMenu
            at={ctx}
            onClose={() => setCtx(null)}
            items={[
              { label: 'Proyectar ahora', onClick: () => showNow(ctx.p) },
              { label: 'Añadir al servicio', onClick: () => addToService(ctx.p) },
              { label: 'Cambiar el nombre…', onClick: () => rename(ctx.p) },
              { label: 'Quitar', onClick: () => remove(ctx.p) }
            ]}
          />
        )}
      </div>
    </div>
  )
}
