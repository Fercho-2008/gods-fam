/* GOD'S FAM MEDIA · Heavenly Light — rayos de luz volumétrica que entran desde arriba a la izquierda y atraviesan una
 * niebla delicada con polvo iluminado (tres planos de profundidad; el más cercano, desenfocado). Shader WebGL.
 * Vuelta completa cada 15 s (enlaza sin saltos en vídeos de 15, 30 y 60 s). Centro tranquilo para el texto. */
'use strict'
;(function () {
  const PERIOD = 15
  const SRC = `
// polvo: cada celda puede tener una mota que flota en un círculo pequeño (vueltas enteras: el bucle enlaza)
float motes(vec2 p, float scale, float seed, float size, float blur){
  vec2 q = p*scale + seed*7.31;
  vec2 id = floor(q), f = fract(q);
  float acc = 0.;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
    vec2 c = id + vec2(i,j);
    float h = hash12(c + seed);
    if(h < .55) continue;
    float ph = h*6.2831;
    float k = floor(1. + hash12(c*1.7+seed)*2.);
    vec2 pos = vec2(i,j) + .5 + .32*vec2(hash12(c+3.1)-.5, hash12(c+8.7)-.5)*2.
             + .18*vec2(cos(PH*k+ph), sin(PH*k+ph*1.3));
    float d = length(f - pos);
    float tw = .55 + .45*cos(PH*k + ph*2.);
    acc += smoothstep(size, size*blur, d) * tw * (.4 + .6*hash12(c+11.));
  }
  return acc;
}
vec3 image(vec2 uv, vec2 p){
  float ar = R.x/R.y;
  vec2 lo = loopv(1.);
  // fuente de luz fuera del cuadro
  vec2 S = vec2(-.32*ar, .78);
  vec2 d = p - S;
  float dist = length(d);
  float ang = atan(d.x, -d.y) + .07*sin(PH);   // 0 = hacia abajo; los rayos se balancean despacio
  float fan = smoothstep(1.25, .15, abs(ang - .55)); // abanico de rayos hacia abajo a la derecha
  // haces: ruido sobre el ángulo (grueso + fino); cambian despacio
  float a1 = noise(vec3(ang*6.5, lo*.22))*.5+.5;
  float a2 = noise(vec3(ang*17., lo*.35 + 4.))*.5+.5;
  float a3 = noise(vec3(ang*41., lo*.5 + 9.))*.5+.5;
  float shafts = pow(a1, 2.6)*.95 + pow(a2, 3.4)*.55 + pow(a3, 4.)*.2;
  shafts *= fan;
  // la luz se apaga con la distancia y se abre en la parte baja
  float fall = exp(-dist*1.05);
  // niebla en dos capas que derivan en círculos lentos
  float fogA = fbm(vec3(p*vec2(1.1,1.9) + lo*.09, 1.7), 5)*.5+.5;
  float fogB = fbm(vec3(p*vec2(2.6,3.4) - lo*.13, 6.2), 4)*.5+.5;
  float fog = mix(fogA, fogB, .35);
  float vol = shafts*fall*(.35 + 1.1*smoothstep(.25,.85,fog));
  // fondo: degradado profundo con la parte de arriba algo más clara
  vec3 col = mix(C[0], C[1]*.55, smoothstep(-.6, .7, p.y)*.8);
  col += C[1]*.35*fog*smoothstep(1.6,.2,dist);                    // niebla iluminada de forma difusa
  col += C[2]*vol*1.15;                                            // rayos
  col += C[2]*.55*exp(-dist*3.2) + C[1]*.35*exp(-dist*1.4);        // resplandor de la fuente (bloom suave)
  // polvo iluminado: solo se ve dentro de los haces
  float lit = clamp(shafts*fall*2.2 + exp(-dist*2.)*.6, 0., 1.);
  float m = motes(p, 9., 1., .07, .2)*.55 + motes(p, 5., 2., .09, .35)*.8 + motes(p, 2.6, 3., .16, .02)*.35;
  col += C[2]*m*lit;
  // centro tranquilo: un velo muy suave donde irá el texto
  col *= 1. - .22*exp(-dot(p*vec2(.9,1.4), p*vec2(.9,1.4))*5.);
  // viñeta y tono de película (comprime las luces: el bloom nunca quema)
  col *= mix(.55, 1., smoothstep(1.25, .3, length(p*vec2(.82,1.))));
  col = 1. - exp(-col*1.35);
  return pow(col, vec3(.95));
}`
  GF.design({
    id: 'heavenly-light',
    tab: 'moviles',
    name: 'Heavenly Light',
    desc: 'Rayos de luz volumétrica que atraviesan una niebla delicada con polvo iluminado. Cinematográfico y sereno.',
    period: PERIOD,
    stillAt: 4,
    palettes: [
      { name: 'Oro antiguo', stops: ['#060407', '#3d2a17', '#ffdca0'] },
      { name: 'Amanecer', stops: ['#0a0610', '#4a2338', '#ffc9a8'] },
      { name: 'Cielo frío', stops: ['#03070f', '#1a3150', '#cfe5ff'] },
      { name: 'Jardín', stops: ['#020907', '#123a31', '#d4ffe8'] },
      { name: 'Perla', stops: ['#08080a', '#34343c', '#ffffff'] },
      { name: 'Púrpura real', stops: ['#07040d', '#2e1747', '#f0d2ff'] }
    ],
    draw: GF.shader(SRC, PERIOD)
  })
})()
