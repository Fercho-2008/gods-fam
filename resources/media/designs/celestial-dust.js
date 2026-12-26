/* GOD'S FAM MEDIA · Celestial Dust — polvo luminoso en cuatro planos de profundidad: motas finas y nítidas al fondo,
 * discos de bokeh grandes y desenfocados delante, sobre una bruma de color muy suave. Menos densidad en el centro.
 * Shader WebGL. Vuelta completa cada 15 s (enlaza sin saltos en vídeos de 15, 30 y 60 s). */
'use strict'
;(function () {
  const PERIOD = 15
  const SRC = `
// un plano de partículas: cada celda puede tener una; flota en un círculo (vueltas enteras) y respira
vec3 layer(vec2 p, float scale, float seed, float size, float soft, float drift, float bright){
  vec2 q = p*scale + seed*13.7 + drift*3.*vec2(cos(PH), sin(PH));
  vec2 id = floor(q), f = fract(q);
  vec3 acc = vec3(0.);
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
    vec2 c = id + vec2(i,j);
    float h = hash12(c + seed);
    if(h < .5) continue;
    float ph = h*6.2831;
    float k = floor(1. + hash12(c*2.3 + seed)*2.);
    vec2 pos = vec2(i,j) + .5 + (vec2(hash12(c+1.3), hash12(c+7.9)) - .5)*.8 + .25*vec2(cos(PH*k+ph), sin(PH*k+ph));
    float d = length(f - pos);
    float r = size*(.6 + .8*hash12(c+4.4));
    // disco de bokeh: borde algo más brillante que el centro, como en una lente real
    float disc = smoothstep(r, r*(1. - soft), d);
    disc *= mix(1., .7 + .3*smoothstep(r*.3, r, d), step(.5, soft));
    float tw = .6 + .4*cos(PH*k + ph*1.7);
    vec3 tint = mix(C[1], C[2], hash12(c+9.1));
    acc += tint*disc*tw*bright*(.5 + .5*hash12(c+2.2));
  }
  return acc;
}
vec3 image(vec2 uv, vec2 p){
  vec2 lo = loopv(1.);
  // fondo: degradado profundo y bruma que deriva despacio
  vec3 col = mix(C[0], C[0]*1.6 + C[1]*.08, smoothstep(-.6, .7, p.y - p.x*.2));
  float haze = fbm(vec3(p*1.3 + lo*.07, 3.), 4)*.5 + .5;
  col += C[1]*.16*pow(haze, 2.)*smoothstep(1.4, .2, length(p - vec2(.45, .2)));
  // menos partículas en el centro: el texto respira
  float calm = mix(.25, 1., smoothstep(.15, .62, length(p*vec2(.75, 1.15))));
  vec3 d = layer(p, 28., 1., .06, .15, .35, .7)
         + layer(p, 14., 2., .08, .3, .5, .8)
         + layer(p, 6.5, 3., .14, .7, .7, .55)
         + layer(p, 2.8, 4., .22, .95, .9, .28);
  col += d*calm;
  col *= mix(.6, 1., smoothstep(1.3, .3, length(p*vec2(.8,1.))));
  return 1. - exp(-col*1.4);
}`
  GF.design({
    id: 'celestial-dust',
    tab: 'moviles',
    name: 'Celestial Dust',
    desc: 'Polvo luminoso en varios planos de profundidad, con bokeh suave delante y motas finas al fondo.',
    period: PERIOD,
    stillAt: 4,
    palettes: [
      { name: 'Oro', stops: ['#05040a', '#c98a3a', '#ffe7b0'] },
      { name: 'Cielo nocturno', stops: ['#02040c', '#3d6fd1', '#cfe3ff'] },
      { name: 'Rosa', stops: ['#08040a', '#d0557a', '#ffd6e2'] },
      { name: 'Turquesa', stops: ['#020809', '#25a3a0', '#c9fff6'] },
      { name: 'Violeta', stops: ['#06030d', '#7b4fd6', '#e8d9ff'] },
      { name: 'Plata', stops: ['#050506', '#8c8c99', '#ffffff'] }
    ],
    draw: GF.shader(SRC, PERIOD)
  })
})()
