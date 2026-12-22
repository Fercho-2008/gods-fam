/**
 * Capa encima de lo proyectado: alerta (pasa de derecha a izquierda o franja fija) y reloj de esquina.
 * Se dibuja dentro del lienzo de 1920 px de SlideView, así se ve igual en la proyección y en el monitor En directo.
 * Solo se anima con transform/opacidad (lo hace la tarjeta gráfica: ligero en la GeForce 940M).
 */
import { useEffect, useState } from 'react'
import { ALERT_FONT, CLOCK_FONT, clockText, scrollPassSeconds, type AlertRun, type ClockConfig } from '@shared/overlay'
import './overlay.css'

export function OverlayLayer({ alert, clock }: { alert: AlertRun | null; clock: ClockConfig | null }): JSX.Element {
  // el reloj se aparta de la franja de la alerta si están en el mismo borde
  const band = alert ? Math.round(ALERT_FONT[alert.size] * 1.7) : 0
  const vars = { ['--ab' as string]: alert?.pos === 'bottom' ? `${band}px` : '0px', ['--at' as string]: alert?.pos === 'top' ? `${band}px` : '0px' }
  return (
    <div className="ov" style={vars} aria-hidden>
      {alert && <AlertBand key={alert.run} a={alert} />}
      {clock && <CornerClock c={clock} />}
    </div>
  )
}

function AlertBand({ a }: { a: AlertRun }): JSX.Element {
  const font = ALERT_FONT[a.size]
  // si la ventana se abre con la alerta ya empezada, se sincroniza con un retraso negativo
  const elapsed = Math.max(0, (Date.now() - a.startedAt) / 1000)
  return (
    <div className={`ov-alert ${a.pos} ${a.mode}`} style={{ background: a.bg, color: a.color, fontSize: font, height: Math.round(font * 1.7) }}>
      {a.mode === 'scroll' ? (
        <span
          className="ov-run"
          style={{ animationDuration: `${scrollPassSeconds(a)}s`, animationIterationCount: Math.max(1, a.repeat), animationDelay: `${-elapsed}s` }}
        >
          {a.text}
        </span>
      ) : (
        <span className="ov-fixed">{a.text}</span>
      )}
    </div>
  )
}

function CornerClock({ c }: { c: ClockConfig }): JSX.Element {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    // un único tic alineado con el cambio de segundo
    let t: ReturnType<typeof setTimeout>
    const tick = (): void => {
      setNow(new Date())
      t = setTimeout(tick, 1000 - (Date.now() % 1000) + 5)
    }
    t = setTimeout(tick, 1000 - (Date.now() % 1000) + 5)
    return () => clearTimeout(t)
  }, [])
  return (
    <div className={`ov-clock ${c.pos}`} style={{ fontSize: CLOCK_FONT[c.size] }}>
      {c.kind === 'until' && <span className="ov-clock-l">Empezamos en</span>}
      {clockText(c, now)}
    </div>
  )
}
