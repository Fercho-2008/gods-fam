/* GOD'S FAM MEDIA · Papel — vídeo de bienvenida: frases grandes en bloque, iconos planos con desgaste de imprenta y
 * colores lisos con textura de papel que cambian con transiciones (franja, iris, barras). Sin música (decisión del
 * usuario). El texto de cada escena se puede cambiar en la galería. */
'use strict'
;(function () {
  const K = GF.kin
  const E = K.ease
  const P = K.prog
  const TR = 0.62 // transición entre escenas (s)
  const OUT = 0.5 // salida del texto antes de la transición
  const FADE = 0.8 // fundido final

  const SCRIPTS = [
    {
      id: 'bienvenida',
      name: 'Bienvenida',
      scenes: [
        { text: 'Bienvenidos / a casa', layout: 'stack', bg: 0 },
        { text: 'Aquí hay un lugar para ti', layout: 'side', icon: 'pin', bg: 2 },
        { text: 'Ven tal como estás', layout: 'inside', icon: 'heart', bg: 1 },
        { text: 'Dios tiene algo para ti hoy', layout: 'ring', bg: 0 },
        { text: 'Somos una familia', layout: 'words', bg: 2 },
        { text: 'Iglesia Maranatha', cap: 'Te damos la bienvenida', layout: 'final', icon: 'house', bg: 1 }
      ]
    },
    {
      id: 'empezar',
      name: 'Antes de empezar',
      scenes: [
        { text: 'Estamos a punto de empezar', layout: 'side', icon: 'clock', bg: 0 },
        { text: 'Busca tu sitio', layout: 'side', icon: 'chair', bg: 1, flip: true },
        { text: 'Silencia tu móvil', layout: 'side', icon: 'phone', bg: 2 },
        { text: 'Prepara tu corazón', layout: 'inside', icon: 'heart', bg: 0 },
        { text: 'Vamos a adorar juntos', layout: 'words', bg: 1 },
        { text: 'Iglesia Maranatha', cap: 'El culto empieza ahora', layout: 'final', icon: 'cross', bg: 2 }
      ]
    }
  ]
  const WIPES = ['slab', 'iris', 'slab', 'bars']
  const wordsOf = (s) => String(s.text || '').split(/[\s/]+/).filter(Boolean)
  function durOf(s) {
    const n = wordsOf(s).length
    if (s.layout === 'words') return 1.5 + Math.max(1, n) * 0.62
    if (s.layout === 'final') return 5.2
    return K.clamp(2.9 + n * 0.3, 3.6, 5.6)
  }
  function plan(opts) {
    const scenes = opts && opts.scenes && opts.scenes.length ? opts.scenes : SCRIPTS[0].scenes
    let T = 0
    return scenes.map((s) => {
      const D = durOf(s)
      const r = { ...s, T, D }
      T += D
      return r
    })
  }
  const lengthOf = (opts) => {
    const p = plan(opts)
    const last = p[p.length - 1]
    return last.T + last.D
  }

  // salida común: el contenido se va antes de la transición
  const outK = (s, lt, delay = 0) => E.inExpo(P(lt, s.D - OUT + delay, OUT * 0.8))
  const popIn = (lt, at) => E.outBack(P(lt, at, 0.75), 2.1)
  const popOut = (s, lt) => E.inBack(P(lt, s.D - OUT, OUT * 0.75), 2)

  /** Bloque de texto: cada línea entra escalonada; la última con letras que se cierran. */
  function block(ctx, L, x, y0, align, colors, lt, s, at) {
    L.lines.forEach((ln, j) => {
      const a = at + j * 0.085
      const inK = E.outExpo(P(lt, a, 0.85))
      const sp = ln.hero ? (1 - E.outExpo(P(lt, a, 1.5))) * ln.size * 0.2 : 0
      K.line(ctx, ln, x, y0, align, ln.hero ? colors.accent : colors.main, inK, outK(s, lt, j * 0.04), sp)
    })
  }
  /** Raya bajo la última línea: crece hacia la derecha y se va por la derecha. */
  function underline(ctx, L, x, y0, align, color, lt, s, at) {
    const ln = L.lines[L.lines.length - 1]
    const a = E.outExpo(P(lt, at, 0.8))
    const b = E.inExpo(P(lt, s.D - OUT, OUT * 0.7))
    if (a <= b) return
    const left = align === 'center' ? x - ln.w / 2 : x
    const th = Math.max(3, ln.cap * 0.075)
    ctx.fillStyle = color
    ctx.fillRect(left + ln.w * b, y0 + ln.top + ln.cap + ln.cap * 0.2, ln.w * (a - b), th)
  }

  const LAYOUT = {
    stack(ctx, w, h, s, lt, R) {
      const L = K.lockup(ctx, s.text, { width: w * 0.8, maxSize: h * 0.42, maxHeight: h * 0.68, maxChars: 10 })
      const y0 = h / 2 - L.height / 2 - h * 0.02
      block(ctx, L, w / 2, y0, 'center', R, lt, s, 0.3)
      underline(ctx, L, w / 2, y0, 'center', R.main, lt, s, 0.85)
    },
    side(ctx, w, h, s, lt, R) {
      const flip = !!s.flip
      const ic = h * 0.58
      const icx = flip ? w * 0.73 : w * 0.27
      const bob = Math.sin(lt * 2.1) * h * 0.007
      const a = P(lt, 0.18, 0.75)
      const sc = popIn(lt, 0.18) * (1 - popOut(s, lt))
      K.drawIcon(ctx, s.icon, R.accent, ic, icx, h * 0.5 + bob, sc, (1 - E.outExpo(a)) * (flip ? 0.4 : -0.4), lt)
      const L = K.lockup(ctx, s.text, { width: w * 0.42, maxSize: h * 0.3, maxHeight: h * 0.66, maxChars: 8, ratio: 3 })
      const x = flip ? w * 0.09 : w * 0.5
      const y0 = h / 2 - L.height / 2
      block(ctx, L, x, y0, 'left', R, lt, s, 0.42)
      underline(ctx, L, x, y0, 'left', R.main, lt, s, 0.95)
    },
    inside(ctx, w, h, s, lt, R, cols) {
      const ic = h * 0.96
      const cx = w / 2
      const cy = h * 0.53
      const iconColor = R.main
      const sc = popIn(lt, 0.15) * (1 - popOut(s, lt))
      const breath = 1 + Math.sin(lt * 2.6) * 0.012
      K.drawIcon(ctx, s.icon, iconColor, ic, cx, cy, sc * breath, (1 - E.outExpo(P(lt, 0.15, 0.8))) * -0.25, lt, 0.12)
      const inner = K.iconInner[s.icon] || { cx: 50, cy: 50, w: 56, h: 50 }
      const TR2 = K.roles(cols, iconColor)
      const L = K.lockup(ctx, s.text, { width: (ic * inner.w) / 100, maxSize: h * 0.26, maxHeight: (ic * inner.h) / 100, maxChars: 7, ratio: 3 })
      const ty = cy + ((inner.cy - 50) / 100) * ic - L.height / 2
      block(ctx, L, cx, ty, 'center', TR2, lt, s, 0.45)
    },
    ring(ctx, w, h, s, lt, R) {
      const r = h * 0.43
      const lw = h * 0.085
      const a = E.outExpo(P(lt, 0.12, 1.25))
      const b = E.inExpo(P(lt, s.D - OUT, OUT * 0.8))
      if (a > b) {
        const start = -Math.PI / 2 + lt * 0.25
        ctx.strokeStyle = R.main
        ctx.lineWidth = lw
        ctx.lineCap = 'butt'
        ctx.beginPath()
        ctx.arc(w / 2, h / 2, r, start + Math.PI * 2 * b, start + Math.PI * 2 * a)
        ctx.stroke()
        // aro fino de fuera que va al revés: da profundidad
        ctx.globalAlpha = 0.5
        ctx.lineWidth = Math.max(2, h * 0.006)
        ctx.beginPath()
        ctx.arc(w / 2, h / 2, r + lw * 0.95, -Math.PI / 2 - lt * 0.4, -Math.PI / 2 - lt * 0.4 - Math.PI * 2 * E.outExpo(P(lt, 0.4, 1.4)) * (1 - b), true)
        ctx.stroke()
        ctx.globalAlpha = 1
      }
      const L = K.lockup(ctx, s.text, { width: r * 1.42, maxSize: h * 0.24, maxHeight: r * 1.25, maxChars: 10, ratio: 3 })
      block(ctx, L, w / 2, h / 2 - L.height / 2, 'center', R, lt, s, 0.4)
    },
    words(ctx, w, h, s, lt, R, cols, bgOf) {
      const words = wordsOf(s).map((x) => x.toUpperCase())
      const n = Math.max(1, words.length)
      const slot = 0.62
      const start = 0.28
      if (lt < start) return
      const j = Math.min(n - 1, Math.floor((lt - start) / slot))
      const bg = bgOf(j)
      // cada palabra cambia el fondo de golpe (el corte es parte del ritmo)
      ctx.fillStyle = bg
      ctx.fillRect(-w, -h, w * 3, h * 3)
      K.light(ctx, w, h)
      const C = K.roles(cols, bg)
      const last = j === n - 1
      const lw = lt - (start + j * slot)
      ctx.save()
      ctx.font = `900 100px ${K.FONT}`
      const w100 = Math.max(1, ctx.measureText(words[j]).width)
      ctx.restore()
      const size = Math.min((w * 0.8 * 100) / w100, (h * 0.36) / 0.71)
      const L = { text: words[j], size, cap: size * 0.71, top: 0, w: (size * w100) / 100 }
      const punch = 1 + 0.28 * (1 - E.outExpo(P(lw, 0, 0.55)))
      ctx.save()
      ctx.translate(w / 2, h / 2)
      ctx.scale(punch, punch)
      ctx.translate(-w / 2, -h / 2)
      const sp = last ? (1 - E.outExpo(P(lw, 0, 1.3))) * size * 0.16 : 0
      K.line(ctx, L, w / 2, h / 2 - L.cap / 2, 'center', last ? C.accent : C.main, E.outExpo(P(lw, 0, 0.32)), last ? outK(s, lt) : 0, sp)
      ctx.restore()
    },
    final(ctx, w, h, s, lt, R) {
      const L = K.lockup(ctx, s.text, { width: w * 0.7, maxSize: h * 0.3, maxHeight: h * 0.42, ratio: 1.8 })
      const ic = h * 0.2
      const total = ic + h * 0.05 + L.height
      const top = h / 2 - total / 2 - h * 0.02
      K.drawIcon(ctx, s.icon, R.accent, ic, w / 2, top + ic / 2, popIn(lt, 0.2), (1 - E.outExpo(P(lt, 0.2, 0.8))) * 0.5, lt, 0.12)
      const y0 = top + ic + h * 0.05
      block(ctx, L, w / 2, y0, 'center', R, lt, { D: 1e9 }, 0.45)
      if (s.cap) {
        const k = E.outExpo(P(lt, 1.1, 1.6))
        const cs = h * 0.044
        ctx.save()
        ctx.globalAlpha = k
        ctx.font = `700 ${cs}px ${K.FONT}`
        ctx.textAlign = 'center'
        if ('letterSpacing' in ctx) ctx.letterSpacing = `${(cs * (0.32 + (1 - k) * 0.5)).toFixed(1)}px`
        ctx.fillStyle = R.main
        ctx.fillText(String(s.cap).toUpperCase(), w / 2 + cs * 0.16, y0 + L.height + cs * 2.4)
        ctx.restore()
      }
    }
  }

  function scene(ctx, w, h, s, idx, lt, cols) {
    const bgOf = (k) => cols[(s.bg + (k || 0)) % 3]
    const bg = bgOf(0)
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, w, h)
    K.light(ctx, w, h)
    const R = K.roles(cols, bg)
    // cámara: acercamiento lento durante la escena
    const z = 1 + 0.04 * K.clamp(lt / s.D)
    ctx.save()
    ctx.translate(w / 2, h / 2)
    ctx.scale(z, z)
    ctx.translate(-w / 2, -h / 2)
    ;(LAYOUT[s.layout] || LAYOUT.stack)(ctx, w, h, s, lt, R, cols, bgOf)
    ctx.restore()
  }
  /** Color de la franja de la transición: uno que no sea ninguno de los dos fondos. */
  function bandFor(cols, a, b) {
    return [cols[3], cols[0], cols[1], cols[2]].find((c) => c !== a && c !== b) || cols[3]
  }

  GF.design({
    id: 'papel',
    tab: 'videos',
    name: 'Papel',
    desc: 'Frases grandes que entran por bloques, iconos planos con desgaste de imprenta y colores con textura de papel. Moderno, alegre y con mucho ritmo.',
    stillAt: 10.4,
    scripts: SCRIPTS,
    length: lengthOf,
    palettes: [
      { name: 'Cielo y miel', stops: ['#3f86e0', '#f0b429', '#141414', '#fff8ec'] },
      { name: 'Coral', stops: ['#ff5a4e', '#ffe1c9', '#1d1420', '#ffffff'] },
      { name: 'Menta', stops: ['#20b38f', '#f4f1e6', '#10241f', '#ffffff'] },
      { name: 'Uva', stops: ['#6a3de8', '#ff8cc6', '#150d26', '#ffffff'] },
      { name: 'Tierra', stops: ['#d4623a', '#efe0c2', '#2a1a12', '#fffaf0'] },
      { name: 'Noche dorada', stops: ['#1c2541', '#e9c46a', '#0b0f1c', '#f7f4ea'] }
    ],
    draw(ctx, w, h, t, pal, opts) {
      const cols = K.colors(pal.stops)
      const sc = plan(opts)
      const total = sc[sc.length - 1].T + sc[sc.length - 1].D
      t = K.clamp(t, 0, total - 1e-4)
      let i = sc.findIndex((s) => t < s.T + s.D)
      if (i < 0) i = sc.length - 1
      const s = sc[i]
      const lt = t - s.T
      if (lt < TR) {
        const prevBg = i > 0 ? cols[sc[i - 1].bg % 3] : cols[2]
        if (i > 0) scene(ctx, w, h, sc[i - 1], i - 1, sc[i - 1].D + lt, cols)
        else {
          ctx.fillStyle = prevBg
          ctx.fillRect(0, 0, w, h)
        }
        const p = E.inOutQuart(lt / TR)
        K.wipe(ctx, w, h, i === 0 ? 'iris' : WIPES[i % WIPES.length], p, bandFor(cols, prevBg, cols[s.bg % 3]), () => scene(ctx, w, h, s, i, lt, cols))
      } else scene(ctx, w, h, s, i, lt, cols)
      K.finish(ctx, w, h, t)
      if (t > total - FADE) {
        ctx.globalAlpha = E.outCubic(P(t, total - FADE, FADE))
        ctx.fillStyle = '#000'
        ctx.fillRect(0, 0, w, h)
        ctx.globalAlpha = 1
      }
    }
  })
})()
