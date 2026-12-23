/**
 * GOD'S FAM MOTION: pinta el texto de una diapositiva con sus fragmentos animados.
 * El MISMO componente sirve a la ventana de proyección y a la vista previa del editor.
 *
 * Solo CSS ligero (transform y opacidad; el brillo usa un filtro corto): nada se mueve cuando no toca.
 * Sin `play` el texto sale normal (miniaturas, monitor, MOTION apagado). Las animaciones de entrada terminan
 * con el texto en su sitio y, si algo falla, se ve el texto completo (ver MotionGuard).
 */
import { Component, type CSSProperties, type ReactNode } from 'react'
import { plan, segments, type MotionConfig, type MotionMark, type Timing } from '@shared/motion'
import './motion.css'

type Vars = CSSProperties & Record<`--${string}`, string | number>

const DIR: Record<string, [number, number]> = { up: [0, 1], down: [0, -1], left: [1, 0], right: [-1, 0] }

/** Un fragmento animado, troceado en palabras (o letras) que se animan por separado. */
function Fragment({ m, t, play }: { m: MotionMark; t: Timing; play: boolean }): JSX.Element {
  const parts = m.text.split(/(\s+)/)
  const words = parts.filter((p) => p && !/^\s+$/.test(p)).length
  const iter = t.times === Infinity ? 'infinite' : String(t.times)
  const [dx, dy] = DIR[m.dir ?? 'up'] ?? [0, 1]
  let w = 0
  let c = 0
  const out: ReactNode[] = []
  parts.forEach((p, k) => {
    if (!p) return
    if (/^\s+$/.test(p)) {
      out.push(p)
      return
    }
    const i = w++
    // retraso de cada palabra según el efecto
    let d = t.at
    if (m.fx === 'words' || m.fx === 'reveal' || m.fx === 'shine') d = t.at + t.step * i
    if (m.fx === 'type' && m.by === 'word') d = t.at + t.step * i
    // el brillo cruza en la dirección contraria en las vueltas pares: siempre de izquierda a derecha
    const style: Vars = {
      '--d': `${Math.round(d)}ms`,
      '--t': `${t.each}ms`,
      '--n': iter,
      '--a': `${t.amount}px`,
      '--s': t.amount,
      '--x': `${dx * t.amount}px`,
      '--y': `${dy * t.amount}px`
    }
    if (m.fx === 'type' && m.by !== 'word') {
      // máquina de escribir por letras: cada letra aparece a su tiempo
      out.push(
        <span key={k} className="mo-w">
          {[...p].map((ch, j) => {
            const at = t.at + t.step * c++
            return (
              <span key={j} className="mo-c" style={{ '--d': `${Math.round(at)}ms` } as Vars}>
                {ch}
              </span>
            )
          })}
        </span>
      )
      return
    }
    out.push(
      <span key={k} className="mo-w" style={style}>
        {p}
      </span>
    )
  })
  return (
    <span className={`mo mo-${m.fx}${m.fx === 'reveal' ? ' mo-r-' + (m.dir ?? 'right') : ''}${play ? ' play' : ''}`} data-words={words}>
      {out}
    </span>
  )
}

export function MotionText({ text, marks, play, cfg }: { text: string; marks: MotionMark[]; play: boolean; cfg: Pick<MotionConfig, 'loop' | 'max'> }): JSX.Element {
  const segs = segments(text, marks)
  const timing = plan(segs.flatMap((s) => (s.mark ? [s.mark] : [])), cfg)
  let n = 0
  return (
    <>
      {segs.map((s, i) => (s.mark ? <Fragment key={i} m={s.mark} t={timing[n++]} play={play} /> : s.text))}
    </>
  )
}

/** Si el motor de animaciones falla, se ve el texto normal: el culto sigue. */
export class MotionGuard extends Component<{ text: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true }
  }
  componentDidCatch(e: unknown): void {
    console.warn('MOTION: se muestra el texto sin animar', e)
  }
  render(): ReactNode {
    return this.state.failed ? this.props.text : this.props.children
  }
}
