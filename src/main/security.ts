import { app, session, shell, type WebContents } from 'electron'
import type { Logger } from './logger'
import { shopCsp } from './shop/window'
import { SHOP_ORIGIN } from '@shared/shop'

const DEV_URL = process.env.ELECTRON_RENDERER_URL

/**
 * Política de seguridad y de funcionamiento offline:
 *  - Las ventanas solo cargan contenido local.
 *  - Toda petición http(s) desde las ventanas se bloquea (salvo el servidor de desarrollo local).
 *  - Sin navegación a otras páginas ni ventanas emergentes no previstas.
 *  - Permisos: solo cámara/micrófono/pantalla (necesarios en la Fase 4) y pantalla completa.
 */
export function applySecurity(log: Logger): void {
  const ses = session.defaultSession
  // El corrector ortográfico de Chromium descarga diccionarios de Internet: desactivado.
  ses.setSpellCheckerEnabled(false)
  ses.setSpellCheckerLanguages([])

  ses.webRequest.onBeforeRequest((details, cb) => {
    const u = details.url
    const local =
      u.startsWith('file:') || u.startsWith('gfmedia:') || u.startsWith('gfshop:') || u.startsWith('devtools:') || u.startsWith('data:') || u.startsWith('blob:') ||
      u.startsWith('chrome-extension:') || (DEV_URL && (u.startsWith(DEV_URL) || u.startsWith(DEV_URL.replace('http', 'ws'))))
    if (local) return cb({})
    log.warn(`Petición externa bloqueada (modo offline): ${u}`)
    cb({ cancel: true })
  })

  ses.webRequest.onHeadersReceived((details, cb) => {
    // Ventana oculta del motor de voz: la librería de reconocimiento genera código al vuelo (WebAssembly + Function).
    // Solo ESA ventana lo permite; no tiene acceso a datos ni canales de GOD'S FAM y no carga nada de fuera.
    // Galería GOD'S FAM MEDIA: siempre su propia política (solo su paquete), también en desarrollo.
    if (details.url.startsWith('gfshop:')) return cb({ responseHeaders: { ...details.responseHeaders, 'Content-Security-Policy': [shopCsp(details.url)] } })
    const engine = details.url.includes('sion-engine.html')
    const csp = DEV_URL
      ? "default-src 'self' 'unsafe-inline' 'unsafe-eval' ws: http://localhost:* blob: data: file: gfmedia: gfshop:"
      : engine
        ? "default-src 'none'; script-src 'self' 'unsafe-eval' 'wasm-unsafe-eval' blob:; worker-src blob:; connect-src gfmedia: blob:; media-src mediastream: blob:; base-uri 'none'; form-action 'none'"
        : "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: file: gfmedia:; media-src 'self' blob: file: gfmedia: mediastream:; font-src 'self' data:; connect-src 'self'; frame-src gfshop:; object-src 'none'; base-uri 'none'; form-action 'none'"
    cb({ responseHeaders: { ...details.responseHeaders, 'Content-Security-Policy': [csp] } })
  })

  const allowed = new Set(['media', 'display-capture', 'fullscreen', 'clipboard-sanitized-write'])
  // la galería GOD'S FAM MEDIA no necesita cámara, micrófono ni nada parecido
  const shop = (url: string | undefined): boolean => !!url && url.startsWith('gfshop:')
  ses.setPermissionRequestHandler((wc, permission, cb) => cb(allowed.has(permission) && !shop(wc?.getURL())))
  ses.setPermissionCheckHandler((_wc, permission, origin) => allowed.has(permission) && !shop(origin))

  app.on('web-contents-created', (_e, wc) => hardenWebContents(wc, log))
}

function hardenWebContents(wc: WebContents, log: Logger): void {
  wc.on('will-navigate', (e, url) => {
    if (DEV_URL && url.startsWith(DEV_URL)) return
    // la galería GOD'S FAM MEDIA se recarga a sí misma cuando llega un paquete nuevo (solo su propia página)
    if (url === SHOP_ORIGIN + '/index.html' && wc.getURL().startsWith(SHOP_ORIGIN + '/')) return
    e.preventDefault()
    log.warn(`Navegación bloqueada: ${url}`)
  })
  wc.setWindowOpenHandler(({ url }) => {
    // Enlaces de ayuda externos se abren en el navegador del sistema, nunca dentro de la app.
    if (/^https:\/\//.test(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  wc.on('will-attach-webview', (e) => e.preventDefault())
}
