/* GOD'S FAM MEDIA — interfaz de la galería. Solo usa window.gfShop (API cerrada) para hablar con GOD'S FAM. */
'use strict'
;(function () {
  const $ = (id) => document.getElementById(id)
  const shop = window.gfShop || null
  const TABS = [
    { id: 'temporizadores', label: 'Temporizadores' },
    { id: 'fijos', label: 'Fondos fijos' },
    { id: 'moviles', label: 'Fondos móviles' },
    { id: 'videos', label: 'Vídeos' }
  ]
  const QUALITY = [
    { label: '720p', w: 1280, h: 720 },
    { label: '1080p', w: 1920, h: 1080 },
    { label: '4K', w: 3840, h: 2160 }
  ]
  const DURATIONS = [15, 30, 60]
  const MINUTES = [1, 2, 3, 5, 10]
  // los temporizadores son vídeos largos y casi quietos: con menos tasa de bits se ven igual y ocupan mucho menos
  const TIMER_BITRATE = { 720: 2_500_000, 1080: 4_500_000, 2160: 14_000_000 }
  const TIMER_HOLD = 6 // segundos al final (cero o el texto final)
  const timerMB = (min, h) => Math.round(((min * 60 + TIMER_HOLD) * TIMER_BITRATE[h]) / 8 / 1e6)
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const isVideo = (d) => d.tab === 'videos' && typeof d.length === 'function'
  const isMotion = (d) => !!d.period || isVideo(d)
  const isTimer = (d) => d.tab === 'temporizadores'
  // en los vídeos el círculo enseña los dos colores de fondo partidos en diagonal
  const swCss = (d, stops) => (isVideo(d) && stops.length > 1 ? `linear-gradient(135deg, ${stops[0]} 50%, ${stops[1]} 50%)` : GF.swatchCss(stops))
  // los fondos se guardan en Fondos salvo que el usuario elija Medios (st.lib); vídeos y temporizadores, en Medios
  const libOf = (d) => (d.tab === 'videos' || isTimer(d) ? 'media' : st.lib || 'backgrounds')
  const libName = (d) => (libOf(d) === 'media' ? 'Medios' : 'Fondos')
  const st = { tab: 'moviles', q: '', sel: null, pal: 0, custom: ['#1a0d40', '#ffcf7a'], dur: 30, q2: 1, lyrics: true, busy: null, min: 5, script: 0, texts: {} }
  const timerOpts = () => ({ total: st.min * 60, caption: $('d-cap').value.trim(), end: $('d-end').value.trim() })
  const CARD_TIMER = { total: 300, caption: 'Empezamos en', end: 'Bienvenidos' }
  // vídeos: las frases que escribe el usuario (por guion) sustituyen a las del diseño
  const curScript = () => st.sel.scripts[Math.min(st.script, st.sel.scripts.length - 1)]
  const videoOpts = () => {
    const sc = curScript()
    const mine = st.texts[sc.id] || []
    return { scenes: sc.scenes.map((s, i) => ({ ...s, text: (mine[i] && mine[i].text.trim()) || s.text, cap: mine[i] && mine[i].cap != null ? mine[i].cap : s.cap })) }
  }

  function h(tag, attrs, ...kids) {
    const e = document.createElement(tag)
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === 'class') e.className = v
      else if (k === 'text') e.textContent = v
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v)
      else if (k === 'style') e.style.cssText = v
      else e.setAttribute(k, v)
    }
    for (const c of kids) if (c) e.append(c)
    return e
  }
  function toast(msg, bad) {
    const t = $('toast')
    t.textContent = msg
    t.className = 'toast on' + (bad ? ' bad' : '')
    clearTimeout(toast.tm)
    toast.tm = setTimeout(() => (t.className = 'toast'), 3800)
  }

  // ───────────── animación: un solo bucle para lo que se ve y se mueve
  const live = new Set()
  function sizeCanvas(c, maxW) {
    const r = c.getBoundingClientRect()
    const w = Math.max(160, Math.min(maxW, Math.round(r.width)))
    const hh = Math.round((w * 9) / 16)
    if (c.width !== w || c.height !== hh) {
      c.width = w
      c.height = hh
    }
  }
  function paint(entry, t) {
    const c = entry.canvas
    const tt = entry.clock ? entry.clock(t) : t
    GF.drawFrame(entry.design, c.getContext('2d', { alpha: false }), c.width, c.height, tt, entry.stops(), entry.opts ? entry.opts() : undefined)
  }
  let raf = 0
  const t0 = performance.now()
  let nowT = 0
  function loop(now) {
    raf = 0
    if (document.hidden || !live.size) return
    const t = (nowT = (now - t0) / 1000)
    for (const e of live) if (e.visible !== false) paint(e, t)
    raf = requestAnimationFrame(loop)
  }
  function kick() {
    if (!raf && !reduce.matches && !document.hidden && live.size) raf = requestAnimationFrame(loop)
  }
  document.addEventListener('visibilitychange', kick)

  // ───────────── cabecera
  function renderTabs() {
    const nav = $('tabs')
    nav.replaceChildren(
      ...TABS.map((t) =>
        h('button', { role: 'tab', 'aria-selected': String(t.id === st.tab), onclick: () => setTab(t.id), text: t.label })
      )
    )
  }
  function setTab(id) {
    st.tab = id
    renderTabs()
    renderGrid()
  }
  async function refreshStatus() {
    const s = $('status')
    if (!shop) {
      s.textContent = 'Vista previa sin GOD\'S FAM'
      return
    }
    try {
      const i = await shop.info()
      s.className = 'status ' + (i.online === false ? 'off' : i.online ? 'ok' : '')
      s.textContent = i.online === false ? 'Sin conexión: se muestra la galería guardada' : i.online ? 'Galería al día' : 'Galería guardada en este ordenador'
      s.title = `Revisión ${i.rev}${i.source === 'descargado' ? ' (descargada)' : ' (la del programa)'}`
    } catch (e) {
      s.textContent = ''
    }
  }

  // ───────────── portada: el primer diseño con movimiento
  const heroDesign = GF.designs.find(isMotion) || GF.designs[0]
  const hero = heroDesign && { canvas: $('hero-canvas'), design: heroDesign, stops: () => heroDesign.palettes[0].stops, visible: true }
  if (hero) {
    const resize = () => {
      const r = hero.canvas.getBoundingClientRect()
      const w = Math.min(960, Math.round(r.width / 2))
      hero.canvas.width = Math.max(320, w)
      hero.canvas.height = Math.max(180, Math.round((w * r.height) / Math.max(1, r.width)))
      paint(hero, heroDesign.stillAt || 0)
    }
    new ResizeObserver(resize).observe($('hero'))
    new IntersectionObserver((es) => {
      hero.visible = es[0].isIntersecting
    }).observe($('hero'))
    if (isMotion(heroDesign)) live.add(hero)
    $('hero-kicker').textContent = `Ahora en la portada: ${heroDesign.name}`
  }
  $('hero-go').addEventListener('click', () => {
    setTab('moviles')
    $('sec-title').scrollIntoView({ behavior: reduce.matches ? 'auto' : 'smooth' })
  })
  $('q').addEventListener('input', (e) => {
    st.q = e.target.value.trim().toLowerCase()
    renderGrid()
  })

  // ───────────── galería
  const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  let cards = []
  function renderGrid() {
    for (const c of cards) live.delete(c)
    const q = norm(st.q)
    const list = GF.designs.filter((d) => (q ? norm(d.name + ' ' + d.desc).includes(q) : d.tab === st.tab))
    $('sec-title').textContent = q ? `Resultados para «${st.q}»` : TABS.find((t) => t.id === st.tab).label
    $('sec-count').textContent = list.length ? `${list.length} ${list.length === 1 ? 'diseño' : 'diseños'}` : ''
    $('empty').hidden = list.length > 0
    cards = []
    $('grid').replaceChildren(
      ...list.map((d) => {
        const canvas = h('canvas', { 'aria-hidden': 'true' })
        const entry = { canvas, design: d, stops: () => d.palettes[0].stops, opts: isTimer(d) ? () => CARD_TIMER : null, clock: isVideo(d) ? (t) => t % d.length() : null }
        cards.push(entry)
        const btn = h(
          'button',
          {
            class: 'card',
            'aria-label': `${d.name}: ${d.desc}`,
            onclick: () => openDetail(d),
            onmouseenter: () => {
              if (isMotion(d)) {
                live.add(entry)
                kick()
              }
            },
            onmouseleave: () => {
              live.delete(entry)
              paint(entry, d.stillAt || 0)
            }
          },
          h('div', { class: 'thumb' }, canvas, h('span', { class: 'badge', text: isTimer(d) ? 'TEMPORIZADOR' : isVideo(d) ? 'VÍDEO' : isMotion(d) ? 'MOVIMIENTO' : 'IMAGEN FIJA' })),
          h('div', { class: 'name', text: d.name }),
          h('div', { class: 'sub' }, ...d.palettes.slice(0, 6).map((p) => h('span', { class: 'dot', title: p.name, style: `background:${swCss(d, p.stops)}` })), h('span', { text: ` ${d.palettes.length} colores` }))
        )
        requestAnimationFrame(() => {
          sizeCanvas(canvas, 560)
          paint(entry, d.stillAt || 0)
        })
        return btn
      })
    )
  }

  // ───────────── ficha del diseño
  // vista previa: los temporizadores empiezan su cuenta al abrir la ficha («Ver cómo termina» salta al final)
  const preview = { canvas: $('d-canvas'), design: null, stops: () => currentStops(), visible: true, opts: null, clock: null, started: 0, jump: 0 }
  const timerClock = (t) => {
    const span = st.min * 60 + TIMER_HOLD
    return (((preview.jump + t - preview.started) % span) + span) % span
  }
  const videoClock = (t) => {
    const len = st.sel.length(videoOpts())
    return (((t - preview.started) % len) + len) % len
  }
  /*
   * Momentos de una imagen sacada de un fondo móvil (d.from): prueba 24 instantes de la vuelta en pequeño y se queda
   * con los 8 mejores. Puntúa el detalle y el contraste y castiga el centro demasiado claro (ahí va la letra) o la
   * imagen demasiado oscura. Se calcula una vez por diseño con sus primeros colores.
   */
  function momentsOf(d) {
    if (!d.from || !d.span) return null
    if (d._moments) return d._moments
    const W = 96, H = 54, N = 24
    const c = new OffscreenCanvas(W, H)
    const g = c.getContext('2d', { alpha: false, willReadFrequently: true })
    const cand = []
    for (let i = 0; i < N; i++) {
      const t = ((i + 0.5) / N) * d.span
      GF.drawFrame(d, g, W, H, t, d.palettes[0].stops)
      const px = g.getImageData(0, 0, W, H).data
      const L = new Float32Array(W * H)
      for (let k = 0; k < W * H; k++) L[k] = (0.3 * px[k * 4] + 0.59 * px[k * 4 + 1] + 0.11 * px[k * 4 + 2]) / 255
      let m = 0, m2 = 0, gr = 0, mc = 0, nc = 0
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
          const v = L[y * W + x]
          m += v
          m2 += v * v
          if (x + 1 < W) gr += Math.abs(L[y * W + x + 1] - v)
          if (y + 1 < H) gr += Math.abs(L[(y + 1) * W + x] - v)
          if (x > W * 0.25 && x < W * 0.75 && y > H * 0.3 && y < H * 0.7) (mc += v), nc++
        }
      const n = W * H
      m /= n
      const sd = Math.sqrt(Math.max(0, m2 / n - m * m))
      gr /= n
      mc /= nc
      const score = sd + 2.5 * gr - 2 * Math.max(0, mc - 0.42) - 3 * Math.max(0, 0.1 - m)
      cand.push({ t, score })
    }
    // los 8 mejores, separados entre sí (que no sean casi iguales), ordenados en el tiempo
    const best = []
    for (const c2 of cand.slice().sort((a, b) => b.score - a.score)) {
      if (best.length >= 8) break
      if (best.every((b) => Math.abs(b.t - c2.t) >= d.span / N * 1.5)) best.push(c2)
    }
    const top = best[0]
    const list = best.sort((a, b) => a.t - b.t).map((b) => ({ t: b.t, rec: b === top }))
    d._moments = { list, rec: list.findIndex((x) => x.rec) }
    return d._moments
  }
  /** Instante que se ve y se descarga: el elegido entre los momentos o el fijo del diseño. */
  const stillT = () => {
    const mo = st.sel && momentsOf(st.sel)
    return mo ? mo.list[st.at].t : (st.sel && st.sel.stillAt) || 0
  }
  function renderMoments(d) {
    const mo = momentsOf(d)
    $('d-at-field').hidden = !mo
    if (!mo) return
    $('d-at').replaceChildren(
      ...mo.list.map((m, i) => {
        const cv = h('canvas', { width: '192', height: '108' })
        GF.drawFrame(d, cv.getContext('2d', { alpha: false }), 192, 108, m.t, currentStops())
        return h('button', { 'aria-pressed': String(i === st.at), title: m.rec ? 'Recomendada' : `Opción ${i + 1}`, onclick: () => ((st.at = i), renderMoments(d), paint(preview, stillT())) }, cv, h('span', { text: m.rec ? 'Recomendada' : `Opción ${i + 1}` }))
      })
    )
  }
  const currentStops = () => (st.pal < 0 ? st.custom.slice() : st.sel.palettes[st.pal].stops)
  const colorName = () => (st.pal < 0 ? 'tu color' : st.sel.palettes[st.pal].name.toLowerCase())
  /** Vídeos que necesitan datos antes de dibujarse (p. ej. versículos reales): se piden al abrir y al cambiar textos. */
  let prepTimer = 0
  function prepareSoon(now) {
    clearTimeout(prepTimer)
    const d = st.sel
    if (!d || !d.prepare || !isVideo(d)) return
    prepTimer = setTimeout(() => d.prepare(videoOpts()).then(() => st.sel === d && reduce.matches && paint(preview, nowT)), now ? 0 : 450)
  }
  function openDetail(d) {
    st.sel = d
    st.pal = 0
    st.dur = 30
    st.lib = null
    $('d-copy').hidden = true
    preview.design = d
    const mo = momentsOf(d)
    st.at = mo ? mo.rec : 0
    st.script = 0
    preview.opts = isTimer(d) ? timerOpts : isVideo(d) ? videoOpts : null
    preview.clock = isTimer(d) ? timerClock : isVideo(d) ? videoClock : null
    preview.started = nowT
    preview.jump = 0
    $('d-timer').hidden = !isTimer(d)
    $('d-video').hidden = !isVideo(d)
    document.querySelector('.seg').hidden = isTimer(d) || isVideo(d)
    $('d-lyrics').hidden = isTimer(d) || isVideo(d) || !st.lyrics
    $('detail').hidden = false
    document.body.style.overflow = 'hidden'
    $('d-name').textContent = d.name
    $('d-desc').textContent = d.desc
    $('d-kind').textContent = isTimer(d) ? 'Temporizador · cuenta atrás en vídeo' : isVideo(d) ? 'Vídeo · bienvenida y avisos' : isMotion(d) ? 'Fondo móvil · se repite sin cortes' : 'Fondo fijo · imagen'
    $('d-dur-field').hidden = !isMotion(d) || isTimer(d) || isVideo(d)
    if (isVideo(d)) renderLines()
    renderDetail()
    prepareSoon(true)
    requestAnimationFrame(() => {
      sizeCanvas(preview.canvas, 1280)
      paint(preview, stillT())
      if (isMotion(d)) {
        live.add(preview)
        kick()
      }
    })
    $('d-back').focus()
  }
  function closeDetail() {
    live.delete(preview)
    $('detail').hidden = true
    document.body.style.overflow = ''
  }
  $('d-back').addEventListener('click', closeDetail)
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('detail').hidden && !st.busy) closeDetail()
  })
  function pills(el, items, isOn, pick) {
    el.replaceChildren(...items.map((it, i) => h('button', { 'aria-pressed': String(isOn(it, i)), onclick: () => pick(it, i), text: it.label })))
  }
  function renderLines() {
    const sc = curScript()
    const mine = (st.texts[sc.id] = st.texts[sc.id] || sc.scenes.map((s) => ({ text: s.text, cap: s.cap })))
    const field = (label, i, key, max) =>
      h(
        'label',
        {},
        label,
        h('input', {
          type: 'text',
          maxlength: String(max),
          value: mine[i][key] || '',
          oninput: (e) => {
            mine[i][key] = e.target.value
            if (reduce.matches) paint(preview, nowT)
            renderDetail()
            prepareSoon()
          }
        })
      )
    const rows = []
    let nf = 0
    sc.scenes.forEach((s, i) => {
      if (s.layout === 'match') rows.push(field('Palabra resaltada', i, 'text', 24))
      else if (s.layout === 'final') {
        rows.push(field('Nombre', i, 'text', 40))
        rows.push(field('Frase final', i, 'cap', 50))
      } else rows.push(field('Frase ' + ++nf, i, 'text', 60))
    })
    $('d-lines').replaceChildren(...rows)
  }
  function renderDetail() {
    const d = st.sel
    if (isVideo(d))
      pills($('d-script'), d.scripts.map((s) => ({ label: s.name })), (_it, i) => i === st.script, (_it, i) => {
        st.script = i
        preview.started = nowT
        renderLines()
        renderDetail()
        prepareSoon(true)
      })
    $('d-swatches').replaceChildren(
      ...d.palettes.map((p, i) =>
        h('button', { class: 'sw', 'aria-pressed': String(st.pal === i), onclick: () => setPal(i), title: p.name }, h('i', { style: `background:${swCss(d, p.stops)}` }), h('span', { text: p.name }))
      ),
      h('button', { class: 'sw custom-sw', 'aria-pressed': String(st.pal < 0), onclick: () => setPal(-1) }, h('i'), h('span', { text: 'Personal' }))
    )
    $('d-custom').hidden = st.pal >= 0
    // los fondos 3D dan una vuelta cada 30 s: un vídeo de 15 s cortaría el bucle, por eso solo ofrecen 30 y 60
    renderMoments(d)
    $('d-lib-field').hidden = isTimer(d) || isVideo(d)
    pills($('d-lib'), [{ label: 'Fondos', lib: 'backgrounds' }, { label: 'Medios', lib: 'media' }], (it) => it.lib === libOf(d), (it) => ((st.lib = it.lib), renderDetail()))
    pills($('d-dur'), (st.sel.durations || DURATIONS).map((s) => ({ label: `${s} s`, s })), (it) => it.s === st.dur, (it) => ((st.dur = it.s), renderDetail()))
    pills($('d-q'), QUALITY, (_it, i) => i === st.q2, (_it, i) => ((st.q2 = i), renderDetail()))
    $('d-download').textContent = isVideo(d) ? `Crear vídeo en ${colorName()} · ${QUALITY[st.q2].label}` : isTimer(d) ? `Crear de ${st.min} min en ${colorName()} · ${QUALITY[st.q2].label}` : `Descargar en ${colorName()} · ${QUALITY[st.q2].label}`
    $('d-online').hidden = !isMotion(d) || isTimer(d) || isVideo(d)
    if (isVideo(d)) {
      const secs = Math.round(d.length(videoOpts()))
      const mb = Math.round((secs * { 720: 5, 1080: 9, 2160: 28 }[QUALITY[st.q2].h]) / 8)
      $('d-note').textContent = `Se guarda en Medios como un vídeo de ${secs} s (unos ${mb} MB), sin música. Se proyecta como cualquier vídeo.`
      return
    }
    if (isTimer(d)) pills($('d-min'), MINUTES.map((m) => ({ label: `${m} min`, m })), (it) => it.m === st.min, (it) => ((st.min = it.m), (preview.jump = 0), (preview.started = nowT), renderDetail()))
    if (isTimer(d)) {
      const mb = timerMB(st.min, QUALITY[st.q2].h)
      $('d-note').textContent = `Se guarda en Medios como un vídeo de ${st.min} min (unos ${mb} MB). Se proyecta como cualquier vídeo: pausa, volver a empezar… Crearlo tarda unos minutos.` + (mb > 550 ? ' En 4K es demasiado largo: elige 1080p o menos minutos.' : '')
      return
    }
    $('d-note').textContent =
      `Se guarda en ${libName(d)} solo en el color elegido. Para tenerlo en otro color, cámbialo y descárgalo otra vez.` +
      (st.q2 === 2 ? ' En 4K tarda más y ocupa bastante más.' : '') +
      (isMotion(d) ? ' «Usar en línea» lo añade al momento sin crear el vídeo, pero solo se ve con Internet.' : '')
  }
  function setPal(i) {
    st.pal = i
    renderDetail()
    paint(preview, stillT())
  }
  for (const [i, id] of [[0, 'd-c1'], [1, 'd-c2']]) {
    $(id).addEventListener('input', (e) => {
      st.custom[i] = e.target.value
      paint(preview, stillT())
    })
  }
  const setLyrics = (on) => {
    st.lyrics = on
    $('d-lyrics').hidden = !on
    $('d-with').setAttribute('aria-pressed', String(on))
    $('d-without').setAttribute('aria-pressed', String(!on))
  }
  $('d-ending').addEventListener('click', () => {
    preview.jump = Math.max(0, st.min * 60 - 8)
    preview.started = nowT
    if (reduce.matches) paint(preview, nowT)
  })
  $('d-restart').addEventListener('click', () => {
    preview.started = nowT
    if (reduce.matches) paint(preview, nowT)
  })
  for (const id of ['d-cap', 'd-end']) $(id).addEventListener('input', () => reduce.matches && st.sel && paint(preview, nowT))
  $('d-with').addEventListener('click', () => setLyrics(true))
  $('d-without').addEventListener('click', () => setLyrics(false))
  new ResizeObserver(() => {
    if (!st.sel) return
    sizeCanvas(preview.canvas, 1280)
    paint(preview, stillT())
  }).observe($('d-stage'))

  // ───────────── descargar = crear el archivo en el color elegido y guardarlo en la biblioteca
  $('d-download').addEventListener('click', async () => {
    const d = st.sel
    if (!d || st.busy) return
    if (!shop) return toast('Abre la galería desde GOD\'S FAM para descargar', true)
    const q = QUALITY[st.q2]
    if (isTimer(d) && timerMB(st.min, q.h) > 550) return toast('Demasiado grande en 4K: elige 1080p o menos minutos', true)
    const signal = { cancelled: false }
    const began = performance.now()
    st.busy = signal
    const name = `${d.name} · ${st.pal < 0 ? 'Personal' : d.palettes[st.pal].name}`+ (isTimer(d) ? ` · ${st.min} min` : isVideo(d) ? ` · ${curScript().name}` : '')
    $('busy').hidden = false
    $('busy-t').textContent = isTimer(d) ? 'Creando tu temporizador…' : isVideo(d) ? 'Creando tu vídeo…' : isMotion(d) ? 'Creando tu fondo…' : 'Preparando la imagen…'
    const prog = (p) => {
      $('busy-bar').style.width = Math.round(p * 100) + '%'
      const left = p > 0.03 ? ((performance.now() - began) / p) * (1 - p) / 1000 : 0
      $('busy-p').textContent = Math.round(p * 100) + ' %' + (left > 20 ? ` · quedan unos ${left > 90 ? Math.round(left / 60) + ' min' : Math.round(left) + ' s'}` : '')
    }
    prog(0)
    try {
      const opts = { width: q.w, height: q.h, stops: currentStops() }
      const vo = isVideo(d) ? videoOpts() : null
      if (vo && d.prepare) await d.prepare(vo)
      const bytes = vo
        ? await GF.renderVideo(d, { ...opts, seconds: d.length(vo), opts: vo }, prog, signal)
        : isTimer(d)
        ? await GF.renderVideo(d, { ...opts, seconds: st.min * 60 + TIMER_HOLD, opts: timerOpts(), bitrate: TIMER_BITRATE[q.h] }, prog, signal)
        : isMotion(d)
          ? await GF.renderVideo(d, { ...opts, seconds: st.dur }, prog, signal)
          : await GF.renderImage(d, { ...opts, at: stillT() })
      if (signal.cancelled) throw new Error('cancelado')
      $('busy-t').textContent = 'Guardando en tu biblioteca…'
      await shop.save({ kind: isMotion(d) ? 'video' : 'image', lib: libOf(d), name, ext: isMotion(d) ? 'webm' : 'png', loop: !isTimer(d) && !isVideo(d) }, bytes)
      toast(`«${name}» añadido a ${libName(d)}`)
      // con un GOD'S FAM que ya sabe copiar fuera (0.9.1 o posterior), se ofrece guardar una copia donde se quiera
      if (shop.saveCopy) {
        $('d-copy').hidden = false
        $('d-copy').textContent = `Guardar una copia de «${name}» en mi PC…`
      }
    } catch (e) {
      if (!signal.cancelled) toast('No se pudo crear: ' + (e && e.message ? e.message : e), true)
    } finally {
      st.busy = null
      $('busy').hidden = true
    }
  })
  // ───────────── usar en línea: solo se guarda una imagen de muestra; el diseño se dibuja en vivo al proyectarlo
  // y deja de verse si no hay Internet (decisión del usuario)
  $('d-online').addEventListener('click', async () => {
    const d = st.sel
    if (!d || st.busy || !isMotion(d)) return
    if (!shop) return toast('Abre la galería desde GOD\'S FAM para usarlo', true)
    st.busy = { cancelled: false }
    try {
      const stops = currentStops().map((c) => c.toLowerCase())
      const name = `${d.name} · ${st.pal < 0 ? 'Personal' : d.palettes[st.pal].name}`
      const bytes = await GF.renderImage(d, { width: 960, height: 540, stops })
      await shop.save({ kind: 'image', lib: 'backgrounds', name, ext: 'png', loop: true, online: d.id + '~' + stops.join(',') }, bytes)
      toast(`«${name}» añadido a Fondos (en línea)`)
    } catch (e) {
      toast('No se pudo añadir: ' + (e && e.message ? e.message : e), true)
    } finally {
      st.busy = null
    }
  })

  $('d-copy').addEventListener('click', async () => {
    if (!shop || !shop.saveCopy || st.busy) return
    try {
      const r = await shop.saveCopy()
      if (r && r.saved) toast('Copia guardada en tu PC')
    } catch (e) {
      toast('No se pudo guardar la copia: ' + (e && e.message ? e.message.replace(/^.*Error: /, '') : e), true)
    }
  })

  $('busy-cancel').addEventListener('click', () => {
    if (st.busy) st.busy.cancelled = true
  })

  // ───────────── galería nueva publicada: se recarga sola (si no se está creando nada)
  if (shop) {
    shop.onUpdated(() => {
      const go = () => (st.busy ? setTimeout(go, 1000) : location.reload())
      toast('Hay diseños nuevos: se actualiza la galería…')
      setTimeout(go, 1500)
    })
  }

  renderTabs()
  renderGrid()
  refreshStatus()
  setTimeout(refreshStatus, 4000)
  kick()
  reduce.addEventListener('change', kick)
})()
