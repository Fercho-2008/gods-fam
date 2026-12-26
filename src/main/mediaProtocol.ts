import { createReadStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { Readable } from 'node:stream'
import { nativeImage, protocol } from 'electron'
import type { Database } from '@database/index'
import type { Logger } from './logger'

/**
 * Dirección segura para imágenes y vídeos: gfmedia://<id>.
 * Solo sirve archivos registrados en la biblioteca de medios (nunca rutas arbitrarias del disco).
 */
export const MEDIA_SCHEME = 'gfmedia'

const TYPES: Record<string, string> = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp',
  mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', mkv: 'video/x-matroska', ogv: 'video/ogg'
}

/** Debe llamarse antes de que la aplicación esté lista. */
export function registerMediaScheme(): void {
  protocol.registerSchemesAsPrivileged([
    { scheme: MEDIA_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } },
    // GOD'S FAM MEDIA: la página de la galería (paquete firmado), ver shop/window.ts
    { scheme: 'gfshop', privileges: { standard: true, secure: true, supportFetchAPI: true } }
  ])
}

/** «bytes=inicio-fin» → posiciones dentro del archivo (null si no se puede servir). */
export function parseRange(header: string | null, size: number): { start: number; end: number } | null {
  const m = header ? /^bytes=(\d*)-(\d*)$/.exec(header.trim()) : null
  if (!m || (m[1] === '' && m[2] === '')) return null
  let start: number
  let end: number
  if (m[1] === '') {
    // «bytes=-500»: los últimos 500 bytes
    start = Math.max(0, size - Number(m[2]))
    end = size - 1
  } else {
    start = Number(m[1])
    end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1)
  }
  return start <= end && start < size ? { start, end } : null
}

/** Archivo de la diapositiva n (1, 2…) de una presentación importada. */
export const presentationSlideFile = (dir: string, id: string, n: number): string => join(dir, id, String(n).padStart(3, '0') + '.png')

/** Ancho de la copia pequeña de una imagen (vistas previas y miniaturas de la ventana principal). */
export const THUMB_WIDTH = 960

/**
 * Copia pequeña (JPEG de 960 px de ancho) de una imagen, guardada en thumbs/ para no rehacerla. El nombre lleva el tamaño
 * y la fecha del archivo: si la imagen cambia, se hace otra. null si no se puede (formato que Windows no lee aquí: se usa el original).
 */
export function imageThumb(file: string, thumbDir: string, key: string): Buffer | null {
  try {
    const st = statSync(file)
    const out = join(thumbDir, `${key.replace(/[^\w.-]/g, '_')}-${st.size}-${Math.round(st.mtimeMs)}.jpg`)
    if (existsSync(out)) return readFileSync(out)
    const img = nativeImage.createFromPath(file)
    if (img.isEmpty()) return null
    const { width } = img.getSize()
    const buf = (width > THUMB_WIDTH ? img.resize({ width: THUMB_WIDTH, quality: 'good' }) : img).toJPEG(85)
    mkdirSync(thumbDir, { recursive: true })
    writeFileSync(out, buf)
    return buf
  } catch {
    return null
  }
}

export function handleMediaProtocol(getData: () => Database | null, log: Logger, presDir: string, sionModel?: string, thumbDir?: string): void {
  const thumbResponse = (buf: Buffer): Response =>
    new Response(new Uint8Array(buf), { status: 200, headers: { 'Content-Type': 'image/jpeg', 'Content-Length': String(buf.length), 'Cache-Control': 'no-cache', 'Access-Control-Allow-Origin': '*' } })
  protocol.handle(MEDIA_SCHEME, (req) => {
    const url = new URL(req.url)
    const id = url.hostname
    // Modelo de voz de SION: gfmedia://sion/modelo-es.tar.gz (un único archivo fijo, nunca otra ruta)
    if (id === 'sion') {
      if (url.pathname !== '/modelo-es.tar.gz' || !sionModel || !existsSync(sionModel)) return new Response('No encontrado', { status: 404 })
      const size = statSync(sionModel).size
      return new Response(Readable.toWeb(createReadStream(sionModel)) as ReadableStream, { headers: { 'content-type': 'application/gzip', 'content-length': String(size), 'access-control-allow-origin': '*' } })
    }
    // Diapositiva de una presentación: gfmedia://<id>/p/<n>. Solo de presentaciones registradas y con número válido.
    const pm = /^\/p\/(\d{1,4})(\/t)?$/.exec(url.pathname)
    if (pm) {
      const pres = (() => {
        try {
          return getData()?.presentations.get(id)
        } catch {
          return undefined
        }
      })()
      const n = Number(pm[1])
      if (!pres || n < 1 || n > pres.slides) return new Response('No encontrado', { status: 404 })
      const file = presentationSlideFile(presDir, pres.id, n)
      if (!existsSync(file)) return new Response('Archivo no encontrado', { status: 404 })
      if (pm[2] && thumbDir) {
        const t = imageThumb(file, thumbDir, `p-${pres.id}-${n}`)
        if (t) return thumbResponse(t)
      }
      const body = Readable.toWeb(createReadStream(file)) as ReadableStream
      return new Response(body, { status: 200, headers: { 'Content-Type': 'image/png', 'Cache-Control': 'max-age=31536000, immutable' } })
    }
    const m = getData()?.media.get(id)
    if (!m) return new Response('No encontrado', { status: 404 })
    if (!existsSync(m.path)) {
      log.warn(`Archivo de medios no encontrado: ${m.path}`)
      return new Response('Archivo no encontrado', { status: 404 })
    }
    // Copia pequeña de una imagen: gfmedia://<id>/t (si no se puede, el original)
    if (url.pathname === '/t' && m.kind === 'image' && thumbDir) {
      const t = imageThumb(m.path, thumbDir, m.id)
      if (t) return thumbResponse(t)
    }
    // Se sirven trozos del archivo (cabecera Range): así el vídeo puede saltar a cualquier momento
    // (miniatura elegida, «volver a empezar», vídeos grandes con el índice al final) sin leerlo entero.
    const size = statSync(m.path).size
    const type = TYPES[extname(m.path).slice(1).toLowerCase()] ?? 'application/octet-stream'
    const range = req.headers.get('range')
    const r = range ? parseRange(range, size) : null
    if (range && !r) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } })
    const start = r?.start ?? 0
    const end = r?.end ?? size - 1
    const body = Readable.toWeb(createReadStream(m.path, { start, end })) as ReadableStream
    return new Response(body, {
      status: r ? 206 : 200,
      headers: {
        'Content-Type': type,
        'Content-Length': String(end - start + 1),
        'Accept-Ranges': 'bytes',
        // la interfaz saca un fotograma fijo de los vídeos en un lienzo (miniaturas ligeras); solo las ventanas
        // del programa pueden pedir gfmedia://
        'Access-Control-Allow-Origin': '*',
        ...(r ? { 'Content-Range': `bytes ${start}-${end}/${size}` } : {})
      }
    })
  })
}
