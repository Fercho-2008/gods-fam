import { Bell, Clock, FilePlus2, MonitorOff, MonitorPlay, Music, Save, Settings, Square, SquareDashed, Sparkles } from 'lucide-react'
import type { Commands } from './commands'

/** Barra de herramientas. Los botones de directo se activan en la Fase 2 (proyección). */
export function Toolbar({ cmd }: { cmd: Commands }): JSX.Element {
  const p2 = 'Disponible en la Fase 2 (proyección)'
  const p4 = 'Disponible en la Fase 4 (directo)'
  return (
    <div className="toolbar" role="toolbar" aria-label="Herramientas">
      <button className="tb-btn" onClick={cmd.newService} title="Nuevo servicio (Ctrl+N)">
        <FilePlus2 size={18} />
        Nuevo
      </button>
      <button className="tb-btn" onClick={cmd.backupNow} title="Todo se guarda automáticamente. Este botón crea además una copia de seguridad (Ctrl+Shift+B)">
        <Save size={18} />
        Copia
      </button>
      <button className="tb-btn" onClick={cmd.newSong} title="Nueva canción (Ctrl+Shift+N)">
        <Music size={18} />
        Canción
      </button>
      <span className="sep" />
      <button className="tb-btn" disabled title={p2}>
        <MonitorPlay size={18} />
        Proyectar
      </button>
      <button className="tb-btn" disabled title={p2}>
        <Square size={18} fill="currentColor" />
        Negro
      </button>
      <button className="tb-btn" disabled title={p2}>
        <SquareDashed size={18} />
        Blanco
      </button>
      <button className="tb-btn" disabled title={p2}>
        <Sparkles size={18} />
        Logo
      </button>
      <button className="tb-btn" disabled title={p2}>
        <MonitorOff size={18} />
        Limpiar
      </button>
      <span className="sep" />
      <button className="tb-btn" disabled title={p4}>
        <Bell size={18} />
        Alertas
      </button>
      <button className="tb-btn" disabled title={p4}>
        <Clock size={18} />
        Reloj
      </button>
      <span className="spacer" />
      <button className="tb-btn" onClick={() => cmd.settings('general')} title="Configuración (Ctrl+,)">
        <Settings size={18} />
        Ajustes
      </button>
    </div>
  )
}
