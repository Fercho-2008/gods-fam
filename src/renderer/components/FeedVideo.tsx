import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { FeedConfig } from '@shared/types'
import { acquireFeed, releaseFeed, useFeedGeneration } from '../state/feeds'
import './slideview.css'

/**
 * Imagen en vivo de una fuente (cámara o capturadora).
 * Ajuste a la pantalla: por defecto «ampliar» (llena el hueco sin deformar, recortando los bordes).
 * Si la fuente tiene la forma forzada (16:9, 4:3), primero se le da esa forma y luego se ajusta.
 */
export function FeedVideo({ src, audio = false, onError }: { src: FeedConfig; audio?: boolean; onError?(msg: string | null): void }): JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const gen = useFeedGeneration()
  const key = `${src.videoDeviceId}|${src.videoLabel}|${src.audioDeviceId}|${src.width}|${src.height}|${src.fps}|${audio}|${gen}`

  useEffect(() => {
    let alive = true
    const cfg = src
    onError?.(null)
    acquireFeed(cfg, audio)
      .then((s) => {
        if (!alive || !video.current) return
        video.current.srcObject = s
        void video.current.play().catch(() => {})
      })
      .catch((e: Error) => alive && onError?.(e.message))
    return () => {
      alive = false
      if (video.current) video.current.srcObject = null
      releaseFeed(cfg, audio)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  useEffect(() => {
    if (video.current) video.current.volume = src.muted ? 0 : src.volume
  }, [src.volume, src.muted])

  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const fit = src.fit ?? 'cover'
  let style: CSSProperties = { objectFit: fit }
  if (src.aspect !== 'auto' && fit !== 'fill' && size.w && size.h) {
    const [a, b] = src.aspect.split(':').map(Number)
    const ar = a / b
    const wider = size.w / size.h > ar
    // ampliar: cubre el hueco; mantener: cabe entero
    const byWidth = fit === 'cover' ? wider : !wider
    const w = byWidth ? size.w : size.h * ar
    const h = byWidth ? size.w / ar : size.h
    style = { objectFit: 'fill', width: w, height: h, left: (size.w - w) / 2, top: (size.h - h) / 2 }
  }
  return (
    <div ref={box} className="feed-video">
      <video ref={video} style={style} data-audio={audio ? '1' : '0'} muted={!audio || src.muted} playsInline />
    </div>
  )
}
