/**
 * SlideView: dibuja UNA diapositiva exactamente igual en todas partes
 * (pantalla de proyección, Preparado, En directo, miniaturas y editor).
 *
 * Se diseña sobre un lienzo virtual de 1920 px de ancho que se escala al hueco disponible,
 * y el tamaño de letra se ajusta solo (búsqueda binaria) hasta que el texto cabe.
 * Dos estilos fijos: canción (centrado, Tahoma) y Biblia (números de versículo y referencia abajo).
 */
import { memo, useLayoutEffect, useRef, useState } from 'react'
import { FONT_LIMITS, STAGE, fitFontSize } from '@shared/autofit'
import type { OutputMode, Presentation, Slide } from '@shared/types'
import logo from '../assets/logo-256.png'
import './slideview.css'

interface Props {
  presentation: Presentation | null
  index: number
  mode?: OutputMode
  /** Ocupa todo su contenedor adaptándose a su proporción (ventana de proyección). Si no, 16:9. */
  fill?: boolean
  className?: string
}

export const SlideView = memo(function SlideView({ presentation, index, mode = 'show', fill, className }: Props): JSX.Element {
  const outer = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })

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
  const stageH = fill && box.w > 0 ? Math.round((STAGE.width * box.h) / box.w) : STAGE.height
  const slide = presentation?.slides[index]
  const style = presentation?.style ?? 'song'

  return (
    <div ref={outer} className={`sv${fill ? ' fill' : ''}${className ? ' ' + className : ''}`}>
      {scale > 0 && (
        <div
          className={`sv-stage ${style} mode-${mode}`}
          style={{ width: STAGE.width, height: stageH, transform: `scale(${scale})`, fontFamily: `"${presentation?.font ?? 'Tahoma'}", Tahoma, sans-serif` }}
        >
          {mode === 'logo' && <img className="sv-logo" src={logo} alt="" draggable={false} />}
          {mode === 'show' && slide && (
            <SlideText slide={slide} style={style} credits={index === 0 && style === 'song' ? creditsOf(presentation!) : undefined} />
          )}
        </div>
      )}
    </div>
  )
})

function creditsOf(p: Presentation): string | undefined {
  return [p.title, p.copyright].filter(Boolean).join(' · ') || undefined
}

function SlideText({ slide, style, credits }: { slide: Slide; style: 'song' | 'bible'; credits?: string }): JSX.Element {
  const area = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState<number>(FONT_LIMITS[style].max)

  useLayoutEffect(() => {
    const a = area.current
    const t = inner.current
    if (!a || !t) return
    const lim = FONT_LIMITS[style]
    const fits = (s: number): boolean => {
      t.style.fontSize = `${s}px`
      return t.scrollHeight <= a.clientHeight + 1 && t.scrollWidth <= a.clientWidth + 1
    }
    const best = fitFontSize(lim.min, lim.max, fits)
    t.style.fontSize = `${best}px`
    setSize(best)
  }, [slide.text, slide.parts, style])

  return (
    <>
      <div ref={area} className="sv-area">
        <div ref={inner} className="sv-text" style={{ fontSize: size }}>
          {slide.parts
            ? slide.parts.map((p, i) => (
                <span key={i} className="sv-verse">
                  <sup>{p.number}</sup>
                  {p.text}{' '}
                </span>
              ))
            : slide.text}
        </div>
      </div>
      {slide.footer && <div className="sv-footer">{slide.footer}</div>}
      {credits && !slide.footer && <div className="sv-credits">{credits}</div>}
    </>
  )
}
