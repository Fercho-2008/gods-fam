/* GOD'S FAM MEDIA · Silk Cyclone — cuatro bandas de seda satinada atraviesan la escena a distintas distancias,
 * se retuercen sobre sí mismas y se cruzan. La cámara avanza y retrocede entre los pliegues y se desliza de lado,
 * descubriendo superficies nuevas. Brillo satinado (reflejo alargado a lo largo del tejido).
 * Escena 3D en WebGL. Vuelta completa cada 30 s. */
'use strict'
;(function () {
  const PERIOD = 30
  const SRC = `
float gid;
// banda i: recorre el eje x con su propia ondulación, profundidad y giro (todo en vueltas enteras por bucle)
vec3 bandLocal(vec3 p, float i){
  float x = p.x;
  float y = p.y - (i - 1.5)*1.05 - .9*sin(x*.45 + PH*2. + i*1.6) - .35*sin(x*1.1 - PH*3. + i);
  float z = p.z - (i - 1.5)*1.7 - .8*cos(x*.38 - PH*2. + i*2.3);
  vec2 yz = rot(x*(.55 + .2*sin(PH + i)) + PH*2.*(mod(i, 2.) < .5 ? 1. : -1.) + i)*vec2(y, z);
  return vec3(x, yz);
}
float band(vec3 p, float i){
  vec3 q = bandLocal(p, i);
  float w = .62 + .2*sin(q.x*.6 + PH*2. + i*1.3);
  return (sdBox2(q.yz, vec2(.025, w)) - .015)*.5;
}
float map(vec3 p){
  float d = 1e5;
  for(int k=0;k<4;k++){
    float b = band(p, float(k));
    if(b < d){ d = b; gid = float(k); }
  }
  return d;
}
vec3 image(vec2 uv, vec2 p){
  vec3 ro = vec3(1.6*sin(PH), .45*sin(PH*2.), -7.5 + 2.6*sin(PH + .6));
  vec3 ta = vec3(.8*sin(PH*2. + 1.), .2*cos(PH*3.), 0.);
  vec3 rd = camRay(ro, ta, p, 1.45, .12*sin(PH*2.));
  float t = .5, hit = 0.;
  for(int i=0;i<96;i++){
    float d = map(ro + rd*t);
    if(d < .0008*t){ hit = 1.; break; }
    t += d;
    if(t > 22.) break;
  }
  vec3 bg = C[0]*.55 + C[1]*.2*smoothstep(1.1, -.3, length(p - vec2(0., .2)));
  vec3 col = bg;
  if(hit > .5){
    vec3 q = ro + rd*t;
    float id = gid;
    vec3 n = NRM(map, q, .002);
    if(dot(n, rd) > 0.) n = -n;               // tela de dos caras
    float ao = AOC(map, q, n);
    // dirección del hilo: a lo largo de la banda (eje x deformado)
    vec3 Tg = normalize(vec3(1., .4*cos(q.x*.45 + PH*2. + id*1.6), -.3*sin(q.x*.38 - PH*2. + id*2.3)));
    Tg = normalize(Tg - n*dot(Tg, n));
    vec3 L = normalize(vec3(.4, .7, -.6));
    vec3 H = normalize(L - rd);
    float th = dot(Tg, H);
    float sheen = pow(sqrt(max(1. - th*th, 0.)), 70.);
    float sheen2 = pow(sqrt(max(1. - th*th, 0.)), 8.);
    vec3 alb = pal(.25 + id*.22);
    float dif = .35 + .65*max(dot(n, L), 0.);
    col = alb*dif*.75 + mix(alb, vec3(1.), .5)*(sheen*1.1 + sheen2*.25);
    col += studio(reflect(rd, n), PH)*.12;
    col *= .45 + .55*ao;
    col = mix(col, bg, 1. - exp(-t*.05));
  }
  return finish(col, p, .7);
}`
  GF.design({
    id: 'silk-cyclone',
    tab: 'moviles',
    name: 'Silk Cyclone',
    desc: 'Bandas de seda satinada que atraviesan la escena, se retuercen y se cruzan mientras la cámara pasa entre los pliegues.',
    period: PERIOD,
    durations: [30, 60],
    stillAt: 5,
    palettes: [
      { name: 'Champán', stops: ['#070503', '#6a4a2a', '#e8c48a', '#fff0d6'] },
      { name: 'Burdeos', stops: ['#080204', '#5a0e22', '#c23a5a', '#ffb4c4'] },
      { name: 'Medianoche', stops: ['#020309', '#14205a', '#4a6ad6', '#c4d4ff'] },
      { name: 'Jade', stops: ['#010605', '#0a4434', '#2ea67e', '#b4ffe0'] },
      { name: 'Púrpura real', stops: ['#050209', '#3a1660', '#8a4ad6', '#e8d0ff'] },
      { name: 'Perla', stops: ['#060607', '#4a4a52', '#b4b4c0', '#ffffff'] }
    ],
    draw: GF.shader(GF.GL3D + SRC, PERIOD, { live: 0.75, blur: 0.5 })
  })
})()
