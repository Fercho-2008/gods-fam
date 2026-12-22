/**
 * Ajustes → Actualizaciones (GOD'S FAM UPDATE): versión instalada, buscar, descargar, instalar, novedades,
 * historial, informe técnico y volver a la versión anterior. Sencillo y sin ventanas que interrumpan.
 */
import { useEffect, useState } from 'react'
import { CheckCircle2, Download, FileText, RefreshCw, RotateCcw, ShieldCheck, TriangleAlert } from 'lucide-react'
import type { RollbackInfo, UpdateHistoryEntry, UpdateManifest } from '@shared/update'
import { api } from '../../api'
import { useApp } from '../../state/AppState'
import { fecha, setUpdateStatus, sizeMB, useUpdate } from '../../state/update'
import './update.css'

const KIND = { actualizacion: 'Actualización', 'vuelta-atras': 'Vuelta a versión anterior', restauracion: 'Restauración de copia' }
const RESULT = { pendiente: 'pendiente', correcto: 'correcta', fallido: 'no se completó' }

export function Notes({ m }: { m: UpdateManifest }): JSX.Element {
  return (
    <div className="up-notes">
      {m.notes.news.length > 0 && (
        <>
          <b>Novedades</b>
          <ul>{m.notes.news.map((n, i) => <li key={i}>{n}</li>)}</ul>
        </>
      )}
      {m.notes.fixes.length > 0 && (
        <>
          <b>Correcciones</b>
          <ul>{m.notes.fixes.map((n, i) => <li key={i}>{n}</li>)}</ul>
        </>
      )}
      {m.notes.known.length > 0 && (
        <>
          <b>Problemas conocidos</b>
          <ul>{m.notes.known.map((n, i) => <li key={i}>{n}</li>)}</ul>
        </>
      )}
    </div>
  )
}

