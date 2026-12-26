/* GOD'S FAM MEDIA · Soft Prism — haces de luz suaves que cruzan en diagonal y se abren en un espectro muy delicado
 * (dispersión de un prisma), con reflejos fantasma de lente y motas de bokeh. El color sale de la paleta y se le añade
 * un toque de arcoíris en los bordes de cada haz. Centro sereno. Shader WebGL. Vuelta completa cada 15 s. */
'use strict'
;(function () {
  const PERIOD = 15
  const SRC = `
vec3 spectrum(float x){ return clamp(abs(fract(x + vec3(0., .667, .333))*6. - 3.) - 1., 0., 1.); }
// un haz: banda diagonal suave; cada color se desplaza un poco (dispersión)
vec3 beam(vec2 p, float ang, float off, float wid, float seed){
  vec2 dir = vec2(cos(ang), sin(ang));
  float d = dot(p, vec2(-dir.y, dir.x)) - off - .14*sin(PH + seed);
  float along = dot(p, dir);
  float fadeAlong = smoothstep(-1.4, -.2, along)*smoothstep(1.6, .4, along);
  vec3 col = vec3(0.);
  // tres franjas desplazadas: rojo, verde y azul se separan hacia el borde del haz
  for(int i=0;i<3;i++){
    float fi = float(i);
    float s = d - (fi - 1.)*wid*.35*(.6 + .4*sin(PH*2. + seed + along*2.));
    float b = exp(-s*s/(wid*wid));
    col[i] += b;
  }
  float shimmer = .75 + .25*noise(vec3(along*3. + seed, loopv(.4)));
  return col*fadeAlong*shimmer;
}
float bokeh(vec2 p){
  float acc = 0.;
  for(int i=0;i<9;i++){
    float fi = float(i);
    vec2 c = vec2(hash12(vec2(fi, 3.)) - .5, hash12(vec2(fi, 7.)) - .5)*vec2(1.9, 1.1);
    c += .05*vec2(cos(PH + fi), sin(PH*(1. + mod(fi, 2.)) + fi));
    float r = .03 + .05*hash12(vec2(fi, 11.));
    float d = length(p - c);
    acc += smoothstep(r, r*.8, d)*(.5 + .5*smoothstep(r*.5, r, d))*(.25 + .4*hash12(vec2(fi, 13.)));
  }
  return acc;
}
vec3 image(vec2 uv, vec2 p){
  vec3 col = mix(C[0], C[0]*1.7 + C[1]*.06, smoothstep(-.8, .8, p.x*.4 + p.y));
  // haces: dos principales en la esquina superior derecha y uno tenue abajo a la izquierda
  vec3 b = beam(p, -.62, .38, .09, 1.)*1. + beam(p, -.55, .55, .05, 4.)*.7 + beam(p, -.66, -.62, .07, 9.)*.45;
  // el haz toma el color de la paleta en el centro y un poco de arcoíris en los bordes
  vec3 tint = mix(C[1], C[2], .5);
  vec3 bw = vec3((b.r + b.g + b.b)/3.);
  vec3 rainbow = b - bw;
  col += tint*bw*.9 + (rainbow*1.3 + bw*.1)*mix(vec3(1.), C[2], .4)*.55;
  // brillo donde los haces nacen (fuera del cuadro) y reflejos fantasma de lente en la diagonal
  col += C[2]*.35*exp(-length(p - vec2(1.05, .62))*2.2);
  for(int i=1;i<=3;i++){
    float fi = float(i);
    vec2 gc = vec2(1.05, .62)*(1. - fi*.55);
    float gr = .03 + .025*fi;
    float g = smoothstep(gr, gr*.7, length(p - gc))*.08;
    col += mix(C[1], C[2], fract(fi*.37))*g*(.6 + .4*cos(PH + fi));
  }
  col += mix(C[1], C[2], .6)*bokeh(p)*.35;
  col *= 1. - .18*exp(-dot(p*vec2(.9,1.5), p*vec2(.9,1.5))*3.);
  col *= mix(.6, 1., smoothstep(1.3, .35, length(p*vec2(.8,1.))));
  return 1. - exp(-col*1.65);
}`
  GF.design({
    id: 'soft-prism',
    tab: 'moviles',
    name: 'Soft Prism',
    desc: 'Haces de luz suaves que cruzan en diagonal y se abren en un espectro delicado, con bokeh y reflejos de lente.',
    period: PERIOD,
    stillAt: 4,
    palettes: [
      { name: 'Cristal', stops: ['#05060c', '#5f7fd8', '#f2f6ff'] },
      { name: 'Rosa', stops: ['#0a050b', '#c35c8e', '#ffe6f2'] },
      { name: 'Oro', stops: ['#080604', '#c08a3e', '#fff3d6'] },
      { name: 'Menta', stops: ['#03090a', '#3fb59a', '#e8fff8'] },
      { name: 'Violeta', stops: ['#07050f', '#7a5cd6', '#f1ebff'] },
      { name: 'Perla', stops: ['#060607', '#8a8a96', '#ffffff'] }
    ],
    draw: GF.shader(SRC, PERIOD)
  })
})()
