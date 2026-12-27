/**
 * Botón «Kairós» de la barra (al lado de «Reloj»): programar que algo se proyecte a una hora o dentro de un tiempo.
 * Se puede programar: temporizadores, lo de la pestaña Medios (vídeos, imágenes, fuentes) y fondos.
 * Al abrirlo se ve lo programado y cuánto falta; también sale en la barra de abajo (KairosChip).
 */
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { Cctv, Film, Hourglass, Image, Timer, Wallpaper, X } from 'lucide-react'
import { atClock, atDelay, clockOf, leftText, type KairosPlan, type KairosWhat } from '@shared/kairos'
import { useApp } from '../../state/AppState'
import { kairos, useKairos } from '../../state/kairos'
import { useMedia } from '../../state/media'
import { useFeeds } from '../../state/feeds'
import { useTimers } from '../../state/timers'
import { Popover } from '../media/MediaTile'
import { feedThumb, mediaThumb, ThumbSelect, timerThumb } from '../../components/ThumbSelect'
import './kairos.css'

const ic = { size: 24, strokeWidth: 1.9 }
export const KAIROS_TIP = 'Kairós: palabra griega de la Biblia que significa «el momento oportuno».\nProyecta algo a una hora o dentro de un tiempo.'

const ICON: Record<KairosWhat['type'], typeof Film> = { media: Film, feed: Cctv, timer: Timer, background: Wallpaper }

/** Re-dibuja cada segundo solo mientras `on` (para la cuenta de lo que falta). */
function useSecond(on: boolean): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!on) return
    setNow(Date.now())
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [on])
  return now
}

export function KairosButton(): JSX.Element {
  const plans = useKairos()
  const [open, setOpen] = useState(false)
  const btn = useRef<HTMLButtonElement>(null)
  const now = useSecond(plans.length > 0)
  const next = plans[0]
  return (
    <div className="ovpick">
      <button
        ref={btn}
        className={'tb-btn tb-kairos' + (next ? ' active' : '') + (open ? ' open' : '')}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        title={next ? `${KAIROS_TIP}\n\nA las ${clockOf(next.at)}: ${next.title}` : KAIROS_TIP}
      >
        <Hourglass {...ic} />
        <span>{next ? leftText(next.at - now) : 'Kairós'}</span>
      </button>
      <Popover open={open} onClose={() => setOpen(false)} anchor={btn} className="ovpop kairospop">
        {open && <KairosPanel />}
      </Popover>
    </div>
  )
}

function PlanRow({ p, now, thumb }: { p: KairosPlan; now: number; thumb?: ReactNode }): JSX.Element {
  const Icon = ICON[p.what.type]
  return (
    <div className="kr-row">
      {thumb ? <span className="tsel-th kr-th">{thumb}</span> : <Icon size={16} />}
      <span className="kr-txt">
        <b title={p.title}>{p.title}</b>
        <small>
          {p.what.type === 'background' ? 'Fondo' : 'Se proyecta'} a las {clockOf(p.at)} · faltan <span className="kr-left">{leftText(p.at - now)}</span>
        </small>
      </span>
      <button className="kr-x" onClick={() => kairos.remove(p.id)} title="Cancelar" aria-label={`Cancelar ${p.title}`}><X size={15} /></button>
    </div>
  )
}

interface Option { key: string; what: KairosWhat; title: string; img?: boolean; thumb: ReactNode }
const keyOf = (w: KairosWhat): string => (w.type === 'background' ? 'bg:' : w.type + ':') + w.id

