import { existsSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { net, protocol } from 'electron'
import type { Database } from '@database/index'
import type { Logger } from './logger'

/**
 * Dirección segura para imágenes y vídeos: gfmedia://<id>.
 * Solo sirve archivos registrados en la biblioteca de medios (nunca rutas arbitrarias del disco).
 */
export const MEDIA_SCHEME = 'gfmedia'

/** Debe llamarse antes de que la aplicación esté lista. */
export function registerMediaScheme(): void {
  protocol.registerSchemesAsPrivileged([
    { scheme: MEDIA_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }
  ])
}

export function handleMediaProtocol(getData: () => Database | null, log: Logger): void {
  protocol.handle(MEDIA_SCHEME, (req) => {
    const id = new URL(req.url).hostname
    const m = getData()?.media.get(id)
    if (!m) return new Response('No encontrado', { status: 404 })
    if (!existsSync(m.path)) {
      log.warn(`Archivo de medios no encontrado: ${m.path}`)
      return new Response('Archivo no encontrado', { status: 404 })
    }
    return net.fetch(pathToFileURL(m.path).toString(), { headers: req.headers })
  })
}
