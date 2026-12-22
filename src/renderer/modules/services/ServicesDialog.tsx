import { useEffect, useState } from 'react'
import { Copy, FolderOpen, Trash2 } from 'lucide-react'
import type { Service } from '@shared/types'
import { api } from '../../api'
import { Dialog } from '../../components/Dialog'
import { useApp } from '../../state/AppState'
import { dateTime } from '../../utils/format'

export function ServicesDialog(): JSX.Element {
  const { setDialog, run, setService, service, selectItem } = useApp()
  const [list, setList] = useState<Service[]>([])
  const load = (): void => void run(() => api('services:list')).then((l) => l && setList(l))
  useEffect(load, [run])
  const open = (id: string): void =>
    void run(async () => {
      setService(await api('services:open', id))
      selectItem(null)
      setDialog(null)
    })
  return (
    <Dialog title="Servicios guardados" onClose={() => setDialog(null)} footer={<button onClick={() => setDialog(null)}>Cerrar</button>}>
      <span className="muted">Todos los servicios se guardan automáticamente. Doble clic para abrir uno.</span>
      <div style={{ maxHeight: 420, overflow: 'auto', border: '1px solid var(--line)', borderRadius: 6 }}>
        <table className="grid">
          <thead><tr><th>Nombre</th><th style={{ width: 170 }}>Modificado</th><th style={{ width: 110 }} /></tr></thead>
          <tbody>
            {list.map((s) => (
              <tr key={s.id} className={'r' + (s.id === service?.id ? ' sel' : '')} onDoubleClick={() => open(s.id)}>
                <td><b style={{ fontWeight: 600 }}>{s.name}</b>{s.id === service?.id && <span className="tag-chip" style={{ marginLeft: 8 }}>actual</span>}</td>
                <td className="muted">{dateTime(s.updatedAt)}</td>
                <td style={{ textAlign: 'right' }}>
                  <button className="ghost icon" title="Abrir" onClick={() => open(s.id)}><FolderOpen size={14} /></button>
                  <button className="ghost icon" title="Duplicar" onClick={() => void run(async () => { setService(await api('services:duplicate', s.id)); load() }, 'Servicio duplicado')}><Copy size={14} /></button>
                  <button className="ghost icon danger" title="Eliminar" onClick={() => {
                    if (!confirm(`¿Eliminar el servicio «${s.name}»?\nSe puede recuperar desde Editar → Papelera.`)) return
                    void run(async () => { setService(await api('services:remove', s.id)); load() }, 'Servicio eliminado')
                  }}><Trash2 size={14} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Dialog>
  )
}
