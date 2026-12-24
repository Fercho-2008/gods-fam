/**
 * OBS en GOD'S FAM: une la conexión (link.ts) con los ajustes. La contraseña se guarda cifrada con la protección de
 * Windows (safeStorage, ligada a esta cuenta de usuario) y nunca vuelve a la ventana.
 */
import { safeStorage } from 'electron'
import type { Database } from '@database/index'
import type { ObsAlert, ObsStatus } from '@shared/obs'
import { ObsLink } from './link'

export function createObs(deps: { data: Database; log: { info(m: string): void; warn(m: string): void }; onStatus(s: ObsStatus): void; onAlert(a: ObsAlert): void }): { link: ObsLink; setPassword(plain: string): ObsStatus } {
  const cfg = (): { enabled: boolean; port: number; pass: string } => deps.data.settings.get().obs
  const link = new ObsLink({
    getConfig: () => cfg(),
    getPassword: () => {
      const p = cfg().pass
      if (!p) return null
      try {
        return safeStorage.decryptString(Buffer.from(p, 'base64'))
      } catch {
        return null
      }
    },
    onStatus: deps.onStatus,
    onAlert: deps.onAlert,
    log: deps.log
  })
  return {
    link,
    setPassword(plain: string): ObsStatus {
      if (plain && !safeStorage.isEncryptionAvailable()) throw new Error('Windows no permite guardar la contraseña cifrada en esta cuenta.')
      deps.data.settings.update({ obs: { pass: plain ? safeStorage.encryptString(plain).toString('base64') : '' } })
      link.reconfigure()
      return link.current
    }
  }
}