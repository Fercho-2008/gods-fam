import { Film } from 'lucide-react'
import type { MediaItem } from '@shared/types'
import { mediaUrl } from '../../state/media'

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
