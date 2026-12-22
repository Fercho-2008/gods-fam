import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { BrowserWindow, nativeImage } from 'electron'
import { APP_VERSION } from '../version'

/** Tiempo mínimo que se ve la pantalla de inicio (aunque el programa cargue antes). */
export const SPLASH_MIN_MS = 4000

/** Espera a que la pantalla de inicio esté pintada (máx. 2 s) y devuelve el momento en que apareció. */
export function splashShown(win: BrowserWindow): Promise<number> {
  return new Promise((resolve) => {
    if (win.isVisible()) return resolve(Date.now())
    const t = setTimeout(() => resolve(Date.now()), 2000)
    win.once('show', () => {
      clearTimeout(t)
      // un instante para que se pinte antes de ponerse a cargar
      setTimeout(() => resolve(Date.now()), 120)
    })
  })
}

function html(logo: string): string {
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>GOD'S FAM</title>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'">
<style>
  html, body { margin: 0; height: 100%; overflow: hidden; background: #15181d; font-family: Arial, sans-serif; color: #f2f3f5; user-select: none; cursor: default; }
  .stage { position: relative; width: 100vw; height: 100vh; overflow: hidden;
    background: radial-gradient(120% 140% at 18% 50%, #2a2f37 0%, #1f2228 42%, #15181d 100%); }
  /* líneas finas en diagonal, que se apagan hacia la izquierda */
  .lines { position: absolute; inset: 0;
    background: repeating-linear-gradient(-58deg, rgba(255,255,255,.045) 0 1px, transparent 1px 22px);
    -webkit-mask-image: linear-gradient(90deg, transparent 20%, #000 75%); }
  /* palabra fantasma que se sale por la derecha */
  .ghost { position: absolute; right: -0.12em; bottom: -0.28em; font: 900 250px/1 'Arial Black', Arial, sans-serif;
    color: transparent; -webkit-text-stroke: 1px rgba(255,255,255,.07); letter-spacing: -6px; }
  /* franja roja vertical en el borde izquierdo */
  .edge { position: absolute; left: 0; top: 0; bottom: 0; width: 6px; background: linear-gradient(#e0201e, #8f0a09); }
  .halo { position: absolute; left: -6px; top: 50%; width: 400px; height: 400px; transform: translateY(-50%);
    background: radial-gradient(circle, rgba(213,24,22,.6) 0%, rgba(179,13,12,.22) 42%, transparent 70%);
    animation: pulse 2.6s ease-in-out infinite; }
  .logo { position: absolute; left: 74px; top: 50%; width: 220px; height: 220px; transform: translateY(-50%);
    filter: drop-shadow(0 14px 28px rgba(0,0,0,.55)); animation: rise .7s cubic-bezier(.2,.8,.2,1) both; }
  .text { position: absolute; left: 340px; right: 36px; top: 50%; transform: translateY(-50%); animation: fade .8s .15s ease-out both; }
  .name { margin: 0; font: 900 54px/1 'Arial Black', Arial, sans-serif; letter-spacing: -1px; white-space: nowrap; }
  .motto { margin: 12px 0 0; font-size: 14px; color: #aeb4bf; line-height: 1.5; }
  .rule { width: 46px; height: 3px; margin: 20px 0 16px; background: #d51816; }
  .by { margin: 0; font-size: 15px; color: #e4e6ea; }
  .by b { font-weight: 700; }
  .ver { position: absolute; top: 16px; right: 20px; font-size: 11px; color: #7d8592; }
  .load { position: absolute; left: 22px; bottom: 16px; font-size: 11px; color: #7d8592; }
  .bar { position: absolute; left: 0; right: 0; bottom: 0; height: 3px; background: rgba(255,255,255,.06); overflow: hidden; }
  .bar span { position: absolute; top: 0; bottom: 0; width: 34%; background: linear-gradient(90deg, transparent, #e0201e, transparent);
    animation: slide 1.3s ease-in-out infinite; }
  @keyframes slide { from { left: -34%; } to { left: 100%; } }
  @keyframes pulse { 0%, 100% { opacity: .8; } 50% { opacity: 1; } }
  @keyframes rise { from { opacity: 0; transform: translateY(-46%) scale(.94); } to { opacity: 1; transform: translateY(-50%) scale(1); } }
  @keyframes fade { from { opacity: 0; transform: translate(10px, -50%); } to { opacity: 1; transform: translate(0, -50%); } }
  @media (prefers-reduced-motion: reduce) { * { animation: none !important; } }
</style></head><body><div class="stage">
  <div class="lines"></div><div class="ghost">FAM</div><div class="edge"></div>
  <div class="halo"></div><img class="logo" src="${logo}" alt="">
  <div class="text">
    <h1 class="name">GOD'S FAM</h1>
    <p class="motto">One family. One purpose. One worship.</p>
    <div class="rule"></div>
    <p class="by">by <b>Feray Asanov</b></p>
  </div>
  <div class="ver">Versión ${APP_VERSION}</div>
  <div class="load">Cargando…</div>
  <div class="bar"><span></span></div>
</div></body></html>`
}

/** Pantalla de inicio 16:9 sin bordes, centrada, mientras carga el programa. */
export function createSplashWindow(iconPath: string): BrowserWindow {
  const win = new BrowserWindow({
    width: 720,
    height: 405,
    frame: false,
    resizable: false,
    movable: true,
    minimizable: false,
    maximizable: false,
    skipTaskbar: false,
    center: true,
    show: false,
    title: "GOD'S FAM",
    backgroundColor: '#15181d',
    icon: nativeImage.createFromPath(iconPath),
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, javascript: false, spellcheck: false }
  })
  // el logotipo (rojo con borde blanco redondeado) está junto al icono: resources/logo.png
  const logo = `data:image/png;base64,${readFileSync(join(dirname(iconPath), 'logo.png')).toString('base64')}`
  win.once('ready-to-show', () => win.show())
  void win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html(logo))}`)
  return win
}
