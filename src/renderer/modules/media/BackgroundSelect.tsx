import { useRef, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import type { MediaItem } from '@shared/types'
import { MediaGrid, MediaThumb, Popover } from './MediaTile'

/**
 * Selector compacto de fondo (editor de canciones): muestra el elegido y abre la cuadrícula de la biblioteca.
 * «Por defecto» = sin fondo propio (se usa el de la canción o el general de canciones).
 */
export function BackgroundSelect(props: {
  id: string
  label: string
  value: string | null
  items: MediaItem[]
  defaultLabel: string
  onChange(id: string | null): void
  disabled?: boolean
}): JSX.Element {
  const [open, setOpen] = useState(false)
  const btn = useRef<HTMLButtonElement>(null)
  const m = props.value ? props.items.find((x) => x.id === props.value) : undefined
  const pick = (id: string | null): void => {
    props.onChange(id)
    setOpen(false)
  }
  return (
    <div className="bgsel">
      <label htmlFor={props.id}>{props.label}</label>
      <div className="bgpick">
        <button id={props.id} ref={btn} disabled={props.disabled} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          {m ? <MediaThumb m={m} /> : <span className="mthumb none" />}
          <span className="nm">{m ? m.name : props.defaultLabel}</span>
          <ChevronDown size={12} />
        </button>
        <Popover open={open} onClose={() => setOpen(false)} anchor={btn} className="up">
          <MediaGrid
            names
            items={props.items}
            none={{ label: 'Por defecto', title: props.defaultLabel, current: !props.value, onPick: () => pick(null) }}
            current={(x) => x.id === props.value}
            onPick={(x) => pick(x.id)}
            onAdded={(a) => pick(a[0].id)}
          />
        </Popover>
      </div>
    </div>
  )
}
