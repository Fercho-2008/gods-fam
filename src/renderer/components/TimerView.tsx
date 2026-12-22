/**
 * Dibujo de un temporizador (todos los estilos), en un SVG de 1920 × 1080 que se escala solo.
 * Ligero a propósito (PC de la iglesia modesto): se redibuja una vez por segundo con un único reloj compartido,
 * y lo que se mueve entre segundo y segundo (anillo, barra, agujas) lo hace el navegador con una transición CSS.
 */
import { memo, useEffect, useState, type CSSProperties } from 'react'
import { timerValue, type TimerValue } from '@shared/timer'
import type { TimerConfig, TimerRun } from '@shared/types'
import './timerview.css'

// ---------- un solo reloj por ventana, alineado con el cambio de segundo ----------
const listeners = new Set<(t: number) => void>()
let ticker: ReturnType<typeof setTimeout> | null = null
function schedule(): void {
  ticker = setTimeout(() => {
    const t = Date.now()
    listeners.forEach((f) => f(t))
    if (listeners.size) schedule()
    else ticker = null
  }, 1000 - (Date.now() % 1000) + 5)
}
function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!active) return
    listeners.add(setNow)
    if (!ticker) schedule()
    setNow(Date.now())
    return () => {
      listeners.delete(setNow)
    }
  }, [active])
  return now
}

const W = 1920
const H = 1080
const CX = W / 2
const CY = H / 2

interface Props {
  cfg: TimerConfig
  /** Marcha en directo; null = quieto (Preparado, miniaturas). */
  run: TimerRun | null
  /** Miniatura: sin animaciones ni reloj. */
  still?: boolean
}

export const TimerView = memo(function TimerView({ cfg, run, still }: Props): JSX.Element {
  // el reloj (hora actual) se mueve también en Preparado; lo demás solo en directo
  const ticking = !still && (!!run || cfg.kind === 'clock')
  const now = useNow(ticking)
  const v = timerValue(cfg, run, now)
  const anim = still ? 'none' : cfg.anim
  const cls = `tv tv-${cfg.style} anim-${anim}` + (v.final ? ' final' : '') + (v.over ? ' over' : '') + (run?.pausedAt ? ' paused' : '')
  const vars = { '--tv-c': cfg.color, '--tv-t': cfg.textColor, fontFamily: `'${cfg.font}', Tahoma, Arial, sans-serif` } as CSSProperties
  return (
    <svg className={cls} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" style={vars} aria-label={v.endText ?? v.digits}>
      <Graphic cfg={cfg} v={v} />
    </svg>
  )
})

function Graphic({ cfg, v }: { cfg: TimerConfig; v: TimerValue }): JSX.Element {
  switch (cfg.style) {
    case 'ring':
      return <Ring cfg={cfg} v={v} />
    case 'dial':
      return <Dial cfg={cfg} v={v} />
    case 'bar':
      return <Bar cfg={cfg} v={v} />
    case 'flip':
      return <Flip cfg={cfg} v={v} />
    case 'led':
      return <Led cfg={cfg} v={v} />
    case 'dots':
      return <Dots cfg={cfg} v={v} />
    default:
      return <Simple cfg={cfg} v={v} />
  }
}

/** Texto de arriba («Empezamos en»). */
function Title({ cfg, y, size }: { cfg: TimerConfig; y: number; size: number }): JSX.Element | null {
  if (!cfg.title.trim()) return null
  return <text className="tv-title" x={CX} y={y} fontSize={size} textAnchor="middle">{cfg.title}</text>
}

/**
 * Las cifras, cada carácter en su casilla (así no bailan al cambiar de 9 a 1) y con su propia clave
 * para que la animación «deslizar» solo mueva la cifra que cambia.
 */
function Digits({ text, y, size, className = 'tv-digits' }: { text: string; y: number; size: number; className?: string }): JSX.Element {
  const cell = size * 0.6
  const narrow = size * 0.32
  const widths = [...text].map((ch) => (ch === ':' ? narrow : ch === '-' ? size * 0.42 : cell))
  const total = widths.reduce((a, b) => a + b, 0)
  let x = CX - total / 2
  return (
    <g className={className} fontSize={size}>
      {[...text].map((ch, i) => {
        const cx = x + widths[i] / 2
        x += widths[i]
        return (
          <text key={`${i}-${ch}`} className={ch === ':' ? 'tv-colon' : 'tv-ch'} x={cx} y={y} textAnchor="middle">
            {ch}
          </text>
        )
      })}
    </g>
  )
}

