import { useEffect, useState } from 'react'
import { ChevronDown, TriangleAlert, ChevronLeft, ChevronRight, MonitorOff, Pause, Play, Repeat, RotateCcw, Square, SquareDashed, Volume2, VolumeX } from 'lucide-react'
import { Group, Panel, Separator, useDefaultLayout } from 'react-resizable-panels'
import type { Presentation } from '@shared/types'
import { sectionKind } from '@shared/slides'
import logo from '../../assets/logo-256.png'
import { SlideView } from '../../components/SlideView'
import { useApp } from '../../state/AppState'
import { backgroundPending, projection, useProjection } from '../../state/projection'
import { ContextMenu } from '../media/MediaTile'
import { useCommands } from '../../layout/commands'

/** Modo emergencia: un clic = negro seguro al instante; la flecha abre las demás opciones. */
function EmergencyButton(): JSX.Element {
  const cmd = useCommands()
  const [at, setAt] = useState<{ x: number; y: number } | null>(null)
  return (
    <div className="sos">
      <button className="sos-main" onClick={cmd.panic} title="Emergencia: negro al instante, sin vídeo ni alerta (F9)"><TriangleAlert size={13} /> Emergencia</button>
      <button className="sos-more" title="Más opciones de emergencia" onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect()
        setAt({ x: r.left, y: r.bottom + 2 })
      }}><ChevronDown size={13} /></button>
      {at && (
        <ContextMenu at={at} onClose={() => setAt(null)} items={[
          { label: 'Negro al instante (F9)', onClick: cmd.panic },
          { label: 'Mostrar mensaje de emergencia (Mayús+F9)', onClick: cmd.emergencyMessage },
          { label: 'Reiniciar la ventana de proyección', onClick: cmd.restartOutput }
        ]} />
      )}
    </div>
  )
}

/**
 * Paneles Preparado / En directo (distribución clásica):
 * arriba la lista de diapositivas con su texto y una cabecera del color de su sección (caben todas, con desplazamiento);
 * abajo la salida pequeña, con el título, «Diapositiva X de Y» y las flechas. La junta entre las dos partes se arrastra.
 * Preparado: clic elige diapositiva, doble clic (o Intro) la envía a directo. En directo: clic la proyecta.
 */
export function PreviewPanel(): JSX.Element {
  const { service, selectedItemId } = useApp()
  const state = useProjection()
  const { preview, previewIndex, backgrounds } = state
  const item = service?.items.find((i) => i.id === selectedItemId)
  const layout = useDefaultLayout({ id: 'gf-prep-split', storage: localStorage })
  // (el elemento elegido se carga en Preparado con useServicePreview, montado en App)

  const pending = backgroundPending(state)
  const empty = !preview && !pending
  const noSlides = preview && preview.slides.length === 0
  const total = preview?.slides.length ?? 0
  return (
    <section className="panel">
      <div className="panel-head prep">
        <h2>Preparado</h2>
        <span className="sub">{preview?.title ?? item?.title ?? ''}</span>
      </div>
      <Group orientation="vertical" className="out-split" id="gf-prep-split" defaultLayout={layout.defaultLayout} onLayoutChanged={layout.onLayoutChanged}>
        <Panel id="list" defaultSize="64" minSize="20" className="out-list">
          {preview && !noSlides ? (
            <SlideList p={preview} current={previewIndex} kind="prep" onPick={(i) => projection.selectPreview(i)} onActivate={(i) => projection.goLive(i)} />
          ) : (
            <div className="box">
              {noSlides
                ? `«${preview.title}» no tiene letra. Edítala para crear sus diapositivas.`
                : item && empty
                  ? 'Este tipo de elemento todavía no se puede proyectar'
                  : 'Selecciona un elemento del servicio o de la biblioteca: aquí aparecerán sus diapositivas'}
            </div>
          )}
        </Panel>
        <Separator />
        <Panel id="output" defaultSize="36" minSize="18" className="out-area">
          <div className="monitor-wrap">
            <div className={`monitor prep${(preview && !noSlides) || (!preview && pending) ? ' has-slide' : ''}`}>
              <span className="badge">PREVIA</span>
              {preview && !noSlides && <SlideView presentation={preview} index={previewIndex} backgrounds={backgrounds} live />}
              {!preview && pending && <SlideView presentation={null} index={0} mode="clear" backgrounds={backgrounds} />}
            </div>
          </div>
          <div className="out-info">
            <b className="out-title">{preview?.title ?? ''}</b>
            {preview && !noSlides && <span>Diapositiva {previewIndex + 1} de {total}</span>}
            {pending ? (
              <span className="pending-bg">Fondo nuevo: pulsa «Enviar a directo» (o Intro) para ponerlo en la pantalla</span>
            ) : (
              <span className="muted">Doble clic en una diapositiva o «Enviar a directo» para proyectarla</span>
            )}
            <span className="spacer" />
            <div className="out-nav">
              <button className="icon" disabled={!preview || previewIndex === 0} onClick={() => projection.selectPreview(previewIndex - 1)} title="Diapositiva anterior en Preparado"><ChevronLeft size={16} /></button>
              <button className="icon" disabled={!preview || previewIndex >= total - 1} onClick={() => projection.selectPreview(previewIndex + 1)} title="Diapositiva siguiente en Preparado"><ChevronRight size={16} /></button>
            </div>
          </div>
        </Panel>
      </Group>
    </section>
  )
}

