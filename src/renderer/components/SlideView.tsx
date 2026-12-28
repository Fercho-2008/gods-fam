/**
 * SlideView: dibuja UNA diapositiva exactamente igual en todas partes
 * (pantalla de proyección, Preparado, En directo, miniaturas y editor).
 *
 * Se diseña sobre un lienzo virtual de 1920 px de ancho que se escala al hueco disponible,
 * y el tamaño de letra se ajusta solo (búsqueda binaria) hasta que el texto cabe.
 * Dos estilos fijos: canción (centrado, Tahoma) y Biblia (números de versículo y referencia abajo).
 */
import { memo, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { LiveFrame, LoadImg, LoadVideo, VideoStill } from './loadable'
import { FONT_LIMITS, STAGE, fitFontSize } from '@shared/autofit'
import type { Background, DefaultBackgrounds, FeedSource, OutputMode, Presentation, Slide, TextLook, TimerRun, VideoControl } from '@shared/types'
import logo from '../assets/logo-256.png'
import { FeedVideo } from './FeedVideo'
import { TimerView } from './TimerView'
import { OverlayLayer } from './OverlayLayer'
import type { AlertRun, ClockConfig } from '@shared/overlay'
import { acquireFeed, feedIsReady, feedKey, releaseFeed, useFeedGeneration } from '../state/feeds'
import { noteLiveVideo } from '../state/liveWatch'
import type { MotionConfig } from '@shared/motion'
import { FormattedText, MotionGuard, MotionText } from './MotionText'
import { mediaSrc } from './mediaSrc'
import './slideview.css'

interface Props {
  presentation: Presentation | null
  index: number
  mode?: OutputMode
  /** Ocupa todo su contenedor adaptándose a su proporción (ventana de proyección). Si no, la forma del proyector (--out-ar). */
  fill?: boolean
  className?: string
  /** Miniatura: la letra ocupa todo lo posible (sin el tope de tamaño de la proyección) para leerla aunque sea pequeña. */
  thumb?: boolean
  /** Fondos por defecto (canciones y Biblia) de la biblioteca de medios. */
  backgrounds?: DefaultBackgrounds
  /** Reproduce el vídeo de fondo (solo en la proyección y en los monitores grandes; las miniaturas muestran un fotograma). */
  motion?: boolean
  /**
   * Reproduce el vídeo de FONDO (por defecto, igual que motion). El monitor En directo lo apaga con la proyección
   * abierta: el vídeo ya se ve en la pantalla y así no se decodifica dos veces.
   */
  bgMotion?: boolean
  /** Sin ningún fondo: la letra sobre transparente (External Projection «Igual que la proyección» sin fondo). */
  transparent?: boolean
  /** Duración del fundido entre lo que se proyecta (ms). 0 = cambio instantáneo (miniaturas). */
  transition?: number
  /** Con sonido (solo una ventana: la proyección, o En directo si la proyección está apagada). Los fondos nunca suenan. */
  audio?: boolean
  /** Pausa, volumen, repetir y volver al principio del vídeo en directo. */
  video?: VideoControl
  /** Imagen en vivo de las fuentes (cámaras) sin reproducir vídeos: monitor de Preparado. */
  live?: boolean
  /** Marcha del temporizador (En directo, proyección, editor). Sin ella se ve quieto. */
  timer?: TimerRun
  /** Alerta encima de todo (proyección y monitor En directo). */
  alert?: AlertRun | null
  /** Reloj de esquina encima de todo. */
  clock?: ClockConfig | null
  /**
   * GOD'S FAM MOTION: reproduce las animaciones de los fragmentos (solo la ventana de proyección y la vista previa
   * del editor). Sin esto, o con on = false, el texto sale normal.
   */
  animate?: MotionConfig | null
}

export const SlideView = memo(function SlideView({ presentation: pIn, index: iIn, mode: mIn = 'show', fill, className, backgrounds, motion, bgMotion = motion, transparent, transition = 0, thumb, audio, video, live, timer, alert, clock, animate }: Props): JSX.Element {
  const outer = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })

  // Al pasar a una cámara se sigue viendo lo anterior hasta que la cámara da imagen (como mucho 3 s)
  // y entonces se hace el fundido: así la transición no pasa por negro mientras se abre el dispositivo.
  const target = { presentation: pIn, index: iIn, mode: mIn }
  const tFeed = mIn === 'show' && pIn?.style === 'media' ? pIn.slides[iIn]?.feed : undefined
  // al volver a abrir las cámaras se recalcula (la imagen muerta ya no cuenta como lista)
  const feedGen = useFeedGeneration()
  const camKey = tFeed ? feedKey(tFeed, !!audio) + '#' + feedGen : ''
  const [gaveUp, setGaveUp] = useState('')
  const [, bump] = useState(0)
  const waiting = !!tFeed && !thumb && (!!motion || !!live) && !feedIsReady(tFeed, !!audio) && gaveUp !== camKey
  useEffect(() => {
    if (!waiting || !tFeed) return
    let alive = true
    const a = !!audio
    acquireFeed(tFeed, a).then(() => alive && bump((n) => n + 1)).catch(() => alive && setGaveUp(camKey))
    const t = setTimeout(() => alive && setGaveUp(camKey), 3000)
    return () => {
      alive = false
      clearTimeout(t)
      releaseFeed(tFeed, a)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting, camKey])
  const shown = useRef(target)
  if (!waiting) shown.current = target
  const { presentation, index, mode } = shown.current

  useLayoutEffect(() => {
    const el = outer.current
    if (!el) return
    const update = (): void => setBox({ w: el.clientWidth, h: el.clientHeight })
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const scale = box.w > 0 ? box.w / STAGE.width : 0
  // el lienzo toma la forma de su hueco: la ventana de proyección, o las vistas previas, que siguen la forma
  // del proyector elegido (variable CSS --out-ar: 16 / 9, 4 / 3…)
  const stageH = box.w > 0 && box.h > 0 ? Math.round((STAGE.width * box.h) / box.w) : STAGE.height
  const slide = presentation?.slides[index]
  const media = presentation?.style === 'media' ? slide?.media : undefined
  const feed = presentation?.style === 'media' ? slide?.feed : undefined
  const pres = presentation?.style === 'media' ? slide?.pres : undefined
  const style = presentation?.style === 'bible' ? 'bible' : 'song'
  // Prioridad: fondo de la diapositiva → de la canción → por defecto de su tipo (canciones o Biblia).
  // Una imagen, un vídeo o una fuente del servicio va sobre negro (sin fondo).
  const tcfg = presentation?.style === 'timer' ? slide?.timer : undefined
  // los temporizadores tienen su propio fondo por defecto (pestaña Fondos)
  const typeBg = tcfg ? backgrounds?.timer ?? null : backgrounds?.[style] ?? null
  const background = media || feed || pres ? null : slide?.background ?? presentation?.background ?? typeBg

  // Capa de fondo y capa de contenido: cada una hace su propio fundido al cambiar,
  // así un vídeo de fondo no se reinicia cuando solo cambia la letra.
  const solid = mode === 'show' && tcfg?.bg ? tcfg.bg : null
  const bgKey = mode === 'black' || mode === 'logo' || media || feed || pres ? 'black' : solid ? `c:${solid}` : mode === 'white' ? 'white' : background ? `m:${background.mediaId}` : `g:${style}`
  const bgNode =
    transparent && mode === 'show' ? null
    : bgKey === 'black' || bgKey === 'white' ? <div className={`sv-fill ${bgKey}`} />
    : solid ? <div className="sv-fill" style={{ background: solid }} />
    : background ? <BackgroundLayer bg={background} motion={!!bgMotion} small={!fill} />
    : <div className={`sv-fill grad-${style}`} />
  const contentKey = mode === 'logo' ? `logo:${backgrounds?.logo?.mediaId ?? ''}` : mode === 'show' && slide ? `${presentation!.key}#${index}#${slide.text.length}` : 'none'
  const contentNode =
    mode === 'logo' ? (
      backgrounds?.logo ? (
        <img className="sv-logo-img" style={{ objectFit: backgrounds.logo.fit ?? 'contain' }} src={mediaSrc(backgrounds.logo.mediaId, fill ? '' : 't')} alt="" draggable={false} />
      ) : (
        <img className="sv-logo" src={logo} alt="" draggable={false} />
      )
    )
    : mode === 'show' && tcfg ? (
      <TimerView cfg={tcfg} run={thumb ? null : timer ?? null} still={thumb} />
    ) : mode === 'show' && pres ? (
      <img className="sv-pres" src={mediaSrc(pres.id, `p/${pres.n}${fill ? '' : '/t'}`)} alt="" draggable={false} />
    ) : mode === 'show' && feed ? (
      <FeedContent src={feed} active={!thumb && (!!motion || !!live)} audio={!!audio} />
    ) : mode === 'show' && media ? (
      <MediaContent m={media} motion={!!motion} audio={!!audio} video={video} preview={!!live} small={!fill} />
    ) : mode === 'show' && slide ? (
      <div className={`sv-layer ${style}`}>
        <SlideText slide={slide} style={style} animate={thumb ? null : animate} look={thumb ? { ...(presentation?.look ?? { variant: 'sombra', refScale: 0.82 }), max: 300 } : presentation?.look} credits={!thumb && index === 0 && style === 'song' ? creditsOf(presentation!) : undefined} />
      </div>
    ) : null

  return (
    <div ref={outer} className={`sv${transparent ? ' transparent' : ''}${fill ? ' fill' : ''}${thumb ? ' sv-mini' : ''}${className ? ' ' + className : ''}`}>
      {scale > 0 && (
        <div
          className={`sv-stage ${style} mode-${mode} bv-${presentation?.look?.variant ?? 'sombra'} pos-${presentation?.look?.pos ?? 'center'}`}
          style={{ width: STAGE.width, height: stageH, transform: `scale(${scale})`, ['--ref-scale' as string]: presentation?.look?.refScale ?? 0.82, ...(style === 'song' && presentation?.look?.color ? { color: presentation.look.color } : {}), ...(style === 'song' && presentation?.look?.upper ? { textTransform: 'uppercase' as const } : {}), fontFamily: `"${presentation?.font ?? 'Tahoma'}", Tahoma, sans-serif` }}
        >
          <Fade k={bgKey} ms={transition}>{bgNode}</Fade>
          <Fade k={contentKey} ms={transition}>{contentNode}</Fade>
          {!thumb && (alert || clock) && <OverlayLayer alert={alert ?? null} clock={clock ?? null} />}
        </div>
      )}
    </div>
  )
})

/**
 * Fundido cruzado: cuando cambia `k`, lo nuevo aparece suavemente mientras lo anterior se desvanece.
 * Solo anima la opacidad (lo hace la tarjeta gráfica, ligero incluso en equipos modestos).
 */
/** Lo más que se espera a que un fondo o medio nuevo tenga imagen antes de hacer el fundido igualmente. */
const READY_MAX_MS = 1500

function Fade({ k, ms = 0, children }: { k: string; ms?: number; children: ReactNode }): JSX.Element {
  const [layers, setLayers] = useState<{ k: string; node: ReactNode; id: number; ready: boolean }[]>(() => [{ k, node: children, id: 0, ready: true }])
  const seq = useRef(0)
  const top = layers[layers.length - 1]
  if (top.k !== k) {
    // Cambio de contenido: la capa nueva se monta invisible encima de lo último que se veía y espera a tener imagen
    // (imagen o vídeo cargado); mientras, lo anterior sigue entero. Los cambios rápidos no se acumulan.
    setLayers((l) => {
      const base = l.filter((x) => x.ready).slice(-1)
      return [...base, { k, node: children, id: ++seq.current, ready: base.length === 0 }]
    })
  } else if (top.node !== children) {
    setLayers((l) => [...l.slice(0, -1), { ...l[l.length - 1], node: children }])
  }
  const done = (id: number): void => setLayers((l) => (l[l.length - 1].id === id && l[l.length - 1].ready ? l.slice(-1) : l))
  const topRef = useRef<HTMLDivElement>(null)
  const topId = top.id
  const topReady = top.ready
  // espera a que la capa nueva no tenga nada cargando (data-loading, ver loadable.tsx)
  useEffect(() => {
    if (topReady) return
    let fired = false
    const go = (): void => {
      if (fired) return
      fired = true
      setLayers((l) => {
        const next = l.map((x) => (x.id === topId ? { ...x, ready: true } : x))
        return ms > 0 ? next : next.slice(-1)
      })
    }
    const check = (): void => {
      const el = topRef.current
      if (!el || !el.querySelector('[data-loading]')) go()
    }
    const mo = new MutationObserver(check)
    if (topRef.current) mo.observe(topRef.current, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-loading'] })
    const raf = requestAnimationFrame(check)
    const t = setTimeout(go, READY_MAX_MS)
    return () => {
      mo.disconnect()
      cancelAnimationFrame(raf)
      clearTimeout(t)
    }
  }, [topId, topReady, ms])
  // Seguridad: si el navegador no avisa del final del fundido, se limpia igualmente.
  useEffect(() => {
    if (layers.length < 2 || !topReady) return
    const t = setTimeout(() => done(topId), ms + 150)
    return () => clearTimeout(t)
  }, [layers.length, topId, topReady, ms])
  return (
    <>
      {layers.map((l, i) => {
        const last = i === layers.length - 1
        const style: CSSProperties | undefined =
          last && !l.ready ? { opacity: 0 }
          : ms > 0 && layers.length > 1 && topReady ? { animation: `${last ? 'sv-in' : 'sv-out'} ${ms}ms ease-in-out both` }
          : undefined
        return (
          <div key={l.id} ref={last ? topRef : undefined} className="sv-fade" style={style} onAnimationEnd={last && topReady ? () => done(l.id) : undefined}>
            {l.node}
          </div>
        )
      })}
    </>
  )
}

/**
 * En la ventana principal (vistas previas y miniaturas) las imágenes se piden en copia pequeña (gfmedia://<id>/t, 960 px):
 * una foto 4K entera ocupa ~33 MB descomprimida; la copia, ~2 MB. La pantalla de la iglesia usa siempre el original.
 */
function BackgroundLayer({ bg, motion, small }: { bg: Background; motion: boolean; small?: boolean }): JSX.Element {
  const src = mediaSrc(bg.mediaId)
  // ajuste elegido en el clic derecho de Fondos (por defecto, ampliar para llenar la pantalla)
  const fit = { objectFit: bg.fit ?? 'cover' } as const
  return (
    <>
      {bg.live && motion ? (
        // GOD'S FAM MEDIA en línea: se dibuja en vivo en un marco aislado (otro origen, sin acceso a esta ventana);
        // sin Internet se queda en negro. En vistas previas y miniaturas se usa su imagen de muestra.
        <LiveFrame spec={bg.live} />
      ) : bg.kind === 'image' ? (
        <LoadImg className="sv-bg" style={fit} src={small ? mediaSrc(bg.mediaId, 't') : src} />
      ) : motion ? (
        <LoadVideo className="sv-bg" style={fit} src={src} autoPlay loop muted playsInline disablePictureInPicture />
      ) : (
        // vistas previas y miniaturas: un fotograma fijo (una imagen pequeña), no un reproductor por diapositiva
        <VideoStill className="sv-bg" style={fit} src={src} />
      )}
      <div className="sv-dim" />
    </>
  )
}

/** Imagen o vídeo a pantalla completa (sin recortar). El vídeo sigue los controles de En directo. */
function MediaContent({ m, motion, audio, video, preview, small }: { m: Background; motion: boolean; audio: boolean; video?: VideoControl; preview?: boolean; small?: boolean }): JSX.Element {
  const ref = useRef<HTMLVideoElement>(null)
  const src = mediaSrc(m.mediaId)
  const paused = video?.paused ?? false
  useEffect(() => {
    if (ref.current) ref.current.volume = Math.max(0, Math.min(1, video?.volume ?? 1))
  }, [video?.volume])
  useEffect(() => {
    const v = ref.current
    if (!v) return
    if (paused) v.pause()
    else if (!v.ended || v.loop) void v.play().catch(() => {})
  }, [paused])
  // el vídeo en marcha se apunta para los avisos de SION («el vídeo termina en diez segundos»)
  useEffect(() => {
    const v = ref.current
    // (el vídeo que se mira en Preparado no está en directo)
    if (!v || !motion || preview) return
    noteLiveVideo(v, true)
    return () => noteLiveVideo(v, false)
  }, [motion, m.mediaId, preview])
  const restart = video?.restart ?? 0
  const first = useRef(restart)
  useEffect(() => {
    const v = ref.current
    if (!v || restart === first.current) return
    v.currentTime = video?.at ?? 0
    if (!paused) void v.play().catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restart])
  // ajuste elegido en el clic derecho de Medios (por defecto, mantener: entera con franjas)
  const fit = { objectFit: m.fit ?? 'cover' } as const
  if (m.kind === 'image') return <LoadImg className="sv-media" style={fit} src={small ? mediaSrc(m.mediaId, 't') : src} />
  if (!motion) return <VideoStill className="sv-media" style={fit} src={src} at={m.thumbAt ?? 0.5} />
  return <LoadVideo ref={ref} className="sv-media" style={fit} data-audio={audio ? '1' : '0'} src={src} autoPlay={!paused} muted={!audio} loop={video?.loop ?? false} playsInline />
}

/**
 * Fuente en directo. El dispositivo se abre en la proyección, en En directo y en Preparado (al seleccionarla);
 * en las miniaturas se ve solo su nombre (así no se abre la cámara diez veces).
 */
function FeedContent({ src, active, audio }: { src: FeedSource; active: boolean; audio: boolean }): JSX.Element {
  const [err, setErr] = useState<string | null>(null)
  if (!active || err)
    return (
      <div className="sv-feed-ph">
        <b>{src.videoLabel || 'Fuente'}</b>
        {err && <span>{err}</span>}
      </div>
    )
  return (
    <div className="sv-feed">
      <FeedVideo src={src} audio={audio} onError={setErr} />
    </div>
  )
}

function creditsOf(p: Presentation): string | undefined {
  // las diapositivas de texto, sus vistas previas y el mensaje de emergencia no llevan pie con el título
  if (/^(text:|tp-preview|emergency:)/.test(p.key)) return undefined
  // el título de la canción ya no se ve (petición del usuario, 26-12-2026); solo el copyright, si lo tiene
  return p.copyright?.trim() || undefined
}

function SlideText({ slide, style, credits, look, animate }: { slide: Slide; style: 'song' | 'bible'; credits?: string; look?: TextLook; animate?: MotionConfig | null }): JSX.Element {
  const marks = style === 'song' && !slide.parts ? slide.motion : undefined
  // formato tipo procesador de textos y cuadro propio: solo canciones
  const fmt = style === 'song' && !slide.parts ? slide.format : undefined
  const box = style === 'song' && !slide.parts ? slide.box : undefined
  const area = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState<number>(FONT_LIMITS[style].max)

  useLayoutEffect(() => {
    const a = area.current
    const t = inner.current
    if (!a || !t) return
    // el máximo lo elige el usuario en Ajustes (sin bajar del mínimo de su estilo)
    const lim = { min: FONT_LIMITS[style].min, max: Math.max(FONT_LIMITS[style].min, look?.max ?? FONT_LIMITS[style].max) }
    const fits = (s: number): boolean => {
      t.style.fontSize = `${s}px`
      return t.scrollHeight <= a.clientHeight + 1 && t.scrollWidth <= a.clientWidth + 1
    }
    // MOTION: los desplazamientos de las animaciones no cuentan al medir (se quitan un instante, antes de pintar)
    t.classList.add('mo-measure')
    const best = fitFontSize(lim.min, lim.max, fits)
    t.style.fontSize = `${best}px`
    t.classList.remove('mo-measure')
    setSize(best)
  }, [slide.text, slide.parts, style, look?.variant, look?.max, look?.refScale, look?.pos, marks, fmt, box?.w, box?.h])

  return (
    <>
      <div ref={area} className={'sv-area' + (box ? ' sv-boxed' : '')} style={box ? ({ '--bx': `${box.x}%`, '--by': `${box.y}%`, '--bw': `${box.w}%`, '--bh': `${box.h}%` } as CSSProperties) : undefined}>
        <div ref={inner} className="sv-text" style={{ fontSize: size }}>
          {slide.parts
            ? slide.parts.map((p, i) => (
                <span key={i} className="sv-verse">
                  {/* el número de cada versículo, también con uno solo por diapositiva (lo apaga el ajuste
                      «Mostrar el número de cada versículo», que deja number vacío) */}
                  {p.number && <sup>{p.number}</sup>}
                  {p.text}{' '}
                </span>
              ))
            : marks?.length ? (
                <MotionGuard text={slide.text}>
                  <MotionText text={slide.text} marks={marks} play={!!animate?.on} cfg={animate ?? { loop: false, max: 4000 }} format={fmt} />
                </MotionGuard>
              )
            : fmt?.length ? <FormattedText text={slide.text} marks={fmt} />
            : slide.text}
          {/* Biblia: cita y traducción juntas debajo, a la derecha del todo, algo más pequeñas que el versículo */}
          {style === 'bible' && slide.footer && <span className="sv-ref">{slide.footer}{slide.abbrev ? ` (${slide.abbrev})` : ''}</span>}
        </div>
      </div>
      {style !== 'bible' && slide.footer && <div className="sv-footer">{slide.footer}</div>}
      {credits && !slide.footer && <div className="sv-credits">{credits}</div>}
    </>
  )
}
