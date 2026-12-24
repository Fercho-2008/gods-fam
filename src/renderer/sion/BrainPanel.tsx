/**
 * Apartado «Modo avanzado» del panel de SION: encender/apagar el cerebro local, descargarlo (con su tamaño delante),
 * ver si está cargado y cuánto ocupa, cerrarlo, y una caja para probarlo escribiendo.
 * El cerebro solo existe mientras se usa: apagado = 0 MB (docs/SION-IA.md).
 */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { BRAIN_MODELS, BRAIN_RUNTIME, formatBytes, type BrainStatus } from '@shared/sion/brain'
import { EARS_MODELS, EARS_RUNTIME, type EarsStatus } from '@shared/sion/ears'
import { NATURAL_VOICES, allVoiceFiles, type VoiceStatus } from '@shared/sion/voices'
import { ASSISTANTS, type AssistantId } from '@shared/sion/assistants'
import { api, errMsg } from '../api'
import { chatLines, forgetChat, subscribeChat, warmBrain } from './converse'
import { sion } from './controller'
import { useSion } from './store'
import { forgetMemory, getMemory, refreshMemory, subscribeMemory } from './memoryStore'

/** Lo que el asistente recuerda (compartido por los tres), con un botón para olvidar cada cosa. */
function MemoryList(): JSX.Element {
  const items = useSyncExternalStore(subscribeMemory, getMemory)
  useEffect(() => {
    void refreshMemory()
  }, [])
  return (
    <div className="sion-mem">
      <b>Lo que recuerda</b>
      {items.length ? (
        <ul>
          {items.map((x) => (
            <li key={x.id}>
              <span>{x.text}</span>
              <button title="Olvidar esto" onClick={() => void forgetMemory(x.id)}>Olvidar</button>
            </li>
          ))}
        </ul>
      ) : (
        <p>Nada todavía. Dígale «recuerda que…» y lo guardará en este ordenador.</p>
      )}
    </div>
  )
}

const STATE: Record<BrainStatus['state'], string> = {
  off: 'Apagado (no ocupa memoria)',
  missing: 'Falta descargarlo',
  downloading: 'Descargando…',
  starting: 'Arrancando…',
  ready: 'Cargado y listo',
  error: 'Error'
}

type Humor = 'none' | 'subtle' | 'more'

/**
 * «Voz natural» (Piper): vale en los DOS modos. Cada asistente con su voz fija (Bruno, claude mejorada, sharvard).
 * Programa aparte que se descarga una vez; si falta o falla, habla la voz de Windows.
 */
export function VoicePanel({ enabled, natural, assistant, onToggle }: { enabled: boolean; natural: boolean; assistant: AssistantId; onToggle: (on: boolean) => void }): JSX.Element {
  const [st, setSt] = useState<VoiceStatus | null>(null)
  const [msg, setMsg] = useState('')
  useEffect(() => {
    void api('sion:natural').then(setSt).catch(() => undefined)
    return window.gf.on('sion:natural', (s) => setSt(s as VoiceStatus))
  }, [])
  const total = st?.total ?? allVoiceFiles().reduce((a, f) => a + f.bytes, 0)
  const download = async (): Promise<void> => {
    setMsg('')
    try {
      await api('sion:naturalDownload')
    } catch (e) {
      setMsg(errMsg(e))
    }
  }
  const state = !st ? '' : st.state === 'off' ? 'Activada: se carga al hablar' : st.state === 'ready' ? 'Activada y cargada' : STATE[st.state]
  return (
    <fieldset className="sion-brain sion-voice">
      <legend>Voz natural</legend>
      <label className="chk">
        <input type="checkbox" checked={natural} onChange={(e) => onToggle(e.target.checked)} /> Hablar con voz natural (en el modo normal y en el avanzado)
      </label>
      <p className="sion-note">Voz de este asistente: <b>{NATURAL_VOICES[assistant].label}</b>. Sin Internet. Si falta o falla, habla con la voz de Windows.</p>
      {natural && st && (
        <>
          <div className="sion-brain-row">
            <span>SION: Bruno · SHALOM: claude mejorada · EDÉN: sharvard</span>
            <span className={'sion-brain-state b-' + st.state}>{state}{st.state === 'ready' && st.memMb ? ` · ${st.memMb.toLocaleString('es-ES')} MB` : ''}</span>
          </div>
          {st.state === 'missing' && (
            <div className="sion-brain-row">
              <span className="sion-note">Hay que descargarlas una vez: <b>{formatBytes(total)}</b> (motor Piper, GPL-3.0, como programa aparte, y las tres voces). Se comprueba que los archivos son los correctos.</span>
              <button onClick={() => void download()}>Descargar ({formatBytes(total)})</button>
            </div>
          )}
          {st.state === 'downloading' && (
            <div className="sion-brain-bar">
              <i style={{ width: `${Math.min(100, ((st.done ?? 0) / Math.max(1, st.total ?? 1)) * 100)}%` }} />
              <span>{formatBytes(st.done ?? 0)} de {formatBytes(st.total ?? 0)}</span>
            </div>
          )}
          {st.state === 'error' && st.message && <p className="sion-warn">{st.message}</p>}
          <p className="sion-note">Créditos: {Object.values(NATURAL_VOICES).map((v) => v.credit).join(' · ')}.</p>
        </>
      )}
      {natural && !enabled && <p className="sion-warn">Active el asistente (arriba) para usarla.</p>}
      {msg && <p className="sion-warn">{msg}</p>}
    </fieldset>
  )
}