export function LivePanel(): JSX.Element {
  const ps = useProjection()
  const { live, liveIndex, mode, status, liveBackgrounds: backgrounds, transitionMs, video, timer } = ps
  const liveVideo = live?.style === 'media' && live.slides[liveIndex]?.media?.kind === 'video'
  const liveTimer = live?.style === 'timer' ? live.slides[liveIndex]?.timer : undefined
  const on = status.open
  // modo ligero: con la proyección abierta, el monitor no reproduce otra vez el vídeo ni abre otra vez la cámara
  const light = !!useApp().settings?.ui.light
  const where = status.windowed ? `${status.displayLabel} (misma pantalla: Esc para volver)` : status.displayLabel
  const layout = useDefaultLayout({ id: 'gf-live-split', storage: localStorage })
  return (
    <section className={'panel' + (ps.rehearsal ? ' rehearsing' : '')}>
      <div className="panel-head live">
        <h2>{ps.rehearsal ? 'Ensayo' : 'En directo'}</h2>
        <span className="sub">{live?.title ?? ''}</span>
        <span className="spacer" />
        <span className={on ? 'live-state on' : 'live-state'}>{on ? `Proyectando en ${where}` : 'Proyección apagada'}</span>
      </div>
      {ps.rehearsal && (
        <div className="rehearsal-band" role="status">
          <span><b>Modo ensayo.</b> El público no ve nada de esto: la pantalla sigue como estaba.</span>
          <button onClick={() => projection.setRehearsal(false)}>Terminar ensayo</button>
        </div>
      )}
      <Group orientation="vertical" className="out-split" id="gf-live-split" defaultLayout={layout.defaultLayout} onLayoutChanged={layout.onLayoutChanged}>
        <Panel id="list" defaultSize="64" minSize="20" className="out-list">
          {live ? (
            <SlideList p={live} current={liveIndex} kind="live" onPick={(i) => projection.goTo(i)} onActivate={(i) => projection.goTo(i)} />
          ) : (
            <div className="box">Aquí verás las diapositivas de lo que está en pantalla</div>
          )}
        </Panel>
        <Separator />
        <Panel id="output" defaultSize="36" minSize="18" className="out-area">
          <div className="monitor-wrap">
            <div className={`monitor live${on ? ' on' : ''} has-slide`}>
              <span className="badge">LIVE</span>
              {live || mode !== 'show' || backgrounds.song || ps.alert || ps.clock ? (
                <SlideView presentation={live} index={liveIndex} mode={live || mode !== 'show' ? mode : backgrounds.song ? 'clear' : 'black'} backgrounds={backgrounds} motion={!(light && on)} transition={transitionMs} video={video} audio={!on} timer={timer} alert={ps.alert} clock={ps.clock} />
              ) : (
                <div className="monitor-idle">
                  <img src={logo} alt="" draggable={false} />
                  <span>Nada en pantalla</span>
                </div>
              )}
            </div>
          </div>
          <div className="out-info" aria-label="Controles de directo">
            {live && !liveVideo && !liveTimer && <span>Diapositiva {liveIndex + 1} de {live.slides.length}</span>}
            <div className={'out-modes' + (liveVideo || liveTimer ? ' compact' : '')}>
              <button className={mode === 'black' ? 'active' : ''} onClick={() => projection.toggleMode('black')} title="Pantalla en negro (B)"><Square size={13} fill="currentColor" /> Negro</button>
              <button className={mode === 'white' ? 'active' : ''} onClick={() => projection.toggleMode('white')} title="Pantalla en blanco (W)"><SquareDashed size={13} /> Blanco</button>
              <button className={mode === 'clear' ? 'active' : ''} onClick={() => projection.toggleMode('clear')} title="Quita el texto y deja el fondo (C)"><MonitorOff size={13} /> Limpiar</button>
            </div>
            {liveVideo && mode === 'show' && <VideoControls />}
            {liveTimer && <TimerControls countdown={liveTimer.kind === 'countdown'} clock={liveTimer.kind === 'clock'} />}
            <span className="spacer" />
            <EmergencyButton />
            <div className="out-nav">
              <button className="icon" disabled={!live || liveIndex === 0} onClick={projection.prev} title="Diapositiva anterior (←)"><ChevronLeft size={16} /></button>
              <button className="icon" disabled={!live || liveIndex >= live.slides.length - 1} onClick={projection.next} title="Diapositiva siguiente (→ o Espacio)"><ChevronRight size={16} /></button>
            </div>
          </div>
        </Panel>
      </Group>
    </section>
  )
}

