import { join } from 'node:path'
import { BrowserWindow, nativeImage, screen } from 'electron'
import { SPLASH_MIN_MS } from './splashWindow'

export const BRAND_BG = '#1F2228'

/** `splash`: pantalla de inicio que se cierra al aparecer el programa (tras un mínimo de tiempo visible). */
export function createControlWindow(iconPath: string, splash?: { win: BrowserWindow; since: number }): BrowserWindow {
  const area = screen.getPrimaryDisplay().workAreaSize
  const win = new BrowserWindow({
    width: Math.min(1600, area.width),
    height: Math.min(940, area.height),
    // pequeño a propósito: el usuario quiere poder ajustar la ventana a su gusto
    minWidth: 640,
    minHeight: 400,
    show: false,
    title: "GOD'S FAM",
    backgroundColor: BRAND_BG,
    icon: nativeImage.createFromPath(iconPath),
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#0A0C0F', symbolColor: '#C9CED6', height: 36 },
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      spellcheck: false,
      backgroundThrottling: false
    }
  })
  win.once('ready-to-show', () => {
    const wait = splash ? Math.max(0, SPLASH_MIN_MS - (Date.now() - splash.since)) : 0
    setTimeout(() => {
      win.maximize()
      win.show()
      if (splash && !splash.win.isDestroyed()) splash.win.close()
    }, wait)
  })
  if (process.env.ELECTRON_RENDERER_URL) void win.loadURL(process.env.ELECTRON_RENDERER_URL)
  else void win.loadFile(join(__dirname, '../renderer/index.html'))
  return win
}
