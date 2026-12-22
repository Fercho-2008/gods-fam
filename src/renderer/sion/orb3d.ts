/**
 * Esfera 3D de los asistentes (diseño elegido por el usuario: «Reactor + Holograma»):
 *   dentro, una esfera de puntos de luz; alrededor, una malla holográfica con barrido de luz; fuera, dos órbitas con su luz.
 * Reacciona al VOLUMEN (de quien habla: usted al micrófono o el asistente por los cascos) de forma bien visible:
 * la malla saca picos, la esfera interior se hincha, el núcleo crece, las órbitas aceleran y cada golpe de voz lanza una onda.
 * Canvas 2D con proyección en perspectiva hecha a mano (sin WebGL): ligero para una GeForce 940M.
 */
export const ORB_W = 600
const C = ORB_W / 2
const F = 700

type V3 = [number, number, number]
type Rgb = [number, number, number]

function rot(p: V3, yaw: number, pitch: number, roll = 0): V3 {
  let [x, y, z] = p
  let c = Math.cos(yaw)
  let s = Math.sin(yaw)
  ;[x, z] = [x * c + z * s, -x * s + z * c]
  c = Math.cos(pitch)
  s = Math.sin(pitch)
  ;[y, z] = [y * c - z * s, y * s + z * c]
  if (roll) {
    c = Math.cos(roll)
    s = Math.sin(roll)
    ;[x, y] = [x * c - y * s, x * s + y * c]
  }
  return [x, y, z]
}
/** → [x, y, escala, z] en el lienzo */
function proj(p: V3): [number, number, number, number] {
  const k = F / (F + p[2])
  return [C + p[0] * k, C + p[1] * k, k, p[2]]
}

// esfera de puntos (Fibonacci) y icosfera (una subdivisión: 42 vértices, 120 aristas), calculadas una sola vez
const FIB: [number, number, number, number][] = Array.from({ length: 460 }, (_, i) => {
  const y = 1 - ((i + 0.5) / 460) * 2
  const r = Math.sqrt(1 - y * y)
  const a = i * 2.39996
  return [Math.cos(a) * r, y, Math.sin(a) * r, Math.random()]
})
const ICO = (() => {
  const p = (1 + Math.sqrt(5)) / 2
  const norm = (a: number[]): V3 => {
    const l = Math.hypot(a[0], a[1], a[2])
    return [a[0] / l, a[1] / l, a[2] / l]
  }
  const v: V3[] = [[-1, p, 0], [1, p, 0], [-1, -p, 0], [1, -p, 0], [0, -1, p], [0, 1, p], [0, -1, -p], [0, 1, -p], [p, 0, -1], [p, 0, 1], [-p, 0, -1], [-p, 0, 1]].map(norm)
  const f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]]
  const cache = new Map<string, number>()
  const mid = (a: number, b: number): number => {
    const k = a < b ? `${a}_${b}` : `${b}_${a}`
    if (!cache.has(k)) {
      v.push(norm([(v[a][0] + v[b][0]) / 2, (v[a][1] + v[b][1]) / 2, (v[a][2] + v[b][2]) / 2]))
      cache.set(k, v.length - 1)
    }
    return cache.get(k)!
  }
  const edges = new Set<string>()
  for (const [a, b, c] of f) {
    const ab = mid(a, b)
    const bc = mid(b, c)
    const ca = mid(c, a)
    for (const [x, y, z] of [[a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]]) for (const [i, j] of [[x, y], [y, z], [z, x]]) edges.add(i < j ? `${i}_${j}` : `${j}_${i}`)
  }
  return { v: v.map((q) => [...q, Math.random()] as [number, number, number, number]), e: [...edges].map((s) => s.split('_').map(Number) as [number, number]) }
})()

/**
 * Prepara la esfera sin verla (al encender el asistente, cuando el ordenador está libre): la primera vez que se dibuja
 * el navegador compila el código y prepara el lienzo, y eso daba un tirón justo al aparecer.
 */
export function warmOrb(size: number, colors: [number, number, number][]): void {
  const cv = document.createElement('canvas')
  cv.width = cv.height = Math.round(size)
  const x = cv.getContext('2d')
  if (!x) return
  const k = cv.width / ORB_W
  const anim = new OrbAnim()
  const col = { main: colors[0], second: colors[1], core: colors[2] }
  for (let i = 0; i < 12; i++) {
    x.setTransform(k, 0, 0, k, 0, 0)
    anim.draw(x, 1 / 60, (i % 4) / 3, col, 1)
  }
  x.font = 'bold 30px Arial'
  x.fillText('SION', 10, 10)
}

