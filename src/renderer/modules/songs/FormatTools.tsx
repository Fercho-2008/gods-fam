/**
 * Formato de la letra en el editor de canciones, como en un procesador de textos:
 * - FormatBar: negrita, cursiva, subrayado, tamaño y color de lo seleccionado en la letra.
 * - BoxEditor: el cuadro del texto encima de la vista previa; se arrastra para moverlo y por las esquinas para cambiar su tamaño.
 */
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { Bold, Italic, RemoveFormatting, Underline } from 'lucide-react'
import { FORMAT_SIZES, clampBox, type FormatPatch, type SlideBox } from '@shared/format'

export type ShownStyle = { bold: boolean; i: boolean; u: boolean; color?: string; size?: number }

const COLORS: { c: string; name: string }[] = [
  { c: '#ffffff', name: 'Blanco' },
  { c: '#ffd84a', name: 'Amarillo' },
  { c: '#ffb347', name: 'Naranja' },
  { c: '#ff5a4f', name: 'Rojo' },
  { c: '#ff8fc7', name: 'Rosa' },
  { c: '#6ec6ff', name: 'Azul claro' },
  { c: '#7ee08a', name: 'Verde' },
  { c: '#000000', name: 'Negro' }
]

const pct = (n: number): string => (n === 1 ? 'Normal' : `${Math.round(n * 100)} %`)

export function FormatBar({ style, enabled, onApply }: { style: ShownStyle | null; enabled: boolean; onApply: (p: FormatPatch | 'bold' | 'clear') => void }): JSX.Element {
  const size = style?.size ?? 1
  const step = (d: -1 | 1): void => {
    const i = FORMAT_SIZES.findIndex((s) => s >= size - 0.001)
    const j = Math.min(FORMAT_SIZES.length - 1, Math.max(0, (i < 0 ? FORMAT_SIZES.length - 1 : i) + d))
    onApply({ size: FORMAT_SIZES[j] })
  }
  const hint = enabled ? '' : ' (selecciona antes un trozo de la letra)'
  return (
    <div
      className="se-tools se-fmt"
      role="toolbar"
      aria-label="Formato del texto"
      // los botones no quitan la selección de la letra
      onMouseDown={(e) => (e.target as HTMLElement).closest('button') && e.preventDefault()}
    >
      <span className="muted">Formato:</span>
      <button className={'fmt-b' + (style?.bold ? ' on' : '')} disabled={!enabled} onClick={() => onApply('bold')} title={'Negrita (Ctrl+B)' + hint} aria-label="Negrita" aria-pressed={!!style?.bold}>
        <Bold size={14} />
      </button>
      <button className={'fmt-i' + (style?.i ? ' on' : '')} disabled={!enabled} onClick={() => onApply({ i: !style?.i || null })} title={'Cursiva (Ctrl+I)' + hint} aria-label="Cursiva" aria-pressed={!!style?.i}>
        <Italic size={14} />
      </button>
      <button className={'fmt-u' + (style?.u ? ' on' : '')} disabled={!enabled} onClick={() => onApply({ u: !style?.u || null })} title={'Subrayado (Ctrl+U)' + hint} aria-label="Subrayado" aria-pressed={!!style?.u}>
        <Underline size={14} />
      </button>
      <span className="tool-sep" />
      <button className="fmt-smaller" disabled={!enabled} onClick={() => step(-1)} title={'Más pequeño' + hint} aria-label="Más pequeño">A−</button>
      <select
        className="fmt-size"
        disabled={!enabled}
        value={FORMAT_SIZES.includes(size as (typeof FORMAT_SIZES)[number]) ? String(size) : ''}
        onChange={(e) => onApply({ size: Number(e.target.value) })}
        aria-label="Tamaño de lo seleccionado"
        title={'Tamaño respecto al resto de la letra' + hint}
      >
        {!FORMAT_SIZES.includes(size as (typeof FORMAT_SIZES)[number]) && <option value="">{pct(size)}</option>}
        {FORMAT_SIZES.map((s) => <option key={s} value={String(s)}>{pct(s)}</option>)}
      </select>
      <button className="fmt-bigger" disabled={!enabled} onClick={() => step(1)} title={'Más grande' + hint} aria-label="Más grande">A+</button>
      <span className="tool-sep" />
      <span className="fmt-colors" role="group" aria-label="Color">
        {COLORS.map((x) => (
          <button
            key={x.c}
            className={'fmt-sw' + (style?.color === x.c ? ' on' : '')}
            style={{ background: x.c }}
            disabled={!enabled}
            onClick={() => onApply({ color: x.c === '#ffffff' ? null : x.c })}
            title={x.name + hint}
            aria-label={`Color ${x.name}`}
          />
        ))}
        <label className={'fmt-pick' + (enabled ? '' : ' off')} title={'Otro color' + hint}>
          <input type="color" disabled={!enabled} value={style?.color ?? '#ffffff'} onChange={(e) => onApply({ color: e.target.value })} aria-label="Otro color" />
        </label>
      </span>
      <span className="tool-sep" />
      <button className="fmt-clear" disabled={!enabled} onClick={() => onApply('clear')} title={'Quitar el formato de lo seleccionado' + hint} aria-label="Quitar formato">
        <RemoveFormatting size={14} />
      </button>
    </div>
  )
}

