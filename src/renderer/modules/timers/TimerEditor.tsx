import { useMemo, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { DEFAULT_TIMER, TIMER_ANIM_LABEL, TIMER_FONTS, TIMER_KIND_LABEL, TIMER_STYLE_LABEL } from '@shared/timer'
import { timerPresentation } from '@shared/slides'
import type { Timer, TimerConfig, TimerRun } from '@shared/types'
import { api } from '../../api'
import { Dialog } from '../../components/Dialog'
import { SlideView } from '../../components/SlideView'
import { TimerView } from '../../components/TimerView'
import { useApp } from '../../state/AppState'
import { useProjection } from '../../state/projection'
import { timersChanged } from '../../state/timers'

const COLORS = ['#e0201e', '#f2a516', '#2f8cff', '#21b573', '#a560f0', '#ffffff']
const TEXT_COLORS = ['#ffffff', '#ffe08a', '#d7e6ff', '#111418']
const BG_COLORS = ['#000000', '#1f2228', '#0d2440', '#3a0b0b', '#0e3326', '#2b1a40', '#ffffff']

/**
 * Ventana de edición de un temporizador: tipo, duración, estilo, letra, colores, textos y animación.
 * La vista previa corre de verdad y lleva el fondo de los temporizadores (pestaña Fondos).
 */
export function TimerEditor({ timer, onClose, onSaved }: { timer?: Timer; onClose(): void; onSaved?(t: Timer): void }): JSX.Element {
  const { run } = useApp()
  const { backgrounds } = useProjection()
  const [name, setName] = useState(timer?.name ?? '')
  const [cfg, setCfg] = useState<TimerConfig>(() => (timer ? { ...DEFAULT_TIMER, ...timer } : DEFAULT_TIMER))
  const [preview, setPreview] = useState<TimerRun>(() => ({ startedAt: Date.now(), pausedAt: null }))
  const set = (p: Partial<TimerConfig>): void => setCfg((c) => ({ ...c, ...p }))
  const restart = (): void => setPreview({ startedAt: Date.now(), pausedAt: null })

  const p = useMemo(() => timerPresentation({ ...cfg, id: 'preview', name: name || 'Temporizador', createdAt: '' }), [cfg, name])
  const mins = Math.floor(cfg.seconds / 60)
  const secs = cfg.seconds % 60
  const setDuration = (m: number, s: number): void => {
    set({ seconds: Math.max(1, Math.min(24 * 3600, Math.round(m) * 60 + Math.round(s))) })
    restart()
  }
  const save = (): void =>
    void run(async () => {
      const t = await api('timers:save', { ...cfg, name: name.trim() }, timer?.id)
      timersChanged()
      onSaved?.(t)
      onClose()
    }, timer ? 'Temporizador guardado' : 'Temporizador creado')

  const countdown = cfg.kind === 'countdown' || cfg.kind === 'until'
  return (
    <Dialog
      title={timer ? `Editar temporizador «${timer.name}»` : 'Nuevo temporizador'}
      wide
      onClose={onClose}
      footer={
        <>
          <button onClick={onClose}>Cancelar</button>
          <button className="primary" disabled={!name.trim()} onClick={save}>Aceptar</button>
        </>
      }
    >
      <div className="tm-ed">
        <div className="tm-prev">
          <div className="tm-screen">
            <SlideView presentation={p} index={0} backgrounds={backgrounds} timer={preview} />
          </div>
          <div className="tm-prev-bar">
            <button onClick={restart} title="Volver a empezar la vista previa"><RotateCcw size={14} /> Volver a empezar</button>
            <span className="muted">Así se verá en la pantalla.</span>
          </div>
          <div className="tm-styles" role="radiogroup" aria-label="Estilo">
            {(Object.keys(TIMER_STYLE_LABEL) as TimerConfig['style'][]).map((s) => (
              <button key={s} role="radio" aria-checked={cfg.style === s} className={'tm-style' + (cfg.style === s ? ' on' : '')} onClick={() => set({ style: s })} title={TIMER_STYLE_LABEL[s]}>
                <span className="tm-mini">
                  <TimerView cfg={{ ...cfg, style: s, title: '' }} run={null} still />
                </span>
                <span>{TIMER_STYLE_LABEL[s]}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="feed-form tm-form">
          <div className="field">
            <label htmlFor="tm-name">Nombre</label>
            <input id="tm-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej.: Antes del culto" autoFocus />
          </div>
          <fieldset>
            <legend>Tiempo</legend>
            <div className="tm-kinds" role="radiogroup" aria-label="Tipo">
              {(Object.keys(TIMER_KIND_LABEL) as TimerConfig['kind'][]).map((k) => (
                <button key={k} role="radio" aria-checked={cfg.kind === k} className={cfg.kind === k ? 'on' : ''} onClick={() => { set({ kind: k }); restart() }}>
                  {TIMER_KIND_LABEL[k]}
                </button>
              ))}
            </div>
            {cfg.kind === 'countdown' && (
              <div className="field row">
                <label htmlFor="tm-min">Duración</label>
                <input id="tm-min" className="tm-num" type="number" min={0} max={1440} value={mins} onChange={(e) => setDuration(Number(e.target.value) || 0, secs)} />
                <span className="muted">min</span>
                <input id="tm-sec" className="tm-num" type="number" min={0} max={59} value={secs} onChange={(e) => setDuration(mins, Math.min(59, Number(e.target.value) || 0))} />
                <span className="muted">s</span>
                <span className="tm-quick">
                  {[1, 3, 5, 10, 15].map((m) => (
                    <button key={m} className={cfg.seconds === m * 60 ? 'on' : ''} onClick={() => setDuration(m, 0)}>{m}′</button>
                  ))}
                </span>
              </div>
            )}
            {cfg.kind === 'until' && (
              <div className="field row">
                <label htmlFor="tm-until">Hasta las</label>
                <input id="tm-until" type="time" value={cfg.until} onChange={(e) => e.target.value && set({ until: e.target.value })} />
              </div>
            )}
            {cfg.kind === 'clock' && (
              <label className="check"><input type="checkbox" checked={cfg.showSeconds} onChange={(e) => set({ showSeconds: e.target.checked })} /> Mostrar los segundos</label>
            )}
          </fieldset>
          <fieldset>
            <legend>Aspecto</legend>
            <div className="field row">
              <label htmlFor="tm-font">Letra</label>
              <select id="tm-font" value={cfg.font} onChange={(e) => set({ font: e.target.value })} style={{ fontFamily: cfg.font }}>
                {TIMER_FONTS.map((f) => (
                  <option key={f} value={f} style={{ fontFamily: f }}>{f}</option>
                ))}
              </select>
            </div>
            <div className="field row">
              <label>Color</label>
              <Swatches list={COLORS} value={cfg.color} onChange={(color) => set({ color })} label="Color de la gráfica" />
            </div>
            <div className="field row">
              <label>Texto</label>
              <Swatches list={TEXT_COLORS} value={cfg.textColor} onChange={(textColor) => set({ textColor })} label="Color del texto" />
            </div>
            <div className="field row">
              <label htmlFor="tm-anim">Animación</label>
              <select id="tm-anim" value={cfg.anim} onChange={(e) => set({ anim: e.target.value as TimerConfig['anim'] })}>
                {(Object.keys(TIMER_ANIM_LABEL) as TimerConfig['anim'][]).map((a) => (
                  <option key={a} value={a}>{TIMER_ANIM_LABEL[a]}</option>
                ))}
              </select>
            </div>
          </fieldset>
          <fieldset>
            <legend>Fondo</legend>
            <div className="tm-kinds" role="radiogroup" aria-label="Fondo">
              <button role="radio" aria-checked={!cfg.bg} className={!cfg.bg ? 'on' : ''} onClick={() => set({ bg: null })} title="El que elijas en la pestaña Fondos → «Temporizadores»">El de Fondos</button>
              <button role="radio" aria-checked={!!cfg.bg} className={cfg.bg ? 'on' : ''} onClick={() => set({ bg: cfg.bg ?? '#000000' })}>Color liso</button>
            </div>
            {cfg.bg && (
              <div className="field row">
                <label>Color</label>
                <Swatches list={BG_COLORS} value={cfg.bg} onChange={(bg) => set({ bg })} label="Color del fondo" />
              </div>
            )}
          </fieldset>
          <fieldset>
            <legend>Textos</legend>
            <div className="field row">
              <label htmlFor="tm-title">Encima</label>
              <input id="tm-title" value={cfg.title} onChange={(e) => set({ title: e.target.value })} placeholder="Ej.: Empezamos en (vacío = sin texto)" />
            </div>
            {countdown && (
              <>
                <div className="field row">
                  <label htmlFor="tm-end">Al terminar</label>
                  <select id="tm-end" value={cfg.end} onChange={(e) => set({ end: e.target.value as TimerConfig['end'] })}>
                    <option value="text">Muestra un texto</option>
                    <option value="zero">Se queda en 0:00</option>
                    <option value="negative">Sigue contando en negativo</option>
                  </select>
                </div>
                {cfg.end === 'text' && (
                  <div className="field row">
                    <label htmlFor="tm-endtext">Texto final</label>
                    <input id="tm-endtext" value={cfg.endText} onChange={(e) => set({ endText: e.target.value })} placeholder="Ej.: ¡Bienvenidos!" />
                  </div>
                )}
              </>
            )}
          </fieldset>
          <p className="muted feed-help">Los temporizadores no tienen sonido.</p>
        </div>
      </div>
    </Dialog>
  )
}

function Swatches({ list, value, onChange, label }: { list: string[]; value: string; onChange(c: string): void; label: string }): JSX.Element {
  return (
    <span className="tm-swatches" role="radiogroup" aria-label={label}>
      {list.map((c) => (
        <button key={c} role="radio" aria-checked={value.toLowerCase() === c} className={'tm-sw' + (value.toLowerCase() === c ? ' on' : '')} style={{ background: c }} onClick={() => onChange(c)} title={c} />
      ))}
      <input type="color" value={value} onChange={(e) => onChange(e.target.value)} title="Otro color" aria-label={`${label}: otro color`} />
    </span>
  )
}
