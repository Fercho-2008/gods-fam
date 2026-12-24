/**
 * Ventana oculta del motor de voz: aquí viven el micrófono y el reconocimiento (Vosk). Si algo falla o se cierra,
 * la ventana principal y la proyección siguen. Recibe órdenes cerradas y devuelve eventos del motor.
 */
import { SionEngine } from './engine'
import type { EngineCommand } from './remoteEngine'

declare global {
  interface Window {
    sionHost: { emit(e: unknown): void; onCommand(cb: (c: unknown) => void): void }
  }
}

const engine = new SionEngine()
engine.on((e) => window.sionHost.emit(e))

window.sionHost.onCommand(async (raw) => {
  const c = raw as EngineCommand
  try {
    switch (c.cmd) {
      case 'start':
        engine.configure({ wake: c.wake, sensitivity: c.sensitivity })
        await engine.start(c.micId, c.micLabel)
        window.sionHost.emit({ type: 'started' })
        break
      case 'configure':
        engine.configure({ wake: c.wake, sensitivity: c.sensitivity })
        break
      case 'vocab':
        engine.setVocab(c.words)
        break
      case 'listen':
        if (c.pc) engine.fromPc()
        engine.listenCommand([], true)
        break
      case 'mute':
        engine.mute()
        break
      case 'resume':
        engine.resume()
        break
      case 'cancel':
        engine.cancel()
        break
      case 'phone':
        engine.phone(c.pcm)
        break
      case 'phoneStream':
        engine.phoneStream(c.pcm)
        break
      case 'phoneTalk':
        engine.phoneTalk(c.pcm, c.part)
        break
      case 'stop':
        await engine.stop(false)
        window.sionHost.emit({ type: 'stopped' })
        break
    }
  } catch {
    if (c.cmd === 'start') window.sionHost.emit({ type: 'stopped' })
  }
})

window.sionHost.emit({ type: 'boot' })
