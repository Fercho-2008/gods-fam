/**
 * Esfera del asistente (diseño aprobado por el usuario, v4 «Reactor + Holograma» en 3D, ver orb3d.ts) que se mueve
 * según el volumen de quien habla. Canvas 2D a 30 fps y SOLO mientras se ve; fondo transparente con un halo
 * oscuro suave para leerse sobre cualquier fondo. Vive en la ventana principal: nunca en la proyección ni en OBS.
 */
import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import { ASSISTANTS, type AssistantId } from '@shared/sion/assistants'
import { getSion, useSion } from './store'
import { OrbAnim, ORB_W } from './orb3d'
import { speakingLevel } from './speaker'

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

export function SionOrb({ assistant, size, position, posX = 50, posY = 70, placing }: { assistant: AssistantId; size: number; position: string; posX?: number; posY?: number; placing?: OrbPlacing }): JSX.Element | null {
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
    if (show) setMounted(true)
    else {
      const t = setTimeout(() => setMounted(false), 380)
      return () => clearTimeout(t)
    }
  }, [show])

  useEffect(() => {
    if (!mounted) return
    const cv = ref.current
    const x = cv?.getContext('2d')
    if (!cv || !x) return
    const a = ASSISTANTS[assistant]
    const [main, second, core] = a.colors as [number, number, number][]
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const anim = new OrbAnim()
    let last = 0
    let raf = 0
    let smooth = 0
    const frame = (ms: number): void => {
      raf = requestAnimationFrame(frame)
      if (ms - last < 33) return // 30 fps: suficiente y ligero para la 940M
      const dt = last ? Math.min(0.1, (ms - last) / 1000) : 0.033
      last = ms
      const s = getSion()
      const st = s.status
      // volumen de quien habla: usted (micrófono) o el asistente (su propia voz, tramo a tramo)
      const voice = speakingLevel()
      const target =
        voice !== null ? Math.min(1, voice * 1.15) : st === 'listening' || st === 'waking' ? Math.min(1, s.level * 1.4) : st === 'processing' || st === 'executing' ? 0.25 : 0.08
      // sube al momento y baja más despacio: el movimiento se nota y no tiembla
      smooth += (target - smooth) * (target > smooth ? 0.6 : 0.18)
      const sp = st === 'processing' || st === 'executing' ? 2.4 : st === 'error' ? 0.4 : 1
      const m = st === 'error' ? ([255, 120, 60] as [number, number, number]) : main
      anim.draw(x, reduced ? dt * 0.25 : dt, reduced ? smooth * 0.4 : smooth, { main: m, second, core }, sp)
      x.font = 'bold 30px Arial'
      x.textAlign = 'center'
      x.fillStyle = 'rgba(6,6,8,.85)'
      x.fillText(a.name, ORB_W / 2 + 2, ORB_W - 50)
      x.fillStyle = `rgb(${second.join(',')})`
      x.fillText(a.name, ORB_W / 2, ORB_W - 52)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [mounted, assistant])

  useEffect(() => {
    if (!placing) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') placing.onCancel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [placing])

  if (!mounted) return null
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
      <div className={'sion-orb ' + (free ? 'pos-free' : 'pos-' + position) + (show ? ' in' : ' out') + (placing ? ' placing' : '')} style={style} aria-live="polite">
        <canvas ref={ref} width={ORB_W} height={ORB_W} style={{ width: size, height: size }} aria-hidden="true" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
        {placing ? (
          <div className="sion-place-bar">
            <button className="primary" onClick={save}>Guardar aquí</button>
            <button onClick={placing.onCancel}>Cancelar</button>
          </div>
        ) : (
          v.text && <div className={'sion-orb-text' + (v.status === 'error' ? ' err' : '')}>{v.text}</div>
        )}
      </div>
    </>
  )
}
