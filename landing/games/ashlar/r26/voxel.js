// Small-block models: a grid of colour ids turned into a mesh with soft corner shading.
import * as THREE from 'three';

const PAL = [[0, 0, 0, 255]];
const ids = new Map();
// colour id for '#rrggbb'; glow 0..1 makes the block light up
export const col = (hex, glow = 0) => {
  const k = hex + glow; if (ids.has(k)) return ids.get(k);
  const n = parseInt(hex.slice(1), 16);
  PAL.push([n >> 16, (n >> 8) & 255, n & 255, Math.round(255 * (1 - glow))]); ids.set(k, PAL.length - 1); return PAL.length - 1;
};
export const palOf = id => PAL[id];
export const paletteSize = () => PAL.length;
export const mix = (...hex) => { const a = hex.map(h => col(h)); return r => a[(r * a.length) | 0]; };

export class Vox {
  constructor(x, y, z) { this.nx = x; this.ny = y; this.nz = z; this.d = new Uint16Array(x * y * z); }
  get(x, y, z) { return x < 0 || y < 0 || z < 0 || x >= this.nx || y >= this.ny || z >= this.nz ? 0 : this.d[(y * this.nz + z) * this.nx + x]; }
  set(x, y, z, c) { if (x >= 0 && y >= 0 && z >= 0 && x < this.nx && y < this.ny && z < this.nz) this.d[(y * this.nz + z) * this.nx + x] = c; }
  // fills x0..x1-1 and so on; c is an id or a function (x, y, z) => id, where undefined leaves the block alone
  box(x0, y0, z0, x1, y1, z1, c) {
    [x0, y0, z0, x1, y1, z1] = [x0, y0, z0, x1, y1, z1].map(Math.round);
    for (let y = Math.max(0, y0); y < Math.min(this.ny, y1); y++) for (let z = Math.max(0, z0); z < Math.min(this.nz, z1); z++) for (let x = Math.max(0, x0); x < Math.min(this.nx, x1); x++) {
      const v = typeof c === 'function' ? c(x, y, z) : c; if (v !== undefined) this.d[(y * this.nz + z) * this.nx + x] = v;
    }
  }
  ball(cx, cy, cz, r, c, sy = 1) {
    const f = typeof c === 'function' ? c : () => c;
    for (let y = Math.floor(cy - r * sy); y <= cy + r * sy; y++) for (let z = Math.floor(cz - r); z <= cz + r; z++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const d = Math.hypot(x + .5 - cx, (y + .5 - cy) / sy, z + .5 - cz) / r; if (d <= 1) { const v = f(x, y, z, d); if (v !== undefined) this.set(x, y, z, v); }
    }
  }
  // half (or less) resolution copy for distant views
  shrink(f) {
    const o = new Vox(Math.ceil(this.nx / f), Math.ceil(this.ny / f), Math.ceil(this.nz / f)), n = new Uint16Array(4096);
    for (let y = 0; y < o.ny; y++) for (let z = 0; z < o.nz; z++) for (let x = 0; x < o.nx; x++) {
      let tot = 0, best = 0, bc = 0; const seen = [];
      for (let b = 0; b < f; b++) for (let c = 0; c < f; c++) for (let a = 0; a < f; a++) {
        const v = this.get(x * f + a, y * f + b, z * f + c); if (!v) continue;
        if (!n[v]) seen.push(v); n[v]++; tot++;
      }
      for (const v of seen) { const s = n[v] * (PAL[v][3] < 200 ? 4 : 1); if (s > best) { best = s; bc = v; } n[v] = 0; }
      if (tot * 3 >= f * f * f) o.d[(y * o.nz + z) * o.nx + x] = bc;
    }
    return o;
  }
}

