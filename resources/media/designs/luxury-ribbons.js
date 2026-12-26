/* GOD'S FAM MEDIA · Luxury Ribbons — cintas anchas de aspecto metálico satinado que cruzan las esquinas con curvas
 * amplias; cada cinta se retuerce despacio y el brillo recorre su superficie. Sombra suave entre cintas. El centro
 * queda libre. Shader WebGL. Vuelta completa cada 15 s (enlaza sin saltos en vídeos de 15, 30 y 60 s). */
'use strict'
;(function () {
  const PERIOD = 15
  const SRC = `
// devuelve (color, cobertura) de una cinta: centro de la cinta y = f(x), ancho w(x); v va de -1 a 1 a lo ancho
vec4 ribbon(vec2 p, float y0, float tilt, float amp, float fr, float w0, float seed, float dark){
  float x = p.x;
  float yc = y0 + tilt*x + amp*sin(x*fr + seed + PH) + amp*.35*sin(x*fr*2.1 - seed - PH);
  float tw = sin(x*1.7 + seed*2. - PH);              // giro: el ancho visible se estrecha donde la cinta gira
  float w = w0*(.25 + .75*abs(tw));
  float v = (p.y - yc)/w;
  if(abs(v) > 1.04) return vec4(0.);
  float aa = smoothstep(1.04, 1. - 2./(R.y*w), abs(v));
  // superficie curva: la normal cambia a lo ancho; si la cinta está de espaldas (tw < 0) se ve la otra cara, algo más oscura
  float face = mix(.72, 1., smoothstep(-.2, .2, tw));
  vec3 n = normalize(vec3(0., v*.9, sqrt(max(1. - v*v*.81, 0.))));
  n.xy = mat2(cos(tw), -sin(tw), sin(tw), cos(tw))*n.xy;
  vec3 L = normalize(vec3(-.4, .65, .65));
  float dif = max(dot(n, L), 0.);
  float nh = max(dot(n, normalize(L + vec3(0.,0.,1.))), 0.);
  float spec = pow(nh, 36.)*.9 + pow(nh, 8.)*.25;
  // franja de brillo que viaja a lo largo de la cinta (anisotropía del satén)
  float band = pow(.5 + .5*cos(x*3. - PH*2. + seed + v*1.5), 6.);
  vec3 base = mix(C[1]*dark, C[1], dif*.8 + .2);
  vec3 col = base*face + C[2]*(spec*.8 + band*.25*dif)*face;
  return vec4(col, aa);
}
vec3 image(vec2 uv, vec2 p){
  float ar = R.x/R.y;
  vec3 col = mix(C[0], C[0]*1.8 + C[1]*.05, smoothstep(-.8, .8, p.y - p.x*.3));
  col += C[1]*.08*exp(-length(p - vec2(-.6, .55))*1.8);
  // de atrás hacia delante; cada una deja una sombra suave sobre lo que tiene detrás
  vec4 r1 = ribbon(p, .5, -.12, .07, 1.6, .07, 1.2, .25);
  vec4 r2 = ribbon(p, -.46, .16, .08, 1.3, .1, 3.4, .22);
  vec4 r3 = ribbon(p, .36, -.25, .06, 2., .045, 6.1, .3);
  vec4 r4 = ribbon(p, -.36, .22, .05, 1.8, .05, 8.7, .3);
  vec4 rs[4] = vec4[4](r1, r3, r2, r4);
  for(int i=0;i<4;i++){
    vec4 r = rs[i];
    col = mix(col, r.rgb, r.a);
  }
  // sombra general de contacto bajo las cintas (más oscuro justo por debajo de ellas)
  col *= mix(.6, 1., smoothstep(1.3, .35, length(p*vec2(.8,1.))));
  return 1. - exp(-col*1.5);
}`
  GF.design({
    id: 'luxury-ribbons',
    tab: 'moviles',
    name: 'Luxury Ribbons',
    desc: 'Cintas anchas de satén metálico que cruzan las esquinas con curvas amplias y brillos que recorren su superficie.',
    period: PERIOD,
    stillAt: 4,
    palettes: [
      { name: 'Oro', stops: ['#070504', '#a77c3e', '#fff1cc'] },
      { name: 'Champán', stops: ['#0a0807', '#b8a18a', '#fffaf0'] },
      { name: 'Rubí', stops: ['#0a0305', '#9c2440', '#ffd0da'] },
      { name: 'Zafiro', stops: ['#02040b', '#2f55a8', '#dbe8ff'] },
      { name: 'Esmeralda', stops: ['#020806', '#1f7a5c', '#d4ffef'] },
      { name: 'Plata', stops: ['#050506', '#8f939c', '#ffffff'] }
    ],
    draw: GF.shader(SRC, PERIOD)
  })
})()
