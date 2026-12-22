/**
 * Ajustes → Sunday: control remoto desde el móvil por la red local (encender, dirección, QR, PIN y dispositivos).
 */
import { useEffect, useMemo, useState } from 'react'
import qrcode from 'qrcode-generator'
import { RefreshCw, Smartphone, Unplug } from 'lucide-react'
import type { RemoteDevice, RemotePerms } from '@shared/remote'
import { api } from '../../api'
import { setRemoteStatus, useRemote } from '../../state/remote'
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

const PERMS: Array<[keyof RemotePerms, string, string]> = [
  ['project', 'Proyección', 'Enviar a directo, anterior/siguiente, negro, blanco, logo y limpiar'],
  ['navigate', 'Servicio', 'Elegir elementos del servicio y preparar el siguiente'],
  ['media', 'Multimedia', 'Pausa y volumen del vídeo, pausa del temporizador']
]

export function RemoteSettings(): JSX.Element {
  const st = useRemote()
  const [busy, setBusy] = useState(false)
  const [ip, setIp] = useState<string | null>(null)
  useEffect(() => void api('remote:status').then(setRemoteStatus).catch(() => {}), [])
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
  const url = address ? `http://${address.ip}:${st.port}` : null

  return (
    <div className="rs">
      <div className="field">
        <label className="row chk">
          <input id="set-remote" type="checkbox" checked={st.enabled} disabled={busy}
            onChange={(e) => void run(async () => setRemoteStatus(await api('remote:setEnabled', e.target.checked)))} />
          Permitir controlar la proyección desde un móvil o una tableta
        </label>
        <span className="muted">Funciona sin Internet, por la Wi-Fi o el cable de la iglesia. Solo pueden entrar los dispositivos de esta misma red que tengan el PIN.</span>
      </div>

      {st.error && <div className="rs-err">{st.error}</div>}

      {st.enabled && st.running && (
        <>
          {url ? (
            <div className="rs-connect">
              <QrCode text={url} />
              <ol className="rs-steps">
                <li>Conecta el móvil a la <b>misma Wi-Fi</b> que este ordenador.</li>
                <li>
                  Escanea el código con la cámara o escribe en el navegador:
                  <span className="rs-url" id="remote-url">{url}</span>
                </li>
                <li>
                  Escribe el PIN:
                  <span className="rs-pin" id="remote-pin">{st.pin.slice(0, 3)} {st.pin.slice(3)}</span>
                </li>
              </ol>
            </div>
          ) : (
            <div className="rs-err">Este ordenador no está conectado a ninguna red. Conéctalo a la Wi-Fi o al cable de la iglesia.</div>
          )}

          <div className="rs-tools">
            {st.addresses.length > 1 && (
              <label className="row">
                Red
                <select value={address?.ip} onChange={(e) => setIp(e.target.value)}>
                  {st.addresses.map((a) => (
                    <option key={a.ip} value={a.ip}>{a.ip} ({a.iface})</option>
                  ))}
                </select>
              </label>
            )}
            <button disabled={busy} onClick={() => void run(async () => setRemoteStatus(await api('remote:newPin')))} title="Los dispositivos conectados tendrán que volver a entrar">
              <RefreshCw size={14} /> Cambiar el PIN
            </button>
            <label className="row">
              Puerto
              <input type="number" className="ck-num" min={1024} max={65535} defaultValue={st.port} key={st.port}
                onBlur={(e) => {
                  const n = Math.round(Number(e.target.value))
                  if (n >= 1024 && n <= 65535 && n !== st.port) void run(async () => setRemoteStatus(await api('remote:setPort', n)))
                  else e.target.value = String(st.port)
                }} />
            </label>
          </div>
          <p className="muted rs-note">
            La primera vez, Windows puede preguntar si GOD'S FAM puede usar la red: marca <b>«Redes privadas»</b> y acepta. Si la Wi-Fi de la iglesia
            es de invitados y separa los dispositivos, el móvil no podrá ver el ordenador: usa la red normal.
          </p>

          <h4 className="rs-h">Dispositivos ({st.devices.length})</h4>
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
            <p className="muted">Todavía no se ha conectado ningún dispositivo.</p>
          )}
        </>
      )}
    </div>
  )
}

function Device({ d }: { d: RemoteDevice }): JSX.Element {
  return (
    <div className={'rs-dev' + (d.connected ? ' on' : '')}>
      <Smartphone size={20} />
      <div className="rs-dev-name">
        <b>{d.name}</b>
        <span className="muted">{d.ip} · {d.connected ? 'conectado' : 'sin conexión ahora'}</span>
      </div>
      <div className="rs-perms">
        {PERMS.map(([k, label, hint]) => (
          <label key={k} className="row chk" title={hint}>
            <input type="checkbox" checked={d.perms[k]} onChange={(e) => void api('remote:perms', d.id, { ...d.perms, [k]: e.target.checked })} />
            {label}
          </label>
        ))}
      </div>
      <button onClick={() => void api('remote:kick', d.id)}>
        <Unplug size={14} /> Desconectar
      </button>
    </div>
  )
}
