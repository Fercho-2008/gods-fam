/**
 * Selector con miniaturas FIJAS (en lugar de una lista de nombres): vídeos con su fotograma, cámaras con su foto,
 * temporizadores dibujados quietos. La lista se abre debajo del botón (sirve también dentro de otro desplegable).
 */
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { Cctv, ChevronDown } from 'lucide-react'
import type { Feed, MediaItem, Timer } from '@shared/types'
import { MediaThumb } from '../modules/media/MediaTile'
import { TimerView } from './TimerView'
import './thumb-select.css'

export interface ThumbOption {
  key: string
  title: string
  group: string
  thumb: ReactNode
}

export const mediaThumb = (m: MediaItem): ReactNode => <MediaThumb m={m} />
export const feedThumb = (f: Feed): ReactNode => (
  <span className="mthumb feed-ico">{f.thumb ? <img src={f.thumb} alt="" draggable={false} /> : <Cctv size={22} />}</span>
)
export const timerThumb = (t: Timer): ReactNode => (
  <span className="mthumb tm-thumb"><TimerView cfg={{ ...t, title: '' }} run={null} still /></span>
)

export function ThumbSelect({ value, options, placeholder, onChange, footer, id }: { value: string; options: ThumbOption[]; placeholder: string; onChange(key: string): void; footer?: ReactNode; id?: string }): JSX.Element {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const sel = options.find((o) => o.key === value)
  useEffect(() => {
    if (!open) return
    const down = (e: MouseEvent): void => {
      if (!box.current?.contains(e.target as Node)) setOpen(false)
    }
    window.addEventListener('mousedown', down, true)
    return () => window.removeEventListener('mousedown', down, true)
  }, [open])
  const groups = [...new Set(options.map((o) => o.group))]
  return (
    <div className="tsel" ref={box}>
      <button type="button" id={id} className={'tsel-btn' + (open ? ' open' : '')} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        {sel ? <span className="tsel-th">{sel.thumb}</span> : null}
        <span className={'tsel-name' + (sel ? '' : ' muted')}>{sel ? sel.title : placeholder}</span>
        <ChevronDown size={14} />
      </button>
      {open && (
        <div className="tsel-list" role="listbox">
          {options.length === 0 && <p className="tsel-empty">No hay nada que elegir todavía.</p>}
          {groups.map((g) => (
            <div key={g}>
              <div className="tsel-h">{g}</div>
              <div className="tsel-grid">
                {options.filter((o) => o.group === g).map((o) => (
                  <button
                    type="button"
                    key={o.key}
                    role="option"
                    aria-selected={o.key === value}
                    className={'tsel-it' + (o.key === value ? ' on' : '')}
                    title={o.title}
                    onClick={() => {
                      onChange(o.key)
                      setOpen(false)
                    }}
                  >
                    <span className="tsel-th">{o.thumb}</span>
                    <span className="tsel-nm">{o.title}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
          {footer && <div className="tsel-foot" onClick={() => setOpen(false)}>{footer}</div>}
        </div>
      )}
    </div>
  )
}
