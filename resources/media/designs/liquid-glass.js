/* GOD'S FAM MEDIA · Liquid Glass — gotas de cristal líquido que se funden y separan cerca de los bordes; refractan
 * el fondo (con un poco de dispersión de color), reflejan una luz de estudio y proyectan sombra suave. El centro queda
 * libre para el texto. Shader WebGL. Vuelta completa cada 15 s (enlaza sin saltos en vídeos de 15, 30 y 60 s). */
'use strict'
;(function () {
  const PERIOD = 15
  const SRC = `
// campo de «metabolas»: suma de campanas suaves (sin pliegues ni puntos raros); la superficie está donde F = .5.
// Cinco masas grandes de cristal giran en órbitas de vueltas enteras pegadas a los bordes (algunas salen del cuadro).
float field(vec2 p){
  float ar = R.x/R.y;
  float F = 0.;
  for(int i=0;i<5;i++){
    float fi = float(i);
    float a = fi*1.2566 + .5;
    vec2 base = vec2(cos(a)*.56*ar, sin(a)*.5);
    float k = 1. + mod(fi, 2.);
    float dir = mod(fi, 2.) == 0. ? -1. : 1.;
    float ph = fi*1.9;
    vec2 c = base + vec2(cos(PH*k*dir + ph)*.12, sin(PH*k*dir + ph)*.09);
    float r = .23 + .08*fract(sin(fi*91.3)*437.5);
    vec2 d = (p - c)*vec2(1., 1.15 + .15*sin(PH + fi));
    F += exp(-dot(d,d)/(r*r));
  }
  return F;
}
// estudio oscuro con luces desenfocadas de colores: dan algo que la refracción deforma y reflejos ricos
vec3 env(vec2 p){
  vec3 c = mix(C[0], C[1]*.7, smoothstep(-.8, .9, p.y*.75 - p.x*.3));
  c += C[2]*.5*exp(-length(p - vec2(.62, .38))*2.3);
  for(int i=0;i<6;i++){
    float fi = float(i);
    vec2 q = vec2(sin(fi*2.7+1.)*.8, cos(fi*1.9+.4)*.42) + .05*vec2(cos(PH+fi), sin(PH+fi*1.3));
    float r = .05 + .04*fract(fi*.37);
    float d = length(p - q);
    c += mix(C[1]*1.4, C[2], fract(fi*.61))*.45*smoothstep(r, r*.6, d);
  }
  float band = pow(sin((p.x*1.05 + p.y*.75)*3.1 + .6)*.5+.5, 8.);
  return c + C[1]*.4*band;
}
// grosor del cristal: crece de golpe en el borde (refracción fuerte allí) y es suave por dentro
float height(vec2 p){ return sqrt(max(field(p) - .5, 0.)*1.4); }
vec3 image(vec2 uv, vec2 p){
  float F = field(p);
  float s = .5 - F; // < 0 dentro
  // sombra suave (luz arriba a la derecha) y cáustica: luz concentrada que atraviesa el cristal al otro lado
  float Fs = field(p + vec2(.045, .06));
  vec3 bg = env(p) * (1. - .55*smoothstep(.2, .6, Fs));
  float Fc = field(p + vec2(-.06, -.08));
  bg += C[2]*.12*smoothstep(.35, .7, Fc)*(1. - smoothstep(.3, .5, F))*(1. - smoothstep(.2, .5, Fs));
  if(s > .012){
    bg *= mix(.62, 1., smoothstep(1.3, .35, length(p*vec2(.8,1.))));
    return 1. - exp(-bg*1.5);
  }
  float e = 1.5/R.y;
  float hx = height(p+vec2(e,0.)) - height(p-vec2(e,0.));
  float hy = height(p+vec2(0.,e)) - height(p-vec2(0.,e));
  vec3 n = normalize(vec3(-hx, -hy, e*2.*2.));
  // refracción con dispersión: rojo, verde y azul se desvían un poco distinto (y la imagen se ve aumentada)
  vec2 off = n.xy*.2;
  vec2 q = p*.86;
  vec3 refr = vec3(env(q + off*.92).r, env(q + off).g, env(q + off*1.1).b);
  refr = mix(refr, refr*C[2]*1.5, .18);                     // tinte del cristal
  float fres = pow(1. - n.z, 3.)*.85 + .04;
  vec3 refl = env(-n.xy*1.3 + p*.3)*1.3;
  vec3 L = normalize(vec3(.55, .6, .6));
  vec3 Hh = normalize(L + vec3(0.,0.,1.));
  float nh = max(dot(n, Hh), 0.);
  float spec = pow(nh, 90.)*.8 + pow(nh, 14.)*.08;
  // borde: claro del lado de la luz y oscuro del otro, como el canto de un cristal grueso
  float rimZone = smoothstep(.0, .025, -s) * (1. - smoothstep(.025, .11, -s));
  float side = dot(normalize(n.xy + 1e-4), normalize(vec2(.6, .7)));
  vec3 col = mix(refr, refl, fres) + vec3(spec);
  col += C[2]*rimZone*max(side, 0.)*.55;
  col *= 1. - rimZone*max(-side, 0.)*.45;
  float aa = smoothstep(.012, -.012, s);                    // borde suave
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
