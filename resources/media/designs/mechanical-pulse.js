/* GOD'S FAM MEDIA · Mechanical Pulse — un muro monumental de módulos 3D. Cada fila gira sobre su eje y se
 * despliega hacia delante con un pequeño desfase respecto a la anterior: una ola mecánica recorre la estructura
 * y, al dar la vuelta, cada módulo enseña su cara encendida. La cámara se desliza a lo largo del muro.
 * Escena 3D en WebGL. Vuelta completa cada 30 s: la cámara recorre justo 24 columnas y enlaza sin saltos. */
'use strict'
;(function () {
  const PERIOD = 30
  const SRC = `
const float NC = 24.;
vec3 gq;            // punto en el espacio del módulo tocado
float gs;           // momento del giro (0..1) del módulo tocado
float flip(float col, float row, out float lift){
  // 4 medias vueltas por bucle; cada columna y fila empieza un poco después (la ola)
  float s = PH/TAU*4. - col*2./NC - row*.07 + .15*sin(col*TAU/NC*2.);
  float f = fract(s);
  float k = ease5(clamp((f - .15)/.55, 0., 1.));
  lift = sin(PI*k);
  gs = k;
  return PI*(floor(s) + k);
}
float map(vec3 p){
  float col = floor(p.x + .5);
  float row = clamp(floor(p.y + .5), -4., 4.);
  vec3 q = p - vec3(col, row, 0.);
  float lift;
  float a = flip(col, row, lift);
  q.z += .75*lift;                       // se despliega hacia la cámara mientras gira
  q.yz = rot(a)*q.yz;
  gq = q;
  float d = sdRBox(q, vec3(.43, .43, .17), .05);
  // placa trasera con ranuras (da sombra de contacto)
  float back = .55 - p.z;
  return min(d, back);
}
vec3 image(vec2 uv, vec2 p){
  float x = travel(NC, .35);
  vec3 ro = vec3(x, .7*sin(PH*2.), -6.2 + 1.1*sin(PH*2. + 1.));
  vec3 ta = vec3(x + 2.6 + .8*sin(PH*2.), -.15 + .4*sin(PH*3.), 0.);
  vec3 rd = camRay(ro, ta, p, 1.35, .06*sin(PH*2.));
  float t = .5, hit = 0.;
  for(int i=0;i<90;i++){
    float d = map(ro + rd*t);
    if(d < .001*t){ hit = 1.; break; }
    t += d*.85;
    if(t > 40.) break;
  }
  vec3 bg = C[0]*.6 + C[1]*.3;
  vec3 col = bg;
  if(hit > .5){
    vec3 q = ro + rd*t;
    vec3 n = NRM(map, q, .002);
    float ao = AOC(map, q, n);
    map(q);
    vec3 lq = gq;
    bool plate = q.z > .54;
    if(plate){
      // muro de fondo: metal oscuro con el resplandor de los módulos encendidos
      col = lit(n, rd, C[1]*.5 + .05, .6, .4, ao, PH);
    } else {
      col = lit(n, rd, mix(C[1], vec3(.7), .4), .85, .7, ao, PH*2.);
      // cara trasera del módulo: encendida (se ve cuando ha dado media vuelta)
      float face = smoothstep(.12, .17, lq.z);
      col = mix(col, C[2]*(.28 + .2*ao) + C[2]*.18*(1. - abs(lq.x)/.43) + studio(reflect(rd, n), PH)*.08, face);
      // filo de luz en el canto mientras gira
      float edge = smoothstep(.36, .43, max(abs(lq.x), abs(lq.y)));
      col += C[2]*edge*.8*sin(PI*gs);
    }
    col = mix(col, bg, 1. - exp(-t*.06));
  }
  return finish(col, p, .7);
}`
  GF.design({
    id: 'mechanical-pulse',
    tab: 'moviles',
    name: 'Mechanical Pulse',
    desc: 'Filas de módulos 3D que giran y se despliegan con desfase: una ola mecánica recorre un muro monumental.',
    period: PERIOD,
    durations: [30, 60],
    stillAt: 5,
    palettes: [
      { name: 'Ámbar', stops: ['#060402', '#3a2a18', '#ffb84a'] },
      { name: 'Cian', stops: ['#020508', '#16303e', '#5ae4ff'] },
      { name: 'Grafito y rojo', stops: ['#050505', '#2e2e32', '#ff4a4a'] },
      { name: 'Lima', stops: ['#030602', '#22321a', '#b8ff5a'] },
      { name: 'Real', stops: ['#03040c', '#1e2450', '#9cb0ff'] },
      { name: 'Blanco', stops: ['#060607', '#34363c', '#ffffff'] }
    ],
    draw: GF.shader(GF.GL3D + SRC, PERIOD, { live: 0.75, blur: 0.5 })
  })
})()