/**
 * «Oídos mejorados» (Whisper): vale en los DOS modos. No es inteligencia: solo escribe mejor lo que se dice tras «Oye …».
 * Programa aparte que se descarga una vez, se carga al usarlo y se cierra solo (0 MB apagado).
 */
export function EarsPanel({ enabled, ears, onToggle }: { enabled: boolean; ears: boolean; onToggle: (on: boolean) => void }): JSX.Element {
  const [st, setSt] = useState<EarsStatus | null>(null)
  const [msg, setMsg] = useState('')
  useEffect(() => {
    void api('sion:ears').then(setSt).catch(() => undefined)
    return window.gf.on('sion:ears', (s) => setSt(s as EarsStatus))
  }, [])
  const total = st?.total ?? (st ? EARS_MODELS[st.model].bytes + EARS_RUNTIME.bytes : 0)
  const download = async (): Promise<void> => {
    setMsg('')
    try {
      await api('sion:earsDownload')
    } catch (e) {
      setMsg(errMsg(e))
    }
  }
  return (
    <fieldset className="sion-brain sion-ears">
      <legend>Oídos mejorados</legend>
      <label className="chk">
        <input type="checkbox" checked={ears} onChange={(e) => onToggle(e.target.checked)} /> Entender mejor lo que se dice (números, nombres, títulos de canciones)
      </label>
      <p className="sion-note">Sirve en el modo normal y en el avanzado. «Oye …» se sigue oyendo igual; lo que dice después lo escribe un reconocedor más preciso, sin Internet. Solo ocupa memoria mientras lo usa.</p>
      {ears && st && (
        <>
          <div className="sion-brain-row">
            <span><b>{EARS_MODELS[st.model].label}</b></span>
            <span className={'sion-brain-state b-' + st.state}>{st.state === 'off' ? 'Activados: se cargan al decir «Oye …»' : st.state === 'ready' ? 'Activados y cargados' : STATE[st.state]}{st.state === 'ready' && st.memMb ? ` · ${st.memMb.toLocaleString('es-ES')} MB` : ''}</span>
          </div>
          {st.state === 'missing' && (
            <div className="sion-brain-row">
              <span className="sion-note">Hay que descargarlos una vez: <b>{formatBytes(total)}</b> (whisper.cpp y su modelo, licencia MIT). Se comprueba que los archivos son los correctos.</span>
              <button onClick={() => void download()}>Descargar ({formatBytes(total)})</button>
            </div>
          )}
          {st.state === 'downloading' && (
            <div className="sion-brain-bar">
              <i style={{ width: `${Math.min(100, ((st.done ?? 0) / Math.max(1, st.total ?? 1)) * 100)}%` }} />
              <span>{formatBytes(st.done ?? 0)} de {formatBytes(st.total ?? 0)}</span>
            </div>
          )}
          {st.state === 'error' && st.message && <p className="sion-warn">{st.message}</p>}
        </>
      )}
      {ears && !enabled && <p className="sion-warn">Active el asistente (arriba) para usarlos.</p>}
      {msg && <p className="sion-warn">{msg}</p>}
    </fieldset>
  )
}

