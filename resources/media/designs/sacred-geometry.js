/* GOD'S FAM MEDIA · Sacred Geometry — estructuras geométricas abstractas de líneas finas (anillos, hexágonos, retícula)
 * en varios planos de profundidad que giran muy despacio, con pulsos de luz discretos que recorren las líneas.
 * Las estructuras se apoyan en las esquinas; el centro queda limpio. Sin símbolos religiosos explícitos.
 * Shader WebGL. Vuelta cada 15 s: los hexágonos giran 60° por vuelta (vuelven a coincidir) y enlaza sin saltos. */
'use strict'
;(function () {
  const PERIOD = 15
  const SRC = `
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float sdHex(vec2 p, float r){ p = abs(p); return max(dot(p, vec2(.866025, .5)), p.y) - r; }
float lineAA(float d, float w){ float px = 1./R.y; return smoothstep(w + px*1.2, w, abs(d)); }
// una estructura contenida dentro de un círculo: anillos (algunos en arcos), dos hexágonos girados,
// y marcas cada 15° en el anillo exterior. Devuelve (líneas, pulsos de luz).
vec2 structure(vec2 p, float size, float dir, float w){
  vec2 q = rot(dir*PH/3.)*p/size;
  float r = length(q), a = atan(q.y, q.x);
  float px = w/size;
  float L = 0., P = 0.;
  if(r > 1.08) return vec2(0.);
  // anillos
  for(int i=0;i<4;i++){
    float fi = float(i);
    float rr = 1. - fi*.21;
    float ring = lineAA(r - rr, px*(i == 0 ? 1.5 : 1.));
    if(i == 1 || i == 3) ring *= step(.22, fract(a/6.2831*6. + fi*.25));   // arcos
    L += ring*(1. - fi*.15);
    float pa = mod(a*(i == 2 ? -1. : 1.) - PH*(i == 2 ? 2. : 1.) - fi*1.7, 6.2831);
    P += ring*(exp(-pa*3.) + .25*exp(-pa*.8));                                                   // luz que recorre el anillo
  }
  // dos hexágonos girados 30° entre sí, uno girando al revés (60° por vuelta: enlaza sin salto)
  L += lineAA(sdHex(q, .62), px)*.8;
  L += lineAA(sdHex(rot(.5236 - dir*PH*2./3.)*q, .5), px)*.55;
  // marcas cada 15° en el anillo exterior
  float tick = abs(fract(a/6.2831*24.) - .5)*6.2831/24.*r;
  L += lineAA(tick, px*.9)*step(.9, r)*step(r, 1.)*.6;
  return vec2(L, P);
}
vec3 image(vec2 uv, vec2 p){
  float ar = R.x/R.y;
  vec3 col = mix(C[0], C[0]*1.8 + C[1]*.05, smoothstep(-.7, .7, p.y + p.x*.2));
  vec2 c1 = vec2(.5*ar - .1, .26), c2 = vec2(-.5*ar + .1, -.26);
  vec2 s1 = structure(p - c1, .5, 1., .0013);
  vec2 s2 = structure(p - c2, .5, -1., .0013);
  // planos lejanos: copias grandes muy tenues (profundidad)
  vec2 f1 = structure(p - c1 - vec2(.2, .12), .3, -1., .001);
  vec2 f2 = structure(p - c2 + vec2(.22, .1), .26, 1., .001);
  col += C[1]*(s1.x + s2.x)*.95 + C[1]*(f1.x + f2.x)*.3;
  col += C[2]*(s1.y + s2.y)*1.6 + C[2]*(f1.y + f2.y)*.3;
  col += C[1]*.07*(exp(-length(p - c1)*2.5) + exp(-length(p - c2)*2.5));
  col *= mix(.6, 1., smoothstep(1.3, .35, length(p*vec2(.8,1.))));
  return 1. - exp(-col*1.5);
}`
  GF.design({
    id: 'sacred-geometry',
    tab: 'moviles',
    name: 'Sacred Geometry',
    desc: 'Estructuras geométricas de líneas finas en varias profundidades que giran despacio, con pulsos de luz discretos.',
    period: PERIOD,
    stillAt: 3,
    palettes: [
      { name: 'Oro', stops: ['#060508', '#c9a15e', '#fff0c8'] },
      { name: 'Azul', stops: ['#02050c', '#4f86d8', '#d6e8ff'] },
      { name: 'Turquesa', stops: ['#020707', '#3fb8b0', '#d4fff8'] },
      { name: 'Violeta', stops: ['#06040c', '#8a66d8', '#efe4ff'] },
      { name: 'Rosa', stops: ['#08040a', '#d66a8e', '#ffe0ea'] },
      { name: 'Plata', stops: ['#050506', '#9a9aa8', '#ffffff'] }
    ],
    draw: GF.shader(SRC, PERIOD)
  })
})()
