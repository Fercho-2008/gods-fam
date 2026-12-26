/* GOD'S FAM MEDIA · Lluvia de luz — haces finos que cruzan en diagonal. Vuelta completa cada 15 s. */
'use strict'
;(function () {
  const PERIOD = 15
  const rnd = GF.rand(4242)
  const rays = Array.from({ length: 34 }, () => ({ s: rnd(), laps: 1 + Math.floor(rnd() * 3), len: 0.15 + rnd() * 0.35, wid: 0.6 + rnd() * 2.4, a: 0.25 + rnd() * 0.6 }))
  GF.design({
    id: 'lluvia-de-luz',
    tab: 'moviles',
    name: 'Lluvia de luz',
    desc: 'Haces de luz finos que caen en diagonal, con un brillo suave detrás. Para momentos de alabanza.',
    period: PERIOD,
    stillAt: 6,
    palettes: [
      { name: 'Violeta', stops: ['#07041a', '#3b1f8a', '#d9c8ff'] },
      { name: 'Oro', stops: ['#0e0802', '#6b4510', '#fff0c2'] },
      { name: 'Océano', stops: ['#020b14', '#0b4f6e', '#bdf4ff'] },
      { name: 'Aurora', stops: ['#03101a', '#1b6e74', '#8f5cff', '#ffd0f0'] },
      { name: 'Plata', stops: ['#08090b', '#3a3f48', '#f4f6fa'] }
    ],
    draw(ctx, w, h, t, pal) {
      const ph = GF.phase(t, PERIOD)
      const bg = ctx.createLinearGradient(0, 0, w, h)
      bg.addColorStop(0, pal.at(0.3))
      bg.addColorStop(1, pal.at(0))
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, w, h)
      const glow = ctx.createRadialGradient(w * 0.25, h * 0.1, 0, w * 0.25, h * 0.1, w * 0.8)
      glow.addColorStop(0, pal.at(0.7, 0.35 + 0.08 * Math.sin(ph)))
      glow.addColorStop(1, pal.at(0.7, 0))
      ctx.fillStyle = glow
      ctx.fillRect(0, 0, w, h)
      ctx.globalCompositeOperation = 'lighter'
      const ang = Math.PI * 0.32
      const dx = Math.cos(ang)
      const dy = Math.sin(ang)
      const span = w + h
      const k = Math.min(w, h) / 1080
      for (const r of rays) {
        const p = (r.s + (r.laps * t) / PERIOD) % 1
        const along = p * (span * 1.6) - span * 0.3
        const sx = r.s * span * 1.2 - h * 0.6 + along * dx * 0.15
        const x0 = sx + along * dx - h * 0.2
        const y0 = along * dy - h * 0.4
        const L = r.len * span
        const g = ctx.createLinearGradient(x0, y0, x0 + dx * L, y0 + dy * L)
        g.addColorStop(0, pal.at(1, 0))
        g.addColorStop(0.8, pal.at(0.95, r.a))
        g.addColorStop(1, pal.at(1, 0))
        ctx.strokeStyle = g
        ctx.lineWidth = r.wid * k * 2
        ctx.beginPath()
        ctx.moveTo(x0, y0)
        ctx.lineTo(x0 + dx * L, y0 + dy * L)
        ctx.stroke()
      }
      ctx.globalCompositeOperation = 'source-over'
    }
  })
})()
