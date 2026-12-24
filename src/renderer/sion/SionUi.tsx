/**
 * Interfaz del asistente: botones propios de la barra (ajustes con el logo + «Hablar»), panel de ajustes propio
 * (no está en Configuración, decisión del usuario) y el anfitrión que aplica los ajustes y dibuja la esfera.
 */
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { DAY_NAMES, LEAD_CHOICES, type ServiceTime } from '@shared/sion/reminders'
import type { Settings } from '@shared/types'
import { Move, Mic, MicOff, RotateCcw, Volume2, VolumeX } from 'lucide-react'
import heart from '../assets/sion-heart-128.png'
import { ASSISTANTS, type AssistantId } from '@shared/sion/assistants'
import { api, errMsg } from '../api'
import { Dialog } from '../components/Dialog'
import { useApp } from '../state/AppState'
import { requestNewSong } from '../utils/newSong'
import { sion } from './controller'
import { speak, speakingLevel, SpeakerMissing } from './speaker'
import { orbText, SionOrb } from './SionOrb'
import { SionAura } from './SionAura'
import { BrainPanel, EarsPanel, MemoryList, VoicePanel } from './BrainPanel'
import { subscribeLog, todayLog } from './history'
import { warmOrb } from './orb3d'
import { getSion, subscribeSion, useSion } from './store'
import './sion.css'

const rgb = (c: number[]): string => `rgb(${c[0]},${c[1]},${c[2]})`
const DEFAULTS = { enabled: false, wake: true, button: true, assistant: 'sion', micId: '', micLabel: '', outId: '', outLabel: '', volume: 0.9, rate: 1, sensitivity: 3, size: 280, tint: 1, showText: true, position: 'bc', posX: 50, posY: 70, advanced: false, humor: 'subtle', ears: true, natural: true, silent: false, alerts: true, favorites: [], reminders: { on: false, lead: 30, times: [{ day: 0, time: '11:00' }] } }

/** Modo «colocar la esfera arrastrando»: solo se entra desde el apartado Esfera del panel. */
let placingNow = false
const placingSubs = new Set<() => void>()
function setPlacing(on: boolean): void {
  placingNow = on
  placingSubs.forEach((f) => f())
}
const usePlacing = (): boolean =>
  useSyncExternalStore(
    (f) => {
      placingSubs.add(f)
      return () => placingSubs.delete(f)
    },
    () => placingNow
  )

const ACTIVE = new Set(['waking', 'listening', 'processing', 'executing', 'speaking', 'error'])

type SionCfg = { enabled: boolean; assistant: string; size: number; tint: number; position: string; posX: number; posY: number; showText?: boolean; silent?: boolean }

/**
 * Puente con la esfera flotante (encima de otros programas): manda el estado del asistente al proceso principal, que
 * la enseña solo si está activo y GOD'S FAM no tiene el foco. Devuelve true si GOD'S FAM está detrás (entonces la esfera
 * de dentro no se pinta: se ve la flotante). Nivel de la voz como mucho 15 veces por segundo y solo en ese caso.
 */
function useFloatBridge(cfg: SionCfg | undefined): boolean {
  // el proceso principal avisa de verdad si GOD'S FAM está delante (la página puede creer que siempre lo está)
  const [focused, setFocused] = useState(true)
  useEffect(() => window.gf.on('sion:focus', (v) => setFocused(v !== false)), [])
  const enabled = !!cfg?.enabled
  useEffect(() => {
    if (!cfg || !enabled) return
    let lastKey = ''
    let lastAt = 0
    const send = (tick: boolean): void => {
      const s = getSion()
      const active = ACTIVE.has(s.status)
      const key = `${s.status}|${s.text}`
      const now = performance.now()
      if (key === lastKey && !(tick && active && !focused)) return
      if (key === lastKey && now - lastAt < 60) return
      lastKey = key
      lastAt = now
      const v = speakingLevel()
      void api('sion:float', {
        status: s.status,
        text: orbText(s.status, s.text, cfg.showText !== false, cfg.silent).slice(0, 600),
        level: Math.min(1, Math.max(0, s.level || 0)),
        voice: v === null ? null : Math.min(4, Math.max(0, v)),
        assistant: cfg.assistant,
        size: Math.min(800, Math.max(60, cfg.size)),
        position: cfg.position,
        posX: Math.min(100, Math.max(0, cfg.posX)),
        posY: Math.min(100, Math.max(0, cfg.posY)),
        tint: Math.min(1.6, Math.max(0.3, cfg.tint ?? 1)),
        focused
      }).catch(() => undefined)
    }
    const unsub = subscribeSion(() => send(false))
    const t = window.setInterval(() => {
      if (!focused && ACTIVE.has(getSion().status)) send(true)
    }, 66)
    lastKey = ''
    send(false)
    return () => {
      unsub()
      clearInterval(t)
    }
  }, [enabled, cfg?.assistant, cfg?.size, cfg?.tint, cfg?.position, cfg?.posX, cfg?.posY, cfg?.showText, cfg?.silent, focused])
  return enabled && !focused
}

