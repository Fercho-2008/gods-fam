import { Database, HardDrive, Monitor } from 'lucide-react'
import { useClock } from '../hooks/useClock'
import { useApp } from '../state/AppState'

export function StatusBar(): JSX.Element {
  const { db, displays, settings } = useApp()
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
      <span className="clock">{now.toLocaleTimeString('es-ES')}</span>
    </footer>
  )
}
