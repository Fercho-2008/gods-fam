import { UpdateChip } from '../components/UpdateNotice'
import { Activity, Circle, Database, HardDrive, Monitor, Radio } from 'lucide-react'
import { useObs } from '../state/obs'
import { requestSettingsTab } from './commands'
import { useCheck } from '../state/check'
import { useClock } from '../hooks/useClock'
import { useApp } from '../state/AppState'
import { KairosChip } from '../modules/kairos/KairosButton'
import { findProjection } from '@shared/screens'

/**
 * Barra de estado (0.6.0, más limpia): iconos pequeños con la explicación al pasar el ratón.
 * Solo se ve texto, en rojo, cuando algo va mal (base de datos con problemas, sin pantalla de proyección, equipo caliente).
 */
export function StatusBar(): JSX.Element {
  const { db, displays, settings, setDialog } = useApp()
  const { monitor } = useCheck()
  const r = settings?.check.monitor ? monitor?.reading : null
  const hot = !!monitor?.alerts.length
  const now = useClock()
  // la elegida (por número o, si Windows lo cambió, por nombre); si no, la proyección usa sola la otra pantalla
  const chosen = findProjection(displays, settings?.outputs.projectionDisplayId ?? null, settings?.outputs.projectionDisplayLabel ?? '')
  const proj = chosen ?? (displays.length > 1 ? displays.find((d) => !d.isPrimary) : undefined)
  const dbBad = db?.integrity === 'error'
  // con una sola pantalla no hay dónde proyectar aparte: no es un problema
  const projBad = !proj && displays.length > 1
  const dbText = db ? `Base de datos ${db.integrity === 'ok' ? 'correcta' : 'con problemas'} · esquema v${db.schemaVersion}` : 'Base de datos…'
  const projText = `${displays.length} ${displays.length === 1 ? 'pantalla' : 'pantallas'} · Proyección: ${proj ? `${proj.label} (${proj.bounds.width}×${proj.bounds.height})${chosen ? '' : ' · elegida sola'}` : 'sin asignar'}`
  return (
    <footer className="statusbar">
      <span className={'st' + (dbBad ? ' problem' : ' icon-only')} title={`${dbText}\n${db?.path ?? ''}`} aria-label={dbText}>
        <Database size={13} />
        {dbBad && dbText}
      </span>
      <span className="st icon-only" title="Guardado automático: todo se guarda solo" aria-label="Guardado automático">
        <HardDrive size={13} />
      </span>
      <span className={'st' + (projBad ? ' problem' : ' icon-only')} title={projText} aria-label={projText}>
        <Monitor size={13} />
        {projBad && 'Proyección: sin asignar'}
      </span>
      <span className="spacer" />
      <KairosChip now={now.getTime()} />
      <span className="spacer" />
      <UpdateChip />
      {settings?.obs.enabled && <ObsChip onOpen={() => (requestSettingsTab('obs'), setDialog('settings'))} />}
      {r && (
        <button className={'st st-eq' + (hot ? ' hot' : '')} onClick={() => setDialog('check')} title={`Estado del equipo (abre GOD'S FAM CHECK)\nCPU ${r.cpuUse ?? '–'} %${r.cpuTemp != null ? ` · ${r.cpuTemp} °C` : ''} · GPU ${r.gpuUse != null ? `${r.gpuUse} %` : '–'}${r.gpuTemp != null ? ` · ${r.gpuTemp} °C` : ''}`}>
          <Activity size={13} />
          {hot && <>CPU {r.cpuUse ?? '–'} %{r.cpuTemp != null ? ` · ${r.cpuTemp} °C` : ''} · GPU {r.gpuUse != null ? `${r.gpuUse} %` : '–'}{r.gpuTemp != null ? ` · ${r.gpuTemp} °C` : ''}</>}
        </button>
      )}
      <span className="clock">{now.toLocaleTimeString('es-ES')}</span>
    </footer>
  )
}

/** OBS: icono apagado si no está conectado; «Emitiendo» / «Grabando» en rojo mientras lo hace (lo importante en un culto). */
function ObsChip({ onOpen }: { onOpen(): void }): JSX.Element {
  const o = useObs()
  const on = o.state === 'connected'
  const text = on ? `OBS conectado${o.scene ? ` · escena «${o.scene}»` : ''}${o.streaming ? ' · emitiendo' : ''}${o.recording ? ' · grabando' : ''}` : `OBS: ${o.message}`
  return (
    <button className={'st st-obs' + (on ? ' on' : '') + (o.streaming || o.recording ? ' live' : '') + (o.state === 'auth' ? ' problem' : '')} onClick={onOpen} title={`${text}\n(abre Configuración → OBS)`} aria-label={text}>
      <Radio size={13} />
      {o.streaming && 'Emitiendo'}
      {o.recording && (
        <>
          <Circle size={9} fill="currentColor" />
          Grabando
        </>
      )}
      {o.state === 'auth' && 'OBS: contraseña'}
    </button>
  )
}