type Drag = { kind: 'move' | 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw'; x: number; y: number; start: SlideBox }
const HANDLES: Drag['kind'][] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']

/**
 * Marco del cuadro del texto encima de la vista previa. Sin cuadro propio se enseña donde está ahora el texto
 * (se mide en la propia vista previa) y al moverlo se crea el de esa diapositiva.
 */
export function BoxEditor({ host, box, slideKey, onChange }: { host: RefObject<HTMLDivElement | null>; box: SlideBox | undefined; slideKey: string; onChange: (b: SlideBox) => void }): JSX.Element | null {
  const [rect, setRect] = useState<{ l: number; t: number; w: number; h: number } | null>(null)
  const [auto, setAuto] = useState<SlideBox | null>(null)
  const [live, setLive] = useState<SlideBox | null>(null)
  const drag = useRef<Drag | null>(null)

  // dónde está la vista previa dentro de su hueco (el lienzo ocupa el elemento .sv entero)
  useLayoutEffect(() => {
    const h = host.current
    if (!h) return
    const measure = (): void => {
      const sv = h.querySelector<HTMLElement>(':scope > .sv')
      if (!sv) return setRect(null)
      const a = h.getBoundingClientRect()
      const b = sv.getBoundingClientRect()
      setRect({ l: b.left - a.left, t: b.top - a.top, w: b.width, h: b.height })
      // sin cuadro propio: el área del texto tal como se ve ahora
      const area = sv.querySelector<HTMLElement>('.sv-fade:last-child .sv-area') ?? sv.querySelector<HTMLElement>('.sv-area')
      if (area && b.width > 0 && b.height > 0) {
        const r = area.getBoundingClientRect()
        setAuto(clampBox({ x: ((r.left - b.left) / b.width) * 100, y: ((r.top - b.top) / b.height) * 100, w: (r.width / b.width) * 100, h: (r.height / b.height) * 100 }))
      }
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(h)
    // al cambiar de diapositiva o de estilo el área cambia: se vuelve a medir tras pintar
    const raf = requestAnimationFrame(measure)
    return () => {
      ro.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [host, slideKey, box])

  useEffect(() => setLive(null), [slideKey])

  if (!rect) return null
  const b = live ?? box ?? auto
  if (!b) return null

  const down = (kind: Drag['kind']) => (e: React.PointerEvent): void => {
    e.preventDefault()
    e.stopPropagation()
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    drag.current = { kind, x: e.clientX, y: e.clientY, start: b }
  }
  const move = (e: React.PointerEvent): void => {
    const d = drag.current
    if (!d) return
    const dx = ((e.clientX - d.x) / rect.w) * 100
    const dy = ((e.clientY - d.y) / rect.h) * 100
    const s = d.start
    let { x, y, w, h } = s
    if (d.kind === 'move') {
      x += dx
      y += dy
      // se pega al centro horizontal (como en los programas de diseño)
      if (Math.abs(x + w / 2 - 50) < 1.2) x = 50 - w / 2
    } else {
      if (d.kind.includes('e')) w = s.w + dx
      if (d.kind.includes('s')) h = s.h + dy
      if (d.kind.includes('w')) {
        w = s.w - dx
        x = s.x + dx
      }
      if (d.kind.includes('n')) {
        h = s.h - dy
        y = s.y + dy
      }
      if (w < 5) {
        if (d.kind.includes('w')) x -= 5 - w
        w = 5
      }
      if (h < 5) {
        if (d.kind.includes('n')) y -= 5 - h
        h = 5
      }
    }
    setLive(clampBox({ x, y, w, h }))
  }
  const up = (): void => {
    if (!drag.current) return
    drag.current = null
    if (live) onChange(live)
    setLive(null)
  }

  return (
    <div className="se-boxlayer" style={{ left: rect.l, top: rect.t, width: rect.w, height: rect.h }}>
      <div
        className={'se-box' + (box ? ' own' : '') + (live ? ' dragging' : '')}
        style={{ left: `${b.x}%`, top: `${b.y}%`, width: `${b.w}%`, height: `${b.h}%` }}
        onPointerDown={down('move')}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        title="Arrastra para mover el texto; tira de las esquinas para cambiar el tamaño del cuadro"
        role="group"
        aria-label="Cuadro del texto"
      >
        {HANDLES.map((k) => (
          <span key={k} className={'se-h se-h-' + k} onPointerDown={down(k)} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
        ))}
      </div>
    </div>
  )
}
