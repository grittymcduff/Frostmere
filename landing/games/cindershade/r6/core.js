// Shared state, maths helpers and noise. Everything else imports from here.
import * as THREE from 'three';
export { THREE };

export const G = { who: 0, other: null, net: null, time: 0, dt: 0, shake: 0, slow: 1, quality: 'high', foes: [], beacons: [], pois: [], diff: 1.35, bolts: [], souls: 0, up: {}, stats: { trees: 0, stones: 0, foes: 0 } };

// Uniforms shared by every custom shader (one object, so one update reaches all of them)
export const U = {
  uT: { value: 0 }, uSunD: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Color() },
  uHor: { value: new THREE.Color() }, uZen: { value: new THREE.Color() }, uAmb: { value: new THREE.Color() },
  uFogD: { value: 0.0015 }, uEa: { value: new THREE.Vector3(1, .06, .01) }, uEb: { value: new THREE.Vector3(1, .55, .15) }, uEm: { value: 0 }, uFa: { value: new THREE.Vector3(1, .06, .01) }, uFb: { value: new THREE.Vector3(1, .55, .15) }, uFm: { value: 0 }, /* the other wizard's */ uWet: { value: 0 }, uZap: { value: 0 }, uNight: { value: 0 }, uRage: { value: 0 },
  uWave: { value: new THREE.Vector4(0, 0, 0, 0) }, uMark: { value: new THREE.Vector4(0, 0, 0, 0) },
  tH: { value: null }, tNrm: { value: null }, tA: { value: null }, tN: { value: null }, tNoise: { value: null },
};

export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
export function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const R = Math.random;
export const rr = (a, b) => a + (b - a) * Math.random();

const P = new Uint8Array(512), GX = new Float32Array(256), GY = new Float32Array(256);
{ const r = rng(77), p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = r() * (i + 1) | 0;[p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) P[i] = p[i & 255]; for (let i = 0; i < 256; i++) { const a = r() * 6.2832; GX[i] = Math.cos(a); GY[i] = Math.sin(a); } }
const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
// Gradient noise, about -0.7..0.7. "per" makes it tile.
export function noise(x, y, per = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fade(fx), v = fade(fy);
  let x0 = xi, x1 = xi + 1, y0 = yi, y1 = yi + 1;
  if (per) { x0 = ((x0 % per) + per) % per; x1 = ((x1 % per) + per) % per; y0 = ((y0 % per) + per) % per; y1 = ((y1 % per) + per) % per; }
  const a = P[P[x0 & 255] + (y0 & 255)], b = P[P[x1 & 255] + (y0 & 255)], c = P[P[x0 & 255] + (y1 & 255)], d = P[P[x1 & 255] + (y1 & 255)];
  return lerp(lerp(GX[a] * fx + GY[a] * fy, GX[b] * (fx - 1) + GY[b] * fy, u), lerp(GX[c] * fx + GY[c] * (fy - 1), GX[d] * (fx - 1) + GY[d] * (fy - 1), u), v);
}
export function fbm(x, y, o = 5, per = 0) { let a = .5, s = 0; for (let i = 0; i < o; i++) { s += a * noise(x + i * 17.3 * (per ? 0 : 1), y, per); x *= 2; y *= 2; per *= 2; a *= .5; } return s; }
export function ridged(x, y, o = 5, per = 0) { let a = .5, s = 0, w = 1; for (let i = 0; i < o; i++) { let n = 1 - Math.abs(noise(x, y, per)) * 1.7; n *= n; s += a * n * w; w = clamp(n * 1.4); x *= 2; y *= 2; per *= 2; a *= .5; } return s; }
export function worley(x, y, per) {
  const xi = Math.floor(x), yi = Math.floor(y); let f1 = 9, f2 = 9, id = 0;
  for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
    const cx = xi + i, cy = yi + j, h = P[P[((cx % per) + per) % per & 255] + (((cy % per) + per) % per & 255)];
    const dx = cx + .5 + GX[h] * .42 - x, dy = cy + .5 + GY[h] * .42 - y, d = Math.sqrt(dx * dx + dy * dy);
    if (d < f1) { f2 = f1; f1 = d; id = h; } else if (d < f2) f2 = d;
  }
  return [f1, f2, id / 255];
}