/** Cifras o texto final (el texto se encoge si es largo). */
function Main({ v, y, size }: { v: TimerValue; y: number; size: number }): JSX.Element {
  if (v.endText) {
    const s = Math.min(size * 0.62, (W * 0.84) / Math.max(4, v.endText.length * 0.55))
    return <text className="tv-end" x={CX} y={y - size * 0.1} fontSize={s} textAnchor="middle">{v.endText}</text>
  }
  return <Digits text={v.digits} y={y} size={size} />
}

function Simple({ cfg, v }: { cfg: TimerConfig; v: TimerValue }): JSX.Element {
  return (
    <>
      <Title cfg={cfg} y={360} size={78} />
      <Main v={v} y={cfg.title.trim() ? 690 : 650} size={340} />
    </>
  )
}

function Ring({ cfg, v }: { cfg: TimerConfig; v: TimerValue }): JSX.Element {
  const r = 390
  const len = 2 * Math.PI * r
  return (
    <>
      <circle className="tv-track" cx={CX} cy={CY} r={r} strokeWidth={30} />
      <circle className="tv-arc" cx={CX} cy={CY} r={r} strokeWidth={30} strokeDasharray={len} strokeDashoffset={len * (1 - v.progress)} transform={`rotate(-90 ${CX} ${CY})`} />
      <Title cfg={cfg} y={CY - 150} size={54} />
      <Main v={v} y={CY + 80} size={v.digits.length > 5 ? 170 : 220} />
    </>
  )
}

/** Esfera de reloj: agujas en el reloj; en las cuentas atrás, un sector de color con lo que queda (como un reloj de cocina). */
function Dial({ cfg, v }: { cfg: TimerConfig; v: TimerValue }): JSX.Element {
  const r = 400
  const ticks = Array.from({ length: 60 }, (_, i) => {
    const a = (i / 60) * Math.PI * 2
    const big = i % 5 === 0
    const r1 = r - (big ? 52 : 24)
    return <line key={i} className={big ? 'tv-tick big' : 'tv-tick'} x1={CX + Math.sin(a) * r1} y1={CY - Math.cos(a) * r1} x2={CX + Math.sin(a) * (r - 8)} y2={CY - Math.cos(a) * (r - 8)} />
  })
  const isClock = cfg.kind === 'clock'
  const hand = (deg: number, len: number, w: number, cls: string): JSX.Element => (
    <line className={cls} x1={CX} y1={CY + len * 0.14} x2={CX} y2={CY - len} strokeWidth={w} style={{ transform: `rotate(${deg}deg)`, transformOrigin: `${CX}px ${CY}px` }} />
  )
  return (
    <>
      <circle className="tv-face" cx={CX} cy={CY} r={r + 16} />
      {!isClock && cfg.kind !== 'countup' && <path className="tv-sector" d={sector(CX, CY, r - 60, v.progress)} />}
      {ticks}
      {isClock ? (
        <>
          {hand(((v.h % 12) + v.m / 60) * 30, 210, 22, 'tv-hand')}
          {hand((v.m + v.s / 60) * 6, 310, 14, 'tv-hand')}
          {cfg.showSeconds && hand(v.s * 6, 340, 5, 'tv-hand sec')}
        </>
      ) : (
        hand(cfg.kind === 'countup' ? v.progress * 360 : -v.progress * 360, 330, 12, 'tv-hand sec')
      )}
      <circle className="tv-pin" cx={CX} cy={CY} r={20} />
      {!isClock && (
        <g className="tv-dial-read">
          <rect x={CX - 190} y={CY + 150} width={380} height={120} rx={14} />
          {v.endText ? <text className="tv-end" x={CX} y={CY + 230} fontSize={52} textAnchor="middle">{v.endText}</text> : <Digits text={v.digits} y={CY + 245} size={100} />}
        </g>
      )}
    </>
  )
}

