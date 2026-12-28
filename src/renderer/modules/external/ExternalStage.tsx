/**
 * Dibujo de la EXTERNAL PROJECTION: lo usan la página que abre el programa de directo (external.tsx) y la vista previa
 * de su ventana, para que se vea exactamente igual. Lienzo fijo de 1920×1080 escalado; fondo transparente.
 * Franja: la letra lo más grande posible hasta el tamaño elegido y como mucho 3 líneas; aparece y se va con un fundido.
 */
import { useLayoutEffect, useRef, useState } from 'react'
import { fitFontSize, STAGE } from '@shared/autofit'
import { refText, type ExternalConfig, type ExternalText, type ExternalView } from '@shared/external'
import type { AlertRun } from '@shared/overlay'
import { SlideView } from '../../components/SlideView'
import './external.css'

export type StageCfg = Omit<ExternalConfig, 'key' | 'port' | 'network' | 'enabled'>

const LINE = 1.22
const FADE_MS = 400

export function ExternalStage({ cfg, view, mediaUrl, mediaKind }: { cfg: StageCfg; view: ExternalView; mediaUrl: (id: string) => string; mediaKind?: 'image' | 'video' }): JSX.Element {
  return (
    <div className="ex-stage">
      {cfg.style === 'mirror' ? (
        view.mirror ? (
          <div className="ex-mirror">
            <SlideView presentation={view.mirror.presentation} index={view.mirror.index} mode="show" backgrounds={view.mirror.backgrounds} motion alert={view.mirror.alert} transition={view.mirror.transitionMs ?? 500} fill transparent={cfg.mirrorBg === false} />
          </div>
        ) : (
          view.alert && <AlertBar a={view.alert} />
        )
      ) : (
        <>
          <Band cfg={cfg} slide={view.slide} mediaUrl={mediaUrl} mediaKind={mediaKind} />
          {view.alert && <AlertBar a={view.alert} />}
        </>
      )}
    </div>
  )
}

function Band({ cfg, slide, mediaUrl, mediaKind }: { cfg: StageCfg; slide: ExternalText | null; mediaUrl: (id: string) => string; mediaKind?: 'image' | 'video' }): JSX.Element {
  // se queda con el último texto mientras se va (fundido de salida)
  const [last, setLast] = useState<ExternalText | null>(slide)
  if (slide && slide.key !== last?.key) setLast(slide)
  const shown = slide ?? last
  const h = Math.round((cfg.height / 100) * STAGE.height)
  const m = cfg.margin ?? 0
  const line = `${cfg.frameWidth ?? 4}px solid ${cfg.frameColor ?? '#d8b25a'}`
  const frame: React.CSSProperties =
    cfg.frame === 'box' ? { border: line } : cfg.frame === 'lines' ? { borderTop: line, borderBottom: line } : cfg.frame === 'top' ? { borderTop: line } : cfg.frame === 'bottom' ? { borderBottom: line } : {}
  const style: React.CSSProperties = {
    height: h, left: m, right: m, [cfg.position === 'top' ? 'top' : 'bottom']: m,
    borderRadius: cfg.frameRadius ?? 0, ...frame,
    opacity: slide ? 1 : 0, transition: `opacity ${FADE_MS}ms`
  }
  const bgOpacity = cfg.bg === 'transparent' ? 0 : cfg.bgOpacity
  return (
    <div className={'ex-band' + (cfg.style === 'frame' ? ' ex-frame' : '')} style={style}>
      {cfg.bg === 'color' && <div className="ex-bg" style={{ background: cfg.bgColor, opacity: bgOpacity }} />}
      {cfg.bg === 'media' && cfg.bgMediaId && (
        mediaKind === 'video'
          ? <video className="ex-bg" style={{ opacity: bgOpacity }} src={mediaUrl(cfg.bgMediaId)} autoPlay muted loop playsInline />
          : <img className="ex-bg" style={{ opacity: bgOpacity }} src={mediaUrl(cfg.bgMediaId)} alt="" />
      )}
      {shown && <BandText key={shown.key} cfg={cfg} t={shown} height={h} />}
    </div>
  )
}