export function UpdateSettings(): JSX.Element {
  const { settings, updateSettings, notify } = useApp()
  const st = useUpdate()
  const [history, setHistory] = useState<UpdateHistoryEntry[]>([])
  const [rb, setRb] = useState<RollbackInfo | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [working, setWorking] = useState(false)

  useEffect(() => {
    void api('update:status').then(setUpdateStatus).catch(() => {})
    void api('update:history').then(setHistory).catch(() => {})
  }, [st?.phase])

  if (!st || !settings) return <p className="muted">Cargando…</p>
  const go = async (f: () => Promise<unknown>): Promise<void> => {
    setErr(null)
    setWorking(true)
    try {
      await f()
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    } finally {
      setWorking(false)
    }
  }
  const m = st.available
  const pct = st.progress ? Math.floor((st.progress.got / st.progress.total) * 100) : 0
  const canInstall = st.kind !== 'dev'

  return (
    <div className="up">
      <header className="up-head">
        <ShieldCheck size={22} />
        <div>
          <h4>GOD'S FAM UPDATE</h4>
          <span className="muted">
            Versión instalada <b className="up-ver">{st.version}</b>
            {st.kind === 'portable' && ' · versión portable (ZIP)'}
            {st.kind === 'dev' && ' · modo desarrollo'}
          </span>
        </div>
      </header>

      <section className="up-state" aria-live="polite">
        {st.phase === 'checking' && <p><RefreshCw size={15} className="spin" /> Buscando versiones nuevas…</p>}
        {(st.phase === 'none' || (st.phase === 'idle' && !m)) && (
          <p>
            {st.phase === 'none' ? <><CheckCircle2 size={15} className="ok" /> GOD'S FAM está al día.</> : 'Todavía no se ha buscado ninguna versión nueva.'}
            {st.lastCheck && <span className="muted"> Última búsqueda: {new Date(st.lastCheck).toLocaleString('es-ES')}.</span>}
          </p>
        )}
        {st.phase === 'error' && st.error && <p className="up-err"><TriangleAlert size={15} /> {st.error}</p>}
        {m && (st.phase === 'available' || st.phase === 'downloading' || st.phase === 'ready' || st.phase === 'installing' || st.phase === 'error') && (
          <div className="up-card">
            <div className="up-card-head">
              <b>GOD'S FAM {m.version}</b>
              {m.channel === 'beta' && <span className="up-beta">de prueba</span>}
              <span className="muted">{fecha(m.date)} · {sizeMB(m.installer.size)}</span>
            </div>
            <Notes m={m} />
            {st.phase === 'downloading' && st.progress && (
              <div className="up-progress" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                <span style={{ width: `${pct}%` }} />
                <em>{pct} % · {sizeMB(st.progress.got)} de {sizeMB(st.progress.total)}</em>
              </div>
            )}
            {st.phase === 'ready' && <p className="up-ok"><ShieldCheck size={15} /> Descargada y comprobada (firma y archivo correctos).</p>}
            {st.busy && st.phase !== 'downloading' && <p className="muted">{st.busy}</p>}
          </div>
        )}
        {err && <p className="up-err"><TriangleAlert size={15} /> {err}</p>}
      </section>

      <div className="up-actions">
        <button id="up-check" disabled={working || st.phase === 'checking' || st.phase === 'downloading'} onClick={() => void go(async () => setUpdateStatus(await api('update:check')))}>
          <RefreshCw size={14} /> Buscar actualizaciones
        </button>
        {m && st.phase === 'available' && (
          <button className="primary" disabled={working || !!st.busy} onClick={() => void go(async () => setUpdateStatus(await api('update:download')))}>
            <Download size={14} /> Descargar
          </button>
        )}
        {st.phase === 'downloading' && <button onClick={() => void api('update:cancel')}>Pausar la descarga</button>}
        {m && st.phase === 'error' && <button onClick={() => void go(async () => setUpdateStatus(await api('update:download')))}><Download size={14} /> Reintentar la descarga</button>}
        {st.phase === 'ready' && (
          <button className="primary" disabled={working || !!st.busy || !canInstall} title={!canInstall ? 'En el modo de desarrollo no se instala nada' : undefined}
            onClick={() => {
              if (!window.confirm(`Se va a instalar GOD'S FAM ${m?.version}.\n\nAntes se hace una copia de seguridad de tus datos. GOD'S FAM se cerrará y volverá a abrirse solo en unos segundos. Tus canciones, servicios y ajustes se conservan.\n\n¿Instalar ahora?`)) return
              void go(() => api('update:install'))
            }}>
            {st.kind === 'portable' ? 'Abrir el instalador' : 'Instalar y reiniciar'}
          </button>
        )}
      </div>
      {st.kind === 'portable' && <p className="muted up-small">La versión portable (ZIP) no se actualiza sola: «Abrir el instalador» instala la versión nueva en este ordenador. Tus datos se conservan.</p>}

      <div className="up-opts">
        <label className="row chk">
          <input id="up-auto" type="checkbox" checked={settings.updates.checkOnStartup} onChange={(e) => void updateSettings({ updates: { checkOnStartup: e.target.checked } })} />
          <span>Buscar versiones nuevas automáticamente <small className="muted">Al abrir y cada 12 horas, nunca mientras se proyecta. Sin Internet no pasa nada.</small></span>
        </label>
        <label className="row chk">
          <input id="up-beta" type="checkbox" checked={settings.updates.channel === 'beta'}
            onChange={(e) => {
              if (e.target.checked && !window.confirm('Las versiones de prueba traen funciones nuevas antes que nadie, pero pueden tener fallos.\n\nNo se instalan solas: siempre decides tú. ¿Recibir también versiones de prueba?')) return
              void updateSettings({ updates: { channel: e.target.checked ? 'beta' : 'stable' } })
            }} />
          <span>Recibir también versiones de prueba <small className="muted">Solo si quieres probar novedades antes. Lo normal es dejarlo desactivado.</small></span>
        </label>
      </div>

      {st.previous && (
        <section className="up-back">
          <h4 className="rs-h">Volver a la versión anterior ({st.previous})</h4>
          {st.bootProblem && <p className="up-err"><TriangleAlert size={15} /> Esta versión no se ha abierto bien las últimas veces.</p>}
          {!rb ? (
            <button disabled={working} onClick={() => void go(async () => setRb(await api('update:rollbackInfo')))}><RotateCcw size={14} /> Ver qué supondría</button>
          ) : rb.reason ? (
            <p className="up-err">{rb.reason}</p>
          ) : (
            <>
              <p className="muted up-small">
                {rb.needsRestore
                  ? `La versión ${rb.target} necesita la base de datos de antes de actualizar: se restaurará la copia previa. ${rb.newerSongs || rb.newerServices ? `Desde entonces has cambiado ${rb.newerSongs} canciones y ${rb.newerServices} servicios; esos cambios no se borran, quedan en una copia de seguridad «antes-de-restaurar».` : 'No hay cambios posteriores que perder.'}`
                  : `Tus datos se quedan tal cual: la versión ${rb.target} puede abrirlos.`}
              </p>
              <button disabled={working || !!st.busy || !canInstall}
                onClick={() => {
                  if (!window.confirm(`¿Volver a GOD'S FAM ${rb.target}? El programa se cerrará y volverá a abrirse.`)) return
                  void go(() => api('update:rollback', true))
                }}>
                <RotateCcw size={14} /> Volver a la versión {rb.target}
              </button>
            </>
          )}
        </section>
      )}

      <section>
        <div className="up-hist-head">
          <h4 className="rs-h">Historial</h4>
          <button className="ghost" onClick={() => void api('update:report').then((p) => p && notify(`Informe guardado: ${p}`)).catch(() => {})}>
            <FileText size={14} /> Exportar informe técnico
          </button>
        </div>
        <table className="grid up-hist">
          <tbody>
            {history.map((h) => (
              <tr key={h.at + h.kind} title={h.error}>
                <td>{new Date(h.at).toLocaleString('es-ES')}</td>
                <td>{KIND[h.kind]}</td>
                <td>{h.kind === 'restauracion' ? '—' : `${h.from} → ${h.to}`}</td>
                <td className={'r-' + h.result}>{RESULT[h.result]}{h.error ? `: ${h.error}` : ''}</td>
              </tr>
            ))}
            {!history.length && <tr><td className="muted">Todavía no se ha instalado ninguna actualización desde el programa.</td></tr>}
          </tbody>
        </table>
      </section>
    </div>
  )
}
