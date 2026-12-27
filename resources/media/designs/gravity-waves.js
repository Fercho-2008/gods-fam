/* GOD'S FAM MEDIA · Gravity Waves — una superficie 3D brillante se eleva en crestas pronunciadas, se hunde y lanza
 * ondas que avanzan hacia la cámara; un foco de ondas circulares se mueve por delante. La cámara sobrevuela el
 * relieve a baja altura, sube y baja con él e inclina el horizonte en las curvas. Rejilla de luz sobre el relieve.
 * Escena 3D en WebGL. Vuelta completa cada 30 s: la cámara recorre justo un tramo que se repite y enlaza sin saltos. */
'use strict'
;(function () {
  const PERIOD = 30
  const SRC = `
const float D = 72.;               // recorrido por vuelta
const float W0 = TAU/D;
float zc(){ return travel(D, .3); }
vec2 src(){ return vec2(5.*sin(PH*2.), zc() + 22. + 4.*cos(PH)); }
float hgt(vec2 q){
  // ondas planas que vienen hacia la cámara (números enteros de ondas por tramo)
  float h = 0.;
  h += .55*pow(max(.5 + .5*sin(q.x*.25 + q.y*W0*12. + PH*6.), 0.), 2.2);
  h += .35*pow(max(.5 + .5*sin(-q.x*.33 + q.y*W0*17. + PH*8. + 1.), 0.), 2.);
  h += .18*sin(q.x*.7 + q.y*W0*29. + PH*10.);
  // ondas circulares desde un foco que se mueve por delante
  float r = length(q - src());
  h += .7*sin(r*1.1 + PH*12.)*exp(-r*.07)*smoothstep(0., 3., r);
  // levantamiento lento a los lados: crestas grandes en los laterales
  h += .9*smoothstep(2., 9., abs(q.x))*(.6 + .4*sin(q.y*W0*4. + PH*2.));
  return h - 1.;
}
vec3 image(vec2 uv, vec2 p){
  float z = zc();
  float cx = 1.2*sin(PH*2.);
  float hc = max(max(hgt(vec2(cx, z)), hgt(vec2(cx, z + 1.5))), max(hgt(vec2(cx, z + 3.5)), hgt(vec2(cx*1.3, z + 6.))));
  vec3 ro = vec3(cx, 1.05 + max(hc, -1.) + .25*sin(PH*3.), z);
  vec3 ta = vec3(1.2*sin(PH*2. + .8), ro.y - .5, z + 8.);
  vec3 rd = camRay(ro, ta, p, 1.2, .12*sin(PH*2.));
  float t = .1, hit = 0.;
  for(int i=0;i<110;i++){
    vec3 q = ro + rd*t;
    float d = q.y - hgt(q.xz);
    if(d < .002*t){ hit = 1.; break; }
    t += max(d*.45, .01);
    if(t > 45.) break;
  }
  // comprobación del choque: algunas tarjetas dan falsos choques en el cielo (aros negros)
  if(hit > .5){ vec3 qh = ro + rd*t; if(abs(qh.y - hgt(qh.xz)) > .08 || isnan(t)) hit = 0.; }
  // cielo: degradado con resplandor en el horizonte
  vec3 sky = mix(C[1]*.55, C[0]*.6, smoothstep(-.05, .5, rd.y)) + C[2]*.25*exp(-abs(rd.y)*9.);
  vec3 col = sky;
  if(hit > .5){
    vec3 q = ro + rd*t;
    float e = .03;
    float h0 = hgt(q.xz);
    vec3 n = normalize(vec3(h0 - hgt(q.xz + vec2(e, 0.)), e, h0 - hgt(q.xz + vec2(0., e))));
    col = lit(n, rd, C[1]*.6, .7, .8, 1., PH);
    // rejilla de luz (líneas cada 1,5 unidades a lo ancho y cada D/48 a lo largo)
    vec2 g = abs(fract(vec2(q.x/1.5, q.z/(D/48.))) - .5);
    float fw = .012*t + .02;
    float line = max(smoothstep(fw, 0., g.x - .0), smoothstep(fw, 0., g.y));
    col += C[2]*line*(.55 + .45*smoothstep(-.5, .6, h0))*1.2;
    // las crestas brillan un poco
    col += C[2]*.25*smoothstep(.1, .8, h0);
    col = mix(col, sky, 1. - exp(-t*.07));
    if(any(isnan(col)) || any(isinf(col))) col = sky;
  }
  return finish(col, p, .7);
}`
  GF.design({
    id: 'gravity-waves',
    tab: 'moviles',
    name: 'Gravity Waves',
    desc: 'Una superficie 3D se eleva en crestas, se hunde y lanza ondas hacia la cámara, que la sobrevuela a baja altura.',
    period: PERIOD,
    durations: [30, 60],
    stillAt: 6,
    palettes: [
      { name: 'Neón azul', stops: ['#010208', '#0e1a44', '#4ac8ff'] },
      { name: 'Violeta', stops: ['#040109', '#24104a', '#c07aff'] },
      { name: 'Oro', stops: ['#050301', '#33220a', '#ffc45a'] },
      { name: 'Rosa', stops: ['#080106', '#3e0c30', '#ff6ac8'] },
      { name: 'Verde', stops: ['#010604', '#0a3424', '#5affa8'] },
      { name: 'Blanco', stops: ['#040506', '#22262e', '#ffffff'] }
    ],
    draw: GF.shader(GF.GL3D + SRC, PERIOD, { live: 0.75, blur: 0.5 })
  })
})()