// ---------- GLSL shared by the custom shaders ----------
export const GLSL = {
  em: `uniform vec3 uEa,uEb;uniform float uEm;vec3 em(vec3 c){float m=max(c.r,1e-4);return uEm<.5?c:m*mix(uEa,uEb,clamp(c.g/m*1.6,0.,1.))+max(c.b-c.r*.35,0.)*vec3(1.);}`,
  env: `uniform float uT,uFogD,uNight,uRage,uWet,uZap;uniform vec3 uSunD,uSunC,uHor,uZen,uAmb;
vec3 skyCol(vec3 d){float h=max(d.y,0.);vec3 c=mix(uHor,uZen,pow(h,.5));float s=max(dot(d,uSunD),0.);
 c+=uSunC*(pow(s,5.)*.045+pow(s,40.)*.12);return c;}
vec3 fogIt(vec3 c,vec3 w){vec3 v=w-cameraPosition;float d=length(v);v/=d;
 float f=1.-exp(-d*uFogD*(.3+.7*exp(-max(w.y,0.)*.022)));
 return mix(c,uHor+uSunC*pow(max(dot(v,uSunD),0.),6.)*.07,f);}`,
  em2: `uniform vec3 uFa,uFb;uniform float uFm;vec3 em2(vec3 c){float m=max(c.r,1e-4);return uFm<.5?c:m*mix(uFa,uFb,clamp(c.g/m*1.6,0.,1.))+max(c.b-c.r*.35,0.)*vec3(1.);}`,
  height: `uniform highp sampler2D tH;
vec2 hq(vec2 p){p=p*.5+512.;vec2 f=fract(p);ivec2 i=ivec2(floor(p)),m=ivec2(1023);
 vec2 a=texelFetch(tH,clamp(i,ivec2(0),m),0).rg,b=texelFetch(tH,clamp(i+ivec2(1,0),ivec2(0),m),0).rg,
 c=texelFetch(tH,clamp(i+ivec2(0,1),ivec2(0),m),0).rg,d=texelFetch(tH,clamp(i+ivec2(1,1),ivec2(0),m),0).rg;
 return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}`,
  wave: `uniform vec4 uWave;float waveH(vec2 p){float d=distance(p,uWave.xy)-uWave.z;return uWave.w*exp(-d*d*.09);}`,
};

// Height fog with a glow toward the sun, for every built-in material
const C = THREE.ShaderChunk;
C.fog_pars_vertex = `#ifdef USE_FOG\nvarying vec3 vFogV;varying float vFogY;\n#endif`;
C.fog_vertex = `#ifdef USE_FOG\nvFogV=mvPosition.xyz;vFogY=(mvPosition.xyz*mat3(viewMatrix)).y+cameraPosition.y;\n#endif`;
C.fog_pars_fragment = `#ifdef USE_FOG\nuniform vec3 fogColor;varying vec3 vFogV;varying float vFogY;\n#ifdef FOG_EXP2\nuniform float fogDensity;\n#else\nuniform float fogNear,fogFar;\n#endif\n#endif`;
C.fog_fragment = `#if defined(USE_FOG) && defined(FOG_EXP2)\n{float d=length(vFogV);float f=1.-exp(-d*fogDensity*(.3+.7*exp(-max(vFogY,0.)*.022)));vec3 fc=fogColor;
#if defined(STANDARD) || defined(LAMBERT)
#if NUM_DIR_LIGHTS > 0
fc+=directionalLights[0].color*pow(max(dot(vFogV/d,directionalLights[0].direction),0.),6.)*.07;
#endif
#endif
gl_FragColor.rgb=mix(gl_FragColor.rgb,fc,f);}\n#endif`;

