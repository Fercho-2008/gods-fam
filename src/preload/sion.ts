import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'

/**
 * Preload de la ventana oculta del motor de voz. Solo dos cosas: recibir órdenes del motor y enviar sus eventos.
 * No tiene acceso a ningún otro canal de GOD'S FAM (ni datos, ni archivos, ni proyección).
 */
contextBridge.exposeInMainWorld('sionHost', {
  emit(event: unknown): void {
    ipcRenderer.send('sion:emit', event)
  },
  onCommand(cb: (cmd: unknown) => void): void {
    ipcRenderer.on('sion:cmd', (_e: IpcRendererEvent, cmd: unknown) => cb(cmd))
  }
})
