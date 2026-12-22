import type { FeedConfig } from '@shared/types'
import type { Db } from '../db'
import { ConfigItemsRepo } from './configItems'

export const DEFAULT_FEED: FeedConfig = {
  videoDeviceId: null, videoLabel: '', audioDeviceId: null, audioLabel: '', width: null, height: null, fps: null, aspect: 'auto', volume: 1, muted: false
}

/** Fuentes en directo: solo se guardan sus ajustes (qué dispositivo, resolución, sonido…). */
export class FeedsRepo extends ConfigItemsRepo<FeedConfig> {
  constructor(db: Db) {
    super(db, 'feeds', DEFAULT_FEED, { noName: 'Ponle un nombre a la fuente', missing: 'La fuente ya no existe' })
  }
}
