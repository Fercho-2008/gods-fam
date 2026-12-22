/**
 * Aviso discreto de GOD'S FAM UPDATE: una tarjeta pequeña abajo a la derecha, una sola vez por versión, nunca
 * mientras se proyecta; y un indicador en la barra de estado mientras haya una versión pendiente.
 */
import { useState } from 'react'
import { Download, ShieldCheck } from 'lucide-react'
import { api } from '../api'
import { useApp } from '../state/AppState'
import { requestSettingsTab } from '../layout/commands'
import { fecha, setUpdateStatus, sizeMB, useUpdate } from '../state/update'
import '../modules/settings/update.css'

const KEY = 'gf.update.later'

export function UpdateNotice(): JSX.Element | null {
  const st = useUpdate()
  const { setDialog } = useApp()
  const [later, setLater] = useState(() => localStorage.getItem(KEY))
  const m = st?.available
  if (!st || !m || st.phase !== 'available' || st.busy || later === m.version) return null
  const hide = (): void => {
    localStorage.setItem(KEY, m.version)
    setLater(m.version)
  }
  const items = [...m.notes.news, ...m.notes.fixes].slice(0, 3)
  return (
    <aside className="up-notice" role="status" aria-label="Actualización disponible">
      <header>
        <ShieldCheck size={16} />
        <b>Hay una nueva versión de GOD'S FAM: {m.version}</b>
      </header>
      <span className="muted">{fecha(m.date)} · {sizeMB(m.installer.size)}</span>
      {items.length > 0 && <ul>{items.map((t, i) => <li key={i}>{t}</li>)}</ul>}
      <footer>
        <button onClick={hide}>Más tarde</button>
        <button
          className="primary"
          onClick={() => {
            hide()
            void api('update:download').then(setUpdateStatus).catch(() => {})
            requestSettingsTab('update')
            setDialog('settings')
          }}
        >
          <Download size={14} /> Descargar
        </button>
      </footer>
    </aside>
  )
}

/** Indicador en la barra de estado (solo cuando hay algo que hacer). */
export function UpdateChip(): JSX.Element | null {
  const st = useUpdate()
  const { setDialog } = useApp()
  if (!st?.available || !['available', 'downloading', 'ready'].includes(st.phase)) return null
  const text =
    st.phase === 'downloading' && st.progress
      ? `Descargando ${st.available.version}: ${Math.floor((st.progress.got / st.progress.total) * 100)} %`
      : st.phase === 'ready'
        ? `GOD'S FAM ${st.available.version} lista para instalar`
        : `Nueva versión ${st.available.version}`
  return (
    <button className="st-up" onClick={() => (requestSettingsTab('update'), setDialog('settings'))} title="Abrir GOD'S FAM UPDATE">
      <ShieldCheck size={13} /> {text}
    </button>
  )
}
