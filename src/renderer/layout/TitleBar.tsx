import { useMemo, useState } from 'react'
// icono de la aplicación (el logotipo con borde blanco se usa en el botón Logo y en la pantalla de inicio)
import logo from '../assets/app-icon-64.png'
import { Dropdown, type MenuEntry } from '../components/Dropdown'
import { useOnline } from '../hooks/useOnline'
import { useApp } from '../state/AppState'
import type { Commands } from './commands'

export function TitleBar({ cmd }: { cmd: Commands }): JSX.Element {
  const { info, service, settings, updateSettings } = useApp()
  const mode = settings?.ui.mode ?? 'produccion'
  const setMode = (m: 'produccion' | 'sunday'): void => void updateSettings({ ui: { mode: m } })
  const online = useOnline()
  const [open, setOpen] = useState<{ name: string; rect: DOMRect } | null>(null)

  const menus = useMemo<Record<string, MenuEntry[]>>(
    () => ({
      Archivo: [
        { label: 'Nuevo servicio', shortcut: 'Ctrl+N', action: cmd.newService },
        { label: 'Abrir servicio…', shortcut: 'Ctrl+O', action: cmd.openServices },
        { label: 'Duplicar servicio actual', action: cmd.duplicateService },
        { label: 'Renombrar servicio…', shortcut: 'F2', action: cmd.renameService },
        { sep: true },
        { label: 'Importar…', phase: 'Fase 2' },
        { label: 'Exportar servicio…', phase: 'Fase 2' },
        { sep: true },
        { label: 'Crear copia de seguridad ahora', shortcut: 'Ctrl+Shift+B', action: cmd.backupNow },
        { label: 'Abrir carpeta de datos', action: cmd.openDataFolder },
        { sep: true },
        { label: 'Salir', shortcut: 'Alt+F4', action: cmd.quit }
      ],
      Editar: [
        { label: 'Nueva canción', shortcut: 'Ctrl+Shift+N', action: cmd.newSong },
        { label: 'Buscar en la biblioteca', shortcut: 'Ctrl+F', action: cmd.focusSearch },
        { sep: true },
        { label: 'Duplicar elemento del servicio', shortcut: 'Ctrl+D', action: cmd.duplicateItem },
        { label: 'Quitar elemento del servicio', shortcut: 'Supr', action: cmd.removeItem },
        { sep: true },
        { label: 'Deshacer', phase: 'Fase 2' }
      ],
      Ver: [
        { label: 'Pantalla completa', shortcut: 'F11', action: cmd.toggleFullscreen },
        { label: 'Restablecer paneles', action: cmd.resetLayout },
        { label: 'Recargar interfaz', shortcut: 'Ctrl+R', action: cmd.reload },
        { sep: true },
        { label: 'Pantalla de escenario', phase: 'Fase 5' },
        { label: 'Herramientas de desarrollo', shortcut: 'Ctrl+Shift+I', action: cmd.devTools }
      ],
      Insertar: [
        { label: 'Canción…', action: cmd.newSong },
        { label: 'Versículo bíblico…', phase: 'Fase 2' },
        { label: 'Diapositiva de texto…', phase: 'Fase 2' },
        { label: 'Imagen / vídeo…', phase: 'Fase 3' },
        { label: 'Presentación…', phase: 'Fase 3' },
        { label: 'Cámara…', phase: 'Fase 4' },
        { label: 'Alerta…', phase: 'Fase 4' }
      ],
      Herramientas: [
        { label: "GOD'S FAM CHECK (comprobar antes del culto)…", shortcut: 'Ctrl+K', action: cmd.check },
        { sep: true },
        { label: 'Reloj y cuenta atrás', phase: 'Fase 4' },
        { label: 'Alertas', phase: 'Fase 4' },
        { label: 'OBS Studio', phase: 'Fase 5' },
        { label: 'NDI', phase: 'Fase 5' },
        { sep: true },
        { label: 'Comprobar base de datos', action: cmd.checkDb }
      ],
      Configuración: [
        { label: 'Preferencias…', shortcut: 'Ctrl+,', action: () => cmd.settings('general') },
        { label: 'Pantallas y salidas…', action: () => cmd.settings('displays') },
        { label: 'Copias de seguridad…', action: () => cmd.settings('backups') },
        { label: 'Comprobación y avisos…', action: () => cmd.settings('check') },
        { label: 'Plantillas', phase: 'Fase 2' },
        { label: 'Atajos de teclado', action: cmd.shortcuts }
      ],
      Ayuda: [
        { label: 'Atajos de teclado', shortcut: 'F1', action: cmd.shortcuts },
        { label: 'Abrir registro de errores', action: cmd.openDataFolder },
        { sep: true },
        { label: "Acerca de GOD'S FAM", action: cmd.about }
      ]
    }),
    [cmd]
  )

  return (
    <header className="titlebar">
      <div className="brand drag">
        <img src={logo} alt="" draggable={false} />
        GOD'S FAM
      </div>
      <nav className="menubar" aria-label="Menú principal">
        {Object.keys(menus).map((name) => (
          <button
            key={name}
            className={'menu-btn' + (open?.name === name ? ' open' : '')}
            onMouseDown={(e) => {
              e.stopPropagation()
              const rect = e.currentTarget.getBoundingClientRect()
              setOpen((o) => (o?.name === name ? null : { name, rect }))
            }}
            onMouseEnter={(e) => open && open.name !== name && setOpen({ name, rect: e.currentTarget.getBoundingClientRect() })}
          >
            {name}
          </button>
        ))}
      </nav>
      <div className="service-name" title="Servicio actual">
        {service ? (
          <>
            Servicio: <b>{service.name}</b>
          </>
        ) : null}
      </div>
      <div className="mode-switch" role="group" aria-label="Modo de trabajo">
        <button className={mode === 'produccion' ? 'on' : ''} aria-pressed={mode === 'produccion'} onClick={() => setMode('produccion')} title="Interfaz completa para técnicos">Producción</button>
        <button className={mode === 'sunday' ? 'on sun' : ''} aria-pressed={mode === 'sunday'} onClick={() => setMode('sunday')} title="GOD'S FAM SUNDAY: sencillo, con botones grandes">Sunday</button>
      </div>
      <span className={'net ' + (online ? 'on' : 'off')} title="GOD'S FAM funciona sin Internet. Solo se usa para funciones opcionales.">
        <i />
        {online ? 'Internet: sí' : 'Sin Internet · todo funciona igual'}
      </span>
      <span className="ver">v{info?.version ?? '…'}</span>
      {open && <Dropdown anchor={open.rect} items={menus[open.name]} onClose={() => setOpen(null)} />}
    </header>
  )
}
