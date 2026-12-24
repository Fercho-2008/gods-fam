/**
 * Dirección de un medio para las diapositivas. En el programa, gfmedia://; en la página de la proyección externa
 * (que abre OBS, sin Electron) se cambia por el servidor propio con setMediaSrc.
 */
let make: (id: string, sub: string) => string = (id, sub) => `gfmedia://${id}/${sub}`

export function mediaSrc(id: string, sub = ''): string {
  return make(id, sub)
}

export function setMediaSrc(fn: (id: string, sub: string) => string): void {
  make = fn
}
