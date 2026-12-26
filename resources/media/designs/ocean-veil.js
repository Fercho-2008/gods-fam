/* GOD'S FAM MEDIA · Ocean Veil — velos de superficie líquida transparente, uno detrás de otro, que ondulan despacio;
 * cada velo tiene un borde con brillo (reflejo) y deja ver los de detrás. Ocupan la parte baja y las esquinas; el centro
 * queda sereno. Shader WebGL. Vuelta completa cada 15 s (enlaza sin saltos en vídeos de 15, 30 y 60 s). */
'use strict'
;(function () {
  const PERIOD = 15
  const SRC = `
// altura de un velo en x: ondas largas deformadas por ruido; todo da vueltas enteras con PH
float wave(float x, float base, float seed, float amp){
  vec2 lo = loopv(1.);
  amp *= 1.5;
  return base + amp*(sin(x*1.6 + seed + PH)*.5 + sin(x*2.9 - seed*1.3 - PH)*.25 + noise(vec3(x*1.4 + seed, lo*.25))*.6);
}
vec3 image(vec2 uv, vec2 p){
  vec3 col = mix(C[0]*1.4, C[0], smoothstep(-.6, .6, p.y));
  col += C[1]*.12*exp(-length(p - vec2(.0, -.55))*1.6);
  // seis velos: los de atrás más altos y tenues, los de delante más bajos y luminosos
  for(int i=0;i<6;i++){
    float fi = float(i);
    float k = fi/5.;
    float tilt = (mod(fi, 2.) == 0. ? .12 : -.1)*p.x;          // alternan inclinación: sube hacia una esquina
    float y = wave(p.x, -.05 - k*.3 + tilt, fi*2.3, .07 + k*.03);
    float d = p.y - y;                                         // < 0 debajo del borde
    float inside = smoothstep(1.5/R.y, -1.5/R.y, d);
    // cuerpo del velo: transparente, más denso justo bajo el borde (como una lámina vista de canto)
    float body = inside*(.18 + .5*exp(d*14.));
    vec3 tint = mix(C[1], C[2], .25 + .5*k);
    col = mix(col, col*.6 + tint*.55, body*(.35 + .35*k));
    // borde: línea brillante con un reflejo que viaja a lo largo
    float edge = exp(-abs(d)*R.y*.35)*.9 + exp(-abs(d)*60.)*.25;
    float travel = .5 + .5*cos(p.x*2.2 - PH*(1. + mod(fi, 2.)) + fi);
    col += C[2]*edge*(.25 + .75*pow(travel, 3.))*(.35 + .65*k);
  }
  // centro algo más calmado y viñeta
  col *= 1. - .15*exp(-dot(p*vec2(.9,1.6), p*vec2(.9,1.6))*4.);
  col *= mix(.6, 1., smoothstep(1.3, .35, length(p*vec2(.8,1.))));
  return 1. - exp(-col*1.45);
}`
  GF.design({
    id: 'ocean-veil',
    tab: 'moviles',
    name: 'Ocean Veil',
    desc: 'Velos de superficie líquida transparente que ondulan despacio, con bordes que reflejan la luz.',
    period: PERIOD,
    stillAt: 4,
    palettes: [
      { name: 'Océano', stops: ['#020812', '#1f6fae', '#bff0ff'] },
      { name: 'Laguna', stops: ['#020a0a', '#1d9a8f', '#cffff2'] },
      { name: 'Medianoche', stops: ['#03040e', '#3b46b8', '#dcdcff'] },
      { name: 'Coral', stops: ['#0b0408', '#c2506a', '#ffd9cf'] },
      { name: 'Oro', stops: ['#080604', '#b07a32', '#ffecc0'] },
      { name: 'Perla', stops: ['#060608', '#6b6f7c', '#ffffff'] }
    ],
    draw: GF.shader(SRC, PERIOD)
  })
})()
