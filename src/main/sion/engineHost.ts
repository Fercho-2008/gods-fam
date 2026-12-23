import { join } from 'node:path'
import { BrowserWindow, ipcMain, type IpcMainEvent } from 'electron'
import type { Logger } from '../logger'

/**
 * Ventana oculta del motor de voz (micrófono + reconocimiento). Proceso aparte: si se cuelga o se cierra,
 * GOD'S FAM y la proyección siguen; se avisa a la ventana principal y se puede volver a encender.
 * Se crea al activar el asistente y se destruye al desactivarlo (libera micrófono y memoria).
 */
export const SION_ENGINE_PAGE = 'sion-engine.html'

export class SionEngineHost {
  private win: BrowserWindow | null = null
  private ready: Promise<void> | null = null
  private markReady: (() => void) | null = null

  constructor(
    private log: Logger,
    private onEvent: (e: unknown) => void
  ) {
    ipcMain.on('sion:emit', (e: IpcMainEvent, payload: unknown) => {
      if (!this.win || e.sender !== this.win.webContents) return // solo la ventana del motor puede hablar aquí
      if ((payload as { type?: string })?.type === 'boot') {
        this.markReady?.()
        this.markReady = null
      }
      this.onEvent(payload)
    })
  }

  private ensure(): Promise<void> {
    if (this.win && !this.win.isDestroyed() && this.ready) return this.ready
    const win = new BrowserWindow({
      show: false,
      width: 200,
      height: 200,
      skipTaskbar: true,
      webPreferences: { preload: join(__dirname, '../preload/sion.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false, spellcheck: false }
    })
    this.win = win
    this.ready = new Promise<void>((ok) => (this.markReady = ok))
    win.webContents.on('render-process-gone', (_e, d) => {
      this.log.warn(`Motor de voz cerrado: ${d.reason}`)
      if (this.win === win) this.drop()
      this.onEvent({ type: 'error', code: 'model', message: 'El motor de voz se ha cerrado. Desactive y active el asistente.' })
      this.onEvent({ type: 'stopped' })
    })
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    win.webContents.on('will-navigate', (e) => e.preventDefault())
    if (process.env.ELECTRON_RENDERER_URL) void win.loadURL(`${process.env.ELECTRON_RENDERER_URL}/${SION_ENGINE_PAGE}`)
    else void win.loadFile(join(__dirname, '../renderer', SION_ENGINE_PAGE))
    return this.ready
  }

  async send(cmd: { cmd: string }): Promise<void> {
    if (cmd.cmd === 'stop') {
      // apagar = cerrar la ventana: el micrófono y la memoria del modelo quedan libres seguro
      if (this.win && !this.win.isDestroyed()) this.win.webContents.send('sion:cmd', cmd)
      setTimeout(() => this.close(), 300)
      this.onEvent({ type: 'stopped' })
      return
    }
    await this.ensure()
    this.win?.webContents.send('sion:cmd', cmd)
  }

  /**
   * Orden hablada desde el móvil (GOD'S FAM SUNDAY): el motor la reconoce como si viniera del micrófono del ordenador.
   * Solo si el asistente está encendido (no se enciende desde el móvil).
   */
  phone(pcm: Buffer, mode: 'clip' | 'stream' | 'start' | 'more' | 'end' = 'clip'): boolean {
    if (!this.win || this.win.isDestroyed() || this.markReady) return false
    const msg = mode === 'clip' ? { cmd: 'phone' } : mode === 'stream' ? { cmd: 'phoneStream' } : { cmd: 'phoneTalk', part: mode }
    this.win.webContents.send('sion:cmd', { ...msg, pcm: new Uint8Array(pcm) })
    return true
  }

  private drop(): void {
    this.win = null
    this.ready = null
    this.markReady = null
  }

  close(): void {
    const w = this.win
    this.drop()
    if (w && !w.isDestroyed()) w.destroy()
  }
}
