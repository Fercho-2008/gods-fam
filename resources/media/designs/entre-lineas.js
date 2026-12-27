/* GOD'S FAM MEDIA · Entre líneas — vídeo de ~1 min con aspecto de papel impreso.
 * Empieza con la cámara muy cerca de páginas de la Biblia (Reina-Valera 1909, libre de derechos) que cambian cada vez
 * más rápido mientras una palabra resaltada en amarillo se queda fija en el centro. Después, frases que se escriben
 * letra a letra sobre el mismo papel; la última palabra se subraya con rotulador. Transiciones de cámara: desenfoque,
 * deslizar por la página, pasar página y cortes rápidos. Sin música. La palabra y las frases se cambian en la galería. */
'use strict'
;(function () {
  const K = GF.kin
  const E = K.ease
  const P = K.prog
  const clamp = K.clamp
  const SERIF = '"Times New Roman", Georgia, serif'
  const PHRASE = 'Georgia, "Times New Roman", serif'
  const FS = 0.125 // tamaño de la letra de las páginas (respecto al alto)
  const CPS = 15 // letras por segundo al escribir
  const HOLD = 1.9 // segundos que se queda la frase entera
  const BURST = 1.75 // cortes de páginas bajo la palabra resaltada de una frase
  const FADE = 1 // fundido final
  const INTRO = 8.6 // duración del comienzo con las páginas

  // Reina-Valera 1909 (dominio público). Solo es la textura de las páginas.
  const VERSES = [
    '16 Porque de tal manera amó Dios al mundo, que haya dado á su Hijo unigénito, para que todo aquel que en él cree, no se pierda, mas tenga vida eterna.',
    '1 Jehová es mi pastor; nada me faltará. 2 En lugares de delicados pastos me hará yacer: Junto á aguas de reposo me pastoreará.',
    '1 En el principio crió Dios los cielos y la tierra. 2 Y la tierra estaba desordenada y vacía, y las tinieblas estaban sobre la haz del abismo, y el Espíritu de Dios se movía sobre la haz de las aguas.',
    '1 En el principio era el Verbo, y el Verbo era con Dios, y el Verbo era Dios. 2 Este era en el principio con Dios. 3 Todas las cosas por él fueron hechas, y sin él nada de lo que es hecho, fué hecho.',
    '28 Venid á mí todos los que estáis trabajados y cargados, que yo os haré descansar.',
    '13 Todo lo puedo en Cristo que me fortalece.',
    '28 Y sabemos que á los que á Dios aman, todas las cosas les ayudan á bien, es á saber, á los que conforme al propósito son llamados.',
    '4 La caridad es sufrida, es benigna; la caridad no tiene envidia, la caridad no hace sinrazón, no se ensancha; 5 No es injuriosa, no busca lo suyo, no se irrita, no piensa el mal.',
    '1 Dios es nuestro amparo y fortaleza, Nuestro pronto auxilio en las tribulaciones.',
    '31 Mas los que esperan á Jehová tendrán nuevas fuerzas; levantarán las alas como águilas, correrán, y no se cansarán, caminarán, y no se fatigarán.',
    '5 Fíate de Jehová de todo tu corazón, Y no estribes en tu prudencia. 6 Reconócelo en todos tus caminos, Y él enderezará tus veredas.',
    '9 Mira que te mando que te esfuerces y seas valiente: no temas ni desmayes, porque Jehová tu Dios será contigo en donde quiera que fueres.',
    '1 ¡Mirad cuán bueno y cuán delicioso es Habitar los hermanos igualmente en uno!',
    '46 Y perseverando unánimes cada día en el templo, y partiendo el pan en las casas, comían juntos con alegría y con sencillez de corazón.',
    '6 Jesús le dice: Yo soy el camino, y la verdad, y la vida: nadie viene al Padre, sino por mí.',
    '19 Así que ya no sois extranjeros ni advenedizos, sino juntamente ciudadanos con los santos, y domésticos de Dios.',
    '22 Es por la misericordia de Jehová que no somos consumidos, porque nunca decayeron sus misericordias. 23 Nuevas son cada mañana; grande es tu fidelidad.'
  ]

  const SCRIPTS = [
    {
      id: 'bienvenida',
      name: 'Bienvenida',
      scenes: [
        { text: 'familia', layout: 'match' },
        { text: 'Hoy no llegas a cualquier lugar', layout: 'type', tr: 'focus' },
        { text: 'Llegas a casa', layout: 'type', tr: 'scroll', burst: true },
        { text: 'Aquí cada historia importa', layout: 'type', tr: 'turn' },
        { text: 'Ven tal como estás', layout: 'type', tr: 'focus', dark: true },
        { text: 'Aquí caminamos juntos', layout: 'type', tr: 'cuts', burst: true },
        { text: 'Dios tiene algo preparado para ti', layout: 'type', tr: 'scroll', burst: true },
        { text: 'Abre tu corazón', layout: 'type', tr: 'turn', burst: true },
        { text: 'Iglesia Maranatha', cap: 'Bienvenido a la familia', layout: 'final', tr: 'focus' }
      ]
    },
    {
      id: 'empezar',
      name: 'Antes de empezar',
      scenes: [
        { text: 'adorar', layout: 'match' },
        { text: 'Estamos a punto de empezar', layout: 'type', tr: 'focus' },
        { text: 'Busca tu sitio', layout: 'type', tr: 'scroll', burst: true },
        { text: 'Silencia tu móvil', layout: 'type', tr: 'turn' },
        { text: 'Deja fuera las prisas', layout: 'type', tr: 'cuts' },
        { text: 'Prepara tu corazón', layout: 'type', tr: 'focus', dark: true, burst: true },
        { text: 'Vamos a adorar juntos', layout: 'type', tr: 'scroll', burst: true },
        { text: 'Dios está aquí', layout: 'type', tr: 'focus', burst: true },
        { text: 'Iglesia Maranatha', cap: 'El culto empieza ahora', layout: 'final', tr: 'focus' }
      ]
    },
    {
      id: 'serie',
      name: 'Predicación',
      scenes: [
        { text: 'esperanza', layout: 'match' },
        { text: 'Hay palabras que lo cambian todo', layout: 'type', tr: 'focus' },
        { text: 'Una sola puede sostenerte', layout: 'type', tr: 'scroll', burst: true },
        { text: 'En medio de la tormenta', layout: 'type', tr: 'turn', burst: true },
        { text: 'Cuando todo parece perdido', layout: 'type', tr: 'focus', dark: true },
        { text: 'Dios tiene la última palabra', layout: 'type', tr: 'cuts', burst: true },
        { text: 'Abre tu Biblia', layout: 'type', tr: 'scroll', burst: true },
        { text: 'Esperanza', cap: 'Nueva serie · Este domingo', layout: 'final', tr: 'focus' }
      ]
    }
  ]

  // ───────────── duración de cada escena
  const TRD = { focus: 0.9, scroll: 0.85, turn: 0.95, cuts: 0.45, none: 0 }
  const trOf = (s) => (s.tr in TRD ? TRD[s.tr] : TRD.focus)
  const typeStart = (s) => trOf(s) * 0.7 + 0.15
  const heroOf = (text) => String(text || '').replace(/\//g, ' ').trim().split(/\s+/).pop() || ''
  const chars = (s) => String(s.text || '').replace(/\//g, '').length
  function durOf(s) {
    if (s.layout === 'match') return INTRO
    if (s.layout === 'burst') return BURST
    const typed = typeStart(s) + chars(s) / CPS
    if (s.layout === 'final') return typed + 0.3 + 0.7 + 1.4 + 3.2 + FADE
    return Math.max(4.4, typed + 0.3 + 0.5 + HOLD)
  }
  function plan(opts) {
    const scenes = opts && opts.scenes && opts.scenes.length ? opts.scenes : SCRIPTS[0].scenes
    // tras las frases con «burst», la cámara centra la palabra resaltada y las páginas cambian bajo ella
    const list = []
    for (const s of scenes) {
      list.push(s)
      if (s.burst && s.layout === 'type') {
        const kw = heroOf(s.text)
        if (kw) list.push({ layout: 'burst', kw, size: phraseLayout(mctx, 1920, 1080, s.text || '').fs / 1080, seed: 40 + list.length * 13, tr: 'none' })
      }
    }
    let T = 0
    return list.map((s) => {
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

  // ───────────── colores: [papel, tinta, rotulador, papel oscuro]
  function colorsOf(stops) {
    const s = (stops || []).filter((c) => /^#[0-9a-f]{6}$/i.test(c))
    const paper = s[0] || '#efe9dc'
    const ink = s[1] || '#1d1a16'
    const mark = s[2] || '#f7d531'
    const dark = s[3] || (K.contrast(paper, '#000000') > K.contrast(paper, '#ffffff') ? '#1b1a1f' : '#efe9dc')
    const markInk = K.contrast(mark, '#141414') > K.contrast(mark, '#f5f5f5') ? '#141414' : '#f5f5f5'
    return { paper, ink, mark, dark, markInk }
  }
  const isLight = (c) => K.contrast(c, '#000000') > K.contrast(c, '#ffffff')

  // ───────────── medidas de palabras (a 100 px) y lienzos auxiliares
  const mctx = new OffscreenCanvas(8, 8).getContext('2d')
  const WW = new Map()
  function ww(word, k = 'n') {
    const key = k + word
    let v = WW.get(key)
    if (v == null) {
      mctx.font = `${{ n: '400', b: '700', bi: 'italic 700', i: 'italic 400' }[k]} 100px ${SERIF}`
      v = mctx.measureText(word).width
      WW.set(key, v)
    }
    return v
  }
  const scratch = {}
  function canvasOf(name, w, h) {
    let c = scratch[name]
    if (!c) c = scratch[name] = new OffscreenCanvas(w, h)
    if (c.width !== w || c.height !== h) {
      c.width = w
      c.height = h
    }
    const g = c.getContext('2d')
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.globalAlpha = 1
    g.globalCompositeOperation = 'source-over'
    g.filter = 'none'
    return g
  }

  /*
   * Texto de las páginas: SIEMPRE versículos reales donde la palabra sale de verdad (decisión del usuario: nada de
   * meter la palabra en mitad de otra frase). Con un GOD'S FAM que lo permite, se buscan en la Biblia que usa la
   * iglesia (gfShop.verses); si no, en los versículos de muestra de arriba. Si la palabra no sale en la Biblia, la
   * página la pone como título, con versículos reales alrededor.
   */
  const BUILTIN = VERSES.join(' ')
  const SRC = { words: Object.create(null), fill: [], bible: '' }
  const foldS = (t) => t.normalize('NFC').split('').map((c) => c.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().charAt(0) || c).join('')
  const isL = (c) => !!c && /[\p{L}\p{N}]/u.test(c)
  function occurrences(text, word, max) {
    const t = foldS(text)
    const w = foldS(word.trim())
    const out = []
    if (!w) return out
    for (let i = t.indexOf(w); i >= 0 && out.length < max; i = t.indexOf(w, i + 1)) if (!isL(t[i - 1]) && !isL(t[i + w.length])) out.push({ ctx: text, at: i, len: w.length, ref: '' })
    return out
  }
  const contextsFor = (kw) => SRC.words[kw] || occurrences(BUILTIN, kw, 24)
  const fillFor = (n) => (SRC.fill.length ? SRC.fill[n % SRC.fill.length].ctx : BUILTIN)
  const toks = new Map()
  function tokensOf(text) {
    let t = toks.get(text)
    if (t) return t
    if (toks.size > 300) toks.clear()
    t = []
    const re = /\S+/g
    let m
    while ((m = re.exec(text))) t.push({ t: m[0], i: m.index })
    toks.set(text, t)
    return t
  }

  /*
   * Página: lista de trozos de texto colocados respecto a la palabra (que queda siempre en el centro de la pantalla).
   * Medidas en «altos de pantalla». Cada página tiene un estilo distinto, como en un montaje de recortes:
   *  - cerca: texto normal muy grande que se sale por los lados
   *  - cita: el versículo en negrita entre comillas, con un párrafo pequeño encima y debajo, una raya fina y la cita
   *  - cursiva: como «cerca» pero en cursiva negrita
   *  - título: la palabra no sale en la Biblia; va sola en negrita, con versículos alrededor
   */
  const FONTS = { n: '400', b: '700', bi: 'italic 700', i: 'italic 400' }
  const fontOf = (k, px) => `${FONTS[k]} ${px}px ${SERIF}`
  const pages = new Map()
  function pageOf(seed, kw, ratio, force, size) {
    const key = seed + '|' + kw + '|' + ratio.toFixed(2) + '|' + (force || '') + '|' + (size || '')
    let pg = pages.get(key)
    if (pg) return pg
    if (pages.size > 400) pages.clear()
    const rnd = GF.rand(1000 + seed * 7919)
    const roll = rnd()
    const list = kw ? contextsFor(kw) : []
    const titled = !!kw && !list.length
    const style = titled ? 'titulo' : force || (seed === 0 ? 'cerca' : roll < 0.45 ? 'cerca' : roll < 0.8 ? 'cita' : 'cursiva')
    const sp = (k) => ww('\u00a0', k)
    const wOf = (t, k) => t.split(' ').reduce((a, x, i) => a + (i ? sp(k) : 0) + ww(x, k), 0)
    const runs = []
    let kwRun = null
    /** Líneas seguidas de una lista de palabras (de i en adelante), de hasta Lu unidades. */
    const forward = (T, i, k, Lu, n) => {
      const lines = []
      while (lines.length < n && i < T.length) {
        const out = []
        let wd = 0
        while (i < T.length) {
          const add = (out.length ? sp(k) : 0) + ww(T[i].t, k)
          if (out.length && wd + add > Lu) break
          out.push(T[i++].t)
          wd += add
        }
        lines.push(out.join(' '))
      }
      return lines
    }
    /** Las n líneas que acaban justo antes de la palabra i (para el texto de encima), de arriba abajo. */
    const backward = (T, i, k, Lu, n) => {
      const lines = []
      while (lines.length < n && i >= 0) {
        const out = []
        let wd = 0
        while (i >= 0) {
          const add = (out.length ? sp(k) : 0) + ww(T[i].t, k)
          if (out.length && wd + add > Lu) break
          out.unshift(T[i--].t)
          wd += add
        }
        lines.unshift(out.join(' '))
      }
      return lines
    }
    // el trozo con la palabra (cada página uno distinto) y la palabra partida en signo-antes / palabra / signo-después
    const c = list.length ? list[seed % list.length] : null
    let T = null
    let m = -1
    let pre = ''
    let word = kw
    let post = ''
    if (c) {
      T = tokensOf(c.ctx)
      m = T.findIndex((x) => x.i <= c.at && c.at < x.i + x.t.length)
      const tk = T[m]
      pre = tk.t.slice(0, c.at - tk.i)
      word = c.ctx.substr(c.at, c.len)
      post = tk.t.slice(c.at - tk.i + c.len)
    }
    if (style === 'titulo') {
      // la palabra sola, en negrita, como el título de una sección; versículos reales encima y debajo
      const k = 'b'
      const s = size || FS * 1.1
      const kwW = ww(word, k)
      kwRun = { f: k, s, x: -((kwW / 2) * s) / 100, y: s * 0.33, t: word, w: kwW, d: 0 }
      const F = tokensOf(fillFor(seed))
      const s2 = FS * (0.7 + rnd() * 0.25)
      const lead2 = s2 * 1.55
      const Lu = (ratio * 1.25 * 100) / s2
      const x0 = -ratio * (0.55 + rnd() * 0.15)
      const cut = Math.floor(F.length * (0.3 + rnd() * 0.3))
      const above = backward(F, cut - 1, 'n', Lu, 4)
      above.forEach((t, j) => runs.push({ f: 'n', s: s2, x: x0, y: -s * 0.9 - (above.length - 1 - j) * lead2, t, d: 1 + (above.length - 1 - j) * 0.9 }))
      forward(F, cut, 'n', Lu, 4).forEach((t, j) => runs.push({ f: 'n', s: s2, x: x0, y: s * 1.3 + s2 * 0.8 + j * lead2, t, d: 1 + j * 0.9 }))
    } else if (style === 'cita' && c) {
      const k = rnd() < 0.5 ? 'b' : 'bi'
      const s = FS * (0.95 + rnd() * 0.25)
      const lead = s * 1.13
      const colU = (ratio * 0.6 * 100) / s
      // la cita: unas palabras antes de la palabra y bastantes después, entre comillas
      const qs = Math.max(0, m - Math.floor(rnd() * 4))
      const qe = Math.min(T.length - 1, m + 9 + Math.floor(rnd() * 8))
      const words = []
      for (let i = qs; i <= qe; i++) words.push(i === m ? { pre, w: word, post } : { t: T[i].t })
      words[0].t != null ? (words[0].t = '\u201c' + words[0].t) : (words[0].pre = '\u201c' + words[0].pre)
      const last = words[words.length - 1]
      last.t != null ? (last.t += '\u201d') : (last.post += '\u201d')
      const wid = (x) => (x.t != null ? ww(x.t, k) : ww(x.pre, k) + ww(x.w, k) + ww(x.post, k))
      const lines = []
      let cur = []
      let wd = 0
      for (const x of words) {
        const add = (cur.length ? sp(k) : 0) + wid(x)
        if (cur.length && wd + add > colU) {
          lines.push(cur)
          cur = []
          wd = 0
        }
        wd += (cur.length ? sp(k) : 0) + wid(x)
        cur.push(x)
      }
      if (cur.length) lines.push(cur)
      const L = lines.findIndex((ln) => ln.some((x) => x.w != null))
      const lnK = lines[L]
      const iK = lnK.findIndex((x) => x.w != null)
      const beforeTxt = lnK.slice(0, iK).map((x) => x.t).join(' ')
      const bw = beforeTxt ? wOf(beforeTxt, k) + sp(k) : 0
      const kwW = ww(word, k)
      const x0 = -((bw + ww(pre, k) + kwW / 2) * s) / 100
      const kx = x0 + ((bw + ww(pre, k)) * s) / 100
      const sc = s / 100
      const yOf = (j) => (j - L) * lead + s * 0.33
      lines.forEach((ln, j) => {
        if (j === L) return
        runs.push({ f: k, s, x: x0, y: yOf(j), t: ln.map((x) => (x.t != null ? x.t : x.pre + x.w + x.post)).join(' '), d: Math.abs(j - L) * 0.7 })
      })
      if (beforeTxt || pre) runs.push({ f: k, s, x: x0, y: yOf(L), t: (beforeTxt ? beforeTxt + ' ' : '') + pre, d: 0 })
      kwRun = { f: k, s, x: kx, y: yOf(L), t: word, w: kwW, d: 0 }
      const restTxt = lnK.slice(iK + 1).map((x) => x.t).join(' ')
      if (post || restTxt) runs.push({ f: k, s, x: kx + (post ? kwW * sc : (kwW + sp(k)) * sc), y: yOf(L), t: post + (post && restTxt ? ' ' : '') + restTxt, d: 0.25 })
      // párrafo pequeño encima (lo que va antes en la Biblia), raya fina, la cita y el párrafo de después
      const s2 = FS * 0.33
      const lead2 = s2 * 1.5
      const col2 = (colU * s) / s2
      const top = yOf(0) - s
      runs.push({ rule: true, x: x0, y: top + s * 0.02, w: colU * sc, d: 0.9 })
      const above = backward(T, qs - 1, 'n', col2, 9)
      above.forEach((t, j) => runs.push({ f: 'n', s: s2, x: x0, y: top - s * 0.3 - (above.length - 1 - j) * lead2, t, d: 1.3 + (above.length - 1 - j) * 0.35 }))
      const y2 = yOf(lines.length - 1) + s * 0.9
      if (c.ref) runs.push({ f: 'i', s: s2 * 1.15, x: x0, y: y2, t: c.ref, d: 1.2 })
      forward(T, qe + 1, 'n', col2, 7).forEach((t, j) => runs.push({ f: 'n', s: s2, x: x0, y: y2 + s2 * 0.9 + (j + 1) * lead2, t, d: 1.8 + j * 0.35 }))
    } else {
      // cerca / cursiva (y páginas sin palabra: texto de relleno)
      const k = style === 'cursiva' ? 'bi' : 'n'
      const s = style === 'cursiva' ? FS * 1.05 : size || (seed === 0 ? FS : FS * (0.85 + rnd() * 0.45))
      const sc = s / 100
      const lead = s * (1.52 + rnd() * 0.12)
      const Lu = (1.32 * ratio * 100) / s
      const n = Math.ceil(0.55 / lead) + 1
      if (!c) {
        const F = tokensOf(fillFor(seed))
        const x0 = -ratio * (0.6 + rnd() * 0.1)
        forward(F, Math.floor(F.length * rnd() * 0.4), k, Lu, 2 * n + 1).forEach((t, j) => runs.push({ f: k, s, x: x0, y: (j - n) * lead + s * 0.33, t, d: Math.abs(j - n) }))
      } else {
        // línea de la palabra: palabras de antes hasta llenar algo menos de media línea, la palabra y las de después
        const target = Lu * (0.46 + rnd() * 0.1)
        let i = m - 1
        const before = []
        let bw = 0
        while (i >= 0 && bw < target) {
          bw += (before.length ? sp(k) : 0) + ww(T[i].t, k)
          before.unshift(T[i--].t)
        }
        const gap = before.length ? sp(k) : 0
        const kwW = ww(word, k)
        const x0 = -((bw + gap + ww(pre, k) + kwW / 2) * sc)
        const kx = x0 + (bw + gap + ww(pre, k)) * sc
        if (before.length || pre) runs.push({ f: k, s, x: x0, y: s * 0.33, t: before.join(' ') + (before.length ? ' ' : '') + pre, d: 0 })
        kwRun = { f: k, s, x: kx, y: s * 0.33, t: word, w: kwW, d: 0 }
        let j2 = m + 1
        const after = []
        let aw = bw + gap + ww(pre, k) + kwW + ww(post, k)
        while (j2 < T.length && aw < Lu) {
          aw += sp(k) + ww(T[j2].t, k)
          after.push(T[j2++].t)
        }
        const rest = post + (post && after.length ? ' ' : '') + after.join(' ')
        if (rest) runs.push({ f: k, s, x: kx + (post ? kwW * sc : (kwW + sp(k)) * sc), y: s * 0.33, t: rest, d: 0 })
        const above = backward(T, i, k, Lu, n)
        above.forEach((t, j) => runs.push({ f: k, s, x: x0, y: -(above.length - j) * lead + s * 0.33, t, d: above.length - j }))
        forward(T, j2, k, Lu, n).forEach((t, j) => runs.push({ f: k, s, x: x0, y: (j + 1) * lead + s * 0.33, t, d: j + 1 }))
      }
    }
    pg = { runs, kw: kwRun, style, tint: (rnd() - 0.5) * 0.08, lightX: rnd(), inkA: 0.8 + rnd() * 0.18 }
    pages.set(key, pg)
    return pg
  }

  /** Pide a GOD'S FAM los versículos reales de las palabras del guion (antes de enseñar o crear el vídeo). */
  async function prepare(opts) {
    if (!window.gfShop || typeof window.gfShop.verses !== 'function') return
    const want = plan(opts).flatMap((s) => (s.layout === 'match' ? [String(s.text || '').trim()] : s.layout === 'burst' ? [s.kw] : [])).filter(Boolean)
    const missing = want.filter((w) => !SRC.words[w])
    if (!missing.length && SRC.fill.length) return
    try {
      const r = await window.gfShop.verses(missing.length ? missing : want.slice(0, 1))
      if (!r) return
      Object.assign(SRC.words, r.words || {})
      if (r.fill && r.fill.length) SRC.fill = r.fill
      SRC.bible = r.bible || ''
      pages.clear()
    } catch {
      /* sin Biblias o programa antiguo: se queda el texto de muestra */
    }
  }
  /** Trazo de rotulador: bordes un poco irregulares; p = cuánto se ha pintado (de izquierda a derecha). */
  function marker(g, x, y, wd, ht, p, C, seed, onLight) {
    if (p <= 0) return
    const r = GF.rand(seed)
    const n = 7
    const end = x + wd * p
    g.save()
    g.globalCompositeOperation = onLight ? 'multiply' : 'source-over'
    g.globalAlpha = 0.93
    g.fillStyle = C.mark
    g.beginPath()
    g.moveTo(x, y + (r() - 0.5) * ht * 0.08)
    for (let i = 1; i <= n; i++) g.lineTo(x + (end - x) * (i / n), y + (r() - 0.5) * ht * 0.07)
    g.lineTo(end + ht * 0.06, y + ht * 0.5)
    for (let i = n; i >= 0; i--) g.lineTo(x + (end - x) * (i / n) - ht * 0.03, y + ht + (r() - 0.5) * ht * 0.07)
    g.closePath()
    g.fill()
    // vetas del rotulador
    g.globalAlpha = 0.12
    g.fillStyle = '#ffffff'
    g.fillRect(x, y + ht * 0.22, end - x, ht * 0.05)
    g.fillRect(x, y + ht * 0.68, end - x, ht * 0.035)
    g.restore()
  }

  /** Papel liso con una luz suave que cambia un poco en cada página. */
  function paperBg(g, w, h, color, tint, lx) {
    g.fillStyle = color
    g.fillRect(0, 0, w, h)
    const gr = g.createRadialGradient(w * (0.2 + lx * 0.6), -h * 0.2, 0, w * 0.5, h * 0.5, w * 0.9)
    gr.addColorStop(0, `rgba(255,255,255,${0.1 + Math.max(0, tint)})`)
    gr.addColorStop(1, `rgba(0,0,0,${0.12 + Math.max(0, -tint)})`)
    g.fillStyle = gr
    g.fillRect(0, 0, w, h)
  }

  /**
   * Dibuja una página. o.kw = palabra del centro; o.hp = cuánto está resaltada; o.focus = cuánto se desenfoca lo que
   * está lejos de la palabra (1 normal); o.blur = desenfoque de todo; o.fade = cuánto se apaga lo demás.
   */
  function drawPage(g, w, h, seed, o, C, ink, bg) {
    const pg = pageOf(seed, o.kw || '', w / h, o.force, o.size)
    paperBg(g, w, h, bg, pg.tint, pg.lightX)
    g.textBaseline = 'alphabetic'
    g.textAlign = 'left'
    const kr = pg.kw
    if (o.kw && o.hp > 0 && kr) {
      const s = kr.s * h
      marker(g, w / 2 + kr.x * h - s * 0.13, h / 2 + kr.y * h - s * 0.86, (kr.w * s) / 100 + s * 0.26, s * 1.13, o.hp, C, 77, isLight(bg))
    }
    const focus = o.focus == null ? 1 : o.focus
    for (const r of pg.runs) {
      const Y = h / 2 + r.y * h
      if (Y < -h * 0.2 || Y > h * 1.2) continue
      const b = (o.blur || 0) + h * 0.0045 * Math.pow(r.d, 1.25) * focus
      g.filter = b > 0.4 ? `blur(${b.toFixed(1)}px)` : 'none'
      g.globalAlpha = pg.inkA * Math.max(0.3, 1 - 0.06 * r.d) * (r.d === 0 ? 1 : 1 - (o.fade || 0))
      g.fillStyle = ink
      if (r.rule) g.fillRect(w / 2 + r.x * h, Y, r.w * h, Math.max(1, h * 0.0018))
      else {
        g.font = fontOf(r.f, r.s * h)
        g.fillText(r.t, w / 2 + r.x * h, Y)
      }
    }
    if (o.kw && kr) {
      g.filter = (o.blur || 0) > 0.4 ? `blur(${o.blur.toFixed(1)}px)` : 'none'
      g.globalAlpha = 1
      g.fillStyle = o.hp > 0.5 ? C.markInk : ink
      g.font = fontOf(kr.f, kr.s * h)
      g.fillText(kr.t, w / 2 + kr.x * h, h / 2 + kr.y * h)
    }
    g.filter = 'none'
    g.globalAlpha = 1
  }
  /** Profundidad de campo: los bordes de la imagen, desenfocados. */
  function edgeBlur(g, w, h, amt) {
    if (amt < 0.5) return
    // a mitad de tamaño (va desenfocado: no se nota y cuesta la cuarta parte). La imagen se amplía con sus bordes
    // estirados (sin transparencia fuera) para que el desenfoque no haga marcos.
    const r = 0.5
    const sw = Math.round(w * r)
    const shh = Math.round(h * r)
    const a = amt * r
    const m = Math.ceil(a * 3)
    const W = sw + 2 * m
    const H = shh + 2 * m
    const pad = canvasOf('pad', W, H)
    pad.drawImage(g.canvas, m, m, sw, shh)
    pad.drawImage(pad.canvas, m, m, 1, shh, 0, m, m, shh)
    pad.drawImage(pad.canvas, m + sw - 1, m, 1, shh, sw + m, m, m, shh)
    pad.drawImage(pad.canvas, 0, m, W, 1, 0, 0, W, m)
    pad.drawImage(pad.canvas, 0, shh + m - 1, W, 1, 0, shh + m, W, m)
    const d = canvasOf('dof', W, H)
    d.filter = `blur(${a.toFixed(1)}px)`
    d.drawImage(pad.canvas, 0, 0)
    d.filter = 'none'
    d.globalCompositeOperation = 'destination-in'
    d.save()
    d.translate(W / 2, H / 2)
    d.scale(1, shh / sw)
    const gr = d.createRadialGradient(0, 0, sw * 0.18, 0, 0, sw * 0.62)
    gr.addColorStop(0, 'rgba(0,0,0,0)')
    gr.addColorStop(1, 'rgba(0,0,0,1)')
    d.fillStyle = gr
    d.fillRect(-sw, -sw, sw * 2, sw * 2)
    d.restore()
    g.save()
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.imageSmoothingQuality = 'high'
    g.drawImage(d.canvas, m, m, sw, shh, 0, 0, w, h)
    g.restore()
  }

  // ───────────── comienzo: páginas que cambian bajo la palabra
  const CUTS = (() => {
    const out = []
    let t = 1.5
    let dt = 0.34
    while (t < INTRO - 2.4) {
      out.push(t)
      dt = Math.max(0.075, dt * 0.85)
      t += dt
    }
    return out
  })()
  function camera(g, w, h, z, dx, dy) {
    g.translate(w / 2 + dx, h / 2 + dy)
    g.scale(z, z)
    g.translate(-w / 2, -h / 2)
  }
  function sceneMatch(g, w, h, s, lt, C) {
    let k = 0
    while (k < CUTS.length && lt >= CUTS[k]) k++
    const kw = String(s.text || '').trim() || 'familia'
    const end0 = s.D - 2.3
    const push = E.inOutQuart(P(lt, end0, 2.3))
    const z = 1.012 + 0.06 * clamp(lt / s.D) + push * 0.9
    g.save()
    camera(g, w, h, z, Math.sin(lt * 1.3) * w * 0.002, Math.cos(lt * 1.1) * h * 0.002)
    drawPage(g, w, h, k, { kw, hp: E.outCubic(P(lt, 0.6, 0.55)), focus: 1 + push * 2.5, blur: (1 - E.outCubic(P(lt, 0, 1))) * h * 0.02, fade: push * 0.6 }, C, C.ink, C.paper)
    g.restore()
    edgeBlur(g, w, h, h * (0.011 + push * 0.01))
  }

  // ───────────── frases que se escriben
  const layouts = new Map()
  function phraseLayout(g, w, h, text) {
    const key = text + '|' + w + 'x' + h
    let L = layouts.get(key)
    if (L) return L
    if (layouts.size > 200) layouts.clear()
    let lines = String(text).split('/').map((x) => x.trim()).filter(Boolean)
    if (!lines.length) lines = ['']
    g.save()
    const fontAt = (px) => `400 ${px}px ${PHRASE}`
    g.font = fontAt(100)
    if (lines.length === 1 && g.measureText(lines[0]).width * (h * 0.2 / 100) > w * 0.82) {
      const t = lines[0]
      const spaces = [...t.matchAll(/ /g)].map((m) => m.index)
      if (spaces.length) {
        const cut = spaces.sort((a, b) => Math.abs(a - t.length / 2) - Math.abs(b - t.length / 2))[0]
        lines = [t.slice(0, cut), t.slice(cut + 1)]
      }
    }
    const widest = Math.max(1, ...lines.map((l) => g.measureText(l).width))
    const fs = Math.min(h * 0.2, (w * 0.82 * 100) / widest)
    g.font = fontAt(fs)
    let n0 = 0
    const out = lines.map((t) => {
      const xs = [0]
      for (let i = 1; i <= t.length; i++) xs.push(g.measureText(t.slice(0, i)).width)
      const r = { t, xs, w: xs[t.length], n0 }
      n0 += t.length
      return r
    })
    g.restore()
    L = { lines: out, fs, font: fontAt(fs), total: n0 }
    layouts.set(key, L)
    return L
  }
  function scenePhrase(g, w, h, s, idx, lt, C, final) {
    const dark = !!s.dark
    const bg = dark ? C.dark : C.paper
    const ink = dark ? C.paper : C.ink
    const L = phraseLayout(g, w, h, s.text || '')
    const fs = L.fs
    const n = L.lines.length
    const lh = fs * 1.28
    const top = h / 2 - ((n - 1) * lh) / 2 + fs * 0.34 - (final && s.cap ? fs * 0.35 : 0)
    const TS = typeStart(s)
    const cps = final ? CPS * 1.3 : CPS
    const typedEnd = TS + L.total / cps
    const HL = typedEnd + 0.3
    const hp = E.inOutQuart(P(lt, HL, final ? 0.75 : 0.5))
    // cámara: acercamiento lento y un poco de seguimiento de la escritura
    const typedK = clamp((lt - TS) / Math.max(0.01, typedEnd - TS))
    const z = 1 + 0.1 * E.outCubic(clamp(lt / s.D))
    g.save()
    paperBg(g, w, h, bg, 0, 0.3 + (idx % 3) * 0.2)
    // páginas detrás, muy desenfocadas, por encima y por debajo de la frase
    const pg = pageOf(500 + idx, '', w / h, 'cerca')
    g.fillStyle = ink
    g.filter = `blur(${(h * 0.007).toFixed(1)}px)`
    const band = (n * lh) / 2 + fs * 0.6
    for (const r of pg.runs) {
      const y = h / 2 + (r.y - FS * 0.6) * h + lt * h * 0.004
      if (Math.abs(y - h / 2) < band || y < -h * 0.1 || y > h * 1.1) continue
      g.globalAlpha = 0.3 * Math.max(0.4, 1 - r.d * 0.08)
      g.font = fontOf(r.f, r.s * h)
      g.fillText(r.t, w / 2 + r.x * h - (idx % 4) * w * 0.05, y)
    }
    g.filter = 'none'
    g.globalAlpha = 1
    const lastLine = L.lines[n - 1]
    const caretPos = (() => {
      const c = Math.floor(clamp(lt - TS, 0, 1e9) * cps)
      for (let i = 0; i < n; i++) {
        const ln = L.lines[i]
        if (c <= ln.n0 + ln.t.length) return { i, k: clamp(c - ln.n0, 0, ln.t.length) }
      }
      return { i: n - 1, k: lastLine.t.length }
    })()
    const lineX = (ln) => w / 2 - ln.w / 2
    const camX = (lineX(L.lines[caretPos.i]) + L.lines[caretPos.i].xs[caretPos.k] - w / 2) * 0.06 * (1 - E.outCubic(P(lt, typedEnd, 1.2)))
    // palabra que se resalta: la última (o toda la frase en el final)
    const sp = lastLine.t.lastIndexOf(' ')
    const heroFrom = final ? 0 : sp + 1
    const hx = lineX(lastLine) + lastLine.xs[heroFrom]
    const hw = lastLine.w - lastLine.xs[heroFrom]
    const hy = top + (n - 1) * lh
    // golpe al pasar el rotulador
    const punch = Math.sin(Math.PI * P(lt, HL + 0.25, 0.4)) * 0.035
    // si después vienen los cortes de páginas: la cámara lleva la palabra al centro (donde estará en la página)
    const al = s.burst ? E.inOutQuart(P(lt, s.D - 0.55, 0.55)) : 0
    const zz = z + punch
    if (al > 0) {
      const zA = zz + (1 - zz) * al
      g.translate(((w / 2 - (hx + hw / 2)) * al), ((h / 2 + fs * 0.33 - hy) * al))
      camera(g, w, h, zA, -camX * (1 - al), 0)
    } else camera(g, w, h, zz, -camX, 0)
    const box = final
      ? { x: w / 2 - Math.max(...L.lines.map((l) => l.w)) / 2 - fs * 0.14, y: top - fs * 0.86, w: Math.max(...L.lines.map((l) => l.w)) + fs * 0.28, h: (n - 1) * lh + fs * 1.14 }
      : { x: hx - fs * 0.12, y: hy - fs * 0.86, w: hw + fs * 0.24, h: fs * 1.13 }
    marker(g, box.x, box.y, box.w, box.h, hp, C, 31 + idx, isLight(bg))
    g.font = L.font
    g.textBaseline = 'alphabetic'
    g.textAlign = 'left'
    const drawChars = (color, onlyHero) => {
      for (let i = 0; i < n; i++) {
        const ln = L.lines[i]
        const y = top + i * lh
        const x = lineX(ln)
        for (let c = 0; c < ln.t.length; c++) {
          if (onlyHero && !(final || (i === n - 1 && c >= heroFrom))) continue
          const tc = TS + (ln.n0 + c) / cps
          const a = clamp((lt - tc) / 0.12)
          if (a <= 0) break
          g.globalAlpha = a
          g.fillStyle = color
          g.fillText(ln.t[c], x + ln.xs[c], y + (1 - a) * fs * 0.06)
        }
      }
      g.globalAlpha = 1
    }
    drawChars(ink, false)
    if (hp > 0) {
      // donde ya ha pasado el rotulador, la palabra va en el color que mejor se lee sobre él
      g.save()
      g.beginPath()
      g.rect(box.x, box.y, box.w * hp, box.h)
      g.clip()
      drawChars(C.markInk, true)
      g.restore()
    }
    // cursor: mientras escribe y parpadeando hasta que pasa el rotulador
    if (lt < HL && lt > TS - 0.4 && (lt < typedEnd || Math.floor(lt * 2.4) % 2 === 0)) {
      const ln = L.lines[caretPos.i]
      g.fillStyle = ink
      g.fillRect(lineX(ln) + ln.xs[caretPos.k] + fs * 0.05, top + caretPos.i * lh - fs * 0.78, Math.max(2, fs * 0.045), fs * 0.95)
    }
    // frase pequeña del final
    if (final && s.cap) {
      const k = E.outCubic(P(lt, HL + 0.6, 1.2))
      const cs = h * 0.064
      g.globalAlpha = k
      g.font = `italic 400 ${cs}px ${PHRASE}`
      g.textAlign = 'center'
      if ('letterSpacing' in g) g.letterSpacing = `${(cs * (0.12 + (1 - k) * 0.25)).toFixed(1)}px`
      g.fillStyle = ink
      g.fillText(String(s.cap), w / 2, top + (n - 1) * lh + fs * 0.62 + cs * 1.6 + (1 - k) * cs * 0.6)
      if ('letterSpacing' in g) g.letterSpacing = '0px'
      g.globalAlpha = 1
    }
    g.restore()
    edgeBlur(g, w, h, h * 0.01)
  }

  /**
   * Cortes de páginas bajo la palabra resaltada de la frase anterior: la primera página tiene la palabra en el mismo
   * sitio y tamaño en que la dejó la frase (corte invisible); después cambian cada vez más despacio y la cámara se
   * acerca y desenfoca para dar paso a la frase siguiente.
   */
  const BCUTS = (() => {
    const out = [0]
    let t = 0
    let dt = 0.075
    while (t < BURST - 0.55) {
      t += dt
      dt *= 1.1
      out.push(t)
    }
    return out
  })()
  function sceneBurst(g, w, h, s, lt, C) {
    let k = 0
    while (k + 1 < BCUTS.length && lt >= BCUTS[k + 1]) k++
    const push = E.inOutQuart(P(lt, BURST - 0.5, 0.5))
    const z = 1 + 0.07 * E.outCubic(clamp(lt / BURST)) + push * 0.25
    g.save()
    camera(g, w, h, z, 0, 0)
    drawPage(g, w, h, s.seed + k, { kw: s.kw, hp: 1, focus: 1 + push * 2, fade: push * 0.4, force: k === 0 ? 'cerca' : undefined, size: k === 0 ? s.size : undefined }, C, C.ink, C.paper)
    g.restore()
    edgeBlur(g, w, h, h * (0.011 + push * 0.012))
  }

  function drawScene(g, w, h, s, idx, lt, C) {
    if (s.layout === 'match') sceneMatch(g, w, h, s, lt, C)
    else if (s.layout === 'burst') sceneBurst(g, w, h, s, lt, C)
    else scenePhrase(g, w, h, s, idx, lt, C, s.layout === 'final')
  }

  // ───────────── transiciones (la escena anterior sigue quieta mientras entra la nueva)
  function transition(ctx, w, h, sc, i, lt, C) {
    const s = sc[i]
    const prev = sc[i - 1]
    const p = clamp(lt / trOf(s))
    const kind = s.tr || 'focus'
    if (kind === 'cuts') {
      // cortes rápidos de páginas sueltas antes de la frase nueva
      const k = Math.floor(lt / 0.075)
      ctx.save()
      camera(ctx, w, h, 1.15 + k * 0.04, 0, 0)
      drawPage(ctx, w, h, 300 + i * 10 + k, { focus: 1.6 }, C, C.ink, C.paper)
      ctx.restore()
      edgeBlur(ctx, w, h, h * 0.014)
      return
    }
    const A = canvasOf('A', w, h)
    drawScene(A, w, h, prev, i - 1, prev.D + lt, C)
    const B = canvasOf('B', w, h)
    drawScene(B, w, h, s, i, lt, C)
    const e = E.inOutQuart(p)
    if (kind === 'focus') {
      const bmax = h * 0.03
      ctx.filter = `blur(${(Math.sin(Math.PI * p) * bmax).toFixed(1)}px)`
      ctx.drawImage(A.canvas, 0, 0, w, h)
      ctx.globalAlpha = E.inOutQuart(clamp((p - 0.3) / 0.4))
      ctx.drawImage(B.canvas, 0, 0, w, h)
      ctx.globalAlpha = 1
      ctx.filter = 'none'
    } else if (kind === 'scroll') {
      const dy = h * 0.75
      ctx.fillStyle = s.dark ? C.dark : C.paper
      ctx.fillRect(0, 0, w, h)
      ctx.filter = `blur(${(Math.sin(Math.PI * p) * h * 0.008).toFixed(1)}px)`
      ctx.globalAlpha = 1 - e
      ctx.drawImage(A.canvas, 0, -e * dy, w, h)
      ctx.globalAlpha = e
      ctx.drawImage(B.canvas, 0, (1 - e) * dy, w, h)
      ctx.globalAlpha = 1
      ctx.filter = 'none'
    } else {
      // pasar página: la anterior se dobla hacia la izquierda y deja ver la nueva
      ctx.drawImage(B.canvas, 0, 0, w, h)
      const X = (1 - e) * w
      const curl = Math.min(e, 1 - e) * w * 0.3
      const sh = ctx.createLinearGradient(X, 0, X + curl * 1.6 + w * 0.04, 0)
      sh.addColorStop(0, 'rgba(0,0,0,0.35)')
      sh.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = sh
      ctx.fillRect(X, 0, curl * 1.6 + w * 0.04, h)
      ctx.save()
      ctx.beginPath()
      ctx.rect(0, 0, X, h)
      ctx.clip()
      ctx.drawImage(A.canvas, 0, 0, w, h)
      ctx.restore()
      if (curl > 1) {
        const back = ctx.createLinearGradient(X - curl, 0, X, 0)
        back.addColorStop(0, prev.dark ? C.dark : C.paper)
        back.addColorStop(0.7, '#ffffff')
        back.addColorStop(1, 'rgba(0,0,0,0.25)')
        ctx.globalAlpha = 0.92
        ctx.fillStyle = back
        ctx.fillRect(X - curl, 0, curl, h)
        ctx.globalAlpha = 1
      }
    }
  }

  GF.design({
    id: 'entre-lineas',
    tab: 'videos',
    name: 'Entre líneas',
    desc: 'Páginas de la Biblia muy de cerca que cambian bajo una palabra resaltada; después, frases que se escriben sobre el papel. Elegante y con mucho ritmo, de un minuto aproximadamente.',
    stillAt: 1.6,
    scripts: SCRIPTS,
    length: lengthOf,
    prepare,
    palettes: [
      { name: 'Clásico', stops: ['#efe9dc', '#1d1a16', '#f7d531', '#1b1a1f'] },
      { name: 'Blanco', stops: ['#f7f6f2', '#141414', '#ffd83a', '#16171b'] },
      { name: 'Antiguo', stops: ['#e4d3b0', '#2a1c10', '#f2a33a', '#22170f'] },
      { name: 'Rosa', stops: ['#f7f1ee', '#1c1418', '#ff9ac1', '#1d1418'] },
      { name: 'Menta', stops: ['#eef3ee', '#12201a', '#7fe0b0', '#13201b'] },
      { name: 'Noche', stops: ['#1c1d22', '#ece6d6', '#e9c46a', '#efe9dc'] }
    ],
    draw(ctx, w, h, t, pal, opts) {
      const C = colorsOf(pal.stops)
      const sc = plan(opts)
      const total = sc[sc.length - 1].T + sc[sc.length - 1].D
      t = clamp(t, 0, total - 1e-4)
      let i = sc.findIndex((s) => t < s.T + s.D)
      if (i < 0) i = sc.length - 1
      const s = sc[i]
      const lt = t - s.T
      ctx.save()
      if (i > 0 && lt < trOf(s)) transition(ctx, w, h, sc, i, lt, C)
      else drawScene(ctx, w, h, s, i, lt, C)
      ctx.restore()
      K.finish(ctx, w, h, t)
      const black = t < 0.6 ? 1 - E.outCubic(t / 0.6) : t > total - FADE ? E.outCubic(P(t, total - FADE, FADE)) : 0
      if (black > 0) {
        ctx.globalAlpha = black
        ctx.fillStyle = '#000'
        ctx.fillRect(0, 0, w, h)
        ctx.globalAlpha = 1
      }
    }
  })
})()