export interface OrbColors {
  main: Rgb
  second: Rgb
  core: Rgb
}

/** Estado de la animación entre fotogramas (fases de giro, ondas). */
export class OrbAnim {
  private yaw = 0
  private inner = 0
  private o1 = 0
  private o2 = 0
  private scan = 0
  private t = 0
  private slow = 0
  private waves: { r: number; a: number }[] = []
  private cooldown = 0

  /** dt en segundos; lvl ya suavizado (0–1); sp: rapidez extra (procesando). */
  draw(x: CanvasRenderingContext2D, dt: number, lvl: number, col: OrbColors, sp = 1): void {
    const { main, second, core } = col
    const rgb = (c: Rgb, o: number): string => `rgba(${c[0]},${c[1]},${c[2]},${o})`
    this.t += dt
    const boost = sp * (1 + lvl * 2.2)
    this.yaw += dt * 0.35 * boost
    this.inner -= dt * 0.5 * boost
    this.o1 += dt * 0.8 * boost
    this.o2 -= dt * 0.55 * boost
    this.scan += dt * 1.3 * (1 + lvl)
    const t = this.t

    // onda en cada golpe de voz (subida brusca del volumen)
    this.cooldown -= dt
    if (lvl - this.slow > 0.16 && this.cooldown <= 0) {
      this.waves.push({ r: 175, a: Math.min(1, 0.5 + lvl) })
      this.cooldown = 0.22
    }
    this.slow += (lvl - this.slow) * Math.min(1, dt * 4)

    x.clearRect(0, 0, ORB_W, ORB_W)
    // halo y sombra suave detrás (se ve sobre cualquier fondo)
    const sh = x.createRadialGradient(C, C, 60, C, C, 296)
    sh.addColorStop(0, 'rgba(6,6,8,.55)')
    sh.addColorStop(0.75, 'rgba(6,6,8,.3)')
    sh.addColorStop(1, 'rgba(6,6,8,0)')
    x.fillStyle = sh
    x.fillRect(0, 0, ORB_W, ORB_W)
    const hg = x.createRadialGradient(C, C, 50, C, C, 296)
    hg.addColorStop(0, rgb(main, 0.16 + lvl * 0.3))
    hg.addColorStop(0.55, rgb(main, 0.05 + lvl * 0.08))
    hg.addColorStop(1, rgb(main, 0))
    x.fillStyle = hg
    x.fillRect(0, 0, ORB_W, ORB_W)
    x.globalCompositeOperation = 'lighter'

    // 1) esfera interior de puntos: se hincha con la voz
    const Ri = 104 * (1 + lvl * 0.38)
    for (const [px, py, pz, n] of FIB) {
      const R = Ri + Math.sin(t * 3 + n * 12) * 5 * (1 + lvl * 6)
      const p = proj(rot([px * R, py * R, pz * R], this.inner, 0.4))
      const d = (Ri - p[3]) / (2 * Ri)
      x.fillStyle = rgb(n > 0.85 ? second : main, 0.1 + d * (0.7 + lvl * 0.3))
      const s = (1 + d * 2.8) * p[2] * (1 + lvl * 0.5)
      x.fillRect(p[0] - s / 2, p[1] - s / 2, s, s)
    }
    // núcleo: crece mucho con la voz
    const cr = 30 + lvl * 44
    const cg = x.createRadialGradient(C, C, 0, C, C, cr * 2.2)
    cg.addColorStop(0, rgb(core, 1))
    cg.addColorStop(0.25, rgb(second, 0.9))
    cg.addColorStop(0.6, rgb(main, 0.35 + lvl * 0.3))
    cg.addColorStop(1, rgb(main, 0))
    x.fillStyle = cg
    x.beginPath()
    x.arc(C, C, cr * 2.2, 0, 6.2832)
    x.fill()

    // 2) malla holográfica: con la voz saca picos (cada vértice a su ritmo)
    const pitch = 0.3 + Math.sin(t * 0.3) * 0.12
    const scanY = Math.sin(this.scan) * 175
    const Rm = 166 * (1 + lvl * 0.1)
    const P = ICO.v.map(([a, b, c, n]) => {
      const R = Rm * (1 + Math.sin(t * 6 + n * 20) * (0.02 + lvl * 0.26) * (0.4 + n))
      return proj(rot([a * R, b * R, c * R], this.yaw, pitch))
    })
    for (const [i, j] of ICO.e) {
      const p = P[i]
      const q = P[j]
      const d = (Rm - (p[3] + q[3]) / 2) / (2 * Rm)
      const near = Math.max(0, 1 - Math.abs((p[1] + q[1]) / 2 - C - scanY) / 40)
      x.strokeStyle = rgb(near > 0.1 ? second : main, 0.05 + d * (0.45 + lvl * 0.35) + near * 0.5)
      x.lineWidth = (0.5 + d * 1.3 + lvl * 0.8) * p[2]
      x.beginPath()
      x.moveTo(p[0], p[1])
      x.lineTo(q[0], q[1])
      x.stroke()
    }
    for (const p of P) {
      if (p[3] > 0) continue
      const s = (2.4 + lvl * 2.5) * p[2]
      x.fillStyle = rgb(core, 0.85)
      x.fillRect(p[0] - s / 2, p[1] - s / 2, s, s)
    }
    const g = x.createLinearGradient(0, C + scanY - 30, 0, C + scanY + 30)
    g.addColorStop(0, rgb(second, 0))
    g.addColorStop(0.5, rgb(second, 0.09))
    g.addColorStop(1, rgb(second, 0))
    x.fillStyle = g
    x.beginPath()
    x.arc(C, C, Rm + 6, 0, 6.2832)
    x.fill()

    // 3) órbitas con su luz: se abren y aceleran con la voz
    const r1 = this.ring(x, 222 * (1 + lvl * 0.08), this.o1, 1.15, 0.35, 2.4 + lvl * 2, main, null, 1)
    const r2 = this.ring(x, 252 * (1 + lvl * 0.06), this.o2, 1.42, -0.6, 1.5 + lvl, second, [6, 4], 0.8)
    for (const [r, ph, c] of [[r1, this.o1 * 1.6, core], [r2, -this.o2 * 1.6, second]] as const) {
      const k = ((Math.floor((ph / 6.2832) * 96) % 96) + 96) % 96
      const p = r[k]
      const front = p[3] < 0
      const s = (front ? 7 : 4) * p[2] * (1 + lvl * 0.6)
      const gg = x.createRadialGradient(p[0], p[1], 0, p[0], p[1], s * 3)
      gg.addColorStop(0, rgb(c, front ? 1 : 0.4))
      gg.addColorStop(1, rgb(c, 0))
      x.fillStyle = gg
      x.beginPath()
      x.arc(p[0], p[1], s * 3, 0, 6.2832)
      x.fill()
    }

    // 4) ondas de los golpes de voz
    for (const w of this.waves) {
      w.r += dt * 260
      w.a -= dt * 1.6
      if (w.a <= 0) continue
      x.strokeStyle = rgb(second, w.a * 0.7)
      x.lineWidth = 2.5
      x.beginPath()
      x.arc(C, C, w.r, 0, 6.2832)
      x.stroke()
    }
    this.waves = this.waves.filter((w) => w.a > 0 && w.r < 300)
    x.globalCompositeOperation = 'source-over'
  }

  private ring(x: CanvasRenderingContext2D, R: number, yaw: number, pitch: number, roll: number, width: number, color: Rgb, dash: [number, number] | null, alpha: number): [number, number, number, number][] {
    const N = 96
    const pts: [number, number, number, number][] = []
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * 6.2832
      pts.push(proj(rot([Math.cos(a) * R, 0, Math.sin(a) * R], yaw, pitch, roll)))
    }
    for (let i = 0; i < N; i++) {
      if (dash && i % dash[0] >= dash[1]) continue
      const p = pts[i]
      const q = pts[i + 1]
      const front = (p[3] + q[3]) / 2 < 0
      x.strokeStyle = `rgba(${color[0]},${color[1]},${color[2]},${(front ? 0.95 : 0.22) * alpha})`
      x.lineWidth = width * p[2] * (front ? 1 : 0.7)
      x.beginPath()
      x.moveTo(p[0], p[1])
      x.lineTo(q[0], q[1])
      x.stroke()
    }
    return pts
  }
}
