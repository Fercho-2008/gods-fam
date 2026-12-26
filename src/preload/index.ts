import { contextBridge, ipcRenderer, webUtils, type IpcRendererEvent } from 'electron'
import { EVENT_CHANNELS, INVOKE_CHANNELS, type EventChannel, type InvokeChannel } from '@shared/channels'

const invokeOk = new Set<string>(INVOKE_CHANNELS)
const eventOk = new Set<string>(EVENT_CHANNELS)

/** API mínima y cerrada que ve la interfaz: window.gf */
const api = {
  invoke(channel: InvokeChannel, ...args: unknown[]): Promise<unknown> {
    if (!invokeOk.has(channel)) return Promise.reject(new Error(`Canal no permitido: ${channel}`))
    return ipcRenderer.invoke(channel, ...args)
  },
  on(channel: EventChannel, cb: (payload: unknown) => void): () => void {
    if (!eventOk.has(channel)) throw new Error(`Evento no permitido: ${channel}`)
    const fn = (_e: IpcRendererEvent, payload: unknown): void => cb(payload)
    ipcRenderer.on(channel, fn)
    return () => ipcRenderer.removeListener(channel, fn)
  },
  /** Ruta en el disco de un archivo arrastrado desde el explorador (vacío si no es un archivo del disco). */
  pathFor(file: File): string {
    try {
      return webUtils.getPathForFile(file)
    } catch {
      return ''
    }
  },
  platform: process.platform
}

contextBridge.exposeInMainWorld('gf', api)
export type PreloadApi = typeof api