function sector(cx: number, cy: number, r: number, p: number): string {
  if (p <= 0) return ''
  if (p >= 0.9999) return `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r} Z`
  // desde las 12 en sentido contrario a las agujas: lo que queda
  const a = -p * Math.PI * 2
  const x = cx + Math.sin(a) * r
  const y = cy - Math.cos(a) * r
  return `M ${cx} ${cy} L ${cx} ${cy - r} A ${r} ${r} 0 ${p > 0.5 ? 1 : 0} 0 ${x} ${y} Z`
}

function Bar({ cfg, v }: { cfg: TimerConfig; v: TimerValue }): JSX.Element {
  const bw = 1340
  const x = CX - bw / 2
  return (
    <>
      <Title cfg={cfg} y={330} size={70} />
      <Main v={v} y={640} size={300} />
      <rect className="tv-track-fill" x={x} y={760} width={bw} height={28} rx={14} />
      <rect className="tv-bar" x={x} y={760} width={bw} height={28} rx={14} style={{ transform: `scaleX(${v.progress})`, transformOrigin: `${x}px 0` }} />
    </>
  )
}

/** Tarjetas oscuras, una por cifra. */
function Flip({ cfg, v }: { cfg: TimerConfig; v: TimerValue }): JSX.Element {
  if (v.endText) return <Simple cfg={cfg} v={v} />
  const chars = [...v.digits]
  const cw = chars.length > 5 ? 190 : 240
  const chh = cw * 1.4
  const gap = 22
  const colon = 70
  const total = chars.reduce((a, c) => a + (c === ':' ? colon : c === '-' ? colon : cw + gap), 0) - gap
  let x = CX - total / 2
  const top = CY - chh / 2 + (cfg.title.trim() ? 60 : 0)
  return (
    <>
      <Title cfg={cfg} y={top - 70} size={66} />
      {chars.map((ch, i) => {
        if (ch === ':' || ch === '-') {
          const cx = x + colon / 2 - gap / 2
          x += colon
          return ch === ':' ? (
            <g key={i} className="tv-colon">
              <circle cx={cx} cy={top + chh * 0.36} r={14} />
              <circle cx={cx} cy={top + chh * 0.64} r={14} />
            </g>
          ) : (
            <rect key={i} className="tv-colon" x={cx - 26} y={top + chh / 2 - 9} width={52} height={18} rx={9} />
          )
        }
        const x0 = x
        x += cw + gap
        return (
          <g key={`${i}-${ch}`} className="tv-card">
            <rect x={x0} y={top} width={cw} height={chh} rx={22} />
            <text x={x0 + cw / 2} y={top + chh * 0.73} fontSize={cw * 1.05} textAnchor="middle">{ch}</text>
            <line x1={x0} y1={top + chh / 2} x2={x0 + cw} y2={top + chh / 2} />
          </g>
        )
      })}
    </>
  )
}

/** Marcador digital: «8» apagados detrás y las cifras encendidas con brillo. */
function Led({ cfg, v }: { cfg: TimerConfig; v: TimerValue }): JSX.Element {
  const size = v.digits.length > 5 ? 260 : 330
  const y = cfg.title.trim() ? 680 : 640
  return (
    <>
      <Title cfg={cfg} y={340} size={70} />
      {v.endText ? (
        <Main v={v} y={y} size={size} />
      ) : (
        <>
          <Digits text={v.digits.replace(/\d/g, '8')} y={y} size={size} className="tv-digits tv-ghost" />
          <Digits text={v.digits} y={y} size={size} className="tv-digits tv-lit" />
        </>
      )}
    </>
  )
}

/** Sesenta puntos en círculo que se van apagando (cuenta atrás) o encendiendo (segundos). */
function Dots({ cfg, v }: { cfg: TimerConfig; v: TimerValue }): JSX.Element {
  const r = 400
  const on = Math.round(v.progress * 60)
  return (
    <>
      {Array.from({ length: 60 }, (_, i) => {
        const a = (i / 60) * Math.PI * 2
        return <circle key={i} className={i < on ? 'tv-dot on' : 'tv-dot'} cx={CX + Math.sin(a) * r} cy={CY - Math.cos(a) * r} r={i % 5 === 0 ? 17 : 12} />
      })}
      <Title cfg={cfg} y={CY - 150} size={54} />
      <Main v={v} y={CY + 80} size={v.digits.length > 5 ? 170 : 220} />
    </>
  )
}
