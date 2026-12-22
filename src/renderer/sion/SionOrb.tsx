/**
 * Esfera del asistente (diseño aprobado por el usuario, v3): remolino de partículas con estela, anillos tipo HUD y
 * núcleo con rayos que crece con la voz. Canvas 2D a 30 fps y SOLO mientras se ve; fondo transparente con un halo
 * oscuro suave para leerse sobre cualquier fondo. Vive en la ventana principal: nunca en la proyección ni en OBS.
 */
import { useEffect, useRef, useState } from 'react'
import { ASSISTANTS, type AssistantId } from '@shared/sion/assistants'
import { getSion, useSion } from './store'

const VISIBLE = new Set(['waking', 'listening', 'processing', 'executing', 'speaking', 'error'])
const W = 560
const C = W / 2

interface Particle {
  r: number
  a: number
  v: number
  z: number
  k: 0 | 1
}

export function SionOrb({ assistant, size, position }: { assistant: AssistantId; size: number; position: string }): JSX.Element | null {
  const v = useSion()
  const show = VISIBLE.has(v.status)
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
    const [ca, cb, cc] = a.colors
    const rgb = (c: number[], o: number): string => `rgba(${c[0]},${c[1]},${c[2]},${o})`
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const P: Particle[] = Array.from({ length: 240 }, () => ({ r: 50 + Math.random() * 190, a: Math.random() * 6.283, v: (0.006 + Math.random() * 0.014) * (Math.random() < 0.85 ? 1 : -1), z: Math.random(), k: Math.random() < 0.35 ? 1 : 0 }))
    let t = 0
    let last = 0
    let raf = 0
    let smooth = 0
    const pos = (r: number, ang: number, w: number): [number, number] => {
      const q = r + Math.sin(t * 2 + ang * 3) * 7 * w
      return [C + Math.cos(ang + r * 0.012) * q, C + Math.sin(ang + r * 0.012) * q]
    }
    const frame = (ms: number): void => {
      raf = requestAnimationFrame(frame)
      if (ms - last < 33) return // 30 fps: suficiente y ligero para la 940M
      last = ms
      const s = getSion()
      t += reduced ? 0.008 : 0.033
      const st = s.status
      const target = st === 'listening' || st === 'waking' ? s.level : st === 'speaking' ? Math.sin(t * 7) * 0.5 + 0.5 : st === 'processing' || st === 'executing' ? 0.35 : 0.15
      smooth += (target - smooth) * 0.35
      const lvl = smooth
      const sp = st === 'processing' || st === 'executing' ? 2.6 : st === 'error' ? 0.4 : 1
      const w = 1 + lvl * 2
      const main = st === 'error' ? [255, 120, 60] : ca
      x.clearRect(0, 0, W, W)
      x.globalCompositeOperation = 'source-over'
      const g = x.createRadialGradient(C, C, 40, C, C, 276)
      g.addColorStop(0, 'rgba(6,6,8,.8)')
      g.addColorStop(0.7, 'rgba(6,6,8,.5)')
      g.addColorStop(1, 'rgba(6,6,8,0)')
      x.fillStyle = g
      x.beginPath()
      x.arc(C, C, 276, 0, 6.283)
      x.fill()
      x.globalCompositeOperation = 'lighter'
      x.lineCap = 'round'
      for (let k = 0; k < 3; k++) {
        x.strokeStyle = rgb(cb, 0.6)
        x.lineWidth = 3
        x.beginPath()
        const o = t * (k % 2 ? -0.6 : 0.9) * sp + k * 2
        x.arc(C, C, 190 + k * 26, o, o + 1.4 + k * 0.5)
        x.stroke()
      }
      x.strokeStyle = rgb(main, 0.9)
      x.lineWidth = 9
      x.beginPath()
      x.arc(C, C, 160, t * 1.8 * sp, t * 1.8 * sp + 1.1)
      x.stroke()
      for (const p of P) {
        const a0 = p.a
        p.a += p.v * sp
        const [x1, y1] = pos(p.r, a0 - p.v * sp * 5, w)
        const [x2, y2] = pos(p.r, p.a, w)
        const c = p.k ? cb : main
        const sz = 2 + p.z * 4
        x.strokeStyle = rgb(c, 0.18 + p.z * 0.2)
        x.lineWidth = sz * 2.6
        x.beginPath()
        x.moveTo(x1, y1)
        x.lineTo(x2, y2)
        x.stroke()
        x.strokeStyle = rgb(c, 0.55 + p.z * 0.45)
        x.lineWidth = sz
        x.beginPath()
        x.moveTo(x1, y1)
        x.lineTo(x2, y2)
        x.stroke()
      }
      x.strokeStyle = rgb(main, 0.45)
      x.lineWidth = 3
      for (let i = 0; i < 14; i++) {
        const an = (i * 6.283) / 14 + t * 0.4 * sp
        const l = 60 + lvl * 55 + (i % 2) * 18
        x.beginPath()
        x.moveTo(C + Math.cos(an) * 30, C + Math.sin(an) * 30)
        x.lineTo(C + Math.cos(an) * l, C + Math.sin(an) * l)
        x.stroke()
      }
      const cr = 40 + lvl * 16
      const cg = x.createRadialGradient(C, C, 0, C, C, cr * 2)
      cg.addColorStop(0, rgb(cc, 1))
      cg.addColorStop(0.35, rgb(main, 0.95))
      cg.addColorStop(1, rgb(main, 0))
      x.fillStyle = cg
      x.beginPath()
      x.arc(C, C, cr * 2, 0, 6.283)
      x.fill()
      x.globalCompositeOperation = 'source-over'
      x.font = 'bold 28px Arial'
      x.textAlign = 'center'
      x.fillStyle = 'rgba(6,6,8,.85)'
      x.fillText(a.name, C + 2, C + 262)
      x.fillStyle = rgb(cb, 1)
      x.fillText(a.name, C, C + 260)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [mounted, assistant])

  if (!mounted) return null
  return (
    <div className={'sion-orb pos-' + position + (show ? ' in' : ' out')} style={{ width: size }} aria-live="polite">
      <canvas ref={ref} width={W} height={W} style={{ width: size, height: size }} aria-hidden="true" />
      {v.text && <div className={'sion-orb-text' + (v.status === 'error' ? ' err' : '')}>{v.text}</div>}
    </div>
  )
}
