import { useEffect, useState } from 'react'
import { ChevronDown, TriangleAlert, ChevronLeft, ChevronRight, Pause, Play, Repeat, RotateCcw, Volume2, VolumeX } from 'lucide-react'
import { Group, Panel, Separator, useDefaultLayout } from 'react-resizable-panels'
import type { Presentation, TimerConfig, VideoControl } from '@shared/types'
import { untilTarget } from '@shared/timer'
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
  // vídeo en Preparado: en pausa hasta que se pulsa ▶; se vuelve a poner en pausa al cambiar de elemento
  const prepVideo = preview?.style === 'media' && preview.slides[previewIndex]?.media?.kind === 'video' ? preview.slides[previewIndex].media!.mediaId : null
  const [pv, setPv] = useState<VideoControl>({ paused: true, volume: 0, loop: false, restart: 0, at: 0 })
  useEffect(() => setPv((v) => ({ ...v, paused: true })), [prepVideo])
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
            <div className="box hint-box">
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
              {preview && !noSlides && <SlideView presentation={preview} index={previewIndex} backgrounds={backgrounds} live motion={!!prepVideo} bgMotion={false} video={prepVideo ? pv : undefined} />}
              {!preview && pending && <SlideView presentation={null} index={0} mode="clear" backgrounds={backgrounds} />}
            </div>
          </div>
          <div className="out-info">
            <b className="out-title">{preview?.title ?? ''}</b>
            {prepVideo ? (
              <PrepVideoControls paused={pv.paused} onPlayPause={() => setPv((v) => ({ ...v, paused: !v.paused }))} onSeek={(t) => setPv((v) => ({ ...v, restart: v.restart + 1, at: t }))} />
            ) : (
              preview && !noSlides && <span>Diapositiva {previewIndex + 1} de {total}</span>
            )}
            {pending ? (
              <span className="pending-bg">Fondo nuevo: pulsa «Enviar a directo» (o Intro) para ponerlo en la pantalla</span>
            ) : (
              <span className="muted hint">Doble clic en una diapositiva o «Enviar a directo» para proyectarla</span>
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
            <div className="box hint-box">Aquí verás las diapositivas de lo que está en pantalla</div>
          )}
        </Panel>
        <Separator />
        <Panel id="output" defaultSize="36" minSize="18" className="out-area">
          <div className="monitor-wrap">
            <div className={`monitor live${on ? ' on' : ''} has-slide`}>
              {live || mode !== 'show' || backgrounds.song || ps.alert || ps.clock ? (
                <SlideView presentation={live} index={liveIndex} mode={live || mode !== 'show' ? mode : backgrounds.song ? 'clear' : 'black'} backgrounds={backgrounds} motion={!(light && on)} bgMotion={!on} transition={transitionMs} video={video} audio={!on} timer={timer} alert={ps.alert} clock={ps.clock} />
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
            {liveVideo && mode === 'show' && <VideoControls />}
            {liveTimer && <TimerControls cfg={liveTimer} />}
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

/** Barra del temporizador: cuánto lleva y cuánto falta; en las cuentas atrás se arrastra para cambiarlo. */
function TimerBar({ cfg }: { cfg: TimerConfig }): JSX.Element | null {
  const { timer } = useProjection()
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(id)
  }, [])
  const at = timer.pausedAt ?? now
  const elapsed = Math.max(0, (at - timer.startedAt) / 1000)
  if (cfg.kind === 'countdown') return <Timeline cur={Math.min(elapsed, cfg.seconds)} dur={cfg.seconds} onSeek={projection.timerSet} label="Tiempo del temporizador (arrastre para cambiarlo)" />
  if (cfg.kind === 'until') {
    const target = untilTarget(cfg.until, timer.startedAt)
    const total = Math.max(1, (target - timer.startedAt) / 1000)
    return <Timeline cur={Math.min(elapsed, total)} dur={total} onSeek={() => {}} disabled label="Tiempo hasta la hora elegida" />
  }
  return <span className="vctl-time">{clock(elapsed)}</span>
}

/** Controles del temporizador en directo: pausa, volver a empezar, barra de tiempo y ±1 minuto (cuentas atrás). */
function TimerControls({ cfg }: { cfg: TimerConfig }): JSX.Element | null {
  const { timer } = useProjection()
  const countdown = cfg.kind === 'countdown'
  if (cfg.kind === 'clock') return null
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
        <TimerBar cfg={cfg} />
      </div>
    </div>
  )
}

