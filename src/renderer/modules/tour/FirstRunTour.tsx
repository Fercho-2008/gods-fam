/**
 * Guía rápida del primer arranque (24-12-2026, petición del usuario): cuatro pasos para voluntarios nuevos
 * (el servicio, preparar, proyectar y Negro). Resalta cada parte de la ventana con un recuadro y una tarjeta al lado.
 * Sale una sola vez (ajuste ui.tourDone) y se puede repetir en Ayuda → Guía rápida. No cambia nada del culto.
 */
import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from 'react'
import { useApp } from '../../state/AppState'
import './tour.css'

interface Step {
  title: string
  text: string
  /** parte de la ventana que se resalta */
  target: () => Element | null
}

const STEPS: Step[] = [
  {
    title: 'El servicio del culto',
    text: 'Aquí está la lista de lo que se va a proyectar hoy, en orden. Para empezar uno nuevo use «Nuevo servicio»; para abrir uno anterior, Archivo → Abrir servicio. Arrastre canciones y versículos desde la biblioteca hasta aquí.',
    target: () => document.querySelector('[data-tour="service"]')
  },
  {
    title: 'Preparar antes de proyectar',
    text: 'Haga clic en una canción de la biblioteca o en un elemento del servicio: aparece en «Preparado». Ahí se revisa sin que la iglesia lo vea todavía.',
    target: () => document.querySelector('.panel-head.prep')?.closest('.panel') ?? null
  },
  {
    title: 'Proyectar',
    text: 'Pulse «Enviar a directo» (o la tecla Intro) y la diapositiva sale en la pantalla de la iglesia. Para pasar a la siguiente use las flechas del teclado o la barra espaciadora.',
    target: () => document.querySelector('.tb-golive')
  },
  {
    title: 'Si algo sale mal: Negro',
    text: '«Negro» (tecla B) deja la pantalla en negro al instante; vuelva a pulsarlo para volver. «Logo» pone el logotipo y «Limpiar» quita la letra dejando el fondo.',
    target: () => document.querySelector('.tb-black')
  }
]

let forced = false
const subs = new Set<() => void>()
/** Ayuda → Guía rápida: vuelve a enseñar la guía aunque ya se haya visto. */
export function openTour(): void {
  forced = true
  subs.forEach((f) => f())
}
const closeForced = (): void => {
  forced = false
  subs.forEach((f) => f())
}

export function FirstRunTour(): JSX.Element | null {
  const { ready, settings, updateSettings } = useApp()
  const again = useSyncExternalStore((f) => (subs.add(f), () => void subs.delete(f)), () => forced)
  const open = again || (ready && !!settings && settings.ui.tourDone === false)
  const [i, setI] = useState(0)
  const [rect, setRect] = useState<DOMRect | null>(null)

  useEffect(() => {
    if (open) setI(0)
  }, [open])

  // recuadro sobre la parte de la ventana de este paso (se recalcula si cambia el tamaño)
  useLayoutEffect(() => {
    if (!open) return
    // también cada poco: al arrancar, el servicio puede no estar pintado todavía
    let last = ''
    const measure = (): void => {
      const r = STEPS[i].target()?.getBoundingClientRect() ?? null
      const key = r ? `${r.left}|${r.top}|${r.width}|${r.height}` : ''
      if (key !== last) {
        last = key
        setRect(r)
      }
    }
    measure()
    const t = window.setInterval(measure, 300)
    window.addEventListener('resize', measure)
    return () => {
      clearInterval(t)
      window.removeEventListener('resize', measure)
    }
  }, [open, i])

  const finish = (): void => {
    closeForced()
    if (settings && !settings.ui.tourDone) void updateSettings({ ui: { tourDone: true } })
  }

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        finish()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, settings])

  if (!open) return null
  const s = STEPS[i]
  const last = i === STEPS.length - 1
  // tarjeta debajo del recuadro si está en la mitad de arriba; si no, encima
  const W = 360
  const card: React.CSSProperties = { width: W }
  if (rect) {
    card.left = Math.min(Math.max(8, rect.left + rect.width / 2 - W / 2), window.innerWidth - W - 8)
    if (rect.top + rect.height / 2 < window.innerHeight / 2) card.top = Math.min(rect.bottom + 12, window.innerHeight - 220)
    else card.bottom = Math.max(8, window.innerHeight - rect.top + 12)
  } else {
    Object.assign(card, { left: '50%', top: '40%', marginLeft: -W / 2 })
  }
  const pad = 4
  return (
    <div className="tour" role="dialog" aria-modal="true" aria-label="Guía rápida" data-modal-open>
      {rect ? (
        <div className="tour-spot" style={{ left: rect.left - pad, top: rect.top - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 }} />
      ) : (
        <div className="tour-dim" />
      )}
      <div className="tour-card" style={card}>
        <div className="tour-count">Paso {i + 1} de {STEPS.length}</div>
        <h3>{s.title}</h3>
        <p>{s.text}</p>
        {last && <p className="muted">Puede repetir esta guía cuando quiera en Ayuda → Guía rápida.</p>}
        <div className="tour-btns">
          <button className="ghost" onClick={finish}>Saltar guía</button>
          <span />
          {i > 0 && <button onClick={() => setI(i - 1)}>Anterior</button>}
          <button className="primary" autoFocus onClick={() => (last ? finish() : setI(i + 1))}>{last ? 'Empezar' : 'Siguiente'}</button>
        </div>
      </div>
    </div>
  )
}
