/* GOD'S FAM MEDIA · Morphing Geometry — una escultura poliédrica se divide en sus ocho octantes. Las piezas se
 * alejan girando cada una sobre un eje distinto y, mientras están fuera, la forma cambia; al volver se ensamblan
 * en otra figura: octaedro → cubo → dodecaedro → octaedro. Las caras de corte se encienden al separarse.
 * La cámara orbita durante toda la transformación.
 * Escena 3D en WebGL; posiciones y giros calculados en JavaScript una vez por fotograma (U[]).
 * Vuelta completa cada 30 s. */
'use strict'
;(function () {
  const PERIOD = 30
  const TAU = Math.PI * 2
  const ease5 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * x * (x * (x * 6 - 15) + 10))
  const S = []
  for (let i = 0; i < 8; i++) S.push([i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1])
  // eje de giro propio de cada pieza
  const AX = S.map((s, i) => [s[1] * 0.7 + (i % 3) * 0.3, s[2] * 0.6 - 0.4, s[0] * 0.8 + 0.2])
  const buf = new Float32Array(64 * 4)
  function axisRot(ax, a) {
    const l = Math.hypot(ax[0], ax[1], ax[2])
    const [x, y, z] = [ax[0] / l, ax[1] / l, ax[2] / l]
    const c = Math.cos(a), s = Math.sin(a), k = 1 - c
    return [c + x * x * k, x * y * k - z * s, x * z * k + y * s, y * x * k + z * s, c + y * y * k, y * z * k - x * s, z * x * k - y * s, z * y * k + x * s, c + z * z * k]
  }
  function uniforms(ph) {
    const u = ph / TAU
    // tres cambios por vuelta (cada tercio: quieta 30 %, sale, cambia y vuelve)
    const seg = Math.floor(u * 3)
    const f = u * 3 - seg
    const k = Math.min(1, Math.max(0, (f - 0.25) / 0.7))
    const out = Math.pow(Math.sin(Math.PI * k), 2)
    const m = ease5(k)
    const w = [0, 0, 0]
    w[seg] += 1 - m
    w[(seg + 1) % 3] += m
    for (let i = 0; i < 8; i++) {
      const s = S[i]
      const dist = out * (1.25 + (i % 3) * 0.35)
      const T = [s[0] * dist, s[1] * dist + Math.sin(ph * 2 + i) * out * 0.6, s[2] * dist]
      // vueltas enteras al volar: la pieza vuelve a su sitio con la misma orientación
      const R = axisRot(AX[i], TAU * (i % 2 ? 1 : -1) * ease5((k - 0.12) / 0.76))
      const b = i * 16
      buf.set([T[0], T[1], T[2], 0], b)
      buf.set([R[0], R[1], R[2], 0, R[3], R[4], R[5], 0, R[6], R[7], R[8], 0], b + 4)
    }
    buf.set([w[0], w[1], w[2], out], 32 * 4)
    return buf
  }
  const SRC = `
float gcut; float gpiece;
float shape(vec3 q){
  vec4 W = U[32];
  vec3 a = abs(q);
  float oct = (a.x + a.y + a.z - 1.45)*.57735;
  float box = sdBox(q, vec3(.92)) ;
  // dodecaedro: 12 planos (proporción áurea)
  const float G = 1.618034;
  vec3 n1 = normalize(vec3(0., 1., G)), n2 = normalize(vec3(1., G, 0.)), n3 = normalize(vec3(G, 0., 1.));
  float dod = max(max(dot(a, n1), dot(a, n2)), dot(a, n3)) - 1.;
  return (W.x*oct + W.y*box + W.z*dod)/(W.x + W.y + W.z) - .03;
}
float map(vec3 p){
  p.xz = rot(PH)*p.xz;
  float d = 1e5;
  for(int i=0;i<8;i++){
    vec3 s = vec3(float(i & 1)*2. - 1., float((i >> 1) & 1)*2. - 1., float((i >> 2) & 1)*2. - 1.);
    vec3 T = U[i*4].xyz;
    vec3 c = s*.5;                          // centro aproximado de la pieza
    vec3 q = p - T - c;
    if(length(q) - 1.3 > d) continue;
    q = vec3(dot(U[i*4+1].xyz, q), dot(U[i*4+2].xyz, q), dot(U[i*4+3].xyz, q)) + c;
    float cut = max(max(-q.x*s.x, -q.y*s.y), -q.z*s.z) + .015;
    float sh = shape(q);
    float pd = max(sh, cut);
    if(pd < d){ d = pd; gcut = cut - sh; gpiece = float(i); }
  }
  return d;
}
vec3 image(vec2 uv, vec2 p){
  float a = -PH + .35*sin(PH*3.);
  vec3 ro = vec3(6.6*cos(a), 1.6*sin(PH*2.) + .9, 6.6*sin(a));
  vec3 rd = camRay(ro, vec3(0., .1*sin(PH*3.), 0.), p, 1.75, .1*sin(PH*2.));
  float t = 1., hit = 0., glow = 0.;
  for(int i=0;i<90;i++){
    float d = map(ro + rd*t);
    glow += exp(-d*6.)*.01*U[32].w;
    if(d < .001*t){ hit = 1.; break; }
    t += d*.9;
    if(t > 18.) break;
  }
  vec3 bg = C[0]*.5 + C[1]*.25*exp(-length(p*vec2(.7, 1.))*1.6);
  vec3 col = bg;
  if(hit > .5){
    vec3 q = ro + rd*t;
    vec3 n = NRM(map, q, .0015);
    float ao = AOC(map, q, n);
    map(q);
    // cara exterior: cerámica oscura brillante con el color de la paleta; cara de corte: encendida
    bool cutFace = gcut > -.01;
    col = lit(n, rd, mix(C[1], vec3(.5), .25), .55, .85, ao, PH*1.5);
    if(cutFace) col = C[2]*(.3 + .3*U[32].w)*(.6 + .4*max(dot(n, -rd), 0.)) + studio(reflect(rd, n), PH)*.06;
    float sp = pow(max(dot(reflect(rd, n), normalize(vec3(.4, .8, -.4))), 0.), 80.);
    col += vec3(sp)*.8;
  }
  col += C[2]*glow;
  return finish(col, p, .6);
}`
  GF.design({
    id: 'morphing-geometry',
    tab: 'moviles',
    name: 'Morphing Geometry',
    desc: 'Una escultura poliédrica se divide en piezas que giran, se alejan y se ensamblan en otra forma mientras la cámara orbita.',
    period: PERIOD,
    durations: [30, 60],
    stillAt: 7,
    palettes: [
      { name: 'Grafito y oro', stops: ['#050403', '#2a2622', '#ffc45a'] },
      { name: 'Azul y cian', stops: ['#020309', '#16244e', '#5ae0ff'] },
      { name: 'Blanco y rosa', stops: ['#070607', '#4a4448', '#ff7ab4'] },
      { name: 'Verde y lima', stops: ['#020604', '#16362a', '#b4ff5a'] },
      { name: 'Morado y oro', stops: ['#05030a', '#2e1a52', '#ffd07a'] },
      { name: 'Rojo y blanco', stops: ['#070203', '#4a1218', '#ffffff'] }
    ],
    draw: GF.shader(GF.GL3D + SRC, PERIOD, { live: 0.7, blur: 0.5, uniforms })
  })
})()
