/* GOD'S FAM MEDIA · Portal Shift — anillos monumentales con hojas de diafragma. Cada portal está cerrado a lo
 * lejos; al acercarnos sus hojas se abren en espiral, el anillo gira y se desplaza, y la cámara pasa por la
 * apertura hacia la siguiente capa. Un marco exterior macizo rodea cada diafragma.
 * Escena 3D en WebGL. Vuelta completa cada 30 s: la cámara cruza justo 6 portales y enlaza sin saltos. */
'use strict'
;(function () {
  const PERIOD = 30
  const SRC = `
const float S = 8.;
const float NC = 6.;
const float D = S*NC;
const float W0 = TAU/D;
float zc(){ return travel(D, .28); }
// recorrido lateral común a portales y cámara (la cámara siempre pasa por el centro de cada portal)
vec2 off(float z){ return vec2(1.6*sin(z*W0*2. + 1.), .8*sin(z*W0*3.)); }
float gopen; float gpart; float gid;
float openAt(float id){ return ease(smoothstep(S*1.9, S*.35, id*S - zc())); }
float map(vec3 p){
  float id = floor(p.z/S + .5);
  float zz = p.z - id*S;
  vec2 q = p.xy - off(id*S);
  float op = openAt(id);
  float dir = mod(id, 2.) < .5 ? 1. : -1.;
  q = rot(dir*(PH + op*1.4) + id*TAU/NC*2.)*q;
  gopen = op; gid = id;
  // marco exterior octogonal y biselado
  float r = length(q);
  vec2 a8 = abs(q);
  float oct = max(max(a8.x, a8.y), (a8.x + a8.y)*.7071);
  float frame = max(abs(oct - 5.6) - .55, abs(zz) - .55) - .08;
  // hojas del diafragma: 8 sectores; al abrirse se retiran hacia fuera y giran (espiral)
  float N = 8.;
  float an = atan(q.y, q.x) - op*.9;
  float sec = TAU/N;
  float ai = mod(an + sec*.5, sec) - sec*.5;
  vec2 b = r*vec2(cos(ai), sin(ai));
  float rin = mix(.35, 4.6, op);
  vec2 bc = b - vec2(rin + 1.4, 0.);
  bc = rot(.35)*bc;
  float blade = max(sdBox2(bc, vec2(1.45, r*tan(sec*.5)*.98 + .02)) , abs(zz + .1*sin(an*N*.5)) - .12) - .04;
  blade = max(blade, oct - 5.1);
  float d = min(frame, blade);
  gpart = frame < blade ? 0. : 1.;
  return min(d*.8, S - abs(zz) - 1.);
}
vec3 image(vec2 uv, vec2 p){
  float z = zc();
  vec3 ro = vec3(off(z), z);
  vec3 ta = vec3(off(z + 6.), z + 6.) + vec3(.4*sin(PH*2.), .25*cos(PH*3.), 0.);
  vec3 rd = camRay(ro, ta, p, 1.3, .2*sin(PH) + .08*sin(PH*3.));
  float t = .05, hit = 0., glow = 0.;
  for(int i=0;i<100;i++){
    vec3 q = ro + rd*t;
    float d = map(q);
    glow += exp(-d*4.)*.012*(1. - .5*gopen)*exp(-t*.04);
    if(d < .0012*t){ hit = 1.; break; }
    t += d;
    if(t > 50.) break;
  }
  vec3 bg = C[0]*.5 + C[2]*.35*exp(-length(p)*3.);
  vec3 col = bg;
  if(hit > .5){
    vec3 q = ro + rd*t;
    vec3 n = NRM(map, q, .003);
    float ao = AOC(map, q, n);
    map(q);
    float part = gpart;
    if(part < .5) col = lit(n, rd, mix(C[1], vec3(.6), .3), .85, .7, ao, PH);
    else col = lit(n, rd, C[1]*.7 + .08, .6, .55, ao, -PH);
    // filo de luz en el borde interior de las hojas y del marco
    vec2 lq = q.xy - off(floor(q.z/S + .5)*S);
    float rr = length(lq);
    float rim = smoothstep(.3, .0, abs(n.z))*.7;
    col += C[2]*rim*(.6 + .4*wave(4., gid));
    col = mix(col, bg, 1. - exp(-t*.05));
  }
  col += C[2]*glow*.8;
  return finish(col, p, .7);
}`
  GF.design({
    id: 'portal-shift',
    tab: 'moviles',
    name: 'Portal Shift',
    desc: 'Anillos monumentales que se abren como un diafragma, giran y se desplazan mientras la cámara atraviesa cada apertura.',
    period: PERIOD,
    durations: [30, 60],
    stillAt: 3,
    palettes: [
      { name: 'Celeste', stops: ['#020409', '#1e2c4a', '#8ad0ff'] },
      { name: 'Bronce', stops: ['#060402', '#3e2a16', '#ffbe6a'] },
      { name: 'Ultravioleta', stops: ['#04020a', '#2a1650', '#b48aff'] },
      { name: 'Rojo', stops: ['#070202', '#401414', '#ff6a5a'] },
      { name: 'Menta', stops: ['#020706', '#163a32', '#8affd8'] },
      { name: 'Acero', stops: ['#050506', '#30333a', '#f0f4ff'] }
    ],
    draw: GF.shader(GF.GL3D + SRC, PERIOD, { live: 0.75, blur: 0.5 })
  })
})()
