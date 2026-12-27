/** Pequeño bus de eventos de la interfaz (sin dependencias). */
export type UiEvent = 'new-song' | 'focus-search' | 'rename-service' | 'media-changed' | 'feeds-changed' | 'timers-changed' | 'alerts-changed' | 'presentations-changed' | 'focus-alert' | 'templates-changed' | 'songs-changed' | 'service-undo-changed' | 'folders-changed'

export function emit(name: UiEvent): void {
  window.dispatchEvent(new CustomEvent(`gf:${name}`))
}

export function listen(name: UiEvent, fn: () => void): () => void {
  const h = (): void => fn()
  window.addEventListener(`gf:${name}`, h)
  return () => window.removeEventListener(`gf:${name}`, h)
}