export function BrainPanel({ enabled, advanced, assistant, humor, onToggle, onHumor }: { enabled: boolean; advanced: boolean; assistant: AssistantId; humor: Humor; onToggle: (on: boolean) => void; onHumor: (h: Humor) => void }): JSX.Element {
  const [st, setSt] = useState<BrainStatus | null>(null)
  const [ask, setAsk] = useState('')
  const lines = useSyncExternalStore(subscribeChat, () => chatLines(assistant))
  const status = useSion().status
  const busy = status === 'processing' || status === 'executing' || status === 'speaking'
  const end = useRef<HTMLDivElement>(null)
  // con el chat abierto, el cerebro va leyendo sus instrucciones para que la primera pregunta no tarde
  const canChat = enabled && advanced && (st?.state === 'off' || st?.state === 'ready')
  useEffect(() => {
    if (canChat) warmBrain(assistant)
  }, [canChat, assistant])
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' })
  }, [lines.length])
  const [msg, setMsg] = useState('')

  useEffect(() => {
    void api('sion:brain').then(setSt).catch(() => undefined)
    return window.gf.on('sion:brain', (s) => setSt(s as BrainStatus))
  }, [])
  useEffect(() => {
    if (st?.state !== 'ready') return
    const t = setInterval(() => void api('sion:brain').then(setSt).catch(() => undefined), 5000)
    return () => clearInterval(t)
  }, [st?.state])

  const model = st ? BRAIN_MODELS[st.model] : null
  const size = st && model ? (st.state === 'missing' || st.state === 'downloading' ? st.total ?? model.bytes + BRAIN_RUNTIME.bytes : null) : null

  const download = async (): Promise<void> => {
    setMsg('')
    try {
      await api('sion:brainDownload')
    } catch (e) {
      setMsg(errMsg(e))
    }
  }
  const send = (): void => {
    const q = ask.trim()
    if (!q || busy) return
    setAsk('')
    setMsg('')
    void sion.ask(q)
  }

  return (
    <fieldset className="sion-brain">
      <legend>Modo avanzado (inteligencia local)</legend>
      <label className="chk">
        <input type="checkbox" checked={advanced} onChange={(e) => onToggle(e.target.checked)} /> Activar el modo avanzado: conversa, entiende frases libres y usa las funciones de GOD'S FAM
      </label>
      <p className="sion-note">Funciona sin Internet. Solo ocupa memoria mientras lo usa: se cierra solo tras 5 minutos sin hablarle y al desactivarlo. Las órdenes de siempre siguen funcionando igual y al momento.</p>
      {advanced && (
        <label className="row">
          Humor
          <select value={humor} onChange={(e) => onHumor(e.target.value as Humor)}>
            <option value="none">Sin bromas</option>
            <option value="subtle">Sutil, de vez en cuando</option>
            <option value="more">Algo más de humor</option>
          </select>
        </label>
      )}
      {advanced && !enabled && <p className="sion-warn">Active el asistente (arriba) para usar el modo avanzado.</p>}
      {advanced && st && model && (
        <>
          <div className="sion-brain-row">
            <span>
              <b>{model.label}</b> · {st.why}
            </span>
            <span className={'sion-brain-state b-' + st.state}>{STATE[st.state]}{st.state === 'ready' && st.memMb ? ` · ${st.memMb.toLocaleString('es-ES')} MB` : ''}</span>
          </div>
          {st.state === 'missing' && (
            <div className="sion-brain-row">
              <span className="sion-note">Hay que descargarlo una vez: <b>{formatBytes(size ?? 0)}</b> (motor y modelo, licencias MIT y Apache-2.0). Se comprueba que el archivo es el correcto.</span>
              <button onClick={() => void download()}>Descargar ({formatBytes(size ?? 0)})</button>
            </div>
          )}
          {st.state === 'downloading' && (
            <div className="sion-brain-bar" title={`${formatBytes(st.done ?? 0)} de ${formatBytes(st.total ?? 0)}`}>
              <i style={{ width: `${Math.min(100, ((st.done ?? 0) / Math.max(1, st.total ?? 1)) * 100)}%` }} />
              <span>{formatBytes(st.done ?? 0)} de {formatBytes(st.total ?? 0)}</span>
            </div>
          )}
          {st.state === 'error' && <p className="sion-warn">{st.message}</p>}
          {st.state === 'ready' && (
            <div className="sion-brain-row">
              <span className="sion-note">Se cerrará solo si no se usa en 5 minutos.</span>
              <button onClick={() => void api('sion:brainStop')}>Cerrar ahora</button>
            </div>
          )}
          {enabled && st.state !== 'missing' && st.state !== 'downloading' && (
            <div className="sion-chat">
              <div className="sion-chat-log">
                {!lines.length && <p className="sion-note">Escríbale o háblele con «Oye {ASSISTANTS[assistant].name}». Por ejemplo: «ponme el salmo del buen pastor», «saca la canción de la gracia» o «quita todo de la pantalla».</p>}
                {lines.map((l, i) => (
                  <p key={i} className={'sion-msg m-' + l.who}>
                    {l.who === 'assistant' && <b>{ASSISTANTS[assistant].name}</b>}
                    {l.text}
                    {l.did && <small>Hecho: «{l.did}»</small>}
                    {l.list && <span className="sion-list">{l.list.map((x) => <small key={x}>{x}</small>)}</span>}
                  </p>
                ))}
                {(status === 'processing' || status === 'executing') && <p className="sion-msg m-assistant m-wait"><b>{ASSISTANTS[assistant].name}</b>{st.state === 'ready' ? 'Pensando…' : 'Despertando el cerebro…'}</p>}
                <div ref={end} />
              </div>
              <div className="sion-brain-test">
                <input value={ask} placeholder={`Escriba a ${ASSISTANTS[assistant].name}…`} maxLength={400} onChange={(e) => setAsk(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && send()} />
                <button disabled={busy || !ask.trim()} onClick={send}>Enviar</button>
                {!!lines.length && <button title="Empezar una conversación nueva" onClick={() => forgetChat(assistant)}>Nueva</button>}
              </div>
            </div>
          )}
        </>
      )}
      {advanced && <MemoryList />}
      {msg && <p className="sion-warn">{msg}</p>}
    </fieldset>
  )
}
