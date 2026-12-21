import { useEffect, useRef, useState } from 'react'
import { ChevronDown, ImageIcon, Plus } from 'lucide-react'
import { api } from '../../api'
import { useApp } from '../../state/AppState'
import { applyBackground, mediaChanged, useMedia } from '../../state/media'
import { useProjection } from '../../state/projection'
import { MediaThumb } from './MediaTile'

/**
 * Botón «Fondo» de la barra de herramientas: desplegable con las miniaturas de la biblioteca de medios
 * (imágenes y vídeos). Clic = ese fondo pasa a la proyección y queda guardado para la próxima vez.
 */
export function BackgroundPicker(): JSX.Element {
  const { run, updateSettings, setLibraryTab } = useApp()
  const { background } = useProjection()
  const { items } = useMedia()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const down = (e: MouseEvent): void => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false)
    }
    const key = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('mousedown', down)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('mousedown', down)
      window.removeEventListener('keydown', key)
    }
  }, [open])

  const add = (): void =>
    void run(async () => {
      const added = await api('media:add', 'any')
      if (!added.length) return
      mediaChanged()
      await applyBackground(added[0], updateSettings)
    })

  return (
    <div className="bgpick" ref={box}>
      <button className={'tb-btn' + (open ? ' open' : '')} onClick={() => setOpen((o) => !o)} title="Elegir el fondo de la proyección (imagen o vídeo)" aria-expanded={open}>
        <ImageIcon size={24} strokeWidth={1.9} />
        <span>Fondo <ChevronDown size={11} /></span>
      </button>
      {open && (
        <div className="bgpop" role="dialog" aria-label="Fondos">
          <div className="bggrid">
            <button className={'bgtile' + (!background ? ' cur' : '')} onClick={() => void applyBackground(null, updateSettings)} title="Sin imagen: degradado oscuro">
              <span className="mthumb none" />
              <span className="nm">Ninguno</span>
            </button>
            {items.map((m) => (
              <button key={m.id} className={'bgtile' + (background?.mediaId === m.id ? ' cur' : '')} onClick={() => void applyBackground(m, updateSettings)} title={m.path}>
                <MediaThumb m={m} />
                <span className="nm">{m.name}</span>
              </button>
            ))}
            <button className="bgtile add" onClick={add} title="Añadir imágenes o vídeos a la biblioteca">
              <span className="mthumb plus"><Plus size={22} /></span>
              <span className="nm">Añadir…</span>
            </button>
          </div>
          <div className="bgfoot">
            <span className="muted">{items.length ? 'Clic para usarlo como fondo' : 'Añade imágenes o vídeos para usarlos de fondo'}</span>
            <button onClick={() => { setLibraryTab('backgrounds'); setOpen(false) }}>Biblioteca de fondos</button>
          </div>
        </div>
      )}
    </div>
  )
}
