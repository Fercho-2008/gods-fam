import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, Check, Music, Search, X } from 'lucide-react'
import type { SongSummary } from '@shared/types'
import { api } from '../../api'
import { useApp } from '../../state/AppState'
import { projection } from '../../state/projection'

/** Una sola vez por sesión del programa (también si se recarga la ventana); guarda cuándo se abrió el programa. */
const SHOWN_KEY = 'gf.songsAssistant.shown'

/**
 * «¿Qué canciones tenemos para hoy?»: tarjeta pequeña al abrir el programa (opcional).
 * Busca en la biblioteca, se eligen varias, se ordenan y, tras confirmar, se añaden al final del servicio en ese orden.
 * No crea canciones ni cambia nada sin confirmar. «No volver a mostrar» se puede deshacer en Ajustes → Comprobación.
 */
export function SongsAssistant(): JSX.Element | null {
  const { ready, settings, service, setService, updateSettings, run, notify } = useApp()
  const [open, setOpen] = useState(false)
  const [step, setStep] = useState<'ask' | 'pick' | 'confirm'>('ask')
  const [q, setQ] = useState('')
  const [results, setResults] = useState<SongSummary[]>([])
  const [picked, setPicked] = useState<SongSummary[]>([])
  const [never, setNever] = useState(false)
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  // aparece al abrir el programa si está activado, si no se ha mostrado en esta sesión y si no hay nada en directo
  useEffect(() => {
    if (!ready || !settings?.assistant.songsOnStartup || settings.ui.tourDone === false) return
    let t: ReturnType<typeof setTimeout> | undefined
    void api('app:info').then((info) => {
      const session = String(info.startedAt)
      if (sessionStorage.getItem(SHOWN_KEY) === session) return
      t = setTimeout(() => {
        if (projection.get().live) return
        sessionStorage.setItem(SHOWN_KEY, session)
        setOpen(true)
      }, 1200)
    }).catch(() => {})
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, settings?.ui.tourDone])

  useEffect(() => {
    if (step !== 'pick') return
    const t = setTimeout(() => void api('songs:list', { q: q.trim() || undefined, limit: 40 }).then(setResults).catch(() => setResults([])), 150)
    return () => clearTimeout(t)
  }, [q, step])
  useEffect(() => {
    if (step === 'pick') input.current?.focus()
  }, [step])

  if (!open) return null
  const inService = new Set(service?.items.filter((i) => i.kind === 'song').map((i) => i.refId) ?? [])

  const close = (): void => {
    if (never) void updateSettings({ assistant: { songsOnStartup: false } })
    setOpen(false)
  }
  const toggle = (s: SongSummary): void => setPicked((p) => (p.some((x) => x.id === s.id) ? p.filter((x) => x.id !== s.id) : [...p, s]))
  const move = (i: number, d: -1 | 1): void =>
    setPicked((p) => {
      const n = [...p]
      ;[n[i], n[i + d]] = [n[i + d], n[i]]
      return n
    })
  const add = (): void => {
    if (!service || busy) return
    setBusy(true)
    void run(async () => {
      let s = service
      // una a una, en el orden elegido; nunca se repite una que ya esté en el servicio
      for (const song of picked) {
        if (s.items.some((i) => i.kind === 'song' && i.refId === song.id)) continue
        s = await api('services:addItem', s.id, { kind: 'song', refId: song.id, title: song.title })
      }
      setService(s)
      notify(picked.length === 1 ? 'Canción añadida al servicio' : `${picked.length} canciones añadidas al servicio`)
      close()
    }).finally(() => setBusy(false))
  }

  return (
    <div className={'sas' + (step === 'ask' ? ' small' : '')} role="dialog" aria-label="¿Qué canciones tenemos para hoy?">
      <div className="sas-head">
        <Music size={16} />
        <b>¿Qué canciones tenemos para hoy?</b>
        <button className="icon sas-x" onClick={close} title="Cerrar"><X size={14} /></button>
      </div>

      {step === 'ask' && (
        <div className="sas-body">
          <p className="muted">Elige las canciones del culto y se añaden al servicio en el orden que quieras.</p>
          <div className="sas-actions">
            <button className="primary" onClick={() => setStep('pick')}>Elegir canciones</button>
            <button onClick={close}>Ahora no</button>
          </div>
        </div>
      )}

      {step === 'pick' && (
        <div className="sas-body">
          <label className="sas-search">
            <Search size={14} />
            <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por título, autor o letra…" aria-label="Buscar canciones" />
          </label>
          <ul className="sas-results" aria-label="Canciones de la biblioteca">
            {results.map((s) => {
              const dup = inService.has(s.id)
              const on = picked.some((x) => x.id === s.id)
              return (
                <li key={s.id}>
                  <button className={'sas-song' + (on ? ' on' : '')} disabled={dup} onClick={() => toggle(s)} title={dup ? 'Ya está en el servicio' : on ? 'Quitar de la selección' : 'Añadir a la selección'}>
                    <span className="sas-box">{on && <Check size={12} strokeWidth={3} />}</span>
                    <span className="sas-t">{s.title}{s.author && <small> · {s.author}</small>}</span>
                    {dup && <span className="sas-dup">Ya en el servicio</span>}
                  </button>
                </li>
              )
            })}
            {!results.length && <li className="muted sas-empty">{q.trim() ? 'No hay canciones con ese nombre.' : 'La biblioteca está vacía.'}</li>}
          </ul>
          <div className="sas-label">Orden en el servicio {picked.length > 0 && <span className="muted">({picked.length})</span>}</div>
          <ol className="sas-picked">
            {picked.map((s, i) => (
              <li key={s.id}>
                <span className="sas-n">{i + 1}</span>
                <span className="sas-t">{s.title}</span>
                <button className="icon" disabled={i === 0} onClick={() => move(i, -1)} title="Subir"><ArrowUp size={13} /></button>
                <button className="icon" disabled={i === picked.length - 1} onClick={() => move(i, 1)} title="Bajar"><ArrowDown size={13} /></button>
                <button className="icon" onClick={() => toggle(s)} title="Quitar"><X size={13} /></button>
              </li>
            ))}
            {!picked.length && <li className="muted sas-empty">Pulsa las canciones de arriba para elegirlas.</li>}
          </ol>
          <div className="sas-actions">
            <button className="primary" disabled={!picked.length} onClick={() => setStep('confirm')}>Añadir al servicio…</button>
            <button onClick={close}>Ahora no</button>
          </div>
        </div>
      )}

      {step === 'confirm' && (
        <div className="sas-body">
          <p>
            Se {picked.length === 1 ? 'añadirá 1 canción' : `añadirán ${picked.length} canciones`} al final del servicio
            <b> «{service?.name}»</b>, en este orden:
          </p>
          <ol className="sas-final">{picked.map((s) => <li key={s.id}>{s.title}</li>)}</ol>
          <div className="sas-actions">
            <button className="primary" disabled={busy} onClick={add}>Sí, añadir</button>
            <button onClick={() => setStep('pick')}>Volver</button>
          </div>
        </div>
      )}

      <label className="sas-never">
        <input type="checkbox" checked={never} onChange={(e) => setNever(e.target.checked)} /> No volver a mostrar
      </label>
    </div>
  )
}
