import { contextBridge, ipcRenderer } from 'electron'

/**
 * API cerrada de la galería GOD'S FAM MEDIA (window.gfShop). Solo esto: ver la versión del paquete, buscar uno nuevo,
 * guardar en la biblioteca lo que se ha creado y enterarse de que ha llegado una galería nueva.
 */
contextBridge.exposeInMainWorld('gfShop', {
  info: (): Promise<unknown> => ipcRenderer.invoke('shop:info'),
  check: (): Promise<unknown> => ipcRenderer.invoke('shop:check'),
  save: (meta: unknown, bytes: Uint8Array): Promise<unknown> => ipcRenderer.invoke('shop:save', meta, bytes),
  onUpdated: (cb: (info: unknown) => void): (() => void) => {
    const fn = (_e: unknown, info: unknown): void => cb(info)
    ipcRenderer.on('shop:updated', fn)
    return () => ipcRenderer.removeListener('shop:updated', fn)
  }
})
