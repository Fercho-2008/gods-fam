import { projectServiceItem } from '../../utils/prepareThenProject'
import { useEffect, useRef, useState, type DragEvent } from 'react'
import { BookOpen, Camera, Timer, Copy, Film, Image, Music, Pencil, Presentation, Bell, Trash2, Type, FolderOpen } from 'lucide-react'
import type { ServiceItemKind } from '@shared/types'
import { api } from '../../api'
import { useApp } from '../../state/AppState'
import { listen } from '../../utils/events'
import { isServiceDrag, readServiceDrag } from '../../utils/serviceDrag'
import { openTextSlide } from '../../state/templates'
import type { ServiceItem } from '@shared/types'

const editText = (it: ServiceItem): void => {
  const d = it.data as { text?: unknown; templateId?: unknown }
  openTextSlide({ itemId: it.id, title: it.title, text: typeof d.text === 'string' ? d.text : '', templateId: typeof d.templateId === 'string' ? d.templateId : null })
}

export const KIND_ICON: Record<ServiceItemKind, JSX.Element> = {
  song: <Music size={15} />, bible: <BookOpen size={15} />, text: <Type size={15} />, image: <Image size={15} />,
  video: <Film size={15} />, presentation: <Presentation size={15} />, alert: <Bell size={15} />, camera: <Camera size={15} />, timer: <Timer size={15} />
}
export const KIND_NAME: Record<ServiceItemKind, string> = {
  song: 'Canción', bible: 'Biblia', text: 'Texto', image: 'Imagen', video: 'Vídeo', presentation: 'Presentación', alert: 'Alerta', camera: 'Fuente', timer: 'Temporizador'
}

