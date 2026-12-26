/* GOD'S FAM MEDIA · Ethereal Clouds — nubes volumétricas iluminadas desde detrás: bordes plateados donde la luz
 * atraviesa, interiores en penumbra, dos capas con paralaje y un resplandor suave. Centro más despejado.
 * Shader WebGL. Vuelta completa cada 15 s (enlaza sin saltos en vídeos de 15, 30 y 60 s). */
'use strict'
;(function () {
  const PERIOD = 15
  const SRC = `
const vec2 SUN = vec2(.15, .62);
// densidad de nube con deformación (domain warp) ligera: pocas octavas para que vaya fluido en tarjetas modestas
float dens(vec2 p, float seed, float drift){
  vec2 lo = loopv(drift);
  // ruido «esponjoso» (suma de |ruido|): da formas de cúmulo redondeadas en lugar de pinceladas
  vec3 q = vec3(p*vec2(1.4, 1.9) + lo*.7, seed);
  q.xy += .35*vec2(noise(q*.6), noise(q*.6 + 4.2));
  float s = 0., a = .5;
  for(int i=0;i<6;i++){ s += a*abs(noise(q)); q = q*2.02 + vec3(3.1, -1.7, 1.3); a *= .5; }
  // grandes huecos de cielo abierto (ruido muy suave) para que las nubes formen grupos y no una capa uniforme
  return .5 - s*1.1 + .4*noise(vec3(p*.55 + lo*.25, seed + 5.));
}
// una capa: devuelve color (rgb) y cobertura (a). La luz que atraviesa (menos densidad hacia el sol) da el borde plateado.
vec4 layer(vec2 p, float seed, float cover, float drift, float far){
  float d = smoothstep(cover, cover + .2, dens(p, seed, drift));
  if(d < .002) return vec4(0.);
  float d2 = smoothstep(cover, cover + .2, dens(p + normalize(SUN - p)*.04, seed, drift));
  float silver = clamp((d - d2)*4., 0., 1.);
  float glow = exp(-length(p - SUN)*1.6);
  vec3 c = mix(C[1]*(.45 + .25*far), C[1]*.95, glow);         // interior en penumbra, más claro cerca del sol
  c += C[2]*silver*(.5 + 1.5*glow);
  c *= .8 + .35*d;                                             // más denso = algo más claro por dentro (volumen)
  return vec4(c, d);
}
vec3 image(vec2 uv, vec2 p){
  vec3 col = mix(C[0], C[0]*1.5 + C[1]*.12, smoothstep(-.6, .6, p.y));
  col += C[2]*exp(-length(p - SUN)*2.2)*.6 + C[1]*exp(-length(p - SUN)*.9)*.2;
  // la capa lejana deja ver el cielo; la cercana tapa más en los bordes y deja el centro despejado
  float edge = smoothstep(.1, .75, length(p*vec2(.7, 1.2)));
  vec4 far = layer(p*.8 + vec2(.0, .1), 2., mix(.46, .36, edge), .1, 1.);
  col = mix(col, far.rgb, far.a*.6);
  vec4 near = layer(p, 7., mix(.56, .22, edge), .16, 0.);
  col = mix(col, near.rgb, near.a*mix(.45, .92, edge));
  col *= mix(.6, 1., smoothstep(1.3, .35, length(p*vec2(.8,1.))));
  return 1. - exp(-col*1.45);
}`
  GF.design({
    id: 'ethereal-clouds',
    tab: 'moviles',
    name: 'Ethereal Clouds',
    desc: 'Nubes volumétricas iluminadas desde detrás, con bordes plateados y un resplandor suave.',
    period: PERIOD,
    stillAt: 6,
    palettes: [
      { name: 'Atardecer', stops: ['#0b0610', '#8a5a6e', '#ffd6a0'] },
      { name: 'Cielo', stops: ['#050b18', '#6f8fb8', '#ffffff'] },
      { name: 'Oro', stops: ['#0a0705', '#8c6a46', '#ffe3a8'] },
      { name: 'Tormenta', stops: ['#05060a', '#4a5262', '#dfe8ff'] },
      { name: 'Rosa', stops: ['#0c0610', '#9a6488', '#ffd2e6'] },
      { name: 'Lavanda', stops: ['#08071a', '#6f68a8', '#efe6ff'] }
    ],
    draw: GF.shader(SRC, PERIOD)
  })
})()
