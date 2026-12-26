/* GOD'S FAM MEDIA · Golden Horizon — horizonte de cine: sol bajo detrás de capas de colinas que se pierden en la
 * neblina (perspectiva atmosférica), velos de nubes finas que pasan muy despacio y un resplandor cálido. El horizonte
 * va en el tercio inferior: el cielo del centro queda limpio para el texto. Shader WebGL. Vuelta cada 15 s. */
'use strict'
;(function () {
  const PERIOD = 15
  const SRC = `
float ridge(float x, float seed, float amp, float freq){
  return amp*(noise(vec3(x*freq, seed, 0.))*.7 + noise(vec3(x*freq*2.7, seed + 3., 0.))*.25 + noise(vec3(x*freq*7.1, seed + 9., 0.))*.06);
}
vec3 image(vec2 uv, vec2 p){
  vec2 lo = loopv(1.);
  float ar = R.x/R.y;
  vec2 sun = vec2(-.18*ar*.5, -.2);
  float hy = -.22;                                   // altura del horizonte
  // cielo: arriba profundo, cálido cerca del horizonte
  float t = smoothstep(.55, hy, p.y);
  vec3 sky = mix(C[0], C[1], pow(t, 1.6));
  sky = mix(sky, C[2], pow(t, 6.)*.75);
  float ds = length((p - sun)*vec2(.8, 1.4));
  sky += C[2]*(exp(-ds*7.)*1.1 + exp(-ds*2.2)*(.3 + .1*cos(PH)));
  // destello horizontal muy suave (lente anamórfica), sin quemar
  sky += C[2]*.18*exp(-abs(p.y - sun.y)*38.)*exp(-abs(p.x - sun.x)*1.4);
  // velos de nubes finas, muy horizontales, que derivan
  float cl = fbm(vec3(p.x*1.1 + lo.x*.3, p.y*7.5, lo.y*.25 + 2.), 5)*.5 + .5;
  float clMask = smoothstep(.55, .85, cl)*smoothstep(-.05, .2, p.y)*smoothstep(.55, .2, p.y);
  vec3 clCol = mix(C[1]*.8, C[2], exp(-ds*2.4));
  sky = mix(sky, clCol, clMask*.55);
  vec3 col = sky;
  // capas de colinas: las lejanas casi del color del cielo, las cercanas oscuras
  for(int i=0;i<4;i++){
    float fi = float(i);
    float depth = fi/3.;
    float y = hy - .015 - fi*.05 + ridge(p.x + lo.x*.035*(fi+1.), fi*5.1 + 1., .05 + fi*.035, 1.2 + fi*.6);
    float m = smoothstep(y + 1.5/R.y, y - 1.5/R.y, p.y);
    vec3 haze = mix(sky, C[1]*.35, .25);
    vec3 hill = mix(haze, C[0]*.7, pow(depth, .8));
    // la neblina se asienta en los valles entre capas
    float fog = exp(-(y - p.y)*22.)*(1. - depth)*.6;
    hill = mix(hill, C[2]*.35 + C[1]*.3, fog);
    col = mix(col, hill, m);
  }
  // bruma general cerca del horizonte
  col += C[2]*.12*exp(-abs(p.y - hy)*9.)*smoothstep(1.2, .0, abs(p.x - sun.x));
  col *= mix(.6, 1., smoothstep(1.3, .35, length(p*vec2(.8,1.))));
  return 1. - exp(-col*1.4);
}`
  GF.design({
    id: 'golden-horizon',
    tab: 'moviles',
    name: 'Golden Horizon',
    desc: 'Horizonte de cine con sol bajo, colinas que se pierden en la neblina y velos de nubes que pasan despacio.',
    period: PERIOD,
    stillAt: 5,
    palettes: [
      { name: 'Oro', stops: ['#0a0710', '#9c4f2a', '#ffcf86'] },
      { name: 'Rosa', stops: ['#0d0716', '#a2456a', '#ffc6a8'] },
      { name: 'Azul', stops: ['#030814', '#3c6aa8', '#e6f2ff'] },
      { name: 'Ámbar', stops: ['#0b0604', '#b0622a', '#ffe0a0'] },
      { name: 'Malva', stops: ['#0a0714', '#6e4a8c', '#ffd8c4'] },
      { name: 'Plata', stops: ['#06070a', '#5c6270', '#f4f6ff'] }
    ],
    draw: GF.shader(SRC, PERIOD)
  })
})()
