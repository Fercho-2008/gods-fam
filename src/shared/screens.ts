/**
 * Qué pantalla es la de proyección.
 * Windows puede cambiar el número interno de una pantalla (al reiniciar, al reconectar el cable o al cambiar el
 * controlador): por eso se guarda también su nombre y, si el número ya no existe, se busca por nombre.
 */
export interface ScreenLike {
  id: number
  label: string
}

export function findProjection<D extends ScreenLike>(all: readonly D[], id: number | null, label: string): D | null {
  if (id == null) return null
  return all.find((d) => d.id === id) ?? (label ? all.find((d) => d.label === label) : undefined) ?? null
}
