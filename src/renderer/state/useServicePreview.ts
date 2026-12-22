/**
 * Al elegir un elemento del servicio se carga en Preparado. Vive fuera de los paneles para que funcione igual
 * en Producción y en GOD'S FAM SUNDAY (y con las órdenes del control remoto).
 */
import { useEffect } from 'react'
import { errMsg } from '../api'
import { useApp } from './AppState'
import { itemToPresentation } from './loaders'
import { projection } from './projection'

export function useServicePreview(): void {
  const { service, selectedItemId, settings, songsRevision, notify } = useApp()
  const item = service?.items.find((i) => i.id === selectedItemId)
  const itemKey = item ? `${item.id}|${item.refId}|${JSON.stringify(item.data)}` : ''
  useEffect(() => {
    if (!item) return
    let alive = true
    const { previewItemId, previewIndex } = projection.get()
    itemToPresentation(item, settings)
      .then((p) => alive && projection.setPreview(p, item.id, previewItemId === item.id ? previewIndex : 0))
      .catch((e) => alive && notify(`No se pudo preparar «${item.title}»: ${errMsg(e)}`, 'error'))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemKey, songsRevision, settings?.projection])
}
