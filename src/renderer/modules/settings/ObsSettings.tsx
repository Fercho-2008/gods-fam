/**
 * Configuración → OBS: activar la conexión, puerto, contraseña (se guarda cifrada y no se vuelve a mostrar) y estado.
 * La conexión es solo con OBS en este mismo ordenador (127.0.0.1).
 */
import { useState } from 'react'
import { OBS_DEFAULT_PORT } from '@shared/obs'
import { api, errMsg } from '../../api'
import { useApp } from '../../state/AppState'
import { useObs } from '../../state/obs'

const STATE: Record<string, string> = {
  off: 'Desactivado',
  waiting: 'Esperando a OBS',
  connecting: 'Conectando…',
  connected: 'Conectado',
  auth: 'Falta la contraseña o no es correcta'
}

export function ObsSettings(): JSX.Element {
  const { settings, updateSettings } = useApp()
  const c = settings!.obs
  const st = useObs()
  const [pass, setPass] = useState('')
  const [msg, setMsg] = useState('')
  const savePass = async (plain: string): Promise<void> => {
    try {
      await api('obs:setPassword', plain)
      setPass('')
      setMsg(plain ? 'Contraseña guardada.' : 'Contraseña quitada.')
    } catch (e) {
      setMsg(errMsg(e))
    }
  }
  return (
    <>
      <div className="field">
        <label className="row chk">
          <input id="set-obs-on" type="checkbox" checked={c.enabled} onChange={(e) => void updateSettings({ obs: { enabled: e.target.checked } })} />
          Conectar con OBS
        </label>
        <span className="muted">
          Avisa si la emisión se corta, se pierden fotogramas o se para la grabación, y deja cambiar de escena, de transición, grabar y emitir
          (también con el asistente de voz). Se conecta solo cada vez que OBS está abierto.
        </span>
      </div>
      <div className="field row">
        <label htmlFor="set-obs-port">Puerto</label>
        <input id="set-obs-port" type="number" className="ck-num" min={1024} max={65535} defaultValue={c.port} disabled={!c.enabled}
          onBlur={(e) => {
            const n = Math.min(65535, Math.max(1024, Math.round(Number(e.target.value) || OBS_DEFAULT_PORT)))
            e.target.value = String(n)
            if (n !== c.port) void updateSettings({ obs: { port: n } })
          }} />
        <span className="muted">El de OBS es {OBS_DEFAULT_PORT} si no lo ha cambiado.</span>
      </div>
      <div className="field row">
        <label htmlFor="set-obs-pass">Contraseña</label>
        <input id="set-obs-pass" type="password" autoComplete="off" value={pass} disabled={!c.enabled} placeholder={st.hasPassword ? 'Guardada (escriba otra para cambiarla)' : 'La de OBS'}
          onChange={(e) => setPass(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && pass && void savePass(pass)} />
        <button id="set-obs-save" disabled={!c.enabled || !pass} onClick={() => void savePass(pass)}>Guardar</button>
        {st.hasPassword && <button disabled={!c.enabled} onClick={() => void savePass('')}>Quitar</button>}
      </div>
      {msg && <p className="muted">{msg}</p>}
      <div className="field">
        <div id="set-obs-state" className={`obs-state obs-${st.state}`}>
          <b>{STATE[st.state] ?? st.state}</b>
          {st.state === 'connected' && (
            <span>
              {st.version && `OBS ${st.version}`}
              {st.scene && ` · escena «${st.scene}»`}
              {st.streaming && ' · emitiendo'}
              {st.recording && ' · grabando'}
            </span>
          )}
          {st.state !== 'connected' && st.state !== 'off' && <span>{st.message}</span>}
        </div>
      </div>
      <div className="field">
        <span className="muted hint">
          En OBS, una sola vez: menú Herramientas → Ajustes del servidor WebSocket → «Activar servidor WebSocket». Copie allí la contraseña
          (botón «Mostrar información de conexión») y péguela aquí. La contraseña se guarda cifrada con la protección de Windows.
        </span>
      </div>
    </>
  )
}
