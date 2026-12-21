import { join } from 'node:path'
import { BrowserWindow, nativeImage, screen } from 'electron'

export const BRAND_BG = '#1F2228'

export function createControlWindow(iconPath: string): BrowserWindow {
  const area = screen.getPrimaryDisplay().workAreaSize
  const win = new BrowserWindow({
    width: Math.min(1600, area.width),
    height: Math.min(940, area.height),
    minWidth: 1100,
    minHeight: 680,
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
    win.maximize()
    win.show()
  })
  if (process.env.ELECTRON_RENDERER_URL) void win.loadURL(process.env.ELECTRON_RENDERER_URL)
  else void win.loadFile(join(__dirname, '../renderer/index.html'))
  return win
}
