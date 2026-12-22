/**
 * GOD'S FAM SUNDAY: pantalla sencilla para voluntarios, con botones grandes.
 * Es solo presentación: recibe la «foto» del estado y envía órdenes. La usan la ventana principal y el control remoto
 * (en el navegador del móvil), así que no puede importar nada de Electron ni de la base de datos.
 */
import type { ReactNode } from 'react'
import { BookOpen, Camera, ChevronLeft, ChevronRight, Film, Image, ListVideo, MonitorOff, Music, Pause, Play, SkipForward, Square, SquareDashed, Timer, Type, Volume2, VolumeX } from 'lucide-react'
import { MODE_LABEL, type SundayAction, type SundayPres, type SundayState } from '@shared/sunday'
import type { ServiceItemKind } from '@shared/types'
import { DEFAULT_LAYOUT, type RemoteLayout } from '@shared/remote'
import './sunday.css'

interface Props {
  state: SundayState
  act(a: SundayAction): void
  /** Monitor de Preparado / En directo (el ordenador dibuja la diapositiva real; el móvil, el texto). */
  screen?(which: 'preview' | 'live'): ReactNode
  /** Barra superior extra (el móvil enseña aquí el estado de la conexión). */
  top?: ReactNode
  /** Desactiva los botones (sin conexión o sin permiso). */
  disabled?: boolean
  /** Permisos del dispositivo (el ordenador los tiene todos). */
  can?: { project: boolean; navigate: boolean; media: boolean }
  /** Qué partes se ven (se personaliza en el ordenador). */
  show?: RemoteLayout
}

const ALL = { project: true, navigate: true, media: true }

const KIND_ICON: Record<ServiceItemKind, typeof Music> = {
  song: Music, bible: BookOpen, image: Image, video: Film, camera: Camera, timer: Timer, text: Type, presentation: ListVideo, alert: Type
}

