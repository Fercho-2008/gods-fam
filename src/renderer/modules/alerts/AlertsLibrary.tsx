import { useEffect, useMemo, useRef, useState } from 'react'
import { BellOff, BellRing, Copy, Plus, Save, Trash2 } from 'lucide-react'
import { DEFAULT_ALERT, alertDurationMs, type Alert, type AlertConfig, type AlertRun } from '@shared/overlay'
import { api } from '../../api'
import { SlideView } from '../../components/SlideView'
import { useApp } from '../../state/AppState'
import { ALERT_COLORS, alertConfig, alertsChanged, useAlerts } from '../../state/alerts'
import { projection, useProjection } from '../../state/projection'
import { listen } from '../../utils/events'
import './alerts.css'

type Draft = AlertConfig & { name: string; id?: string }

const blank = (): Draft => ({ ...DEFAULT_ALERT, name: '' })

/**
 * Pestaña Alertas: avisos que se ven ENCIMA de lo proyectado sin quitarlo
 * («Padres de Lucas, acudan a la guardería»). Se puede escribir una y mostrarla al momento, o guardarla para otra vez.
 */
export function AlertsLibrary(): JSX.Element {
  const { run, notify } = useApp()
  const alerts = useAlerts()
  const { alert: onAir, backgrounds } = useProjection()
  const [d, setD] = useState<Draft>(blank)
  const textRef = useRef<HTMLTextAreaElement>(null)
  const set = (p: Partial<Draft>): void => setD((x) => ({ ...x, ...p }))

  useEffect(() => listen('focus-alert', () => textRef.current?.focus()), [])
  useEffect(() => textRef.current?.focus(), [])

  const pick = (a: Alert): void => setD({ ...alertConfig(a), name: a.name, id: a.id })
  const saved = d.id ? alerts.find((a) => a.id === d.id) : undefined
  const dirty = !saved || JSON.stringify({ ...alertConfig(saved), name: saved.name }) !== JSON.stringify({ ...alertConfig(d), name: d.name })

  const show = (): void => {
    if (!d.text.trim()) {
      notify('Escribe el texto de la alerta', 'error')
      textRef.current?.focus()
      return
    }
    projection.showAlert(alertConfig({ ...d, text: d.text.trim() }))
  }
  const save = (): void => {
    const name = d.name.trim() || d.text.trim().slice(0, 40)
    void run(async () => {
      const a = await api('alerts:save', { ...alertConfig({ ...d, text: d.text.trim() }), name }, d.id)
      setD({ ...alertConfig(a), name: a.name, id: a.id })
      alertsChanged()
    }, 'Alerta guardada')
  }
  const duplicate = (): void => setD({ ...d, id: undefined, name: d.name ? `${d.name} (copia)` : '' })
  const remove = (): void => {
    if (!d.id || !confirm(`¿Quitar la alerta guardada «${d.name}»?`)) return
    const rid = d.id
    void run(async () => {
      await api('alerts:remove', rid)
      setD(blank())
      alertsChanged()
    }, 'Alerta quitada')
  }

  // vista previa: la alerta pasa una y otra vez mientras se edita
  const preview = useMemo<AlertRun | null>(
    () => (d.text.trim() ? { ...alertConfig(d), text: d.text.trim(), repeat: 999, run: JSON.stringify(alertConfig(d)), startedAt: Date.now() } : null),
    [d]
  )
  const secs = Math.round(alertDurationMs({ ...d, text: d.text || ' ' }) / 1000)

  return (
    <div className="al">
      <div className="lib-tools">
        <button onClick={() => setD(blank())} title="Empezar una alerta en blanco"><Plus size={15} /> Nueva</button>
        <button onClick={save} disabled={!d.text.trim() || !dirty} title="Guardar para usarla otra vez"><Save size={15} /> Guardar</button>
        <button onClick={duplicate} disabled={!d.id}><Copy size={15} /> Duplicar</button>
        <button onClick={remove} disabled={!d.id}><Trash2 size={15} /> Quitar</button>
        <span className="spacer" />
        {onAir && (
          <span className="al-onair" title={onAir.text}>
            <BellRing size={14} /> En pantalla: {onAir.text}
          </span>
        )}
        <button className="al-hide" disabled={!onAir} onClick={() => projection.clearAlert()} title="Quita la alerta de la pantalla ahora"><BellOff size={15} /> Quitar de la pantalla</button>
        <button className="go-live al-show" disabled={!d.text.trim()} onClick={show} title="La pone encima de lo que se está proyectando"><BellRing size={15} /> Mostrar en pantalla</button>
      </div>
      <div className="al-body">
        <div className="al-list" role="listbox" aria-label="Alertas guardadas">
          <div className="al-list-h">Guardadas</div>
          {alerts.length === 0 && <p className="al-empty">Las alertas que guardes aparecerán aquí para mostrarlas con un clic.</p>}
          {alerts.map((a) => (
            <div
              key={a.id}
              role="option"
              aria-selected={a.id === d.id}
              tabIndex={0}
              className={'al-row' + (a.id === d.id ? ' sel' : '')}
              onClick={() => pick(a)}
              onDoubleClick={() => projection.showAlert(alertConfig(a))}
              onKeyDown={(e) => e.key === 'Enter' && projection.showAlert(alertConfig(a))}
              title="Clic: editar · Doble clic: mostrar en pantalla"
            >
              <span className="al-sw" style={{ background: a.bg, color: a.color }}>A</span>
              <span className="al-tx">
                <b>{a.name}</b>
                <small>{a.text}</small>
              </span>
            </div>
          ))}
        </div>
        <div className="al-ed feed-form">
          <div className="field">
            <label htmlFor="al-text">Texto que se verá</label>
            <textarea id="al-text" ref={textRef} rows={2} maxLength={300} value={d.text} placeholder="Ej.: Padres de Lucas, acudan a la guardería" onChange={(e) => set({ text: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && e.ctrlKey && show()} />
          </div>
          <div className="al-grid">
            <span className="al-l">Forma</span>
            <div className="seg">
              <button className={d.mode === 'scroll' ? 'on' : ''} onClick={() => set({ mode: 'scroll' })}>Pasa por la pantalla</button>
              <button className={d.mode === 'fixed' ? 'on' : ''} onClick={() => set({ mode: 'fixed' })}>Franja fija</button>
            </div>
            <span className="al-l">Posición</span>
            <div className="seg">
              <button className={d.pos === 'bottom' ? 'on' : ''} onClick={() => set({ pos: 'bottom' })}>Abajo</button>
              <button className={d.pos === 'top' ? 'on' : ''} onClick={() => set({ pos: 'top' })}>Arriba</button>
            </div>
            <span className="al-l">Tamaño</span>
            <div className="seg">
              {(['small', 'medium', 'large'] as const).map((s) => (
                <button key={s} className={d.size === s ? 'on' : ''} onClick={() => set({ size: s })}>{s === 'small' ? 'Pequeña' : s === 'medium' ? 'Mediana' : 'Grande'}</button>
              ))}
            </div>
            {d.mode === 'scroll' ? (
              <>
                <label className="al-l" htmlFor="al-rep">Veces que pasa</label>
                <span className="row">
                  <input id="al-rep" className="tm-num" type="number" min={1} max={20} value={d.repeat} onChange={(e) => set({ repeat: Math.max(1, Math.min(20, Number(e.target.value) || 1)) })} />
                  <span className="muted">unos {secs} s en total</span>
                </span>
              </>
            ) : (
              <>
                <label className="al-l" htmlFor="al-sec">Segundos</label>
                <span className="row">
                  <input id="al-sec" className="tm-num" type="number" min={3} max={600} value={d.seconds} onChange={(e) => set({ seconds: Math.max(3, Math.min(600, Number(e.target.value) || 3)) })} />
                  <span className="muted">luego se quita sola</span>
                </span>
              </>
            )}
            <span className="al-l">Colores</span>
            <span className="row al-colors">
              {ALERT_COLORS.map((c) => (
                <button key={c.bg} className={'al-col' + (d.bg === c.bg && d.color === c.color ? ' on' : '')} style={{ background: c.bg, color: c.color }} title={c.label} onClick={() => set({ bg: c.bg, color: c.color })}>A</button>
              ))}
              <label className="al-pick" title="Color de fondo">Fondo <input type="color" value={d.bg} onChange={(e) => set({ bg: e.target.value })} /></label>
              <label className="al-pick" title="Color de la letra">Letra <input type="color" value={d.color} onChange={(e) => set({ color: e.target.value })} /></label>
            </span>
            <label className="al-l" htmlFor="al-name">Nombre</label>
            <input id="al-name" maxLength={200} value={d.name} placeholder="Para encontrarla en la lista (opcional)" onChange={(e) => set({ name: e.target.value })} />
          </div>
        </div>
        <div className="al-prev">
          <div className="al-fit">
            <div className="al-screen">
              <SlideView presentation={null} index={0} mode="clear" backgrounds={backgrounds} alert={preview} />
              {!preview && <span className="al-hint">Escribe un texto para verlo aquí</span>}
            </div>
          </div>
          <span className="muted">Vista previa: así se verá encima de lo que esté en pantalla.</span>
        </div>
      </div>
    </div>
  )
}