// every block split in eight, with exposed edges chipped away here and there: the close-up copy
export function refine(vx, wear = .2) {
  const o = new Vox(vx.nx * 2, vx.ny * 2, vx.nz * 2), H = (a, b, c) => { let h = (a * 374761393 + b * 668265263 + c * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  for (let y = 0; y < vx.ny; y++) for (let z = 0; z < vx.nz; z++) for (let x = 0; x < vx.nx; x++) {
    const v = vx.get(x, y, z); if (!v) continue; const px = vx.get(x + 1, y, z), mx = vx.get(x - 1, y, z), py = vx.get(x, y + 1, z), my = vx.get(x, y - 1, z), pz = vx.get(x, y, z + 1), mz = vx.get(x, y, z - 1), lit = PAL[v][3] < 200;
    const slim = (!px && !mx) + (!py && !my) + (!pz && !mz) > 1;
    for (let k = 0; k < 8; k++) { const a = k & 1, b = k >> 1 & 1, c = k >> 2, X = x * 2 + a, Y = y * 2 + b, Z = z * 2 + c;
      if (!lit && !slim) { const n = !(a ? px : mx) + !(b ? py : my) + !(c ? pz : mz); if (n > 1 && H(X, Y, Z) < (n > 2 ? wear * 2.2 : wear)) continue; }
      o.d[(Y * o.nz + Z) * o.nx + X] = v; }
  }
  return o;
}

// size: block size in metres. origin: grid point that becomes (0,0,0).
// tile [x0, z0, x1, z1]: mesh only that part of the grid
export function mesh(vx, size, origin = [vx.nx / 2, 0, vx.nz / 2], tile = null, flat = false) {
  // copy with a one-block empty border, so neighbour lookups never need a bounds check
  const [tx, tz, ex, ez] = tile || [0, 0, vx.nx, vx.nz], nx = ex - tx, nz = ez - tz, ny = vx.ny, X = nx + 2, Z = nz + 2, d = new Uint16Array(X * Z * (ny + 2));
  const xa = Math.max(0, tx - 1), xb = Math.min(vx.nx, ex + 1);
  for (let y = 0; y < ny; y++) for (let z = Math.max(0, tz - 1); z < Math.min(vx.nz, ez + 1); z++) { const o = (y * vx.nz + z) * vx.nx; d.set(vx.d.subarray(o + xa, o + xb), ((y + 1) * Z + z - tz + 1) * X + 1 + xa - tx); }
  if (tile) origin = [origin[0] - tx, origin[1], origin[2] - tz];
  const dim = [nx, ny, nz], st = [1, X * Z, X], base = X * Z + X + 1;
  let cap = 2048, nv = 0, ni = 0, pos = new Float32Array(cap * 12), nor = new Int8Array(cap * 16), cl = new Uint8Array(cap * 16), idx = new Uint32Array(cap * 6);
  const grow = () => { const g = q => { const n = new q.constructor(q.length * 2); n.set(q); return n; }; cap *= 2; pos = g(pos); nor = g(nor); cl = g(cl); idx = g(idx); };
  const CU = [0, 1, 1, 0], CV = [0, 0, 1, 1], r = [0, 0, 0];
  for (let ax = 0; ax < 3; ax++) {
    const u = (ax + 1) % 3, v = (ax + 2) % 3, U = dim[u], V = dim[v], mask = new Int32Array(U * V), su = st[u], sv = st[v];
    for (const dir of [1, -1]) {
      const off = st[ax] * dir;
      for (let s = ax === 1 && dir < 0 ? 1 : 0; s < dim[ax]; s++) {
        let any = false;
        for (let j = 0, q = 0; j < V; j++) {
          let k = base + s * st[ax] + j * sv;
          for (let i = 0; i < U; i++, k += su, q++) {
            const c = d[k], o = k + off; if (!c || d[o]) { mask[q] = 0; continue; }
            const l = d[o - su] ? 1 : 0, R = d[o + su] ? 1 : 0, b = d[o - sv] ? 1 : 0, t = d[o + sv] ? 1 : 0;
            const A = l & b ? 3 : l + b + (d[o - su - sv] ? 1 : 0), B = R & b ? 3 : R + b + (d[o + su - sv] ? 1 : 0), C = R & t ? 3 : R + t + (d[o + su + sv] ? 1 : 0), D = l & t ? 3 : l + t + (d[o - su + sv] ? 1 : 0);
            mask[q] = flat ? c : c | (A | B << 2 | C << 4 | D << 6) << 16; any = true;
          }
        }
        if (!any) continue;
        for (let j = 0; j < V; j++) for (let i = 0; i < U;) {
          const m = mask[j * U + i]; if (!m) { i++; continue; }
          let w = 1, h = 1; const A = m >> 16, a0 = A & 3, a1 = A >> 2 & 3, a2 = A >> 4 & 3, a3 = A >> 6 & 3;
          if (a0 === a1 && a3 === a2) while (i + w < U && mask[j * U + i + w] === m) w++;
          if (a0 === a3 && a1 === a2) grow: while (j + h < V) { for (let q = 0; q < w; q++) if (mask[(j + h) * U + i + q] !== m) break grow; h++; }
          if (nv + 4 > cap * 4) grow();
          const c = PAL[m & 65535];
          for (let q = 0; q < 4; q++) {
            r[ax] = s + (dir > 0 ? 1 : 0); r[u] = i + CU[q] * w; r[v] = j + CV[q] * h; const e = nv + q, k = q === 0 ? a0 : q === 1 ? a1 : q === 2 ? a2 : a3, f = c[3] < 200 ? 1 : 1 - k * 0.2;
            pos[e * 3] = (r[0] - origin[0]) * size; pos[e * 3 + 1] = (r[1] - origin[1]) * size; pos[e * 3 + 2] = (r[2] - origin[2]) * size;
            nor[e * 4 + ax] = 127 * dir; cl[e * 4] = c[0] * f; cl[e * 4 + 1] = c[1] * f; cl[e * 4 + 2] = c[2] * f; cl[e * 4 + 3] = c[3];
          }
          const z = a0 + a2 > a1 + a3 ? 1 : 0, p0 = nv + z, p1 = nv + z + 1, p2 = nv + z + 2, p3 = nv + (z + 3) % 4;
          idx[ni] = p0; idx[ni + 1] = dir > 0 ? p1 : p2; idx[ni + 2] = dir > 0 ? p2 : p1; idx[ni + 3] = p0; idx[ni + 4] = dir > 0 ? p2 : p3; idx[ni + 5] = dir > 0 ? p3 : p2; ni += 6; nv += 4;
          for (let b = 0; b < h; b++) mask.fill(0, (j + b) * U + i, (j + b) * U + i + w);
          i += w;
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos.slice(0, nv * 3), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor.slice(0, nv * 4), 4, true));
  g.setAttribute('color', new THREE.BufferAttribute(cl.slice(0, nv * 4), 4, true));
  g.setIndex(new THREE.BufferAttribute(nv > 65535 ? idx.slice(0, ni) : new Uint16Array(idx.subarray(0, ni)), 1));
  g.computeBoundingSphere(); return g;
}
// meshes of one model at several resolutions; 0 means full shape without corner shading,
// for slim things (posts, fences, masts) that would vanish if their blocks were merged
export const lods = (vx, size, factors, origin = [vx.nx / 2, 0, vx.nz / 2], wear = .2) => factors.map(f => (f === .5 ? mesh(refine(vx, wear), size / 2, origin.map(o => o * 2)) : f === 0 ? mesh(vx, size, origin, null, true) : f === 1 ? mesh(vx, size, origin) : mesh(vx.shrink(f), size * f, origin.map(o => o / f))));

// Shared material: every face shows a finer grain of blocks with worn edges and slight colour changes.
export const clock = { value: 0 }, shared = {}; // sky.js fills in shared: light, air and weather
export const near = { value: new THREE.Vector4(0, 0, 1e6, 0) }; // player x, z and how far undergrowth reaches
// fade: instances carry aF. 0 = solid, f = show that share of the pixels, -f = show the rest.
export function blockMaterial({ grain = 0.25, world = false, sway = 0, flap = false, glow = 3.2, soft = 1, fade = false, grow = false, uF = null, foot = 0, worn = 1, moss = 1, cob = 0 } = {}) {
  const CB = cob || (grain >= .5 ? .52 : grain <= .13 ? .17 : .27);
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = s => {
    s.uniforms.uT = clock; s.uniforms.uNear = near; Object.assign(s.uniforms, shared); if (uF) s.uniforms.uF = uF;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP; varying vec3 vLN; varying vec3 vTU; varying vec3 vTV; uniform float uT; uniform vec4 uNear;' + (fade ? '\nattribute float aF; varying float vF;' : ''))
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${fade ? 'vF = aF;' : ''}
        ${grow ? '{ vec4 g = instanceMatrix * vec4(0.,0.,0.,1.); transformed *= 1. - smoothstep(uNear.z * .62, uNear.z, distance(g.xz, uNear.xy)); }' : ''}
        { mat3 im = mat3(1.);
          #ifdef USE_INSTANCING
          im = mat3(instanceMatrix);
          #endif
          vTU = normalize(normalMatrix * im * normal.yzx); vTV = normalize(normalMatrix * im * normal.zxy); }
        vLN = normal; vLP = ${world ? '(modelMatrix * vec4(position, 1.0)).xyz' : 'position'};
        ${sway ? `{ vec4 o = vec4(0.,0.,0.,1.);
          #ifdef USE_INSTANCING
          o = instanceMatrix * o;
          #endif
          float k = floor(position.y * 4.0) / 4.0; float a = sin(uT * 1.7 + o.x * .35 + o.z * .22 + k * .5) + .5 * sin(uT * 3.1 + o.x);
          transformed.xz += vec2(a, a * .6) * ${sway.toFixed(4)} * k; }` : ''}
        ${flap ? 'transformed.y += abs(position.x) * sin(uT * 9.0 + float(gl_InstanceID) * 1.7) * .9;' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        uniform float uT, uLamp, uWet, uNight, uIn, uDead;
        float ch(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        float cn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(ch(i), ch(i+vec2(1,0)), f.x), mix(ch(i+vec2(0,1)), ch(i+vec2(1,1)), f.x), f.y); }
        varying vec3 vTU; varying vec3 vTV; vec2 bmp = vec2(0.);
        // irregular worn stones: offset to the stone's middle, distance to the crack, and a number for the stone
        vec4 cobble(vec2 p, float j){ vec2 i = floor(p), f = p - i, c = vec2(0.), id = c; float a = 9., b = 9.;
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)), d = g + .5 + (vec2(ch(i + g), ch(i + g + 17.3)) - .5) * j - f; float q = dot(d, d); if (q < a) { b = a; a = q; c = d; id = i + g; } else if (q < b) b = q; }
          return vec4(c, sqrt(b) - sqrt(a), ch(id + 3.7)); }
        // street setts: rounded stones in wandering rows
        vec4 sett(vec2 p){ p += vec2(cn(p * .7 + 9.), cn(p * .7 + 31.)) * .30; float row = floor(p.y), x = p.x * .70 + ch(vec2(row, 3.)) * 7.; vec2 id = vec2(floor(x), row), f = vec2((fract(x) - .5) / .70, fract(p.y) - .5), hf = vec2(.5 / .70, .5) - vec2(ch(id + 5.1), ch(id + 8.3)) * .07 - .20, k = abs(f) - hf; float sd = length(max(k, 0.)) + min(max(k.x, k.y), 0.) - .20; return vec4(-f * vec2(.7, 1.), max(-sd, 0.) * 1.15, ch(id + 3.7)); }
        float pud = 0.;
        varying vec3 vLP; varying vec3 vLN; ${fade ? 'varying float vF;' : uF ? 'uniform float uF;' : ''}
        float bh(vec3 p){ p = fract(p * vec3(.1031, .1130, .0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }`)
      .replace('#include <color_fragment>', `
        ${fade || uF ? `{ float F = ${fade ? 'vF' : 'uF'}; if (F != 0.) { float n = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))); if (F > 0. ? n >= F : n < -F) discard; } }` : ''}
        float lit = clamp(1.0 - vColor.a, 0., 1.), warm = 0., dayl = 0., pane = 1.;
        diffuseColor.rgb = pow(clamp(vColor.rgb, 0., 1.), vec3(2.2));
        { vec3 n = abs(vLN); vec3 q = (vLP - vLN * .02) / ${grain.toFixed(4)};
          float px = max(length(fwidth(q)), 1e-4);
          vec3 c = floor(q); float f1 = 1.0 - smoothstep(.35, 1.1, px);
          float big = bh(floor(q / 3.0) + 7.0), f2 = 1.0 - smoothstep(1.2, 4.0, px);
          vec3 f = abs(fract(q) - .5) * (1.0 - step(.5, n)); float e = max(f.x, max(f.y, f.z));
          vec2 p2 = vec2(dot(vLP, vLN.yzx), dot(vLP, vLN.zxy)), P2 = p2 / ${CB.toFixed(3)}; float ps = length(fwidth(P2)), top = step(.5, vLN.y);
          float hi = max(vColor.r, max(vColor.g, vColor.b)), lo = min(vColor.r, min(vColor.g, vColor.b));
          float st = ${worn ? '(1. - smoothstep(.15, .20, (hi - lo) / max(hi, .01) + max(0., vColor.b - vColor.r) * 1.2)) * (1. - smoothstep(.74, .82, hi)) * smoothstep(.10, .20, hi) * (1. - lit)' : '0.'}, fs = 1. - smoothstep(.22, .85, ps);
          float leaf = step(max(vColor.r, vColor.b) * 1.06, vColor.g) * (1. - lit), ln = mix(1., ${world ? '.22' : '.5'}, leaf);
          float v = 1.0 + (bh(c) - .5) * .26 * f1 + (big - .5) * .16 * f2 - smoothstep(.43, .5, e) * .07 * f1 * ln;
          { vec2 t = fract(vec2(dot(q, vLN.yzx), dot(q, vLN.zxy))) - .5; vec2 k = smoothstep(.26, .5, abs(t)) * sign(t); bmp = (k * .10 * ln + (vec2(bh(c + 1.7), bh(c + 5.3)) - .5) * .20) * f1 * (1. - lit) * ${worn ? '1.' : '.45'}; }
          if (st * fs > .01) { vec4 k = top > .5 ? sett(P2 * 1.12) : cobble(P2, .45); float bev = 1. - smoothstep(.05, .30, k.z), crack = 1. - smoothstep(.02, .13, k.z), w = st * fs;
            bmp = mix(bmp, -normalize(k.xy + 1e-4) * bev * .55 + (vec2(k.w, fract(k.w * 7.3)) - .5) * .26 + (vec2(cn(P2 * 6.), cn(P2 * 6. + 40.)) - .5) * .35, w);
            float s = (.84 + k.w * .36) * (1. + (cn(P2 * 5.) - .5) * .16) * (1. - crack * .46) * (.93 + .14 * bh(floor(q)));
            v = mix(v, s * (1. + (big - .5) * .10), w); diffuseColor.rgb *= mix(vec3(1.), mix(vec3(.95,.985,1.04), vec3(1.07,1.0,.91), smoothstep(.35, .95, fract(k.w * 3.7))), w * .8);
            ${moss && worn ? `
            #ifdef USE_FOG
            { vec3 W = vFW; float m = cn(W.xz * .55 + W.y * .31) * .6 + cn(W.zx * 1.9 + W.y) * .4, g = smoothstep(${(.66 - .05 * moss).toFixed(2)}, .80, m + crack * mix(.16, .34, top) - mix(.05, .16, top)) * ${Math.min(1, moss).toFixed(2)}; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.085,.120,.030) * (.7 + .7 * cn(P2 * 7.)), g * w * (1. - uIn));
              ${world ? 'if (top > .5) { float pn = cn(W.xz * .33 + 3.) * .62 + cn(W.xz * 1.15) * .38; float mud = smoothstep(.62, .75, pn) * w * (1. - uIn); pud = smoothstep(.715 - uWet * .16, .732 - uWet * .14, pn - k.z * .035) * w * (1. - uIn); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.66,.60,.53), mud); diffuseColor.rgb *= 1. - pud * .55; bmp *= 1. - pud * .94; }' : ''} }
            #endif
            ` : ''} }
          diffuseColor.rgb *= 1. - top * st * (1. - uIn) * ${world ? '0.' : '.30'};
          diffuseColor.rgb *= mix(mix(1.0, v, ${soft.toFixed(2)}), 1.0, lit);
          warm = lit * step(vColor.b * 1.7, vColor.r) * (1. - uIn); dayl = 1. - smoothstep(.6, 1.15, uLamp); diffuseColor.rgb *= 1. - warm * uDead * .82;
          pane = (1. - warm * .75 * smoothstep(.34, .44, e) * f1) * (1. + warm * (big - .5) * .7 * f2) * (1. + warm * (bh(c + 3.) - .5) * .4 * f1);
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.045,.05,.055), diffuseColor.rgb, .13), warm * dayl) * pane;
          ${foot ? `{ float y = vLP.y; float g = (1. - smoothstep(0., ${foot.toFixed(2)}, y + (bh(c) - .5) * .5)) * (1. - lit); diffuseColor.rgb *= mix(vec3(1.), vec3(.58,.62,.50), g * step(-.2, y)); }` : ''} }
        #ifdef USE_FOG
        { vec2 w = vFW.xz * .0042 + vec2(uT * .022, uT * .009); float s = smoothstep(.50, .70, cn(w) * .7 + cn(w * 2.3 + 5.) * .3); diffuseColor.rgb *= mix(vec3(1.), vec3(.60,.66,.80), s * (1. - lit) * (1. - uNight) * (1. - uIn)); diffuseColor.rgb *= 1. - uWet * (1. - uIn) * .30 * (1. - lit) * (.5 + .5 * abs(vLN.y)); } // cloud shadows crossing the valley
        #endif`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n        normal = normalize(normal + vTU * bmp.x + vTV * bmp.y);')
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += pow(clamp(vColor.rgb, 0., 1.), vec3(2.2)) * lit * ${glow.toFixed(2)} * (.55 + .45 * uLamp) * mix(1., .07, warm * dayl) * (1. - warm * uDead * .97) * pane;${world ? '\n#ifdef USE_FOG\nif (pud > .01) { vec3 V = normalize(cameraPosition - vFW); float fr = pow(1. - clamp(V.y, 0., 1.), 2.6); totalEmissiveRadiance += mix(uMist, uAir, .40 + .5 * V.y) * pud * (.04 + .52 * fr) * (1. - .45 * uWet) * (.92 + .16 * cn(vFW.xz * 2.2 + uT * .15)); }\n#endif' : ''}`);
  };
  m.customProgramCacheKey = () => [grain, world, sway, flap, glow, soft, fade, grow, !!uF, foot, worn, moss, CB].join();
  return m;
}
