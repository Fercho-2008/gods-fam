/* GOD'S FAM MEDIA · Chrome Storm — tres láminas de metal líquido que se levantan, se retuercen y se cruzan
 * (donde se tocan se funden como metal fundido). La cámara rodea la escultura una vez por vuelta y las cajas de
 * luz del estudio giran en sentido contrario, así los reflejos recorren las superficies sin parar.
 * Escena 3D en WebGL. Vuelta completa cada 30 s. */
'use strict'
;(function () {
  const PERIOD = 30
  const SRC = `
float sheet(vec3 p, float i){
  // cada lámina tiene su propio eje, altura y ritmo (vueltas enteras por bucle)
  p.xz = rot(i*2.094 + .35*sin(PH + i*1.7))*p.xz;
  p.y -= (i - 1.)*.75*cos(PH*2. + i*2.1);
  // se retuerce a lo largo y se levanta como una ola que se pliega
  float tw = .55*sin(PH*2. + i*1.3) + p.x*(.35 + .25*sin(PH + i*2.4));
  p.yz = rot(tw)*p.yz;
  float h = .45*sin(p.x*1.3 - PH*3. + i*2.) + .25*sin(p.z*2.1 + PH*2. + i);
  h += .8*ease(wave(2., i*1.9))*exp(-p.x*p.x*.35);
  float d = (abs(p.y - h) - .06)*.5;
  float ext = sdBox2(p.xz, vec2(3.6, 1.05 + .25*sin(PH*2. + i))) - .1;
  return max(d, ext);
}
float map(vec3 p){
  float d = sheet(p, 0.);
  d = smin(d, sheet(p, 1.), .35);
  d = smin(d, sheet(p, 2.), .35);
  return d;
}
vec3 image(vec2 uv, vec2 p){
  float a = PH + .3*sin(PH);
  vec3 ro = vec3(7.*cos(a), 1.6 + 1.2*sin(PH*2.), 7.*sin(a));
  vec3 ta = vec3(.4*sin(PH*3.), .1*cos(PH*2.), 0.);
  vec3 rd = camRay(ro, ta, p, 1.6, .12*sin(PH*2.));
  float spin = -2.*PH;
  float t = 1., hit = 0.;
  for(int i=0;i<90;i++){
    float d = map(ro + rd*t);
    if(d < .001*t){ hit = 1.; break; }
    t += d;
    if(t > 16.) break;
  }
  // fondo: el mismo estudio, apagado y desenfocado
  vec3 bg = studio(rd, spin)*.22 + C[1]*.25*smoothstep(.6, -.3, rd.y);
  vec3 col = bg;
  if(hit > .5){
    vec3 q = ro + rd*t;
    vec3 n = NRM(map, q, .002);
    float ao = AOC(map, q, n);
    vec3 alb = mix(vec3(.85), C[2], .35);
    col = lit(n, rd, alb, 1., .95, ao, spin);
    // sombra de contacto: el metal se oscurece donde las láminas se acercan
    col *= .55 + .45*ao;
  }
  return finish(col, p, .7);
}`
  GF.design({
    id: 'chrome-storm',
    tab: 'moviles',
    name: 'Chrome Storm',
    desc: 'Láminas de metal líquido que se levantan, se pliegan y se cruzan mientras la cámara rodea la escultura.',
    period: PERIOD,
    durations: [30, 60],
    stillAt: 6,
    palettes: [
      { name: 'Cromo', stops: ['#05060a', '#2a3040', '#e8f0ff'] },
      { name: 'Oro líquido', stops: ['#080501', '#4a3210', '#ffd98a'] },
      { name: 'Rosa', stops: ['#0a0408', '#4a1a3a', '#ffc2e8'] },
      { name: 'Cobre', stops: ['#0a0503', '#4e2414', '#ffb48a'] },
      { name: 'Turquesa', stops: ['#020809', '#0f3e44', '#a8fff4'] },
      { name: 'Violeta', stops: ['#06040c', '#2e1a5a', '#d6c4ff'] }
    ],
    draw: GF.shader(GF.GL3D + SRC, PERIOD, { live: 0.75, blur: 0.5 })
  })
})()
