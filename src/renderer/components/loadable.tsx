/**
 * Imágenes y vídeos que avisan de cuándo tienen imagen (atributo data-loading mientras cargan).
 * El fundido de SlideView espera a que desaparezca antes de empezar: así un fondo nuevo nunca pasa por negro.
 *
 * VideoStill: fotograma fijo de un vídeo como imagen ligera. En vez de abrir un reproductor por miniatura
 * (una canción con fondo de vídeo abría uno por diapositiva en Preparado y otro en En directo), el fotograma
 * se saca una sola vez por vídeo, de uno en uno, y se guarda en memoria como una imagen pequeña.
 */
import { forwardRef, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type VideoHTMLAttributes } from 'react'

const loading = (on: boolean): { 'data-loading'?: '' } => (on ? { 'data-loading': '' } : {})

export function LoadImg({ src, className, style, at }: { src: string; className?: string; style?: CSSProperties; at?: number }): JSX.Element {
  const ref = useRef<HTMLImageElement>(null)
  const [ok, setOk] = useState(false)
  useLayoutEffect(() => {
    setOk(!!ref.current?.complete && (ref.current?.naturalWidth ?? 0) > 0)
  }, [src])
  return <img ref={ref} className={className} style={style} src={src} alt="" draggable={false} onLoad={() => setOk(true)} onError={() => setOk(true)} data-at={at} {...loading(!ok)} />
}

export const LoadVideo = forwardRef<HTMLVideoElement, VideoHTMLAttributes<HTMLVideoElement>>(function LoadVideo(props, outer) {
  const own = useRef<HTMLVideoElement | null>(null)
  const [ok, setOk] = useState(false)
  useLayoutEffect(() => {
    setOk((own.current?.readyState ?? 0) >= 2)
  }, [props.src])
  return (
    <video
      {...props}
      ref={(el) => {
        own.current = el
        if (typeof outer === 'function') outer(el)
        else if (outer) outer.current = el
      }}
      onLoadedData={(e) => {
        setOk(true)
        props.onLoadedData?.(e)
      }}
      onError={(e) => {
        setOk(true)
        props.onError?.(e)
      }}
      {...loading(!ok)}
    />
  )
})

/** Fondo en línea de GOD'S FAM MEDIA (gfshop://app/live.html). Marca data-loading hasta que la página ha cargado. */
export function LiveFrame({ spec }: { spec: string }): JSX.Element {
  const [ok, setOk] = useState(false)
  useLayoutEffect(() => setOk(false), [spec])
  return (
    <iframe
      className="sv-bg sv-live"
      title="Fondo en línea"
      src={`gfshop://app/live.html?d=${encodeURIComponent(spec)}`}
      sandbox="allow-scripts allow-same-origin"
      allow=""
      referrerPolicy="no-referrer"
      tabIndex={-1}
      onLoad={() => setOk(true)}
      {...loading(!ok)}
    />
  )
}

// ---------------- Fotogramas fijos ----------------
const stills = new Map<string, Promise<string>>()
let line: Promise<unknown> = Promise.resolve()
const WIDTH = 640

function grab(src: string, at: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const v = document.createElement('video')
    v.muted = true
    v.preload = 'auto'
    v.crossOrigin = 'anonymous'
    let done = false
    const end = (url?: string, err?: unknown): void => {
      if (done) return
      done = true
      clearTimeout(timer)
      // suelta el decodificador al momento
      v.removeAttribute('src')
      v.load()
      if (url) resolve(url)
      else reject(err ?? new Error('sin fotograma'))
    }
    const timer = setTimeout(() => end(undefined, new Error('tiempo agotado')), 10000)
    v.addEventListener('loadedmetadata', () => {
      const d = Number.isFinite(v.duration) ? v.duration : 0
      v.currentTime = d > 0 ? Math.min(at, Math.max(0, d - 0.1)) : at
    })
    v.addEventListener('seeked', () => {
      try {
        const w = Math.min(WIDTH, v.videoWidth || WIDTH)
        const h = Math.max(1, Math.round((w * (v.videoHeight || 9)) / (v.videoWidth || 16)))
        const c = document.createElement('canvas')
        c.width = w
        c.height = h
        c.getContext('2d')!.drawImage(v, 0, 0, w, h)
        c.toBlob((b) => (b ? end(URL.createObjectURL(b)) : end(undefined)), 'image/jpeg', 0.82)
      } catch (e) {
        end(undefined, e)
      }
    })
    v.addEventListener('error', () => end(undefined, v.error))
    v.src = src
  })
}

/** Fotograma del vídeo como dirección de imagen (blob:). Se calcula una vez por vídeo y momento, de uno en uno. */
export function videoStill(src: string, at = 0.5): Promise<string> {
  const key = `${src}|${at}`
  let p = stills.get(key)
  if (!p) {
    p = line.then(() => grab(src, at))
    line = p.catch(() => {})
    stills.set(key, p)
    p.catch(() => stills.delete(key))
  }
  return p
}

/**
 * Fotograma fijo de un vídeo. Si no se puede sacar (formato raro), se usa el reproductor de siempre en pausa.
 */
export function VideoStill({ src, at = 0.5, className, style }: { src: string; at?: number; className?: string; style?: CSSProperties }): JSX.Element {
  const [url, setUrl] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let alive = true
    setUrl(null)
    setFailed(false)
    videoStill(src, at).then(
      (u) => alive && setUrl(u),
      () => alive && setFailed(true)
    )
    return () => {
      alive = false
    }
  }, [src, at])
  if (failed) return <LoadVideo className={className} style={style} src={`${src}#t=${at}`} muted preload="metadata" data-at={at} />
  if (!url) return <span className={className} style={{ ...style, display: 'block' }} data-loading="" data-at={at} />
  return <LoadImg className={className} style={style} src={url} at={at} />
}
