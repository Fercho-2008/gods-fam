import type { JSX as ReactJSX } from 'react'
import type { EventChannel, InvokeChannel } from '@shared/channels'

declare global {
  // React 19 ya no declara el espacio global JSX.
  namespace JSX {
    type Element = ReactJSX.Element
  }

  interface Window {
    gf: {
      invoke(channel: InvokeChannel, ...args: unknown[]): Promise<unknown>
      on(channel: EventChannel, cb: (payload: unknown) => void): () => void
      /** Ruta en el disco de un archivo arrastrado desde el explorador. */
      pathFor(file: File): string
      platform: string
    }
  }
}
export {}
