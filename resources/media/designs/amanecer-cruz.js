/* GOD'S FAM MEDIA · Amanecer en la cruz — rayos detrás de una cruz sobre un monte (imagen fija). */
'use strict'
;(function () {
  GF.design({
    id: 'amanecer-cruz',
    tab: 'fijos',
    name: 'Amanecer en la cruz',
    desc: 'La silueta de la cruz sobre un monte, con la luz del amanecer detrás. Para Semana Santa y Santa Cena.',
    palettes: [
      { name: 'Alba', stops: ['#1a0c05', '#b5541f', '#ffd9a0'] },
      { name: 'Carmesí', stops: ['#140304', '#8a1414', '#ffb199'] },
      { name: 'Púrpura', stops: ['#0d0618', '#5a2a8a', '#f2c6ff'] },
      { name: 'Celeste', stops: ['#06122a', '#3d76c4', '#e6f3ff'] }
    ],
    draw(ctx, w, h, _t, pal) {
      const cx = w * 0.5
      const hy = h * 0.74
      const bg = ctx.createLinearGradient(0, 0, 0, hy)
      bg.addColorStop(0, pal.at(0.05))
      bg.addColorStop(0.7, pal.at(0.55))
      bg.addColorStop(1, pal.at(1))
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, w, h)
      // rayos
      ctx.save()
      ctx.translate(cx, hy - h * 0.12)
      ctx.globalCompositeOperation = 'lighter'
      const n = 22
      for (let i = 0; i < n; i++) {
        const a0 = Math.PI + (i / n) * Math.PI
        const a1 = a0 + (Math.PI / n) * 0.45
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 0.8)
        g.addColorStop(0, pal.at(1, 0.28))
        g.addColorStop(1, pal.at(1, 0))
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.arc(0, 0, w * 0.8, a0, a1)
        ctx.closePath()
        ctx.fill()
      }
      const sun = ctx.createRadialGradient(0, 0, 0, 0, 0, h * 0.45)
      sun.addColorStop(0, 'rgba(255,255,255,0.85)')
      sun.addColorStop(0.15, pal.at(1, 0.7))
      sun.addColorStop(1, pal.at(1, 0))
      ctx.fillStyle = sun
      ctx.fillRect(-w, -h, w * 2, h * 2)
      ctx.restore()
      // monte y cruz en silueta
      const dark = pal.shade(0, 0.55)
      ctx.fillStyle = dark
      ctx.beginPath()
      ctx.moveTo(0, h)
      ctx.lineTo(0, hy + h * 0.06)
      ctx.bezierCurveTo(w * 0.3, hy + h * 0.02, w * 0.4, hy - h * 0.03, cx, hy - h * 0.035)
      ctx.bezierCurveTo(w * 0.6, hy - h * 0.03, w * 0.7, hy + h * 0.03, w, hy + h * 0.07)
      ctx.lineTo(w, h)
      ctx.closePath()
      ctx.fill()
      const s = h / 1080
      ctx.fillRect(cx - 9 * s, hy - h * 0.035 - 330 * s, 18 * s, 335 * s)
      ctx.fillRect(cx - 95 * s, hy - h * 0.035 - 255 * s, 190 * s, 17 * s)
    }
  })
})()
