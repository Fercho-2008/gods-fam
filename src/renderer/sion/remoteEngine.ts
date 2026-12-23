/**
 * El motor visto desde la ventana principal: misma forma que SionEngine, pero el trabajo lo hace la ventana oculta
 * del motor (proceso aparte). Así un fallo del reconocimiento nunca bloquea ni cierra GOD'S FAM.
 */
import { api } from '../api'
import type { EngineEvent } from './engine'

export type EngineCommand =
  | { cmd: 'start'; micId: string; micLabel: string; wake: boolean; sensitivity: number }
  | { cmd: 'configure'; wake: boolean; sensitivity: number }
  | { cmd: 'vocab'; words: string[] }
  | { cmd: 'mute' | 'resume' | 'cancel' | 'stop' }
  /** pc: la escucha la pide el ordenador (botón «Hablar»): vuelve a contar su micrófono aunque la última orden viniera del móvil */
  | { cmd: 'listen'; pc?: boolean }
  /** Solo del proceso principal (voz del móvil): PCM 16 bits, 16 kHz, mono. */
  | { cmd: 'phone' | 'phoneStream'; pcm: Uint8Array }
  | { cmd: 'phoneTalk'; part: 'start' | 'more' | 'end'; pcm: Uint8Array }

export type RemoteEvent = EngineEvent | { type: 'started' } | { type: 'stopped' } | { type: 'boot' }

export class RemoteEngine {
  private listeners = new Set<(e: EngineEvent) => void>()
  private cfg = { wake: true, sensitivity: 3 }
  private isRunning = false
  private waiting: { ok: () => void; ko: (e: Error) => void } | null = null

  constructor() {
    window.gf.on('sion:event', (raw) => {
      const e = raw as RemoteEvent
      if (e.type === 'started') {
        this.isRunning = true
        this.waiting?.ok()
        this.waiting = null
        return
      }
      if (e.type === 'stopped') {
        this.isRunning = false
        this.waiting?.ko(new Error('el motor no arrancó'))
        this.waiting = null
        return
      }
      if (e.type === 'boot') return
      if (e.type === 'error' && (e.code === 'model' || e.code === 'mic-missing' || e.code === 'mic-denied')) this.isRunning = false
      for (const f of this.listeners) f(e)
    })
  }

  on(fn: (e: EngineEvent) => void): () => void {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  get running(): boolean {
    return this.isRunning
  }

  private send(c: Exclude<EngineCommand, { cmd: 'phone' | 'phoneStream' | 'phoneTalk' }>): void {
    void api('sion:engine', c).catch(() => undefined)
  }

  configure(o: { wake: boolean; sensitivity: number }): void {
    this.cfg = o
    this.send({ cmd: 'configure', ...o })
  }

  start(micId: string, micLabel: string): Promise<void> {
    this.waiting?.ko(new Error('reemplazado'))
    return new Promise<void>((ok, ko) => {
      this.waiting = { ok, ko }
      this.send({ cmd: 'start', micId, micLabel, ...this.cfg })
    })
  }

  setVocab(words: string[]): void {
    this.send({ cmd: 'vocab', words })
  }

  listenCommand(pc = false): void {
    this.send({ cmd: 'listen', pc })
  }
  mute(): void {
    this.send({ cmd: 'mute' })
  }
  resume(): void {
    this.send({ cmd: 'resume' })
  }
  cancel(): void {
    this.send({ cmd: 'cancel' })
  }
  async stop(): Promise<void> {
    this.isRunning = false
    this.send({ cmd: 'stop' })
  }
}
