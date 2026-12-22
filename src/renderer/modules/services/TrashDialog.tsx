import { useEffect, useState } from 'react'
import { ListMusic, Music, RotateCcw, Trash2 } from 'lucide-react'
import type { TrashItem } from '@shared/types'
import { api } from '../../api'
import { Dialog } from '../../components/Dialog'
import { useApp } from '../../state/AppState'

const when = (iso: string): string => new Date(iso).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

/** Editar → Papelera: canciones y servicios borrados en los últimos 60 días; se recuperan tal como estaban. */
export function TrashDialog(): JSX.Element {
  const { setDialog, run, bumpSongs, setService, selectItem } = useApp()
  const [items, setItems] = useState<TrashItem[] | null>(null)
  const reload = (): void => void api('trash:list').then(setItems).catch(() => setItems([]))
  useEffect(reload, [])

  const restore = (t: TrashItem): void =>
    void run(async () => {
      const r = await api('trash:restore', t.id)
      if (r.kind === 'song') bumpSongs()
      reload()
      return r
    }, t.kind === 'song' ? `Canción recuperada: ${t.title}` : `Servicio recuperado: ${t.title}`)
  const open = (t: TrashItem): void =>
    void run(async () => {
      const r = await api('trash:restore', t.id)
      setService(await api('services:open', r.id))
      selectItem(null)
      setDialog(null)
    }, `Servicio recuperado y abierto: ${t.title}`)
  const purge = (t: TrashItem): void => {
    if (!confirm(`¿Borrar «${t.title}» para siempre?\nEsto no se puede deshacer.`)) return
    void run(async () => {
      await api('trash:purge', t.id)
      reload()
    })
  }

  return (
    <Dialog title="Papelera" onClose={() => setDialog(null)} footer={<><span className="muted" style={{ fontSize: 12 }}>Lo borrado se guarda aquí 60 días.</span><span className="spacer" /><button onClick={() => setDialog(null)}>Cerrar</button></>}>
      {items === null ? null : items.length === 0 ? (
        <p className="muted" style={{ margin: '8px 0' }}>La papelera está vacía. Cuando borres una canción o un servicio podrás recuperarlo aquí.</p>
      ) : (
        <div className="trash-list">
          {items.map((t) => (
            <div key={t.id} className="trash-row">
              <span className="ic">{t.kind === 'song' ? <Music size={15} /> : <ListMusic size={15} />}</span>
              <span className="nm">
                <b>{t.title}</b>
                <small>{t.kind === 'song' ? 'Canción' : 'Servicio'} · borrado el {when(t.deletedAt)}</small>
              </span>
              {t.kind === 'service' && <button onClick={() => open(t)}>Recuperar y abrir</button>}
              <button className="primary" onClick={() => restore(t)}><RotateCcw size={14} /> Recuperar</button>
              <button className="ghost icon danger" title="Borrar para siempre" onClick={() => purge(t)}><Trash2 size={14} /></button>
            </div>
          ))}
        </div>
      )}
    </Dialog>
  )
}
