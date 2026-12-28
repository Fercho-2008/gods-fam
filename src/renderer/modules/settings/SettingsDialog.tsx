import { UpdateSettings } from './UpdateSettings'
import { findProjection } from '@shared/screens'
import { useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import type { BackupInfo, DisplayProfile } from '@shared/types'
import { DEFAULT_CAPS } from '@shared/autocaps'
import { FX, MOTION_DEFAULTS, MOTION_FX, type MotionFx } from '@shared/motion'
import { api } from '../../api'
import { Dialog } from '../../components/Dialog'
import { settingsTabRequest, type SettingsTab } from '../../layout/commands'
import { useApp } from '../../state/AppState'
import { projection } from '../../state/projection'
import { bytes, dateTime } from '../../utils/format'
import { RemoteSettings } from './RemoteSettings'
import { ObsSettings } from './ObsSettings'

export function SettingsDialog(): JSX.Element {
  const { settings, setDialog } = useApp()
  const [tab, setTab] = useState<SettingsTab>(settingsTabRequest)
  return (
    <Dialog title="Configuración" onClose={() => setDialog(null)} footer={<button onClick={() => setDialog(null)}>Cerrar</button>}>
      <div className="tabs-h">
        <button className={tab === 'general' ? 'on' : ''} onClick={() => setTab('general')}>General</button>
        <button className={tab === 'songs' ? 'on' : ''} onClick={() => setTab('songs')}>Canciones</button>
        <button className={tab === 'bible' ? 'on' : ''} onClick={() => setTab('bible')}>Biblia</button>
        <button className={tab === 'displays' ? 'on' : ''} onClick={() => setTab('displays')} title="Pantallas y salidas">Pantallas</button>
        <button className={tab === 'backups' ? 'on' : ''} onClick={() => setTab('backups')} title="Copias de seguridad">Copias</button>
        <button className={tab === 'check' ? 'on' : ''} onClick={() => setTab('check')}>Comprobación</button>
        <button className={tab === 'sunday' ? 'on' : ''} onClick={() => setTab('sunday')} title="Sunday (control desde el móvil)">Sunday</button>
        <button className={tab === 'obs' ? 'on' : ''} onClick={() => setTab('obs')}>OBS</button>
        <button className={tab === 'update' ? 'on' : ''} onClick={() => setTab('update')}>Actualizaciones</button>
      </div>
      {settings && tab === 'general' && <General />}
      {settings && tab === 'songs' && <SongsSettings />}
      {settings && tab === 'bible' && <BibleSettings />}
      {settings && tab === 'displays' && <Displays />}
      {settings && tab === 'backups' && <Backups />}
      {settings && tab === 'check' && <CheckSettings />}
      {settings && tab === 'sunday' && <RemoteSettings />}
      {settings && tab === 'obs' && <ObsSettings />}
      {settings && tab === 'update' && <UpdateSettings />}
    </Dialog>
  )
}

type CheckNum = 'cpuMax' | 'gpuMax' | 'cpuTempMax' | 'gpuTempMax' | 'dropMax' | 'sustainSec' | 'repeatMin'

function CheckSettings(): JSX.Element {
  const { settings, updateSettings } = useApp()
  const c = settings!.check
  const setC = (p: Partial<typeof c>): void => void updateSettings({ check: p })
  const numField = (id: string, label: string, key: CheckNum, unit: string, min: number, max: number): JSX.Element => (
    <div className="field row">
      <label htmlFor={id}>{label}</label>
      <input id={id} type="number" className="ck-num" min={min} max={max} defaultValue={c[key]} disabled={!c.monitor}
        onBlur={(e) => {
          const n = Math.min(max, Math.max(min, Math.round(Number(e.target.value) || c[key])))
          e.target.value = String(n)
          if (n !== c[key]) setC({ [key]: n })
        }} />
      <span className="muted">{unit}</span>
    </div>
  )
  return (
    <>
      <div className="field">
        <label className="row chk">
          <input id="set-check-start" type="checkbox" checked={c.onStartup} onChange={(e) => setC({ onStartup: e.target.checked })} />
          Hacer una comprobación breve al abrir el programa
        </label>
        <span className="muted">No retrasa la apertura. Si encuentra algo, sale un aviso pequeño a la derecha con «Ver informe». El informe completo está siempre en el botón «Check».</span>
      </div>
      <div className="field">
        <label className="row chk">
          <input id="set-check-mon" type="checkbox" checked={c.monitor} onChange={(e) => setC({ monitor: e.target.checked })} />
          Vigilar el equipo durante el culto (uso, temperatura y tirones)
        </label>
        <span className="muted">Mide cada 5 segundos con lo que ya trae Windows. Solo avisa si un valor alto se mantiene, nunca por un pico momentáneo.</span>
      </div>
      <div className="grid2 ck-lims">
        <div>
          {numField('ck-cpu', 'Uso del procesador', 'cpuMax', '%', 50, 100)}
          {numField('ck-gpu', 'Uso de la gráfica', 'gpuMax', '%', 50, 100)}
          {numField('ck-drop', 'Fotogramas perdidos', 'dropMax', '%', 1, 50)}
          {numField('ck-sus', 'Avisar si dura más de', 'sustainSec', 's', 5, 300)}
        </div>
        <div>
          {numField('ck-ctemp', 'Temperatura del equipo', 'cpuTempMax', '°C', 50, 110)}
          {numField('ck-gtemp', 'Temperatura de la gráfica', 'gpuTempMax', '°C', 50, 110)}
          {numField('ck-rep', 'Repetir un aviso cerrado tras', 'repeatMin', 'min', 1, 120)}
        </div>
      </div>
      <div className="field">
        <label>Al abrir el programa</label>
        <label className="row chk">
          <input id="set-assistant" type="checkbox" checked={settings!.assistant.songsOnStartup} onChange={(e) => void updateSettings({ assistant: { songsOnStartup: e.target.checked } })} />
          Preguntar «¿Qué canciones tenemos para hoy?»
        </label>
      </div>
    </>
  )
}

const toList = (t: string): string[] => [...new Set(t.split(/[\n,]/).map((w) => w.trim()).filter(Boolean))].slice(0, 500)

function SongsSettings(): JSX.Element {
  const { settings, updateSettings } = useApp()
  const s = settings!.songs
  const [extra, setExtra] = useState(s.capsExtra.join('\n'))
  const [off, setOff] = useState(s.capsOff.join('\n'))
  const p = settings!.projection
  const m = settings!.motion
  return (
    <>
      <div className="grid2">
        <FontField label="Letra de las canciones" value={p.songFont} onChange={(v) => void updateSettings({ projection: { songFont: v } })} />
      </div>
      <label className="row chk">
        <input id="set-credits" type="checkbox" checked={s.showCredits} onChange={(e) => void updateSettings({ songs: { showCredits: e.target.checked } })} />
        <span>
          Mostrar autor y copyright en pantalla
          <small className="muted">Salen en pequeño debajo de la letra, en la primera diapositiva de cada canción.</small>
        </span>
      </label>
      <fieldset className="set-motion">
        <legend>GOD'S FAM MOTION · animaciones del texto de las canciones</legend>
        <label className="row chk">
          <input id="set-motion-on" type="checkbox" checked={m.enabled} onChange={(e) => void updateSettings({ motion: { enabled: e.target.checked } })} />
          Reproducir en la proyección las animaciones de las canciones
        </label>
        <span className="muted">Apagado, las letras salen normales. Las animaciones guardadas en cada canción no se borran.</span>
        <div className="grid2">
          <div className="field">
            <label htmlFor="set-motion-fx">Animación que se propone al animar un texto</label>
            <select id="set-motion-fx" value={m.defaultFx} onChange={(e) => void updateSettings({ motion: { defaultFx: e.target.value as MotionFx } })}>
              {MOTION_FX.map((fx) => <option key={fx} value={fx}>{FX[fx].name}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="set-motion-max">Duración máxima de cada animación</label>
            <select id="set-motion-max" value={m.maxMs} onChange={(e) => void updateSettings({ motion: { maxMs: Number(e.target.value) } })}>
              {[[2000, '2 segundos'], [3000, '3 segundos'], [4000, '4 segundos (normal)'], [6000, '6 segundos'], [8000, '8 segundos']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
        </div>
        <label className="row chk">
          <input id="set-motion-loop" type="checkbox" checked={m.continuous} onChange={(e) => void updateSettings({ motion: { continuous: e.target.checked } })} />
          Permitir movimiento continuo (Pulso, Agitación y Brillo siguen mientras se vea la diapositiva)
        </label>
        <div>
          <button
            id="set-motion-reset"
            onClick={() => void updateSettings({ motion: { enabled: MOTION_DEFAULTS.enabled, defaultFx: MOTION_DEFAULTS.defaultFx, continuous: MOTION_DEFAULTS.continuous, maxMs: MOTION_DEFAULTS.maxMs } })}
          >
            Restaurar valores
          </button>
        </div>
      </fieldset>
      <div className="field">
        <label className="row">
          <input type="checkbox" checked={s.autoCaps} onChange={(e) => void updateSettings({ songs: { autoCaps: e.target.checked } })} />
          Mayúsculas automáticas al escribir la letra
        </label>
        <span className="muted">
          Al terminar una palabra de la lista se pone sola en mayúscula (y con su tilde): «jesus» → «Jesús», «espiritu santo» → «Espíritu Santo».
          No toca lo que escribas en MAYÚSCULAS, y si vuelves a poner una palabra en minúscula, se respeta.
        </span>
      </div>
      <div className="grid2">
        <div className="field">
          <label htmlFor="caps-extra">Palabras añadidas (una por línea)</label>
          <textarea id="caps-extra" rows={6} value={extra} onChange={(e) => setExtra(e.target.value)}
            onBlur={() => void updateSettings({ songs: { capsExtra: toList(extra) } })} placeholder={'Maranatha\nGetsemaní'} disabled={!s.autoCaps} />
        </div>
        <div className="field">
          <label htmlFor="caps-off">Palabras de la lista que NO quieres corregir</label>
          <textarea id="caps-off" rows={6} value={off} onChange={(e) => setOff(e.target.value)}
            onBlur={() => void updateSettings({ songs: { capsOff: toList(off) } })} placeholder={'Padre\nRey'} disabled={!s.autoCaps} />
        </div>
      </div>
      <div className="field">
        <label>Lista incluida</label>
        <div className="caps-list muted">{DEFAULT_CAPS.join(' · ')}</div>
      </div>
    </>
  )
}

function BibleSettings(): JSX.Element {
  const { settings, updateSettings } = useApp()
  const s = settings!
  return (
    <>
      <div className="field">
        <label className="row chk">
          <input id="set-bnums" type="checkbox" checked={s.projection.bibleNumbers !== false} onChange={(e) => void updateSettings({ projection: { bibleNumbers: e.target.checked } })} />
          Mostrar el número de cada versículo
        </label>
        <span className="muted">Cuando en una diapositiva salen varios versículos, cada uno lleva su número delante, en blanco y un poco más arriba, para saber dónde empieza cada uno.</span>
      </div>
      <div className="grid2">
        <FontField label="Letra de los versículos" value={s.projection.bibleFont} onChange={(v) => void updateSettings({ projection: { bibleFont: v } })} />
      </div>
      <div className="grid2">
        <div className="field">
          <label htmlFor="set-verses">Versículos por diapositiva</label>
          <select id="set-verses" value={s.projection.bibleVersesPerSlide} onChange={(e) => void updateSettings({ projection: { bibleVersesPerSlide: Number(e.target.value) } })}>
            {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="set-rscale">Tamaño de la cita y la traducción</label>
          <select id="set-rscale" value={s.projection.refScale} onChange={(e) => void updateSettings({ projection: { refScale: Number(e.target.value) } })}>
            {[[0.6, '60 % del texto'], [0.7, '70 % del texto'], [0.82, '82 % del texto (normal)'], [0.9, '90 % del texto'], [1, 'Igual que el texto']].map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
        </div>
      </div>
      <span className="muted">El aspecto de la letra, el tamaño máximo y la posición en la pantalla valen para canciones y versículos: están en General.</span>
    </>
  )
}
function General(): JSX.Element {
  const { settings, updateSettings } = useApp()
  const s = settings!
  return (
    <>
      <div className="field">
        <label htmlFor="set-keys">Atajos de teclado</label>
        <select id="set-keys" value={s.ui.keys ?? 'all'} onChange={(e) => void updateSettings({ ui: { keys: e.target.value as 'all' | 'ctrl' | 'none' } })}>
          <option value="all">Todos activados</option>
          <option value="ctrl">Solo los que llevan Ctrl (sin los de una tecla: B, W, flechas, Espacio, F5…)</option>
          <option value="none">Desactivados</option>
        </select>
        <span className="muted">Para que una tecla pulsada sin querer no cambie lo que se proyecta. Los botones y el ratón funcionan igual. La lista completa está en Ayuda → Atajos de teclado.</span>
      </div>
      <div className="field">
        <label className="row chk">
          <input id="set-hints" type="checkbox" checked={s.ui.hints !== false} onChange={(e) => void updateSettings({ ui: { hints: e.target.checked } })} />
          Mostrar textos de ayuda
        </label>
        <span className="muted">Las frases que explican qué hacer cuando un panel está vacío («Arrastra aquí…», «Selecciona un elemento…»). Quítelas cuando ya conozca el programa.</span>
      </div>
      <div className="field">
        <label className="row chk">
          <input id="set-light" type="checkbox" checked={!!s.ui.light} onChange={(e) => void updateSettings({ ui: { light: e.target.checked } })} />
          Modo ligero (para ordenadores lentos)
        </label>
        <span className="muted">
          Quita sombras, desenfoques y animaciones de esta ventana, y los vídeos de la biblioteca se ven con un icono. Con la proyección abierta,
          el monitor «En directo» muestra los vídeos y las cámaras quietos en lugar de reproducirlos otra vez. Lo que se proyecta no cambia.
        </span>
      </div>
      <div className="field">
        <label>Guardado automático</label>
        <span className="muted">Cada cambio se guarda en la base de datos al instante. No hace falta guardar a mano.</span>
      </div>

      <div className="grid2">
        <div className="field">
          <label htmlFor="set-trans">Transición entre diapositivas, canciones, fondos…</label>
          <select
            id="set-trans"
            value={s.projection.transitionMs}
            onChange={(e) => {
              const ms = Number(e.target.value)
              projection.setTransition(ms)
              void updateSettings({ projection: { transitionMs: ms } })
            }}
          >
            <option value={0}>Sin transición</option>
            <option value={300}>Fundido rápido (0,3 s)</option>
            <option value={500}>Fundido normal (0,5 s)</option>
            <option value={800}>Fundido suave (0,8 s)</option>
            <option value={1200}>Fundido lento (1,2 s)</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="set-bstyle">Aspecto de la letra (canciones y versículos)</label>
          <select id="set-bstyle" value={s.projection.bibleStyle} onChange={(e) => void updateSettings({ projection: { bibleStyle: e.target.value } })}>
            <option value="sombra">Con sombra (letra gruesa centrada)</option>
            <option value="contorno">Con contorno negro</option>
            <option value="limpio">Limpio (a la izquierda, sombra suave)</option>
            <option value="franja">Sobre franja oscura</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="set-tmax">Tamaño máximo de la letra</label>
          <select id="set-tmax" value={s.projection.textMax} onChange={(e) => void updateSettings({ projection: { textMax: Number(e.target.value) } })}>
            {[[70, 'Muy pequeño'], [90, 'Pequeño'], [110, 'Normal'], [130, 'Grande'], [150, 'Muy grande'], [180, 'Enorme']].map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
            {![70, 90, 110, 130, 150, 180].includes(s.projection.textMax) && <option value={s.projection.textMax}>Personalizado</option>}
          </select>
        </div>
        <div className="field">
          <label htmlFor="set-tpos">Posición del texto en la pantalla</label>
          <select id="set-tpos" value={s.projection.textPos ?? 'center'} onChange={(e) => void updateSettings({ projection: { textPos: e.target.value as 'top' | 'center' | 'bottom' } })}>
            <option value="top">Arriba (si algo tapa la parte de abajo, p. ej. el predicador)</option>
            <option value="center">Centro (normal)</option>
            <option value="bottom">Abajo</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="set-emerg">Mensaje de emergencia (Mayús+F9 o botón Emergencia)</label>
          <input id="set-emerg" maxLength={300} defaultValue={s.emergency.text} onBlur={(e) => e.target.value.trim() && e.target.value.trim() !== s.emergency.text && void updateSettings({ emergency: { text: e.target.value.trim() } })} />
        </div>
      </div>
      <div className="field">
        <label>Idioma</label>
        <select disabled value="es"><option value="es">Español</option></select>
      </div>
    </>
  )
}

function Displays(): JSX.Element {
  const { settings, displays, updateSettings } = useApp()
  const s = settings!
  const opt = (id: number | null): string => (id === null ? '' : String(id))
  const missing = (id: number | null): boolean => id !== null && !displays.some((d) => d.id === id)
  const projShown = findProjection(displays, s.outputs.projectionDisplayId, s.outputs.projectionDisplayLabel)
  return (
    <>
      <span className="muted">
        Pantallas detectadas por Windows. Conecta el proyector o la TV como <b>pantalla extendida</b> (tecla Windows + P → Extender).
      </span>
      {displays.map((d, i) => (
        <div key={d.id} className={'disp' + (d.isPrimary ? ' primary' : '')}>
          <div className="scr">{i + 1}</div>
          <div style={{ flex: 1 }}>
            <b>{d.label}</b> {d.isPrimary && <span className="tag-chip">Principal · control</span>}
            {d.id === projShown?.id && <span className="tag-chip" style={{ background: '#5a1d1d' }}>Proyección</span>}
            {d.id === s.outputs.stageDisplayId && <span className="tag-chip" style={{ background: '#22405f' }}>Escenario</span>}
            <div className="muted" style={{ fontSize: 12 }}>
              {d.bounds.width}×{d.bounds.height} · escala {Math.round(d.scaleFactor * 100)}%{d.refreshRate ? ` · ${Math.round(d.refreshRate)} Hz` : ''} · posición {d.bounds.x},{d.bounds.y}
            </div>
          </div>
        </div>
      ))}
      <div className="field">
        <label className="row">
          <input type="checkbox" checked={s.outputs.openOnStartup} onChange={(e) => void updateSettings({ outputs: { openOnStartup: e.target.checked } })} />
          Proyectar automáticamente al abrir el programa
        </label>
        <span className="muted">Solo si hay una segunda pantalla o proyector conectado; con una sola pantalla no se abre para no tapar el programa.</span>
      </div>
      <div className="grid2">
        <div className="field">
          <label>Pantalla de proyección (congregación)</label>
          <select
            value={opt(projShown?.id ?? s.outputs.projectionDisplayId)}
            onChange={(e) => {
              const id = e.target.value ? Number(e.target.value) : null
              void updateSettings({ outputs: { projectionDisplayId: id, projectionDisplayLabel: displays.find((d) => d.id === id)?.label ?? '' } })
            }}
          >
            <option value="">— Sin asignar —</option>
            {displays.map((d, i) => <option key={d.id} value={d.id}>{i + 1}. {d.label} ({d.bounds.width}×{d.bounds.height})</option>)}
            {!projShown && missing(s.outputs.projectionDisplayId) && <option value={opt(s.outputs.projectionDisplayId)}>Pantalla desconectada</option>}
          </select>
        </div>
        <div className="field">
          <label>Pantalla de escenario (músicos)</label>
          <select
            value={opt(s.outputs.stageDisplayId)}
            onChange={(e) => void updateSettings({ outputs: { stageDisplayId: e.target.value ? Number(e.target.value) : null } })}
          >
            <option value="">— Sin asignar —</option>
            {displays.map((d, i) => <option key={d.id} value={d.id}>{i + 1}. {d.label} ({d.bounds.width}×{d.bounds.height})</option>)}
            {missing(s.outputs.stageDisplayId) && <option value={opt(s.outputs.stageDisplayId)}>Pantalla desconectada</option>}
          </select>
        </div>
      </div>
      {displays.length < 2 && <span style={{ color: 'var(--warn)' }}>Solo hay una pantalla conectada. Para proyectar necesitas un segundo monitor, TV o proyector.</span>}
      <Profiles />
    </>
  )
}

/** Perfiles de pantalla: guardan la pantalla de proyección y el aspecto del texto para cambiar de uno a otro con un clic. */
function Profiles(): JSX.Element {
  const { settings, displays, updateSettings, notify } = useApp()
  const s = settings!
  const [name, setName] = useState('')
  const list = s.displayProfiles
  const label = (id: number | null): string => displays.find((d) => d.id === id)?.label ?? ''
  const save = (): void => {
    const n = name.trim()
    if (!n) return
    const p = s.projection
    const prof: DisplayProfile = {
      name: n, projectionDisplayId: s.outputs.projectionDisplayId, projectionLabel: label(s.outputs.projectionDisplayId),
      textMax: p.textMax, textPos: p.textPos ?? 'center', bibleStyle: p.bibleStyle, songFont: p.songFont, bibleFont: p.bibleFont
    }
    void updateSettings({ displayProfiles: [...list.filter((x) => x.name !== n), prof] })
    setName('')
    notify(`Perfil guardado: ${n}`)
  }
  const use = (p: DisplayProfile): void => {
    // si Windows cambió el número de la pantalla, se busca por su nombre
    const id = displays.some((d) => d.id === p.projectionDisplayId) ? p.projectionDisplayId : displays.find((d) => p.projectionLabel && d.label === p.projectionLabel)?.id ?? p.projectionDisplayId
    void updateSettings({
      outputs: { projectionDisplayId: id, projectionDisplayLabel: displays.find((d) => d.id === id)?.label ?? p.projectionLabel },
      projection: { textMax: p.textMax, textPos: p.textPos, bibleStyle: p.bibleStyle, songFont: p.songFont, bibleFont: p.bibleFont }
    })
    notify(`Perfil en uso: ${p.name}`)
  }
  const remove = (p: DisplayProfile): void => {
    if (confirm(`¿Quitar el perfil «${p.name}»?`)) void updateSettings({ displayProfiles: list.filter((x) => x !== p) })
  }
  return (
    <div className="field profiles">
      <label>Perfiles de pantalla</label>
      <span className="muted">Guarda la pantalla de proyección y el aspecto del texto (letra, tamaño, posición, estilo) para cambiar de uno a otro con un clic.</span>
      {list.map((p) => (
        <div key={p.name} className="prof-row">
          <b>{p.name}</b>
          <span className="muted">{p.projectionLabel || 'Pantalla automática'} · {p.songFont} {p.textMax}</span>
          <span className="spacer" />
          <button className="primary" onClick={() => use(p)}>Usar</button>
          <button className="ghost" onClick={() => remove(p)}>Quitar</button>
        </div>
      ))}
      <div className="row" style={{ gap: 6 }}>
        <input id="prof-name" maxLength={80} placeholder="Nombre, p. ej. Culto del domingo" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} style={{ flex: 1 }} />
        <button disabled={!name.trim()} onClick={save}>Guardar la configuración actual</button>
      </div>
    </div>
  )
}

function Backups(): JSX.Element {
  const { settings, updateSettings, run, notify } = useApp()
  const s = settings!
  const [list, setList] = useState<BackupInfo[]>([])
  const load = (): void => void run(() => api('backup:list')).then((l) => l && setList(l))
  useEffect(load, [run])
  /** Restaurar: avisa de lo que se cambió después de la copia; la base de datos actual se guarda antes en otra copia. */
  const restore = async (b: BackupInfo): Promise<void> => {
    const info = await run(() => api('backup:restoreInfo', b.file))
    if (!info) return
    const lost = info.songs || info.services ? `\n\nDesde esa fecha has cambiado ${info.songs} canciones y ${info.services} servicios. No se pierden: la base de datos actual se guarda antes en una copia «antes-de-restaurar».` : ''
    if (!window.confirm(`¿Restaurar la copia del ${dateTime(b.createdAt)}?${lost}\n\nGOD'S FAM se cerrará y volverá a abrirse con esos datos.`)) return
    await run(() => api('backup:restore', b.file))
  }
  return (
    <>
      <div className="grid2">
        <label className="row">
          <input type="checkbox" checked={s.backups.onStartup} onChange={(e) => void updateSettings({ backups: { onStartup: e.target.checked } })} />
          Copia automática al iniciar el programa
        </label>
        <div className="row">
          Conservar las últimas
          <input type="number" min={1} max={100} value={s.backups.keep} style={{ width: 70 }}
            onChange={(e) => {
              const n = Number(e.target.value)
              if (n >= 1 && n <= 100) void updateSettings({ backups: { keep: n } })
            }} />
          copias automáticas
        </div>
      </div>
      <div className="row">
        <button className="primary" onClick={() => void run(() => api('backup:now')).then((b) => { if (b) { notify(`Copia creada: ${b.file}`); load() } })}>
          Crear copia ahora
        </button>
        <button onClick={() => void api('app:openDataFolder')}>Abrir carpeta</button>
        <button className="ghost icon" onClick={load} title="Actualizar"><RefreshCw size={14} /></button>
        <span className="muted">Las copias manuales y las previas a una actualización nunca se borran solas.</span>
      </div>
      <div style={{ maxHeight: 260, overflow: 'auto', border: '1px solid var(--line)', borderRadius: 6 }}>
        <table className="grid">
          <thead><tr><th>Fecha</th><th>Motivo</th><th style={{ width: 90 }}>Tamaño</th><th style={{ width: 96 }} /></tr></thead>
          <tbody>
            {list.map((b) => (
              <tr key={b.file} title={b.path}>
                <td>{dateTime(b.createdAt)}</td><td>{b.reason}</td><td>{bytes(b.sizeBytes)}</td>
                <td><button className="ghost bk-restore" onClick={() => void restore(b)}>Restaurar…</button></td>
              </tr>
            ))}
            {!list.length && <tr><td colSpan={4} className="muted">Sin copias todavía.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  )
}

export const FONTS = ['Tahoma', 'Arial', 'Verdana', 'Segoe UI', 'Calibri', 'Trebuchet MS', 'Georgia', 'Times New Roman', 'Century Gothic', 'Impact']

function FontField(props: { label: string; value: string; onChange: (v: string) => void }): JSX.Element {
  return (
    <div className="field">
      <label>{props.label}</label>
      <select value={props.value} onChange={(e) => props.onChange(e.target.value)} style={{ fontFamily: props.value }}>
        {FONTS.map((f) => <option key={f} value={f} style={{ fontFamily: f }}>{f}{f === 'Tahoma' ? ' (recomendada)' : ''}</option>)}
      </select>
      <span style={{ fontFamily: props.value, fontSize: 18, padding: '6px 10px', background: 'var(--bg-deep)', borderRadius: 6 }}>Cuán grande es Él</span>
    </div>
  )
}
