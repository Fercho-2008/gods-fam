/* GOD'S FAM MEDIA · Living Marble — mármol pulido cuyas vetas fluyen muy despacio, como tinta en agua: vetas finas
 * brillantes del color de acento sobre una piedra profunda, con un reflejo de luz suave que barre la superficie.
 * En el centro las vetas se apagan para que el texto se lea. Shader WebGL. Vuelta completa cada 15 s. */
'use strict'
;(function () {
  const PERIOD = 15
  const SRC = `
// veta: ruido «afilado» (1 - |ruido|) sobre la entrada deformada; vale 1 justo en la veta. Potencia alta = veta fina
float ridge1(vec3 q){ return 1. - abs(noise(q)); }
vec3 image(vec2 uv, vec2 p){
  vec2 lo = loopv(1.);
  vec3 q = vec3(p*1.1, 0.);
  // deformación lenta (domain warp): el mármol «fluye» como tinta en agua
  vec2 w = vec2(fbm(q + vec3(lo*.1, 1.), 4), fbm(q + vec3(5.2, 1.3, 2.) + vec3(lo*.1, 0.), 4));
  vec3 qw = q + vec3(w*2.2, 3.);
  vec3 jag = vec3(fbm(qw*3.5, 3), fbm(qw*3.5 + 4., 3), 0.)*.09;   // borde irregular de la veta
  float r = ridge1(qw*vec3(1., 1.5, 1.) + jag);               // vetas algo más horizontales que verticales
  float brk = smoothstep(-.25, .35, noise(qw*1.3 + 11.)); // la veta se corta y reaparece
  float vein = pow(r, 60.)*brk;                          // veta principal, fina y brillante
  float halo = pow(r, 14.)*brk;                               // aureola alrededor de la veta
  float r2 = ridge1(qw*2.4 + 7. + jag*2.);
  float fine = pow(r2, 80.)*smoothstep(.3, .7, halo + .3); // vetillas finas, sobre todo cerca de las principales
  float cloud = fbm(qw*.8 + 9., 4)*.5 + .5;              // manchas suaves de la piedra
  float cloud2 = fbm(qw*2.2 + 3., 4)*.5 + .5;
  vec3 stone = mix(C[0], mix(C[0], C[1], .75), smoothstep(.3, .85, cloud)*.8 + cloud2*.2);
  float calm = mix(.25, 1., smoothstep(.12, .62, length(p*vec2(.8, 1.2))));
  vec3 col = stone + mix(C[1], C[2], .3)*halo*.07*calm + C[2]*(vein*.8 + fine*.3)*calm;
  // pulido: un reflejo ancho que barre en diagonal muy despacio
  float sweep = exp(-pow(dot(p, normalize(vec2(1., .55))) - .9*cos(PH), 2.)*3.5);
  col += C[2]*.05*sweep + vec3(.025)*sweep;
  col *= mix(.55, 1., smoothstep(1.3, .3, length(p*vec2(.8,1.))));
  return 1. - exp(-col*1.5);
}`
  GF.design({
    id: 'living-marble',
    tab: 'moviles',
    name: 'Living Marble',
    desc: 'Mármol pulido con vetas que fluyen muy despacio, como tinta en agua, y un reflejo de luz que barre la superficie.',
    period: PERIOD,
    stillAt: 4,
    palettes: [
      { name: 'Negro y oro', stops: ['#050505', '#2a2622', '#e7c07a'] },
      { name: 'Blanco', stops: ['#3a3a3e', '#c9c9cf', '#ffffff'] },
      { name: 'Verde', stops: ['#020806', '#123a2e', '#cfe8c8'] },
      { name: 'Azul', stops: ['#03050c', '#1c2c55', '#d8e4ff'] },
      { name: 'Rosa', stops: ['#0b0608', '#4a2a34', '#f6cfd6'] },
      { name: 'Ónix', stops: ['#060504', '#3a2c20', '#f1dcb8'] }
    ],
    draw: GF.shader(SRC, PERIOD)
  })
})()
