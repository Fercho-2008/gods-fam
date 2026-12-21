import { Bell, Clock, FilePlus2, MonitorOff, MonitorPlay, Music, Save, Settings, Square } from 'lucide-react'
import logoMark from '../assets/logo-mark-64.png'
import type { Commands } from './commands'

/**
 * Barra de herramientas: archivo a la izquierda; directo (alertas, logo, negro, blanco, limpiar, proyectar) a la derecha.
 * Los botones de directo se activan con la proyección (Fase 1 del máster).
 */
export function Toolbar({ cmd }: { cmd: Commands }): JSX.Element {
  const soon = 'Llegará pronto, con la proyección'
  const ic = { size: 24, strokeWidth: 1.9 }
  return (
    <div className="toolbar" role="toolbar" aria-label="Herramientas">
      <button className="tb-btn" onClick={cmd.newService} title="Nuevo servicio (Ctrl+N)">
        <FilePlus2 {...ic} />
        Nuevo
      </button>
      <button className="tb-btn" onClick={cmd.newSong} title="Nueva canción (Ctrl+Shift+N)">
        <Music {...ic} />
        Canción
      </button>
      <button className="tb-btn" onClick={cmd.backupNow} title="Todo se guarda automáticamente. Este botón crea además una copia de seguridad (Ctrl+Shift+B)">
        <Save {...ic} />
        Copia
      </button>
      <span className="spacer" />
      <button className="tb-btn" disabled title="Llegará pronto">
        <Bell {...ic} />
        Alertas
      </button>
      <button className="tb-btn" disabled title="Llegará pronto">
        <Clock {...ic} />
        Reloj
      </button>
      <span className="sep" />
      <button className="tb-btn" disabled title={soon}>
        <img className="tb-logo" src={logoMark} alt="" draggable={false} />
        Logo
      </button>
      <button className="tb-btn" disabled title={soon}>
        <Square {...ic} fill="#000" />
        Negro
      </button>
      <button className="tb-btn" disabled title={soon}>
        <Square {...ic} fill="#f4f1ec" />
        Blanco
      </button>
      <button className="tb-btn" disabled title={soon}>
        <MonitorOff {...ic} />
        Limpiar
      </button>
      <span className="sep" />
      <button className="tb-btn" disabled title={soon}>
        <MonitorPlay {...ic} />
        Proyectar
      </button>
      <button className="tb-btn" onClick={() => cmd.settings('general')} title="Configuración (Ctrl+,)">
        <Settings {...ic} />
        Ajustes
      </button>
    </div>
  )
}