const clock = (t: number): string => (Number.isFinite(t) && t > 0 ? `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}` : '0:00')

/**
 * Línea de tiempo: barra que avanza sola y se arrastra para saltar. Mientras se arrastra no la mueve el vídeo,
 * y el salto se hace al soltar (también con las flechas del teclado).
 */
function Timeline({ cur, dur, onSeek, label, disabled }: { cur: number; dur: number; onSeek(t: number): void; label: string; disabled?: boolean }): JSX.Element {
  const [drag, setDrag] = useState<number | null>(null)
  const max = Number.isFinite(dur) && dur > 0 ? dur : 0
  const value = Math.min(max, Math.max(0, drag ?? cur))
  const commit = (): void => {
    if (drag !== null) onSeek(drag)
    setDrag(null)
  }
  return (
    <div className="tline">
      <input
        type="range" min={0} max={max || 1} step={0.1} value={value} disabled={disabled || !max}
        aria-label={label} title={label}
        style={{ ['--p' as string]: `${max ? (value / max) * 100 : 0}%` }}
        onChange={(e) => setDrag(Number(e.target.value))}
        onPointerUp={commit} onKeyUp={commit} onBlur={commit}
      />
      <span className="vctl-time">{clock(value)} / {clock(max)}</span>
    </div>
  )
}

/** Lee el tiempo del vídeo que hay dentro de un monitor (se actualiza 4 veces por segundo, sin redibujar más). */
function useVideoTime(selector: string): { cur: number; dur: number } {
  const [t, setT] = useState({ cur: 0, dur: 0 })
  useEffect(() => {
    const id = setInterval(() => {
      const v = document.querySelector<HTMLVideoElement>(selector)
      // algunos vídeos (grabados en directo, .webm) no dicen su duración: se usa lo que se puede recorrer o lo ya cargado
      const end = (r: TimeRanges): number => (r.length ? r.end(r.length - 1) : 0)
      const dur = v ? (Number.isFinite(v.duration) ? v.duration : Math.max(end(v.seekable), end(v.buffered), v.currentTime)) : 0
      const next = v ? { cur: v.currentTime, dur } : { cur: 0, dur: 0 }
      setT((p) => (Math.abs(p.cur - next.cur) < 0.05 && p.dur === next.dur ? p : next))
    }, 250)
    return () => clearInterval(id)
  }, [selector])
  return t
}

/**
 * Vídeo en Preparado: se puede ver y recorrer antes de proyectarlo (sin sonido y solo en este monitor).
 * Al enviarlo a directo empieza desde el principio.
 */
function PrepVideoControls({ paused, onPlayPause, onSeek }: { paused: boolean; onPlayPause(): void; onSeek(t: number): void }): JSX.Element {
  const t = useVideoTime('.monitor.prep video.sv-media')
  return (
    <div className="vctl" aria-label="Vídeo en Preparado">
      <div className="vctl-row">
        <button className="icon" onClick={onPlayPause} title={paused ? 'Ver el vídeo aquí (sin sonido)' : 'Pausa'}>
          {paused ? <Play size={15} /> : <Pause size={15} />}
        </button>
        <Timeline cur={t.cur} dur={t.dur} onSeek={onSeek} label="Recorrer el vídeo en Preparado" />
      </div>
    </div>
  )
}

/**
 * Controles del vídeo en directo: reproducir/pausa, volver a empezar, repetir, línea de tiempo y volumen.
 * El tiempo se lee del vídeo del monitor En directo, que va a la par que la proyección.
 */
function VideoControls(): JSX.Element {
  const { video } = useProjection()
  const t = useVideoTime('.monitor.live video.sv-media')
  return (
    <div className="vctl" aria-label="Controles del vídeo">
      <div className="vctl-row">
        <button className="icon" onClick={projection.videoPlayPause} title={video.paused ? 'Reproducir' : 'Pausa'}>
          {video.paused ? <Play size={15} /> : <Pause size={15} />}
        </button>
        <button className="icon" onClick={projection.videoRestart} title="Volver al principio"><RotateCcw size={15} /></button>
        <button className={'icon' + (video.loop ? ' active' : '')} onClick={projection.videoLoop} title="Repetir al terminar"><Repeat size={15} /></button>
        <Timeline cur={t.cur} dur={t.dur} onSeek={projection.videoSeek} label="Línea de tiempo del vídeo en directo" />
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