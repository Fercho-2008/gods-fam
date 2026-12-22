/**
 * GOD'S FAM SUNDAY en el ordenador: código QR para entrar desde el móvil, PIN, dispositivos conectados
 * y qué aparece en el móvil (con una vista previa en directo). Se abre con el botón «Sunday» de la barra
 * y también está en Ajustes → Sunday (móvil).
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import qrcode from 'qrcode-generator'
import { RefreshCw, Smartphone, Unplug } from 'lucide-react'
import { DEFAULT_LAYOUT, LAYOUT_KEYS, LAYOUT_LABEL, LAYOUT_PRESETS, type RemoteDevice, type RemoteLayout } from '@shared/remote'
import { api } from '../../api'
import { Dialog } from '../../components/Dialog'
import { useApp } from '../../state/AppState'
import { useProjection } from '../../state/projection'
import { setRemoteStatus, useRemote } from '../../state/remote'
import { buildSundayState } from '../../state/sunday'
import { SundayView } from '../sunday/SundayView'
import './remote-settings.css'

/** Código QR dibujado como un único trazado SVG (sin HTML incrustado). */
export function QrCode({ text, size = 176 }: { text: string; size?: number }): JSX.Element {
  const { n, d } = useMemo(() => {
    const qr = qrcode(0, 'M')
    qr.addData(text)
    qr.make()
    const n = qr.getModuleCount()
    let d = ''
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + 4} ${r + 4}h1v1h-1z`
    return { n, d }
  }, [text])
  return (
    <svg className="rs-qr" width={size} height={size} viewBox={`0 0 ${n + 8} ${n + 8}`} role="img" aria-label={`Código QR de ${text}`} shapeRendering="crispEdges">
      <rect width={n + 8} height={n + 8} fill="#fff" />
      <path d={d} fill="#000" />
    </svg>
  )
}

/** Ventana del botón «Sunday»: al abrirla se enciende el control remoto (se puede apagar dentro). */
export function SundayDialog(): JSX.Element {
  const { setDialog } = useApp()
  return (
    <Dialog title="GOD'S FAM SUNDAY · control desde el móvil" onClose={() => setDialog(null)} className="sun-dialog" footer={<button onClick={() => setDialog(null)}>Cerrar</button>}>
      <RemoteSettings autoStart />
    </Dialog>
  )
}

export function RemoteSettings({ autoStart = false }: { autoStart?: boolean }): JSX.Element {
  const st = useRemote()
  const [busy, setBusy] = useState(false)
  const [ip, setIp] = useState<string | null>(null)
  const started = useRef(false)

  useEffect(() => {
    void api('remote:status').then(async (s) => {
      setRemoteStatus(s)
      // abrir la ventana Sunday = querer usar el móvil: se enciende solo
      if (autoStart && !s.enabled && !started.current) {
        started.current = true
        setRemoteStatus(await api('remote:setEnabled', true))
      }
    }).catch(() => {})
  }, [autoStart])

  if (!st) return <p className="muted">Cargando…</p>
  const run = async (f: () => Promise<unknown>): Promise<void> => {
    setBusy(true)
    try {
      await f()
    } finally {
      setBusy(false)
    }
  }
  const address = st.addresses.find((a) => a.ip === ip) ?? st.addresses[0]
  const url = address ? `http${st.secure ? 's' : ''}://${address.ip}:${st.port}` : null
  const layout = { ...DEFAULT_LAYOUT, ...st.layout }
  const setLayout = (patch: Partial<RemoteLayout>): void => {
    setRemoteStatus({ ...st, layout: { ...layout, ...patch } })
    void api('remote:layout', patch).then(setRemoteStatus).catch(() => {})
  }
  const preset = LAYOUT_PRESETS.find((p) => LAYOUT_KEYS.every((k) => p.layout[k] === layout[k]))?.id

  return (
    <div className="sun">
      <section className="sun-col sun-connect">
        <label className="row chk sun-power">
          <input id="set-remote" type="checkbox" checked={st.enabled} disabled={busy}
            onChange={(e) => void run(async () => setRemoteStatus(await api('remote:setEnabled', e.target.checked)))} />
          <b>Control desde el móvil {st.enabled && st.running ? 'encendido' : 'apagado'}</b>
        </label>
        {st.error && <div className="rs-err">{st.error}</div>}

        {!st.enabled && <p className="muted">Enciéndelo para que aparezca el código QR. Funciona sin Internet, por la Wi-Fi de la iglesia, y solo entra quien tenga el PIN.</p>}

        {st.enabled && st.running && (url ? (
          <>
            <div className="sun-qr">
              <QrCode text={url} size={212} />
            </div>
            <ol className="rs-steps">
              <li>Conecta el móvil a la <b>misma Wi-Fi</b> que este ordenador.</li>
              <li>Escanea el código con la cámara del móvil. <span className="muted">O escribe </span><span className="rs-url" id="remote-url">{url}</span></li>
              {st.secure && (
                <li>
                  La primera vez el móvil avisa de que la conexión «no es privada»: pulsa <b>Configuración avanzada</b> y <b>Continuar</b>.{' '}
                  <span className="muted">Es normal: la conexión va cifrada con un certificado de este ordenador, sin Internet. Hace falta para hablar con el asistente desde el móvil.</span>
                </li>
              )}
              <li>Escribe el PIN: <span className="rs-pin" id="remote-pin">{st.pin.slice(0, 3)} {st.pin.slice(3)}</span></li>
            </ol>
            <div className="rs-tools">
              <button disabled={busy} onClick={() => void run(async () => setRemoteStatus(await api('remote:newPin')))} title="Los móviles conectados tendrán que volver a entrar">
                <RefreshCw size={14} /> Cambiar el PIN
              </button>
              {st.addresses.length > 1 && (
                <select value={address?.ip} onChange={(e) => setIp(e.target.value)} aria-label="Red">
                  {st.addresses.map((a) => <option key={a.ip} value={a.ip}>{a.iface} ({a.ip})</option>)}
                </select>
              )}
              <label className="row" title="Cámbialo solo si otro programa usa este número">
                Puerto
                <input type="number" className="ck-num" min={1024} max={65535} defaultValue={st.port} key={st.port}
                  onBlur={(e) => {
                    const n = Math.round(Number(e.target.value))
                    if (n >= 1024 && n <= 65535 && n !== st.port) void run(async () => setRemoteStatus(await api('remote:setPort', n)))
                    else e.target.value = String(st.port)
                  }} />
              </label>
            </div>

            <h4 className="rs-h">Conectados ({st.devices.filter((d) => d.connected).length})</h4>
            {st.devices.length ? (
              <div className="rs-devs">
                {st.devices.map((d) => <Device key={d.id} d={d} />)}
                {st.devices.length > 1 && (
                  <button className="rs-all" onClick={() => void api('remote:kick', 'all')}>
                    <Unplug size={14} /> Desconectar todos
                  </button>
                )}
              </div>
            ) : (
              <p className="muted sun-wait">Esperando a que entre un móvil…</p>
            )}
            <p className="muted rs-note">
              Si Windows pregunta si GOD'S FAM puede usar la red, marca <b>«Redes privadas»</b>. En una Wi-Fi de invitados que separa los aparatos
              el móvil no verá el ordenador: usa la red normal.
            </p>
          </>
        ) : (
          <div className="rs-err">Este ordenador no está conectado a ninguna red. Conéctalo a la Wi-Fi o al cable de la iglesia.</div>
        ))}
      </section>

      <section className="sun-col sun-layout" aria-label="Qué aparece en el móvil">
        <h4 className="rs-h">Qué aparece en el móvil</h4>
        <div className="sun-presets" role="group" aria-label="Configuraciones rápidas">
          {LAYOUT_PRESETS.map((p) => (
            <button key={p.id} className={preset === p.id ? 'on' : ''} aria-pressed={preset === p.id} title={p.hint} onClick={() => setLayout(p.layout)}>{p.name}</button>
          ))}
        </div>
        <p className="muted sun-hint">Quita lo que no uses: el móvil queda más sencillo y rápido, y lo quitado tampoco se puede hacer desde él.</p>
        <ul className="sun-toggles">
          {LAYOUT_KEYS.map((k) => (
            <li key={k}>
              <label className="row chk" title={LAYOUT_LABEL[k][1]}>
                <input type="checkbox" data-layout={k} checked={layout[k]} onChange={(e) => setLayout({ [k]: e.target.checked })} />
                <span>
                  {LAYOUT_LABEL[k][0]}
                  <small className="muted">{LAYOUT_LABEL[k][1]}</small>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </section>

      <section className="sun-col sun-preview" aria-label="Vista previa del móvil">
        <h4 className="rs-h">Así se ve en el móvil</h4>
        <PhonePreview layout={layout} />
      </section>
    </div>
  )
}

/** El móvil en pequeño, con lo que hay ahora mismo en el programa (solo para mirar). */
function PhonePreview({ layout }: { layout: RemoteLayout }): JSX.Element {
  const { service } = useApp()
  const p = useProjection()
  const state = useMemo(() => buildSundayState(service, p), [service, p])
  const top = (
    <div className="sd-top">
      <span className="sd-brand">GOD'S FAM <b>SUNDAY</b></span>
    </div>
  )
  return (
    <div className="sun-phone" aria-hidden="true">
      <div className="sun-phone-screen">
        <SundayView state={state} act={() => {}} top={top} show={layout} />
      </div>
    </div>
  )
}

function Device({ d }: { d: RemoteDevice }): JSX.Element {
  return (
    <div className={'rs-dev' + (d.connected ? ' on' : '')}>
      <Smartphone size={18} />
      <div className="rs-dev-name">
        <b>{d.name}</b>
        <span className="muted">{d.connected ? 'conectado' : 'sin conexión ahora'} · {d.ip}</span>
      </div>
      <button onClick={() => void api('remote:kick', d.id)} title="Cerrar su sesión (tendrá que volver a escribir el PIN)">
        <Unplug size={14} /> Desconectar
      </button>
    </div>
  )
}
