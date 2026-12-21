import { useState } from 'react'
import { ImageIcon, Plus, Trash2 } from 'lucide-react'
import type { MediaItem, MediaKind } from '@shared/types'
import { api } from '../../api'
import { useApp } from '../../state/AppState'
import { applyBackground, mediaChanged, useMedia } from '../../state/media'
import { useProjection } from '../../state/projection'
import { MediaThumb } from './MediaTile'

/**
 * Biblioteca de medios (pestañas Imágenes, Vídeos y Fondos). Los archivos se enlazan por su ruta, no se copian.
 * Doble clic = usar como fondo de la proyección.
 */
export function MediaLibrary({ kind }: { kind?: MediaKind }): JSX.Element {
  const { run, updateSettings, notify } = useApp()
  const { background } = useProjection()
  const { items } = useMedia(kind)
  const [sel, setSel] = useState<MediaItem | null>(null)
  const what = kind === 'image' ? 'imágenes' : kind === 'video' ? 'vídeos' : 'imágenes o vídeos'

  const add = (): void =>
    void run(async () => {
      const added = await api('media:add', kind ?? 'any')
      if (added.length) {
        mediaChanged()
        notify(added.length === 1 ? `Añadido: ${added[0].name}` : `Añadidos ${added.length} archivos`)
      }
    })
  const remove = (m: MediaItem): void => {
    if (!confirm(`¿Quitar «${m.name}» de la biblioteca? El archivo no se borra del ordenador.`)) return
    void run(async () => {
      await api('media:remove', m.id)
      if (background?.mediaId === m.id) await applyBackground(null, updateSettings)
      setSel(null)
      mediaChanged()
    })
  }
  const use = (m: MediaItem): void => void run(() => applyBackground(m, updateSettings), `Fondo: ${m.name}`)

  return (
    <>
      <div className="lib-tools">
        <button className="primary" onClick={add}><Plus size={15} /> Añadir {what}…</button>
        <span className="tool-sep" />
        <button disabled={!sel} onClick={() => sel && use(sel)} title="Usa el elemento elegido como fondo de la proyección (también con doble clic)">
          <ImageIcon size={14} /> Usar como fondo
        </button>
        <button disabled={!background} onClick={() => void applyBackground(null, updateSettings)} title="Vuelve al degradado oscuro">Quitar fondo</button>
        <button className="icon danger" disabled={!sel} onClick={() => sel && remove(sel)} title="Quitar de la biblioteca"><Trash2 size={15} /></button>
        <span className="spacer" />
        <span className="muted" style={{ fontSize: 12 }}>{items.length} elementos</span>
      </div>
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
                className={'bgtile big' + (sel?.id === m.id ? ' sel' : '') + (background?.mediaId === m.id ? ' cur' : '')}
                onClick={() => setSel(m)}
                onDoubleClick={() => use(m)}
                title={`${m.path}\nDoble clic: usar como fondo`}
              >
                <MediaThumb m={m} />
                <span className="nm">{background?.mediaId === m.id ? '● ' : ''}{m.name}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </>
  )
}
