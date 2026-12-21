import { useEffect } from 'react'
import { ChevronLeft, ChevronRight, MonitorOff, Square, SquareDashed } from 'lucide-react'
import type { Presentation } from '@shared/types'
import { sectionKind } from '@shared/slides'
import logo from '../../assets/logo-256.png'
import { errMsg } from '../../api'
import { SlideView } from '../../components/SlideView'
import { useApp } from '../../state/AppState'
import { itemToPresentation } from '../../state/loaders'
import { backgroundPending, projection, useProjection } from '../../state/projection'

/**
 * Paneles Preparado / En directo.
 * Preparado: lo elegido en el servicio o en la biblioteca; clic elige diapositiva, doble clic (o Intro) la envía a directo.
 * En directo: lo que se ve en la pantalla; clic en una diapositiva la proyecta.
 */
export function PreviewPanel(): JSX.Element {
  const { service, selectedItemId, settings, songsRevision, notify } = useApp()
  const state = useProjection()
  const { preview, previewIndex, previewItemId, backgrounds } = state
  const item = service?.items.find((i) => i.id === selectedItemId)
  const itemKey = item ? `${item.id}|${item.refId}|${JSON.stringify(item.data)}` : ''

  // Al elegir un elemento del servicio se carga en Preparado.
  useEffect(() => {
    if (!item) return
    let alive = true
    itemToPresentation(item, settings)
      .then((p) => alive && projection.setPreview(p, item.id, previewItemId === item.id ? previewIndex : 0))
      .catch((e) => alive && notify(`No se pudo preparar «${item.title}»: ${errMsg(e)}`, 'error'))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemKey, songsRevision, settings?.projection])

  const pending = backgroundPending(state)
  const empty = !preview && !pending
  const noSlides = preview && preview.slides.length === 0
  return (
    <section className="panel">
      <div className="panel-head prep">
        <h2>Preparado</h2>
        <span className="sub">{preview?.title ?? item?.title ?? ''}</span>
      </div>
      <div className="monitor-wrap">
        <div className={`monitor prep${(preview && !noSlides) || (!preview && pending) ? ' has-slide' : ''}`}>
          <span className="badge">PREVIA</span>
          {empty && <span>{item ? 'Este tipo de elemento todavía no se puede proyectar' : 'Selecciona un elemento del servicio o de la biblioteca'}</span>}
          {noSlides && <span>«{preview.title}» no tiene letra. Edítala para crear sus diapositivas.</span>}
          {preview && !noSlides && <SlideView presentation={preview} index={previewIndex} backgrounds={backgrounds} />}
          {!preview && pending && <SlideView presentation={null} index={0} mode="clear" backgrounds={backgrounds} />}
        </div>
      </div>
      <div className="controls">
        {pending ? (
          <span className="pending-bg">Fondo nuevo en Preparado: pulsa «Enviar a directo» (o Intro) para ponerlo en la pantalla</span>
        ) : (
          <span className="muted">Doble clic en una diapositiva o «Enviar a directo» (arriba) para proyectarla</span>
        )}
        <span className="spacer" />
        {preview && !noSlides && <span className="muted">Diapositiva {previewIndex + 1} de {preview.slides.length}</span>}
      </div>
      <div className="next-slot">
        <span className="label">Diapositivas</span>
        {preview && !noSlides ? (
          <Thumbs
            p={preview}
            current={previewIndex}
            kind="prep"
            onPick={(i) => projection.selectPreview(i)}
            onActivate={(i) => projection.goLive(i)}
          />
        ) : (
          <div className="box">Aquí aparecerán las diapositivas del elemento elegido</div>
        )}
      </div>
    </section>
  )
}

export function LivePanel(): JSX.Element {
  const { live, liveIndex, mode, status, liveBackgrounds: backgrounds, transitionMs } = useProjection()
  const on = status.open
  const where = status.windowed ? `${status.displayLabel} (misma pantalla: Esc para volver)` : status.displayLabel
  return (
    <section className="panel">
      <div className="panel-head live">
        <h2>En directo</h2>
        <span className="sub">{live?.title ?? ''}</span>
        <span className="spacer" />
        <span className={on ? 'live-state on' : 'live-state'}>{on ? `Proyectando en ${where}` : 'Proyección apagada'}</span>
      </div>
      <div className="monitor-wrap">
        <div className={`monitor live${on ? ' on' : ''} has-slide`}>
          <span className="badge">LIVE</span>
          {live || mode !== 'show' || backgrounds.song ? (
            <SlideView presentation={live} index={liveIndex} mode={live || mode !== 'show' ? mode : 'clear'} backgrounds={backgrounds} motion transition={transitionMs} />
          ) : (
            <div className="monitor-idle">
              <img src={logo} alt="" draggable={false} />
              <span>Nada en pantalla</span>
            </div>
          )}
        </div>
      </div>
      <div className="controls" aria-label="Controles de directo">
        <button className="icon" disabled={!live || liveIndex === 0} onClick={projection.prev} title="Diapositiva anterior (←)"><ChevronLeft size={16} /></button>
        <button className="icon" disabled={!live || liveIndex >= live.slides.length - 1} onClick={projection.next} title="Diapositiva siguiente (→ o Espacio)"><ChevronRight size={16} /></button>
        <span className="sep" />
        <button className={mode === 'black' ? 'active' : ''} onClick={() => projection.toggleMode('black')} title="Pantalla en negro (B)"><Square size={14} fill="currentColor" /> Negro</button>
        <button className={mode === 'white' ? 'active' : ''} onClick={() => projection.toggleMode('white')} title="Pantalla en blanco (W)"><SquareDashed size={14} /> Blanco</button>
        <button className={mode === 'clear' ? 'active' : ''} onClick={() => projection.toggleMode('clear')} title="Quita el texto y deja el fondo (C)"><MonitorOff size={14} /> Limpiar</button>
        <span className="spacer" />
        {live && <span className="muted">Diapositiva {liveIndex + 1} de {live.slides.length}</span>}
      </div>
      <div className="next-slot">
        <span className="label">Diapositivas</span>
        {live ? (
          <Thumbs p={live} current={liveIndex} kind="live" onPick={(i) => projection.goTo(i)} onActivate={(i) => projection.goTo(i)} />
        ) : (
          <div className="box">Aquí verás las diapositivas de lo que está en pantalla</div>
        )}
      </div>
    </section>
  )
}

function Thumbs({ p, current, kind, onPick, onActivate }: {
  // las miniaturas muestran el fondo con un fotograma fijo (sin reproducir vídeo)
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
    <div className={`thumbs ${kind}`} role="listbox" aria-label="Diapositivas">
      {p.slides.map((s, i) => (
        <button
          key={s.id + i}
          role="option"
          aria-selected={i === current}
          className={`thumb${i === current ? ' cur' : ''}`}
          onClick={() => onPick(i)}
          onDoubleClick={() => onActivate(i)}
          title={kind === 'prep' ? 'Clic: elegir · Doble clic: enviar a directo' : 'Clic: proyectar esta diapositiva'}
        >
          <SlideView presentation={p} index={i} backgrounds={bgs} thumb />
          <span className={'cap' + (sectionKind(s.label) ? ' sec-' + sectionKind(s.label) : '')}>
            <b>{i + 1}</b>
            {s.label && <span>{s.label}</span>}
          </span>
        </button>
      ))}
    </div>
  )
}