function KairosPanel(): JSX.Element {
  const { notify } = useApp()
  const plans = useKairos()
  const now = useSecond(true)
  const timers = useTimers()
  const videos = useMedia('video', 'media').items
  const images = useMedia('image', 'media').items
  const feeds = useFeeds()
  const bgs = useMedia(undefined, 'backgrounds').items
  const groups: { label: string; items: Option[] }[] = [
    { label: 'Temporizadores', items: timers.map((t) => ({ key: 'timer:' + t.id, what: { type: 'timer', id: t.id }, title: t.name, thumb: timerThumb(t) })) },
    { label: 'Vídeos', items: videos.map((m) => ({ key: 'media:' + m.id, what: { type: 'media', id: m.id }, title: m.name, thumb: mediaThumb(m) })) },
    { label: 'Imágenes', items: images.map((m) => ({ key: 'media:' + m.id, what: { type: 'media', id: m.id }, title: m.name, img: true, thumb: mediaThumb(m) })) },
    { label: 'Fuentes', items: feeds.map((f) => ({ key: 'feed:' + f.id, what: { type: 'feed', id: f.id }, title: f.name, thumb: feedThumb(f) })) },
    { label: 'Fondos de canciones y versículos', items: bgs.map((m) => ({ key: 'bg:' + m.id, what: { type: 'background', id: m.id }, title: m.name, thumb: mediaThumb(m) })) }
  ]
  const all = groups.flatMap((g) => g.items)
  const [pick, setPick] = useState('')
  const [mode, setMode] = useState<'clock' | 'delay'>(() => (localStorage.getItem('gf.kairos.mode') === 'delay' ? 'delay' : 'clock'))
  const [hhmm, setHhmm] = useState(() => clockOf(Math.ceil((Date.now() + 5 * 60000) / 300000) * 300000))
  const [min, setMin] = useState('5')
  const [sec, setSec] = useState('0')
  const chosen = all.find((o) => o.key === pick) ?? null
  const at = mode === 'clock' ? atClock(hhmm, now) : atDelay(Number(min), Number(sec), now)
  const setM = (m: 'clock' | 'delay'): void => {
    setMode(m)
    localStorage.setItem('gf.kairos.mode', m)
  }
  const schedule = (): void => {
    if (!chosen || at == null) return
    const real = mode === 'clock' ? atClock(hhmm, Date.now()) : atDelay(Number(min), Number(sec), Date.now())
    if (real == null) return
    kairos.add(real, chosen.what, chosen.title)
    notify(`Programado: «${chosen.title}» a las ${clockOf(real)}`)
    setPick('')
  }
  return (
    <div className="kr">
      <div className="kr-head" title={KAIROS_TIP}>
        <Hourglass size={18} />
        <span><b>Kairós</b><small>Proyectar a su hora</small></span>
      </div>
      <div className="kr-list">
        {plans.length === 0 ? (
          <p className="ovpop-empty">Nada programado. Elige abajo qué quieres proyectar y cuándo.</p>
        ) : (
          plans.map((p) => <PlanRow key={p.id} p={p} now={now} thumb={all.find((o) => o.key === keyOf(p.what))?.thumb} />)
        )}
      </div>
      <div className="kr-form">
        <label className="al-l" htmlFor="kr-what">Qué</label>
        <ThumbSelect
          id="kr-what"
          value={pick}
          onChange={setPick}
          placeholder={all.length ? 'Elige un temporizador, vídeo, imagen…' : 'No hay nada en Medios ni en Fondos'}
          options={groups.flatMap((g) => g.items.map((o) => ({ key: o.key, title: o.title, group: g.label, thumb: o.thumb })))}
        />
        <span className="al-l">Cuándo</span>
        <div className="seg">
          <button className={mode === 'clock' ? 'on' : ''} onClick={() => setM('clock')}>A las…</button>
          <button className={mode === 'delay' ? 'on' : ''} onClick={() => setM('delay')}>Dentro de…</button>
        </div>
        <span />
        {mode === 'clock' ? (
          <span className="row">
            <input id="kr-at" type="time" value={hhmm} onChange={(e) => setHhmm(e.target.value)} aria-label="Hora" />
            {at != null && <span className="muted">faltan {leftText(at - now)}</span>}
          </span>
        ) : (
          <span className="row kr-delay">
            <input id="kr-min" type="number" min={0} max={1440} value={min} onChange={(e) => setMin(e.target.value)} aria-label="Minutos" /> min
            <input id="kr-sec" type="number" min={0} max={59} value={sec} onChange={(e) => setSec(e.target.value)} aria-label="Segundos" /> s
            {at != null && <span className="muted">a las {clockOf(at)}</span>}
          </span>
        )}
      </div>
      <button className="go-live kr-go" disabled={!chosen || at == null} onClick={schedule}>
        {Icon(chosen)} Programar
      </button>
      <p className="kr-note">Si proyectas otra cosa a mano mientras se ve lo de Kairós, se quita. Lo que aún no ha llegado sigue programado.</p>
    </div>
  )
}

function Icon(o: Option | null): JSX.Element {
  if (!o) return <Hourglass size={15} />
  const I = o.img ? Image : ICON[o.what.type]
  return <I size={15} />
}

/** En la barra de abajo: lo siguiente programado y cuánto falta (la barra ya se dibuja cada segundo por la hora). */
export function KairosChip({ now }: { now: number }): JSX.Element | null {
  const plans = useKairos()
  const next = plans[0]
  if (!next) return null
  const more = plans.length > 1 ? ` (+${plans.length - 1})` : ''
  return (
    <span className="st st-kairos" title={plans.map((p) => `${clockOf(p.at)}  ${p.title}`).join('\n')}>
      <Hourglass size={13} />
      Kairós: «{next.title}» a las {clockOf(next.at)} · faltan {leftText(next.at - now)}{more}
    </span>
  )
}
