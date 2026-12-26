import { useEffect } from 'react'
import { Cast, Clapperboard, Search, Theater, FilePlus2, MonitorOff, MonitorPlay, MonitorX, Music, Play, Save, Settings, ShieldCheck, Square } from 'lucide-react'
import logoMark from '../assets/logo-mark-64.png'
import { backgroundPending, projection, useProjection } from '../state/projection'
import { BackgroundPicker } from '../modules/media/BackgroundPicker'
import { AlertButton, ClockButton } from '../modules/alerts/ToolbarOverlays'
import type { Commands } from './commands'
import { SundayIcon } from '../components/SundayIcon'
import { SionToolbarButtons } from '../sion/SionUi'
import { useApp } from '../state/AppState'
import { api } from '../api'
import { mediaChanged } from '../state/media'

/**
 * Barra de herramientas: archivo a la izquierda; «Enviar a directo» en el centro, bien visible; directo (alertas, logo, negro, limpiar, proyectar; el blanco sigue con la tecla W) a la derecha.
 */
export function Toolbar({ cmd }: { cmd: Commands }): JSX.Element {
  const ps = useProjection()
  const { setDialog, settings, notify } = useApp()
  // lo creado en GOD'S FAM MEDIA aparece enseguida en Fondos o Medios
  useEffect(
    () =>
      window.gf.on('media:saved', (p) => {
        const s = p as { name: string; lib: 'backgrounds' | 'media' }
        mediaChanged()
        notify(`«${s.name}» añadido a ${s.lib === 'backgrounds' ? 'Fondos' : 'Medios'}`)
      }),
    [notify]
  )
  const { mode, status, preview } = ps
  const pending = backgroundPending(ps)
  const canGoLive = (!!preview && preview.slides.length > 0) || pending
  const ic = { size: 24, strokeWidth: 1.9 }
  const act = (m: 'logo' | 'black' | 'white' | 'clear'): string => (mode === m ? 'tb-btn active' : 'tb-btn')
  return (
    <div className="toolbar" role="toolbar" aria-label="Herramientas">
      <div className="tb-side">
      <button className="tb-btn" onClick={() => cmd.settings('general')} title="Configuración (Ctrl+,)">
        <Settings {...ic} />
        Ajustes
      </button>
      <span className="sep" />
      <button className="tb-btn" onClick={cmd.newService} title="Empieza un servicio nuevo (orden del culto) para hoy; el anterior queda guardado (Ctrl+N)">
        <FilePlus2 {...ic} />
        Nuevo servicio
      </button>
      <button className="tb-btn" onClick={cmd.newSong} title="Crear una canción nueva (Ctrl+Shift+N)">
        <Music {...ic} />
        Nueva canción
      </button>
      <button className="tb-btn" onClick={cmd.backupNow} title="Todo se guarda automáticamente. Este botón crea además una copia de seguridad (Ctrl+Shift+B)">
        <Save {...ic} />
        Copia
      </button>
      <span className="sep" />
      <button className="tb-btn tb-search" onClick={cmd.searchAll} title="Buscar en todo: canciones, versículos, medios, presentaciones… (Ctrl+Espacio)">
        <Search {...ic} />
        Buscar
      </button>
      <button className="tb-btn tb-check" onClick={cmd.check} title="GOD'S FAM CHECK: comprueba que todo está preparado antes del culto (Ctrl+K)">
        <ShieldCheck {...ic} />
        Check
      </button>
      <button className="tb-btn tb-sunday" onClick={() => setDialog('sunday')} title="GOD'S FAM SUNDAY: controla la proyección desde el móvil (escanea el código QR)">
        <SundayIcon />
        Sunday
      </button>
      <button className={'tb-btn tb-external' + (settings?.external.enabled ? ' active' : '')} onClick={() => setDialog('external')} title="External Projection: la letra de lo que se proyecta para el directo (OBS, vMix, Streamlabs…)">
        <Cast size={22} />
        External
      </button>
      <button className="tb-btn tb-media" onClick={() => void api('shop:open').catch(() => {})} title="GOD'S FAM MEDIA: galería de fondos, temporizadores y vídeos para personalizar (se actualiza por Internet)">
        <Clapperboard {...ic} />
        Media
      </button>
      <SionToolbarButtons />
      <button className={'tb-btn tb-rehearse' + (ps.rehearsal ? ' active' : '')} onClick={() => projection.setRehearsal(!ps.rehearsal)} title={ps.rehearsal ? 'Terminar el ensayo: la pantalla vuelve a responder' : 'Ensayo: recorre el servicio sin que el público lo vea (la pantalla no cambia)'}>
        <Theater {...ic} />
        {ps.rehearsal ? 'Terminar' : 'Ensayo'}
      </button>
      </div>
      <button className={'tb-golive' + (pending ? ' pending' : '')} disabled={!canGoLive} onClick={() => projection.goLive()} title="Envía la diapositiva elegida en Preparado a la pantalla (Intro)">
        <Play size={22} fill="currentColor" />
        <span>Enviar a directo</span>
      </button>
      <div className="tb-side right">
      <AlertButton />
      <ClockButton />
      <span className="sep" />
      <BackgroundPicker />
      <span className="sep" />
      <button className={act('logo')} onClick={() => projection.toggleMode('logo')} title="Muestra el logotipo en la pantalla (L)">
        <img className="tb-logo" src={logoMark} alt="" draggable={false} />
        Logo
      </button>
      <button className={act('black') + ' tb-black'} onClick={() => projection.toggleMode('black')} title="Pantalla en negro (B)">
        <Square {...ic} fill="#000" />
        Negro
      </button>
      <button className={act('clear')} onClick={() => projection.toggleMode('clear')} title="Quita el texto y deja el fondo (C)">
        <MonitorOff {...ic} />
        Limpiar
      </button>
      <span className="sep" />
      <button className={status.open ? 'tb-btn active' : 'tb-btn'} onClick={cmd.toggleOutput} title={status.open ? 'Apagar la proyección (F5)' : 'Encender la proyección en la otra pantalla (F5)'}>
        {status.open ? <MonitorX {...ic} /> : <MonitorPlay {...ic} />}
        {status.open ? 'Apagar' : 'Proyectar'}
      </button>
      </div>
    </div>
  )
}
