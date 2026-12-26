/* GOD'S FAM MEDIA · Estelas — temporizador: lluvia de luz fina iluminada por detrás, a tres distancias (lejos fina y
 * lenta, cerca gruesa, rápida y fuera de foco), haces de luz en la neblina, resplandor y grano de película. */
'use strict'
;(function () {
  const PERIOD = 12
  const rnd = GF.rand(27182)
  const mk = (n, f) => Array.from({ length: n }, f)
  const SLANT = 0.2
  const far = mk(220, () => ({ x: rnd() * 1.3 - 0.1, y: rnd(), len: 0.025 + rnd() * 0.05, laps: 1, a: 0.12 + rnd() * 0.3, c: rnd() }))
  const mid = mk(90, () => ({ x: rnd() * 1.3 - 0.1, y: rnd(), len: 0.06 + rnd() * 0.12, laps: 2, a: 0.25 + rnd() * 0.5, c: rnd() }))
  const near = mk(16, () => ({ x: rnd() * 1.3 - 0.1, y: rnd(), len: 0.2 + rnd() * 0.25, laps: 4, a: 0.5 + rnd() * 0.4, c: rnd(), wd: 2 + rnd() * 3 }))
  const motes = mk(40, () => ({ x: rnd(), y: rnd(), r: 1 + rnd() * 2, off: rnd() * 6.3 }))
  const wrap = (v) => ((v % 1) + 1) % 1

  function streak(ctx, s, t, w, h, width, color) {
    const y = wrap(s.y + (s.laps * t) / PERIOD) * 1.4 - 0.2
    const x = s.x - y * SLANT
    const x2 = x + s.len * SLANT
    const y2 = y - s.len
    const g = ctx.createLinearGradient(x * w, y * h, x2 * w, y2 * h)
    g.addColorStop(0, color(s, s.a))
    g.addColorStop(1, color(s, 0))
    ctx.strokeStyle = g
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.moveTo(x * w, y * h)
    ctx.lineTo(x2 * w, y2 * h)
    ctx.stroke()
  }

  GF.design({
    id: 'estelas',
    tab: 'temporizadores',
    name: 'Estelas',
    desc: 'Lluvia de luz fina iluminada por detrás, con profundidad de cámara, y un texto manuscrito. Moderno y cálido.',
    period: PERIOD,
    stillAt: 2.5,
    palettes: [
      { name: 'Turquesa', stops: ['#010709', '#0a3238', '#ff9f6e', '#ffd4ad'] },
      { name: 'Granate', stops: ['#080204', '#3d0d1a', '#ff8a5c', '#ffd2b5'] },
      { name: 'Medianoche', stops: ['#02030a', '#121c50', '#9fb4ff', '#eef1ff'] },
      { name: 'Bosque', stops: ['#020604', '#103522', '#f2c46b', '#fff0c8'] }
    ],
    draw(ctx, w, h, t, pal, o) {
      const ph = GF.phase(t, PERIOD)
      const k = h / 1080
      const color = (s, a) => pal.at(s.c > 0.82 ? 0.97 : 0.72 + Math.round(s.c * 3) / 30, a)
      ctx.drawImage(
        GF.fx.once('estelas-bg|' + pal.stops.join(), w, h, (g, W, H) => {
          g.fillStyle = pal.at(0)
          g.fillRect(0, 0, W, H)
          // luz detrás, arriba: la lluvia se ilumina a contraluz
          const back = g.createRadialGradient(W * 0.55, -H * 0.1, 0, W * 0.55, -H * 0.1, H * 1.25)
          back.addColorStop(0, pal.at(0.55, 0.55))
          back.addColorStop(0.4, pal.at(0.3, 0.6))
          back.addColorStop(1, pal.at(0.15, 0))
          g.fillStyle = back
          g.fillRect(0, 0, W, H)
          const low = g.createLinearGradient(0, H * 0.6, 0, H)
          low.addColorStop(0, 'rgba(0,0,0,0)')
          low.addColorStop(1, 'rgba(0,0,0,0.45)')
          g.fillStyle = low
          g.fillRect(0, 0, W, H)
        }),
        0,
        0,
        w,
        h
      )
      // haces de luz en la neblina (muy suaves)
      {
        const g = ctx
        const W = w
        const H = h
        g.globalCompositeOperation = 'screen'
        g.filter = `blur(${Math.round(h * 0.02)}px)`
        for (let i = 0; i < 4; i++) {
          const cx = (0.25 + i * 0.18 + 0.03 * Math.sin(ph + i * 2)) * W
          const a = 0.06 + 0.04 * Math.sin(ph * (1 + (i % 2)) + i)
          const gr = g.createLinearGradient(0, 0, 0, H)
          gr.addColorStop(0, pal.at(0.75, a))
          gr.addColorStop(1, pal.at(0.75, 0))
          g.fillStyle = gr
          const bw = W * (0.05 + 0.03 * (i % 3))
          g.beginPath()
          g.moveTo(cx - bw, 0)
          g.lineTo(cx + bw, 0)
          g.lineTo(cx + bw * 2.2 - SLANT * W, H)
          g.lineTo(cx - bw * 2.2 - SLANT * W, H)
          g.fill()
        }
        g.filter = 'none'
        g.globalCompositeOperation = 'source-over'
      }
      ctx.globalCompositeOperation = 'lighter'
      ctx.lineCap = 'round'
      for (const s of far) streak(ctx, s, t, w, h, 1 * k, color)
      for (const s of mid) streak(ctx, s, t, w, h, 1.8 * k, color)
      // motas de luz quietas en el aire
      for (const m of motes) {
        const r = m.r * k * 3
        ctx.globalAlpha = 0.25 + 0.25 * Math.sin(ph * 2 + m.off)
        ctx.drawImage(GF.fx.glow(pal.at(0.9), 0.15), m.x * w - r, m.y * h - r, r * 2, r * 2)
      }
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
      // cerca de la cámara: gruesas y fuera de foco
      GF.fx.soft(ctx, w, h, 6, (g, W, H) => {
        g.globalCompositeOperation = 'lighter'
        g.lineCap = 'round'
        for (const s of near) streak(g, s, t, W, H, s.wd * (H / 180), color)
      }, 0.8)
      GF.fx.bloom(ctx, w, h, 0.5, 0.02)
      GF.fx.vignette(ctx, w, h, 0.6, 0.25)
      GF.countdown(ctx, w, h, t, o, {
        font: 'Cambria, "Palatino Linotype", Georgia, serif',
        size: 0.29,
        y: 0.45,
        fill: (c, x0, y0, x1, y1) => {
          const g = c.createLinearGradient(0, y0, 0, y1)
          g.addColorStop(0, pal.shade(1, 1.2))
          g.addColorStop(1, pal.at(0.82))
          return g
        },
        glow: pal.at(0.75, 0.35),
        glowBlur: 0.12,
        capFont: 'Gabriola, "Segoe Script", "Palatino Linotype", serif',
        capSize: 0.22,
        capColor: pal.shade(1, 1.1, 0.95),
        capPos: 'below',
        capGap: 0.0,
        capDrop: 0.15
      })
      GF.fx.grain(ctx, w, h, t, 0.07)
    }
  })
})()
