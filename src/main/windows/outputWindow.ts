import { join } from 'node:path'
import { BrowserWindow, nativeImage, screen, type Display } from 'electron'
import type { OutputState, OutputStatus } from '@shared/types'
import type { Logger } from '../logger'

export interface OutputOptions {
  iconPath: string
  log: Logger
  /** Pantalla elegida en Ajustes (o null = automática). */
  chosenDisplayId: () => number | null
  /** Pantalla donde está la ventana de control (para no taparla). */
  controlDisplayId: () => number | null
  onStatus: (s: OutputStatus) => void
}

const label = (d: Display, i: number): string => d.label || `Pantalla ${i + 1}`

/**
 * Ventana de proyección: pantalla completa y sin bordes en el monitor elegido.
 * Si solo hay una pantalla se abre en una ventana normal para poder probar.
 * Guarda el último estado para que la ventana lo recupere al (re)abrirse.
 */
export class OutputManager {
  private win: BrowserWindow | null = null
  private display: Display | null = null
  private windowed = false
  private state: OutputState = { mode: 'show', presentation: null, index: 0 }

  constructor(private o: OutputOptions) {}

  status(): OutputStatus {
    const all = screen.getAllDisplays()
    const i = this.display ? all.findIndex((d) => d.id === this.display!.id) : -1
    const size = (this.win && this.display ? this.display : this.pick().display).bounds
    return {
      width: size.width,
      height: size.height,
      open: !!this.win,
      displayId: this.win && this.display ? this.display.id : null,
      displayLabel: this.win && this.display ? label(this.display, Math.max(0, i)) : null,
      windowed: !!this.win && this.windowed
    }
  }

  /** Avisa a la ventana de control (p. ej. al cambiar en Ajustes la pantalla de proyección). */
  notify(): void {
    this.o.onStatus(this.status())
  }

  /** Elige el monitor: el de Ajustes si existe; si no, el primero que no sea el de control. */
  private pick(): { display: Display; windowed: boolean } {
    const all = screen.getAllDisplays()
    const ctrl = this.o.controlDisplayId() ?? screen.getPrimaryDisplay().id
    const chosen = all.find((d) => d.id === this.o.chosenDisplayId())
    const target = chosen ?? all.find((d) => d.id !== ctrl) ?? screen.getPrimaryDisplay()
    return { display: target, windowed: target.id === ctrl }
  }

  /** Al arrancar: proyecta solo si hay otra pantalla (con una sola taparía el programa). */
  openIfSecondScreen(): void {
    if (this.win || this.pick().windowed) return
    this.open()
  }

  open(): OutputStatus {
    if (this.win) return this.status()
    const { display, windowed } = this.pick()
    const b = display.bounds
    // Siempre a pantalla completa y sin bordes, como un proyector. Si es la misma pantalla que la de control
    // (solo hay una), se puede enfocar para volver con Esc.
    const win = new BrowserWindow({
      x: b.x,
      y: b.y,
      width: b.width,
      height: b.height,
      frame: false,
      fullscreen: true,
      focusable: windowed,
      skipTaskbar: !windowed,
      show: false,
      title: "GOD'S FAM — Proyección",
      backgroundColor: '#000000',
      icon: nativeImage.createFromPath(this.o.iconPath),
      autoHideMenuBar: true,
      webPreferences: {
        preload: join(__dirname, '../preload/index.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        webSecurity: true,
        spellcheck: false,
        // los vídeos del servicio empiezan a sonar solos al ponerlos en directo
        autoplayPolicy: 'no-user-gesture-required',
        backgroundThrottling: false
      }
    })
    win.setMenu(null)
    if (!windowed) win.setAlwaysOnTop(true, 'screen-saver')
    win.webContents.on('before-input-event', (e, input) => {
      if (input.type === 'keyDown' && input.key === 'Escape') {
        e.preventDefault()
        this.close()
      }
    })
    win.once('ready-to-show', () => (windowed ? win.show() : win.showInactive()))
    win.on('closed', () => {
      this.win = null
      this.display = null
      this.o.log.info('Proyección cerrada')
      this.o.onStatus(this.status())
    })
    if (process.env.ELECTRON_RENDERER_URL) void win.loadURL(`${process.env.ELECTRON_RENDERER_URL}/output.html`)
    else void win.loadFile(join(__dirname, '../renderer/output.html'))
    this.win = win
    this.display = display
    this.windowed = windowed
    this.o.log.info(`Proyección abierta en ${display.label || display.id} ${b.width}x${b.height}${windowed ? ' (en ventana)' : ''}`)
    const s = this.status()
    this.o.onStatus(s)
    return s
  }

  close(): OutputStatus {
    this.win?.close()
    this.win = null
    this.display = null
    return this.status()
  }

  getState(): OutputState {
    return this.state
  }

  setState(s: OutputState): void {
    this.state = s
    this.win?.webContents.send('output:state', s)
  }

  /** Si se desconecta el monitor de proyección, se vuelve a colocar en otro (o en ventana). */
  displaysChanged(): void {
    if (!this.win || !this.display) return
    if (screen.getAllDisplays().some((d) => d.id === this.display!.id)) return
    this.o.log.warn('Se desconectó la pantalla de proyección; se vuelve a abrir en otra')
    const w = this.win
    this.win = null
    w.removeAllListeners('closed')
    w.destroy()
    this.open()
  }

  /** Ventana de proyección (para pruebas). */
  window(): BrowserWindow | null {
    return this.win
  }
}
