/**
 * KAIRÓS — lo programado para proyectarse a una hora o dentro de un tiempo.
 *
 * Coste: sin nada programado no hay ningún temporizador en marcha. Con algo programado, una sola comprobación por
 * segundo (comparar la hora con una lista de unos pocos elementos): no se nota en la CPU.
 *
 * Reglas del usuario (27-12-2026): manda la persona. Si alguien proyecta otra cosa a mano mientras se ve algo que
 * puso Kairós, se quita (lo hace la proyección normal). Lo programado que aún no ha llegado NO se cancela.
 * Lo que se pasó de hora con el programa cerrado no se proyecta al abrirlo.
 */
import { useEffect, useRef, useSyncExternalStore } from 'react'
import { feedPresentation, mediaPresentation, timerPresentation } from '@shared/slides'
import { due, restore, type KairosPlan, type KairosWhat } from '@shared/kairos'
import { api, errMsg } from '../api'
import { useApp } from './AppState'
import { applyBackground, toBackground } from './media'
import { projection } from './projection'

const KEY = 'gf.kairos'
let plans: KairosPlan[] = (() => {
  try {
    return restore(JSON.parse(localStorage.getItem(KEY) || '[]'), Date.now())
  } catch {
    return []
  }
})()
const subs = new Set<() => void>()
let tick: ReturnType<typeof setInterval> | undefined
let firer: ((p: KairosPlan) => void) | null = null

function changed(): void {
  localStorage.setItem(KEY, JSON.stringify(plans))
  // solo hay temporizador mientras haya algo programado
  if (plans.length && !tick) tick = setInterval(check, 1000)
  if (!plans.length && tick) {
    clearInterval(tick)
    tick = undefined
  }
  subs.forEach((f) => f())
}

function check(): void {
  const { fire, rest } = due(plans, Date.now())
  if (!fire.length) return
  plans = rest
  changed()
  // si vencen varias a la vez (p. ej. el PC estaba suspendido), se proyecta la última: es la que se vería
  const last = fire[fire.length - 1]
  firer?.(last)
}

export const kairos = {
  list: (): KairosPlan[] => plans,
  add(at: number, what: KairosWhat, title: string): KairosPlan {
    const p: KairosPlan = { id: `k${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, at, what, title }
    plans = [...plans, p].sort((a, b) => a.at - b.at)
    changed()
    return p
  },
  remove(id: string): void {
    plans = plans.filter((p) => p.id !== id)
    changed()
  },
  /** Solo para las pruebas: comprobar ya, sin esperar al segundo siguiente. */
  checkNow: check
}

export function useKairos(): KairosPlan[] {
  return useSyncExternalStore(
    (f) => {
      subs.add(f)
      return () => void subs.delete(f)
    },
    () => plans
  )
}

/**
 * Proyecta lo programado cuando llega su hora. Va en App (una sola vez). No vuelve a dibujar nada cada segundo:
 * guarda lo necesario en referencias.
 */
export function useKairosRunner(): void {
  const { updateSettings, notify, selectItem } = useApp()
  const ref = useRef({ updateSettings, notify, selectItem })
  ref.current = { updateSettings, notify, selectItem }
  useEffect(() => {
    firer = (p) => void fire(p, ref.current)
    if (plans.length) changed() // arranca la comprobación si quedaba algo de antes
    return () => {
      firer = null
    }
  }, [])
}

async function fire(p: KairosPlan, app: { updateSettings: (patch: Record<string, unknown>) => Promise<void>; notify: (t: string, k?: 'ok' | 'error' | 'info') => void; selectItem: (id: string | null) => void }): Promise<void> {
  try {
    const w = p.what
    if (w.type === 'timer') {
      const t = (await api('timers:list')).find((x) => x.id === w.id)
      if (!t) throw new Error('el temporizador ya no existe')
      app.selectItem(null)
      projection.showNow(timerPresentation(t))
    } else if (w.type === 'feed') {
      const f = (await api('feeds:list')).find((x) => x.id === w.id)
      if (!f) throw new Error('la fuente ya no existe')
      app.selectItem(null)
      projection.showNow(feedPresentation(f))
    } else {
      const m = (await api('media:list', undefined, w.type === 'background' ? 'backgrounds' : 'media')).find((x) => x.id === w.id)
      if (!m) throw new Error('el archivo ya no está en la biblioteca')
      if (w.type === 'background') {
        // fondo de canciones y versículos: se guarda y se ve ya en la pantalla
        await applyBackground(m, 'both', app.updateSettings)
        const bg = toBackground(m)
        projection.setBackgrounds({ song: bg, bible: bg }, true)
      } else {
        app.selectItem(null)
        projection.showNow(mediaPresentation(m))
      }
    }
    app.notify(`Kairós: ${p.what.type === 'background' ? 'fondo cambiado a' : 'proyectado'} «${p.title}»`, 'info')
  } catch (e) {
    app.notify(`Kairós no pudo proyectar «${p.title}»: ${errMsg(e)}`, 'error')
  }
}
