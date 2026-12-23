/**
 * Apartado «Modo avanzado» del panel de SION: encender/apagar el cerebro local, descargarlo (con su tamaño delante),
 * ver si está cargado y cuánto ocupa, cerrarlo, y una caja para probarlo escribiendo.
 * El cerebro solo existe mientras se usa: apagado = 0 MB (docs/SION-IA.md).
 */
import { useEffect, useState } from 'react'
import { BRAIN_MODELS, BRAIN_RUNTIME, formatBytes, type BrainStatus } from '@shared/sion/brain'
import { ASSISTANTS, type AssistantId } from '@shared/sion/assistants'
import { api, errMsg } from '../api'

const STATE: Record<BrainStatus['state'], string> = {
  off: 'Apagado (no ocupa memoria)',
  missing: 'Falta descargarlo',
  downloading: 'Descargando…',
  starting: 'Arrancando…',
  ready: 'Cargado y listo',
  error: 'Error'
}

export function BrainPanel({ enabled, advanced, assistant, onToggle }: { enabled: boolean; advanced: boolean; assistant: AssistantId; onToggle: (on: boolean) => void }): JSX.Element {
  const [st, setSt] = useState<BrainStatus | null>(null)
  const [ask, setAsk] = useState('')
  const [answer, setAnswer] = useState('')
  const [busy, setBusy] = useState(false)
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
  const test = async (): Promise<void> => {
    const q = ask.trim()
    if (!q) return
    setBusy(true)
    setAnswer('')
    setMsg('')
    const a = ASSISTANTS[assistant]
    const t0 = performance.now()
    try {
      const r = await api('sion:brainChat', [
        { role: 'system', content: `Eres ${a.name}, el asistente de GOD'S FAM (programa de proyección de la Iglesia Maranatha). Hablas en español de España, siempre de usted, y llamas «señor» al usuario. Respuestas cortas, de una o dos frases. Nunca escribas versículos de memoria. Si no sabes algo, dilo.` },
        { role: 'user', content: q }
      ], [], 200)
      const m = r.message as { content?: string } | null
      setAnswer(`${m?.content?.trim() || '(sin respuesta)'}  · ${((performance.now() - t0) / 1000).toFixed(1).replace('.', ',')} s`)
    } catch (e) {
      setMsg(errMsg(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <fieldset className="sion-brain">
      <legend>Modo avanzado (inteligencia local)</legend>
      <label className="chk">
        <input type="checkbox" checked={advanced} onChange={(e) => onToggle(e.target.checked)} /> Activar el modo avanzado: conversa, entiende frases libres y usa las funciones de GOD'S FAM
      </label>
      <p className="sion-note">Funciona sin Internet. Solo ocupa memoria mientras lo usa: se cierra solo tras 5 minutos sin hablarle y al desactivarlo. Las órdenes de siempre siguen funcionando igual y al momento.</p>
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
          {enabled && (st.state === 'off' || st.state === 'ready' || st.state === 'error') && (
            <div className="sion-brain-test">
              <input value={ask} placeholder={`Escriba una pregunta para ${ASSISTANTS[assistant].name}…`} maxLength={400} onChange={(e) => setAsk(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && !busy && void test()} />
              <button disabled={busy || !ask.trim()} onClick={() => void test()}>{busy ? (st.state === 'ready' ? 'Pensando…' : 'Cargando…') : 'Preguntar'}</button>
            </div>
          )}
          {answer && <p className="sion-brain-answer">{answer}</p>}
        </>
      )}
      {msg && <p className="sion-warn">{msg}</p>}
    </fieldset>
  )
}
