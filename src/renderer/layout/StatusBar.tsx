import { UpdateChip } from '../components/UpdateNotice'
import { Activity, Database, HardDrive, Monitor } from 'lucide-react'
import { useCheck } from '../state/check'
import { useClock } from '../hooks/useClock'
import { useApp } from '../state/AppState'

export function StatusBar(): JSX.Element {
  const { db, displays, settings, setDialog } = useApp()
  const { monitor } = useCheck()
  const r = settings?.check.monitor ? monitor?.reading : null
  const hot = !!monitor?.alerts.length
  const now = useClock()
  const proj = displays.find((d) => d.id === settings?.outputs.projectionDisplayId)
  return (
    <footer className="statusbar">
      <span className="st" title={db?.path}>
        <span className={'dot' + (db?.integrity === 'error' ? ' bad' : '')} />
        <Database size={13} />
        {db ? `Base de datos ${db.integrity === 'ok' ? 'correcta' : 'con problemas'} · esquema v${db.schemaVersion}` : 'Base de datos…'}
      </span>
      <span className="st">
        <HardDrive size={13} />
        Guardado automático
      </span>
      <span className="st">
        <Monitor size={13} />
        {displays.length} {displays.length === 1 ? 'pantalla' : 'pantallas'} · Proyección:{' '}
        {proj ? `${proj.label} (${proj.bounds.width}×${proj.bounds.height})` : 'sin asignar'}
      </span>
      <span className="spacer" />
      <UpdateChip />
      {r && (
        <button className={'st st-eq' + (hot ? ' hot' : '')} onClick={() => setDialog('check')} title="Estado del equipo (abre GOD'S FAM CHECK)">
          <Activity size={13} />
          CPU {r.cpuUse ?? '–'} %{r.cpuTemp != null ? ` · ${r.cpuTemp} °C` : ''} · GPU {r.gpuUse != null ? `${r.gpuUse} %` : '–'}{r.gpuTemp != null ? ` · ${r.gpuTemp} °C` : ''}
        </button>
      )}
      <span className="clock">{now.toLocaleTimeString('es-ES')}</span>
    </footer>
  )
}
