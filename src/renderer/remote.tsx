/**
 * GOD'S FAM SUNDAY — página del control remoto (se abre en el navegador del móvil o la tableta, por la red local).
 * No usa Electron: habla con el servidor del ordenador por HTTP (órdenes) y Server-Sent Events (estado en tiempo real).
 * Reutiliza la misma pantalla Sunday que el ordenador.
 */
import { StrictMode, useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { LogOut, Wifi, WifiOff } from 'lucide-react'
import type { RemoteLayout, RemotePerms } from '@shared/remote'
import type { SundayAction, SundayState } from '@shared/sunday'
import { SundayView } from './modules/sunday/SundayView'
import { PhoneMic } from './modules/sunday/PhoneMic'
import { SundayIcon } from './components/SundayIcon'
import logo from './assets/logo-256.png'
import './remote.css'

type Me = { id: string; name: string; perms: RemotePerms; layout?: RemoteLayout }
type Conn = 'checking' | 'login' | 'online' | 'reconnecting'

const NAME_KEY = 'gf.remote.name'

function uid(): string {
  const b = new Uint8Array(12)
  crypto.getRandomValues(b)
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')
}

async function post(path: string, body: unknown): Promise<{ status: number; data: Record<string, unknown> }> {
  const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), credentials: 'same-origin', cache: 'no-store' })
  let data: Record<string, unknown> = {}
  try {
    data = await r.json()
  } catch {
    /* sin cuerpo */
  }
  return { status: r.status, data }
}

