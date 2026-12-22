import { DEFAULT_ALERT, type AlertConfig } from '@shared/overlay'
import type { Db } from '../db'
import { ConfigItemsRepo } from './configItems'

/** Alertas guardadas: nombre + texto, forma (pasa / fija), posición, colores, tamaño y duración. */
export class AlertsRepo extends ConfigItemsRepo<AlertConfig> {
  constructor(db: Db) {
    super(db, 'alerts', DEFAULT_ALERT, { noName: 'Ponle un nombre a la alerta', missing: 'La alerta ya no existe' })
  }
}
