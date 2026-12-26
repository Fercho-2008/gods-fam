import { useEffect } from 'react'
import { AlertOctagon, AlertTriangle, CheckCircle2, Eye, EyeOff, Lightbulb, RefreshCw, ShieldCheck } from 'lucide-react'
import { CHECK_AREA_LABEL, checkItemKey, type CheckItem, type CheckLevel, type MonitorReading } from '@shared/check'
import { Dialog } from '../../components/Dialog'
import { useApp } from '../../state/AppState'
import { hideStartupNotice, runCheck, useCheck } from '../../state/check'

const LEVELS: { level: CheckLevel; title: string; empty: string; icon: JSX.Element }[] = [
  { level: 'error', title: 'Errores críticos', empty: 'Ninguno.', icon: <AlertOctagon size={16} /> },
  { level: 'warning', title: 'Advertencias', empty: 'Ninguna.', icon: <AlertTriangle size={16} /> },
  { level: 'tip', title: 'Recomendaciones', empty: 'Ninguna.', icon: <Lightbulb size={16} /> }
]

/** Informe de GOD'S FAM CHECK: qué pasa y cómo solucionarlo. No cambia nada por su cuenta. */
export function CheckDialog(): JSX.Element {
  const { setDialog, run, settings, updateSettings } = useApp()
  const hiddenList = settings?.check.hidden ?? []
  const hidden = new Set(hiddenList)
  const setHidden = (list: string[]): void => void updateSettings({ check: { hidden: list } })
  const hide = (i: CheckItem): void => setHidden([...hiddenList, checkItemKey(i)])
  const { report, running, monitor } = useCheck()
  const items = report?.items.filter((i) => !hidden.has(checkItemKey(i))) ?? []
  useEffect(() => {
    hideStartupNotice()
    // si no hay informe (o es el breve del arranque), se hace el completo
    if (!report || report.skipped.some((s) => s.startsWith('Cámaras: se prueban'))) void run(() => runCheck())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const count = (l: CheckLevel): number => items.filter((i) => i.level === l).length
  return (
    <Dialog
      title="Comprobación antes del culto"
      wide
      onClose={() => setDialog(null)}
      footer={
        <>
          <span className="muted ck-foot">La comprobación solo informa: no cambia ni borra nada.</span>
          <button onClick={() => void run(() => runCheck())} disabled={running}><RefreshCw size={14} className={running ? 'spin' : ''} /> Volver a comprobar</button>
          <button className="primary" onClick={() => setDialog(null)}>Cerrar</button>
        </>
      }
    >
      <div className="ck">
        <div className="ck-main">
          <div className="ck-hero">
            <div className="ck-brand">
              <span className={'ck-shield' + (running ? ' run' : '')}>
                {report && !running && !count('error') && !count('warning') ? <CheckCircle2 size={34} strokeWidth={2.2} /> : <ShieldCheck size={34} strokeWidth={2.2} />}
              </span>
              <div>
                <div className="ck-name">GOD'S FAM CHECK</div>
                <div className="ck-state">
                  {running ? 'Comprobando el servicio, la Biblia, los archivos, las pantallas y las cámaras…'
                    : !report ? ''
                    : !count('error') && !count('warning') ? 'Todo preparado para el culto'
                    : count('error') ? 'Hay que solucionar algo antes del culto'
                    : 'Se puede usar, pero revisa las advertencias'}
                </div>
                {report && !running && <div className="ck-when">Última comprobación: {new Date(report.ranAt).toLocaleTimeString('es-ES')}</div>}
              </div>
            </div>
            <div className="ck-counts">
              {LEVELS.map((L) => (
                <button key={L.level} className={`ck-count c-${L.level}${count(L.level) ? '' : ' zero'}`} onClick={() => document.getElementById(`ck-${L.level}`)?.scrollIntoView({ behavior: 'smooth' })}>
                  <b>{report ? count(L.level) : '–'}</b>
                  <span>{L.title}</span>
                </button>
              ))}
            </div>
          </div>
          {report &&
            LEVELS.map((L) => {
              const list = items.filter((i) => i.level === L.level)
              return (
                <section key={L.level} id={`ck-${L.level}`} className={`ck-sec ck-${L.level}`}>
                  <h3>{L.icon} {L.title} <span className="muted">({list.length})</span></h3>
                  {list.length ? list.map((i, k) => <Row key={k} i={i} onHide={() => hide(i)} />) : <p className="muted ck-none">{L.empty}</p>}
                </section>
              )
            })}
          {hiddenList.length > 0 && (
            <section className="ck-sec ck-hidden">
              <h3><EyeOff size={16} /> Avisos ocultos <span className="muted">({hiddenList.length})</span></h3>
              <p className="muted">No salen en el informe ni al abrir el programa. Pulse «Volver a mostrar» para que avisen otra vez.</p>
              {hiddenList.map((k) => (
                <div key={k} className="ck-hrow">
                  <span>{hiddenLabel(k)}</span>
                  <button className="ghost" onClick={() => setHidden(hiddenList.filter((x) => x !== k))}><Eye size={13} /> Volver a mostrar</button>
                </div>
              ))}
              {hiddenList.length > 1 && <button onClick={() => setHidden([])}><Eye size={14} /> Volver a mostrar todos</button>}
            </section>
          )}
          {!!report?.passed?.length && (
            <section className="ck-sec ck-ok">
              <h3>Comprobado y bien</h3>
              {report.passed.map((s) => <p key={s} className="muted">✓ {s}</p>)}
            </section>
          )}
          {!!report?.skipped.length && (
            <section className="ck-sec ck-skip">
              <h3>No se pudo comprobar</h3>
              {report.skipped.map((s) => <p key={s} className="muted">{s}</p>)}
            </section>
          )}
        </div>
        <Equipment r={monitor?.reading ?? null} />
      </div>
    </Dialog>
  )
}

const ALERT_NAMES: Record<string, string> = {
  cpuUse: 'Uso alto del procesador', cpuTemp: 'Temperatura alta del equipo', gpuUse: 'Uso alto de la tarjeta gráfica',
  gpuTemp: 'Temperatura alta de la tarjeta gráfica', lag: 'El programa responde con retraso', dropped: 'El vídeo pierde fotogramas', ram: 'Poca memoria RAM libre'
}
/** Nombre legible de un aviso oculto. */
function hiddenLabel(k: string): string {
  if (k.startsWith('alert:')) return ALERT_NAMES[k.slice(6)] ?? k.slice(6)
  const [area, ...rest] = k.slice(5).split('|')
  return `${CHECK_AREA_LABEL[area as CheckItem['area']] ?? area}: ${rest.join('|')}`
}

function Row({ i, onHide }: { i: CheckItem; onHide: () => void }): JSX.Element {
  return (
    <div className="ck-row">
      <span className="ck-area">{CHECK_AREA_LABEL[i.area]}</span>
      <div>
        <div className="ck-title">{i.title}</div>
        {i.detail && <div className="ck-detail">{i.detail}</div>}
        <div className="ck-fix"><b>Cómo solucionarlo:</b> {i.fix}</div>
      </div>
      <button className="ghost ck-hide" onClick={onHide} title="No volver a avisar de esto (se puede reactivar abajo, en «Avisos ocultos»)"><EyeOff size={13} /> Ocultar</button>
    </div>
  )
}

const na = <span className="muted">No disponible</span>
const pct = (v: number | null): JSX.Element | string => (v == null ? na : `${v} %`)
const deg = (v: number | null): JSX.Element | string => (v == null ? na : `${v} °C`)

/** Estado del equipo en directo: uso, temperatura y rendimiento real, por separado. */
function Equipment({ r }: { r: MonitorReading | null }): JSX.Element {
  const { settings } = useApp()
  const on = settings?.check.monitor
  return (
    <aside className="ck-eq">
      <h3>Estado del equipo</h3>
      {!on ? (
        <p className="muted">La vigilancia del equipo está desactivada (Ajustes → Comprobación).</p>
      ) : !r ? (
        <p className="muted">Midiendo… (empieza unos segundos después de abrir el programa)</p>
      ) : (
        <>
          <table className="ck-tab">
            <tbody>
              <tr className="ck-g"><td colSpan={2}>Uso</td></tr>
              <tr><td>Procesador</td><td>{pct(r.cpuUse)}</td></tr>
              <tr><td>Tarjeta gráfica</td><td>{pct(r.gpuUse)}</td></tr>
              <tr><td>Memoria RAM</td><td>{pct(r.ramUse)}</td></tr>
              <tr className="ck-g"><td colSpan={2}>Temperatura</td></tr>
              <tr><td>Equipo (placa)</td><td>{deg(r.cpuTemp)}</td></tr>
              <tr><td>Tarjeta gráfica</td><td>{deg(r.gpuTemp)}</td></tr>
              <tr className="ck-g"><td colSpan={2}>Rendimiento real</td></tr>
              <tr><td>Respuesta del programa</td><td>{r.lagMs == null ? na : r.lagMs < 100 ? 'Fluida' : `${r.lagMs} ms de retraso`}</td></tr>
              <tr><td>Vídeo proyectado</td><td>{r.droppedPct == null ? <span className="muted">Sin vídeo ahora</span> : r.droppedPct < 2 ? 'Fluido' : `${r.droppedPct} % de fotogramas perdidos`}</td></tr>
            </tbody>
          </table>
          {r.gpuName && <p className="muted ck-note">Gráfica: {r.gpuName}</p>}
          <p className="muted ck-note">
            «No disponible» significa que Windows o el controlador no dan ese dato: no se inventa. La temperatura del equipo sale del sensor de la placa
            y puede ser distinta de la de los núcleos del procesador.
          </p>
        </>
      )}
    </aside>
  )
}
