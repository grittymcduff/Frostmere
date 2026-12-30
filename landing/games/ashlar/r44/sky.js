// Air, sky, water, falls and flags: everything soft or moving that is not a block model.
import * as THREE from 'three';
import { clock, shared } from './voxel.js';
export const flow = { value: 0 }; // the clock water keeps, which can stop
export const SUN = new THREE.Vector3(-0.60, 0.20, -0.775).normalize();   // where the sun hangs in the sky
export const LIGHT = new THREE.Vector3(-0.74, 0.56, 0.36).normalize();   // where its light comes from (raised, so faces read)
export const env = { uSun: { value: SUN.clone() }, uAir: { value: new THREE.Color(.40, .55, .80) }, uWarm: { value: new THREE.Color(1.15, .80, .52) }, uMist: { value: new THREE.Color(.62, .73, .90) }, uGlowM: { value: new THREE.Color(1.2, .94, .72) }, uThick: { value: 1 }, uTop: { value: new THREE.Color(.09, .24, .62) }, uLow: { value: new THREE.Color(.52, .68, .92) }, uEdge: { value: new THREE.Color(1.25, .80, .50) }, uCloudA: { value: new THREE.Color(1.18, .98, .86) }, uCloudB: { value: new THREE.Color(.56, .60, .76) }, uCover: { value: 0 }, uNight: { value: 0 }, uMoon: { value: new THREE.Vector3(.5, .6, -.6).normalize() }, uLight: { value: LIGHT.clone() }, uDay: { value: 1 }, uLamp: { value: 1 }, uWet: { value: 0 }, uFlash: { value: 0 }, uIn: { value: 0 }, uDead: { value: 0 } };
Object.assign(shared, env);
// gives any ordinary material the same air as the rest of the world
export const airy = m => { const p = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { Object.assign(s.uniforms, env); p?.call(m, s, r); }; return m; };
const v3 = v => `vec3(${v.x.toFixed(4)},${v.y.toFixed(4)},${v.z.toFixed(4)})`;
export const AIR = `
uniform vec3 uSun, uAir, uWarm, uMist, uGlowM; uniform float uThick;
vec3 atmos(vec3 c, vec3 w, vec3 cam){
  vec3 d = w - cam; float L = length(d) + .001; d /= L;
  float s = max(dot(d, uSun), 0.);
  vec3 air = mix(uAir, uWarm, pow(s, 14.) * .75);
  c = mix(c, air, (1. - exp(-L * .00013 * uThick)) * .9);
  c = mix(c, mix(uMist, uGlowM, pow(s, 5.) * .7) * .92, (1. - exp(-max(L - 22., 0.) * .0052 * min(uThick, 2.))) * .24 * (1. - .75 * smoothstep(200., 900., L)));
  float b = 1. / 34., dy = d.y * L, k = abs(dy) > .02 ? (1. - exp(-dy * b)) / (dy * b) : 1.;
  float I = exp(-max(cam.y - 10., 0.) * b) * k * L * smoothstep(150., 1300., L);
  vec3 mist = mix(uMist, uGlowM, pow(s, 12.) * .8);
  return mix(c, mist, (1. - exp(-I * .00085 * uThick)) * min(.72 + uThick * .06 - .06, .95));
}`;
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFW;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n{ vec4 fw = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nfw = instanceMatrix * fw;\n#endif\nvFW = (modelMatrix * fw).xyz; }\n#endif';
THREE.ShaderChunk.fog_pars_fragment = '#ifdef USE_FOG\nvarying vec3 vFW;\n' + AIR + '\n#endif';
THREE.ShaderChunk.fog_fragment = '#ifdef USE_FOG\ngl_FragColor.rgb = atmos(gl_FragColor.rgb, vFW, cameraPosition);\n#endif';
const NOISE = `float h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
float fb(vec2 p){ float s = 0., a = .5; for(int i=0;i<5;i++){ s += a*vn(p); p = p*2.03+17.; a *= .5; } return s; }`;

export function sky() {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uT: clock, ...env },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position.z = gl_Position.w; }',
    fragmentShader: `varying vec3 d; uniform float uT; ${AIR} ${NOISE}
    uniform vec3 uTop, uLow, uEdge, uCloudA, uCloudB, uMoon; uniform float uCover, uNight, uFlash;
    void main(){ vec3 r = normalize(d); float y = max(r.y, 0.), s = max(dot(r, uSun), 0.), day = 1. - uNight;
      vec3 c = mix(uLow, uTop, pow(smoothstep(0., .5, y), .6));
      c = mix(c, uEdge, exp(-y * 8.) * (.12 + .85 * pow(s, 7.)));
      c += (uWarm * vec3(1.2,1.05,.8) * pow(s, 40.) * .6 + vec3(3.,2.3,1.5) * smoothstep(.9988, .9996, s)) * step(0., uSun.y + .06) * (1. - uCover * .92);
      vec2 p = r.xz / (r.y + .16) * 1.25 + vec2(uT * (.0035 + uCover * .006), 0.);
      if (uNight > .01) { // stars, and a moon with its grey seas
        vec2 q = vec2(atan(r.z, r.x) * 90., r.y * 150.); vec2 i = floor(q); float h = h2(i); vec2 f = abs(fract(q) - .5); float st = step(.985, h) * (1. - smoothstep(.03, .12 + .16 * h2(i + 3.), length(f))) * (.55 + .45 * sin(uT * (1. + h * 3.) + h * 40.));
        c += vec3(.8,.88,1.) * st * uNight * smoothstep(.02, .22, r.y) * 1.3;
        vec3 mx = normalize(cross(vec3(0.,1.,0.), uMoon)), my = cross(uMoon, mx); vec2 m = vec2(dot(r, mx), dot(r, my)) / .042; float md = dot(r, uMoon); float ml = length(m), disc = (1. - smoothstep(.955, 1., ml)) * step(0., md), sea = smoothstep(.42, .62, fb(m * 1.7 + 9.));
        c = mix(c, vec3(1.15,1.2,1.32) * (1. - .24 * sea) * (1. - .16 * ml * ml), disc * uNight * (1. - uCover * .8)); c += vec3(.35,.45,.75) * pow(max(md, 0.), 90.) * uNight * .5; }
      float n = fb(p * 1.15), cl = smoothstep(.50 - uCover * .34, .68 - uCover * .22, n + .10 * fb(p * 5.)), up = fb(p * 1.15 + vec2(-.10, .05));
      vec3 cc = mix(uCloudA, uCloudB, clamp((up - n) * 3.2 + n * .75 + uCover * .35, 0., 1.));
      cc += uWarm * vec3(1.,.6,.4) * pow(s, 9.) * .7 * day * (1. - uCover) + vec3(.8,.85,1.1) * uFlash * (.4 + n);
      c = mix(c, cc, cl * smoothstep(.015, .13, r.y) * (.92 - uNight * .25 * (1. - uCover)));
      gl_FragColor = vec4(c, 1.); }` });
  const g = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), m); g.frustumCulled = false; g.renderOrder = 10; return g; // painted after the solid world, only where nothing stands in front of it
}
export function water(core) {
  const f = core.fields, t = new THREE.DataTexture(f.fRiv, f.NX, f.NZ, THREE.RedFormat, THREE.FloatType); t.needsUpdate = true; t.magFilter = t.minFilter = THREE.NearestFilter;
  const W = f.NX * f.S, D = f.NZ * f.S, g = new THREE.PlaneGeometry(W, D, 1, 1); g.rotateX(-Math.PI / 2);
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uT: flow, uR: { value: t }, ...env },
    vertexShader: 'varying vec3 w; varying vec2 u; void main(){ vec4 p = modelMatrix * vec4(position,1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `varying vec3 w; uniform float uT; uniform sampler2D uR; uniform float uDay, uWet; uniform vec3 uLow, uEdge; ${AIR} ${NOISE}
    float riv(vec2 p){ vec2 g = (p - vec2(${f.X0}., ${f.Z0}.)) / ${f.S}. ; vec2 i = floor(g), q = g - i; vec2 s = 1. / vec2(${f.NX}., ${f.NZ}.);
      float a = texture2D(uR, (i + .5) * s).r, b = texture2D(uR, (i + vec2(1.5,.5)) * s).r, c = texture2D(uR, (i + vec2(.5,1.5)) * s).r, e = texture2D(uR, (i + 1.5) * s).r; return mix(mix(a,b,q.x), mix(c,e,q.x), q.y); }
    void main(){ vec2 p = w.xz; float L = distance(cameraPosition, w); float r = riv(w.xz); if (r > 9.) discard;
      float n1 = vn(p * .55 + vec2(uT * .55, uT * .35)), n2 = vn(p * 1.3 - vec2(uT * .7, uT * .2)), n = n1 * .6 + n2 * .4;
      vec3 V = normalize(cameraPosition - w); float fr = pow(1. - max(V.y, 0.), 4.);
      vec3 c = mix(vec3(.004,.095,.115), vec3(.014,.27,.27), smoothstep(-13., 1., r) * .7 + n * .3);
      c = mix(c, mix(uLow * .8, uEdge * .8, .2 + .4 * n1), fr * .55);
      float near = 1. - smoothstep(60., 520., L);
      float rp = vn(p * 3.1 + vec2(uT * .9, -uT * .6)) * .6 + vn(p * 6.3 - vec2(uT * .5, uT * 1.1)) * .4; c *= .90 + .22 * rp * near; c += vec3(.75,.95,.95) * smoothstep(.70, .80, n * .74 + rp * .26 + .03) * .36 * (.25 + .75 * near);
      float foam = smoothstep(-3.6, -.6, r + (n - .5) * 5.); c = mix(c, vec3(.82,.94,.95), foam * .7);
      float pool = smoothstep(70., 0., distance(w.xz, vec2(585., -1206.))); c = mix(c, vec3(.9,.97,1.), pool * smoothstep(.34, .52, n2) * .8); c += vec3(.5,.6,.65) * uWet * step(.93, h2(floor(w.xz * 2.) + floor(uT * 9.))) * near; c *= mix(.10, 1., uDay);
      gl_FragColor = vec4(atmos(c, w, cameraPosition), 1.); }` });
  const o = new THREE.Mesh(g, m); o.position.set(f.X0 + W / 2, core.WATER, f.Z0 + D / 2); return o;
}
// A fall is a ribbon that follows the rock from its lip to where it lands
const fallMat = () => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uT: flow, ...env },
  vertexShader: `varying vec3 w; varying vec2 u; void main(){ u = uv; vec4 p = modelMatrix * vec4(position,1.); w = p.xyz; vec4 v = viewMatrix * p; gl_Position = projectionMatrix * v;
    // far rock is drawn in coarser and coarser steps that would jut through the water, so the fall's depth moves toward the eye with distance
    float d = length(v.xyz); vec4 q = projectionMatrix * vec4(v.xyz * (1. - max(0., d - 50.) * .07 / d), 1.); gl_Position.z = q.z / q.w * gl_Position.w; }`,
  fragmentShader: `varying vec3 w; varying vec2 u; uniform float uT, uDay; ${AIR} ${NOISE}
  void main(){ float D = distance(w, cameraPosition), sp = 16.;
    float n = vn(vec2(u.x * 9., (u.y - uT * sp) * .35)), m = vn(vec2(u.x * 1.7, (u.y - uT * 13.) * .12)), s = vn(vec2(u.x * 5.3, (u.y - uT * 17.) * .22));
    float k = clamp(m * .75 + s * .55 + (n - .5) * .45 * (1. - smoothstep(90., 260., D)) - .12, 0., 1.);
    vec3 c = mix(vec3(.045,.20,.27), vec3(.78,.88,.94), smoothstep(.12, .78, k)) * mix(.16, 1., uDay);
    gl_FragColor = vec4(atmos(c, w, cameraPosition), 1.); }` });
export function falls(core, list) {
  const g = new THREE.Group(), mat = fallMat(), ends = [];
  for (const [x0, z0, w, reach] of list) {
    const pos = [], uv = [], ix = []; let y = 1e9, len = 0, py = null, n = 0, z = z0;
    for (; z < z0 + reach; z += .8) { let h = 0; for (let k = -2; k <= 2; k++) h = Math.max(h, core.height(x0 + k * w / 4, z)); h = Math.floor(h * 2) / 2 + 1; if (h > y) h = y; if (py !== null) len += Math.hypot(.8, py - h); y = py = h; const yy = Math.max(y, core.WATER + .2);
      pos.push(x0 - w / 2, yy, z + .6, x0 + w / 2, yy, z + .6); uv.push(0, len, w, len); if (n) ix.push(n * 2 - 2, n * 2 - 1, n * 2, n * 2 - 1, n * 2 + 1, n * 2); n++; if (y < core.WATER + .3) break; }
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); b.setIndex(ix); g.add(new THREE.Mesh(b, mat)); ends.push([x0, y, z, w]);
  }
  return { group: g, ends };
}
const softTex = () => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 6 + i * 1.25, px = 64 + Math.cos(a) * r, py = 64 + Math.sin(a) * r * .5, R = 26 - i * .4, g = x.createRadialGradient(px, py, 0, px, py, R); g.addColorStop(0, 'rgba(255,255,255,.16)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); } return new THREE.CanvasTexture(c); };
export function mists(list) { // [x, y, z, width, opacity]
  const g = new THREE.Group(), t = softTex();
  for (const [x, y, z, w, o] of list) { const m = new THREE.SpriteMaterial({ map: t, color: 0xe9f0ff, transparent: true, opacity: o, depthWrite: false, fog: false }); const s = new THREE.Sprite(m); s.position.set(x, y, z); s.scale.set(w, w * .42, 1); s.userData = { x, k: Math.random() * 6 }; g.add(s); }
  g.tick = t => { const d = .14 + .86 * env.uDay.value; for (const s of g.children) s.position.x = s.userData.x + Math.sin(t * .03 + s.userData.k) * s.scale.x * .12, s.material.color.setRGB(.91 * d, .94 * d, d); };
  return g;
}
export function glows(pts, size = 5) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uH: { value: 800 }, uLamp: env.uLamp },
    vertexShader: `uniform float uH, uLamp; varying float a; void main(){ vec4 p = viewMatrix * vec4(position,1.); float L = -p.z; p.xyz *= 1. - min(1.2 / max(L, 1.), .2); gl_Position = projectionMatrix * p; gl_PointSize = clamp(${size.toFixed(1)} * uH / max(L, 1.) * .5, 2.5, 140.); a = smoothstep(1.5, 7., L) * (L > 250. ? .75 : .42) * uLamp; }`,
    fragmentShader: 'varying float a; void main(){ float d = length(gl_PointCoord - .5) * 2.; float k = pow(max(1. - d, 0.), 2.6); gl_FragColor = vec4(vec3(1.6,.85,.32) * k * a, 1.); }' });
  const p = new THREE.Points(g, m); p.frustumCulled = false; return p;
}
// Flags are rows of separate small blocks, each one riding the wave
export function flags(list) { // [x, y, z, length, height]
  const NX = 24, NY = 6, pos = [], cen = [], uv = [], ix = [];
  for (const [X, Y, Z, L, H] of list) { const b = pos.length / 3; for (let i = 0; i <= NX; i++) for (let j = 0; j <= NY; j++) { pos.push(X, Y, Z); cen.push(i / NX * L, -j / NY * H, 0, i / NX); uv.push(i / NX, j / NY); if (i < NX && j < NY) { const a = b + i * (NY + 1) + j; ix.push(a, a + 1, a + NY + 1, a + 1, a + NY + 2, a + NY + 1); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('cen', new THREE.Float32BufferAttribute(cen, 4)); g.setIndex(ix);
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uT: clock, ...env }, vertexShader: `attribute vec4 cen; uniform float uT, uDay; uniform vec3 uLight; varying vec3 w; varying vec2 vU; varying float lt; void main(){ float u = cen.w, q = uT * 4.2 - u * 7. + position.x * .7; vec3 p = position + vec3(cen.x * .95, cen.y - u * u * cen.x * .12 + sin(q * .8) * u * cen.x * .06, (sin(q + cen.y * .25) * .20 + sin(q * 2.3 + cen.y * .55) * .055) * u * cen.x);
      vec3 n = normalize(vec3(-cos(q + cen.y * .25) * (.25 + u) * .9, 0., 1.)); { float s1 = cos(q + cen.y * .25) * u, s2 = cos(q * 2.3 + cen.y * .55) * u; n = normalize(vec3(-(s1 * .75 + s2 * .40), .15 - .3 * u, 1.)); lt = (.44 + .62 * abs(dot(n, uLight)) + .30 * s1 + .16 * s2) * mix(.14, 1., uDay); } vU = uv; w = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: `varying vec3 w; varying vec2 vU; varying float lt; ${AIR} void main(){ float y = abs(vU.y - .5), cut = .72 + y * .56; if (vU.x > cut) discard; float edge = min(min(.5 - y, (cut - vU.x) * 1.7), 1.), d = length(vec2((vU.x - .34) * 2.6, vU.y - .5)); vec2 b = vec2((vU.x - .34) * 2.6, .5 - vU.y); float bell = max(abs(b.x) - mix(.135, .055, smoothstep(-.12, .10, b.y)), abs(b.y - .005) - .125), wv = .93 + .07 * sin(vU.x * 260.) * sin(vU.y * 110.); float gold = max(1. - smoothstep(.075, .09, edge), max(smoothstep(.235, .25, d) * (1. - smoothstep(.29, .305, d)), 1. - smoothstep(.0, .012, bell))); vec3 c = mix(vec3(.025,.075,.42), vec3(.86,.55,.10), gold); gl_FragColor = vec4(atmos(c * lt * wv, w, cameraPosition), 1.); }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; return o;
}
export const FINAL = { uniforms: { tDiffuse: { value: null }, uS: { value: new THREE.Vector3() }, uA: { value: .86 }, uCool: { value: 0 }, uUnder: { value: 0 }, uTime: { value: 0 }, tDepth: { value: null }, uAO: { value: 0 }, uP: { value: new THREE.Vector4(1, 1, .3, 9000) } },
  vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: `varying vec2 u; uniform sampler2D tDiffuse; uniform vec3 uS; uniform float uA, uCool, uUnder, uTime, uAO; uniform vec4 uP; uniform sampler2D tDepth;
  vec3 vp(vec2 p){ float d = texture2D(tDepth, p).x, z = 2. * uP.z * uP.w / (uP.w + uP.z - (d * 2. - 1.) * (uP.w - uP.z)); return vec3((p * 2. - 1.) * uP.xy * z, -z); }
  bool broken(vec3 c){ return any(equal(floatBitsToUint(c) & uvec3(0x7f800000u), uvec3(0x7f800000u))); } // read as bits, which no graphics driver will simplify away
  vec3 seen(vec2 p){ vec3 c = texture2D(tDiffuse, p).rgb; if (broken(c)) c = texture2D(tDiffuse, p + vec2(.003, .004)).rgb; if (broken(c)) c = vec3(.4); return clamp(c, vec3(0.), vec3(6e4)); } // a broken pixel borrows its neighbor's color
  // soft darkening where things meet, read from how deep the picture is around each point
  float ao(vec2 p){ vec3 P = vp(p); float z = -P.z; if (z > 90.) return 1.; vec3 n = normalize(cross(dFdx(P), dFdy(P))); float a0 = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))) * 6.283, o = 0.;
    for (int i = 0; i < 14; i++) { float t = (float(i) + .5) / 14., a = a0 + float(i) * 2.39996, r = mix(.10, 1.15, t * t); vec2 q = p + vec2(cos(a), sin(a)) * min(r / z, .16) / (uP.xy * 2.); vec3 v = vp(q) - P; float l = length(v) + 1e-4; o += max(0., dot(n, v) / l - .12 - z * .0016) * smoothstep(1.7, .3, l); }
    return 1. - min(.78, o / 14. * 1.9) * (1. - smoothstep(50., 90., z)); }
  vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14), 0., 1.); }
  void main(){ vec2 uw = u + uUnder * vec2(sin(u.y * 22. + uTime * 2.1), cos(u.x * 18. + uTime * 1.7)) * .0035; vec3 c = seen(uw); if (uAO > 0.) { float k = mix(1., ao(uw), uAO); c *= mix(vec3(k), vec3(1.), .0) * mix(vec3(1.05, .98, .92), vec3(1.), k); }
    if (uS.z > 0.) { vec2 d = (uS.xy - u) / 22.; vec3 r = vec3(0.); vec2 p = u + d * fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233))) * 43758.5); float k = 1.; for (int i = 0; i < 20; i++) { p += d; vec3 s = seen(clamp(p, .002, .998)); r += max(s - .85, 0.) * k * smoothstep(.24, .08, distance(p, uS.xy)); k *= .93; } c += min(r / 20., vec3(.6)) * vec3(1.,.78,.5) * uS.z * .75; }
    c = mix(c, c * vec3(.42,.95,1.02) + vec3(.0,.03,.04), uUnder); c = aces(c * uA); c = mix(c, vec3(dot(c, vec3(.25,.55,.2))) * vec3(.72,.86,1.18), uCool); c = pow(c, vec3(1. / 2.2));
    float l = dot(c, vec3(.3,.6,.1)); float gg = max(0., c.g - max(c.r, c.b)); c.r += gg * .17; c.g -= gg * .13; l = dot(c, vec3(.3,.6,.1)); c = mix(vec3(l), c, .88); c *= mix(vec3(.95,.985,1.09), vec3(1.055,1.01,.93), smoothstep(.10, .72, l)); c = mix(c, c * c * (3. - 2. * c), .16); c += vec3(.030,.034,.044) * (1. - uCool) * pow(1. - l, 3.) * smoothstep(.03, .16, l); c *= vec3(1.02, 1., .985);
    vec2 q = u - .5; c *= 1. - dot(q, q) * .32; gl_FragColor = vec4(c, 1.); }` };

// ---- rain: short falling blocks around the camera ----
export function rain(n) {
  const b = new THREE.CylinderGeometry(.0035, .007, .5, 3, 1, true), g = new THREE.InstancedBufferGeometry(); g.index = b.index; g.setAttribute('position', b.attributes.position); const o = new Float32Array(n * 4); for (let i = 0; i < o.length; i++) o[i] = Math.random(); g.setAttribute('o', new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: clock, uK: { value: 0 }, uDay: env.uDay, uFlash: env.uFlash }, vertexShader: 'attribute vec4 o; uniform float uT, uK; varying float a; void main(){ vec3 S = vec3(34., 22., 34.), p = o.xyz * S; p.y -= uT * (17. + o.w * 6.); p.x += uT * 3.2; vec3 c = cameraPosition; p = mod(p - c, S) - S * .5 + c; vec3 q = p + position; q.x -= position.y * .17; a = step(o.w, uK) * (1. - smoothstep(10., 17., distance(p, c))); gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.); }', fragmentShader: 'uniform float uDay, uFlash; varying float a; void main(){ if (a < .01) discard; gl_FragColor = vec4(vec3(.62,.74,.92) * (mix(.22, 1., uDay) + uFlash), a * .42); }' });
  const r = new THREE.Mesh(g, m); r.frustumCulled = false; r.renderOrder = 5; r.visible = false; return r;
}
// ---- the clock and the weather ----
const C = (r, g, b) => new THREE.Color(r, g, b), KEYS = [ // hour, sky top, sky low, horizon near sun, air, warm air, mist, mist near sun, light colour, light strength, fill, exposure
  [0, C(.006, .012, .045), C(.022, .040, .095), C(.03, .05, .11), C(.020, .034, .075), C(.03, .045, .09), C(.040, .058, .110), C(.05, .07, .13), C(.45, .60, 1), 1.35, 1.0, 1.14], [4.6, C(.010, .020, .07), C(.05, .07, .15), C(.12, .10, .16), C(.035, .05, .10), C(.08, .07, .11), C(.06, .08, .14), C(.10, .09, .14), C(.5, .62, 1), 1.1, .95, 1.1],
  [5.8, C(.05, .12, .36), C(.42, .40, .56), C(1.25, .55, .34), C(.24, .30, .48), C(1.0, .52, .36), C(.40, .44, .60), C(1.1, .66, .5), C(1, .62, .42), 1.7, 1.25, .95], [7, C(.09, .24, .62), C(.52, .68, .92), C(1.25, .80, .50), C(.40, .55, .80), C(1.15, .80, .52), C(.62, .73, .90), C(1.2, .94, .72), C(1, .82, .62), 4.6, 2.45, .89],
  [10, C(.08, .27, .70), C(.50, .72, 1), C(1.05, .92, .76), C(.42, .60, .86), C(.95, .88, .76), C(.66, .78, .95), C(1.05, .98, .88), C(1, .89, .72), 5.0, 2.65, .92], [14, C(.07, .26, .70), C(.50, .72, 1), C(1, .92, .78), C(.42, .60, .86), C(.95, .88, .74), C(.66, .78, .95), C(1.05, .98, .88), C(1, .91, .75), 5.1, 2.65, .90], [17.4, C(.09, .22, .56), C(.60, .62, .78), C(1.35, .74, .36), C(.44, .48, .66), C(1.3, .74, .40), C(.66, .64, .76), C(1.35, .84, .52), C(1, .74, .46), 4.4, 2.25, .87],
  [19, C(.06, .10, .32), C(.46, .34, .48), C(1.4, .48, .24), C(.26, .24, .40), C(1.1, .46, .30), C(.38, .34, .48), C(1.1, .54, .40), C(1, .50, .32), 1.7, 1.15, .95], [20.4, C(.016, .034, .12), C(.09, .10, .21), C(.26, .16, .20), C(.05, .065, .13), C(.14, .10, .14), C(.075, .09, .17), C(.14, .11, .17), C(.5, .62, 1), 1.2, 1.0, 1.1], [24, C(.006, .012, .045), C(.022, .040, .095), C(.03, .05, .11), C(.020, .034, .075), C(.03, .045, .09), C(.040, .058, .110), C(.05, .07, .13), C(.45, .60, 1), 1.35, 1.0, 1.14]];
export function daylight() {
  const W = { clear: [0, 0, 1], cloudy: [.55, 0, 1.3], mist: [.35, 0, 7], rain: [.88, .62, 3], storm: [1, 1, 3.6] }, tmp = C(0, 0, 0), grey = C(0, 0, 0), S = { hour: 7, rate: 0, kind: 'clear', force: null, cover: 0, rain: 0, thick: 1, next: 0, flash: 0, bolt: 9, sun: { c: C(1, 1, 1), i: 4.1 }, fill: 2.1, exposure: .86, cool: 0, dir: LIGHT.clone(), onThunder: null };
  S.set = (h, kind) => { S.hour = h; if (kind) { S.kind = kind; const w = W[kind]; S.cover = w[0]; S.rain = w[1]; S.thick = w[2]; } };
  S.update = (t, dt) => {
    S.hour = (S.hour + dt * S.rate) % 24; if (S.rate > 0 && t > S.next) { S.next = t + 150 + Math.random() * 190; const r = Math.random(); S.kind = r < .46 ? 'clear' : r < .66 ? 'cloudy' : r < .78 ? 'mist' : r < .93 ? 'rain' : 'storm'; }
    const w = W[S.force || S.kind], q = Math.min(1, dt * .16); S.cover += (w[0] - S.cover) * q; S.rain += (w[1] - S.rain) * q; S.thick += (w[2] - S.thick) * q;
    let i = 0; while (KEYS[i + 1][0] < S.hour) i++; const a = KEYS[i], b = KEYS[i + 1], k = (S.hour - a[0]) / (b[0] - a[0]), L = (n, u) => u.value.copy(a[n]).lerp(b[n], k), h = S.hour;
    L(1, env.uTop); L(2, env.uLow); L(3, env.uEdge); L(4, env.uAir); L(5, env.uWarm); L(6, env.uMist); L(7, env.uGlowM); S.sun.c.copy(a[8]).lerp(b[8], k); S.sun.i = (a[9] + (b[9] - a[9]) * k) * (1 - S.cover * .82); S.fill = (a[10] + (b[10] - a[10]) * k) * (1 - S.cover * .22); S.exposure = a[11] + (b[11] - a[11]) * k;
    const night = h < 6.4 ? 1 - Math.max(0, Math.min(1, (h - 4.8) / 1.5)) : Math.max(0, Math.min(1, (h - 18.9) / 1.5)); env.uNight.value = night; const day = 1 - night; env.uDay.value = day * (1 - S.cover * .45); env.uLamp.value = .55 + 1.25 * night + .5 * S.cover * day;
    for (const u of ['uTop', 'uLow', 'uEdge', 'uAir', 'uWarm', 'uMist', 'uGlowM']) { const c = env[u].value, l = c.r * .3 + c.g * .5 + c.b * .2; grey.setRGB(l * .82, l * .88, l); c.lerp(grey, S.cover * .85); if (u !== 'uMist' && u !== 'uGlowM') c.multiplyScalar(1 - S.cover * .42); }
    env.uCloudA.value.setRGB(1.18, .98, .86).multiplyScalar(.05 + .95 * day).lerp(tmp.setRGB(.34, .37, .44).multiplyScalar(.09 + .91 * day), S.cover); env.uCloudB.value.setRGB(.56, .60, .76).multiplyScalar(.04 + .96 * day).lerp(tmp.setRGB(.17, .19, .25).multiplyScalar(.08 + .92 * day), S.cover);
    const A = (h - 7) / 12 * Math.PI, up = Math.sin(Math.PI * (h - 5.9) / 13.2); // the sun: left at morning, high at noon, right at dusk
    env.uSun.value.set(-.60 * Math.cos(A * .94) , .20 + .85 * (up - Math.sin(Math.PI * 1.1 / 13.2)), -.775).normalize(); const dl = Math.max(up, .24); S.dir.set(-.74 * Math.cos(A * .94), .56 + .75 * (dl - .26), .36).normalize(); if (night > .5) S.dir.set(.42, .80, .42).normalize(); env.uLight.value.copy(S.dir); S.sun.i *= Math.abs(night - .5) < .12 ? Math.abs(night - .5) / .12 : 1;
    const ma = (h + (h < 12 ? 24 : 0) - 19) / 11 * Math.PI; env.uMoon.value.set(Math.cos(ma) * .8, .22 + .62 * Math.sin(Math.min(Math.PI, Math.max(0, ma))), -.62).normalize();
    env.uCover.value = S.cover; env.uThick.value = S.thick; env.uWet.value = S.rain; S.cool = night * .30 + S.cover * .10;
    S.flash = Math.max(0, S.flash - dt * 3.2); if (S.rain > .8 && (S.bolt -= dt) < 0) { S.bolt = 5 + Math.random() * 11; S.flash = 1; S.onThunder?.(.6 + Math.random() * 2.2); } env.uFlash.value = S.flash * (.6 + .4 * Math.sin(t * 60)); S.fill += env.uFlash.value * 3.5; };
  return S;
}