/** Lista de diapositivas: número con un icono del fondo, cabecera del color de la sección y el texto completo. */
function SlideList({ p, current, kind, onPick, onActivate }: {
  p: Presentation
  current: number
  kind: 'prep' | 'live'
  onPick(i: number): void
  onActivate(i: number): void
}): JSX.Element {
  const { backgrounds, liveBackgrounds } = useProjection()
  const bgs = kind === 'live' ? liveBackgrounds : backgrounds
  useEffect(() => {
    document.querySelector(`.thumbs.${kind} .thumb.cur`)?.scrollIntoView({ block: 'nearest' })
  }, [current, kind, p])
  return (
    <div className={`thumbs slist ${kind}`} role="listbox" aria-label="Diapositivas">
      {p.slides.map((s, i) => {
        const sec = p.style === 'bible' ? null : sectionKind(s.label)
        const head = s.label ?? (p.style === 'bible' ? s.footer : undefined) ?? `Diapositiva ${i + 1}`
        return (
          <button
            key={s.id + i}
            role="option"
            aria-selected={i === current}
            className={`thumb srow${i === current ? ' cur' : ''}`}
            onClick={() => onPick(i)}
            onDoubleClick={() => onActivate(i)}
            title={kind === 'prep' ? 'Clic: elegir · Doble clic: enviar a directo' : 'Clic: proyectar esta diapositiva'}
          >
            <span className="sr-num">
              <b>{i + 1}</b>
              {/* icono con el fondo de la diapositiva (fotograma fijo) */}
              <span className="sr-ico"><SlideView presentation={p} index={i} mode={s.media ? 'show' : 'clear'} backgrounds={bgs} thumb /></span>
            </span>
            <span className="sr-body">
              <span className={'cap sr-head' + (sec ? ' sec-' + sec : ' sec-none')}>{head}</span>
              <span className="sr-text">{s.text}</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}

/** Controles del temporizador en directo: pausa, volver a empezar y ±1 minuto (cuentas atrás). */
function TimerControls({ countdown, clock: isClock }: { countdown: boolean; clock: boolean }): JSX.Element | null {
  const { timer } = useProjection()
  if (isClock) return null
  return (
    <div className="vctl tctl" aria-label="Controles del temporizador">
      <div className="vctl-row">
        <button className="icon" onClick={projection.timerPlayPause} title={timer.pausedAt ? 'Seguir' : 'Pausa'}>
          {timer.pausedAt ? <Play size={15} /> : <Pause size={15} />}
        </button>
        <button className="icon" onClick={projection.timerRestart} title="Volver a empezar"><RotateCcw size={15} /></button>
        {countdown && (
          <>
            <button onClick={() => projection.timerAdd(-60)} title="Quitar un minuto">−1′</button>
            <button onClick={() => projection.timerAdd(60)} title="Añadir un minuto">+1′</button>
          </>
        )}
      </div>
    </div>
  )
}

const clock = (t: number): string => (Number.isFinite(t) ? `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}` : '0:00')

/**
 * Controles del vídeo en directo: reproducir/pausa, volver a empezar, repetir y volumen.
 * El tiempo se lee del vídeo del monitor En directo, que va a la par que la proyección.
 */
function VideoControls(): JSX.Element {
  const { video } = useProjection()
  const [t, setT] = useState({ cur: 0, dur: 0 })
  useEffect(() => {
    const id = setInterval(() => {
      const v = document.querySelector<HTMLVideoElement>('.monitor.live video.sv-media')
      if (v) setT({ cur: v.currentTime, dur: v.duration })
    }, 400)
    return () => clearInterval(id)
  }, [])
  return (
    <div className="vctl" aria-label="Controles del vídeo">
      <div className="vctl-row">
        <button className="icon" onClick={projection.videoPlayPause} title={video.paused ? 'Reproducir' : 'Pausa'}>
          {video.paused ? <Play size={15} /> : <Pause size={15} />}
        </button>
        <button className="icon" onClick={projection.videoRestart} title="Volver al principio"><RotateCcw size={15} /></button>
        <button className={'icon' + (video.loop ? ' active' : '')} onClick={projection.videoLoop} title="Repetir al terminar"><Repeat size={15} /></button>
        <span className="vctl-time">{clock(t.cur)} / {clock(t.dur)}</span>
      </div>
      <div className="vctl-row">
        <button className="icon" onClick={() => projection.videoVolume(video.volume > 0 ? 0 : 1)} title={video.volume > 0 ? 'Silenciar' : 'Con sonido'}>
          {video.volume > 0 ? <Volume2 size={15} /> : <VolumeX size={15} />}
        </button>
        <input type="range" min={0} max={100} value={Math.round(video.volume * 100)} onChange={(e) => projection.videoVolume(Number(e.target.value) / 100)} title="Volumen" aria-label="Volumen" />
      </div>
    </div>
  )
}