/** Lista del servicio: arrastrar para reordenar, duplicar, quitar. Todo se guarda al instante en SQLite. */
export function ServicePanel(): JSX.Element {
  const { service, setService, run, selectedItemId, selectItem, setDialog } = useApp()
  const [dragId, setDragId] = useState<string | null>(null)
  const [overIdx, setOverIdx] = useState<number | null>(null)
  /** Algo de una biblioteca se está arrastrando encima del servicio. */
  const [libOver, setLibOver] = useState(false)
  const [editing, setEditing] = useState(false)
  const nameRef = useRef<HTMLInputElement>(null)

  useEffect(() => listen('rename-service', () => setEditing(true)), [])
  useEffect(() => {
    if (editing) nameRef.current?.select()
  }, [editing])

  if (!service) return <section className="panel" />
  const items = service.items

  const rename = (name: string): void => {
    setEditing(false)
    const n = name.trim()
    if (n && n !== service.name) void run(async () => setService(await api('services:rename', service.id, n)), 'Servicio renombrado')
  }
  const drop = (to: number, e?: DragEvent): void => {
    // desde una biblioteca: se inserta en esa posición
    if (e && !dragId && isServiceDrag(e)) {
      const input = readServiceDrag(e)
      setOverIdx(null)
      setLibOver(false)
      if (!input) return
      void run(async () => {
        const s = await api('services:addItem', service.id, input, to)
        setService(s)
        selectItem(s.items[to]?.id ?? null)
      }, `Añadido al servicio: ${input.title}`)
      return
    }
    const id = dragId
    setDragId(null)
    setOverIdx(null)
    if (!id) return
    const from = items.findIndex((i) => i.id === id)
    const target = from < to ? to - 1 : to
    if (from === target) return
    void run(async () => setService(await api('services:moveItem', id, target)))
  }

  return (
    <section className="panel" data-tour="service">
      <div className="panel-head">
        <h2>Servicio</h2>
        {editing ? (
          <input
            ref={nameRef}
            defaultValue={service.name}
            style={{ flex: 1, padding: '3px 6px' }}
            onBlur={(e) => rename(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') rename(e.currentTarget.value)
              if (e.key === 'Escape') setEditing(false)
            }}
            aria-label="Nombre del servicio"
          />
        ) : (
          <span className="sub" title="Doble clic para renombrar (F2)" onDoubleClick={() => setEditing(true)}>
            {service.name}
          </span>
        )}
        <span className="spacer" />
        <button className="ghost icon" title="Renombrar (F2)" onClick={() => setEditing(true)}>
          <Pencil size={14} />
        </button>
        <button className="ghost icon" title="Abrir otro servicio (Ctrl+O)" onClick={() => setDialog('services')}>
          <FolderOpen size={15} />
        </button>
      </div>
      <div
        className={'panel-body' + (libOver ? ' lib-over' : '')}
        style={{ paddingTop: 4 }}
        onDragOver={(e) => {
          if (dragId || isServiceDrag(e)) {
            e.preventDefault()
            if (!dragId) {
              e.dataTransfer.dropEffect = 'copy'
              setLibOver(true)
            }
            setOverIdx(items.length)
          }
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) {
            setLibOver(false)
            if (!dragId) setOverIdx(null)
          }
        }}
        onDrop={(e) => {
          e.preventDefault()
          drop(items.length, e)
        }}
      >
        {items.length === 0 && (
          <div className="empty">
            <h4>Servicio vacío</h4>
            <span className="hint">Arrastra aquí canciones, pasajes de la Biblia, imágenes, vídeos, presentaciones, fuentes o temporizadores, o usa «Añadir al servicio» o el clic derecho.</span>
            <button className="ts-add" onClick={() => openTextSlide()}><Type size={14} /> Añadir una diapositiva de texto</button>
          </div>
        )}
        {items.map((it, i) => (
          <div
            key={it.id}
            className={
              'svc-item' + (it.id === selectedItemId ? ' sel' : '') + (it.id === dragId ? ' dragging' : '') + (overIdx === i && (dragId || libOver) ? ' drop-before' : '') +
              (i === items.length - 1 && overIdx === items.length && (dragId || libOver) ? ' drop-after' : '')
            }
            draggable
            tabIndex={0}
            onClick={() => selectItem(it.id)}
            onDoubleClick={() => projectServiceItem(it.id)}
            onKeyDown={(e) => e.key === 'Enter' && selectItem(it.id)}
            onDragStart={(e) => {
              setDragId(it.id)
              e.dataTransfer.effectAllowed = 'move'
            }}
            onDragEnd={() => {
              setDragId(null)
              setOverIdx(null)
            }}
            onDragOver={(e) => {
              if (!dragId && !isServiceDrag(e)) return
              e.preventDefault()
              e.stopPropagation()
              if (!dragId) {
                e.dataTransfer.dropEffect = 'copy'
                setLibOver(true)
              }
              setOverIdx(i)
            }}
            onDrop={(e) => {
              e.preventDefault()
              e.stopPropagation()
              drop(i, e)
            }}
          >
            <span className="num">{i + 1}</span>
            <span className="ic">{KIND_ICON[it.kind]}</span>
            <div className="nm">
              <div>{it.title}</div>
              <small>{KIND_NAME[it.kind]}</small>
            </div>
            <span className="acts">
              {it.kind === 'text' && (
                <button className="ghost icon" title="Editar el texto" onClick={(e) => {
                  e.stopPropagation()
                  editText(it)
                }}>
                  <Pencil size={13} />
                </button>
              )}
              <button className="ghost icon" title="Duplicar (Ctrl+D)" onClick={(e) => {
                e.stopPropagation()
                void run(async () => setService(await api('services:duplicateItem', it.id)))
              }}>
                <Copy size={13} />
              </button>
              <button className="ghost icon danger" title="Quitar del servicio (Supr)" onClick={(e) => {
                e.stopPropagation()
                void run(async () => {
                  setService(await api('services:removeItem', it.id))
                  if (selectedItemId === it.id) selectItem(null)
                })
              }}>
                <Trash2 size={13} />
              </button>
            </span>
          </div>
        ))}
      </div>
      <div className="panel-foot">
        <span className="muted" style={{ fontSize: 11.5 }}>
          {items.length} {items.length === 1 ? 'elemento' : 'elementos'} · guardado automático
        </span>
      </div>
    </section>
  )
}