function Remote(): JSX.Element {
  const [conn, setConn] = useState<Conn>('checking')
  const [me, setMe] = useState<Me | null>(null)
  const [state, setState] = useState<SundayState | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const es = useRef<EventSource | null>(null)

  const close = (): void => {
    es.current?.close()
    es.current = null
  }

  const connect = useCallback((): void => {
    close()
    const src = new EventSource('/api/events')
    es.current = src
    src.addEventListener('open', () => setConn('online'))
    src.addEventListener('me', (e) => setMe(JSON.parse((e as MessageEvent).data)))
    src.addEventListener('state', (e) => setState(JSON.parse((e as MessageEvent).data)))
    src.addEventListener('bye', (e) => {
      close()
      setState(null)
      setMe(null)
      setNotice(JSON.parse((e as MessageEvent).data).reason ?? 'Se ha cerrado la conexión.')
      setConn('login')
    })
    src.addEventListener('error', () => {
      // el navegador vuelve a intentarlo solo; comprobamos si la sesión sigue valiendo
      setConn('reconnecting')
      void fetch('/api/me', { cache: 'no-store' })
        .then((r) => {
          if (r.status === 401) {
            close()
            setState(null)
            setConn('login')
          }
        })
        .catch(() => {})
    })
  }, [])

  useEffect(() => {
    void fetch('/api/me', { cache: 'no-store' })
      .then(async (r) => {
        if (r.ok) {
          setMe(await r.json())
          connect()
        } else setConn('login')
      })
      .catch(() => setConn('reconnecting'))
    return close
  }, [connect])

  // al volver a la pestaña (pantalla del móvil apagada), reconectar enseguida
  useEffect(() => {
    const onVis = (): void => {
      if (document.visibilityState === 'visible' && me && (!es.current || es.current.readyState === EventSource.CLOSED)) connect()
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [me, connect])

  const act = useCallback((a: SundayAction): void => {
    const id = uid()
    const send = async (tries: number): Promise<void> => {
      try {
        const r = await post('/api/action', { id, action: a })
        if (r.status === 401) {
          setConn('login')
          return
        }
        if (r.status === 403) setNotice('Este dispositivo no tiene permiso para eso.')
        else if (r.status === 503) setNotice('El programa del ordenador no está listo.')
      } catch {
        // sin red: se reintenta con el MISMO id (el ordenador no la repite si ya le llegó)
        if (tries > 0) setTimeout(() => void send(tries - 1), 700)
        else setNotice('No se pudo enviar la orden. Comprueba la Wi-Fi.')
      }
    }
    void send(3)
  }, [])

  useEffect(() => {
    if (!notice) return
    const t = setTimeout(() => setNotice(null), 4000)
    return () => clearTimeout(t)
  }, [notice])

  if (conn === 'checking') return <Splash text="Conectando con el ordenador…" />
  if (conn === 'login' || !me)
    return (
      <Login
        notice={notice}
        busy={busy}
        onLogin={async (name, pin) => {
          setBusy(true)
          setNotice(null)
          try {
            const r = await post('/api/login', { name, pin })
            if (r.status === 200) {
              localStorage.setItem(NAME_KEY, name)
              setMe(r.data as unknown as Me)
              setConn('reconnecting')
              connect()
            } else if (r.data.wait) setNotice(`Demasiados intentos. Espera ${fmtWait(Number(r.data.wait))} y vuelve a probar.`)
            else if (r.data.error === 'PIN incorrecto') setNotice('PIN incorrecto. Míralo en el ordenador: Ajustes → Sunday.')
            else setNotice(String(r.data.error ?? 'No se pudo entrar.'))
          } catch {
            setNotice('No se encuentra el ordenador. Comprueba que estás en la misma Wi-Fi.')
          } finally {
            setBusy(false)
          }
        }}
      />
    )

  const online = conn === 'online' && !!state
  const top = (
    <div className="sd-top rm-top">
      <span className="sd-brand"><SundayIcon size={22} /> GOD'S FAM <b>SUNDAY</b></span>
      <span className="spacer" />
      <span className={'rm-conn' + (online ? ' on' : '')} role="status">
        {online ? <Wifi size={16} /> : <WifiOff size={16} />}
        {online ? (state?.projectionOpen ? 'Conectado · proyectando' : 'Conectado · proyección apagada') : 'Reconectando…'}
      </span>
      <button
        className="rm-out"
        onClick={() => {
          void post('/api/logout', {}).catch(() => {})
          close()
          setMe(null)
          setState(null)
          setConn('login')
        }}
        title="Salir"
      >
        <LogOut size={16} /> Salir
      </button>
    </div>
  )
  return (
    <>
      {state ? (
        <SundayView state={state} act={act} top={top} disabled={!online} can={me.perms} show={me.layout} />
      ) : (
        <Splash text="Esperando al ordenador…" />
      )}
      {state?.assistant && me.perms.project && <PhoneMic assistant={state.assistant} disabled={!online} />}
      {!online && state && <div className="rm-banner">Sin conexión con el ordenador. Reintentando…</div>}
      {notice && <div className="rm-toast" role="alert">{notice}</div>}
    </>
  )
}

function fmtWait(s: number): string {
  return s >= 60 ? `${Math.ceil(s / 60)} min` : `${s} s`
}

function Splash({ text }: { text: string }): JSX.Element {
  return (
    <div className="rm-splash">
      <img src={logo} alt="GOD'S FAM" />
      <span>{text}</span>
    </div>
  )
}

function Login({ onLogin, notice, busy }: { onLogin(name: string, pin: string): void; notice: string | null; busy: boolean }): JSX.Element {
  const [name, setName] = useState(() => localStorage.getItem(NAME_KEY) ?? '')
  const [pin, setPin] = useState('')
  const submit = (e: FormEvent): void => {
    e.preventDefault()
    if (pin.length === 6) onLogin(name.trim() || 'Móvil', pin)
  }
  return (
    <form className="rm-login" onSubmit={submit}>
      <img src={logo} alt="GOD'S FAM" />
      <h1>
        GOD'S FAM <b>SUNDAY</b>
      </h1>
      <p>Control remoto de la proyección</p>
      <label>
        Tu nombre (para que el ordenador sepa quién es)
        <input value={name} onChange={(e) => setName(e.target.value.slice(0, 40))} placeholder="Ej.: Ana, tableta del púlpito" autoComplete="nickname" />
      </label>
      <label>
        PIN (lo ves en el ordenador, en Ajustes → Sunday)
        <input
          className="rm-pin"
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="••••••"
          aria-label="PIN de 6 cifras"
          autoFocus
        />
      </label>
      <button className="rm-enter" disabled={busy || pin.length !== 6}>
        {busy ? 'Entrando…' : 'Entrar'}
      </button>
      {notice && <div className="rm-err" role="alert">{notice}</div>}
    </form>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Remote />
  </StrictMode>
)
