/* GOD'S FAM MEDIA · Retratos — vídeo de bienvenida: fotos en blanco y negro teñidas de un color (duotono), palabras
 * que entran una a una en mayúsculas estrechas y la última en letra caligráfica, y transiciones «morph»: la foto
 * siguiente aparece dentro de las letras, fundido con desenfoque y destello de luz. Fotos CC0 de StockSnap.io dentro
 * del paquete (fotos/*.js). Sin música (decisión del usuario). El texto de cada escena se puede cambiar en la galería. */
'use strict'
;(function () {
  const K = GF.kin
  const E = K.ease
  const P = K.prog
  const TR = 0.75 // transición entre escenas (s)
  const FADE = 0.9 // fundido final
  const SLOT = 0.24 // cada palabra entra a este ritmo
  const CAPS = '"Bahnschrift SemiBold Condensed", "Bahnschrift Condensed", Bahnschrift, "Arial Narrow", "Segoe UI", sans-serif'
  const SCRIPT = 'Gabriola, "Palatino Linotype", Georgia, serif'

  const SCRIPTS = [
    {
      id: 'bienvenida',
      name: 'Bienvenida',
      scenes: [
        { text: 'Te damos la bienvenida', photo: 'adoracion-escenario', side: 'center', zoom: 1 },
        { text: 'Aquí hay un lugar para ti', photo: 'amigos-caminando', side: 'right', zoom: -1 },
        { text: 'Ven tal como estás', photo: 'mujer-orando', side: 'right', zoom: 1 },
        { text: 'Dios tiene algo para ti hoy', photo: 'brazos-abiertos', side: 'left', zoom: -1 },
        { text: 'Somos una familia', photo: 'amigos-puente', side: 'center', zoom: 1 },
        { text: 'Iglesia Maranatha', cap: 'Estamos felices de verte', photo: 'multitud-manos', layout: 'final', zoom: -1 }
      ]
    },
    {
      id: 'empezar',
      name: 'Antes de empezar',
      scenes: [
        { text: 'Estamos a punto de empezar', photo: 'escenario-luces', side: 'center', zoom: 1 },
        { text: 'Busca tu sitio', photo: 'mano-luz', side: 'left', zoom: -1 },
        { text: 'Silencia tu móvil', photo: 'manos-oracion', side: 'left', zoom: 1 },
        { text: 'Prepara tu corazón', photo: 'hombre-orando', side: 'center', zoom: -1 },
        { text: 'Vamos a adorar juntos', photo: 'manos-alzadas', side: 'right', zoom: 1 },
        { text: 'Iglesia Maranatha', cap: 'El culto empieza ahora', photo: 'publico-manos', layout: 'final', zoom: -1 }
      ]
    },
    {
      id: 'palabra',
      name: 'La Palabra',
      scenes: [
        { text: 'Es tiempo de la Palabra', photo: 'biblia-abierta', side: 'left', zoom: 1 },
        { text: 'Abre tu Biblia', photo: 'biblia-mesa', side: 'left', zoom: -1 },
        { text: 'Escucha con el corazón', photo: 'mujer-orando-pared', side: 'left', zoom: 1 },
        { text: 'Dios habla hoy', photo: 'silueta-atardecer', side: 'left', zoom: -1 },
        { text: 'Iglesia Maranatha', cap: 'Palabra de vida', photo: 'hombre-orando', layout: 'final', zoom: 1 }
      ]
    }
  ]
  const MORPHS = ['through', 'blur', 'light']
  const wordsOf = (s) => String(s.text || '').split(/[\s/]+/).filter(Boolean)
  function durOf(s) {
    if (s.layout === 'final') return 5.6
    const n = wordsOf(s).length
    return K.clamp(2.3 + n * SLOT + 0.9, 3.4, 5.4)
  }
  function plan(opts) {
    const scenes = opts && opts.scenes && opts.scenes.length ? opts.scenes : SCRIPTS[0].scenes
    let T = 0
    return scenes.map((s, i) => {
      const D = durOf(s)
      const r = { ...s, T, D, i }
      T += D
      return r
    })
  }
  const lengthOf = (opts) => {
    const p = plan(opts)
    const last = p[p.length - 1]
    return last.T + last.D
  }

  // ───────────── colores
  function rgb(c) {
    const m = /^#?([0-9a-f]{6})$/i.exec(c || '')
    const n = m ? parseInt(m[1], 16) : 0
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  }
  function colorsOf(stops) {
    const s = stops && stops.length ? stops : ['#071633', '#9fd8ff', '#ffd27a']
    return { dark: s[0], light: s[1] || '#ffffff', accent: s[2] || s[1] || '#ffffff' }
  }

  // ───────────── duotono: la foto gris pasa a «oscuro → claro» con una curva en S (cada combinación, una vez)
  const tints = new Map()
  function tinted(img, name, C) {
    const key = `${name}|${C.dark}|${C.light}`
    let c = tints.get(key)
    if (c) return c
    const w = img.naturalWidth
    const h = img.naturalHeight
    c = new OffscreenCanvas(w, h)
    const g = c.getContext('2d', { willReadFrequently: true })
    g.drawImage(img, 0, 0)
    const id = g.getImageData(0, 0, w, h)
    const d = id.data
    const a = rgb(C.dark)
    const b = rgb(C.light)
    const lut = new Uint8ClampedArray(256 * 3)
    for (let v = 0; v < 256; v++) {
      let x = v / 255
      x = Math.pow(x, 1.25) // un poco más oscura: el texto blanco destaca
      x = x * x * (3 - 2 * x) * 0.8 + x * 0.2 // curva en S: más contraste sin quemar
      for (let k = 0; k < 3; k++) lut[v * 3 + k] = a[k] + (b[k] - a[k]) * x
    }
    for (let i = 0; i < d.length; i += 4) {
      const v = d[i] * 3
      d[i] = lut[v]
      d[i + 1] = lut[v + 1]
      d[i + 2] = lut[v + 2]
    }
    g.putImageData(id, 0, 0)
    tints.set(key, c)
    if (tints.size > 14) tints.delete(tints.keys().next().value)
    return c
  }

  /** Foto con acercamiento lento (o alejamiento) y un poco de desplazamiento. */
  function photo(ctx, w, h, s, lt, C) {
    const img = GF.getPhoto(s.photo)
    ctx.fillStyle = C.dark
    ctx.fillRect(0, 0, w, h)
    if (!img) return
    const src = tinted(img, s.photo, C)
    const k = K.clamp(lt / (s.D + TR))
    const z = s.zoom < 0 ? 1.16 - 0.1 * k : 1.06 + 0.1 * k
    const sc = Math.max(w / src.width, h / src.height) * z
    const dw = src.width * sc
    const dh = src.height * sc
    const pan = (s.i % 2 ? 1 : -1) * w * 0.018 * (k - 0.5)
    ctx.drawImage(src, (w - dw) / 2 + pan, (h - dh) / 2, dw, dh)
  }
  /** Oscurece el lado del texto para que se lea siempre. */
  function shade(ctx, w, h, side, C, a = 1) {
    const g =
      side === 'left'
        ? ctx.createLinearGradient(0, 0, w * 0.75, 0)
        : side === 'right'
          ? ctx.createLinearGradient(w, 0, w * 0.25, 0)
          : ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.6)
    const [r, gg, b] = rgb(C.dark)
    g.addColorStop(0, `rgba(${r},${gg},${b},${0.78 * a})`)
    g.addColorStop(1, `rgba(${r},${gg},${b},${side === 'center' ? 0.3 * a : 0})`)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
  }

  // ───────────── tipografía
  function capsFont(ctx, size) {
    ctx.font = `700 ${size}px ${CAPS}`
    if ('fontStretch' in ctx) ctx.fontStretch = 'condensed'
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${(size * 0.02).toFixed(1)}px`
  }
  function scriptFont(ctx, size) {
    ctx.font = `400 ${size}px ${SCRIPT}`
    if ('fontStretch' in ctx) ctx.fontStretch = 'normal'
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'
  }
  /**
   * Coloca el texto: mayúsculas estrechas en líneas del mismo tamaño y la última palabra, grande y caligráfica,
   * debajo y montada sobre la línea anterior. «/» parte la línea donde quiera el usuario.
   */
  function layoutText(ctx, text, width, maxSize, maxHeight, align) {
    const raw = String(text || '').trim()
    const all = wordsOf({ text: raw })
    if (!all.length) return null
    const accent = all[all.length - 1]
    let mains = []
    if (raw.includes('/')) {
      const parts = raw.split('/').map((p) => p.trim().split(/\s+/).filter(Boolean))
      parts[parts.length - 1].pop()
      mains = parts.filter((p) => p.length).map((p) => p.join(' ').toUpperCase())
    } else {
      // líneas equilibradas (sin una palabra suelta al final): se prueba cada reparto y gana la línea más larga más corta
      const ws = all.slice(0, -1).map((x) => x.toUpperCase())
      const chars = ws.join(' ').length
      const n = Math.max(1, Math.min(ws.length, Math.ceil(chars / 13)))
      const best = { cost: Infinity, lines: [] }
      const go = (from, left, acc) => {
        if (left === 1) {
          const lines = [...acc, ws.slice(from).join(' ')]
          const cost = Math.max(...lines.map((l) => l.length)) * 10 - Math.min(...lines.map((l) => l.length))
          if (cost < best.cost) Object.assign(best, { cost, lines })
          return
        }
        for (let k = from + 1; k <= ws.length - left + 1; k++) go(k, left - 1, [...acc, ws.slice(from, k).join(' ')])
      }
      if (ws.length) go(0, n, [])
      mains = best.lines
    }
    capsFont(ctx, 100)
    const widest = Math.max(1, ...mains.map((m) => ctx.measureText(m).width))
    scriptFont(ctx, 100)
    const aw100 = Math.max(1, ctx.measureText(accent).width)
    // tamaño de las mayúsculas y de la palabra final (la caligráfica es 2,2 veces mayor: su ojo es pequeño)
    let size = Math.min(maxSize, mains.length ? (width * 100) / widest : maxSize)
    // las palabras cortas («ti», «hoy») crecen más para que la última siempre mande
    const AK = accent.length <= 4 ? 3.4 : 2.4
    let as = Math.min(size * AK, (width * 100) / aw100)
    if (!mains.length) as = Math.min((width * 100) / aw100, maxSize * 2.6)
    const lh = size * 0.98
    const over = as * 0.03 // la caligráfica roza la línea de arriba sin pisarla
    let height = mains.length * lh + as * 0.72 - (mains.length ? over : 0)
    if (height > maxHeight) {
      const f = maxHeight / height
      size *= f
      as *= f
      height = maxHeight
    }
    const L = { lines: [], accent: null, height, size, as }
    let y = 0
    capsFont(ctx, size)
    mains.forEach((m) => {
      const words = m.split(' ')
      const sp = ctx.measureText(' ').width
      const ww = words.map((x) => ctx.measureText(x).width)
      const lw = ww.reduce((a, b) => a + b, 0) + sp * (words.length - 1)
      L.lines.push({ words, ww, sp, lw, y: y + size * 0.72, size })
      y += size * 0.98
    })
    scriptFont(ctx, as)
    const aw = ctx.measureText(accent).width
    const ay = (mains.length ? y - size * 0.98 + size * 0.72 - over : 0) + as * 0.62
    L.accent = { text: accent, w: aw, y: ay, size: as, indent: align === 'left' && mains.length ? size * 0.3 : 0 }
    L.height = Math.max(height, L.accent.y + as * 0.12)
    return L
  }

  /** Dibuja el texto en (x, y0). k = momento de la escena; exitK 0..1 salida; skipAccent para el morph de letras. */
  function drawText(ctx, L, x, y0, align, C, lt, exitK, skipAccent) {
    if (!L) return
    let n = 0
    ctx.save()
    ctx.textBaseline = 'alphabetic'
    ctx.textAlign = 'left'
    ctx.shadowColor = 'rgba(0,0,0,0.45)'
    ctx.shadowBlur = L.size * 0.18
    L.lines.forEach((ln, j) => {
      const left = align === 'center' ? x - ln.lw / 2 : x
      let wx = left
      capsFont(ctx, ln.size)
      ln.words.forEach((wd, q) => {
        const at = 0.3 + n * SLOT
        n++
        const k = E.outExpo(P(lt, at, 0.5))
        const out = E.inExpo(K.clamp(exitK * 1.6 - j * 0.12))
        if (k > 0 && out < 1) {
          const cap = ln.size * 0.72
          const top = y0 + ln.y - cap * 1.45 // con sitio para las tildes de las mayúsculas
          ctx.save()
          ctx.beginPath()
          ctx.rect(wx - ln.size * 0.2, top, ln.ww[q] + ln.size * 0.4, cap * 1.75)
          ctx.clip()
          const dy = (1 - k) * cap * 1.25 - out * cap * 1.3
          ctx.globalAlpha = Math.min(1, k * 1.4) * (1 - out)
          ctx.fillStyle = '#fff'
          ctx.fillText(wd, wx, y0 + ln.y + dy)
          ctx.restore()
        }
        wx += ln.ww[q] + ln.sp
      })
    })
    if (!skipAccent) drawAccent(ctx, L, x, y0, align, C, lt, n, exitK)
    ctx.restore()
  }
  /** La palabra final se «escribe» de izquierda a derecha con un borde suave y sube un poco. */
  function drawAccent(ctx, L, x, y0, align, C, lt, n, exitK, scale = 1) {
    const A = L.accent
    const at = 0.36 + n * SLOT
    const k = E.outCubic(P(lt, at, 0.85))
    const out = E.inExpo(K.clamp(exitK * 1.4))
    if (k <= 0 || out >= 1) return
    const left = align === 'center' ? x - A.w / 2 : x + A.indent
    ctx.save()
    scriptFont(ctx, A.size * scale)
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    const reveal = left - A.size * 0.3 + (A.w + A.size * 0.6) * k
    const g = ctx.createLinearGradient(reveal - A.size * 0.5, 0, reveal, 0)
    g.addColorStop(0, C.accent)
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.globalAlpha = 1 - out
    ctx.shadowColor = 'rgba(0,0,0,0.5)'
    ctx.shadowBlur = A.size * 0.08
    ctx.fillStyle = k >= 1 ? C.accent : g
    ctx.fillText(A.text, left, y0 + A.y + (1 - E.outExpo(P(lt, at, 0.9))) * A.size * 0.12 - out * A.size * 0.2)
    ctx.restore()
  }

  function placeOf(s, w, h, ctx) {
    if (s.layout === 'final') {
      const L = layoutText(ctx, s.text, w * 0.66, h * 0.19, h * 0.56, 'center')
      return { L, x: w / 2, y0: h * 0.47 - (L ? L.height / 2 : 0), align: 'center' }
    }
    const side = s.side || 'center'
    const width = side === 'center' ? w * 0.7 : w * 0.42
    const L = layoutText(ctx, s.text, width, h * 0.2, h * 0.7, side === 'center' ? 'center' : 'left')
    const x = side === 'center' ? w / 2 : side === 'left' ? w * 0.075 : w * 0.53
    return { L, x, y0: h * 0.5 - (L ? L.height / 2 : 0), align: side === 'center' ? 'center' : 'left' }
  }

  /** Una escena completa. o.text = false: sin texto; o.skipAccent: sin la palabra final. */
  function scene(ctx, w, h, s, lt, C, o = {}) {
    photo(ctx, w, h, s, lt, C)
    const isFinal = s.layout === 'final'
    shade(ctx, w, h, isFinal ? 'center' : s.side || 'center', C, isFinal ? 1.25 : 1)
    GF.fx.vignette(ctx, w, h, 0.5, 0.3)
    if (o.text === false) return
    const pl = placeOf(s, w, h, ctx)
    const exitK = isFinal ? 0 : K.clamp((lt - (s.D - 0.15)) / 0.55)
    drawText(ctx, pl.L, pl.x, pl.y0, pl.align, C, lt, exitK, o.skipAccent)
    if (isFinal && s.cap) {
      const k = E.outExpo(P(lt, 1.5, 1.6))
      const cs = h * 0.036
      ctx.save()
      ctx.globalAlpha = k
      capsFont(ctx, cs)
      if ('letterSpacing' in ctx) ctx.letterSpacing = `${(cs * (0.42 + (1 - k) * 0.6)).toFixed(1)}px`
      ctx.textAlign = 'center'
      ctx.fillStyle = '#fff'
      ctx.shadowColor = 'rgba(0,0,0,0.5)'
      ctx.shadowBlur = cs * 0.4
      const y = pl.y0 + (pl.L ? pl.L.height : 0) + cs * 2.2
      ctx.fillText(String(s.cap).toUpperCase(), w / 2 + cs * 0.2, y)
      // dos rayas finas que crecen a los lados
      const tw = ctx.measureText(String(s.cap).toUpperCase()).width
      const lw = w * 0.06 * E.outExpo(P(lt, 1.8, 1.2))
      ctx.fillStyle = C.accent
      ctx.fillRect(w / 2 - tw / 2 - cs * 0.9 - lw, y - cs * 0.36, lw, Math.max(2, cs * 0.07))
      ctx.fillRect(w / 2 + tw / 2 + cs * 0.9, y - cs * 0.36, lw, Math.max(2, cs * 0.07))
      ctx.restore()
    }
  }

  // ───────────── transiciones «morph»
  function morph(type, ctx, w, h, a, b, lt, C) {
    const p = K.clamp(lt / TR)
    if (type === 'through') {
      // la palabra final de la escena anterior crece hacia la cámara y dentro de sus letras ya está la foto siguiente
      scene(ctx, w, h, a, a.D + lt, C, { skipAccent: true })
      const nb = GF.fx.buffer('rt-next', w, h)
      const ng = nb.getContext('2d')
      ng.setTransform(1, 0, 0, 1, 0, 0)
      scene(ng, w, h, b, lt, C)
      const pl = placeOf(a, w, h, ctx)
      if (pl.L) {
        const A = pl.L.accent
        const left = pl.align === 'center' ? pl.x - A.w / 2 : pl.x + A.indent
        const cx = left + A.w * 0.42
        const cy = pl.y0 + A.y - A.size * 0.2
        const z = Math.exp(E.inOutQuart(p) * 4.2)
        const mb = GF.fx.buffer('rt-mask', w, h)
        const mg = mb.getContext('2d')
        mg.setTransform(1, 0, 0, 1, 0, 0)
        mg.globalCompositeOperation = 'source-over'
        mg.clearRect(0, 0, w, h)
        mg.translate(cx + (w / 2 - cx) * E.inOutQuart(p), cy + (h / 2 - cy) * E.inOutQuart(p))
        mg.scale(z, z)
        mg.translate(-cx, -cy)
        scriptFont(mg, A.size)
        mg.textAlign = 'left'
        mg.textBaseline = 'alphabetic'
        mg.fillStyle = '#fff'
        mg.lineWidth = A.size * 0.03
        mg.strokeStyle = '#fff'
        mg.fillText(A.text, left, pl.y0 + A.y)
        mg.strokeText(A.text, left, pl.y0 + A.y)
        mg.setTransform(1, 0, 0, 1, 0, 0)
        mg.globalCompositeOperation = 'source-in'
        mg.drawImage(nb, 0, 0)
        // borde de luz en las letras mientras crecen
        ctx.save()
        ctx.shadowColor = C.accent
        ctx.shadowBlur = h * 0.02 * (1 - p)
        ctx.drawImage(mb, 0, 0)
        ctx.restore()
      }
      const f = E.inOutQuart(K.clamp((p - 0.55) / 0.45))
      if (f > 0) {
        ctx.globalAlpha = f
        ctx.drawImage(nb, 0, 0)
        ctx.globalAlpha = 1
      }
      return
    }
    // las dos escenas en lienzos aparte
    const ab = GF.fx.buffer('rt-a', w, h)
    const bb = GF.fx.buffer('rt-b', w, h)
    const ag = ab.getContext('2d')
    const bg = bb.getContext('2d')
    ag.setTransform(1, 0, 0, 1, 0, 0)
    bg.setTransform(1, 0, 0, 1, 0, 0)
    scene(ag, w, h, a, a.D + lt, C)
    scene(bg, w, h, b, lt, C)
    const q = E.inOutQuart(p)
    if (type === 'blur') {
      // fundido con zoom y desenfoque (el desenfoque se hace en pequeño y se amplía: barato en tarjetas modestas)
      const sw = Math.max(32, Math.round(w / 10))
      const sh = Math.max(18, Math.round(h / 10))
      const small = GF.fx.buffer('rt-small', sw, sh)
      const sg = small.getContext('2d')
      const draw = (src, z, sharpA, blurA) => {
        const dw = w * z
        const dh = h * z
        if (sharpA > 0) {
          ctx.globalAlpha = sharpA
          ctx.drawImage(src, (w - dw) / 2, (h - dh) / 2, dw, dh)
        }
        if (blurA > 0) {
          sg.imageSmoothingQuality = 'high'
          sg.drawImage(src, 0, 0, sw, sh)
          ctx.globalAlpha = blurA
          ctx.imageSmoothingQuality = 'high'
          ctx.drawImage(small, (w - dw) / 2, (h - dh) / 2, dw, dh)
        }
        ctx.globalAlpha = 1
      }
      const bl = Math.sin(Math.PI * p) // desenfoque máximo a mitad
      draw(ab, 1 + 0.18 * q, 1, bl)
      ctx.save()
      ctx.globalAlpha = 1
      ctx.restore()
      const nb = E.inOutQuart(K.clamp((p - 0.2) / 0.6))
      if (nb > 0) {
        ctx.save()
        ctx.globalAlpha = nb
        const z = 1.18 - 0.18 * q
        const dw = w * z
        const dh = h * z
        ctx.drawImage(bb, (w - dw) / 2, (h - dh) / 2, dw, dh)
        if (bl > 0.02) {
          sg.drawImage(bb, 0, 0, sw, sh)
          ctx.globalAlpha = nb * bl
          ctx.drawImage(small, (w - dw) / 2, (h - dh) / 2, dw, dh)
        }
        ctx.restore()
      }
      return
    }
    // destello de luz: la imagen se quema hacia el color claro y vuelve ya en la escena siguiente
    ctx.drawImage(p < 0.5 ? ab : bb, 0, 0)
    const flash = Math.sin(Math.PI * p)
    const sweep = -0.3 + 1.6 * q
    const g = ctx.createLinearGradient(w * (sweep - 0.5), 0, w * (sweep + 0.5), h * 0.4)
    const [r, gg, bl] = rgb(C.light)
    g.addColorStop(0, `rgba(${r},${gg},${bl},0)`)
    g.addColorStop(0.5, `rgba(${r},${gg},${bl},${0.9 * flash})`)
    g.addColorStop(1, `rgba(${r},${gg},${bl},0)`)
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
    ctx.globalCompositeOperation = 'screen'
    ctx.fillStyle = `rgba(255,255,255,${0.55 * flash * flash})`
    ctx.fillRect(0, 0, w, h)
    ctx.restore()
  }

  GF.design({
    id: 'retratos',
    tab: 'videos',
    name: 'Retratos',
    desc: 'Fotos en blanco y negro teñidas de un color, palabras que entran una a una con la última en letra caligráfica y transiciones que transforman una escena en la siguiente. Elegante y emotivo.',
    stillAt: 9.2,
    scripts: SCRIPTS,
    length: lengthOf,
    prepare: (opts) => Promise.all(plan(opts).map((s) => GF.loadPhoto(s.photo))),
    palettes: [
      { name: 'Medianoche', stops: ['#071633', '#9fd8ff', '#ffd27a'] },
      { name: 'Vino', stops: ['#22040e', '#ffb3a1', '#ffe6c9'] },
      { name: 'Esmeralda', stops: ['#03211b', '#8ff2cc', '#fff1b8'] },
      { name: 'Ámbar', stops: ['#1f0f03', '#ffcf80', '#ffffff'] },
      { name: 'Violeta', stops: ['#150936', '#cdb0ff', '#ffc9e6'] },
      { name: 'Blanco y negro', stops: ['#050505', '#f4f4f4', '#e9c46a'] }
    ],
    draw(ctx, w, h, t, pal, opts) {
      const C = colorsOf(pal.stops)
      const sc = plan(opts)
      const total = sc[sc.length - 1].T + sc[sc.length - 1].D
      t = K.clamp(t, 0, total - 1e-4)
      let i = sc.findIndex((s) => t < s.T + s.D)
      if (i < 0) i = sc.length - 1
      const s = sc[i]
      const lt = t - s.T
      if (i > 0 && lt < TR) morph(MORPHS[(i - 1) % MORPHS.length], ctx, w, h, sc[i - 1], s, lt, C)
      else scene(ctx, w, h, s, lt, C)
      // entrada desde negro
      if (t < 0.6) {
        ctx.globalAlpha = 1 - E.outCubic(t / 0.6)
        ctx.fillStyle = '#000'
        ctx.fillRect(0, 0, w, h)
        ctx.globalAlpha = 1
      }
      GF.fx.grain(ctx, w, h, t, 0.045)
      if (t > total - FADE) {
        ctx.globalAlpha = E.outCubic(P(t, total - FADE, FADE))
        ctx.fillStyle = '#000'
        ctx.fillRect(0, 0, w, h)
        ctx.globalAlpha = 1
      }
    }
  })
})()
