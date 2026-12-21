import { useRef, useState } from 'react'
import { ChevronDown, ImageIcon } from 'lucide-react'
import type { MediaItem } from '@shared/types'
import { useApp } from '../../state/AppState'
import { BG_TARGET_LABEL, applyBackground, useMedia, type BgTarget } from '../../state/media'
import { useProjection } from '../../state/projection'
import { MediaGrid, Popover } from './MediaTile'

let lastTarget: BgTarget = 'both'

/**
 * Botón «Fondo» de la barra: desplegable con las miniaturas de la biblioteca de medios.
 * Arriba se elige a qué se aplica (canciones y Biblia, solo canciones o solo Biblia); clic = aplicado y guardado.
 */
export function BackgroundPicker(): JSX.Element {
  const { run, updateSettings, setLibraryTab } = useApp()
  const { backgrounds } = useProjection()
  const { items } = useMedia()
  const [open, setOpen] = useState(false)
  const [target, setTarget] = useState<BgTarget>(lastTarget)
  const btn = useRef<HTMLButtonElement>(null)

  const pickTarget = (t: BgTarget): void => {
    lastTarget = t
    setTarget(t)
  }
  const apply = (m: MediaItem | null): void => void run(() => applyBackground(m, target, updateSettings))
  const isCur = (id: string | null): boolean =>
    target === 'song' ? (backgrounds.song?.mediaId ?? null) === id
    : target === 'bible' ? (backgrounds.bible?.mediaId ?? null) === id
    : (backgrounds.song?.mediaId ?? null) === id && (backgrounds.bible?.mediaId ?? null) === id
  const badges = (m: MediaItem): string[] => [
    ...(backgrounds.song?.mediaId === m.id ? ['Canciones'] : []),
    ...(backgrounds.bible?.mediaId === m.id ? ['Biblia'] : [])
  ]

  return (
    <div className="bgpick">
      <button ref={btn} className={'tb-btn' + (open ? ' open' : '')} onClick={() => setOpen((o) => !o)} title="Elegir el fondo de canciones y Biblia (imagen o vídeo)" aria-expanded={open}>
        <ImageIcon size={24} strokeWidth={1.9} />
        <span>Fondo <ChevronDown size={11} /></span>
      </button>
      <Popover open={open} onClose={() => setOpen(false)} anchor={btn}>
        <div className="bghead">
          <span>Aplicar a</span>
          <div className="seg">
            {(Object.keys(BG_TARGET_LABEL) as BgTarget[]).map((t) => (
              <button key={t} className={target === t ? 'on' : ''} onClick={() => pickTarget(t)}>{BG_TARGET_LABEL[t]}</button>
            ))}
          </div>
        </div>
        <MediaGrid
          items={items}
          none={{ label: 'Ninguno', title: 'Sin imagen: degradado oscuro', current: isCur(null), onPick: () => apply(null) }}
          current={(m) => isCur(m.id)}
          badges={badges}
          onPick={apply}
          onAdded={(a) => apply(a[0])}
        />
        <div className="bgfoot">
          <span className="muted">Las canciones y diapositivas con fondo propio (se elige en el editor) mantienen el suyo.</span>
          <button onClick={() => { setLibraryTab('backgrounds'); setOpen(false) }}>Biblioteca de fondos</button>
        </div>
      </Popover>
    </div>
  )
}
