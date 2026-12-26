/* GOD'S FAM MEDIA · Cielo sereno — degradado amplio con un resplandor y nubes muy suaves (imagen fija). */
'use strict'
;(function () {
  const rnd = GF.rand(99)
  const clouds = Array.from({ length: 9 }, () => ({ x: rnd(), y: 0.35 + rnd() * 0.5, w: 0.25 + rnd() * 0.35, h: 0.04 + rnd() * 0.06, a: 0.06 + rnd() * 0.1 }))
  GF.design({
    id: 'cielo-sereno',
    tab: 'fijos',
    name: 'Cielo sereno',
    desc: 'Un cielo limpio con luz suave. Deja leer la letra sin distraer.',
    palettes: [
      { name: 'Mañana', stops: ['#1d3f7a', '#5d8fd6', '#cfe3ff'] },
      { name: 'Atardecer', stops: ['#2a1450', '#b2477a', '#ffb877'] },
      { name: 'Noche', stops: ['#03060f', '#0e1f45', '#3a5a9a'] },
      { name: 'Rosa', stops: ['#3b1d3f', '#c46a8a', '#ffe0d6'] },
      { name: 'Gris perla', stops: ['#2a2d33', '#6b7280', '#e8eaee'] }
    ],
    draw(ctx, w, h, _t, pal) {
      const bg = ctx.createLinearGradient(0, 0, 0, h)
      bg.addColorStop(0, pal.at(0))
      bg.addColorStop(0.6, pal.at(0.55))
      bg.addColorStop(1, pal.at(1))
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, w, h)
      const sun = ctx.createRadialGradient(w * 0.72, h * 0.78, 0, w * 0.72, h * 0.78, h * 0.9)
      sun.addColorStop(0, 'rgba(255,255,255,0.45)')
      sun.addColorStop(0.25, pal.at(1, 0.3))
      sun.addColorStop(1, pal.at(1, 0))
      ctx.fillStyle = sun
      ctx.fillRect(0, 0, w, h)
      for (const c of clouds) {
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
        g.addColorStop(0, `rgba(255,255,255,${c.a})`)
        g.addColorStop(1, 'rgba(255,255,255,0)')
        ctx.save()
        ctx.translate(c.x * w, c.y * h)
        ctx.scale(c.w * w, c.h * h)
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.arc(0, 0, 1, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }
    }
  })
})()