// ---------- Surface textures, all generated ----------
const TS = 512;
function layer(fn) { // fn(u,v) -> [height, r,g,b]
  const h = new Float32Array(TS * TS), a = new Uint8Array(TS * TS * 4), n = new Uint8Array(TS * TS * 4);
  for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) { const i = y * TS + x, q = fn(x / TS, y / TS); h[i] = q[0]; a[i * 4] = clamp(q[1], 0, 255); a[i * 4 + 1] = clamp(q[2], 0, 255); a[i * 4 + 2] = clamp(q[3], 0, 255); a[i * 4 + 3] = clamp(q[0]) * 255; }
  for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
    const i = y * TS + x, w = TS - 1, dx = h[y * TS + (x + 1 & w)] - h[y * TS + (x - 1 & w)], dy = h[(y + 1 & w) * TS + x] - h[(y - 1 & w) * TS + x];
    const k = 7, l = 1 / Math.sqrt(1 + (dx * dx + dy * dy) * k * k); n[i * 4] = (-dx * k * l * .5 + .5) * 255; n[i * 4 + 1] = (-dy * k * l * .5 + .5) * 255; n[i * 4 + 2] = (l * .5 + .5) * 255; n[i * 4 + 3] = 255;
  }
  return [a, n];
}
export function makeTextures(maxAniso) {
  const f = (u, v, p, o) => fbm(u * p, v * p, o, p) + .5;
  const L = [
    layer((u, v) => { const wx = f(u, v, 5, 4) * .16, wy = f(v, u, 6, 4) * .16, a = f(u + wx, v + wy, 7, 6), b = ridged((u + wx * 1.7) * 19, (v + wy * 1.7) * 23, 4, 0), c = f(u, v, 3, 4), h = a * .62 + b * .38 * (.5 + c), k = 16 + 62 * h * h * 1.5; return [h * .8, k * 1.02 + 20 * c, k + 14 * c, k * .6 + 5]; }),
    layer((u, v) => { const wb = (f(u, v, 14, 4) - .5) * .9, a = f(u, v, 6, 7), st = (n, th) => { const w = worley(u * n + wb, v * n + wb * .7, n), s = Math.max(0, w[2] - th) / (1 - th) * .36; return s > .03 ? smooth(s, s * .45, w[0]) * (.4 + s * 1.6) : 0; }, p = Math.max(st(13, .8), st(31, .62), st(64, .5) * .7), h = a * .6 + p * .42, k = 30 + 74 * a * a * 1.7; return [h, k * 1.02 + p * 34, k * .87 + p * 34, k * .72 + p * 34]; }),
    layer((u, v) => { const q = f(u, v, 4, 5), a = ridged(u * 5 + q * .8, v * 5 - q * .6, 7, 0) * smooth(0, .08, Math.min(u, 1 - u, v, 1 - v)) + ridged(u * 5, v * 5, 7, 5) * (1 - smooth(0, .08, Math.min(u, 1 - u, v, 1 - v))), w = worley(u * 5 + q * 1.5, v * 5 + f(v, u, 5, 5) * 1.5, 5), cr = smooth(-.01, .035, w[1] - w[0]), b = f(u, v, 12, 6), h = (a * .5 + b * .5) * (.74 + .26 * cr), k = 26 + 104 * h; return [h, k, k * .98, k * .95 + 4]; }),
    layer((u, v) => { const pl = Math.floor(u * 6), fu = u * 6 - pl, gap = smooth(0, .05, Math.min(fu, 1 - fu)), g = fbm(u * 60, v * 4 + pl * 3, 4, 0) + .5, tone = .75 + .4 * ((pl * 37 % 7) / 7), h = (g * .6 + .4) * gap, k = (34 + 58 * g) * tone * (.3 + .7 * gap); return [h, k * 1.12, k * .9, k * .68]; }),
    layer((u, v) => { const row = Math.floor(v * 10), fv = v * 10 - row, uu = u * 8 + (row % 2) * .5, c = Math.floor(uu), fu = uu - c, e = smooth(0, .06, Math.min(fu, 1 - fu)) * smooth(0, .08, 1 - fv), t = P[(row * 13 + (c % 8) * 7) & 255] / 255, n = f(u, v, 16, 4), h = (fv * .5 + t * .2 + n * .3) * e, k = (34 + 40 * n + 24 * t) * (.35 + .65 * e); return [h, k, k * .98, k * 1.06]; }),
    layer((u, v) => { const r = ridged(u * 12, v * 3, 5, 0) , n = f(u, v, 12, 4), h = r * .8 + n * .2, k = 22 + 64 * h; return [h, k * 1.02, k * .92, k * .82]; }),
    layer((u, v) => { const row = Math.floor(v * 6), fv = v * 6 - row, uu = u * 4 + (row % 2) * .5, c = Math.floor(uu), fu = uu - c, n = f(u, v, 9, 5), wob = (n - .5) * .1, e = smooth(.0, .09, Math.min(fu / 1.5, (1 - fu) / 1.5, fv, 1 - fv) + wob * .3), t = P[(row * 29 + (c % 4) * 11) & 255] / 255, h = e * (.55 + n * .3 + t * .15), k = (46 + 62 * n + 30 * t) * (.4 + .6 * e); return [h, k, k * .97, k * .91]; }),
  ];
  const mk = j => { const d = new Uint8Array(TS * TS * 4 * L.length); L.forEach((l, i) => d.set(l[j], i * TS * TS * 4)); const t = new THREE.DataArrayTexture(d, TS, TS, L.length); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = maxAniso; t.needsUpdate = true; return t; };
  U.tA.value = mk(0); U.tN.value = mk(1);
  const S = 256, d = new Uint8Array(S * S * 4); // four noises in one texture
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S, v = y / S, i = (y * S + x) * 4; d[i] = clamp(fbm(u * 4, v * 4, 6, 4) * 1.1 + .5) * 255; d[i + 1] = clamp(fbm(u * 8, v * 8, 5, 8) * 1.2 + .5) * 255; d[i + 2] = clamp(ridged(u * 6, v * 6, 4, 6)) * 255; d[i + 3] = clamp(1 - worley(u * 12, v * 12, 12)[0]) * 255; }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; U.tNoise.value = t;
}
export const use = (sh, names) => names.forEach(n => sh.uniforms[n] = U[n]);

// The same recolouring as GLSL.em, for plain material colours
export const emit = (c, r, g, b, o) => { if (!(o ? U.uFm : U.uEm).value) return c.setRGB(r, g, b); const y = clamp(g / r * 1.6), a = (o ? U.uFa : U.uEa).value, e = (o ? U.uFb : U.uEb).value; return c.setRGB(r * lerp(a.x, e.x, y), r * lerp(a.y, e.y, y), r * lerp(a.z, e.z, y)); };
