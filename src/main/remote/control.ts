/**
 * GOD'S FAM SUNDAY — enciende/apaga el servidor local según los ajustes y guarda el PIN y el puerto.
 */
import { DEFAULT_LAYOUT, type RemoteLayout, type RemotePerms, type RemoteStatus } from '@shared/remote'
import type { SundayAction, SundayState } from '@shared/sunday'
import type { Database } from '@database/index'
import { localAddresses, newPin, RemoteServer, type VoiceMode } from './server'
import { loadOrCreateCertificate } from './cert'

export interface RemoteControlDeps {
  data: Database
  log: { info(m: string): void; warn(m: string): void; error(m: string): void }
  rendererDir: string
  onAction(a: SundayAction): boolean
  onStatus(s: RemoteStatus): void
  /** Carpeta del certificado propio (conexión cifrada). Sin ella, la página va sin cifrar. */
  certDir?: string
  /** Voz del móvil para el asistente. */
  onVoice?(pcm: Buffer, device: string, mode: VoiceMode): boolean
  /** Orden escrita para el asistente. */
  onAsk?(text: string, device: string): boolean
}

export class RemoteControl {
  private server: RemoteServer

  constructor(private deps: RemoteControlDeps) {
    this.server = new RemoteServer({
      log: deps.log,
      rendererDir: deps.rendererDir,
      onAction: deps.onAction,
      onStatus: () => deps.onStatus(this.status()),
      getPin: () => this.cfg().pin,
      getPort: () => this.cfg().port,
      getLayout: () => ({ ...DEFAULT_LAYOUT, ...this.deps.data.settings.get().remote.layout }),
      getTls: deps.certDir ? () => loadOrCreateCertificate(deps.certDir!, localAddresses().map((a) => a.ip)) : undefined,
      onVoice: deps.onVoice,
      onAsk: deps.onAsk
    })
  }

  private cfg(): { enabled: boolean; port: number; pin: string; layout: RemoteLayout } {
    return this.deps.data.settings.get().remote
  }

  status(): RemoteStatus {
    return this.server.status(this.cfg().enabled)
  }

  /** Al abrir el programa: si estaba encendido, se vuelve a encender (con el mismo PIN). */
  async init(): Promise<void> {
    if (this.cfg().enabled) await this.start()
  }

  private async start(): Promise<void> {
    if (!this.cfg().pin) this.deps.data.settings.update({ remote: { pin: newPin() } })
    try {
      await this.server.start()
    } catch (e) {
      this.deps.log.error(`Remoto: ${String(e)}`)
    }
  }

  async setEnabled(on: boolean): Promise<RemoteStatus> {
    this.deps.data.settings.update({ remote: { enabled: on } })
    if (on) await this.start()
    else await this.server.stop()
    return this.status()
  }

  /** PIN nuevo: todos los dispositivos tienen que volver a entrar. */
  newPin(): RemoteStatus {
    this.deps.data.settings.update({ remote: { pin: newPin() } })
    this.server.kickAll('El PIN ha cambiado. Vuelve a entrar con el nuevo.')
    return this.status()
  }

  async setPort(port: number): Promise<RemoteStatus> {
    this.deps.data.settings.update({ remote: { port } })
    if (this.cfg().enabled) {
      await this.server.stop()
      await this.start()
    }
    return this.status()
  }

  setLayout(patch: Partial<RemoteLayout>): RemoteStatus {
    this.deps.data.settings.update({ remote: { layout: patch } })
    this.server.layoutChanged()
    return this.status()
  }

  kick(id: string): void {
    if (id === 'all') this.server.kickAll()
    else this.server.kick(id)
  }

  setPerms(id: string, perms: RemotePerms): void {
    this.server.setPerms(id, perms)
  }

  setState(s: SundayState): void {
    this.server.setState(s)
  }

  async stop(): Promise<void> {
    await this.server.stop()
  }
}
