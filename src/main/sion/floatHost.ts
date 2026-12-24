import { join } from 'node:path'
import { BrowserWindow, screen } from 'electron'
import type { Logger } from '../logger'

/**
 * Esfera flotante de SION (0.6.0): cuando el asistente se activa con GOD'S FAM detrás (OBS, Chrome, Photoshop…),
 * la esfera, la línea del borde y el tinte salen ENCIMA de todo, en la pantalla de GOD'S FAM y en su posición configurada.
 * - Transparente, sin marco, no se puede pulsar ni coge el foco: los clics pasan al programa de debajo.
 * - Solo existe mientras el asistente está encendido y solo se ve mientras está activo: escondida no pinta nada.
 * - Nunca en la pantalla de proyección (va a la pantalla de la ventana principal).
 */
export const SION_FLOAT_PAGE = 'sion-float.html'

export interface FloatState {
  status: string
  text: string
  level: number
  voice: number | null
  assistant: string
  size: number
  position: string
  posX: number
  posY: number
  /** La ventana principal tiene el foco: allí ya se ve la esfera, la flotante sobra. */
  focused: boolean
}

const ACTIVE = new Set(['waking', 'listening', 'processing', 'executing', 'speaking', 'error'])

export class SionFloat {
  private win: BrowserWindow | null = null
  private ready = false
  private last: FloatState | null = null
  private hideTimer: NodeJS.Timeout | null = null

  constructor(
    private log: Logger,
    private control: () => BrowserWindow | null
  ) {}

  private ensure(): BrowserWindow {
    if (this.win && !this.win.isDestroyed()) return this.win
    const win = new BrowserWindow({
      show: false,
      frame: false,
      transparent: true,
      backgroundColor: '#00000000',
      hasShadow: false,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      focusable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      title: 'SION',
      webPreferences: { preload: join(__dirname, '../preload/sion.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false, backgroundThrottling: false }
    })
    win.setAlwaysOnTop(true, 'screen-saver')
    win.setIgnoreMouseEvents(true)
    win.setVisibleOnAllWorkspaces(true)
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    win.webContents.on('will-navigate', (e) => e.preventDefault())
    win.webContents.on('render-process-gone', (_e, d) => {
      this.log.warn(`SION: esfera flotante cerrada (${d.reason})`)
      if (this.win === win) this.win = null
    })
    win.webContents.once('did-finish-load', () => {
      this.ready = true
      if (this.last) win.webContents.send('sion:cmd', { cmd: 'state', ...this.last })
    })
    this.ready = false
    if (process.env.ELECTRON_RENDERER_URL) void win.loadURL(`${process.env.ELECTRON_RENDERER_URL}/${SION_FLOAT_PAGE}`)
    else void win.loadFile(join(__dirname, '../renderer', SION_FLOAT_PAGE))
    this.win = win
    return win
  }

  /** Preparar la ventana al encender el asistente (así la primera activación no espera a que cargue). */
  prepare(): void {
    this.ensure()
  }

  update(s: FloatState): void {
    this.last = s
    const ctl = this.control()
    // el foco lo sabe de verdad el proceso principal (la página puede creer que lo tiene)
    const want = ACTIVE.has(s.status) && !!ctl && !ctl.isDestroyed() && !ctl.isFocused()
    if (!want && !this.win) return
    const win = this.ensure()
    if (this.ready) win.webContents.send('sion:cmd', { cmd: 'state', ...s })
    if (want) {
      if (this.hideTimer) clearTimeout(this.hideTimer)
      this.hideTimer = null
      if (!win.isVisible()) {
        // la pantalla donde está GOD'S FAM (nunca la de proyección); zona útil, sin la barra de tareas
        const area = screen.getDisplayMatching(ctl!.getBounds()).workArea
        win.setBounds(area)
        win.showInactive()
        win.setAlwaysOnTop(true, 'screen-saver')
      }
    } else if (win.isVisible() && !this.hideTimer) {
      // deja terminar el fundido de salida de la esfera
      this.hideTimer = setTimeout(() => {
        this.hideTimer = null
        if (this.win && !this.win.isDestroyed()) this.win.hide()
      }, 450)
    }
  }

  /** La ventana principal ganó o perdió el foco: enseñar o esconder ya. */
  refresh(): void {
    if (this.last) this.update(this.last)
  }

  close(): void {
    if (this.hideTimer) clearTimeout(this.hideTimer)
    this.hideTimer = null
    const w = this.win
    this.win = null
    this.last = null
    if (w && !w.isDestroyed()) w.destroy()
  }
}
