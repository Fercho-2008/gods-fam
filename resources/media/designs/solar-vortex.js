/* GOD'S FAM MEDIA · Solar Vortex — un núcleo de plasma a un lado de la pantalla con ocho filamentos que giran a su
 * alrededor, se estiran hacia la cámara y vuelven a enrollarse. El vórtice cambia de diámetro, de giro y de
 * profundidad; los pulsos de luz corren por cada filamento. La cámara gira despacio alrededor del núcleo.
 * Escena 3D volumétrica en WebGL. Vuelta completa cada 30 s. */
'use strict'
;(function () {
  const PERIOD = 30
  const SRC = `
const vec3 CORE = vec3(2.7, .2, 3.2);
mat3 basis(){
  vec3 w = normalize(vec3(-.55 + .25*sin(PH), .12*sin(PH*2.), -1.));   // eje del vórtice: hacia la cámara
  vec3 u = normalize(cross(w, vec3(0., 1., 0.)));
  return mat3(u, cross(u, w), w);
}
// densidad de luz de los filamentos en el punto (espacio del vórtice); devuelve también la distancia al más cercano
float plasma(vec3 q, out float dmin){
  float h = q.z;                                       // altura a lo largo del eje (hacia la cámara)
  float len = 1.6 + 3.4*ease(wave(2., 0.));            // los filamentos se estiran y se recogen
  float R0 = 1.05 + .4*sin(PH*3.) + h*(.32 + .12*sin(PH*2.));
  float tw = 1.5 + 1.1*sin(PH*2. + 1.);                // se enrollan y se desenrollan
  float dens = 0.;
  dmin = 1e5;
  float fade = smoothstep(-.6, .2, h)*smoothstep(len, len - 1.6, h);
  for(int k=0;k<7;k++){
    float fk = float(k);
    float r = max(R0*(1. + .18*sin(fk*1.7 + PH*2.)), .4);
    float th = fk*.8976 + tw*h - PH*3. + .3*sin(h*2. + fk);
    vec2 c = r*vec2(cos(th), sin(th));
    float d = length(q.xy - c);
    dmin = min(dmin, d);
    float pulse = .5 + .5*sin(h*3.5 - PH*10. + fk*2.1);
    dens += exp(-d*d*140.)*(.4 + pulse) + exp(-d*9.)*.05;
  }
  return dens*fade;
}
vec3 image(vec2 uv, vec2 p){
  float a = .55*sin(PH);
  vec3 ro = CORE + vec3(-3.6 - 1.4*sin(a), .6*sin(PH*2.), -4.6 - .6*cos(PH*2.));
  vec3 ta = CORE + vec3(-2.3 + .5*sin(PH*2.), -.1, 0.);
  vec3 rd = camRay(ro, ta, p, 1.3, .1*sin(PH));
  mat3 B = basis();
  // fondo: espacio profundo con el color de la paleta
  vec3 col = C[0]*.5 + C[1]*.3*smoothstep(1.2, -.2, length(p - vec2(.55, .05)));
  vec3 acc = vec3(0.);
  float t = .3;
  float hitCore = -1.;
  for(int i=0;i<56;i++){
    vec3 w = ro + rd*t;
    vec3 q = (w - CORE)*B;
    float cd = length(w - CORE) - .55 - .04*sin(PH*4.);
    if(cd < .005){ hitCore = t; break; }
    float dm;
    float dens = plasma(q, dm);
    float dt = clamp(min(dm*.6, cd), .035, .4);
    vec3 tint = mix(C[2], vec3(1., .95, .85), clamp(dens*.35, 0., 1.));
    acc += tint*dens*dt*2.6;
    t += dt;
    if(t > 14.) break;
  }
  if(hitCore > 0.){
    vec3 w = ro + rd*hitCore;
    vec3 n = normalize(w - CORE);
    vec3 ln = n*B;
    // superficie del núcleo: plasma en bandas que giran
    vec3 lp = ln*3.;
    lp.xy = rot(PH)*lp.xy;
    float s = noise(lp + vec3(cos(PH), sin(PH), 0.)) + .5*noise(lp*2.3 - vec3(sin(PH*2.), 0., cos(PH*2.)));
    float fr = pow(1. - max(dot(n, -rd), 0.), 2.);
    col = mix(C[2]*.9, vec3(1., .96, .88)*.9, .3 + .3*s) + C[2]*fr*1.2;
  }
  // halo del núcleo (luz volumétrica)
  vec3 oc = CORE - ro;
  float tc = max(dot(oc, rd), 0.);
  float dc = length(oc - rd*tc);
  col += C[2]*(.7*exp(-dc*3.) + .18*exp(-dc*.9));
  col += acc;
  return finish(col, p, .6);
}`
  GF.design({
    id: 'solar-vortex',
    tab: 'moviles',
    name: 'Solar Vortex',
    desc: 'Filamentos de plasma que giran alrededor de un núcleo lateral, se estiran hacia la cámara y se vuelven a enrollar.',
    period: PERIOD,
    durations: [30, 60],
    stillAt: 8,
    palettes: [
      { name: 'Sol', stops: ['#060201', '#3a1206', '#ffaa3a'] },
      { name: 'Azul solar', stops: ['#010309', '#0e1e4a', '#5ab8ff'] },
      { name: 'Magenta', stops: ['#070109', '#3a0a40', '#ff6ad8'] },
      { name: 'Oro blanco', stops: ['#050403', '#3a3020', '#ffe9b0'] },
      { name: 'Verde aurora', stops: ['#010604', '#0a3a26', '#6affb0'] },
      { name: 'Carmesí', stops: ['#080102', '#480814', '#ff5a5a'] }
    ],
    draw: GF.shader(GF.GL3D + SRC, PERIOD, { live: 0.6, blur: 0.5 })
  })
})()
