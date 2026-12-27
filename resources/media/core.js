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
  // ───────────── shaders (WebGL2): un único contexto para toda la galería; cada diseño aporta su función `image()`.
  // Uniformes comunes: R (tamaño en px), T (segundos), PH (vuelta 0..2π en `period`: el bucle enlaza sin saltos),
  // C[6]/N (colores de la paleta). Ayudas: hash, ruido 3D, fbm, pal(x) (degradado), loopv(r) (vuelta en círculo).
  const GL_HEAD = `#version 300 es
precision highp float;
uniform vec2 R; uniform float T; uniform float PH; uniform vec3 C[6]; uniform int N;
// U: datos que el diseño calcula una vez por fotograma en JavaScript (posiciones y giros de piezas 3D)
uniform vec4 U[64];
out vec4 o;
// hash con enteros (PCG): exacto en cualquier tarjeta (los hash con fract() daban cortes rectos en el ruido por redondeo)
uvec3 pcg3(uvec3 v){ v=v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return v; }
float hash12(vec2 p){ return float(pcg3(uvec3(floatBitsToUint(p+0.), 7u)).x)*(1./4294967296.); }
float perm(float x){ return mod((x*34. + 1.)*x, 289.); }
vec3 hash33(vec3 p){ p = mod(floor(p), 289.); float n = perm(perm(perm(p.x) + p.y) + p.z); return vec3(n, perm(n + 1.), perm(n + 2.))*(1./289.); }
float noise(vec3 p){ vec3 i=floor(p), f=fract(p); vec3 u=f*f*f*(f*(f*6.-15.)+10.);
  float n000=dot(hash33(i)-.5,f), n100=dot(hash33(i+vec3(1,0,0))-.5,f-vec3(1,0,0)),
  n010=dot(hash33(i+vec3(0,1,0))-.5,f-vec3(0,1,0)), n110=dot(hash33(i+vec3(1,1,0))-.5,f-vec3(1,1,0)),
  n001=dot(hash33(i+vec3(0,0,1))-.5,f-vec3(0,0,1)), n101=dot(hash33(i+vec3(1,0,1))-.5,f-vec3(1,0,1)),
  n011=dot(hash33(i+vec3(0,1,1))-.5,f-vec3(0,1,1)), n111=dot(hash33(i+vec3(1,1,1))-.5,f-vec3(1,1,1));
  return 1.6*mix(mix(mix(n000,n100,u.x),mix(n010,n110,u.x),u.y),mix(mix(n001,n101,u.x),mix(n011,n111,u.x),u.y),u.z); }
float fbm(vec3 p, int oct){ float a=.5, s=0.; for(int i=0;i<8;i++){ if(i>=oct) break; s+=a*noise(p); p=p*2.03+vec3(17.1,-9.3,5.7); a*=.5; } return s; }
vec3 pal(float x){ x=clamp(x,0.,1.)*float(N-1); int i=int(floor(x)); int j=min(i+1,N-1); return mix(C[i],C[j],fract(x)); }
// recorrido de las derivas: x3 desde la rev 7 (en las pantallas de la iglesia el movimiento apenas se notaba;
// moverse más no cuesta nada: el cálculo por fotograma es el mismo)
vec2 loopv(float r){ return 3.*r*vec2(cos(PH),sin(PH)); }
vec3 image(vec2 uv, vec2 p);
void main(){ vec2 uv=gl_FragCoord.xy/R; vec2 p=(gl_FragCoord.xy-.5*R)/R.y; vec3 c=clamp(image(uv,p),0.,1.);
  // realce para proyector y televisión (se comen los tonos oscuros): sube sombras y medios y algo de saturación
  c=1.-pow(1.-c,vec3(1.7)); float l=dot(c,vec3(.299,.587,.114)); c=clamp(mix(vec3(l),c,1.18),0.,1.);
  c+= (hash12(gl_FragCoord.xy+fract(T)*61.7)-.5)/255.*1.5; o=vec4(c,1.); }
`
  const gl = { ctx: null, canvas: null, progs: new Map(), failed: false }
  function glInit() {
    if (gl.ctx || gl.failed) return gl.ctx
    try {
      gl.canvas = new OffscreenCanvas(16, 16)
      gl.ctx = gl.canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true, powerPreference: 'default' })
      if (!gl.ctx) throw new Error('sin WebGL2')
      const g = gl.ctx
      const buf = g.createBuffer()
      g.bindBuffer(g.ARRAY_BUFFER, buf)
      g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW)
    } catch (e) {
      gl.failed = true
      gl.ctx = null
      console.warn('GOD\'S FAM MEDIA: WebGL no disponible:', e && e.message)
    }
    return gl.ctx
  }
  function glProgram(src) {
    let p = gl.progs.get(src)
    if (p) return p
    const g = gl.ctx
    const sh = (type, code) => {
      const s = g.createShader(type)
      g.shaderSource(s, code)
      g.compileShader(s)
      if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(s))
      return s
    }
    const prog = g.createProgram()
    g.attachShader(prog, sh(g.VERTEX_SHADER, '#version 300 es\nin vec2 a; void main(){ gl_Position=vec4(a,0.,1.); }'))
    g.attachShader(prog, sh(g.FRAGMENT_SHADER, GL_HEAD + src))
    g.bindAttribLocation(prog, 0, 'a')
    g.linkProgram(prog)
    if (!g.getProgramParameter(prog, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(prog))
    p = { prog, u: {} }
    for (const n of ['R', 'T', 'PH', 'C', 'N', 'U']) p.u[n] = g.getUniformLocation(prog, n)
    gl.progs.set(src, p)
    return p
  }
  /**
   * Devuelve un draw(ctx, w, h, t, pal) que pinta el shader. `scale` < 1 lo calcula más pequeño y lo amplía (el modo
   * «en línea» usa GF.liveScale para no cargar la tarjeta gráfica durante el culto; los vídeos, siempre a tamaño real).
   */
  /*
   * opts (opcional): live = parte del tamaño «en línea» (los fondos 3D se calculan más pequeños en directo);
   * uniforms(ph, t) = Float32Array (hasta 64 vec4) para U[]; blur = desenfoque de movimiento en los vídeos
   * (dos instantes por fotograma, solo al crear el archivo: no cuesta nada en directo).
   */
  GF.shader = function (src, period, opts) {
    const o = opts || {}
    return function (ctx, w, h, t, pal) {
      const g = glInit()
      if (!g) {
        ctx.fillStyle = pal.at(0)
        ctx.fillRect(0, 0, w, h)
        return
      }
      draw1(ctx, w, h, t, pal, 1)
      if (o.blur && GF.rendering) draw1(ctx, w, h, t + o.blur / GF.FPS, pal, 0.5)
    }
    function draw1(ctx, w, h, t, pal, alpha) {
      const g = gl.ctx
      const k = Math.min(1, GF.liveScale ? GF.liveScale * (o.live || 1) : 1)
      const rw = Math.max(2, Math.round(w * k))
      const rh = Math.max(2, Math.round(h * k))
      if (gl.canvas.width < rw || gl.canvas.height < rh) {
        gl.canvas.width = Math.max(gl.canvas.width, rw)
        gl.canvas.height = Math.max(gl.canvas.height, rh)
      }
      let p
      try {
        p = glProgram(src)
      } catch (e) {
        console.error('GOD\'S FAM MEDIA: error en el shader:', e && e.message)
        gl.progs.set(src, null)
        ctx.fillStyle = pal.at(0)
        ctx.fillRect(0, 0, w, h)
        return
      }
      if (!p) return
      const cols = new Float32Array(18)
      // los shaders esperan al menos 3 colores (fondo, medio, luz): con «Personal» (1 o 2 colores) se completan
      let st = pal.stops.slice(0, 6)
      if (st.length === 1) st = ['#000000', st[0], st[0]]
      if (st.length === 2) st = [st[0], pal.at(0.5).replace(/^rgb\((\d+),(\d+),(\d+)\)$/, (m, r, g, b) => '#' + [r, g, b].map((x) => (+x).toString(16).padStart(2, '0')).join('')), st[1]]
      st.forEach((s, i) => {
        const n = parseInt(String(s).slice(1), 16) || 0
        cols[i * 3] = ((n >> 16) & 255) / 255
        cols[i * 3 + 1] = ((n >> 8) & 255) / 255
        cols[i * 3 + 2] = (n & 255) / 255
      })
      g.viewport(0, 0, rw, rh)
      g.useProgram(p.prog)
      g.enableVertexAttribArray(0)
      g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0)
      g.uniform2f(p.u.R, rw, rh)
      g.uniform1f(p.u.T, t)
      g.uniform1f(p.u.PH, GF.phase(t, period))
      g.uniform3fv(p.u.C, cols)
      g.uniform1i(p.u.N, Math.max(1, st.length))
      if (o.uniforms && p.u.U) g.uniform4fv(p.u.U, o.uniforms(GF.phase(t, period), t))
      g.drawArrays(g.TRIANGLES, 0, 3)
      ctx.imageSmoothingQuality = 'high'
      ctx.globalAlpha = alpha
      ctx.drawImage(gl.canvas, 0, gl.canvas.height - rh, rw, rh, 0, 0, w, h)
      ctx.globalAlpha = 1
    }
  }

  /*
   * Base común de los fondos 3D (se pone delante del código de cada diseño): formas, cámara, estudio de luz para
   * los reflejos, material y acabado con zona de lectura. Todo el movimiento depende de PH (vuelta completa del
   * bucle), así el final enlaza con el principio. Macros NRM y AOC: el diseño define su propia función de escena.
   */
  GF.GL3D = `
#define TAU 6.28318530718
#define PI 3.14159265359
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,s,-s,c); }
float ease(float x){ x=clamp(x,0.,1.); return x*x*(3.-2.*x); }
float ease5(float x){ x=clamp(x,0.,1.); return x*x*x*(x*(x*6.-15.)+10.); }
// 0..1..0 con k vueltas enteras por bucle
float wave(float k, float off){ return .5-.5*cos(k*PH+off); }
// recorrido: avanza dist por vuelta, acelerando y frenando con suavidad (acc < 1)
float travel(float dist, float acc){ return (PH + acc*sin(PH))/TAU*dist; }
float sdBox(vec3 p, vec3 b){ vec3 q=abs(p)-b; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.); }
float sdBox2(vec2 p, vec2 b){ vec2 q=abs(p)-b; return length(max(q,0.))+min(max(q.x,q.y),0.); }
float sdRBox(vec3 p, vec3 b, float r){ return sdBox(p, b-r)-r; }
float smin(float a, float b, float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
vec3 camRay(vec3 ro, vec3 ta, vec2 p, float fl, float roll){
  vec3 f=normalize(ta-ro); vec3 r=normalize(cross(f, vec3(sin(roll),cos(roll),0.))); vec3 u=cross(r,f);
  return normalize(-p.x*r + p.y*u + fl*f);
}
// estudio oscuro con cajas de luz alargadas; spin las hace girar (los reflejos recorren las superficies)
vec3 studio(vec3 d, float spin){
  d.xz = rot(spin)*d.xz;
  float y = d.y;
  vec3 c = mix(C[0] + C[1]*.35, C[1]*1.1 + C[2]*.15, smoothstep(-.5, .9, y));
  float a = atan(d.z, d.x);
  vec3 L = mix(C[2], vec3(1.), .35);
  // franja de color en el horizonte (da el tono de la paleta a los metales)
  c += C[2]*.9*exp(-abs(y + .05)*9.);
  for(int i=0;i<3;i++){
    float fi=float(i);
    float da = abs(mod(a - fi*2.0944 - .4 + PI, TAU) - PI);
    c += L*(1.5 - .45*fi)*smoothstep(.2, .07, da)*smoothstep(-.35, 0., y)*smoothstep(.8, .45, y);
  }
  c += vec3(1.)*1.1*smoothstep(.9, .97, y);
  c += C[1]*.5*smoothstep(-.1, -.7, y);
  return c;
}
// material: alb color, met 0..1 (metal), gloss 0..1 (espejo), ao oclusión
vec3 lit(vec3 n, vec3 rd, vec3 alb, float met, float gloss, float ao, float spin){
  vec3 r = reflect(rd, n);
  float fre = pow(1. - max(dot(n, -rd), 0.), 5.);
  vec3 L = normalize(vec3(.45, .8, -.4));
  float dif = max(dot(n, L), 0.);
  float sky = .5 + .5*n.y;
  vec3 sharp = studio(r, spin);
  vec3 soft = mix(C[0]*.8 + C[1]*.2, C[1]*.8 + C[2]*.25, .5 + .5*r.y);
  vec3 env = mix(soft, sharp, gloss);
  vec3 F0 = mix(vec3(.05), alb, met);
  vec3 F = F0 + (1. - F0)*fre;
  vec3 diff = alb*(dif*.85 + sky*.3)*(1. - met);
  float sp = pow(max(dot(r, L), 0.), mix(10., 140., gloss));
  return (diff + env*F + sp*F*2.5*gloss)*ao;
}
// acabado: zona de lectura en el centro (más oscura y apagada para las letras blancas), viñeta y tono
vec3 finish(vec3 col, vec2 p, float calm){
  float z = 1. - smoothstep(.12, .62, length(p*vec2(.58, 1.)));
  float l = dot(col, vec3(.3, .59, .11));
  col = mix(col, mix(vec3(l), col, .8)*.45, z*calm);
  col *= mix(.6, 1., smoothstep(1.35, .5, length(p*vec2(.72, 1.))));
  // exposición equilibrada: que se vea en el proyector, pero sin quemar (lleva letra blanca encima)
  return 1. - exp(-col*1.6);
}
#define NRM(F,p,e) normalize(vec3(1,-1,-1)*F(p+vec3(1,-1,-1)*e)+vec3(-1,-1,1)*F(p+vec3(-1,-1,1)*e)+vec3(-1,1,-1)*F(p+vec3(-1,1,-1)*e)+vec3(1,1,1)*F(p+vec3(1,1,1)*e))
#define AOC(F,p,n) clamp(1. - 2.2*((.06 - F(p+n*.06)) + .5*(.18 - F(p+n*.18)) + .25*(.4 - F(p+n*.4))), 0.2, 1.)
`
  /** Matriz de giro (filas) a partir de ángulos en los ejes x, y, z: para U[] de los diseños 3D. */
  GF.rot3 = function (ax, ay, az) {
    const [cx, sx, cy, sy, cz, sz] = [Math.cos(ax), Math.sin(ax), Math.cos(ay), Math.sin(ay), Math.cos(az), Math.sin(az)]
    // R = Rz * Ry * Rx
    return [
      cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx,
      sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx,
      -sy, cy * sx, cy * cx
    ]
  }

  // ───────────── fotos (fotos/<nombre>.js: JPEG en base64 dentro del paquete; solo se cargan cuando un diseño las pide)
  const photoImg = {}
  const photoWait = {}
  GF.photo = function (name, uri) {
    const img = new Image()
    img.decoding = 'async'
    img.src = uri
    const done = img.decode().then(() => (photoImg[name] = img))
    if (photoWait[name]) photoWait[name].resolve(done)
  }
  /** Promesa de la foto (carga su archivo la primera vez). */
  GF.loadPhoto = function (name) {
    if (!/^[a-z0-9-]+$/.test(name)) return Promise.reject(new Error('foto no válida'))
    if (!photoWait[name]) {
      let resolve, reject
      const p = new Promise((a, b) => ((resolve = a), (reject = b)))
      photoWait[name] = { p, resolve }
      const s = document.createElement('script')
      s.src = `fotos/${name}.js`
      s.onerror = () => reject(new Error(`falta la foto ${name}`))
      document.head.appendChild(s)
    }
    return photoWait[name].p
  }
  /** La foto si ya está lista; si no, empieza a cargarla y devuelve null. */
  GF.getPhoto = function (name) {
    if (photoImg[name]) return photoImg[name]
    GF.loadPhoto(name).catch(() => {})
    return null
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
  // escribe todo en un único bloque de memoria (un temporizador de 10 min en 1080p son cientos de MB: sin copias de más)
  GF.muxWebM = function (chunks, o) {
    const head = el(ID.EBML, concat([elU([0x42, 0x86], 1), elU([0x42, 0xf7], 1), elU([0x42, 0xf2], 4), elU([0x42, 0xf3], 8), elS([0x42, 0x82], 'webm'), elU([0x42, 0x87], 4), elU([0x42, 0x85], 2)]))
    const info = el(ID.Info, concat([elU([0x2a, 0xd7, 0xb1], 1000000), elS([0x4d, 0x80], "GOD'S FAM MEDIA"), elS([0x57, 0x41], "GOD'S FAM MEDIA"), elF([0x44, 0x89], o.durationMs)]))
    const video = el([0xe0], concat([elU([0xb0], o.width), elU([0xba], o.height)]))
    const tracks = el(ID.Tracks, el([0xae], concat([elU([0xd7], 1), elU([0x73, 0xc5], 1), elU([0x83], 1), elU([0x9c], 0), elS([0x86], o.codec), elU([0x23, 0xe3, 0x83], Math.round(1e9 / o.fps)), video])))
    // grupos: uno por fotograma clave
    const groups = []
    let cur = null
    for (const c of chunks) {
      const ms = Math.round(c.timestamp / 1000)
      if (c.key || !cur) {
        cur = { time: ms, items: [] }
        groups.push(cur)
      }
      cur.items.push({ c, rel: ms - cur.time })
    }
    for (const g of groups) {
      g.tc = elU([0xe7], g.time)
      g.inner = g.tc.length + g.items.reduce((s, it) => s + 1 + 8 + 4 + it.c.data.length, 0)
      g.len = 4 + 8 + g.inner
    }
    // índice de saltos (posiciones fijas de 8 bytes: el tamaño no depende de los valores)
    const seek = (id, pos) => el(ID.Seek, concat([el(ID.SeekID, new Uint8Array(id)), elU(ID.SeekPos, pos, 8)]))
    const seekLen = el(ID.SeekHead, concat([seek(ID.Info, 0), seek(ID.Tracks, 0), seek(ID.Cues, 0)])).length
    const infoPos = seekLen
    const tracksPos = infoPos + info.length
    let pos = tracksPos + tracks.length
    const cuePoints = []
    for (const g of groups) {
      cuePoints.push(el([0xbb], concat([elU([0xb3], g.time), el([0xb7], concat([elU([0xf7], 1), elU([0xf1], pos, 8)]))])))
      pos += g.len
    }
    const cues = el(ID.Cues, concat(cuePoints))
    const seekHead = el(ID.SeekHead, concat([seek(ID.Info, infoPos), seek(ID.Tracks, tracksPos), seek(ID.Cues, pos)]))
    const bodyLen = pos + cues.length
    const out = new Uint8Array(head.length + 4 + 8 + bodyLen)
    let w = 0
    const put = (b) => {
      out.set(b, w)
      w += b.length
    }
    put(head)
    put(new Uint8Array(ID.Segment))
    put(size8(bodyLen))
    put(seekHead)
    put(info)
    put(tracks)
    for (const g of groups) {
      put(new Uint8Array(ID.Cluster))
      put(size8(g.inner))
      put(g.tc)
      for (const it of g.items) {
        put(new Uint8Array([0xa3]))
        put(size8(4 + it.c.data.length))
        put(new Uint8Array([0x81, (it.rel >> 8) & 255, it.rel & 255, it.c.key ? 0x80 : 0x00]))
        put(it.c.data)
      }
    }
    put(cues)
    return out
  }

  // ───────────── efectos de cine (profundidad, resplandor, grano). Todo con lienzos pequeños: barato aunque sea 1080p
  const fxCache = new Map()
  GF.fx = {
    /** Lienzo de trabajo reutilizable. */
    buffer(key, w, h) {
      let b = fxCache.get(key)
      if (!b || b.width !== w || b.height !== h) {
        b = new OffscreenCanvas(Math.max(1, w), Math.max(1, h))
        fxCache.set(key, b)
      }
      return b
    },
    /** Capa fija dibujada una sola vez por tamaño (cielo, ciudad desenfocada…). */
    once(key, w, h, draw) {
      const k = `${key}|${w}x${h}`
      let b = fxCache.get(k)
      if (!b) {
        if (fxCache.size > 60) fxCache.clear()
        b = new OffscreenCanvas(Math.max(1, w), Math.max(1, h))
        draw(b.getContext('2d'), w, h)
        fxCache.set(k, b)
      }
      return b
    },
    /**
     * Capa desenfocada: se dibuja en pequeño (1/div) y se amplía, así queda suave como una lente fuera de foco.
     * draw(g, bw, bh) dibuja en el lienzo pequeño; se suma a la imagen con «lighter».
     */
    soft(ctx, w, h, div, draw, alpha = 1, mode = 'lighter') {
      const bw = Math.max(16, Math.round(w / div))
      const bh = Math.max(9, Math.round((bw * h) / w))
      const b = GF.fx.buffer('soft' + div, bw, bh)
      const g = b.getContext('2d')
      g.setTransform(1, 0, 0, 1, 0, 0)
      g.globalCompositeOperation = 'source-over'
      g.globalAlpha = 1
      g.clearRect(0, 0, bw, bh)
      draw(g, bw, bh)
      ctx.save()
      ctx.globalCompositeOperation = mode
      ctx.globalAlpha = alpha
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(b, 0, 0, w, h)
      ctx.restore()
    },
    /** Resplandor: solo lo más brillante se difumina y se suma (como la luz en una cámara). */
    bloom(ctx, w, h, strength = 0.5, spread = 0.012) {
      const bw = Math.max(64, Math.round(w / 4))
      const bh = Math.round((bw * h) / w)
      const b = GF.fx.buffer('bloom', bw, bh)
      const g = b.getContext('2d')
      g.globalCompositeOperation = 'copy'
      g.filter = `brightness(0.7) contrast(2.6) blur(${Math.max(1, Math.round(bw * spread))}px)`
      g.drawImage(ctx.canvas, 0, 0, bw, bh)
      g.filter = 'none'
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      ctx.globalAlpha = strength
      ctx.drawImage(b, 0, 0, w, h)
      ctx.restore()
    },
    /** Grano de película que cambia 24 veces por segundo. */
    grain(ctx, w, h, t, amount = 0.05) {
      // en las vistas previas pequeñas el grano haría dibujos raros al reducirse: solo en el vídeo (720p o más)
      if (h < 700) return
      let tile = fxCache.get('grain')
      if (!tile) {
        tile = new OffscreenCanvas(256, 256)
        const g = tile.getContext('2d')
        const img = g.createImageData(256, 256)
        const r = GF.rand(4242)
        for (let i = 0; i < img.data.length; i += 4) {
          const v = 128 + (r() + r() + r() - 1.5) * 120
          img.data[i] = img.data[i + 1] = img.data[i + 2] = v
          img.data[i + 3] = 255
        }
        g.putImageData(img, 0, 0)
        fxCache.set('grain', tile)
      }
      const f = Math.floor(t * 24)
      const s = Math.max(1, Math.round(h / 1080))
      ctx.save()
      ctx.globalCompositeOperation = 'overlay'
      ctx.globalAlpha = amount
      const pat = ctx.createPattern(tile, 'repeat')
      ctx.scale(s, s)
      ctx.translate(-((f * 97) % 256), -((f * 57) % 256))
      ctx.fillStyle = pat
      ctx.fillRect(0, 0, w / s + 512, h / s + 512)
      ctx.restore()
    },
    /** Viñeta (bordes más oscuros, como una lente). */
    vignette(ctx, w, h, a = 0.55, inner = 0.32) {
      const m = Math.min(w, h)
      const v = ctx.createRadialGradient(w / 2, h / 2, m * inner, w / 2, h / 2, Math.hypot(w, h) * 0.6)
      v.addColorStop(0, 'rgba(0,0,0,0)')
      v.addColorStop(1, `rgba(0,0,0,${a})`)
      ctx.fillStyle = v
      ctx.fillRect(0, 0, w, h)
    },
    /** Punto de luz: centro casi blanco y halo de color. */
    glow(color, core = 0.15) {
      const k = `glow|${color}|${core}`
      let s = fxCache.get(k)
      if (!s) {
        s = new OffscreenCanvas(64, 64)
        const g = s.getContext('2d')
        const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32)
        rg.addColorStop(0, 'rgba(255,255,255,1)')
        rg.addColorStop(core, color)
        rg.addColorStop(0.45, color.replace(/rgb\(([^)]+)\)/, 'rgba($1,0.35)'))
        rg.addColorStop(1, 'rgba(0,0,0,0)')
        g.fillStyle = rg
        g.fillRect(0, 0, 64, 64)
        if (fxCache.size > 120) fxCache.clear()
        fxCache.set(k, s)
      }
      return s
    },
    /** Círculo de luz fuera de foco (bokeh): disco casi plano, borde algo más claro y canto suave. */
    bokeh(color, blur = 3) {
      const k = `bokeh|${color}|${blur}`
      let s = fxCache.get(k)
      if (!s) {
        s = new OffscreenCanvas(160, 160)
        const g = s.getContext('2d')
        g.filter = `blur(${blur}px)`
        g.translate(16, 16)
        const rg = g.createRadialGradient(64, 64, 0, 64, 64, 56)
        rg.addColorStop(0, color.replace(/rgb\(([^)]+)\)/, 'rgba($1,0.55)'))
        rg.addColorStop(0.8, color.replace(/rgb\(([^)]+)\)/, 'rgba($1,0.7)'))
        rg.addColorStop(0.94, color.replace(/rgb\(([^)]+)\)/, 'rgba($1,0.95)'))
        rg.addColorStop(1, color.replace(/rgb\(([^)]+)\)/, 'rgba($1,0)'))
        g.fillStyle = rg
        g.beginPath()
        g.arc(64, 64, 56, 0, Math.PI * 2)
        g.fill()
        if (fxCache.size > 120) fxCache.clear()
        fxCache.set(k, s)
      }
      return s
    }
  }

  // ───────────── temporizadores: cifras y textos (cada diseño elige su estilo)
  /** 287 s → «4:47» (los minutos sin cero delante, como un reloj de cuenta atrás). */
  GF.clock = function (s) {
    const v = Math.max(0, Math.ceil(s - 1e-6))
    return Math.floor(v / 60) + ':' + String(v % 60).padStart(2, '0')
  }
  /**
   * Cuenta atrás de un temporizador. o = { total (s), caption, end } (lo que elige el usuario).
   * s = estilo del diseño: font, weight, size (parte de la altura), y (centro, 0..1), fill(ctx, x0, y0, x1, y1),
   * glow, glowBlur, capFont, capSize, capColor, capSpacing, capUpper, capPos ('below' | 'above'), capGap.
   * La cifra que cambia se funde con la anterior. Al llegar a cero, las cifras se funden con el texto final.
   */
  GF.countdown = function (ctx, w, h, t, o, s) {
    const total = o.total || 300
    const rem = Math.max(0, total - t)
    const size = h * (s.size || 0.24)
    const cx = w / 2
    const cy = h * (s.y || 0.5)
    const fam = s.font || 'Georgia, serif'
    const font = `${s.weight || 400} ${size}px ${fam}`
    const endA = o.end ? Math.min(1, Math.max(0, (t - total) / 0.9)) : 0
    ctx.save()
    ctx.textBaseline = 'alphabetic'
    ctx.textAlign = 'center'
    const base = cy + size * 0.35
    const top = cy - size * 0.42
    const paintText = (text, x, y, alpha, width) => {
      if (alpha <= 0.003) return
      ctx.globalAlpha = alpha
      if (s.shadow !== false) {
        // sombra de contacto suave: separa las cifras del fondo
        ctx.shadowColor = 'rgba(0,0,0,0.55)'
        ctx.shadowBlur = size * 0.08
        ctx.shadowOffsetY = size * 0.02
        ctx.fillStyle = 'rgba(0,0,0,0.35)'
        ctx.fillText(text, x, y)
        ctx.shadowOffsetY = 0
      }
      ctx.fillStyle = s.fill ? s.fill(ctx, x - width / 2, top, x + width / 2, base) : '#fff'
      if (s.glow) {
        ctx.shadowColor = s.glow
        ctx.shadowBlur = size * (s.glowBlur || 0.12)
      } else ctx.shadowBlur = 0
      ctx.fillText(text, x, y)
      ctx.shadowBlur = 0
      ctx.shadowColor = 'transparent'
    }
    if (endA < 1) {
      ctx.font = font
      const str = GF.clock(rem)
      const prev = GF.clock(rem + 1)
      const since = rem <= 0 ? 1 : Math.ceil(rem - 1e-6) - rem // 0 = acaba de cambiar
      const k = Math.min(1, since / 0.4)
      const ease = 1 - Math.pow(1 - k, 3)
      const cell = ctx.measureText('0').width * 1.02
      const colon = ctx.measureText(':').width * 1.35
      const widths = [...str].map((ch) => (ch === ':' ? colon : cell))
      const tw = widths.reduce((a, b) => a + b, 0)
      let x = cx - tw / 2
      const same = prev.length === str.length
      ;[...str].forEach((ch, i) => {
        const wi = widths[i]
        const xc = x + wi / 2
        const changed = !same || prev[i] !== ch
        if (changed && ease < 1) {
          if (same) paintText(prev[i], xc, base - ease * size * 0.08, (1 - endA) * (1 - ease), tw)
          paintText(ch, xc, base + (1 - ease) * size * 0.08, (1 - endA) * ease, tw)
        } else paintText(ch, xc, base, 1 - endA, tw)
        x += wi
      })
    }
    if (endA > 0) {
      const es = Math.min(size * 0.62, (w * 0.86) / Math.max(3, o.end.length * 0.52))
      ctx.font = `${s.weight || 400} ${es}px ${fam}`
      paintText(o.end, cx, cy + es * 0.33, endA, ctx.measureText(o.end).width)
    }
    if (o.caption && endA < 1) {
      const cs = size * (s.capSize || 0.16)
      const text = s.capUpper ? o.caption.toUpperCase() : o.caption
      ctx.font = `${s.capWeight || 400} ${cs}px ${s.capFont || fam}`
      if ('letterSpacing' in ctx) ctx.letterSpacing = `${Math.round(cs * (s.capSpacing || 0))}px`
      const gap = size * (s.capGap == null ? 0.14 : s.capGap)
      const y = s.capPos === 'above' ? top - gap : base + cs * (0.95 + (s.capDrop || 0)) + gap
      ctx.globalAlpha = 1 - endA
      ctx.shadowColor = 'rgba(0,0,0,0.6)'
      ctx.shadowBlur = cs * 0.35
      ctx.fillStyle = s.capColor || 'rgba(255,255,255,.85)'
      ctx.fillText(text, cx, y)
    }
    ctx.restore()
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
    if (d.prepare) await d.prepare(o.opts)
    const { cfg, name } = await pickCodec(w, h, o.bitrate || BITRATE[h] || 9_000_000)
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
    GF.rendering = true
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
      GF.rendering = false
      if (encoder.state !== 'closed') encoder.close()
    }
    onProgress && onProgress(1)
    chunks.sort((a, b) => a.timestamp - b.timestamp)
    return GF.muxWebM(chunks, { width: w, height: h, fps: GF.FPS, codec: name, durationMs: (total * 1000) / GF.FPS })
  }

  /** Imagen fija (PNG: los degradados no hacen escalones). */
  GF.renderImage = async function (d, o) {
    if (d.prepare) await d.prepare(o.opts)
    const canvas = new OffscreenCanvas(o.width, o.height)
    const ctx = canvas.getContext('2d', { alpha: false })
    GF.drawFrame(d, ctx, o.width, o.height, o.at != null ? o.at : d.stillAt || 0, o.stops, o.opts)
    const blob = await canvas.convertToBlob({ type: 'image/png' })
    return new Uint8Array(await blob.arrayBuffer())
  }
})()