export function SundayView({ state, act, screen, top, disabled, can = ALL, show = DEFAULT_LAYOUT }: Props): JSX.Element {
  const { live, preview, mode } = state
  const items = state.service?.items ?? []
  const next = items.find((i) => i.id === state.nextItemId)
  const off = (perm: boolean): boolean => !!disabled || !perm
  const anyMode = show.black || show.white || show.logo || show.clear
  const modeBtn = (m: 'black' | 'white' | 'logo' | 'clear', icon: ReactNode): JSX.Element | null => !show[m] ? null : (
    <button className={'sd-mode' + (mode === m ? ' on' : '')} disabled={off(can.project)} onClick={() => act({ type: 'mode', mode: m })} aria-pressed={mode === m}>
      {icon}
      <span>{MODE_LABEL[m]}</span>
    </button>
  )
  return (
    <div className="sd-wrap">
    <div className={'sunday' + (!show.service && !show.next ? ' no-svc' : '')}>
      {top}
      {(show.service || show.next) && (
      <aside className="sd-service" aria-label="Servicio">
        {show.service && (<>
        <div className="sd-svc-head">
          <span className="sd-kicker">Servicio</span>
          <b>{state.service?.name ?? 'Sin servicio'}</b>
        </div>
        <ol className="sd-items">
          {items.map((it, i) => {
            const Icon = KIND_ICON[it.kind] ?? Type
            const isLive = it.id === state.liveItemId
            const isPrep = it.id === state.previewItemId
            return (
              <li key={it.id}>
                <button className={'sd-item' + (isLive ? ' live' : '') + (isPrep ? ' prep' : '')} disabled={off(can.navigate)} onClick={() => act({ type: 'selectItem', itemId: it.id })}>
                  <span className="sd-num">{i + 1}</span>
                  <Icon size={18} />
                  <span className="sd-title">{it.title}</span>
                  {isLive && <span className="sd-tag live">EN DIRECTO</span>}
                  {isPrep && !isLive && <span className="sd-tag prep">PREPARADO</span>}
                </button>
              </li>
            )
          })}
          {!items.length && <li className="sd-empty">El servicio está vacío: añade las canciones en el ordenador.</li>}
        </ol>
        </>)}
        {show.next && (
        <div className="sd-next">
          <span className="sd-kicker">Siguiente</span>
          <span className="sd-next-title">{next?.title ?? '—'}</span>
          <button className="sd-big" disabled={off(can.navigate) || !next} onClick={() => act({ type: 'prepareNext' })}>
            <SkipForward size={20} /> Preparar el siguiente
          </button>
        </div>
        )}
      </aside>
      )}

      <section className="sd-main">
        {(show.preview || show.live) && (
        <div className={'sd-screens' + (show.preview && show.live ? '' : ' one')}>
          {show.preview && <Screen which="preview" p={preview} screen={screen} onPick={off(can.project) ? undefined : (i) => act({ type: 'previewSlide', index: i })} />}
          {show.live && <Screen which="live" p={live} mode={mode} open={state.projectionOpen} screen={screen} onPick={off(can.project) ? undefined : (i) => act({ type: 'gotoLive', index: i })} />}
        </div>
        )}

        {(show.arrows || show.golive) && (
        <div className={'sd-nav' + (show.arrows && show.golive ? '' : show.arrows ? ' arrows-only' : ' golive-only')}>
          {show.arrows && (
          <button className="sd-big sd-arrow" disabled={off(can.project) || !live || live.index === 0} onClick={() => act({ type: 'prev' })}>
            <ChevronLeft size={30} /> Anterior
          </button>
          )}
          {show.golive && (
          <button className="sd-big sd-golive" disabled={off(can.project) || !preview?.slides.length} onClick={() => act({ type: 'goLive' })}>
            <Play size={26} fill="currentColor" /> Enviar a directo
          </button>
          )}
          {show.arrows && (
          <button className="sd-big sd-arrow" disabled={off(can.project) || !live || live.index >= live.slides.length - 1} onClick={() => act({ type: 'next' })}>
            Siguiente <ChevronRight size={30} />
          </button>
          )}
        </div>
        )}

        <div className="sd-bottom">
          {anyMode && <div className="sd-modes">
            {modeBtn('black', <Square size={22} fill="#000" />)}
            {modeBtn('white', <SquareDashed size={22} />)}
            {modeBtn('logo', <span className="sd-logo-ico">GF</span>)}
            {modeBtn('clear', <MonitorOff size={22} />)}
          </div>}
          {show.media && state.video.active && (
            <div className="sd-media" aria-label="Vídeo">
              <button className="sd-mode" disabled={off(can.media)} onClick={() => act({ type: 'videoPlayPause' })}>
                {state.video.paused ? <Play size={22} /> : <Pause size={22} />}
                <span>{state.video.paused ? 'Reproducir' : 'Pausa'}</span>
              </button>
              <button className="sd-mode sd-mute" disabled={off(can.media)} onClick={() => act({ type: 'videoVolume', volume: state.video.volume > 0 ? 0 : 1 })} title={state.video.volume > 0 ? 'Silenciar' : 'Con sonido'}>
                {state.video.volume > 0 ? <Volume2 size={22} /> : <VolumeX size={22} />}
              </button>
              <input type="range" min={0} max={100} step={5} value={Math.round(state.video.volume * 100)} disabled={off(can.media)} aria-label="Volumen"
                onChange={(e) => act({ type: 'videoVolume', volume: Number(e.target.value) / 100 })} />
            </div>
          )}
          {show.media && state.timer.active && (
            <div className="sd-media" aria-label="Temporizador">
              <button className="sd-mode" disabled={off(can.media)} onClick={() => act({ type: 'timerPlayPause' })}>
                {state.timer.paused ? <Play size={22} /> : <Pause size={22} />}
                <span>{state.timer.paused ? 'Seguir' : 'Pausar'}</span>
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
    </div>
  )
}

function Screen({ which, p, mode, open, screen, onPick }: { which: 'preview' | 'live'; p: SundayPres | null; mode?: SundayState['mode']; open?: boolean; screen?: Props['screen']; onPick?(i: number): void }): JSX.Element {
  const isLive = which === 'live'
  const slide = p?.slides[p.index]
  return (
    <div className={`sd-screen ${which}${isLive && open ? ' on' : ''}`}>
      <div className="sd-screen-head">
        <span className="sd-badge">{isLive ? 'EN DIRECTO' : 'PREPARADO'}</span>
        <span className="sd-screen-title">{p?.title ?? (isLive ? 'Nada en pantalla' : 'Nada preparado')}</span>
        {p && p.slides.length > 1 && <span className="sd-count">{p.index + 1} / {p.slides.length}</span>}
      </div>
      <div className="sd-mbox">
        <div className="sd-monitor">
          {screen ? screen(which) : <TextScreen p={p} />}
          {isLive && mode && mode !== 'show' && <span className="sd-state">{MODE_LABEL[mode]}</span>}
        </div>
      </div>
      {p && p.slides.length > 1 && (
        <div className="sd-strip" role="listbox" aria-label={isLive ? 'Diapositivas en directo' : 'Diapositivas preparadas'}>
          {p.slides.map((s, i) => (
            <button key={i} role="option" aria-selected={i === p.index} className={'sd-chip' + (i === p.index ? ' cur' : '')} disabled={!onPick} onClick={() => onPick?.(i)} title={s.text}>
              <b>{i + 1}</b>
              <span>{s.label ?? s.text.split('\n')[0]}</span>
            </button>
          ))}
        </div>
      )}
      {!slide && !p && <span className="sr-only">{isLive ? 'Nada en directo' : 'Nada preparado'}</span>}
    </div>
  )
}

/** Monitor de texto para el control remoto (sin imágenes: ligero y siempre legible). */
export function TextScreen({ p }: { p: SundayPres | null }): JSX.Element {
  const s = p?.slides[p.index]
  if (!p) return <div className="sd-text muted">—</div>
  if (p.kind !== 'text') {
    const label = { image: 'Imagen', video: 'Vídeo', camera: 'Cámara', timer: 'Temporizador', text: '' }[p.kind]
    return <div className="sd-text sd-kind">{label}: {p.title}</div>
  }
  return <div className="sd-text">{s?.text ?? ''}</div>
}
