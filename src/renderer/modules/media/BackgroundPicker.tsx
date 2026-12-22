import { useRef, useState } from 'react'
import { ChevronDown, ImageIcon } from 'lucide-react'
import type { MediaItem } from '@shared/types'
import { useApp } from '../../state/AppState'
import { applyBackground, useMedia, type BgTarget } from '../../state/media'
import { useProjection } from '../../state/projection'
import { MediaGrid, Popover, type BadgeKind, type MenuItem } from './MediaTile'

/** Opciones del clic derecho sobre un fondo (barra y biblioteca). */
export function backgroundMenu(m: MediaItem, apply: (m: MediaItem | null, t: BgTarget) => void, logoId?: string | null): MenuItem[] {
  return [
    { label: 'Establecer por defecto en canciones', onClick: () => apply(m, 'song') },
    { label: 'Establecer por defecto en versículos', onClick: () => apply(m, 'bible') },
    { label: 'Establecer en canciones y versículos', onClick: () => apply(m, 'both') },
    { label: 'Establecer por defecto en temporizadores', onClick: () => apply(m, 'timer') },
    // el botón «Logo» enseña esta imagen en vez del logotipo de GOD'S FAM
    ...(m.kind !== 'image'
      ? []
      : logoId === m.id
        ? [{ label: 'Volver al logo de GOD\'S FAM', onClick: () => apply(null, 'logo') }]
        : [{ label: 'Usar como logo', onClick: () => apply(m, 'logo') }])
  ]
}

/**
 * Botón «Fondo» de la barra: desplegable con las miniaturas de la biblioteca de medios.
 * Clic = fondo de canciones y versículos (se ve primero en Preparado). Clic derecho = elegir solo canciones o solo versículos.
 * Las canciones y diapositivas con fondo propio (elegido en el editor) conservan el suyo.
 */
export function BackgroundPicker(): JSX.Element {
  const { run, updateSettings, setLibraryTab } = useApp()
  const { backgrounds } = useProjection()
  const { items } = useMedia(undefined, 'backgrounds')
  const [open, setOpen] = useState(false)
  const btn = useRef<HTMLButtonElement>(null)

  const apply = (m: MediaItem | null, t: BgTarget = 'both'): void => void run(() => applyBackground(m, t, updateSettings))
  const badges = (m: MediaItem): BadgeKind[] => [
    ...(backgrounds.song?.mediaId === m.id ? (['song'] as const) : []),
    ...(backgrounds.bible?.mediaId === m.id ? (['bible'] as const) : [])
  ]

  return (
    <div className="bgpick">
      <button ref={btn} className={'tb-btn' + (open ? ' open' : '')} onClick={() => setOpen((o) => !o)} title="Elegir el fondo de canciones y versículos (imagen o vídeo)" aria-expanded={open}>
        <ImageIcon size={24} strokeWidth={1.9} />
        <span>Fondo <ChevronDown size={11} /></span>
      </button>
      <Popover open={open} onClose={() => setOpen(false)} anchor={btn}>
        <MediaGrid
          items={items}
          none={{ label: 'Ninguno', title: 'Sin imagen: degradado oscuro', current: !backgrounds.song && !backgrounds.bible, onPick: () => apply(null) }}
          current={(m) => backgrounds.song?.mediaId === m.id || backgrounds.bible?.mediaId === m.id}
          badges={badges}
          onPick={(m) => apply(m)}
          onAdded={(a) => apply(a[0])}
          menu={(m) => backgroundMenu(m, apply, backgrounds.logo?.mediaId)}
        />
        <div className="bgfoot">
          <span className="muted">Clic: canciones y versículos · Clic derecho: elegir uno</span>
          <button onClick={() => { setLibraryTab('backgrounds'); setOpen(false) }}>Opciones…</button>
        </div>
      </Popover>
    </div>
  )
}
