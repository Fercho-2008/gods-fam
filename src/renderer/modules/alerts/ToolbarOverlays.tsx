/**
 * Botones «Alertas» y «Reloj» de la barra. Los dos ponen algo ENCIMA de lo proyectado sin quitarlo.
 * Alertas: desplegable con las guardadas (un clic = en pantalla), escribir una nueva y quitar la actual.
 * Reloj: clic en el botón = encender/apagar; la flecha abre las opciones (hora o cuenta atrás, esquina, tamaño).
 */
import { useRef, useState } from 'react'
import { Bell, BellOff, ChevronDown, Clock, PenLine } from 'lucide-react'
import { clockText, type ClockConfig } from '@shared/overlay'
import { useApp } from '../../state/AppState'
import { alertConfig, useAlerts } from '../../state/alerts'
import { projection, useProjection } from '../../state/projection'
import { emit } from '../../utils/events'
import { Popover } from '../media/MediaTile'
import './toolbar-overlays.css'

const ic = { size: 24, strokeWidth: 1.9 }

export function AlertButton(): JSX.Element {
  const { setLibraryTab } = useApp()
  const { alert } = useProjection()
  const alerts = useAlerts()
  const [open, setOpen] = useState(false)
  const btn = useRef<HTMLButtonElement>(null)
  const write = (): void => {
    setOpen(false)
    setLibraryTab('alerts')
    setTimeout(() => emit('focus-alert'), 50)
  }
  return (
    <div className="ovpick">
      <button
        ref={btn}
        className={'tb-btn tb-alert' + (alert ? ' active' : '') + (open ? ' open' : '')}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        title={alert ? `En pantalla: ${alert.text}` : 'Mostrar un aviso encima de lo que se proyecta'}
      >
        <Bell {...ic} />
        <span>Alertas <ChevronDown size={11} /></span>
      </button>
      <Popover open={open} onClose={() => setOpen(false)} anchor={btn} className="ovpop">
        {alert && (
          <button className="ovpop-now" onClick={() => { projection.clearAlert(); setOpen(false) }}>
            <BellOff size={16} />
            <span><b>Quitar de la pantalla</b><small>{alert.text}</small></span>
          </button>
        )}
        <div className="ovpop-h">Alertas guardadas</div>
        <div className="ovpop-list">
          {alerts.length === 0 && <p className="ovpop-empty">Todavía no hay ninguna. Escribe una y guárdala para tenerla aquí.</p>}
          {alerts.map((a) => (
            <button key={a.id} className="ovpop-item" onClick={() => { projection.showAlert(alertConfig(a)); setOpen(false) }} title={a.text}>
              <span className="al-sw" style={{ background: a.bg, color: a.color }}>A</span>
              <span><b>{a.name}</b><small>{a.text}</small></span>
            </button>
          ))}
        </div>
        <button className="ovpop-foot" onClick={write}><PenLine size={15} /> Escribir una alerta…</button>
      </Popover>
    </div>
  )
}

const POS: { id: ClockConfig['pos']; label: string }[] = [
  { id: 'tl', label: 'Arriba a la izquierda' },
  { id: 'tr', label: 'Arriba a la derecha' },
  { id: 'bl', label: 'Abajo a la izquierda' },
  { id: 'br', label: 'Abajo a la derecha' }
]

export function ClockButton(): JSX.Element {
  const { settings, updateSettings } = useApp()
  const { clock } = useProjection()
  const [open, setOpen] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)
  const cfg: ClockConfig = settings?.clock ?? { kind: 'time', until: '11:00', pos: 'br', size: 'medium', seconds: false }
  const on = !!clock
  const change = (p: Partial<ClockConfig>): void => {
    const next = { ...cfg, ...p }
    if (on) projection.setClock(next)
    void updateSettings({ clock: next })
  }
  return (
    <div className="ovpick tb-split" ref={wrap}>
      <button className={'tb-btn tb-clock' + (on ? ' active' : '')} onClick={() => projection.setClock(on ? null : cfg)} title={on ? 'Quitar el reloj de la pantalla' : 'Poner un reloj en una esquina de la pantalla, encima de todo'}>
        <Clock {...ic} />
        Reloj
      </button>
      <button className={'tb-caret' + (open ? ' open' : '')} onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label="Opciones del reloj" title="Opciones del reloj">
        <ChevronDown size={12} />
      </button>
      <Popover open={open} onClose={() => setOpen(false)} anchor={wrap} className="ovpop clockpop">
        <label className="row chk ovpop-on">
          <input type="checkbox" checked={on} onChange={(e) => projection.setClock(e.target.checked ? cfg : null)} /> Mostrar el reloj en la pantalla
        </label>
        <div className="ck-grid">
          <span className="al-l">Muestra</span>
          <div className="seg">
            <button className={cfg.kind === 'time' ? 'on' : ''} onClick={() => change({ kind: 'time' })}>La hora</button>
            <button className={cfg.kind === 'until' ? 'on' : ''} onClick={() => change({ kind: 'until' })}>Cuenta atrás</button>
          </div>
          {cfg.kind === 'until' && (
            <>
              <label className="al-l" htmlFor="ck-until">Hasta las</label>
              <span className="row">
                <input id="ck-until" type="time" value={cfg.until} onChange={(e) => /^\d\d:\d\d$/.test(e.target.value) && change({ until: e.target.value })} />
                <span className="muted">p. ej. el inicio del culto</span>
              </span>
            </>
          )}
          <span className="al-l">Esquina</span>
          <div className="ck-screen" role="radiogroup" aria-label="Esquina">
            {POS.map((p) => (
              <button key={p.id} role="radio" aria-checked={cfg.pos === p.id} className={`ck-pos ${p.id}` + (cfg.pos === p.id ? ' on' : '')} title={p.label} onClick={() => change({ pos: p.id })}>
                {cfg.pos === p.id ? clockText({ ...cfg, seconds: false }) : ''}
              </button>
            ))}
          </div>
          <span className="al-l">Tamaño</span>
          <div className="seg">
            {(['small', 'medium', 'large'] as const).map((s) => (
              <button key={s} className={cfg.size === s ? 'on' : ''} onClick={() => change({ size: s })}>{s === 'small' ? 'Pequeño' : s === 'medium' ? 'Mediano' : 'Grande'}</button>
            ))}
          </div>
          <span />
          <label className="row chk"><input type="checkbox" checked={cfg.seconds} onChange={(e) => change({ seconds: e.target.checked })} disabled={cfg.kind === 'until'} /> Mostrar los segundos</label>
        </div>
      </Popover>
    </div>
  )
}
