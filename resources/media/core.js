/*
 * GOD'S FAM MEDIA — núcleo de la galería (va dentro del paquete MEDIA: se actualiza sin publicar el programa).
 *  - GF.design({...}) registra un diseño (cada uno en designs/<id>.js).
 *  - GF.palette(stops) convierte una lista de colores (uno = liso, varios = degradado) en ayudas de dibujo.
 *  - GF.renderVideo / GF.renderImage crean el archivo final con WebCodecs (más rápido que en tiempo real y sin
 *    fotogramas perdidos, aunque la tarjeta gráfica sea modesta) y un empaquetador WebM propio.
 */
'use strict'
;(function () {
  const designs = []
  const GF = (window.GF = {
    designs,
    FPS: 30,
    design(d) {
      if (!d || !d.id || !d.draw || designs.some((x) => x.id === d.id)) return
      designs.push(d)
    }
  })

  // ───────────── colores
  function hex(c) {
    const m = /^#?([0-9a-f]{6})$/i.exec(c)
    const n = m ? parseInt(m[1], 16) : 0
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  }
  const css = (r, g, b, a) => (a === undefined || a >= 1 ? `rgb(${r | 0},${g | 0},${b | 0})` : `rgba(${r | 0},${g | 0},${b | 0},${a})`)
  /** Lista de colores → ayudas: at(x) da el color del degradado en x (0..1); rgba(x, a) con transparencia. */
  GF.palette = function (stops) {
    const list = (stops && stops.length ? stops : ['#ffffff']).map(hex)
    const at = (x, a) => {
      if (list.length === 1) return css(list[0][0], list[0][1], list[0][2], a)
      const p = Math.min(0.999999, Math.max(0, x)) * (list.length - 1)
      const i = Math.floor(p)
      const f = p - i
      const A = list[i]
      const B = list[i + 1]
      return css(A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, A[2] + (B[2] - A[2]) * f, a)
    }
    const shade = (x, k, a) => {
      // k < 1 oscurece, k > 1 aclara hacia el blanco
      const c = at(x).match(/\d+/g).map(Number)
      const f = (v) => (k <= 1 ? v * k : v + (255 - v) * (k - 1))
      return css(f(c[0]), f(c[1]), f(c[2]), a)
    }
    return { stops: stops.slice(), at, shade, count: list.length }
  }
  /** Fondo CSS de un círculo de color (liso o degradado). */
  GF.swatchCss = (stops) => (stops.length === 1 ? stops[0] : `linear-gradient(135deg, ${stops.join(', ')})`)

  // ───────────── azar repetible (cada diseño dibuja siempre lo mismo)
  GF.rand = function (seed) {
    let s = seed >>> 0 || 1
    return () => {
      s ^= s << 13
      s ^= s >>> 17
      s ^= s << 5
      return ((s >>> 0) % 1000000) / 1000000
    }
  }
  /** Vuelta completa en `period` segundos: así el vídeo enlaza el final con el principio sin saltos. */
  GF.phase = (t, period) => ((t % period) / period) * Math.PI * 2

  // ───────────── dibujar un fotograma
  GF.drawFrame = function (d, ctx, w, h, t, stops, opts) {
    ctx.save()
    try {
      d.draw(ctx, w, h, t, GF.palette(stops), opts || {})
    } finally {
      ctx.restore()
    }
  }

  // ───────────── WebM (EBML) mínimo: una pista de vídeo, grupos cada fotograma clave, índice para poder saltar
  const enc = new TextEncoder()
  function concat(parts) {
    let n = 0
    for (const p of parts) n += p.length
    const out = new Uint8Array(n)
    let o = 0
    for (const p of parts) {
      out.set(p, o)
      o += p.length
    }
    return out
  }
  const size8 = (n) => {
    const b = new Uint8Array(8)
    b[0] = 0x01
    let v = n
    for (let i = 7; i >= 1; i--) {
      b[i] = v % 256
      v = Math.floor(v / 256)
    }
    return b
  }
  const uintBytes = (n, len) => {
    const b = []
    let v = n
    do {
      b.unshift(v % 256)
      v = Math.floor(v / 256)
    } while (v > 0)
    while (len && b.length < len) b.unshift(0)
    return new Uint8Array(b)
  }
  const el = (id, data) => concat([new Uint8Array(id), size8(data.length), data])
  const elU = (id, n, len) => el(id, uintBytes(n, len))
  const elS = (id, s) => el(id, enc.encode(s))
  const elF = (id, f) => {
    const b = new Uint8Array(8)
    new DataView(b.buffer).setFloat64(0, f)
    return el(id, b)
  }
  const ID = {
    EBML: [0x1a, 0x45, 0xdf, 0xa3], Segment: [0x18, 0x53, 0x80, 0x67], SeekHead: [0x11, 0x4d, 0x9b, 0x74], Seek: [0x4d, 0xbb],
    SeekID: [0x53, 0xab], SeekPos: [0x53, 0xac], Info: [0x15, 0x49, 0xa9, 0x66], Tracks: [0x16, 0x54, 0xae, 0x6b],
    Cues: [0x1c, 0x53, 0xbb, 0x6b], Cluster: [0x1f, 0x43, 0xb6, 0x75]
  }
  GF.muxWebM = function (chunks, o) {
    const head = el(ID.EBML, concat([elU([0x42, 0x86], 1), elU([0x42, 0xf7], 1), elU([0x42, 0xf2], 4), elU([0x42, 0xf3], 8), elS([0x42, 0x82], 'webm'), elU([0x42, 0x87], 4), elU([0x42, 0x85], 2)]))
    const info = el(ID.Info, concat([elU([0x2a, 0xd7, 0xb1], 1000000), elS([0x4d, 0x80], "GOD'S FAM MEDIA"), elS([0x57, 0x41], "GOD'S FAM MEDIA"), elF([0x44, 0x89], o.durationMs)]))
    const video = el([0xe0], concat([elU([0xb0], o.width), elU([0xba], o.height)]))
    const tracks = el(ID.Tracks, el([0xae], concat([elU([0xd7], 1), elU([0x73, 0xc5], 1), elU([0x83], 1), elU([0x9c], 0), elS([0x86], o.codec), elU([0x23, 0xe3, 0x83], Math.round(1e9 / o.fps)), video])))
    // grupos: uno por fotograma clave
    const clusters = []
    let cur = null
    for (const c of chunks) {
      const ms = Math.round(c.timestamp / 1000)
      if (c.key || !cur) {
        if (cur) clusters.push(cur)
        cur = { time: ms, blocks: [] }
      }
      const rel = ms - cur.time
      const hdr = new Uint8Array([0x81, (rel >> 8) & 255, rel & 255, c.key ? 0x80 : 0x00])
      cur.blocks.push(el([0xa3], concat([hdr, c.data])))
    }
    if (cur) clusters.push(cur)
    const clusterBytes = clusters.map((c) => el(ID.Cluster, concat([elU([0xe7], c.time), ...c.blocks])))
    // índice de saltos (posiciones fijas de 8 bytes: el tamaño no depende de los valores)
    const seek = (id, pos) => el(ID.Seek, concat([el(ID.SeekID, new Uint8Array(id)), elU(ID.SeekPos, pos, 8)]))
    const seekLen = el(ID.SeekHead, concat([seek(ID.Info, 0), seek(ID.Tracks, 0), seek(ID.Cues, 0)])).length
    const infoPos = seekLen
    const tracksPos = infoPos + info.length
    let pos = tracksPos + tracks.length
    const cuePoints = []
    clusters.forEach((c, i) => {
      cuePoints.push(el([0xbb], concat([elU([0xb3], c.time), el([0xb7], concat([elU([0xf7], 1), elU([0xf1], pos, 8)]))])))
      pos += clusterBytes[i].length
    })
    const cues = el(ID.Cues, concat(cuePoints))
    const seekHead = el(ID.SeekHead, concat([seek(ID.Info, infoPos), seek(ID.Tracks, tracksPos), seek(ID.Cues, pos)]))
    const body = concat([seekHead, info, tracks, ...clusterBytes, cues])
    return concat([head, new Uint8Array(ID.Segment), size8(body.length), body])
  }

  // ───────────── crear el vídeo
  const BITRATE = { 720: 5_000_000, 1080: 9_000_000, 2160: 28_000_000 }
  async function pickCodec(w, h, bitrate) {
    const tries = [
      { codec: 'vp09.00.40.08', name: 'V_VP9' },
      { codec: 'vp09.00.10.08', name: 'V_VP9' },
      { codec: 'vp8', name: 'V_VP8' }
    ]
    for (const t of tries) {
      // «realtime»: el codificador va varias veces más rápido; con esta tasa de bits la calidad sigue siendo muy buena
      const cfg = { codec: t.codec, width: w, height: h, bitrate, framerate: GF.FPS, latencyMode: 'realtime' }
      try {
        const r = await VideoEncoder.isConfigSupported(cfg)
        if (r && r.supported) return { cfg, name: t.name }
      } catch (e) {
        /* se prueba el siguiente */
      }
    }
    throw new Error('Este ordenador no puede crear vídeos WebM (falta el codificador VP9/VP8).')
  }

  /**
   * Dibuja `seconds` de un diseño y devuelve los bytes del .webm.
   * onProgress(0..1); signal.cancelled = true lo detiene.
   */
  GF.renderVideo = async function (d, o, onProgress, signal) {
    if (typeof VideoEncoder === 'undefined') throw new Error('Este ordenador no puede crear vídeos (sin WebCodecs).')
    const w = o.width
    const h = o.height
    const total = Math.round(o.seconds * GF.FPS)
    const { cfg, name } = await pickCodec(w, h, BITRATE[h] || 9_000_000)
    const canvas = new OffscreenCanvas(w, h)
    const ctx = canvas.getContext('2d', { alpha: false })
    const chunks = []
    let failure = null
    const encoder = new VideoEncoder({
      output: (chunk) => {
        const data = new Uint8Array(chunk.byteLength)
        chunk.copyTo(data)
        chunks.push({ data, timestamp: chunk.timestamp, key: chunk.type === 'key' })
      },
      error: (e) => (failure = e)
    })
    encoder.configure(cfg)
    const keyEvery = GF.FPS * 2
    try {
      for (let i = 0; i < total; i++) {
        if (signal && signal.cancelled) throw new Error('cancelado')
        if (failure) throw failure
        GF.drawFrame(d, ctx, w, h, i / GF.FPS, o.stops, o.opts)
        const frame = new VideoFrame(canvas, { timestamp: Math.round((i * 1e6) / GF.FPS), duration: Math.round(1e6 / GF.FPS) })
        encoder.encode(frame, { keyFrame: i % keyEvery === 0 })
        frame.close()
        while (encoder.encodeQueueSize > 6) await new Promise((r) => setTimeout(r, 2))
        if (i % 10 === 0) {
          onProgress && onProgress(i / total)
          await new Promise((r) => setTimeout(r, 0))
        }
      }
      await encoder.flush()
      if (failure) throw failure
    } finally {
      if (encoder.state !== 'closed') encoder.close()
    }
    onProgress && onProgress(1)
    chunks.sort((a, b) => a.timestamp - b.timestamp)
    return GF.muxWebM(chunks, { width: w, height: h, fps: GF.FPS, codec: name, durationMs: (total * 1000) / GF.FPS })
  }

  /** Imagen fija (PNG: los degradados no hacen escalones). */
  GF.renderImage = async function (d, o) {
    const canvas = new OffscreenCanvas(o.width, o.height)
    const ctx = canvas.getContext('2d', { alpha: false })
    GF.drawFrame(d, ctx, o.width, o.height, d.stillAt || 0, o.stops, o.opts)
    const blob = await canvas.convertToBlob({ type: 'image/png' })
    return new Uint8Array(await blob.arrayBuffer())
  }
})()