function BandText({ cfg, t, height }: { cfg: StageCfg; t: ExternalText; height: number }): JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState(cfg.size)
  const ref = refText(t)
  const refBelow = !!ref && cfg.refPos === 'below'
  const refRight = !!ref && cfg.refPos === 'right'
  const pad = Math.round(height * 0.1)
  // con la cita abajo a la derecha se le deja su sitio debajo de la letra (antes se montaba encima de la última línea)
  const REF_PX = 32
  const refBottom = Math.round(pad * 0.5)
  const padBottom = refRight ? Math.max(pad, refBottom + Math.round(REF_PX * 1.25) + 4) : pad
  // la letra lo más grande posible: cabe en la franja y como mucho 3 líneas
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const room = height - pad - padBottom
    const fits = (s: number): boolean => {
      el.style.fontSize = s + 'px'
      const text = el.querySelector<HTMLElement>('.ex-text')
      const lines = text ? Math.round(text.scrollHeight / (s * LINE)) : 1
      return el.scrollHeight <= room && lines <= 3
    }
    const s = fitFontSize(16, cfg.size, fits)
    el.style.fontSize = s + 'px'
    setSize(s)
  }, [t, cfg.size, cfg.font, cfg.bold, cfg.refPos, cfg.verseNumbers, height, pad, padBottom])
  const textStyle: React.CSSProperties = {
    fontFamily: `'${cfg.font}', Arial, sans-serif`,
    color: cfg.color,
    fontWeight: cfg.bold ? 700 : 400,
    ...effectStyle(cfg.effect, size),
    paintOrder: 'stroke fill'
  }
  const body = t.parts?.length
    ? t.parts.map((p, i) => <span key={i}>{cfg.verseNumbers && <sup className="ex-num">{p.number}</sup>}{p.text}{i < t.parts!.length - 1 ? ' ' : ''}</span>)
    : t.text
  return (
    <div className="ex-content" style={{ padding: `${pad}px ${Math.round(pad * 2.2)}px ${padBottom}px`, ...textStyle }}>
      <div ref={box} className="ex-fit" style={{ fontSize: size }}>
        <div className="ex-text">
          {body}
          {ref && cfg.refPos === 'inline' && <span className="ex-ref-inline"> · {ref}</span>}
        </div>
        {refBelow && <div className="ex-ref">{ref}</div>}
      </div>
      {refRight && <div className="ex-ref-right" style={{ right: Math.round(pad * 1.6), bottom: refBottom, fontSize: REF_PX }}>{ref}</div>}
    </div>
  )
}

/** Sombra o contorno de la letra. Los fuertes («Sombra fuerte», «Contorno grueso», «Contorno + sombra», «Halo oscuro»)
 *  están pensados para el fondo transparente: la letra se lee encima de la cámara aunque detrás haya algo blanco. */
export function effectStyle(effect: StageCfg['effect'], size: number): React.CSSProperties {
  const px = (k: number): number => Math.max(1, Math.round(size * k))
  switch (effect) {
    case 'shadow': return { textShadow: '0 3px 8px rgba(0,0,0,.85), 0 0 2px rgba(0,0,0,.9)' }
    case 'shadowStrong': return { textShadow: `0 ${px(0.06)}px ${px(0.1)}px #000, 0 0 ${px(0.04)}px #000, 0 0 ${px(0.04)}px #000, 0 ${px(0.03)}px ${px(0.25)}px rgba(0,0,0,.9)` }
    case 'outline': return { WebkitTextStroke: `${px(1 / 22)}px #000` }
    case 'outlineThick': return { WebkitTextStroke: `${px(0.1)}px #000` }
    case 'outlineShadow': return { WebkitTextStroke: `${px(0.08)}px #000`, textShadow: `0 ${px(0.05)}px ${px(0.12)}px rgba(0,0,0,.9)` }
    // halo: varias sombras sin desplazar forman una nube oscura alrededor de cada letra
    case 'glow': return { textShadow: `0 0 ${px(0.08)}px #000, 0 0 ${px(0.18)}px rgba(0,0,0,.95), 0 0 ${px(0.35)}px rgba(0,0,0,.85), 0 0 ${px(0.6)}px rgba(0,0,0,.6)` }
    default: return {}
  }
}

function AlertBar({ a }: { a: AlertRun }): JSX.Element {
  const size = a.size === 'small' ? 34 : a.size === 'large' ? 58 : 44
  return (
    <div className={'ex-alert ' + (a.pos === 'top' ? 'top' : 'bottom')} style={{ background: a.bg, color: a.color, fontSize: size, height: Math.round(size * 1.7) }}>
      {a.mode === 'scroll' ? <span className="ex-alert-run" style={{ animationDuration: `${Math.max(8, a.text.length * 0.25)}s` }}>{a.text}</span> : <span>{a.text}</span>}
    </div>
  )
}