/** Aplica los ajustes al controlador, dibuja la esfera y atiende Esc para cancelar. Montado una vez en App. */
export function SionHost(): JSX.Element | null {
  const { settings, updateSettings, setDialog, setLibraryTab, service, setService } = useApp()
  // el asistente siempre ve el servicio de ahora (sin volver a aplicar sus ajustes en cada cambio)
  const svcRef = useRef(service)
  svcRef.current = service
  const cfg = settings?.sion
  const placingOn = usePlacing()
  const away = useFloatBridge(cfg as SionCfg | undefined)
  const placing = useMemo(
    () =>
      placingOn
        ? {
            onSave: (posX: number, posY: number) => {
              setPlacing(false)
              void updateSettings({ sion: { position: 'free', posX, posY } })
              setDialog('sion')
            },
            onCancel: () => {
              setPlacing(false)
              setDialog('sion')
            }
          }
        : undefined,
    [placingOn, updateSettings, setDialog]
  )
  useEffect(() => {
    sion.apply(settings, {
      update: (patch) => void updateSettings(patch),
      service: () => svcRef.current,
      // se apunta al momento: lo siguiente que haga el asistente (deshacer, otra respuesta) ya ve el servicio nuevo
      setService: (s) => {
        svcRef.current = s
        setService(s)
      },
      openDialog: (name) => setDialog(name),
      newSong: (title) => {
        setLibraryTab('songs')
        requestNewSong(title)
      }
    })
  }, [settings, updateSettings, setLibraryTab, setService])
  // la esfera se prepara sin verse al encender el asistente (así no da un tirón la primera vez que aparece)
  const enabled = !!cfg?.enabled
  const [warm, setWarm] = useState(false)
  const warmKey = enabled ? `${cfg?.assistant}:${cfg?.size}` : ''
  useEffect(() => {
    if (!warmKey) return
    const [id, size] = warmKey.split(':')
    let off = 0
    const run = (): void => {
      warmOrb(Number(size) * Math.min(2, window.devicePixelRatio || 1), ASSISTANTS[id as keyof typeof ASSISTANTS].colors)
      setWarm(true)
      off = window.setTimeout(() => setWarm(false), 700)
    }
    const h = window.requestIdleCallback ? window.requestIdleCallback(run, { timeout: 3000 }) : window.setTimeout(run, 500)
    return () => {
      if (window.cancelIdleCallback) window.cancelIdleCallback(h)
      else clearTimeout(h)
      clearTimeout(off)
      setWarm(false)
    }
  }, [warmKey])
  const v = useSion()
  useEffect(() => {
    if (v.status !== 'listening' && v.status !== 'waking' && v.status !== 'speaking') return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') sion.cancel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [v.status])
  if (!cfg || (!cfg.enabled && !placing)) return null
  return (
    <>
      {cfg.enabled && !placing && !away && <SionAura assistant={cfg.assistant} warm={warm} tint={cfg.tint} />}
      {(!away || placing) && <SionOrb assistant={cfg.assistant} size={cfg.size} position={cfg.position} posX={cfg.posX} posY={cfg.posY} placing={placing} warm={warm && !placing} showText={cfg.showText !== false || cfg.silent} />}
    </>
  )
}

/** Botones de la barra: el del logo (ajustes, siempre) y el de activación (si está encendido y con botón). */
export function SionToolbarButtons(): JSX.Element {
  const { settings, setDialog, updateSettings } = useApp()
  const cfg = settings?.sion
  const v = useSion()
  const a = ASSISTANTS[cfg?.assistant ?? 'sion']
  const on = !!cfg?.enabled
  const listening = v.status === 'listening' || v.status === 'waking'
  const problem = on && (v.micProblem || v.outProblem || v.status === 'error')
  const style = { '--sion-a': rgb(a.colors[0]), '--sion-b': rgb(a.colors[1]) } as React.CSSProperties
  return (
    <div className="tb-sion-group" style={style}>
      <button className={'tb-btn tb-sion-set' + (on ? ' on' : '') + (problem ? ' warn' : '')} onClick={() => setDialog('sion')} title={`Asistente de voz ${a.name}: ajustes${problem ? ' · ' + (v.micProblem || v.outProblem || v.text) : ''}`}>
        <span className="sion-logo" aria-hidden="true">
          <img src={heart} alt="" />
          {on && <i className={'sion-dot' + (problem ? ' warn' : '')} />}
        </span>
        {a.name}
      </button>
      {on && (
        // SILENCIAR: a mano y muy visible; silenciado = rojo y tachado (hace las cosas y contesta por escrito)
        <button className={'tb-btn tb-sion-mute' + (cfg?.silent ? ' muted' : '')} onClick={() => void updateSettings({ sion: { silent: !cfg?.silent } })} title={cfg?.silent ? ` está en silencio: pulse para que vuelva a hablar` : `Silenciar a  (sigue obedeciendo y contesta por escrito)`} aria-pressed={!!cfg?.silent}>
          {cfg?.silent ? <VolumeX size={24} strokeWidth={2.2} /> : <Volume2 size={24} strokeWidth={1.9} />}
          {cfg?.silent ? 'Silenciado' : 'Silenciar'}
        </button>
      )}
      {on && cfg?.button && (
        <button className={'tb-btn tb-sion-talk' + (listening ? ' live' : '')} onClick={() => (listening ? sion.cancel() : sion.listenNow())} title={listening ? 'Dejar de escuchar (Esc)' : `Hablar con ${a.name} sin decir «Oye ${a.name}»`} disabled={v.status === 'off'}>
          {listening ? <Mic size={24} strokeWidth={2} /> : <Mic size={24} strokeWidth={1.9} />}
          {listening ? 'Escuchando' : 'Hablar'}
        </button>
      )}
    </div>
  )
}

/** Deslizador con la parte recorrida en rojo (estilo propio del panel). */
function Range(p: { min: number; max: number; step: number; value: number; onChange: (n: number) => void }): JSX.Element {
  const pct = ((p.value - p.min) / (p.max - p.min)) * 100
  return <input type="range" className="sion-range" min={p.min} max={p.max} step={p.step} value={p.value} style={{ '--p': pct + '%' } as React.CSSProperties} onChange={(e) => p.onChange(Number(e.target.value))} />
}

/** Barra de nivel del micrófono para la prueba. */
function MicTest({ deviceId }: { deviceId: string }): JSX.Element {
  const [level, setLevel] = useState(0)
  const [err, setErr] = useState('')
  const [running, setRunning] = useState(false)
  const stop = useRef<() => void>(() => undefined)
  useEffect(() => () => stop.current(), [])
  const start = async (): Promise<void> => {
    stop.current()
    setErr('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: { exact: deviceId } } })
      const ctx = new AudioContext()
      const an = ctx.createAnalyser()
      an.fftSize = 512
      ctx.createMediaStreamSource(stream).connect(an) // solo se mide: no va a ningún altavoz
      const buf = new Float32Array(an.fftSize)
      let raf = 0
      const tick = (): void => {
        an.getFloatTimeDomainData(buf)
        let s = 0
        for (const x of buf) s += x * x
        setLevel(Math.min(1, Math.sqrt(s / buf.length) * 6))
        raf = requestAnimationFrame(tick)
      }
      tick()
      setRunning(true)
      const t = setTimeout(() => stop.current(), 15000)
      stop.current = () => {
        clearTimeout(t)
        cancelAnimationFrame(raf)
        stream.getTracks().forEach((tr) => tr.stop())
        if (ctx.state !== 'closed') void ctx.close().catch(() => undefined)
        setRunning(false)
        setLevel(0)
      }
    } catch {
      setErr('No se pudo abrir ese micrófono')
    }
  }
  return (
    <div className="sion-mictest">
      <button className="sion-plain" onClick={() => (running ? stop.current() : void start())} disabled={!deviceId}>
        {running ? <MicOff size={15} /> : <Mic size={15} />} {running ? 'Parar prueba' : 'Probar micrófono'}
      </button>
      <div className="sion-meter" aria-label="Nivel del micrófono">
        <i style={{ width: `${Math.round(level * 100)}%` }} />
      </div>
      {running && <small>{level > 0.08 ? 'Recibe su voz' : 'Hable para ver el nivel'}</small>}
      {err && <small className="err">{err}</small>}
    </div>
  )
}

/** Panel propio del asistente (icono del logo de la barra). */
export function SionDialog(): JSX.Element {
  const { settings, updateSettings, setDialog } = useApp()
  const cfg = settings?.sion
  const v = useSion()
  const [mics, setMics] = useState<MediaDeviceInfo[]>([])
  const [outs, setOuts] = useState<MediaDeviceInfo[]>([])
  const [voices, setVoices] = useState<string[] | null>(null)
  const [msg, setMsg] = useState('')

  const loadDevices = async (): Promise<void> => {
    try {
      // los nombres de los dispositivos solo se ven tras permitir el micrófono una vez
      const probe = await navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => null)
      probe?.getTracks().forEach((t) => t.stop())
      const all = await navigator.mediaDevices.enumerateDevices()
      setMics(all.filter((d) => d.kind === 'audioinput' && d.deviceId !== 'default' && d.deviceId !== 'communications'))
      setOuts(all.filter((d) => d.kind === 'audiooutput' && d.deviceId !== 'default' && d.deviceId !== 'communications'))
    } catch {
      setMsg('No se pudieron leer los dispositivos de audio')
    }
  }
  useEffect(() => {
    void loadDevices()
    void api('sion:voices').then(setVoices).catch(() => setVoices([]))
    const f = (): void => void loadDevices()
    navigator.mediaDevices.addEventListener('devicechange', f)
    return () => navigator.mediaDevices.removeEventListener('devicechange', f)
  }, [])

  if (!cfg) return <Dialog title="Asistente de voz" onClose={() => setDialog(null)}>Cargando…</Dialog>
  const set = (patch: Partial<typeof cfg>): void => void updateSettings({ sion: patch })
  const a = ASSISTANTS[cfg.assistant]
  const missingVoice = voices && !voices.some((x) => x.toLowerCase().includes(a.voice.toLowerCase()))
  const testVoice = async (): Promise<void> => {
    setMsg('')
    try {
      await speak(`Hola, soy ${a.name}. Le escucho.`, { voice: a.voice, rate: cfg.rate, volume: cfg.volume, outId: cfg.outId, outLabel: cfg.outLabel })
    } catch (e) {
      setMsg(e instanceof SpeakerMissing ? 'Elija unos cascos conectados: la voz nunca sale por otra salida.' : errMsg(e))
    }
  }
  const STATUS: Record<string, string> = { off: 'Desactivado', idle: `En espera · diga «Oye ${a.name}»`, waking: 'Activándose', listening: 'Escuchando', processing: 'Procesando', executing: 'Ejecutando', speaking: 'Respondiendo', error: 'Error' }
  const style = { '--sion-a': rgb(a.colors[0]), '--sion-b': rgb(a.colors[1]) } as React.CSSProperties

  return (
    <Dialog title="Asistente de voz" onClose={() => setDialog(null)} className="sion-dialog" footer={<button onClick={() => setDialog(null)}>Cerrar</button>}>
      <div className="sion-panel" style={style}>
        <div className="sion-head">
          <img src={heart} alt="" />
          <div>
            <b>{a.name}</b>
            <span className={'sion-state s-' + v.status}>{STATUS[v.status]}</span>
            {v.heard && <small>Última orden oída: «{v.heard}»</small>}
          </div>
          <label className="sion-switch">
            <input type="checkbox" checked={cfg.enabled} onChange={(e) => set({ enabled: e.target.checked })} />
            <span>{cfg.enabled ? 'Activado' : 'Desactivado'}</span>
          </label>
        </div>
        {(v.micProblem || v.outProblem) && cfg.enabled && <p className="sion-warn">{v.micProblem || v.outProblem}</p>}

        <fieldset>
          <legend>Asistente</legend>
          <div className="sion-assistants">
            {(Object.keys(ASSISTANTS) as AssistantId[]).map((id) => {
              const x = ASSISTANTS[id]
              return (
                <button key={id} className={'sion-pick' + (cfg.assistant === id ? ' on' : '')} style={{ '--c': rgb(x.colors[0]), '--c2': rgb(x.colors[1]) } as React.CSSProperties} onClick={() => set({ assistant: id })}>
                  <i />
                  <b>{x.name}</b>
                  <small>«Oye {x.name}»</small>
                </button>
              )
            })}
          </div>
          {missingVoice && <p className="sion-note">La voz de {a.name} no está instalada en este ordenador: responderá con la voz de SHALOM. Se instala gratis en Configuración de Windows → Hora e idioma → Voz.</p>}
        </fieldset>

        <VoicePanel enabled={cfg.enabled} natural={cfg.natural} assistant={cfg.assistant} onToggle={(on) => set({ natural: on })} />
        <EarsPanel enabled={cfg.enabled} ears={cfg.ears} onToggle={(on) => set({ ears: on })} />
        {cfg.enabled && <SionRecords favorites={cfg.favorites ?? []} onFavorites={(favorites) => set({ favorites })} />}
        <BrainPanel enabled={cfg.enabled} advanced={cfg.advanced} assistant={cfg.assistant} humor={cfg.humor} onToggle={(on) => set({ advanced: on })} onHumor={(h) => set({ humor: h })} />

        <fieldset>
          <legend>Cómo se activa</legend>
          <label className="chk"><input type="checkbox" checked={cfg.wake} onChange={(e) => set({ wake: e.target.checked })} /> Al decir «Oye {a.name}»</label>
          <label className="chk"><input type="checkbox" checked={cfg.button} onChange={(e) => set({ button: e.target.checked })} /> Con el botón «Hablar» de la barra</label>
          <label className="row">
            Exigencia al oír «Oye {a.name}»
            <Range min={1} max={5} step={1} value={cfg.sensitivity} onChange={(n) => set({ sensitivity: n })} />
            <span>{['Muy tolerante', 'Tolerante', 'Normal', 'Exigente', 'Muy exigente'][cfg.sensitivity - 1]}</span>
          </label>
        </fieldset>

        <fieldset>
          <legend>Micrófono del asistente</legend>
          <select value={mics.some((m) => m.deviceId === cfg.micId) ? cfg.micId : ''} onChange={(e) => { const d = mics.find((m) => m.deviceId === e.target.value); set({ micId: d?.deviceId ?? '', micLabel: d?.label ?? '' }) }}>
            <option value="">{cfg.micLabel ? `${cfg.micLabel} (no conectado)` : 'Elija el micrófono de los cascos…'}</option>
            {mics.map((m) => <option key={m.deviceId} value={m.deviceId}>{m.label || 'Micrófono sin nombre'}</option>)}
          </select>
          <p className="sion-note">Use un micrófono solo para el asistente (el de los cascos), nunca el de la mesa de sonido. Lo que se dice no se graba ni sale del ordenador.</p>
          <MicTest deviceId={mics.some((m) => m.deviceId === cfg.micId) ? cfg.micId : ''} />
        </fieldset>

        <fieldset>
          <legend>Voz y cascos</legend>
          <select value={outs.some((o) => o.deviceId === cfg.outId) ? cfg.outId : ''} onChange={(e) => { const d = outs.find((o) => o.deviceId === e.target.value); set({ outId: d?.deviceId ?? '', outLabel: d?.label ?? '' }) }}>
            <option value="">{cfg.outLabel ? `${cfg.outLabel} (no conectado)` : 'Elija los cascos donde se oye la respuesta…'}</option>
            {outs.map((o) => <option key={o.deviceId} value={o.deviceId}>{o.label || 'Salida sin nombre'}</option>)}
          </select>
          <p className="sion-note">La respuesta suena solo aquí. Si se desconectan los cascos, el asistente no hablará por otra salida.</p>
          <label className="row">Volumen<Range min={0} max={1} step={0.05} value={cfg.volume} onChange={(n) => set({ volume: n })} /><span>{Math.round(cfg.volume * 100)} %</span></label>
          <label className="chk"><input type="checkbox" checked={cfg.alerts !== false} onChange={(e) => set({ alerts: e.target.checked })} /> Avisos hablados: temporizador a 10 segundos, vídeo que termina y cámara desconectada</label>
          <RemindersBox cfg={cfg.reminders} name={a.name} onChange={(reminders) => set({ reminders })} />
          {cfg.silent && <p className="sion-warn">{a.name} está en silencio (botón «Silenciado» de la barra): obedece y contesta por escrito, sin voz.</p>}
          <label className="row">Velocidad<Range min={0.6} max={1.6} step={0.05} value={cfg.rate} onChange={(n) => set({ rate: n })} /><span>{cfg.rate.toFixed(2)}×</span></label>
          <button className="sion-plain" onClick={() => void testVoice()}><Volume2 size={15} /> Probar la voz</button>
        </fieldset>

        <fieldset>
          <legend>Esfera</legend>
          <label className="row">Tamaño<Range min={160} max={400} step={10} value={cfg.size} onChange={(n) => set({ size: n })} /><span>{cfg.size} px</span></label>
          <label className="row"><input type="checkbox" checked={cfg.showText !== false} onChange={(e) => set({ showText: e.target.checked })} /> Mostrar lo que dice junto a la esfera (si no, solo «Escuchando…», «Pensando…», «Respondiendo…»)</label>
          <label className="row">Tinte de pantalla<Range min={0.3} max={1.6} step={0.1} value={cfg.tint ?? 1} onChange={(n) => set({ tint: Math.round(n * 10) / 10 })} /><span>{(cfg.tint ?? 1) < 0.75 ? 'Suave' : (cfg.tint ?? 1) > 1.25 ? 'Fuerte' : 'Normal'}</span></label>
          <label className="row">
            Posición
            <select value={cfg.position} onChange={(e) => set({ position: e.target.value as typeof cfg.position })}>
              <option value="bc">Abajo en el centro</option>
              <option value="bl">Abajo a la izquierda</option>
              <option value="br">Abajo a la derecha</option>
              <option value="c">En el centro</option>
              <option value="tr">Arriba a la derecha</option>
              <option value="free">Donde yo la coloque</option>
            </select>
          </label>
          <div className="row">
            <span />
            <button className="sion-plain sion-place" onClick={() => { setDialog(null); setPlacing(true) }}>
              <Move size={15} /> Colocar arrastrando
            </button>
            <span />
          </div>
        </fieldset>

        {msg && <p className="sion-warn">{msg}</p>}
        <button className="sion-reset" onClick={() => set({ ...DEFAULTS, enabled: cfg.enabled, micId: cfg.micId, micLabel: cfg.micLabel, outId: cfg.outId, outLabel: cfg.outLabel } as Partial<typeof cfg>)}>
          <RotateCcw size={14} /> Restaurar valores predeterminados
        </button>
      </div>
    </Dialog>
  )
}

/** Recordatorios amables (opcionales): días y horas de los cultos y con cuánta antelación avisar. */
function RemindersBox({ cfg, name, onChange }: { cfg: Settings['sion']['reminders']; name: string; onChange(r: Settings['sion']['reminders']): void }): JSX.Element {
  const r = cfg ?? { on: false, lead: 30, times: [{ day: 0, time: '11:00' }] }
  const setTimes = (times: ServiceTime[]): void => onChange({ ...r, times })
  return (
    <div className="sion-rem">
      <label className="chk">
        <input type="checkbox" checked={r.on} onChange={(e) => onChange({ ...r, on: e.target.checked })} /> Recordatorios amables antes del culto
      </label>
      {r.on && (
        <div className="sion-rem-box">
          <span className="muted">¿A qué hora empieza cada culto? {name} le avisará con tiempo y le ofrecerá revisarlo todo.</span>
          {r.times.map((t, i) => (
            <div key={i} className="sion-rem-row">
              <select value={t.day} aria-label="Día" onChange={(e) => setTimes(r.times.map((x, j) => (j === i ? { ...x, day: Number(e.target.value) } : x)))}>
                {DAY_NAMES.map((d, k) => <option key={k} value={k}>{d[0].toUpperCase() + d.slice(1)}</option>)}
              </select>
              <input type="time" value={t.time.padStart(5, '0')} aria-label="Hora de inicio" onChange={(e) => e.target.value && setTimes(r.times.map((x, j) => (j === i ? { ...x, time: e.target.value } : x)))} />
              <button className="sion-plain" title="Quitar este culto" onClick={() => setTimes(r.times.filter((_, j) => j !== i))}>Quitar</button>
            </div>
          ))}
          <div className="sion-rem-row">
            <button className="sion-plain" disabled={r.times.length >= 14} onClick={() => setTimes([...r.times, { day: 3, time: '19:30' }])}>+ Añadir otro culto</button>
            <span className="spacer" />
            <label className="row">Avisar
              <select value={r.lead} onChange={(e) => onChange({ ...r, lead: Number(e.target.value) })}>
                {LEAD_CHOICES.map((m) => <option key={m} value={m}>{m === 60 ? '1 hora' : `${m} minutos`}</option>)}
              </select>
              antes
            </label>
          </div>
        </div>
      )}
    </div>
  )
}

/** Lo que recuerda (también lo aprendido de los arreglos), lo que hizo hoy y los fondos favoritos. En los dos modos. */
function SionRecords({ favorites, onFavorites }: { favorites: Settings['sion']['favorites']; onFavorites(f: Settings['sion']['favorites']): void }): JSX.Element {
  const log = useSyncExternalStore(subscribeLog, todayLog)
  const [open, setOpen] = useState(false)
  return (
    <fieldset className="sion-records">
      <legend>Memoria y registro</legend>
      <MemoryList />
      <div className="sion-mem">
        <b>Fondos favoritos</b>
        {favorites.length ? (
          <ul>
            {favorites.map((f) => (
              <li key={f.name}>
                <span>«{f.name}»</span>
                <button title="Quitar este favorito" onClick={() => onFavorites(favorites.filter((x) => x !== f))}>Quitar</button>
              </li>
            ))}
          </ul>
        ) : (
          <p>Ninguno. Con un fondo puesto, diga «guarda este fondo como el de siempre» y luego «pon el fondo de siempre».</p>
        )}
      </div>
      <div className="sion-mem">
        <b>Lo que hizo hoy ({log.length})</b>
        {log.length ? (
          <>
            <ul>
              {(open ? log : log.slice(-5)).slice().reverse().map((e) => (
                <li key={e.at}>
                  <span><small>{new Date(e.at).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}</small> {e.said}</span>
                </li>
              ))}
            </ul>
            {log.length > 5 && <button className="sion-plain" onClick={() => setOpen(!open)}>{open ? 'Ver menos' : 'Ver todo'}</button>}
          </>
        ) : (
          <p>Nada todavía hoy. También puede preguntarle «¿qué has hecho hoy?».</p>
        )}
      </div>
    </fieldset>
  )
}
