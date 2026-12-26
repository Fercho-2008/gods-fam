/**
 * Dirección de un medio para las diapositivas. En el programa, gfmedia://; en la página de la proyección externa
 * (que abre OBS, sin Electron) se cambia por el servidor propio con setMediaSrc.
 */
let make: (id: string, sub: string) => string = (id, sub) => `gfmedia://${id}/${sub}`

export function mediaSrc(id: string, sub = ''): string {
  return make(id, sub)
}

let live: (spec: string) => string = (spec) => `gfshop://app/live.html?d=${encodeURIComponent(spec)}`
/** Dirección de la página que dibuja un fondo en línea (en OBS la sirve la salida externa). */
export function liveSrc(spec: string): string {
  return live(spec)
}
export function setLiveSrc(fn: (spec: string) => string): void {
  live = fn
}

export function setMediaSrc(fn: (id: string, sub: string) => string): void {
  make = fn
}
