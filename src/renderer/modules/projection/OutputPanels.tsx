import { ChevronLeft, ChevronRight, MonitorOff, Pause, Play, RotateCcw, Square, SquareDashed, Volume2 } from 'lucide-react'
import logo from '../../assets/logo-256.png'
import { useApp } from '../../state/AppState'

/**
 * Paneles Preparado / En directo.
 * Por ahora: estructura y selección. Las diapositivas y la salida real llegan con la proyección (Fase 1 del máster).
 */
export function PreviewPanel(): JSX.Element {
  const { service, selectedItemId } = useApp()
  const item = service?.items.find((i) => i.id === selectedItemId)
  return (
    <section className="panel">
      <div className="panel-head prep">
        <h2>Preparado</h2>
        <span className="sub">{item?.title ?? ''}</span>
      </div>
      <div className="monitor-wrap">
        <div className="monitor prep">
          <span className="badge">PREVIA</span>
          {item ? (
            <>
              <b style={{ color: 'var(--text)', fontSize: 15 }}>{item.title}</b>
              <span>Aquí verás sus diapositivas muy pronto.</span>
            </>
          ) : (
            <span>Selecciona un elemento del servicio o de la biblioteca</span>
          )}
        </div>
      </div>
      <div className="controls">
        <button className="go-live" disabled title="Llegará pronto, con la proyección">
          Enviar a directo <ChevronRight size={15} />
        </button>
      </div>
      <div className="next-slot">
        <span className="label">Diapositivas</span>
        <div className="box">Aquí aparecerán las diapositivas del elemento elegido</div>
      </div>
    </section>
  )
}

export function LivePanel(): JSX.Element {
  const p2 = 'Llegará pronto, con la proyección'
  const p3 = 'Llegará pronto, con los vídeos'
  return (
    <section className="panel">
      <div className="panel-head live">
        <h2>En directo</h2>
        <span className="spacer" />
        <span className="muted" style={{ fontSize: 11.5 }}>Proyección apagada</span>
      </div>
      <div className="monitor-wrap">
        <div className="monitor live">
          <span className="badge">LIVE</span>
          <img src={logo} alt="" draggable={false} />
          <span>Nada en pantalla</span>
        </div>
      </div>
      <div className="controls" aria-label="Controles de directo">
        <button className="icon" disabled title={`Anterior · ${p2}`}><ChevronLeft size={16} /></button>
        <button className="icon" disabled title={`Siguiente · ${p2}`}><ChevronRight size={16} /></button>
        <span className="sep" />
        <button disabled title={p2}><Square size={14} fill="currentColor" /> Negro</button>
        <button disabled title={p2}><SquareDashed size={14} /> Blanco</button>
        <button disabled title={p2}><MonitorOff size={14} /> Limpiar</button>
        <span className="sep" />
        <button className="icon" disabled title={`Reproducir · ${p3}`}><Play size={15} /></button>
        <button className="icon" disabled title={`Pausar · ${p3}`}><Pause size={15} /></button>
        <button className="icon" disabled title={`Detener · ${p3}`}><Square size={13} /></button>
        <button className="icon" disabled title={`Volver al principio · ${p3}`}><RotateCcw size={15} /></button>
        <Volume2 size={15} className="muted" style={{ marginLeft: 4 }} />
        <input type="range" disabled style={{ width: 80 }} aria-label="Volumen" />
      </div>
      <div className="next-slot">
        <span className="label">Siguiente</span>
        <div className="box">Aquí verás la diapositiva que viene después</div>
      </div>
    </section>
  )
}
