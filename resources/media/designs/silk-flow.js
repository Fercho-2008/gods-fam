/* GOD'S FAM MEDIA · Silk Flow — tela de seda con pliegues amplios que ondulan despacio, luz lateral, brillo satinado
 * y sombras suaves en los valles. Los pliegues son más marcados en los bordes y la zona del texto queda serena.
 * Shader WebGL. Vuelta completa cada 15 s (enlaza sin saltos en vídeos de 15, 30 y 60 s). */
'use strict'
;(function () {
  const PERIOD = 15
  const SRC = `
float amp(vec2 p){ return mix(.5, 1., smoothstep(.1, .75, length(p*vec2(.78,1.25)))); }
// altura de la tela (en unidades de pantalla): pliegues diagonales con crestas redondeadas y valles abiertos; su fase
// la deforma un ruido lento que da vueltas en círculo (el bucle enlaza)
float H(vec2 p){
  vec2 lo = loopv(1.);
  float w = fbm(vec3(p*.75 + lo*.10, .3), 2);
  float w2 = noise(vec3(p*1.9 - lo*.14, 4.1));
  float x = dot(p, vec2(.88, .47));
  float y = dot(p, vec2(-.47, .88));
  float f = x*11. + w*5.2 + sin(y*1.7 + PH)*.7 + w2*.9;
  float s = clamp(sin(f)*.5 + .5, 0., 1.);
  float fold = s*s*(3. - 2.*s);                             // pliegue redondeado
  float big = sin(x*2.3 - y*1.2 + w*2.4 + cos(PH)*.5)*.5 + .5;
  return (fold*.032 + big*.1) * amp(p);
}
vec3 image(vec2 uv, vec2 p){
  float e = 1.5/R.y;
  float h = H(p);
  float gx = (H(p+vec2(e,0.)) - h)/e;
  float gy = (H(p+vec2(0.,e)) - h)/e;
  vec3 n = normalize(vec3(-gx*3., -gy*3., 1.));
  h = h/.15*2. - 1.;
  vec3 L = normalize(vec3(-.85, .45, .55));   // luz lateral desde la izquierda
  vec3 V = vec3(0.,0.,1.);
  float wrap = pow(clamp(dot(n,L)*.75+.25, 0., 1.), 2.);  // difusa envolvente con sombras marcadas
  vec3 Hh = normalize(L+V);
  float nh = max(dot(n,Hh), 0.);
  float sheen = pow(nh, 28.)*.75 + pow(nh, 220.)*.7;      // brillo ancho de raso + reflejo fino
  float rim = pow(1. - n.z, 2.5);
  float ao = smoothstep(-.75, .55, h);                    // valles en sombra suave
  float t = clamp(wrap*ao, 0., 1.);
  vec3 base = N > 3 ? mix(mix(C[0], C[1], smoothstep(0., .55, t)), C[2], smoothstep(.55, 1., t))
                    : mix(C[0], C[1], t);
  vec3 hi = C[N-1];
  // segunda luz, de contra, desde la derecha: perfila las crestas
  float back = pow(max(dot(n, normalize(vec3(.9, -.2, .4))), 0.), 6.);
  vec3 col = base + hi*sheen*(.55 + .45*ao) + C[1]*rim*.25 + C[N > 3 ? 2 : 1]*back*.35;
  // luz que cae de izquierda a derecha y centro algo más calmado para el texto
  col *= mix(.72, 1.08, smoothstep(.9, -.9, p.x + p.y*.3));
  col *= 1. - .18*exp(-dot(p*vec2(.9,1.5), p*vec2(.9,1.5))*4.);
  col *= mix(.6, 1., smoothstep(1.3, .35, length(p*vec2(.8,1.))));
  col = 1. - exp(-col*1.5);
  return col;
}`
  GF.design({
    id: 'silk-flow',
    tab: 'moviles',
    name: 'Silk Flow',
    desc: 'Seda con pliegues amplios que ondulan despacio, luz lateral y brillo satinado. Elegante y muy tranquilo.',
    period: PERIOD,
    stillAt: 5,
    palettes: [
      { name: 'Champán', stops: ['#0d0905', '#5a4026', '#c9a46c', '#fff0d4'] },
      { name: 'Vino', stops: ['#0d0206', '#4a0c1d', '#a3354f', '#ffd0d8'] },
      { name: 'Medianoche', stops: ['#02050d', '#0f2347', '#3f6ab0', '#dbe8ff'] },
      { name: 'Esmeralda', stops: ['#010a07', '#0b3d2e', '#2f8a6c', '#d6fff0'] },
      { name: 'Perla', stops: ['#0b0b0d', '#3d3c42', '#9a98a4', '#ffffff'] },
      { name: 'Lavanda', stops: ['#08060e', '#2d2350', '#8c78c8', '#f3ecff'] }
    ],
    draw: GF.shader(SRC, PERIOD)
  })
})()
