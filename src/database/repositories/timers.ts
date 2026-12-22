import { DEFAULT_TIMER } from '@shared/timer'
import type { TimerConfig } from '@shared/types'
import type { Db } from '../db'
import { ConfigItemsRepo } from './configItems'

/** Temporizadores: nombre + ajustes (tipo, duración, estilo, letra, colores, animación…). */
export class TimersRepo extends ConfigItemsRepo<TimerConfig> {
  constructor(db: Db) {
    super(db, 'timers', DEFAULT_TIMER, { noName: 'Ponle un nombre al temporizador', missing: 'El temporizador ya no existe' })
  }
}
