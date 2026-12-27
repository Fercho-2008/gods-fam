/* GOD'S FAM MEDIA · Crystal Explosion — diez cristales tallados (prismas de seis caras con punta) sobre fondo
 * oscuro. Empiezan como una geoda que estalla desde el centro, salen disparados en profundidad, orbitan girando
 * sobre sí mismos y se ensamblan en una corona; luego vuelven a estallar y forman otra vez la geoda. Cada cristal
 * lleva luz dentro que se refracta en sus caras, con reflejos de estudio en los cantos.
 * Escena 3D en WebGL; posiciones y giros calculados en JavaScript una vez por fotograma (U[]).
 * Vuelta completa cada 30 s. */
'use strict'
;(function () {
  const PERIOD = 30
  const NB = 10
  const TAU = Math.PI * 2
  const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l] }
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  const lerp = (a, b, t) => a + (b - a) * t
  const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]
  const ease5 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * x * (x * (x * 6 - 15) + 10))
  // geoda: direcciones repartidas en una esfera (espiral de Fibonacci); corona: anillo de cristales inclinados
  const A = []
  const B = []
  const O = []
  for (let i = 0; i < NB; i++) {
    const y = 1 - (2 * (i + 0.5)) / NB
    const r = Math.sqrt(1 - y * y)
    const th = i * 2.39996
    const dir = [Math.cos(th) * r, y * 0.8, Math.sin(th) * r]
    const len = 0.55 + ((i * 37) % 10) / 22
    A.push({ p: dir.map((c) => c * (len + 0.15)), dir: norm(dir), s: [0.24 + (i % 3) * 0.04, len] })
    const a = (i / NB) * TAU
    const out = [Math.cos(a), 0, Math.sin(a)]
    B.push({ p: [out[0] * 2.4, (i % 2 ? 0.25 : -0.25), out[2] * 2.4], dir: norm([out[0] * 0.35, 1, out[2] * 0.35]), s: [0.22, 0.8 + (i % 2) * 0.25] })
    O.push({ r: 3.2 + (i % 4) * 0.6, h: ((i * 0.53) % 1.6) - 0.8, k: i % 2 ? 1 : -1, ph: i * 1.7 })
  }
  const buf = new Float32Array(64 * 4)
  function frameFor(dir, spin) {
    const y = norm(dir)
    const ref = Math.abs(y[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]
    let x = norm(cross(ref, y))
    let z = cross(x, y)
    const c = Math.cos(spin), s = Math.sin(spin)
    const x2 = [x[0] * c + z[0] * s, x[1] * c + z[1] * s, x[2] * c + z[2] * s]
    const z2 = cross(x2, y)
    return [x2, y, z2] // filas: llevan del mundo al espacio del cristal
  }
  function uniforms(ph) {
    const u = ph / TAU
    let m, w, from, to
    if (u < 0.5) {
      const k = Math.min(1, Math.max(0, (u - 0.06) / 0.38))
      m = ease5(k); w = Math.pow(Math.sin(Math.PI * k), 2); from = A; to = B
    } else {
      const k = Math.min(1, Math.max(0, (u - 0.56) / 0.38))
      m = ease5(k); w = Math.pow(Math.sin(Math.PI * k), 2); from = B; to = A
    }
    for (let i = 0; i < NB; i++) {
      const f = from[i], g = to[i], o = O[i]
      const oa = o.k * ph * 2 + o.ph
      const op = [Math.cos(oa) * o.r, o.h * 1.8 + Math.sin(oa * 2) * 0.5, Math.sin(oa) * o.r * 0.8]
      const p = lerp3(lerp3(f.p, g.p, m), op, w)
      let dir = norm(lerp3(f.dir, g.dir, m))
      // al volar dan volteretas
      const tum = w * Math.sin(ph * 2 + o.ph) * 2.2
      dir = norm([dir[0] + Math.sin(tum) * 0.9, dir[1] * Math.cos(tum), dir[2] + Math.cos(tum + i) * w])
      const R = frameFor(dir, ph * 2 * o.k + i)
      const s = [lerp(f.s[0], g.s[0], m), lerp(f.s[1], g.s[1], m)]
      const b = i * 16
      buf.set([p[0], p[1], p[2], s[1] + 0.6], b)
      buf.set([R[0][0], R[0][1], R[0][2], s[0], R[1][0], R[1][1], R[1][2], s[1], R[2][0], R[2][1], R[2][2], 0], b + 4)
    }
    return buf
  }
  const SRC = `
const int NB = ${NB};
vec3 gpq;           // punto en el espacio del cristal tocado
float glen;         // largo del cristal tocado
// prisma de seis caras con punta en los dos extremos (r = radio, hc = mitad del cuerpo recto)
float sdGem(vec3 q, float r, float hc){
  vec2 a2 = abs(q.xz);
  float a = max(a2.x*.866 + a2.y*.5, a2.y);
  const float K = 1.7;
  return max(a - r, (a + K*abs(q.y) - r - K*hc)*.507);
}
float map(vec3 p){
  p.xz = rot(PH)*p.xz;
  p.xy = rot(.2*sin(PH))*p.xy;
  float d = 1e5;
  for(int i=0;i<NB;i++){
    vec4 P = U[i*4];
    vec3 q = p - P.xyz;
    if(length(q) - P.w > d) continue;
    vec4 r0 = U[i*4+1], r1 = U[i*4+2], r2 = U[i*4+3];
    q = vec3(dot(r0.xyz, q), dot(r1.xyz, q), dot(r2.xyz, q));
    float g = sdGem(q, r0.w, r1.w*.55);
    if(g < d){ d = g; gpq = q; glen = r1.w; }
  }
  return d;
}
vec3 image(vec2 uv, vec2 p){
  float a = -PH*.5 + .5*sin(PH*2.);
  vec3 ro = vec3(8.*sin(a), 1.4*sin(PH) + .8, -8.*cos(a));
  vec3 rd = camRay(ro, vec3(0., .15*sin(PH*2.), 0.), p, 1.7, .08*sin(PH));
  // fondo oscuro con un haz de luz suave que entra en diagonal
  vec3 bg = C[0]*.45 + C[1]*.22*exp(-abs(p.x*.6 + p.y + .1*sin(PH))*2.5);
  float t = 2., hit = 0., glow = 0.;
  for(int i=0;i<84;i++){
    float d = map(ro + rd*t);
    glow += exp(-d*5.)*.012;
    if(d < .0012*t){ hit = 1.; break; }
    t += d*.9;
    if(t > 18.) break;
  }
  vec3 col = bg;
  if(hit > .5){
    vec3 q = ro + rd*t;
    vec3 n = NRM(map, q, .0015);
    map(q);
    vec3 lq = gpq;
    float fre = .06 + .94*pow(1. - max(dot(n, -rd), 0.), 4.);
    vec3 refl = studio(reflect(rd, n), PH*2.)*.75;
    // luz interior: más intensa en el corazón del cristal; la refracción la desvía en cada cara
    vec3 r1 = refract(rd, n, 1./1.6);
    float core = exp(-dot(lq.xz, lq.xz)*6.)*(1. - .55*abs(lq.y)/max(glen, .3));
    float facet = .5 + .5*sin(dot(r1, vec3(7., 3., 5.)) + PH*2.);
    vec3 disp = vec3(studio(r1*vec3(1.03, 1., 1.), PH).r, studio(r1, PH).g, studio(r1*vec3(.97, 1., 1.), PH).b);
    vec3 inner = C[2]*(.08 + 1.3*core)*(.25 + .75*facet*facet) + disp*mix(vec3(1.), C[2], .7)*.45 + C[1]*.15;
    col = mix(inner, refl, fre);
    float sp = pow(max(dot(reflect(rd, n), normalize(vec3(.4, .8, -.4))), 0.), 90.);
    col += vec3(sp)*1.6;
  }
  col += C[2]*glow;
  return finish(col, p, .65);
}`
  GF.design({
    id: 'crystal-explosion',
    tab: 'moviles',
    name: 'Crystal Explosion',
    desc: 'Cristales tallados con luz dentro: estallan desde el centro, orbitan en profundidad y se ensamblan en una corona.',
    period: PERIOD,
    durations: [30, 60],
    stillAt: 7,
    palettes: [
      { name: 'Zafiro', stops: ['#010208', '#0c1640', '#5aa8ff'] },
      { name: 'Ámbar', stops: ['#060301', '#3a1c06', '#ffb040'] },
      { name: 'Amatista', stops: ['#04010a', '#260c4e', '#c47aff'] },
      { name: 'Esmeralda', stops: ['#010604', '#06321e', '#40ffa0'] },
      { name: 'Rubí', stops: ['#080102', '#40060e', '#ff4a6a'] },
      { name: 'Diamante', stops: ['#040508', '#1e222c', '#e8f0ff'] }
    ],
    draw: GF.shader(GF.GL3D + SRC, PERIOD, { live: 0.65, blur: 0.5, uniforms })
  })
})()
