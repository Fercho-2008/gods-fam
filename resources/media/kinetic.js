/*
 * GOD'S FAM MEDIA — tipografía en movimiento para los vídeos (va en el paquete MEDIA).
 *  - GF.kin.lockup: bloque de líneas en mayúsculas, cada una del mismo ancho (como un cartel de diseñador).
 *  - GF.kin.line: dibuja una línea que entra y sale por una máscara.
 *  - GF.kin.drawIcon: iconos planos con desgaste de imprenta.
 *  - GF.kin.wipe: transiciones (franja, iris, barras).
 *  - GF.kin.finish: papel, viñeta y grano por encima de todo.
 */
'use strict'
;(function () {
  const K = (GF.kin = {})
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v)
  K.clamp = clamp
  K.prog = (t, start, dur) => clamp((t - start) / dur)
  K.ease = {
    outExpo: (k) => (k >= 1 ? 1 : 1 - Math.pow(2, -10 * k)),
    inExpo: (k) => (k <= 0 ? 0 : Math.pow(2, 10 * k - 10)),
    outCubic: (k) => 1 - Math.pow(1 - k, 3),
    inOutQuart: (k) => (k < 0.5 ? 8 * k * k * k * k : 1 - Math.pow(-2 * k + 2, 4) / 2),
    outBack: (k, s = 1.70158) => {
      const c = s + 1
      return 1 + c * Math.pow(k - 1, 3) + s * Math.pow(k - 1, 2)
    },
    inBack: (k, s = 1.70158) => (s + 1) * k * k * k - s * k * k
  }
  K.FONT = '"Segoe UI", "Arial Black", Arial, sans-serif'

  // ───────────── colores
  const rgb = (c) => {
    const m = /^#?([0-9a-f]{6})$/i.exec(c)
    const n = m ? parseInt(m[1], 16) : 0
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  }
  const lum = (c) => {
    const [r, g, b] = rgb(c).map((v) => {
      v /= 255
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const sat = (c) => {
    const v = rgb(c)
    return (Math.max(...v) - Math.min(...v)) / 255
  }
  K.contrast = (a, b) => {
    const x = lum(a)
    const y = lum(b)
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
  }
  /** Colores del vídeo: [fondo A, fondo B, tinta (oscuro), claro]. Con dos colores propios se completan solos. */
  K.colors = (stops) => {
    const s = (stops || []).filter((c) => /^#[0-9a-f]{6}$/i.test(c))
    return [s[0] || '#3f86e0', s[1] || '#f0b429', s[2] || '#141414', s[3] || '#ffffff'].map((c) => c.toLowerCase())
  }
  /** Para un fondo: color principal (el que mejor se lee) y acento (el más vivo que se siga leyendo). */
  K.roles = (cols, bg) => {
    const others = cols.filter((c) => c !== bg)
    const byContrast = others.slice().sort((a, b) => K.contrast(b, bg) - K.contrast(a, bg))
    const main = byContrast[0]
    const readable = others.filter((c) => c !== main && K.contrast(c, bg) >= 1.75)
    const accent = readable.sort((a, b) => sat(b) - sat(a))[0] || byContrast[1] || main
    const third = others.find((c) => c !== main && c !== accent) || main
    return { main, accent, third }
  }

  // ───────────── bloques de texto
  const capCache = new Map()
  function capRatio(ctx, font) {
    if (capCache.has(font)) return capCache.get(font)
    ctx.save()
    ctx.font = `900 100px ${font}`
    const m = ctx.measureText('H')
    ctx.restore()
    const r = (m.actualBoundingBoxAscent || 71) / 100
    capCache.set(font, r)
    return r
  }
  /** Parte una frase en líneas: la última palabra (o las dos últimas si es corta) queda sola, grande. «/» parte a mano. */
  K.split = (text, maxChars = 12) => {
    const clean = String(text || '').toUpperCase().trim()
    if (clean.includes('/')) return clean.split('/').map((s) => s.trim().replace(/\s+/g, ' ')).filter(Boolean)
    const words = clean.split(/\s+/).filter(Boolean)
    if (words.length <= 1) return words
    const hero = [words.pop()]
    if (hero[0].length <= 3 && words.length) hero.unshift(words.pop())
    const lines = []
    if (words.length) {
      const total = words.join(' ').length
      const n = Math.max(1, Math.round(total / maxChars))
      const target = total / n
      let cur = []
      for (const w of words) {
        const len = cur.join(' ').length
        if (cur.length && len + 1 + w.length > target * 1.15) {
          lines.push(cur.join(' '))
          cur = []
        }
        cur.push(w)
      }
      if (cur.length) lines.push(cur.join(' '))
    }
    lines.push(hero.join(' '))
    return lines
  }
  /**
   * Bloque de líneas del mismo ancho. o = { width, maxSize, maxHeight, maxChars, font, ratio }.
   * Devuelve { lines: [{ text, size, cap, top, w, hero }], height, width }.
   */
  K.lockup = (ctx, text, o) => {
    const font = o.font || K.FONT
    const parts = K.split(text, o.maxChars)
    const cap = capRatio(ctx, font)
    ctx.save()
    ctx.font = `900 100px ${font}`
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'
    const lines = parts.map((s, i) => {
      const w100 = Math.max(1, ctx.measureText(s).width)
      return { text: s, w100, size: Math.min((o.width / w100) * 100, o.maxSize), hero: parts.length > 1 && i === parts.length - 1 }
    })
    ctx.restore()
    // ninguna línea más de `ratio` veces la más pequeña: así no hay una palabra corta gigantesca
    const minS = Math.min(...lines.map((l) => l.size))
    for (const l of lines) l.size = Math.min(l.size, minS * (o.ratio || 2.6))
    const gapK = 0.22
    const measure = () => {
      let y = 0
      lines.forEach((l, i) => {
        // las tildes de las mayúsculas (Á, É…) necesitan más aire encima
        if (i) y += Math.min(l.size, lines[i - 1].size) * cap * gapK + (/[ÁÉÍÓÚÑÜ]/.test(l.text) ? l.size * cap * 0.16 : 0)
        l.cap = l.size * cap
        l.top = y
        l.w = (l.size * l.w100) / 100
        y += l.cap
      })
      return y
    }
    let height = measure()
    if (height > o.maxHeight) {
      const f = o.maxHeight / height
      for (const l of lines) l.size *= f
      height = measure()
    }
    return { lines, height, width: Math.max(...lines.map((l) => l.w)), font }
  }
  /**
   * Una línea del bloque que entra desde abajo y sale por arriba dentro de su propia máscara.
   * inK / outK: 0..1. spacing: separación extra entre letras (px) para el efecto de «cerrarse».
   */
  K.line = (ctx, L, x, y0, align, color, inK, outK, spacing = 0, font = K.FONT) => {
    if (inK <= 0.001 || outK >= 0.999) return
    const travel = L.cap * 1.35
    const off = (1 - inK) * travel - outK * travel
    ctx.save()
    ctx.beginPath()
    ctx.rect(-1e5, y0 + L.top - L.cap * 0.34, 2e5, L.cap * 1.5)
    ctx.clip()
    ctx.font = `900 ${L.size}px ${font}`
    ctx.textBaseline = 'alphabetic'
    ctx.textAlign = align
    let xx = x
    if ('letterSpacing' in ctx && spacing > 0.5) {
      ctx.letterSpacing = `${spacing.toFixed(1)}px`
      if (align === 'center') xx += spacing / 2
    }
    ctx.fillStyle = color
    ctx.fillText(L.text, xx, y0 + L.top + L.cap + off)
    ctx.restore()
  }

  // ───────────── iconos (caja de 100 × 100)
  const ICONS = {
    heart(g) {
      g.beginPath()
      g.moveTo(50, 93)
      g.bezierCurveTo(21, 73, 3, 56, 3, 33)
      g.bezierCurveTo(3, 16, 16, 5, 30, 5)
      g.bezierCurveTo(40, 5, 46, 10, 50, 18)
      g.bezierCurveTo(54, 10, 60, 5, 70, 5)
      g.bezierCurveTo(84, 5, 97, 16, 97, 33)
      g.bezierCurveTo(97, 56, 79, 73, 50, 93)
      g.closePath()
      g.fill()
    },
    pin(g) {
      g.beginPath()
      g.moveTo(50, 97)
      g.bezierCurveTo(40, 80, 16, 60, 16, 38)
      g.arc(50, 38, 34, Math.PI, Math.PI * 2)
      g.bezierCurveTo(84, 60, 60, 80, 50, 97)
      g.closePath()
      g.moveTo(64, 38)
      g.arc(50, 38, 14, 0, Math.PI * 2)
      g.fill('evenodd')
    },
    house(g) {
      g.beginPath()
      g.moveTo(3, 47)
      g.lineTo(50, 6)
      g.lineTo(97, 47)
      g.lineTo(85, 47)
      g.lineTo(85, 94)
      g.lineTo(15, 94)
      g.lineTo(15, 47)
      g.closePath()
      g.rect(41, 62, 18, 32)
      g.fill('evenodd')
      g.fillRect(67, 14, 11, 20)
    },
    clock(g) {
      g.beginPath()
      g.arc(50, 50, 47, 0, Math.PI * 2)
      g.moveTo(87, 50)
      g.arc(50, 50, 37, 0, Math.PI * 2)
      g.fill('evenodd')
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2
        const r0 = i % 3 ? 31 : 28
        g.save()
        g.translate(50, 50)
        g.rotate(a)
        g.fillRect(-1.6, -34, 3.2, 34 - r0)
        g.restore()
      }
      g.beginPath()
      g.arc(50, 50, 5, 0, Math.PI * 2)
      g.fill()
    },
    phone(g) {
      g.beginPath()
      g.roundRect(27, 3, 46, 94, 10)
      g.roundRect(33, 13, 34, 66, 3)
      g.moveTo(54.5, 88)
      g.arc(50, 88, 4.5, 0, Math.PI * 2)
      g.fill('evenodd')
      // tachado: primero un hueco y luego la raya
      g.lineCap = 'round'
      g.globalCompositeOperation = 'destination-out'
      g.lineWidth = 19
      g.beginPath()
      g.moveTo(10, 14)
      g.lineTo(90, 88)
      g.stroke()
      g.globalCompositeOperation = 'source-over'
      g.lineWidth = 9
      g.stroke()
    },
    chair(g) {
      g.beginPath()
      g.roundRect(20, 4, 13, 56, [6, 6, 0, 0])
      g.roundRect(20, 48, 60, 12, 3)
      g.rect(20, 56, 11, 40)
      g.rect(69, 56, 11, 40)
      g.fill()
    },
    star(g) {
      g.beginPath()
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5
        const r = i % 2 ? 21 : 49
        g.lineTo(50 + Math.cos(a) * r, 54 + Math.sin(a) * r)
      }
      g.closePath()
      g.fill()
    },
    cross(g) {
      g.fillRect(41, 3, 18, 94)
      g.fillRect(16, 26, 68, 17)
    }
  }
  /** Zona de dentro del icono donde cabe texto (en la caja de 100). */
  K.iconInner = { heart: { cx: 50, cy: 42, w: 64, h: 46 } }
  const iconCache = new Map()
  function iconImage(name, color, size) {
    const s = Math.max(16, Math.round(size / 8) * 8)
    const k = `${name}|${color}|${s}`
    let c = iconCache.get(k)
    if (c) return c
    if (iconCache.size > 40) iconCache.clear()
    c = new OffscreenCanvas(s, s)
    const g = c.getContext('2d')
    g.scale(s / 100, s / 100)
    g.fillStyle = g.strokeStyle = color
    ;(ICONS[name] || ICONS.star)(g)
    // desgaste de imprenta: motas y rayitas que dejan ver el papel
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.globalCompositeOperation = 'destination-out'
    const r = GF.rand(name.length * 7919 + s)
    const n = Math.round(s * s * 0.00012)
    for (let i = 0; i < n; i++) {
      g.globalAlpha = 0.35 + r() * 0.6
      g.beginPath()
      g.arc(r() * s, r() * s, s * (0.001 + r() * r() * 0.005), 0, Math.PI * 2)
      g.fill()
    }
    g.lineWidth = Math.max(1, s * 0.002)
    for (let i = 0; i < 6; i++) {
      g.globalAlpha = 0.25 + r() * 0.3
      const x = r() * s
      const y = r() * s
      const a = r() * Math.PI
      const l = s * (0.03 + r() * 0.08)
      g.beginPath()
      g.moveTo(x, y)
      g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l)
      g.stroke()
    }
    iconCache.set(k, c)
    return c
  }
  /** Icono centrado en (cx, cy) de lado `size`, con escala, giro y sombra plana. t mueve las agujas del reloj. */
  K.drawIcon = (ctx, name, color, size, cx, cy, scale, rot, t, shadow = 0.16) => {
    if (scale <= 0.001) return
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(rot || 0)
    ctx.scale(scale, scale)
    if (shadow > 0) {
      ctx.globalAlpha = shadow
      ctx.drawImage(iconImage(name, '#000000', size), -size / 2 + size * 0.035, -size / 2 + size * 0.045, size, size)
      ctx.globalAlpha = 1
    }
    ctx.drawImage(iconImage(name, color, size), -size / 2, -size / 2, size, size)
    if (name === 'clock') {
      ctx.strokeStyle = color
      ctx.lineCap = 'round'
      const hand = (a, len, wd) => {
        ctx.lineWidth = size * wd
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.lineTo(Math.sin(a) * size * len, -Math.cos(a) * size * len)
        ctx.stroke()
      }
      hand(0.9 + t * 0.35, 0.2, 0.06)
      hand(-0.6 + t * 2.6, 0.29, 0.045)
    }
    ctx.restore()
  }

  // ───────────── transiciones: drawNew() dibuja la escena nueva; band = color de la franja que va delante
  K.wipe = (ctx, w, h, type, p, band, drawNew) => {
    if (p <= 0) return
    if (p >= 1) return drawNew()
    const bw = w * 0.13
    ctx.save()
    if (type === 'iris') {
      const R = p * (Math.hypot(w, h) / 2 + bw * 1.2)
      ctx.fillStyle = band
      ctx.beginPath()
      ctx.arc(w / 2, h / 2, R, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.arc(w / 2, h / 2, Math.max(0, R - bw * 0.7), 0, Math.PI * 2)
      ctx.clip()
      drawNew()
    } else if (type === 'bars') {
      const n = 5
      const cw = w / n
      ctx.fillStyle = band
      const reg = new Path2D()
      for (let i = 0; i < n; i++) {
        const pi = K.ease.inOutQuart(clamp(p * 1.7 - i * 0.175))
        const y = pi * (h + bw * 0.6)
        ctx.fillRect(i * cw - 1, 0, cw + 2, y)
        reg.rect(i * cw - 1, 0, cw + 2, Math.max(0, y - bw * 0.6))
      }
      ctx.clip(reg)
      drawNew()
    } else {
      // franja inclinada
      const sl = w * 0.22
      const e = p * (w + bw + sl + 40)
      const poly = (dx) => {
        const P = new Path2D()
        P.moveTo(-20, -20)
        P.lineTo(e - dx + sl * 0.5, -20)
        P.lineTo(e - dx - sl * 0.5, h + 20)
        P.lineTo(-20, h + 20)
        P.closePath()
        return P
      }
      ctx.fillStyle = band
      ctx.fill(poly(0))
      ctx.clip(poly(bw))
      drawNew()
    }
    ctx.restore()
  }

  // ───────────── papel por encima de todo (se dibuja una vez por tamaño)
  K.paper = (w, h) =>
    GF.fx.once('papel', w, h, (g) => {
      g.fillStyle = 'rgb(128,128,128)'
      g.fillRect(0, 0, w, h)
      const r = GF.rand(90210)
      g.imageSmoothingQuality = 'high'
      // manchas suaves del papel a tres escalas
      for (const [cw, a, amp] of [[12, 0.55, 46], [44, 0.4, 40], [170, 0.28, 34]]) {
        const ch = Math.max(2, Math.round((cw * h) / w))
        const c = new OffscreenCanvas(cw, ch)
        const cx = c.getContext('2d')
        const img = cx.createImageData(cw, ch)
        for (let i = 0; i < img.data.length; i += 4) {
          const v = 128 + (r() - 0.5) * 2 * amp
          img.data[i] = img.data[i + 1] = img.data[i + 2] = v
          img.data[i + 3] = 255
        }
        cx.putImageData(img, 0, 0)
        g.globalAlpha = a
        g.drawImage(c, 0, 0, w, h)
      }
      // poro fino
      const fw = Math.max(64, Math.round(w / 2))
      const fh = Math.max(36, Math.round(h / 2))
      const f = new OffscreenCanvas(fw, fh)
      const fx = f.getContext('2d')
      const img = fx.createImageData(fw, fh)
      for (let i = 0; i < img.data.length; i += 4) {
        const v = 128 + (r() + r() - 1) * 40
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v
        img.data[i + 3] = 255
      }
      fx.putImageData(img, 0, 0)
      g.globalAlpha = 0.45
      g.drawImage(f, 0, 0, w, h)
      // fibras
      const s = h / 1080
      g.lineCap = 'round'
      for (let i = 0; i < 700; i++) {
        g.globalAlpha = 0.05 + r() * 0.08
        g.strokeStyle = r() < 0.5 ? '#fff' : '#000'
        g.lineWidth = Math.max(0.5, (0.6 + r()) * s)
        const x = r() * w
        const y = r() * h
        const a = r() * Math.PI * 2
        const l = (6 + r() * 34) * s
        g.beginPath()
        g.moveTo(x, y)
        g.quadraticCurveTo(x + Math.cos(a + 0.6) * l * 0.5, y + Math.sin(a + 0.6) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l)
        g.stroke()
      }
      g.globalAlpha = 1
    })
  /** Luz del fondo (centro algo más claro), papel, viñeta y grano. */
  K.light = (ctx, w, h) => {
    const g = ctx.createRadialGradient(w * 0.5, h * 0.45, 0, w * 0.5, h * 0.5, Math.hypot(w, h) * 0.6)
    g.addColorStop(0, 'rgba(255,255,255,0.07)')
    g.addColorStop(0.6, 'rgba(255,255,255,0)')
    g.addColorStop(1, 'rgba(0,0,0,0.2)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
  }
  K.finish = (ctx, w, h, t) => {
    ctx.save()
    ctx.globalCompositeOperation = 'overlay'
    ctx.globalAlpha = 0.42
    ctx.drawImage(K.paper(w, h), 0, 0, w, h)
    ctx.restore()
    GF.fx.grain(ctx, w, h, t, 0.035)
  }
})()
