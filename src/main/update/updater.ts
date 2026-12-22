/**
 * GOD'S FAM UPDATE — busca, descarga, comprueba e instala versiones nuevas; registra el historial y permite
 * volver a la versión anterior. Todo en el proceso principal; la interfaz solo ve el estado.
 *
 * Seguridad: solo se aceptan manifiestos firmados con una de las claves públicas del programa; el instalador se
 * descarga de una dirección construida aquí (GitHub Releases del proyecto) y solo se ejecuta si su tamaño y su
 * SHA-256 coinciden con los del manifiesto firmado (se comprueba al descargar y otra vez justo antes de instalar).
 * Sin Internet no pasa nada: la búsqueda falla en silencio y el programa sigue igual.
 */
import { createHash, createPublicKey, verify } from 'node:crypto'
import { createReadStream, createWriteStream, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import { once } from 'node:events'
import { join } from 'node:path'
import {
  ALLOWED_HOSTS,
  compareVersions,
  hostAllowed,
  MANIFEST_NAME,
  pickUpdate,
  SIGNATURE_NAME,
  UPDATE_REPO,
  UpdateManifestSchema,
  type InstallKind,
  type RollbackInfo,
  type UpdateChannel,
  type UpdateHistoryEntry,
  type UpdateManifest,
  type UpdateStatus
} from '@shared/update'

export interface UpdaterDeps {
  /** Carpeta de trabajo (%APPDATA%\GodsFam\updates). */
  dir: string
  version: string
  kind: InstallKind
  log: { info(m: string): void; warn(m: string): void; error(m: string, e?: unknown): void }
  publicKeys: string[]
  settings(): { auto: boolean; channel: UpdateChannel }
  /** Motivo por el que ahora no conviene descargar ni instalar (proyección abierta…) o null. */
  busy(): string | null
  /** Copia de seguridad verificada; devuelve su ruta (lanza si falla). */
  backup(reason: string): string
  /** Esquema de la base de datos actual. */
  schemaVersion(): number
  /** Canciones y servicios cambiados después de una fecha (para no perderlos al restaurar). */
  changedSince(iso: string): { songs: number; services: number }
  /** Cierra la base de datos, guarda una copia de la actual y pone en su lugar la copia indicada. */
  restoreDb(backupPath: string): void
  launchInstaller(path: string, silent: boolean): void
  quit(): void
  onStatus(s: UpdateStatus): void
  // — sustituibles en las pruebas
  repo?: string
  /** Base de las descargas: `${base}/download/<etiqueta>/<archivo>` y `${base}/latest/download/<archivo>`. */
  releasesBase?: string
  /** Lista de versiones (para el canal de pruebas). */
  listUrl?: string
  hosts?: string[]
  fetch?: typeof fetch
  /** Milisegundos sin recibir datos antes de dar la descarga por cortada. */
  idleMs?: number
}

interface Pending {
  kind: 'actualizacion' | 'vuelta-atras'
  from: string
  to: string
  at: string
  backup?: string
}

const SMALL = 256 * 1024

export class Updater {
  private phase: UpdateStatus['phase'] = 'idle'
  private available: UpdateManifest | null = null
  private availableRaw: { json: Buffer; sig: Buffer } | null = null
  private progress: UpdateStatus['progress'] = null
  private error: string | null = null
  private lastCheck: string | null = null
  private abort: AbortController | null = null
  private bootFails = 0
  private lastEmit = 0
  private readonly base: string
  private readonly hosts: string[]
  private readonly fetch: typeof fetch

  constructor(private d: UpdaterDeps) {
    const repo = d.repo ?? UPDATE_REPO
    this.base = d.releasesBase ?? `https://github.com/${repo}/releases`
    this.hosts = d.hosts ?? ALLOWED_HOSTS
    this.fetch = d.fetch ?? fetch
    mkdirSync(d.dir, { recursive: true })
  }

  // ───────────────────────── estado
  status(): UpdateStatus {
    const s = this.d.settings()
    return {
      version: this.d.version,
      channel: s.channel,
      auto: s.auto,
      kind: this.d.kind,
      phase: this.phase,
      available: this.available,
      progress: this.progress,
      error: this.error,
      lastCheck: this.lastCheck,
      busy: this.d.busy(),
      bootProblem: this.bootFails >= 2 && !!this.previous(),
      previous: this.previous()
    }
  }

  private emit(force = true): void {
    const now = Date.now()
    if (!force && now - this.lastEmit < 250) return
    this.lastEmit = now
    this.d.onStatus(this.status())
  }

  private set(phase: UpdateStatus['phase'], error: string | null = null): void {
    this.phase = phase
    this.error = error
    if (error) this.d.log.warn(`GOD'S FAM UPDATE: ${error}`)
    this.emit()
  }

  // ───────────────────────── historial y archivos de control
  private file(name: string): string {
    return join(this.d.dir, name)
  }

  private readJson<T>(name: string, fallback: T): T {
    try {
      return JSON.parse(readFileSync(this.file(name), 'utf8')) as T
    } catch {
      return fallback
    }
  }

  private writeJson(name: string, v: unknown): void {
    const p = this.file(name)
    writeFileSync(p + '.tmp', JSON.stringify(v, null, 2))
    renameSync(p + '.tmp', p)
  }

  history(): UpdateHistoryEntry[] {
    return this.readJson<UpdateHistoryEntry[]>('history.json', [])
  }

  /** Apunta en el historial algo hecho fuera del actualizador (p. ej. restaurar una copia). */
  record(e: UpdateHistoryEntry): void {
    this.addHistory(e)
  }

  private addHistory(e: UpdateHistoryEntry): void {
    this.writeJson('history.json', [e, ...this.history()].slice(0, 100))
  }

  private patchHistory(match: (e: UpdateHistoryEntry) => boolean, patch: Partial<UpdateHistoryEntry>): void {
    const h = this.history()
    const i = h.findIndex(match)
    if (i < 0) return
    h[i] = { ...h[i], ...patch }
    this.writeJson('history.json', h)
  }

  /** Versión anterior a la actual si se llegó a ella actualizando con éxito. */
  private previous(): string | null {
    const e = this.history().find((x) => x.result === 'correcto' && x.to === this.d.version && x.kind === 'actualizacion')
    return e ? e.from : null
  }

  // ───────────────────────── arranque
  /** Al abrir el programa: cuenta los arranques que no llegaron a buen puerto (para detectar una versión que falla). */
  startBoot(): { problem: boolean; previous: string | null } {
    const b = this.readJson<{ version?: string; fails?: number; ok?: boolean }>('boot.json', {})
    this.bootFails = b.version === this.d.version && b.ok === false ? (b.fails ?? 0) + 1 : 0
    this.writeJson('boot.json', { version: this.d.version, fails: this.bootFails, ok: false })
    return { problem: this.bootFails >= 2 && !!this.previous(), previous: this.previous() }
  }

  /** El programa ha arrancado bien: se cierra la actualización pendiente (correcta o no terminada). */
  confirmBoot(migrations: number[] = []): void {
    this.bootFails = 0
    this.writeJson('boot.json', { version: this.d.version, fails: 0, ok: true })
    const p = this.readJson<Pending | null>('pending.json', null)
    if (!p) return
    const pend = (e: UpdateHistoryEntry): boolean => e.result === 'pendiente' && e.at === p.at
    if (p.to === this.d.version) {
      this.patchHistory(pend, { result: 'correcto', migrations })
      this.d.log.info(`GOD'S FAM UPDATE: ${p.kind} ${p.from} → ${p.to} correcta`)
      this.keepInstaller(p.to)
    } else {
      this.patchHistory(pend, {
        result: 'fallido',
        error: `La instalación no se terminó. Sigues con la versión ${this.d.version}; tus datos no se han tocado.`
      })
    }
    try {
      unlinkSync(this.file('pending.json'))
    } catch {
      /* ya no estaba */
    }
  }

  /** Se guarda el instalador de la versión instalada (para poder volver a ella sin Internet). Solo los dos últimos. */
  private keepInstaller(version: string): void {
    const src = join(this.d.dir, 'download', version)
    if (!existsSync(src)) return
    const keep = join(this.d.dir, 'installers')
    mkdirSync(keep, { recursive: true })
    rmSync(join(keep, version), { recursive: true, force: true })
    renameSync(src, join(keep, version))
    const all = readdirSync(keep).filter((v) => /^\d/.test(v))
    all.sort((a, b) => {
      try {
        return compareVersions(b, a)
      } catch {
        return 0
      }
    })
    for (const old of all.slice(2)) rmSync(join(keep, old), { recursive: true, force: true })
  }

  // ───────────────────────── red
  private async getBytes(url: string, max = SMALL): Promise<{ status: number; body: Buffer }> {
    if (!hostAllowed(url, this.hosts)) throw new Error('Origen no autorizado')
    const res = await this.fetch(url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(15_000),
      headers: { 'User-Agent': 'GodsFam-Updater', Accept: 'application/octet-stream, application/json' }
    })
    if (!hostAllowed(res.url || url, this.hosts)) throw new Error('La respuesta llegó de un origen no autorizado')
    const body = Buffer.from(await res.arrayBuffer())
    if (body.length > max) throw new Error('Respuesta demasiado grande')
    return { status: res.status, body }
  }

  /** Comprueba la firma con alguna de las claves públicas del programa. */
  verifySignature(json: Buffer, sig: Buffer): boolean {
    let raw: Buffer
    try {
      raw = Buffer.from(sig.toString('utf8').trim(), 'base64')
    } catch {
      return false
    }
    if (raw.length !== 64) return false
    return this.d.publicKeys.some((pem) => {
      try {
        return verify(null, json, createPublicKey(pem), raw)
      } catch {
        return false
      }
    })
  }

  /** Descarga y comprueba el manifiesto de una etiqueta (o el de la última estable con tag = null). */
  async fetchManifest(tag: string | null): Promise<{ manifest: UpdateManifest; json: Buffer; sig: Buffer } | null> {
    const at = (name: string): string => (tag ? `${this.base}/download/${encodeURIComponent(tag)}/${name}` : `${this.base}/latest/download/${name}`)
    const j = await this.getBytes(at(MANIFEST_NAME))
    if (j.status === 404) return null
    if (j.status !== 200) throw new Error(`El servidor de actualizaciones respondió ${j.status}`)
    const s = await this.getBytes(at(SIGNATURE_NAME), 4096)
    if (s.status !== 200) throw new Error('La versión publicada no tiene firma: no se puede comprobar su autenticidad')
    return this.parseSigned(j.body, s.body)
  }

  parseSigned(json: Buffer, sig: Buffer): { manifest: UpdateManifest; json: Buffer; sig: Buffer } {
    if (!this.verifySignature(json, sig)) throw new Error('La firma de la actualización no es válida: se ha descartado (puede estar modificada)')
    let data: unknown
    try {
      data = JSON.parse(json.toString('utf8'))
    } catch {
      throw new Error('Los datos de la actualización no se pueden leer')
    }
    const parsed = UpdateManifestSchema.safeParse(data)
    if (!parsed.success) throw new Error('Los datos de la actualización no tienen el formato esperado')
    return { manifest: parsed.data, json, sig }
  }

  private async betaTags(): Promise<string[]> {
    const url = this.d.listUrl ?? `https://api.github.com/repos/${this.d.repo ?? UPDATE_REPO}/releases?per_page=15`
    const r = await this.getBytes(url, 2 * 1024 * 1024)
    if (r.status !== 200) throw new Error(`El servidor de actualizaciones respondió ${r.status}`)
    const list = JSON.parse(r.body.toString('utf8')) as Array<{ tag_name?: unknown; draft?: unknown }>
    const tags = list
      .filter((x) => x && typeof x.tag_name === 'string' && !x.draft && /^v\d+\.\d+\.\d+/.test(x.tag_name))
      .map((x) => x.tag_name as string)
    return tags
      .sort((a, b) => {
        try {
          return compareVersions(b.slice(1), a.slice(1))
        } catch {
          return 0
        }
      })
      .slice(0, 3)
  }

  // ───────────────────────── buscar
  /** Busca una versión nueva. `manual` = lo ha pedido el usuario (si no, se salta durante la proyección). */
  async check(manual = false): Promise<UpdateStatus> {
    if (this.phase === 'checking' || this.phase === 'downloading' || this.phase === 'installing') return this.status()
    if (!manual && this.d.busy()) return this.status()
    this.set('checking')
    try {
      const { channel } = this.d.settings()
      const found: Array<{ manifest: UpdateManifest; json: Buffer; sig: Buffer }> = []
      if (channel === 'stable') {
        const m = await this.fetchManifest(null)
        if (m) found.push(m)
      } else {
        for (const tag of await this.betaTags()) {
          try {
            const m = await this.fetchManifest(tag)
            if (m) found.push(m)
          } catch (e) {
            this.d.log.warn(`GOD'S FAM UPDATE: ${tag} descartada: ${e instanceof Error ? e.message : e}`)
          }
        }
      }
      this.lastCheck = new Date().toISOString()
      const best = pickUpdate(
        found.map((f) => f.manifest),
        this.d.version,
        channel
      )
      this.available = best
      this.availableRaw = best ? found.find((f) => f.manifest === best)! : null
      if (best && this.readyFile(best)) this.set('ready')
      else this.set(best ? 'available' : 'none')
    } catch (e) {
      this.lastCheck = new Date().toISOString()
      this.set('error', friendly(e))
    }
    return this.status()
  }

  // ───────────────────────── descargar
  private dlDir(v: string): string {
    return join(this.d.dir, 'download', v)
  }

  private readyFile(m: UpdateManifest): string | null {
    const p = join(this.dlDir(m.version), m.installer.name)
    return existsSync(p) && statSync(p).size === m.installer.size ? p : null
  }

  async download(): Promise<UpdateStatus> {
    const m = this.available
    const raw = this.availableRaw
    if (!m || !raw) throw new Error('No hay ninguna actualización para descargar')
    if (this.phase === 'downloading') return this.status()
    const busy = this.d.busy()
    if (busy) throw new Error(busy)
    try {
      await this.fetchInstaller(m, raw)
      this.set('ready')
    } catch (e) {
      this.progress = null
      this.set(this.abortReason ? 'available' : 'error', this.abortReason ?? friendly(e))
    }
    return this.status()
  }

  private abortReason: string | null = null

  cancel(reason = 'Descarga pausada. Al volver a pulsar «Descargar» seguirá donde se quedó.'): void {
    if (!this.abort) return
    this.abortReason = reason
    this.abort.abort()
  }

  private async fetchInstaller(m: UpdateManifest, raw: { json: Buffer; sig: Buffer }): Promise<string> {
    const dir = this.dlDir(m.version)
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, MANIFEST_NAME), raw.json)
    writeFileSync(join(dir, SIGNATURE_NAME), raw.sig)
    const dest = join(dir, m.installer.name)
    if (this.readyFile(m) && (await sha256File(dest)) === m.installer.sha256) return dest
    const part = dest + '.part'
    let have = existsSync(part) ? statSync(part).size : 0
    if (have >= m.installer.size) {
      unlinkSync(part)
      have = 0
    }
    const url = `${this.base}/download/${encodeURIComponent('v' + m.version)}/${encodeURIComponent(m.installer.name)}`
    if (!hostAllowed(url, this.hosts)) throw new Error('Origen no autorizado')
    this.abortReason = null
    const ac = new AbortController()
    this.abort = ac
    this.phase = 'downloading'
    this.error = null
    this.progress = { got: have, total: m.installer.size }
    this.emit()
    let idle: NodeJS.Timeout | null = null
    const idleMs = this.d.idleMs ?? 30_000
    const kick = (): void => {
      if (idle) clearTimeout(idle)
      idle = setTimeout(() => {
        this.abortReason = null
        ac.abort(new Error('La descarga se ha cortado (sin datos durante un rato). Se puede continuar más tarde.'))
      }, idleMs)
    }
    try {
      kick()
      const res = await this.fetch(url, {
        redirect: 'follow',
        signal: ac.signal,
        headers: { 'User-Agent': 'GodsFam-Updater', ...(have ? { Range: `bytes=${have}-` } : {}) }
      })
      if (!hostAllowed(res.url || url, this.hosts)) throw new Error('La descarga llegó de un origen no autorizado')
      if (res.status === 200) have = 0
      else if (res.status !== 206) throw new Error(`El servidor respondió ${res.status} al descargar`)
      if (!res.body) throw new Error('Respuesta vacía')
      const out = createWriteStream(part, { flags: have ? 'a' : 'w' })
      let got = have
      let lastBusy = Date.now()
      try {
        for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
          kick()
          got += chunk.length
          if (got > m.installer.size) throw new Error('El archivo descargado es más grande de lo anunciado: se descarta')
          if (!out.write(chunk)) await once(out, 'drain')
          this.progress = { got, total: m.installer.size }
          this.emit(false)
          if (Date.now() - lastBusy > 1000) {
            lastBusy = Date.now()
            const busy = this.d.busy()
            if (busy) this.cancel(`Descarga pausada: ${busy.charAt(0).toLowerCase()}${busy.slice(1)} Seguirá cuando vuelvas a pulsar «Descargar».`)
          }
        }
      } finally {
        out.end()
        await once(out, 'close').catch(() => {})
      }
      if (got !== m.installer.size) throw new Error('La descarga no se ha completado. Se puede continuar más tarde.')
    } catch (e) {
      if (ac.signal.aborted && ac.signal.reason instanceof Error && !this.abortReason) throw ac.signal.reason
      throw e
    } finally {
      if (idle) clearTimeout(idle)
      this.abort = null
    }
    const hash = await sha256File(part)
    if (hash !== m.installer.sha256) {
      unlinkSync(part)
      throw new Error('El archivo descargado no coincide con el publicado (dañado o modificado). Se ha borrado y no se instalará.')
    }
    renameSync(part, dest)
    this.progress = null
    return dest
  }

  // ───────────────────────── instalar
  /** Comprueba otra vez todo justo antes de ejecutar el instalador (nada se instala sin pasar las comprobaciones). */
  private async verifiedInstaller(dir: string): Promise<{ manifest: UpdateManifest; path: string }> {
    const json = readFileSync(join(dir, MANIFEST_NAME))
    const sig = readFileSync(join(dir, SIGNATURE_NAME))
    const { manifest } = this.parseSigned(json, sig)
    const path = join(dir, manifest.installer.name)
    if (!existsSync(path) || statSync(path).size !== manifest.installer.size) throw new Error('El instalador descargado no está completo')
    if ((await sha256File(path)) !== manifest.installer.sha256) throw new Error('El instalador descargado no coincide con el publicado: no se instalará')
    return { manifest, path }
  }

  /** Copia de seguridad verificada, registro y ejecución del instalador; luego se cierra GOD'S FAM (lo ha pedido el usuario). */
  async install(): Promise<void> {
    const m = this.available
    if (!m || this.phase !== 'ready') throw new Error('Primero hay que descargar la actualización')
    if (this.d.kind === 'dev') throw new Error('En el modo de desarrollo no se instala nada (solo en el programa instalado).')
    const busy = this.d.busy()
    if (busy) throw new Error(busy)
    this.set('installing')
    try {
      const { manifest, path } = await this.verifiedInstaller(this.dlDir(m.version))
      if (compareVersions(manifest.version, this.d.version) <= 0) throw new Error('Esa versión no es más nueva que la instalada')
      const backup = this.d.backup(`pre-actualizacion-${manifest.version}`)
      const at = new Date().toISOString()
      this.writeJson('pending.json', { kind: 'actualizacion', from: this.d.version, to: manifest.version, at, backup } satisfies Pending)
      this.addHistory({ at, kind: 'actualizacion', from: this.d.version, to: manifest.version, result: 'pendiente', backup })
      this.d.log.info(`GOD'S FAM UPDATE: instalando ${manifest.version} (copia previa ${backup})`)
      this.d.launchInstaller(path, this.d.kind === 'installer')
      this.d.quit()
    } catch (e) {
      this.set('error', friendly(e))
      throw e
    }
  }

  // ───────────────────────── volver a la versión anterior
  private async targetInstaller(target: string): Promise<{ dir: string; manifest: UpdateManifest } | null> {
    const local = join(this.d.dir, 'installers', target)
    if (existsSync(join(local, MANIFEST_NAME))) {
      try {
        const { manifest } = await this.verifiedInstaller(local)
        return { dir: local, manifest }
      } catch {
        /* se descarga otra vez */
      }
    }
    const remote = await this.fetchManifest('v' + target)
    if (!remote) return null
    const dir = this.dlDir(remote.manifest.version)
    await this.fetchInstaller(remote.manifest, remote)
    return { dir, manifest: remote.manifest }
  }

  private lastUpdate(): UpdateHistoryEntry | null {
    return this.history().find((x) => x.result === 'correcto' && x.to === this.d.version && x.kind === 'actualizacion') ?? null
  }

  /** Qué supondría volver a la versión anterior (sin cambiar nada todavía). */
  async rollbackInfo(): Promise<RollbackInfo> {
    const e = this.lastUpdate()
    const none: RollbackInfo = { target: null, needsRestore: false, backup: null, newerSongs: 0, newerServices: 0, reason: null }
    if (!e) return { ...none, reason: 'No hay una versión anterior registrada a la que volver.' }
    let schema: number
    try {
      const local = join(this.d.dir, 'installers', e.from, MANIFEST_NAME)
      schema = existsSync(local)
        ? this.parseSigned(readFileSync(local), readFileSync(join(this.d.dir, 'installers', e.from, SIGNATURE_NAME))).manifest.schema
        : ((await this.fetchManifest('v' + e.from))?.manifest.schema ?? -1)
    } catch (err) {
      return { ...none, target: e.from, reason: `No se puede preparar la versión ${e.from}: ${friendly(err)}` }
    }
    if (schema < 0) return { ...none, target: e.from, reason: `La versión ${e.from} ya no está publicada.` }
    const needsRestore = this.d.schemaVersion() > schema
    const changed = needsRestore ? this.d.changedSince(e.at) : { songs: 0, services: 0 }
    return { target: e.from, needsRestore, backup: e.backup ?? null, newerSongs: changed.songs, newerServices: changed.services, reason: null }
  }

  /**
   * Vuelve a la versión anterior. Si su base de datos es más antigua, se restaura la copia previa a la actualización,
   * guardando antes la actual (nada se pierde: lo creado después queda en esa copia). `accept` = el usuario ha visto
   * cuántos cambios hay después de actualizar y ha aceptado.
   */
  async rollback(accept: boolean): Promise<void> {
    if (this.d.kind === 'dev') throw new Error('En el modo de desarrollo no se instala nada (solo en el programa instalado).')
    const busy = this.d.busy()
    if (busy) throw new Error(busy)
    const info = await this.rollbackInfo()
    if (!info.target || info.reason) throw new Error(info.reason ?? 'No hay versión anterior')
    if (info.needsRestore && (info.newerSongs || info.newerServices) && !accept) throw new Error('Hay cambios posteriores a la actualización: confirma antes de volver atrás')
    if (info.needsRestore && (!info.backup || !existsSync(info.backup))) throw new Error('No se encuentra la copia previa a la actualización: no se puede volver atrás sin perder datos')
    this.set('installing')
    try {
      const t = await this.targetInstaller(info.target)
      if (!t) throw new Error(`La versión ${info.target} ya no está publicada`)
      const { path } = await this.verifiedInstaller(t.dir)
      const at = new Date().toISOString()
      this.writeJson('pending.json', { kind: 'vuelta-atras', from: this.d.version, to: info.target, at, backup: info.backup ?? undefined } satisfies Pending)
      this.addHistory({ at, kind: 'vuelta-atras', from: this.d.version, to: info.target, result: 'pendiente', backup: info.backup ?? undefined })
      if (info.needsRestore) this.d.restoreDb(info.backup!)
      this.d.log.info(`GOD'S FAM UPDATE: volviendo a ${info.target}${info.needsRestore ? ' (restaurando la copia previa)' : ''}`)
      this.d.launchInstaller(path, this.d.kind === 'installer')
      this.d.quit()
    } catch (e) {
      this.set('error', friendly(e))
      throw e
    }
  }

  /** Informe técnico (sin datos personales ni claves). */
  report(extra: Record<string, unknown> = {}): string {
    const s = this.status()
    const lines = [
      `GOD'S FAM UPDATE — informe técnico (${new Date().toISOString()})`,
      `Versión instalada: ${s.version} · tipo: ${s.kind} · canal: ${s.channel} · búsqueda automática: ${s.auto ? 'sí' : 'no'}`,
      `Estado: ${s.phase}${s.error ? ` · error: ${s.error}` : ''} · última búsqueda: ${s.lastCheck ?? 'nunca'}`,
      `Disponible: ${s.available ? `${s.available.version} (${s.available.channel}, ${s.available.date})` : 'ninguna'}`,
      `Arranques fallidos seguidos: ${this.bootFails} · versión anterior: ${s.previous ?? '—'}`,
      ...Object.entries(extra).map(([k, v]) => `${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`),
      '',
      'Historial:',
      ...this.history().map(
        (h) =>
          `  ${h.at} ${h.kind} ${h.from} → ${h.to}: ${h.result}${h.migrations?.length ? ` · migraciones ${h.migrations.join(', ')}` : ''}${h.error ? ` · ${h.error}` : ''}${h.backup ? ` · copia ${h.backup.split(/[\\/]/).pop()}` : ''}`
      )
    ]
    return lines.join('\r\n')
  }
}

export function sha256File(path: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const h = createHash('sha256')
    createReadStream(path)
      .on('data', (c) => h.update(c))
      .on('error', reject)
      .on('end', () => resolve(h.digest('hex')))
  })
}

/** Mensajes claros (sin Internet no es un error grave). */
function friendly(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e)
  const code = (e as { cause?: { code?: string } })?.cause?.code ?? ''
  if (/fetch failed|ENOTFOUND|ECONNREFUSED|EAI_AGAIN|ETIMEDOUT|ECONNRESET|timeout|aborted due to timeout/i.test(m + code))
    return 'No se ha podido conectar con el servidor de actualizaciones (¿sin Internet?). El programa funciona igual; se intentará más tarde.'
  return m
}
