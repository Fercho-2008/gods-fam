import { useEffect, useRef, useState, type ReactNode } from 'react'
import { BookOpen, Cloud, Film, Music, Plus, Timer } from 'lucide-react'
import type { MediaItem } from '@shared/types'
import { api } from '../../api'
import { mediaChanged, mediaUrl } from '../../state/media'
import { useApp } from '../../state/AppState'
import { VideoStill } from '../../components/loadable'

/** Miniatura de una imagen o un vídeo (los vídeos muestran un fotograma fijo y una marca de película). */
export function MediaThumb({ m }: { m: MediaItem }): JSX.Element {
  // modo ligero: los vídeos no abren un reproductor por miniatura (solo el icono de película)
  const light = !!useApp().settings?.ui.light
  return (
    <span className="mthumb">
      {m.kind === 'image' ? (
        <img src={`gfmedia://${m.id}/t`} alt="" draggable={false} loading="lazy" decoding="async" />
      ) : light ? (
        <span className="mthumb-light" aria-hidden><Film size={28} /></span>
      ) : (
        // el fotograma elegido por el usuario (clic derecho → Elegir miniatura) o, si no, el del medio segundo
        <VideoStill src={mediaUrl(m)} at={m.thumbAt ?? 0.5} />
      )}
      {m.kind === 'video' && <span className="film" title="Vídeo"><Film size={12} /></span>}
      {m.online && <span className="film cloud" title="En línea: se mueve al proyectarlo y solo se ve con Internet"><Cloud size={13} /></span>}
    </span>
  )
}

export type BadgeKind = 'song' | 'bible' | 'timer' | 'logo'

/** Marcas pequeñas que dicen dónde es fondo por defecto: ♪ canciones, libro = versículos. */
export function Badges({ list }: { list: BadgeKind[] }): JSX.Element | null {
  if (!list.length) return null
  return (
    <span className="badges">
      {list.includes('song') && <span title="Fondo por defecto de las canciones"><Music size={11} /></span>}
      {list.includes('bible') && <span title="Fondo por defecto de los versículos"><BookOpen size={11} /></span>}
      {list.includes('timer') && <span title="Fondo por defecto de los temporizadores"><Timer size={11} /></span>}
      {list.includes('logo') && <span className="badge-logo" title="Se ve al pulsar «Logo»">LOGO</span>}
    </span>
  )
}

export interface MenuItem {
  label: string
  onClick?(): void
  /** Fila de botones solo con icono (p. ej. bucle / una vez); `label` queda como nombre accesible. */
  icons?: { icon: ReactNode; title: string; on: boolean; onClick(): void }[]
}

/** Menú contextual (clic derecho) sencillo, como el de Windows. */
export function ContextMenu({ at, items, onClose }: { at: { x: number; y: number }; items: MenuItem[]; onClose(): void }): JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const down = (e: MouseEvent): void => {
      if (!box.current?.contains(e.target as Node)) onClose()
    }
    const key = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      }
    }
    window.addEventListener('mousedown', down, true)
    window.addEventListener('keydown', key, true)
    return () => {
      window.removeEventListener('mousedown', down, true)
      window.removeEventListener('keydown', key, true)
    }
  }, [onClose])
  // que no se salga de la ventana
  const x = Math.min(at.x, window.innerWidth - 270)
  const y = Math.min(at.y, window.innerHeight - items.length * 26 - 12)
  return (
    <div ref={box} className="ctxmenu" role="menu" style={{ left: x, top: y }}>
      {items.map((it) =>
        it.icons ? (
          <div key={it.label} className="ctx-icons" role="group" aria-label={it.label}>
            {it.icons.map((b) => (
              <button key={b.title} role="menuitemradio" aria-checked={b.on} className={b.on ? 'on' : ''} title={b.title} aria-label={b.title} onClick={() => { onClose(); b.onClick() }}>
                {b.icon}
              </button>
            ))}
          </div>
        ) : (
          <button key={it.label} role="menuitem" onClick={() => { onClose(); it.onClick?.() }}>{it.label}</button>
        )
      )}
    </div>
  )
}

/** Cuadrícula de fondos: «Ninguno»/«Por defecto», los medios de la biblioteca y «Añadir…». Clic derecho = menú. */
export function MediaGrid(props: {
  items: MediaItem[]
  none?: { label: string; title: string; current: boolean; onPick(): void }
  badges?: (m: MediaItem) => BadgeKind[]
  current?: (m: MediaItem) => boolean
  onPick(m: MediaItem): void
  onAdded?(added: MediaItem[]): void
  menu?: (m: MediaItem) => MenuItem[]
  names?: boolean
}): JSX.Element {
  const [ctx, setCtx] = useState<{ m: MediaItem; x: number; y: number } | null>(null)
  const add = async (): Promise<void> => {
    const added = await api('media:add', 'any', 'backgrounds')
    if (!added.length) return
    mediaChanged()
    props.onAdded?.(added)
  }
  return (
    <div className={'bggrid' + (props.names ? ' names' : '')}>
      {props.none && (
        <button className={'bgtile' + (props.none.current ? ' cur' : '')} onClick={props.none.onPick} title={props.none.title}>
          <span className="mthumb none"><span>{props.none.label}</span></span>
          {props.names && <span className="nm">{props.none.label}</span>}
        </button>
      )}
      {props.items.map((m) => (
        <button
          key={m.id}
          className={'bgtile' + (props.current?.(m) ? ' cur' : '')}
          onClick={() => props.onPick(m)}
          onContextMenu={(e) => {
            if (!props.menu) return
            e.preventDefault()
            setCtx({ m, x: e.clientX, y: e.clientY })
          }}
          title={`${m.name}${props.menu ? '\nClic derecho: más opciones' : ''}`}
        >
          <MediaThumb m={m} />
          <Badges list={props.badges?.(m) ?? []} />
          {props.names && <span className="nm">{m.name}</span>}
        </button>
      ))}
      <button className="bgtile add" onClick={() => void add().catch((e) => alert(String(e?.message ?? e)))} title="Añadir imágenes o vídeos a la biblioteca">
        <span className="mthumb plus"><Plus size={22} /></span>
        {props.names && <span className="nm">Añadir…</span>}
      </button>
      {ctx && props.menu && <ContextMenu at={ctx} items={props.menu(ctx.m)} onClose={() => setCtx(null)} />}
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
      if ((t as HTMLElement).closest?.('.ctxmenu')) return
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
