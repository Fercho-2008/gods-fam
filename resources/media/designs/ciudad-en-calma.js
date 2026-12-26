/* GOD'S FAM MEDIA · Ciudad en calma — temporizador: una ciudad de noche vista fuera de foco a través de la nieve.
 * Tres distancias de luces (lejos pequeñas, cerca círculos grandes y suaves), ciudad desenfocada, nieve con
 * profundidad, resplandor y grano de película. */
'use strict'
;(function () {
  const PERIOD = 24
  const rnd = GF.rand(48151)
  const mk = (n, f) => Array.from({ length: n }, f)
  const lightsFar = mk(140, () => ({ x: rnd(), y: 0.55 + rnd() * rnd() * 0.42, r: 0.003 + rnd() * 0.005, c: rnd(), off: rnd() * 6.3, tw: 1 + Math.floor(rnd() * 4) }))
  const lightsMid = mk(36, () => ({ x: rnd(), y: 0.45 + rnd() * 0.5, r: 0.018 + rnd() * 0.03, c: rnd(), off: rnd() * 6.3, drift: (rnd() - 0.5) * 0.02, tw: 1 + Math.floor(rnd() * 2) }))
  const lightsNear = mk(9, () => ({ x: rnd(), y: 0.2 + rnd() * 0.8, r: 0.07 + rnd() * 0.07, c: rnd(), off: rnd() * 6.3, drift: (rnd() - 0.5) * 0.04 }))
  const towers = []
  for (let x = -0.02; x < 1.02; ) {
    const wd = 0.02 + rnd() * 0.05
    towers.push({ x, w: wd, h: 0.1 + rnd() * rnd() * 0.36, seed: Math.floor(rnd() * 99999), spire: rnd() > 0.85 })
    x += wd + rnd() * 0.006
  }
  const snowFar = mk(160, () => ({ x: rnd(), y: rnd(), r: 0.5 + rnd(), sway: 0.004 + rnd() * 0.01, off: rnd() * 6.3 }))
  const snowNear = mk(22, () => ({ x: rnd(), y: rnd(), r: 0.006 + rnd() * 0.012, laps: 2 + Math.floor(rnd() * 2), sway: 0.01 + rnd() * 0.03, off: rnd() * 6.3 }))
  const wrap = (v) => ((v % 1) + 1) % 1
  // color de cada luz: la mayoría del tono cálido de la paleta, algunas frías (como farolas y pantallas)
  const tone = (pal, c) => (c < 0.72 ? pal.at(0.62 + Math.round(c * 4) / 16) : c < 0.9 ? pal.at(0.97) : 'rgb(170,200,255)')

  GF.design({
    id: 'ciudad-en-calma',
    tab: 'temporizadores',
    name: 'Ciudad en calma',
    desc: 'Una ciudad de noche fuera de foco, vista a través de la nieve. Elegante y tranquilo.',
    period: PERIOD,
    stillAt: 5.5,
    palettes: [
      { name: 'Noche ámbar', stops: ['#02040b', '#132138', '#ffa766', '#ffdcbc'] },
      { name: 'Violeta', stops: ['#05020c', '#24123f', '#ff7fb0', '#ffd8ea'] },
      { name: 'Azul hielo', stops: ['#01050d', '#0d2742', '#7cc8ff', '#e6f6ff'] },
      { name: 'Dorado', stops: ['#040302', '#251d10', '#ffc65c', '#fff0cc'] }
    ],
    draw(ctx, w, h, t, pal, o) {
      const ph = GF.phase(t, PERIOD)
      const k = h / 1080
      // cielo y ciudad desenfocada (se dibujan una vez)
      ctx.drawImage(
        GF.fx.once('ciudad-bg|' + pal.stops.join(), w, h, (g, W, H) => {
          const bg = g.createLinearGradient(0, 0, 0, H)
          bg.addColorStop(0, pal.at(0))
          bg.addColorStop(0.75, pal.at(0.24))
          bg.addColorStop(1, pal.at(0.3))
          g.fillStyle = bg
          g.fillRect(0, 0, W, H)
          // brillo de la ciudad en el cielo
          const sky = g.createRadialGradient(W / 2, H * 1.1, 0, W / 2, H * 1.1, H * 0.9)
          sky.addColorStop(0, pal.at(0.6, 0.35))
          sky.addColorStop(1, pal.at(0.6, 0))
          g.fillStyle = sky
          g.fillRect(0, 0, W, H)
          // edificios con ventanas, luego todo desenfocado
          const city = new OffscreenCanvas(W, H)
          const c = city.getContext('2d')
          const base = H * 1.01
          for (const tw of towers) {
            const x = tw.x * W
            const ww = tw.w * W
            const th = tw.h * H
            c.fillStyle = pal.shade(0.22, 0.5)
            c.fillRect(x, base - th, ww, th)
            if (tw.spire) c.fillRect(x + ww * 0.45, base - th - H * 0.05, ww * 0.1, H * 0.05)
            const r = GF.rand(tw.seed)
            for (let wy = base - th + H * 0.012; wy < base - H * 0.01; wy += H * 0.02)
              for (let wx = x + ww * 0.12; wx < x + ww * 0.86; wx += ww * 0.19) {
                const v = r()
                if (v > 0.55) {
                  c.fillStyle = v > 0.93 ? 'rgba(190,215,255,0.8)' : pal.at(0.7 + v * 0.25, 0.75)
                  c.fillRect(wx, wy, ww * 0.1, H * 0.009)
                }
              }
          }
          g.filter = `blur(${Math.max(1.5, H * 0.006)}px)`
          g.drawImage(city, 0, 0)
          g.filter = 'none'
        }),
        0,
        0,
        w,
        h
      )
      ctx.globalCompositeOperation = 'lighter'
      // luces lejanas: pequeñas, titilan
      for (const l of lightsFar) {
        const r = l.r * h * 1.6
        ctx.globalAlpha = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(ph * l.tw + l.off))
        ctx.drawImage(GF.fx.glow(tone(pal, l.c), 0.1), l.x * w - r, l.y * h - r, r * 2, r * 2)
      }
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
      // luces a media distancia: círculos suaves
      ctx.globalCompositeOperation = 'lighter'
      {
        const g = ctx
        const W = w
        const H = h
        for (const l of lightsMid) {
          const x = (l.x + Math.sin(ph + l.off) * l.drift) * W
          const r = l.r * H
          g.globalAlpha = 0.28 + 0.14 * Math.sin(ph * l.tw + l.off)
          g.drawImage(GF.fx.bokeh(tone(pal, l.c), 3), x - r, l.y * H - r, r * 2, r * 2)
        }
        // luces muy cerca: grandes y muy suaves
        for (const l of lightsNear) {
          const x = (l.x + Math.sin(ph + l.off) * l.drift) * W
          const r = l.r * H
          g.globalAlpha = 0.2
          g.drawImage(GF.fx.bokeh(tone(pal, l.c), 12), x - r, l.y * H - r, r * 2, r * 2)
        }
      }
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
      // nieve lejana (nítida y lenta)
      ctx.fillStyle = 'rgb(255,255,255)'
      for (const s of snowFar) {
        const y = wrap(s.y + t / PERIOD)
        const x = (s.x + Math.sin(ph + s.off) * s.sway) * w
        ctx.globalAlpha = 0.35 + 0.3 * s.r
        ctx.beginPath()
        ctx.arc(x, y * h, s.r * k * 2, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1
      // copos cerca de la cámara (desenfocados y rápidos)
      ctx.globalCompositeOperation = 'screen'
      {
        const g = ctx
        const W = w
        const H = h
        for (const s of snowNear) {
          const y = wrap(s.y + (s.laps * t) / PERIOD) * 1.2 - 0.1
          const x = (s.x + Math.sin(ph * s.laps + s.off) * s.sway) * W
          const r = s.r * H
          g.globalAlpha = 0.35
          g.drawImage(GF.fx.bokeh('rgb(235,240,255)', 10), x - r, y * H - r, r * 2, r * 2)
        }
      }
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
      GF.fx.bloom(ctx, w, h, 0.45, 0.018)
      GF.fx.vignette(ctx, w, h, 0.5, 0.3)
      GF.countdown(ctx, w, h, t, o, {
        font: '"Palatino Linotype", "Book Antiqua", Georgia, serif',
        size: 0.27,
        y: 0.44,
        fill: (c, x0, y0, x1, y1) => {
          const g = c.createLinearGradient(0, y0, 0, y1)
          g.addColorStop(0, pal.shade(0.95, 1.25))
          g.addColorStop(1, pal.shade(0.85, 1.05))
          return g
        },
        glow: pal.at(0.7, 0.28),
        glowBlur: 0.1,
        capFont: '"Segoe UI", Arial, sans-serif',
        capWeight: 600,
        capSize: 0.075,
        capUpper: true,
        capSpacing: 0.62,
        capColor: 'rgba(255,255,255,0.9)',
        capPos: 'below',
        capGap: 0.1
      })
      GF.fx.grain(ctx, w, h, t, 0.06)
    }
  })
})()
