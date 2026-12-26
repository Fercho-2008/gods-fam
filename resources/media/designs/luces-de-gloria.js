/* GOD'S FAM MEDIA · Luces de gloria — partículas de luz que suben despacio. Vuelta completa cada 15 s. */
'use strict'
;(function () {
  const PERIOD = 15
  const rnd = GF.rand(7331)
  const parts = Array.from({ length: 70 }, () => ({
    x: rnd(), y: rnd(), r: 0.004 + rnd() * rnd() * 0.03, laps: 1 + Math.floor(rnd() * 2), sway: 0.008 + rnd() * 0.02,
    off: rnd() * Math.PI * 2, tw: 1 + Math.floor(rnd() * 3), depth: rnd()
  }))
  const sprites = new Map()
  function sprite(color) {
    let s = sprites.get(color)
    if (s) return s
    s = new OffscreenCanvas(128, 128)
    const g = s.getContext('2d')
    const rg = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    rg.addColorStop(0, color)
    rg.addColorStop(0.25, color)
    rg.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = rg
    g.fillRect(0, 0, 128, 128)
    if (sprites.size > 40) sprites.clear()
    sprites.set(color, s)
    return s
  }
  GF.design({
    id: 'luces-de-gloria',
    tab: 'moviles',
    name: 'Luces de gloria',
    desc: 'Partículas de luz que suben despacio sobre un fondo profundo. Para adoración tranquila.',
    period: PERIOD,
    stillAt: 4,
    palettes: [
      { name: 'Dorado', stops: ['#120801', '#5e330a', '#ffd27a'] },
      { name: 'Carmesí', stops: ['#140202', '#6e0b0b', '#ff8f73'] },
      { name: 'Azul noche', stops: ['#030817', '#123a7a', '#a8ccff'] },
      { name: 'Atardecer', stops: ['#10051c', '#7a1f5c', '#ff9a52', '#ffe0a3'] },
      { name: 'Esmeralda', stops: ['#020d08', '#0d5c3c', '#9cf0c8'] }
    ],
    draw(ctx, w, h, t, pal) {
      const ph = GF.phase(t, PERIOD)
      const bg = ctx.createLinearGradient(0, 0, 0, h)
      bg.addColorStop(0, pal.at(0))
      bg.addColorStop(0.65, pal.at(0.35))
      bg.addColorStop(1, pal.at(0.55))
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, w, h)
      // resplandor que respira
      const glow = ctx.createRadialGradient(w * 0.5, h * 1.05, 0, w * 0.5, h * 1.05, h * (0.95 + 0.05 * Math.sin(ph)))
      glow.addColorStop(0, pal.at(0.9, 0.38))
      glow.addColorStop(1, pal.at(0.9, 0))
      ctx.fillStyle = glow
      ctx.fillRect(0, 0, w, h)
      ctx.globalCompositeOperation = 'lighter'
      const m = Math.min(w, h)
      for (const p of parts) {
        const y = (((p.y - (p.laps * t) / PERIOD) % 1) + 1) % 1
        const x = p.x + Math.sin(ph * p.laps + p.off) * p.sway
        const a = (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(ph * p.tw + p.off))) * (0.4 + 0.6 * p.depth) * Math.min(1, y * 4)
        const r = p.r * m * (0.6 + p.depth)
        ctx.globalAlpha = a
        ctx.drawImage(sprite(pal.at(0.75 + Math.round(p.depth * 3) / 12)), x * w - r * 2, y * h * 1.1 - r * 2 - h * 0.05, r * 4, r * 4)
      }
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
      // viñeta suave
      const v = ctx.createRadialGradient(w / 2, h / 2, m * 0.35, w / 2, h / 2, Math.hypot(w, h) * 0.6)
      v.addColorStop(0, 'rgba(0,0,0,0)')
      v.addColorStop(1, 'rgba(0,0,0,0.45)')
      ctx.fillStyle = v
      ctx.fillRect(0, 0, w, h)
    }
  })
})()
