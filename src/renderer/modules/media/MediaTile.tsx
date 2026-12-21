import { useEffect, useRef, type ReactNode } from 'react'
import { Film, Plus } from 'lucide-react'
import type { MediaItem } from '@shared/types'
import { api } from '../../api'
import { mediaChanged, mediaUrl } from '../../state/media'

/** Miniatura de una imagen o un vídeo (los vídeos muestran un fotograma fijo y una marca de película). */
export function MediaThumb({ m }: { m: MediaItem }): JSX.Element {
  return (
    <span className="mthumb">
      {m.kind === 'image' ? (
        <img src={mediaUrl(m)} alt="" draggable={false} loading="lazy" />
      ) : (
        <video src={mediaUrl(m) + '#t=0.5'} muted preload="metadata" />
      )}
      {m.kind === 'video' && <span className="film" title="Vídeo"><Film size={12} /></span>}
    </span>
  )
}

/** Marcas que dicen dónde se usa un fondo («Canciones», «Biblia», «Esta diapositiva»…). */
export function Badges({ list }: { list: string[] }): JSX.Element | null {
  if (!list.length) return null
  return <span className="badges">{list.map((b) => <span key={b}>{b}</span>)}</span>
}

/** Cuadrícula de fondos: «Ninguno»/«Por defecto», los medios de la biblioteca y «Añadir…». */
export function MediaGrid(props: {
  items: MediaItem[]
  none?: { label: string; title: string; current: boolean; onPick(): void }
  badges?: (m: MediaItem) => string[]
  current?: (m: MediaItem) => boolean
  onPick(m: MediaItem): void
  onAdded?(added: MediaItem[]): void
}): JSX.Element {
  const add = async (): Promise<void> => {
    const added = await api('media:add', 'any')
    if (!added.length) return
    mediaChanged()
    props.onAdded?.(added)
  }
  return (
    <div className="bggrid">
      {props.none && (
        <button className={'bgtile' + (props.none.current ? ' cur' : '')} onClick={props.none.onPick} title={props.none.title}>
          <span className="mthumb none" />
          <span className="nm">{props.none.label}</span>
        </button>
      )}
      {props.items.map((m) => (
        <button key={m.id} className={'bgtile' + (props.current?.(m) ? ' cur' : '')} onClick={() => props.onPick(m)} title={m.path}>
          <MediaThumb m={m} />
          <Badges list={props.badges?.(m) ?? []} />
          <span className="nm">{m.name}</span>
        </button>
      ))}
      <button className="bgtile add" onClick={() => void add().catch((e) => alert(String(e?.message ?? e)))} title="Añadir imágenes o vídeos a la biblioteca">
        <span className="mthumb plus"><Plus size={22} /></span>
        <span className="nm">Añadir…</span>
      </button>
    </div>
  )
}

/** Ventanita desplegable que se cierra al hacer clic fuera o con Esc. */
export function Popover({ open, onClose, className, children, anchor }: { open: boolean; onClose(): void; className?: string; children: ReactNode; anchor: React.RefObject<HTMLElement | null> }): JSX.Element | null {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const down = (e: MouseEvent): void => {
      const t = e.target as Node
      if (!box.current?.contains(t) && !anchor.current?.contains(t)) onClose()
    }
    const key = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      }
    }
    window.addEventListener('mousedown', down)
    window.addEventListener('keydown', key, true)
    return () => {
      window.removeEventListener('mousedown', down)
      window.removeEventListener('keydown', key, true)
    }
  }, [open, onClose, anchor])
  if (!open) return null
  return <div ref={box} className={'bgpop ' + (className ?? '')} role="dialog">{children}</div>
}
