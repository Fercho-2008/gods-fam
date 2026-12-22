import type { TemplateConfig } from '@shared/types'
import type { Db } from '../db'
import { ConfigItemsRepo } from './configItems'

export const DEFAULT_TEMPLATE: TemplateConfig = { font: 'Tahoma', variant: 'sombra', max: 110, pos: 'center', color: '#ffffff', upper: false }

/** Plantillas de texto: letra, aspecto, tamaño máximo, posición, color y mayúsculas. */
export class TemplatesRepo extends ConfigItemsRepo<TemplateConfig> {
  constructor(db: Db) {
    super(db, 'templates', DEFAULT_TEMPLATE, { noName: 'Ponle un nombre a la plantilla', missing: 'La plantilla ya no existe' })
  }

  override remove(id: string): void {
    // las canciones que la usaban vuelven a la plantilla general
    this.db.tx(() => {
      this.db.run('UPDATE songs SET template_id = NULL WHERE template_id = ?', [id])
      super.remove(id)
    })
  }
}
