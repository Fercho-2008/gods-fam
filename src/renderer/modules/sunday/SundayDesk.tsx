/**
 * GOD'S FAM SUNDAY en el ordenador: la misma pantalla que el control remoto, pero con los monitores reales
 * (la diapositiva tal como se proyecta) y el botón para encender la proyección.
 */
import { useMemo } from 'react'
import { MonitorPlay, MonitorX, SlidersHorizontal, Smartphone } from 'lucide-react'
import { SundayIcon } from '../../components/SundayIcon'
import { useRemote } from '../../state/remote'
import type { SundayAction } from '@shared/sunday'
import logo from '../../assets/logo-256.png'
import { SlideView } from '../../components/SlideView'
import { useApp } from '../../state/AppState'
import { useProjection } from '../../state/projection'
import { buildSundayState, runSundayAction } from '../../state/sunday'
import { SundayView } from './SundayView'

export function SundayDesk({ toggleOutput }: { toggleOutput(): void }): JSX.Element {
  const { service, selectItem, updateSettings } = useApp()
  const remote = useRemote()
  const p = useProjection()
  const state = useMemo(() => buildSundayState(service, p), [service, p])
  const act = (a: SundayAction): void => void runSundayAction(a, { service, selectItem })
  const on = p.status.open

  const screen = (which: 'preview' | 'live'): JSX.Element => {
    if (which === 'preview') {
      return p.preview?.slides.length ? <SlideView presentation={p.preview} index={p.previewIndex} backgrounds={p.backgrounds} live /> : <Idle text={p.preview ? `«${p.preview.title}» no tiene letra: edítala en Producción` : 'Elige un elemento del servicio'} />
    }
    if (!p.live && p.mode === 'show' && !p.liveBackgrounds.song) return <Idle text="Nada en pantalla" />
    return (
      <SlideView presentation={p.live} index={p.liveIndex} mode={p.live || p.mode !== 'show' ? p.mode : 'clear'} backgrounds={p.liveBackgrounds}
        motion transition={p.transitionMs} video={p.video} audio={!on} timer={p.timer} />
    )
  }

  const top = (
    <div className="sd-top">
      <button className="sd-back" onClick={() => void updateSettings({ ui: { mode: 'produccion' } })} title="Volver a la interfaz completa (Producción)">
        <SlidersHorizontal size={16} /> Producción
      </button>
      <span className="sd-brand"><SundayIcon size={22} /> GOD'S FAM <b>SUNDAY</b></span>
      {remote?.running && (
        <span className="sd-remote" title="Control remoto encendido (Ajustes → Sunday)">
          <Smartphone size={15} /> {remote.devices.filter((d) => d.connected).length} conectado{remote.devices.filter((d) => d.connected).length === 1 ? '' : 's'}
        </span>
      )}
      <span className="spacer" />
      <span className={'sd-proj' + (on ? ' on' : '')}>{on ? `Proyectando en ${p.status.displayLabel ?? 'la pantalla'}` : 'La proyección está apagada'}</span>
      <button className={'sd-proj-btn' + (on ? ' on' : '')} onClick={toggleOutput}>
        {on ? <MonitorX size={18} /> : <MonitorPlay size={18} />}
        {on ? 'Apagar proyección' : 'Encender proyección'}
      </button>
    </div>
  )
  return <SundayView state={state} act={act} screen={screen} top={top} />
}

function Idle({ text }: { text: string }): JSX.Element {
  return (
    <div className="sd-idle">
      <img src={logo} alt="" draggable={false} />
      <span>{text}</span>
    </div>
  )
}
