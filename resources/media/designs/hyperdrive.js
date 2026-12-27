/* GOD'S FAM MEDIA · Hyperdrive — túnel de marcos geométricos biselados que pasan junto a la cámara. Los marcos
 * giran en sentidos opuestos (pares e impares), el túnel se ensancha y se estrecha mientras avanzamos y una ola de
 * luz recorre las aristas interiores. La cámara acelera y frena, se balancea y gira un poco sobre sí misma.
 * Escena 3D en WebGL. Vuelta completa cada 30 s: la cámara avanza justo 28 marcos y todo enlaza sin saltos. */
'use strict'
;(function () {
  const PERIOD = 30
  const SRC = `
const float S = 2.2;          // separación entre marcos
const float NC = 28.;         // marcos por vuelta
const float D = S*NC;         // recorrido por vuelta
const float W0 = TAU/D;
float gid;                    // marco tocado
float radAt(float z){ return 2.55 + .8*sin(2.*W0*z + 2.*PH) + .42*sin(5.*W0*z - PH); }
vec3 frameLocal(vec3 p, out float zz, out float r){
  float id = floor(p.z/S + .5);
  zz = p.z - id*S;
  float dir = mod(id, 2.) < .5 ? 1. : -1.;
  r = radAt(id*S);
  vec2 q = rot(dir*(2.*PH + ease(wave(1., id*TAU/NC*5.))*.6) + id*TAU/NC*3.)*p.xy;
  gid = id;
  return vec3(q, id);
}
float map(vec3 p){
  float zz, r;
  vec3 q = frameLocal(p, zz, r);
  float sq = sdBox2(q.xy, vec2(r - .35)) - .35;     // cuadrado de esquinas redondas
  float ring = abs(sq) - .24;                        // grosor del marco
  vec2 e = vec2(ring, abs(zz) - .16);
  float d = min(max(e.x, e.y), 0.) + length(max(e, 0.)) - .05;   // bisel
  return min(d, S - abs(zz) - .25);
}
vec3 image(vec2 uv, vec2 p){
  float zc = travel(D, .38);
  vec3 ro = vec3(.55*sin(PH*2.), .35*sin(PH*3. + 1.), zc);
  vec3 ta = ro + vec3(.6*sin(PH*2. + .9), .3*cos(PH*3.), 5.);
  vec3 rd = camRay(ro, ta, p, 1.25, .22*sin(PH) + .1*sin(PH*3.));
  float t = .05, glow = 0., hit = 0.;
  for(int i=0;i<80;i++){
    vec3 q = ro + rd*t;
    float d = map(q);
    // halo de las aristas encendidas (luz volumétrica alrededor de cada marco)
    float lum = .45 + .55*wave(6., gid*TAU/NC*4.);
    glow += exp(-d*7.)*lum*.03*exp(-t*.05);
    if(d < .0015*t){ hit = 1.; break; }
    t += d*.9;
    if(t > 60.) break;
  }
  vec3 bg = C[0]*.6 + C[1]*.45*exp(-length(p)*1.8);
  vec3 col = bg;
  if(hit > .5){
    vec3 q = ro + rd*t;
    vec3 n = NRM(map, q, .0025);
    float ao = AOC(map, q, n);
    float zz, r;
    vec3 lq = frameLocal(q, zz, r);
    float id = gid;
    vec3 alb = mix(C[1]*.8, vec3(.55), .3);
    col = lit(n, rd, alb, .92, .85, ao, PH + id*TAU/NC*2.);
    // filo de luz en la cara interior (tira encendida) y en el canto exterior
    float sq = sdBox2(lq.xy, vec2(r - .35)) - .35;
    float inner = smoothstep(.07, .02, abs(sq + .24)) * smoothstep(.1, .06, abs(zz));
    float outer = smoothstep(.05, .0, abs(sq - .24)) * smoothstep(.13, .09, abs(zz)) * .5;
    float lum = .35 + .65*wave(6., id*TAU/NC*4.);
    col += mix(C[2], vec3(1.), .35)*(inner*4. + outer)*lum;
    col = mix(col, bg, 1. - exp(-t*.045));
  }
  col += mix(C[1], C[2], .6)*glow;
  return finish(col, p, .75);
}`
  GF.design({
    id: 'hyperdrive',
    tab: 'moviles',
    name: 'Hyperdrive',
    desc: 'Túnel de marcos biselados que pasan junto a la cámara, giran en sentidos opuestos y se ensanchan y estrechan.',
    period: PERIOD,
    durations: [30, 60],
    stillAt: 4,
    palettes: [
      { name: 'Azul eléctrico', stops: ['#02040a', '#14306e', '#6fd2ff'] },
      { name: 'Oro', stops: ['#070401', '#4a2f0c', '#ffd27a'] },
      { name: 'Magenta', stops: ['#08020a', '#4a0f4e', '#ff7ae0'] },
      { name: 'Esmeralda', stops: ['#010806', '#0c4a38', '#7affc8'] },
      { name: 'Plata', stops: ['#050506', '#2e3038', '#ffffff'] },
      { name: 'Fuego', stops: ['#0a0201', '#5a1606', '#ff9a4a'] }
    ],
    draw: GF.shader(GF.GL3D + SRC, PERIOD, { live: 0.75, blur: 0.5 })
  })
})()
