/**
 * Esfera del asistente (diseño aprobado por el usuario, v4 «Reactor + Holograma» en 3D, ver orb3d.ts) que se mueve
 * según el volumen de quien habla. Canvas 2D a 60 fps (baja solo a 30 si el ordenador no llega) y SOLO mientras se ve; fondo transparente con un halo
 * oscuro suave para leerse sobre cualquier fondo. Vive en la ventana principal: nunca en la proyección ni en OBS.
 */
import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import { ASSISTANTS, type AssistantId } from '@shared/sion/assistants'
import { getSion, useSion } from './store'
import { OrbAnim, ORB_W } from './orb3d'
import { speakingLevel } from './speaker'

/**
 * Texto que se ve junto a la esfera. Con «Mostrar lo que dice» apagado, solo el estado; los errores siempre, y en modo
 * silencioso también el texto (es la única forma de ver la respuesta).
 */
export function orbText(status: string, text: string, showText: boolean, silent = false): string {
  if (!text || showText || silent || status === 'error') return text
  if (status === 'waking' || status === 'listening') return 'Escuchando…'
  if (status === 'processing') return 'Pensando…'
  if (status === 'executing') return 'Haciéndolo…'
  if (status === 'speaking') return 'Respondiendo…'
  return ''
}

const VISIBLE = new Set(['waking', 'listening', 'processing', 'executing', 'speaking', 'error'])

/** Centro de la esfera (en px) limitado para que quede entera dentro de la ventana. */
function clampCenter(x: number, y: number, size: number): [number, number] {
  const h = size / 2
  return [Math.min(Math.max(x, h), window.innerWidth - h), Math.min(Math.max(y, h), window.innerHeight - h - 24)]
}

export interface OrbPlacing {
  onSave: (posX: number, posY: number) => void
  onCancel: () => void
}

