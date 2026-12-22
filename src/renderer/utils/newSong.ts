/**
 * «Nueva canción» con un título ya puesto (lo usa el asistente de voz: «crea una canción llamada…»).
 * La biblioteca de canciones recoge el título al abrir el editor.
 */
import { emit } from './events'

let pendingTitle = ''

export function requestNewSong(title = ''): void {
  pendingTitle = title
  emit('new-song')
}

/** Devuelve el título pedido (una sola vez) para el editor nuevo. */
export function takeNewSongTitle(): string {
  const t = pendingTitle
  pendingTitle = ''
  return t
}
