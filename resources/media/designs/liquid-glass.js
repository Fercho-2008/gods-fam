/* GOD'S FAM MEDIA · Liquid Glass — gotas de cristal líquido que se funden y separan cerca de los bordes; refractan
 * el fondo (con un poco de dispersión de color), reflejan una luz de estudio y proyectan sombra suave. El centro queda
 * libre para el texto. Shader WebGL. Vuelta completa cada 15 s (enlaza sin saltos en vídeos de 15, 30 y 60 s). */
'use strict'
;(function () {
  const PERIOD = 15
  const SRC = `
// campo de «metabolas»: suma de campanas suaves (sin pliegues ni puntos raros); la superficie está donde F = .5.
// Las gotas giran en órbitas de vueltas enteras cerca de los bordes y las esquinas.
float field(vec2 p){
  float ar = R.x/R.y;
  float F = 0.;
  for(int i=0;i<6;i++){
    float fi = float(i);
    float a = fi*1.0472 + .35;
    vec2 base = vec2(cos(a)*.47*ar, sin(a)*.43);
    float k = 1. + mod(fi, 2.);
    float dir = mod(fi, 3.) == 0. ? -1. : 1.;
    float ph = fi*1.9;
    vec2 c = base + vec2(cos(PH*k*dir + ph)*.11, sin(PH*k*dir + ph)*.08);
    float r = .17 + .07*fract(sin(fi*91.3)*437.5);
    vec2 d = p - c;
    F += exp(-dot(d,d)/(r*r));
  }
  return F;
}
// estudio oscuro: degradado, una luz grande y suave arriba a la derecha y franjas de luz muy difusas
vec3 env(vec2 p){
  vec3 c = mix(C[0], C[1]*.8, smoothstep(-.8, .9, p.y*.75 - p.x*.3));
  float band = pow(sin((p.x*1.05 + p.y*.75)*3.1 + .6)*.5+.5, 6.);
  c += C[1]*.55*band;
  c += C[2]*.55*exp(-length(p - vec2(.62, .38))*2.1);
  c += C[2]*.12*exp(-length(p - vec2(-.7, -.4))*3.5);
  return c;
}
// grosor del cristal: crece de golpe en el borde (refracción fuerte allí) y es suave por dentro
float height(vec2 p){ return sqrt(max(field(p) - .5, 0.)*1.6); }
vec3 image(vec2 uv, vec2 p){
  float F = field(p);
  float s = .5 - F; // < 0 dentro
  // sombra suave sobre el fondo (la luz viene de arriba a la derecha) y cáustica: luz concentrada al otro lado
  float Fs = field(p + vec2(.04, .055));
  float Fc = field(p + vec2(-.05, -.06));
  vec3 bg = env(p) * (1. - .5*smoothstep(.2, .55, Fs)) + C[2]*.12*smoothstep(.15, .6, Fc);
  if(s > .01){
    vec3 col = bg;
    col *= mix(.62, 1., smoothstep(1.3, .35, length(p*vec2(.8,1.))));
    return 1. - exp(-col*1.5);
  }
  float e = 1.5/R.y;
  float h = height(p);
  float hx = height(p+vec2(e,0.)) - height(p-vec2(e,0.));
  float hy = height(p+vec2(0.,e)) - height(p-vec2(0.,e));
  vec3 n = normalize(vec3(-hx, -hy, e*2.*2.2));
  // refracción con dispersión: rojo, verde y azul se desvían un poco distinto
  vec2 off = n.xy*.16;
  vec3 refr = vec3(env(p + off*.93).r, env(p + off).g, env(p + off*1.08).b);
  refr = mix(refr, refr*C[2]*1.6, .22);                     // tinte del cristal
  float fres = pow(1. - n.z, 3.)*.9 + .04;
  vec3 refl = env(p*.4 - n.xy*.9)*1.4 + C[2]*.25;
  vec3 L = normalize(vec3(.55, .6, .6));
  vec3 Hh = normalize(L + vec3(0.,0.,1.));
  float spec = pow(max(dot(n, Hh), 0.), 60.)*.55 + pow(max(dot(n, Hh), 0.), 12.)*.1;
  // luz de estudio grande y difusa reflejada (softbox): un brillo ancho en el lado de la luz, no un punto
  vec3 rv = reflect(vec3(0.,0.,-1.), n);
  float strip = smoothstep(.35, .9, rv.y*.7 + rv.x*.5) * smoothstep(.0, .25, length(n.xy)) * .7;
  float edge = smoothstep(.0, .02, -s) * (1. - smoothstep(.02, .09, -s));
  vec3 col = mix(refr, refl, fres) + vec3(spec) + C[2]*strip*.35 + C[2]*edge*.3;
  float aa = smoothstep(.01, -.01, s);                      // borde suave
  col = mix(bg, col, aa);
  col *= mix(.62, 1., smoothstep(1.3, .35, length(p*vec2(.8,1.))));
  return 1. - exp(-col*1.5);
}`
  GF.design({
    id: 'liquid-glass',
    tab: 'moviles',
    name: 'Liquid Glass',
    desc: 'Gotas de cristal líquido que se funden y separan cerca de los bordes, con refracción y reflejos de estudio.',
    period: PERIOD,
    stillAt: 3,
    palettes: [
      { name: 'Hielo', stops: ['#04060c', '#1a2a48', '#bfe2ff'] },
      { name: 'Ámbar', stops: ['#090502', '#3b2410', '#ffc978'] },
      { name: 'Amatista', stops: ['#07040e', '#2b1a4e', '#e3c8ff'] },
      { name: 'Jade', stops: ['#020907', '#0f3a30', '#b6ffe0'] },
      { name: 'Grafito', stops: ['#060607', '#2a2a2f', '#f2f2f5'] },
      { name: 'Coral', stops: ['#0b0405', '#4a1a1c', '#ffc2b0'] }
    ],
    draw: GF.shader(SRC, PERIOD)
  })
})()
