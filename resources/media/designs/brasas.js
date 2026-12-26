/* GOD'S FAM MEDIA · Brasas — temporizador: chispas a tres distancias (lejos nítidas, cerca fuera de foco) que suben
 * de un fuego, humo cálido, resplandor de cámara y grano de película. Cifras de metal pulido. */
'use strict'
;(function () {
  const PERIOD = 20
  const rnd = GF.rand(90210)
  const mk = (n, f) => Array.from({ length: n }, f)
  // lejos: muchas, pequeñas y lentas · medio: chispas con estela · cerca: grandes, desenfocadas
  const far = mk(160, () => ({ x: rnd(), y: rnd(), r: 0.6 + rnd() * 1.4, laps: 1, sway: 0.004 + rnd() * 0.01, off: rnd() * 6.3, fl: 2 + Math.floor(rnd() * 6) }))
  const mid = mk(70, () => ({ x: rnd(), y: rnd(), r: 1.4 + rnd() * 2.6, laps: 1 + Math.floor(rnd() * 3), sway: 0.01 + rnd() * 0.03, off: rnd() * 6.3, fl: 3 + Math.floor(rnd() * 6), len: 6 + rnd() * 18 }))
  const near = mk(14, () => ({ x: rnd(), y: rnd(), r: 0.025 + rnd() * 0.05, laps: 1 + Math.floor(rnd() * 2), sway: 0.02 + rnd() * 0.05, off: rnd() * 6.3 }))
  const smoke = mk(10, () => ({ x: rnd(), y: rnd(), r: 0.25 + rnd() * 0.3, off: rnd() * 6.3 }))
  const wrap = (v) => ((v % 1) + 1) % 1

  GF.design({
    id: 'brasas',
    tab: 'temporizadores',
    name: 'Brasas',
    desc: 'Chispas que suben de un fuego, a distintas distancias y fuera de foco como en una película. Cifras de metal pulido.',
    period: PERIOD,
    stillAt: 3.5,
    palettes: [
      { name: 'Fuego', stops: ['#070201', '#4a1604', '#ff8a2b', '#ffe6bf'] },
      { name: 'Carmesí', stops: ['#080103', '#4d0712', '#ff4d3d', '#ffd9cf'] },
      { name: 'Oro blanco', stops: ['#060504', '#3b2d18', '#e8c27a', '#fffaf0'] },
      { name: 'Brasa azul', stops: ['#01030a', '#0c2552', '#4ea8ff', '#e6f4ff'] }
    ],
    draw(ctx, w, h, t, pal, o) {
      const ph = GF.phase(t, PERIOD)
      const k = h / 1080
      // fondo fijo: degradado, fuego al pie y una neblina (se dibuja una vez)
      ctx.drawImage(
        GF.fx.once('brasas-bg|' + pal.stops.join(), w, h, (g, W, H) => {
          const bg = g.createLinearGradient(0, 0, 0, H)
          bg.addColorStop(0, pal.at(0))
          bg.addColorStop(0.55, pal.at(0.16))
          bg.addColorStop(1, pal.at(0.36))
          g.fillStyle = bg
          g.fillRect(0, 0, W, H)
          const fire = g.createRadialGradient(W / 2, H * 1.15, 0, W / 2, H * 1.15, H * 0.95)
          fire.addColorStop(0, pal.at(0.85, 0.9))
          fire.addColorStop(0.35, pal.at(0.66, 0.45))
          fire.addColorStop(1, pal.at(0.5, 0))
          g.fillStyle = fire
          g.fillRect(0, 0, W, H)
          const side = (x) => {
            const s = g.createRadialGradient(x, H * 1.05, 0, x, H * 1.05, H * 0.55)
            s.addColorStop(0, pal.at(0.7, 0.35))
            s.addColorStop(1, pal.at(0.7, 0))
            g.fillStyle = s
            g.fillRect(0, 0, W, H)
          }
          side(W * 0.18)
          side(W * 0.84)
        }),
        0,
        0,
        w,
        h
      )
      // el fuego respira
      ctx.globalAlpha = 0.25 + 0.15 * Math.sin(ph * 3) + 0.1 * Math.sin(ph * 7 + 1)
      const br = ctx.createRadialGradient(w / 2, h * 1.1, 0, w / 2, h * 1.1, h * 0.7)
      br.addColorStop(0, pal.at(0.9, 0.8))
      br.addColorStop(1, pal.at(0.7, 0))
      ctx.fillStyle = br
      ctx.fillRect(0, 0, w, h)
      ctx.globalAlpha = 1
      // humo cálido (capa muy desenfocada)
      ctx.globalCompositeOperation = 'screen'
      for (const s of smoke) {
        const y = wrap(s.y - t / PERIOD) * 1.4 - 0.2
        const x = (s.x + Math.sin(ph + s.off) * 0.06) * w
        const r = s.r * w
        const rg = ctx.createRadialGradient(x, y * h, 0, x, y * h, r)
        rg.addColorStop(0, pal.at(0.62, 0.13 * Math.max(0, Math.min(1, (1 - y) * 1.5))))
        rg.addColorStop(1, pal.at(0.62, 0))
        ctx.fillStyle = rg
        ctx.fillRect(x - r, y * h - r, r * 2, r * 2)
      }
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalCompositeOperation = 'lighter'
      // lejos
      for (const p of far) {
        const y = wrap(p.y - t / PERIOD)
        const x = (p.x + Math.sin(ph + p.off + y * 5) * p.sway) * w
        const a = (0.3 + 0.7 * (0.5 + 0.5 * Math.sin(ph * p.fl + p.off))) * Math.min(1, (1 - y) * 2.5) * Math.min(1, y * 6) * 0.7
        const r = p.r * k * 3
        ctx.globalAlpha = a
        ctx.drawImage(GF.fx.glow(pal.at(0.78), 0.2), x - r, y * h - r, r * 2, r * 2)
      }
      // medio: chispas con estela (movimiento de cámara)
      for (const p of mid) {
        const u = p.y - (p.laps * t) / PERIOD
        const y = wrap(u)
        const sw = Math.sin(ph * p.laps + p.off + y * 6) * p.sway
        const x = (p.x + sw) * w
        // dirección del movimiento: sube y se mece
        const dx = Math.cos(ph * p.laps + p.off + y * 6) * p.sway * w * 6
        const dy = -h
        const ang = Math.atan2(dy, dx)
        const flick = 0.5 + 0.5 * Math.sin(ph * p.fl + p.off)
        const a = (0.35 + 0.65 * flick) * Math.min(1, (1 - y) * 2.2) * Math.min(1, y * 5)
        const r = p.r * k * 2.2
        const len = r * (2 + p.len * p.laps * 0.35)
        ctx.save()
        ctx.translate(x, y * h)
        ctx.rotate(ang + Math.PI / 2)
        ctx.globalAlpha = a
        ctx.drawImage(GF.fx.glow(pal.at(0.8 + Math.round(flick * 3) / 20), 0.12), -r, -r, r * 2, len)
        ctx.restore()
      }
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
      // cerca: brasas grandes fuera de foco
      ctx.globalCompositeOperation = 'lighter'
      for (const p of near) {
        const y = wrap(p.y - (p.laps * t) / PERIOD) * 1.2 - 0.1
        const x = (p.x + Math.sin(ph * p.laps + p.off) * p.sway) * w
        const r = p.r * h * 1.2
        ctx.globalAlpha = 0.4 * Math.min(1, (1 - y) * 2) * Math.min(1, (y + 0.1) * 4)
        ctx.drawImage(GF.fx.bokeh(pal.at(0.8), 9), x - r, y * h - r, r * 2, r * 2)
      }
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
      GF.fx.bloom(ctx, w, h, 0.55, 0.02)
      GF.fx.vignette(ctx, w, h, 0.62, 0.28)
      GF.countdown(ctx, w, h, t, o, {
        font: '"Palatino Linotype", "Book Antiqua", Palatino, Georgia, serif',
        size: 0.3,
        y: 0.49,
        fill: (c, x0, y0, x1, y1) => {
          const g = c.createLinearGradient(0, y0, 0, y1)
          g.addColorStop(0, pal.shade(1, 1.35))
          g.addColorStop(0.45, pal.at(0.98))
          g.addColorStop(0.5, pal.shade(0.85, 0.72))
          g.addColorStop(0.62, pal.shade(0.95, 0.95))
          g.addColorStop(1, pal.shade(1, 1.15))
          return g
        },
        glow: pal.at(0.78, 0.45),
        glowBlur: 0.16,
        capFont: '"Palatino Linotype", Georgia, serif',
        capSize: 0.12,
        capUpper: true,
        capSpacing: 0.45,
        capColor: pal.shade(1, 1.15, 0.9),
        capPos: 'above',
        capGap: 0.14
      })
      GF.fx.grain(ctx, w, h, t, 0.07)
    }
  })
})()