export function SionOrb({ assistant, size, position, posX = 50, posY = 70, placing, warm, voice: voiceOf = speakingLevel, showText = true }: { showText?: boolean; assistant: AssistantId; size: number; position: string; posX?: number; posY?: number; placing?: OrbPlacing; warm?: boolean; /** volumen de la voz del asistente (la esfera flotante lo recibe de la ventana principal) */ voice?: () => number | null }): JSX.Element | null {
  const v = useSion()
  const show = VISIBLE.has(v.status) || !!placing
  // posición libre (y la que se va arrastrando), en px del centro de la esfera
  const [drag, setDrag] = useState<[number, number] | null>(null)
  const grab = useRef<{ dx: number; dy: number } | null>(null)
  useEffect(() => {
    if (placing) setDrag(clampCenter((posX / 100) * window.innerWidth, (posY / 100) * window.innerHeight, size))
    else setDrag(null)
  }, [placing, posX, posY, size])
  const [mounted, setMounted] = useState(show)
  const ref = useRef<HTMLCanvasElement>(null)

  // aparece al instante y desaparece suavemente (la animación sigue hasta que termina el fundido)
  useEffect(() => {
    if (show || warm) setMounted(true)
    else {
      const t = setTimeout(() => setMounted(false), 380)
      return () => clearTimeout(t)
    }
  }, [show, warm])

  // el lienzo se prepara ya (tamaño y contexto), aunque la esfera esté dormida
  useEffect(() => {
    const cv = ref.current
    if (!cv) return
    const px = Math.round(size * Math.min(2, window.devicePixelRatio || 1))
    if (cv.width !== px) cv.width = cv.height = px
    cv.getContext('2d')
  }, [size])

  useEffect(() => {
    if (!mounted) return
    const cv = ref.current
    const x = cv?.getContext('2d')
    if (!cv || !x) return
    const a = ASSISTANTS[assistant]
    const [main, second, core] = a.colors as [number, number, number][]
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const anim = new OrbAnim()
    // el lienzo a su tamaño real en pantalla (no el doble y encogido): 4 veces menos píxeles que pintar
    const px = Math.round(size * Math.min(2, window.devicePixelRatio || 1))
    if (cv.width !== px) cv.width = cv.height = px
    const k = px / ORB_W
    let last = 0
    let raf = 0
    let smooth = 0
    // mezcla hacia el color de «pensando» (sube y baja suave) y pulso de tamaño con la voz (solo transform: barato)
    let think = 0
    let lastScale = 1
    const mixc = (p: number[], q: number[], f: number): [number, number, number] => [0, 1, 2].map((i) => Math.round(p[i] + (q[i] - p[i]) * f)) as [number, number, number]
    // 60 fps (movimiento suave); si un ordenador no llega, baja solo a 30 fps sin saltos
    let cost = 0
    let minGap = 0
    const frame = (ms: number): void => {
      raf = requestAnimationFrame(frame)
      if (ms - last < minGap) return
      const dt = last ? Math.min(0.1, (ms - last) / 1000) : 1 / 60
      last = ms
      const t0 = performance.now()
      x.setTransform(k, 0, 0, k, 0, 0)
      const s = getSion()
      const st = s.status
      // volumen de quien habla: usted (micrófono) o el asistente (su propia voz, tramo a tramo)
      const voice = voiceOf()
      const target =
        voice !== null ? Math.min(1, voice * 1.6) : st === 'listening' || st === 'waking' ? Math.min(1, s.level * 2) : st === 'processing' || st === 'executing' ? 0.25 : 0.08
      // sube al momento y baja más despacio: el movimiento se nota y no tiembla
      // (por tiempo, no por fotograma: igual a 60 que a 30 fps)
      smooth += (target - smooth) * (1 - Math.pow(target > smooth ? 0.4 : 0.82, dt * 30))
      const sp = st === 'processing' || st === 'executing' ? 2.4 : st === 'error' ? 0.4 : 1
      const busy = st === 'processing' || st === 'executing'
      think += ((busy ? 1 : 0) - think) * (1 - Math.pow(0.85, dt * 30))
      const m = st === 'error' ? ([255, 120, 60] as [number, number, number]) : think > 0.01 ? mixc(main, a.thinking, think) : main
      const sec = think > 0.01 ? mixc(second, a.thinking, think * 0.7) : second
      anim.draw(x, reduced ? dt * 0.25 : dt, reduced ? smooth * 0.4 : smooth, { main: m, second: sec, core }, sp)
      // late con la voz: crece hasta un 22 % (solo se toca el estilo si cambia de verdad)
      const scale = reduced ? 1 : 1 + Math.min(1, smooth) * 0.22
      if (Math.abs(scale - lastScale) > 0.004) {
        lastScale = scale
        cv.style.transform = `scale(${scale.toFixed(3)})`
      }
      x.font = 'bold 30px Arial'
      x.textAlign = 'center'
      x.fillStyle = 'rgba(6,6,8,.85)'
      x.fillText(a.name, ORB_W / 2 + 2, ORB_W - 50)
      x.fillStyle = `rgb(${second.join(',')})`
      x.fillText(a.name, ORB_W / 2, ORB_W - 52)
      cost = cost * 0.9 + (performance.now() - t0) * 0.1
      minGap = cost > 7 ? 30 : cost < 4 ? 0 : minGap
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      x.setTransform(1, 0, 0, 1, 0, 0)
      x.clearRect(0, 0, cv.width, cv.height)
    }
  }, [mounted, assistant, size, voiceOf])

  useEffect(() => {
    if (!placing) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') placing.onCancel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [placing])

  // dormida: la esfera sigue creada pero oculta y quieta (así aparecer no cuesta nada: sin tirón la primera vez)
  const free = placing ? drag : position === 'free' ? clampCenter((posX / 100) * window.innerWidth, (posY / 100) * window.innerHeight, size) : null
  const style: React.CSSProperties = { width: size }
  if (free) Object.assign(style, { left: free[0], top: free[1], marginLeft: -size / 2, marginTop: -size / 2 })
  const down = (e: RPointerEvent<HTMLCanvasElement>): void => {
    if (!placing || !drag) return
    e.currentTarget.setPointerCapture(e.pointerId)
    grab.current = { dx: e.clientX - drag[0], dy: e.clientY - drag[1] }
  }
  const move = (e: RPointerEvent<HTMLCanvasElement>): void => {
    if (grab.current) setDrag(clampCenter(e.clientX - grab.current.dx, e.clientY - grab.current.dy, size))
  }
  const up = (): void => {
    grab.current = null
  }
  const save = (): void => {
    if (drag) placing?.onSave(Math.round((drag[0] / window.innerWidth) * 1000) / 10, Math.round((drag[1] / window.innerHeight) * 1000) / 10)
  }
  return (
    <>
      {placing && <div className="sion-place-hint">Arrastre la esfera hasta donde la quiera y pulse «Guardar aquí»</div>}
      <div className={'sion-orb ' + (free ? 'pos-free' : 'pos-' + position) + (show ? ' in' : warm ? ' warming' : mounted ? ' out' : ' asleep') + (placing ? ' placing' : '')} style={style} aria-live="polite" aria-hidden={!mounted}>
        <canvas ref={ref} style={{ width: size, height: size }} aria-hidden="true" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
        {placing ? (
          <div className="sion-place-bar">
            <button className="primary" onClick={save}>Guardar aquí</button>
            <button onClick={placing.onCancel}>Cancelar</button>
          </div>
        ) : (
          mounted && orbText(v.status, v.text, showText) && <div className={'sion-orb-text' + (v.status === 'error' ? ' err' : '')}>{orbText(v.status, v.text, showText)}</div>
        )}
      </div>
    </>
  )
}
