/* GOD'S FAM MEDIA · Energy Torrent — corrientes de luz recorren curvas amplias a los lados de la cámara, se
 * bifurcan en dos brazos y vuelven a unirse; los pulsos de energía corren por ellas y aceleran en las curvas.
 * La cámara vuela entre las corrientes, que pasan muy cerca. El centro queda más despejado para la letra.
 * Escena 3D volumétrica en WebGL. Vuelta completa cada 30 s: todo se repite cada tramo recorrido. */
'use strict'
;(function () {
  const PERIOD = 30
  const SRC = `
const float D = 90.;
const float W0 = TAU/D;
float zc(){ return travel(D, .35); }
// centro de la corriente i a la altura z (frecuencias enteras por tramo)
vec2 path(float z, float i){
  float side = mod(i, 2.) < .5 ? -1. : 1.;
  return vec2(side*(2.2 + .45*i) + 1.5*sin(z*W0*(2. + i) + i*1.7 + PH*2.), (i - 1.5)*.8 + .9*sin(z*W0*(1. + i) + i + PH));
}
float bend(float z, float i){ return cos(z*W0*(2. + i) + i*1.7 + PH*2.); }
vec3 image(vec2 uv, vec2 p){
  float z0 = zc();
  vec3 ro = vec3(.7*sin(PH*2.), .4*sin(PH*3.), z0);
  vec3 ta = vec3(.9*sin(PH*2. + .7), .3*cos(PH*2.), z0 + 6.);
  vec3 rd = camRay(ro, ta, p, 1.25, .18*sin(PH*2.));
  vec3 acc = vec3(0.);
  float t = .3;
  for(int s=0;s<52;s++){
    vec3 w = ro + rd*t;
    float dmin = 1e5;
    vec3 add = vec3(0.);
    for(int k=0;k<4;k++){
      float i = float(k);
      vec2 c = path(w.z, i);
      // se bifurca en dos brazos y se vuelve a unir (separación que crece y se anula)
      float sp = .8*pow(max(sin(w.z*W0*(3. + i) + i*2. + PH*2.), 0.), 2.);
      vec2 perp = normalize(vec2(1., .4 + .3*i));
      float d1 = length(w.xy - c - perp*sp);
      float d2 = length(w.xy - c + perp*sp);
      float d = min(d1, d2);
      dmin = min(dmin, d);
      // pulsos que corren por la corriente; en las curvas corren más deprisa
      float ph = w.z*W0*14. - PH*(18. + 2.*i) + 3.*bend(w.z, i);
      float pulse = pow(max(.5 + .5*sin(ph), 0.), 6.);
      vec3 tint = pal(.35 + .2*i);
      add += tint*(exp(-d*d*60.)*(.35 + 1.4*pulse) + exp(-d*3.5)*.05);
    }
    float dt = clamp(dmin*.5, .06, .6);
    acc += add*dt*1.4*exp(-t*.07);
    t += dt;
    if(t > 30.) break;
  }
  vec3 col = C[0]*.45 + C[1]*.18*exp(-length(p)*1.5) + acc;
  return finish(col, p, .55);
}`
  GF.design({
    id: 'energy-torrent',
    tab: 'moviles',
    name: 'Energy Torrent',
    desc: 'Corrientes de luz que recorren curvas amplias, se bifurcan y se unen; las estelas pasan cerca y aceleran en los giros.',
    period: PERIOD,
    durations: [30, 60],
    stillAt: 4,
    palettes: [
      { name: 'Eléctrico', stops: ['#010208', '#0e1c4a', '#3aa0ff', '#a0f0ff'] },
      { name: 'Fuego', stops: ['#070101', '#3a0c04', '#ff5a1e', '#ffd08a'] },
      { name: 'Neón', stops: ['#050109', '#2a0a4a', '#ff3ad0', '#5ae8ff'] },
      { name: 'Aurora', stops: ['#010604', '#0a3020', '#3affa0', '#b4a0ff'] },
      { name: 'Oro', stops: ['#050301', '#33200a', '#ffb43a', '#fff0c0'] },
      { name: 'Hielo', stops: ['#030508', '#1a2a3a', '#a8e0ff', '#ffffff'] }
    ],
    draw: GF.shader(GF.GL3D + SRC, PERIOD, { live: 0.6, blur: 0.5 })
  })
})()
