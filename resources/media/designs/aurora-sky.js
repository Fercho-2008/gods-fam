/* GOD'S FAM MEDIA · Aurora Sky — cortinas de aurora con rayos verticales finos que ondulan despacio sobre un cielo
 * profundo con estrellas. Dos cortinas (una lejana y tenue). La parte baja queda oscura y tranquila para el texto.
 * Shader WebGL. Vuelta completa cada 15 s (enlaza sin saltos en vídeos de 15, 30 y 60 s). */
'use strict'
;(function () {
  const PERIOD = 15
  const SRC = `
float stars(vec2 p){
  vec2 q = p*120.;
  vec2 id = floor(q), f = fract(q);
  float h = hash12(id);
  if(h < .985) return 0.;
  vec2 pos = vec2(hash12(id+1.7), hash12(id+5.3))*.8 + .1;
  float d = length(f - pos);
  float tw = .65 + .35*cos(PH*floor(1. + h*3.) + h*40.);
  return smoothstep(.12, .0, d)*tw*(h - .985)/.015;
}
// una cortina en forma de cinta: borde inferior que serpentea mucho (curva en S), rayos verticales finos que suben y se
// desvanecen, y un brillo muy débil por debajo (debajo hay cielo, no una masa oscura)
vec3 curtain(vec2 p, float y0, float amp, float seed, float strength, float x0, float wid){
  vec2 lo = loopv(1.);
  float x = p.x;
  float edge = y0 + .12*x + amp*(sin(x*1.5 + seed + PH) + .7*noise(vec3(x*.8 + seed, lo*.2)) + .25*noise(vec3(x*2.6 + seed*2., lo*.35)));
  float above = p.y - edge;
  float body = above > 0. ? exp(-above*2.4) : exp(above*5.5);
  body += exp(-abs(above)*14.)*.45;                        // borde inferior más brillante, como en las auroras reales
  float rays = noise(vec3(x*24. + seed*5., lo*.45))*.5 + .5;
  rays = mix(.35, 1.1, pow(rays, 2.))*mix(.45, 1., smoothstep(-.06, .04, above));
  // pliegues: la cortina se rompe en tramos más y menos brillantes (no una línea continua de lado a lado)
  float fold = smoothstep(-.25, .4, noise(vec3(x*1.4 + seed*3., lo*.25 + 2.)))*.9 + .1;
  float I = body*rays*fold*strength*smoothstep(wid, wid*.15, abs(x - x0 - .08*sin(PH + seed)));  // cada cortina acaba a media pantalla
  vec3 c = mix(C[1], C[2], smoothstep(.02, .4, above));    // verde/turquesa abajo, violeta/rosa arriba
  return c*I;
}
vec3 image(vec2 uv, vec2 p){
  // cielo nocturno: más oscuro arriba, con un leve resplandor en el horizonte (abajo) para que no se vea un bloque negro
  vec3 col = mix(C[0]*1.5 + C[1]*.03, C[0]*.9, smoothstep(-.55, .5, p.y));
  col += vec3(stars(p))*.85;
  vec3 a = curtain(p, .12, .12, 1.3, .9, -.38, .8)        // izquierda
         + curtain(p, -.02, .1, 4.1, 1., .5, .62)           // derecha, más baja y delante
         + curtain(p, .32, .12, 7.7, .15, .05, 1.3);        // lejana y tenue
  col += a*1.5;
  col += C[1]*.06*smoothstep(-.3, .4, p.y)*(.6 + .4*noise(vec3(p*1.5, 1.)));
  col += C[1]*.05*smoothstep(-.2, -.55, p.y);              // leve claridad en el horizonte
  col *= mix(.65, 1., smoothstep(1.3, .35, length(p*vec2(.8,1.))));
  return 1. - exp(-col*1.5);
}`
  GF.design({
    id: 'aurora-sky',
    tab: 'moviles',
    name: 'Aurora Sky',
    desc: 'Cortinas de aurora con rayos finos que ondulan despacio sobre un cielo profundo con estrellas.',
    period: PERIOD,
    stillAt: 5,
    palettes: [
      { name: 'Boreal', stops: ['#020611', '#2bf0a6', '#8a5cff'] },
      { name: 'Turquesa', stops: ['#020810', '#28d8e0', '#4f7dff'] },
      { name: 'Rosa', stops: ['#08030d', '#ff5fa2', '#7a4dff'] },
      { name: 'Oro', stops: ['#070409', '#ffc85a', '#ff6f6f'] },
      { name: 'Esmeralda', stops: ['#010806', '#3cff8f', '#2fb6ff'] },
      { name: 'Luna', stops: ['#04050a', '#bcd4ff', '#ffffff'] }
    ],
    draw: GF.shader(SRC, PERIOD)
  })
})()
