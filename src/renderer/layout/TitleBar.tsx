import { useMemo, useState } from 'react'
import { Wifi, WifiOff } from 'lucide-react'
// icono de la aplicación (el logotipo con borde blanco se usa en el botón Logo y en la pantalla de inicio)
import logo from '../assets/app-icon-64.png'
import { Dropdown, type MenuEntry } from '../components/Dropdown'
import { useOnline } from '../hooks/useOnline'
import { useApp } from '../state/AppState'
import type { Commands } from './commands'
import { projection } from '../state/projection'
import { emit } from '../utils/events'
import { openTextSlide } from '../state/templates'
import { openTour } from '../modules/tour/FirstRunTour'

export function TitleBar({ cmd }: { cmd: Commands }): JSX.Element {
  const { info, service, settings, setLibraryTab, setDialog } = useApp()
  /** Abre una pestaña de la biblioteca (y en Medios, su apartado). */
  const tab = (t: string, side?: string) => (): void => {
    if (side) localStorage.setItem('gf.media.kind', side)
    setLibraryTab(t)
  }
  const writeAlert = (): void => {
    setLibraryTab('alerts')
    setTimeout(() => emit('focus-alert'), 50)
  }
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
        { label: 'Importar servicio…', action: cmd.importService },
        { label: 'Exportar servicio…', action: cmd.exportService },
        { label: 'Importar canciones (archivos .txt)…', action: cmd.importSongs },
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
        { label: 'Deshacer (servicio)', shortcut: 'Ctrl+Z', action: cmd.undo },
        { label: 'Rehacer', shortcut: 'Ctrl+Y', action: cmd.redo },
        { sep: true },
        { label: 'Papelera (recuperar lo borrado)…', action: cmd.trash },
        { sep: true },
        { label: 'Buscar en todo…', shortcut: 'Ctrl+Espacio', action: cmd.searchAll }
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
        { label: 'Versículo bíblico…', action: tab('bible') },
        { label: 'Imagen / vídeo…', action: tab('media', 'video') },
        { label: 'Presentación (PowerPoint o PDF)…', action: tab('presentations') },
        { label: 'Cámara o capturadora…', action: tab('media', 'sources') },
        { label: 'Temporizador…', action: tab('media', 'timers') },
        { label: 'Alerta…', action: writeAlert },
        { sep: true },
        { label: 'Diapositiva de texto…', action: () => openTextSlide() }
      ],
      Herramientas: [
        { label: "GOD'S FAM CHECK (comprobar antes del culto)…", shortcut: 'Ctrl+K', action: cmd.check },
        { sep: true },
        { label: 'Mostrar u ocultar el reloj', action: () => projection.setClock(projection.get().clock ? null : settings?.clock ?? null) },
        { label: 'Alertas…', action: writeAlert },
        { label: 'Quitar la alerta de la pantalla', action: () => projection.clearAlert() },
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
        { label: 'Plantillas de texto…', action: () => setDialog('templates') },
        { label: 'Atajos de teclado', action: cmd.shortcuts },
        { label: 'Actualizaciones…', action: () => cmd.settings('update') }
      ],
      Ayuda: [
        { label: 'Guía rápida para empezar', action: openTour },
        { label: 'Atajos de teclado', shortcut: 'F1', action: cmd.shortcuts },
        { label: 'Abrir registro de errores', action: cmd.openDataFolder },
        { sep: true },
        { label: "Acerca de GOD'S FAM", action: cmd.about }
      ]
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cmd, settings?.clock]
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
      <span className={'net icon ' + (online ? 'on' : 'off')} title={(online ? 'Hay Internet.' : 'Sin Internet: todo funciona igual.') + " GOD'S FAM funciona sin Internet; solo se usa para funciones opcionales."} aria-label={online ? 'Internet: sí' : 'Sin Internet'}>
        {online ? <Wifi size={13} /> : <WifiOff size={13} />}
      </span>
      <span className="ver">v{info?.version ?? '…'}</span>
      {open && <Dropdown anchor={open.rect} items={menus[open.name]} onClose={() => setOpen(null)} />}
    </header>
  )
}
