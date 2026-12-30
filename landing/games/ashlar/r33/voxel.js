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
const FAM = [], TAG = [], KIN = []; // KIN: colours of one mixture are drawn alike, so their flat faces can be joined
// marks colours as something the shader paints in its own way: 5 = carved stone, 6 = roof tiles
export const tagged = (ids, code) => { for (const i of ids) TAG[i] = code; return ids; };
// colours that are only there to bump into: something shaped is drawn in their place
const UNSEEN = []; let some = 0; export const unseen = id => { UNSEEN[id] = 1; some = 1; return id; };
export const mixTagged = (code, ...hex) => { tagged(hex.map(h => col(h)), code); return mix(...hex); };
export const mix = (...hex) => { const a = hex.map(h => col(h)), m = [0, 1, 2].map(k => a.reduce((t, i) => t + PAL[i][k], 0) / a.length); const F0 = [...m, 0]; for (const i of a) if (!FAM[i]) { FAM[i] = PAL[i][3] === 255 ? (F0[3] = 255, F0) : [...m, PAL[i][3]]; if (FAM[i] === F0) KIN[i] = F0.id ||= i; } return r => a[(r * a.length) | 0]; };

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
        const v = this.get(x * f + a, y * f + b, z * f + c); if (!v || UNSEEN[v]) continue;
        if (!n[v]) seen.push(v); n[v]++; tot++;
      }
      for (const v of seen) { const s = n[v] * (PAL[v][3] < 200 ? 4 : 1); if (s > best) { best = s; bc = v; } n[v] = 0; }
      if (tot * 3 >= f * f * f) o.d[(y * o.nz + z) * o.nx + x] = bc;
    }
    { const s = this.shape || this.far; if (s) { o.shape = (size, origin, lo) => s(size / f, origin.map(v => v * f), lo, f); o.lo = f > 4 ? 3 : f > 2 ? 2 : 1; o.f = f; } }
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
// The grid is only the plan. Its stepped skin is relaxed until steps turn into slopes and curves; long straight corners keep a narrow rounded edge.
export const BEVEL = { v: .09 };
const isWood = C => C[0] > C[1] && C[1] > C[2] && C[2] < C[1] * .78 && C[1] > C[0] * .63 && C[0] < 168 && C[0] - C[2] > C[0] * .28;
// loose leaves standing off a crown, so its outline is not a hard edge
export function leafy(g, share) {
  const P = g.attributes.position.array, N = g.attributes.normal.array, L = g.attributes.color.array, n = P.length / 3, p = [], m = [], c = [], id = []; let q = 77; const R = () => { q = Math.imul(q ^ q >>> 15, q | 1); q ^= q + Math.imul(q ^ q >>> 7, q | 61); return ((q ^ q >>> 14) >>> 0) / 4294967296; };
  for (let v = 0; v < n; v += 4) { if (L[v * 4 + 1] < Math.max(L[v * 4], L[v * 4 + 2]) * 1.06 || R() > share) continue; const x = (P[v * 3] + P[v * 3 + 6]) / 2, y = (P[v * 3 + 1] + P[v * 3 + 7]) / 2, z = (P[v * 3 + 2] + P[v * 3 + 8]) / 2, a = N[v * 4] / 127, b = N[v * 4 + 1] / 127, d = N[v * 4 + 2] / 127, k = .13 + R() * .13, t = .82 + R() * .42;
    let ux = R() - .5, uy = R() - .7, uz = R() - .5; ux += a * .8; uy += b * .5; uz += d * .8; const l = Math.hypot(ux, uy, uz) || 1; ux /= l; uy /= l; uz /= l; let wx = uy * d - uz * b, wy = uz * a - ux * d, wz = ux * b - uy * a; const e = Math.hypot(wx, wy, wz) || 1; wx /= e; wy /= e; wz /= e;
    const o = n + p.length / 3, w = k * .42; for (const [f, s] of [[-.15, 0], [.5, -1], [1.25, 0], [.5, 1]]) { p.push(x + ux * k * f + wx * w * s, y + uy * k * f + wy * w * s, z + uz * k * f + wz * w * s); m.push(N[v * 4], N[v * 4 + 1], N[v * 4 + 2], 0); for (let i = 0; i < 3; i++) c.push(Math.min(255, L[v * 4 + i] * t * (f > 1 ? 1.12 : 1))); c.push(255); } id.push(o, o + 1, o + 2, o, o + 2, o + 3, o, o + 2, o + 1, o, o + 3, o + 2); }
  const j = (a, b, T) => { const u = new T(a.length + b.length); u.set(a); u.set(b, a.length); return u; }; g.setAttribute('position', new THREE.BufferAttribute(j(P, p, Float32Array), 3)); g.setAttribute('normal', new THREE.BufferAttribute(j(N, m, Int8Array), 4, true)); g.setAttribute('color', new THREE.BufferAttribute(j(L, c, Uint8Array), 4, true)); g.setIndex(new THREE.BufferAttribute(j(g.index.array, id, Uint32Array), 1)); g.computeBoundingSphere(); return g;
}
// A model may bring its own shape (see shape.js): then the grid is only used for walking and bumping into, and the shape is what you see.
// Wood remembers which way it runs: alpha 255 up, 254 along x, 253 along z. 252 is plain (cloth, fur, paint), 251 metal, 250 carved stone, 249 roof tiles; 1 and 2 are fire and coloured light, which shine by day as well.
const woody = []; const isW = id => (woody[id] ??= PAL[id] && !TAG[id] && PAL[id][3] === 255 && isWood(FAM[id] || PAL[id]) ? 1 : 0);
export function mesh(vx, size, origin = [vx.nx / 2, 0, vx.nz / 2], tile = null, flat = false) {
  if (vx.shape && !tile) return vx.shape(size, origin, vx.lo || (flat ? 1 : 0), vx.f || 1);
  const P = tile ? 7 : 1, [tx, tz, ex, ez] = tile || [0, 0, vx.nx, vx.nz], nx = ex - tx, nz = ez - tz, ny = vx.ny, X = nx + 2 * P, Z = nz + 2 * P, Y = ny + 2, d = new Uint16Array(X * Z * Y);
  const xa = Math.max(0, tx - P), xb = Math.min(vx.nx, ex + P);
  for (let y = 0; y < ny; y++) for (let z = Math.max(0, tz - P); z < Math.min(vx.nz, ez + P); z++) { const o = (y * vx.nz + z) * vx.nx; d.set(vx.d.subarray(o + xa, o + xb), ((y + 1) * Z + z - tz + P) * X + P + xa - tx); }
  if (some) for (let k = 0; k < d.length; k++) if (UNSEEN[d[k]]) d[k] = 0;
  const st = [1, X * Z, X], LX = X + 1, LZ = Z + 1, ls = [1, LX * LZ, LX], vid = new Int32Array(LX * LZ * (Y + 1)).fill(-1);
  let qc = 4096, nq = 0, qv = new Int32Array(qc * 4), qi = new Uint32Array(qc), qd = new Uint8Array(qc), vc = 4096, nv = 0, lat = new Int32Array(vc), fm = new Uint8Array(vc);
  const big = (a, n) => { const b = new a.constructor(n); b.set(a); return b; };
  const V = l => { let v = vid[l]; if (v < 0) { if (nv === vc) { vc *= 2; lat = big(lat, vc); fm = big(fm, vc); } v = vid[l] = nv++; lat[v] = l; } return v; };
  const x1 = tile ? X - 1 : X - 1;
  for (let y = 1; y < Y - 1; y++) for (let z = 1; z < Z - 1; z++) { let k = (y * Z + z) * X + 1; const l0 = (y * LZ + z) * LX; for (let x = 1; x < x1; x++, k++) { if (!d[k]) continue; const l = l0 + x;
    for (let q = 0; q < 6; q++) { const ax = q >> 1, up = q & 1; if (d[k + (up ? st[ax] : -st[ax])] || (q === 2 && y === 1)) continue; const u = ls[(ax + 1) % 3], w = ls[(ax + 2) % 3], b = l + (up ? ls[ax] : 0);
      if (nq === qc) { qc *= 2; qv = big(qv, qc * 4); qi = big(qi, qc); qd = big(qd, qc); } const e = nq * 4, m = 1 << q, a = V(b), g = V(b + u), h = V(b + u + w), i = V(b + w); qv[e] = a; qv[e + 1] = g; qv[e + 2] = h; qv[e + 3] = i; fm[a] |= m; fm[g] |= m; fm[h] |= m; fm[i] |= m; qi[nq] = k; qd[nq++] = q; } } }
  const one = m => (m & (m - 1)) === 0, lim = new Float32Array(nv), kind = new Uint8Array(nv), hard = Math.min(.5, BEVEL.v / size), loose = size > .9 ? .85 : .5; // 0 still, 1 straight corner, 2 free
  for (let v = 0; v < nv; v++) { if (one(fm[v])) continue; const l = lat[v]; let axes = 0; for (let a = 0; a < 3; a++) for (const s of [ls[a], -ls[a]]) { let n = 0; for (let k = 1; k < 4; k++) { const o = l + s * k, w = o >= 0 && o < vid.length ? vid[o] : -1; if (w >= 0 && one(fm[w])) n++; else break; } if (n === 3) { axes |= 1 << a; break; } } if (one(axes)) { kind[v] = 2; lim[v] = loose; } else { kind[v] = 1; lim[v] = hard; } }
  for (let pass = 0; pass < 3; pass++) { const was = kind.slice(); for (let e = 0; e < nq * 4; e += 4) { if (was[qv[e]] !== 2 && was[qv[e + 1]] !== 2 && was[qv[e + 2]] !== 2 && was[qv[e + 3]] !== 2) continue; for (let c = 0; c < 4; c++) { const v = qv[e + c]; if (!kind[v]) { kind[v] = 2; lim[v] = pass > 1 ? .3 : loose; } } } }
  // slim parts keep most of their width
  for (let q = 0; q < nq; q++) { const k = qi[q], a = qd[q] >> 1; if (qd[q] & 1 && !d[k - st[a]]) { const y = k / (X * Z) | 0, z = (k - y * X * Z) / X | 0, x = k - (y * Z + z) * X, l = (y * LZ + z) * LX + x; for (let c = 0; c < 8; c++) { const v = vid[l + (c & 1) + (c >> 1 & 1) * ls[1] + (c >> 2) * LX]; if (v >= 0 && lim[v] > .2) lim[v] = .2; } } }
  const p = new Float32Array(nv * 3), s = new Float32Array(nv * 3), n = new Uint8Array(nv), home = new Float32Array(nv * 3);
  for (let v = 0; v < nv; v++) { const l = lat[v], y = l / (LX * LZ) | 0, r = l - y * LX * LZ, z = r / LX | 0; home[v * 3] = p[v * 3] = r - z * LX; home[v * 3 + 1] = p[v * 3 + 1] = y; home[v * 3 + 2] = p[v * 3 + 2] = z; }
  for (let it = 0; it < (size > .9 ? 16 : 9); it++) { s.fill(0); n.fill(0);
    for (let e = 0; e < nq * 4; e += 4) for (let c = 0; c < 4; c++) { const v = qv[e + c]; if (!kind[v]) continue; const a = qv[e + ((c + 1) & 3)] * 3, b = qv[e + ((c + 3) & 3)] * 3, o = v * 3; s[o] += p[a] + p[b]; s[o + 1] += p[a + 1] + p[b + 1]; s[o + 2] += p[a + 2] + p[b + 2]; n[v] += 2; }
    for (let v = 0; v < nv; v++) { if (!kind[v]) continue; const o = v * 3, m = lim[v]; for (let a = 0; a < 3; a++) { if (a === 1 && home[o + 1] === 1) continue; const h = home[o + a], t = p[o + a] + (s[o + a] / n[v] - p[o + a]) * .6; p[o + a] = t < h - m ? h - m : t > h + m ? h + m : t; } } }
  // normals, how enclosed each point is, and its mean colour
  const nm = s.fill(0), cs = new Float32Array(nv * 4), al = new Float32Array(nv * 4), cg = new Uint8Array(nv), soft = size > .8 && size < 1.2, ga = new Float32Array(soft ? nv : 0), sol = new Uint8Array(nv);
  for (let q = 0; q < nq; q++) { const e = q * 4, a = qv[e] * 3, b = qv[e + 1] * 3, c = qv[e + 2] * 3, f = qv[e + 3] * 3, k = qd[q] & 1 ? 1 : -1, ux = p[c] - p[a], uy = p[c + 1] - p[a + 1], uz = p[c + 2] - p[a + 2], wx = p[f] - p[b], wy = p[f + 1] - p[b + 1], wz = p[f + 2] - p[b + 2], x = (uy * wz - uz * wy) * k, y = (uz * wx - ux * wz) * k, z = (ux * wy - uy * wx) * k, id = d[qi[q]], C = FAM[id] || PAL[id], lit = !soft && C[3] < 200 || isWood(C);
    for (let i = 0; i < 4; i++) { const v = qv[e + i], o = v * 3; nm[o] += x; nm[o + 1] += y; nm[o + 2] += z; if (C[3] >= 200) { al[v * 4] += C[0]; al[v * 4 + 1] += C[1]; al[v * 4 + 2] += C[2]; al[v * 4 + 3]++; if (C[1] > Math.max(C[0], C[2]) * 1.05) cg[v] |= 1; else cg[v] |= 2; } if (!lit) { cs[v * 4] += C[0]; cs[v * 4 + 1] += C[1]; cs[v * 4 + 2] += C[2]; cs[v * 4 + 3]++; if (soft) ga[v] += C[3]; } } }
  for (let v = 0; v < nv; v++) { const o = v * 3, L = Math.hypot(nm[o], nm[o + 1], nm[o + 2]); if (L < .02) { nm[o] = nm[o + 2] = 0; nm[o + 1] = 1; } else { nm[o] /= L; nm[o + 1] /= L; nm[o + 2] /= L; } const k = cs[v * 4 + 3]; if (k) { if (soft) ga[v] /= k; cs[v * 4] /= k; cs[v * 4 + 1] /= k; cs[v * 4 + 2] /= k; } if (one(fm[v]) || flat) { sol[v] = 4; continue; } const l = lat[v], y = l / (LX * LZ) | 0, r = l - y * LX * LZ, z = r / LX | 0, x = r - z * LX; let c = 0; for (let i = 0; i < 8; i++) { const a = x - (i & 1), b = y - (i >> 1 & 1), e = z - (i >> 2); if (a >= 0 && b >= 0 && e >= 0 && a < X && b < Y && e < Z && d[(b * Z + e) * X + a]) c++; } sol[v] = y === 1 && c < 4 ? 4 : c; }
  const ao = new Float32Array(nv), an = new Float32Array(nv), ac = new Uint8Array(nv); for (let v = 0; v < nv; v++) ao[v] = sol[v] > 4 ? 1 - (sol[v] - 4) * .125 : 1 + (4 - sol[v]) * .03;
  if (!flat) for (let it = 0; it < 3; it++) { an.fill(0); ac.fill(0); for (let e = 0; e < nq * 4; e += 4) for (let c = 0; c < 4; c++) { const v = qv[e + c]; if (kind[v] !== 2) continue; an[v] += ao[qv[e + ((c + 1) & 3)]] + ao[qv[e + ((c + 3) & 3)]]; ac[v] += 2; } for (let v = 0; v < nv; v++) if (ac[v]) ao[v] += (an[v] / ac[v] - ao[v]) * .7; } // on rounded skin the shade in the hollows runs out softly
  const run = (k, s) => { let n = 1; for (let i = k + s; n < 12 && i >= 0 && i < d.length && d[i] && isW(d[i]); i += s) n++; for (let i = k - s; n < 12 && i >= 0 && d[i] && isW(d[i]); i -= s) n++; return n; };
  const lie = (k, ax) => { if (TAG[d[k]]) return TAG[d[k]]; if (!isW(d[k])) return 0; if (ax === 1) return run(k, st[2]) > run(k, st[0]) * 1.3 ? 2 : 0; const h = run(k, st[2 - ax]), v = run(k, st[1]); return v <= 5 && h > v * 1.4 ? (ax === 0 ? 2 : 1) : 0; };
  let cap = 4096, ne = 0, ni = 0, pos = new Float32Array(cap * 3), nor = new Int8Array(cap * 4), cl = new Uint8Array(cap * 4), idx = new Uint32Array(cap * 2);
  const room = () => { if (ne + 4 > cap) { cap *= 2; pos = big(pos, cap * 3); nor = big(nor, cap * 4); cl = big(cl, cap * 4); idx = big(idx, cap * 2); } }, ox = origin[0] - tx + P, oy = origin[1] + 1, oz = origin[2] - tz + P;
  const quad = up => { const b = ne - 4; idx[ni++] = b; idx[ni++] = up ? b + 1 : b + 2; idx[ni++] = up ? b + 2 : b + 1; idx[ni++] = b; idx[ni++] = up ? b + 2 : b + 3; idx[ni++] = up ? b + 3 : b + 2; };
  const still = new Map(), sh = [[1, 2], [2, 0], [0, 1]], dm = [X, Y, Z];
  for (let q = 0; q < nq; q++) {
    const k = qi[q], y = k / (X * Z) | 0, z = (k - y * X * Z) / X | 0, x = k - (y * Z + z) * X; if (x < P || z < P || x >= X - P || z >= Z - P) continue;
    const e = q * 4, id = d[k], C = FAM[id] || PAL[id], lit = C[3] < 200 && !soft, own = lit || isWood(C); let calm = true;
    for (let i = 0; i < 4 && calm; i++) { const v = qv[e + i]; if (kind[v] || sol[v] !== 4) calm = false; else if (!lit && cg[v] === 3) calm = false; else if (!own) { const o = v * 4; if (Math.abs(cs[o] - C[0]) + Math.abs(cs[o + 1] - C[1]) + Math.abs(cs[o + 2] - C[2]) > .5 || soft && Math.abs(ga[v] - C[3]) > .5) calm = false; } }
    if (calm) { const ax = qd[q] >> 1, w = [x, y, z], key = (qd[q] + 6 * lie(k, ax)) * 8192 + w[ax], [a, b] = sh[ax]; let g = still.get(key); if (!g) still.set(key, g = new Uint16Array(dm[a] * dm[b])); g[w[b] * dm[a] + w[a]] = KIN[id] || id; continue; }
    const way = lie(k, qd[q] >> 1); room(); const green = C[1] > Math.max(C[0], C[2]) * 1.05;
    for (let i = 0; i < 4; i++) { const v = qv[e + i], o = v * 3, t = ne * 4, f = lit ? 1 : ao[v]; pos[ne * 3] = (p[o] - ox) * size; pos[ne * 3 + 1] = (p[o + 1] - oy) * size; pos[ne * 3 + 2] = (p[o + 2] - oz) * size; nor[t] = nm[o] * 127; nor[t + 1] = nm[o + 1] * 127; nor[t + 2] = nm[o + 2] * 127;
      let A = C[0], B = C[1], D = C[2]; if (!lit && cg[v] === 3) { const o = v * 4, k = al[o + 3]; A = al[o] / k; B = al[o + 1] / k; D = al[o + 2] / k; } else if (!own && cs[v * 4 + 3]) { const a = cs[v * 4], b = cs[v * 4 + 1], c = cs[v * 4 + 2]; if (Math.hypot(a - A, b - B, c - D) < (green || b > Math.max(a, c) * 1.03 ? 90 : soft ? 300 : 62)) { A = a; B = b; D = c; } }
      cl[t] = Math.min(255, A * f); cl[t + 1] = Math.min(255, B * f); cl[t + 2] = Math.min(255, D * f); cl[t + 3] = way < 3 && soft && cs[v * 4 + 3] ? ga[v] : C[3] - way; ne++; }
    quad(qd[q] & 1);
  }
  const r = [0, 0, 0];
  for (const [key, g] of still) { const q6 = key / 8192 | 0, way = q6 / 6 | 0, q = q6 % 6, ax = q >> 1, up = q & 1, s0 = key % 8192 + up, [a, b] = sh[ax], U = dm[a], W = dm[b];
    for (let j = 0; j < W; j++) for (let i = 0; i < U;) { const m = g[j * U + i]; if (!m) { i++; continue; } let w = 1, h = 1; while (i + w < U && g[j * U + i + w] === m) w++; grow: while (j + h < W) { for (let e = 0; e < w; e++) if (g[(j + h) * U + i + e] !== m) break grow; h++; }
      room(); const C = FAM[m] || PAL[m]; for (let c = 0; c < 4; c++) { r[ax] = s0; r[a] = i + (c === 1 || c === 2 ? w : 0); r[b] = j + (c > 1 ? h : 0); const t = ne * 4; pos[ne * 3] = (r[0] - ox) * size; pos[ne * 3 + 1] = (r[1] - oy) * size; pos[ne * 3 + 2] = (r[2] - oz) * size; nor[t + ax] = up ? 127 : -127; cl[t] = C[0]; cl[t + 1] = C[1]; cl[t + 2] = C[2]; cl[t + 3] = C[3] - way; ne++; }
      quad(up); for (let e = 0; e < h; e++) g.fill(0, (j + e) * U + i, (j + e) * U + i + w); i += w; } }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos.slice(0, ne * 3), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor.slice(0, ne * 4), 4, true));
  g.setAttribute('color', new THREE.BufferAttribute(cl.slice(0, ne * 4), 4, true));
  g.setIndex(new THREE.BufferAttribute(ne > 65535 ? idx.slice(0, ni) : new Uint16Array(idx.subarray(0, ni)), 1));
  g.computeBoundingSphere(); return g;
}
// meshes of one model at several resolutions; 0 means full shape without corner shading,
// for slim things (posts, fences, masts) that would vanish if their blocks were merged
export const lods = (vx, size, factors, origin = [vx.nx / 2, 0, vx.nz / 2], wear = .2, leaves = 0) => factors.map(f => leaves && f === 1 ? leafy(mesh(vx, size, origin), leaves) : ( f === 0 ? mesh(vx, size, origin, null, true) : f === 1 ? mesh(vx, size, origin) : mesh(vx.shrink(f), size * f, origin.map(o => o / f))));

// Shared material: every face shows a finer grain of blocks with worn edges and slight colour changes.
export const clock = { value: 0 }, shared = {}; // sky.js fills in shared: light, air and weather
export const near = { value: new THREE.Vector4(0, 0, 1e6, 0) }; // player x, z and how far undergrowth reaches
// fade: instances carry aF. 0 = solid, f = show that share of the pixels, -f = show the rest.
export function blockMaterial({ grain = 0.25, world = false, sway = 0, flap = false, glow = 3.2, soft = 1, fade = false, grow = false, uF = null, foot = 0, worn = 1, moss = 1, cob = 0, pale = 0 } = {}) {
  const CB = cob || (grain >= .5 ? .52 : grain <= .13 ? .17 : .27);
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = s => {
    s.uniforms.uT = clock; s.uniforms.uNear = near; Object.assign(s.uniforms, shared); if (uF) s.uniforms.uF = uF;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP; varying vec3 vLN; varying vec3 vTU; varying vec3 vTV; varying vec3 vTW; uniform float uT; uniform vec4 uNear;' + (fade ? '\nattribute float aF; varying float vF;' : ''))
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${fade ? 'vF = aF;' : ''}
        ${grow ? '{ vec4 g = instanceMatrix * vec4(0.,0.,0.,1.); transformed *= 1. - smoothstep(uNear.z * .62, uNear.z, distance(g.xz, uNear.xy)); }' : ''}
        { mat3 im = mat3(1.);
          #ifdef USE_INSTANCING
          im = mat3(instanceMatrix);
          #endif
          mat3 q = normalMatrix * im; vTU = normalize(q[0]); vTV = normalize(q[1]); vTW = normalize(q[2]); }
        vLN = normal; vLP = ${world ? '(modelMatrix * vec4(position, 1.0)).xyz' : 'position'};
        ${sway ? `{ vec4 o = vec4(0.,0.,0.,1.);
          #ifdef USE_INSTANCING
          o = instanceMatrix * o;
          #endif
          float k = max(position.y, 0.); float a = sin(uT * 1.7 + o.x * .35 + o.z * .22 + k * .5) + .5 * sin(uT * 3.1 + o.x);
          transformed.xz += vec2(a, a * .6) * ${sway.toFixed(4)} * k; }` : ''}
        ${flap ? 'transformed.y += abs(position.x) * sin(uT * 9.0 + float(gl_InstanceID) * 1.7) * .9;' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        uniform float uT, uLamp, uWet, uNight, uIn, uDead;
        float ch(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        float cn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(ch(i), ch(i+vec2(1,0)), f.x), mix(ch(i+vec2(0,1)), ch(i+vec2(1,1)), f.x), f.y); }
        // the same mottling on every side, for round things that have no flat faces to paint on
        float n3(vec3 p){ return clamp((cn(p.xy + p.z * .37) + cn(p.yz + p.x * .37 + 17.) + cn(p.zx + p.y * .37 + 31.) - 1.5) * .62 + .5, 0., 1.); }
        varying vec3 vTU; varying vec3 vTV; varying vec3 vTW; vec3 bmp3 = vec3(0.); vec2 bmp = vec2(0.); vec3 FN = vec3(0.,1.,0.);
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
        float cd = floor((1. - vColor.a) * 255. + .5), lit = clamp((1. - vColor.a - .0255) / .9745, 0., 1.), warm = 0., dayl = 0., pane = 1.;
        diffuseColor.rgb = pow(clamp(vColor.rgb, 0., 1.), vec3(2.2));
        { vec3 n = abs(vLN); FN = n.y >= n.x && n.y >= n.z ? vec3(0., vLN.y < 0. ? -1. : 1., 0.) : n.x > n.z ? vec3(vLN.x < 0. ? -1. : 1., 0., 0.) : vec3(0., 0., vLN.z < 0. ? -1. : 1.); n = abs(FN); vec3 q = (vLP - FN * .02) / ${grain.toFixed(4)};
          float px = max(length(fwidth(q)), 1e-4);
          vec3 c = floor(q); float f1 = 1.0 - smoothstep(.35, 1.1, px);
          float big = bh(floor(q / 3.0) + 7.0), f2 = 1.0 - smoothstep(1.2, 4.0, px);
          vec3 f = abs(fract(q) - .5) * (1.0 - step(.5, n)); float e = max(f.x, max(f.y, f.z));
          vec2 p2 = vec2(dot(vLP, FN.yzx), dot(vLP, FN.zxy)), P2 = p2 / ${CB.toFixed(3)}; float ps = length(fwidth(P2)), top = step(.5, FN.y);
          float hi = max(vColor.r, max(vColor.g, vColor.b)), lo = min(vColor.r, min(vColor.g, vColor.b)), sat = (hi - lo) / max(hi, .01);
          float st = ${worn ? '(1. - smoothstep(.15, .20, sat + max(0., vColor.b - vColor.r) * 1.2)) * (1. - smoothstep(' + (pale ? '.93, .99' : '.74, .82') + ', hi)) * smoothstep(.10, .20, hi) * (1. - lit) * step(cd, 2.5)' : '0.'}, fs = 1. - smoothstep(.22, .85, ps);
          ${world ? 'float cliff = 1. - smoothstep(.62, .80, abs(vLN.y)); if (cliff > .01) { P2 = mix(P2, P2 * .16, step(.5, cliff)); ps = length(fwidth(p2)) / ' + CB.toFixed(3) + ' * mix(1., .16, step(.5, cliff)); fs = 1. - smoothstep(.22, .85, ps); if (cliff > .5) top = 0.; }' : ''}
          float leaf = smoothstep(1.02, 1.12, vColor.g / max(max(vColor.r, vColor.b), .01)) * (1. - lit) * step(cd, 2.5), wood = smoothstep(.26, .40, sat) * step(vColor.g, vColor.r) * step(vColor.b, vColor.g) * (1. - smoothstep(.62, .80, hi)) * (1. - lit) * step(cd, 2.5) * ${worn && !world ? '1.' : '0.'};
          vec2 N1 = p2 / ${(grain * 5).toFixed(3)}; float fn = 1. - smoothstep(.25, 1.1, length(fwidth(N1)) * 2.2), n1 = cd > 2.5 ? n3(vLP / ${(grain * 5).toFixed(3)}) : cn(N1), n2 = cd > 2.5 ? n3(vLP / ${(grain * 1.6).toFixed(3)} + 7.) : cn(N1 * 3.1 + 7.), v = 1. + ((n1 - .5) * .15 + (n2 - .5) * .11 * fn) * (1. - lit);
          bmp = (vec2(cn(N1 * 2.3 + 3.), cn(N1 * 2.3 + 19.)) - .5) * .22 * fn * (1. - lit) * ${worn ? '1.' : '.4'} * step(cd, 2.5);
          if (wood > .02) { vec3 A = cd < .5 ? vec3(0., 1., 0.) : cd < 1.5 ? vec3(1., 0., 0.) : vec3(0., 0., 1.); if (abs(dot(A, FN)) > .5) A = abs(FN.y) > .5 ? vec3(1., 0., 0.) : vec3(0., 1., 0.); vec2 g = vec2(dot(vLP, cross(abs(FN), A)), dot(vLP, A)); float fw = 1. - smoothstep(.3, 1.2, length(fwidth(g * 26.))), a = cn(vec2(g.x * 26. + cn(g * 1.7) * 3., g.y * 1.6)), b = cn(vec2(g.x * 60., g.y * 3.)); v *= 1. + ((a - .5) * .42 + (b - .5) * .20) * wood * fw; { vec3 T = cross(abs(FN), A) * (a - .5) * .5 * wood * fw; bmp += vec2(dot(T, FN.yzx), dot(T, FN.zxy)); } }
          ${world ? 'if (leaf > .02) { float a = cn(p2 * 1.1), b = cn(p2 * 5.5), fl = 1. - smoothstep(.2, .9, length(fwidth(p2 * 5.5))); v *= 1. + ((a - .5) * .22 + (b - .5) * .30 * fl) * leaf; float d = cn(p2 * 21.), f3 = 1. - smoothstep(.2, .9, length(fwidth(p2 * 21.))); v *= 1. + (d - .5) * .34 * f3 * leaf; bmp += (vec2(cn(p2 * 9.), cn(p2 * 9. + 30.)) - .5) * .55 * fl * leaf; }' : !sway ? 'if (leaf > .02) { float a = cn(p2 * 3.), b = cn(p2 * 13.), fl = 1. - smoothstep(.2, .9, length(fwidth(p2 * 13.))); v *= 1. + ((a - .5) * .30 + (b - .5) * .46 * fl) * leaf; bmp += (vec2(cn(p2 * 17.), cn(p2 * 17. + 30.)) - .5) * .95 * fl * leaf; }' : `if (leaf > .02) { vec2 L2 = p2 / .22; float fl = 1. - smoothstep(.25, 1., length(fwidth(L2))); vec4 k = cobble(L2, .95), m = cobble(L2 * .43 + 4., .95); v *= 1. + ((k.w - .5) * .55 * fl + (m.w - .5) * .32 - (1. - smoothstep(.0, .22, k.z)) * .30 * fl) * leaf; bmp += (vec2(k.w, fract(k.w * 7.3)) - .5) * 1.5 * fl * leaf; diffuseColor.rgb *= mix(vec3(1.), mix(vec3(.90, 1., .92), vec3(1.10, 1.04, .80), fract(k.w * 3.7)), leaf * fl * .8); }`}
          if (st * fs > .01) { vec4 k = top > .5 ? sett(P2 * 1.12) : cobble(P2, .45); float bev = 1. - smoothstep(.05, .30, k.z), crack = 1. - smoothstep(.02, .13, k.z), w = st * fs;
            bmp = mix(bmp, -normalize(k.xy + 1e-4) * bev * .55 + (vec2(k.w, fract(k.w * 7.3)) - .5) * .26 + (vec2(cn(P2 * 6.), cn(P2 * 6. + 40.)) - .5) * .35, w);
            float s = (.84 + k.w * .36) * (1. + (cn(P2 * 5.) - .5) * .16) * (1. - crack * .46) * (.93 + .14 * cn(P2 * 11.));
            v = mix(v, s * (1. + (cn(P2 * 1.7 + 5.) - .5) * .16), w); diffuseColor.rgb *= mix(vec3(1.), mix(vec3(.95,.985,1.04), vec3(1.07,1.0,.91), smoothstep(.35, .95, fract(k.w * 3.7))), w * .8);
            ${moss && worn ? `
            #ifdef USE_FOG
            { vec3 W = vFW; float m = cn(W.xz * .55 + W.y * .31) * .6 + cn(W.zx * 1.9 + W.y) * .4, g = smoothstep(${(.66 - .05 * moss).toFixed(2)}, .80, m + crack * mix(.16, .34, top) - mix(.05, .16, top)) * ${Math.min(1, moss).toFixed(2)}; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.085,.120,.030) * (.7 + .7 * cn(P2 * 7.)), g * w * (1. - uIn));
              ${world ? 'if (top > .5) { float pn = cn(W.xz * .33 + 3.) * .62 + cn(W.xz * 1.15) * .38; float mud = smoothstep(.62, .75, pn) * w * (1. - uIn); pud = smoothstep(.715 - uWet * .16, .732 - uWet * .14, pn - k.z * .035) * w * (1. - uIn); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.66,.60,.53), mud); diffuseColor.rgb *= 1. - pud * .55; bmp *= 1. - pud * .94; }' : ''} }
            #endif
            ` : ''} }
          if (cd > 4.5 && cd < 5.5) { float a = n3(vLP * 1.6), b = n3(vLP * 6.), c1 = n3(vLP * 23.), k1 = 1. - smoothstep(.2, .9, length(fwidth(p2 * 6.))), k2 = 1. - smoothstep(.2, .9, length(fwidth(p2 * 23.))), vein = 1. - smoothstep(.0, .03, abs(n3(vLP * 1.3 + b * .5) - .5)); v = 1. + (a - .5) * .24 + (b - .5) * .17 * k1 + (c1 - .5) * .22 * k2 - vein * .30 * k1; bmp = vec2(0.); bmp3 = (vec3(b, n3(vLP * 6. + 40.), n3(vLP * 6. + 80.)) - .5) * .5 * k1 + (vec3(c1, n3(vLP * 23. + 9.), c1) - .5) * .3 * k2; diffuseColor.rgb *= mix(vec3(.95, .985, 1.04), vec3(1.05, 1., .93), a); }
          if (cd > 5.5 && cd < 6.5) { vec2 h = vec2(abs(vLN.x) > abs(vLN.z) ? vLP.z : vLP.x, vLP.y) / vec2(${(CB * .72).toFixed(3)}, ${(CB * .50).toFixed(3)}); h.x += (cn(h * .5) - .5) * .2; float row = floor(h.y); h.x += mod(row, 2.) * .5 + ch(vec2(row, 7.)) * .3; vec2 i = vec2(floor(h.x), row), f = vec2(fract(h.x) - .5, fract(h.y)); float k1 = 1. - smoothstep(.25, .8, length(fwidth(vLP.y / ${(CB * .50).toFixed(3)} + vLP.xz))), t = ch(i), foot = f.y - .30 * f.x * f.x * 4. * .8 - (ch(i + 9.) - .5) * .12; float lap = 1. - smoothstep(-.02, .16, foot), gap = 1. - smoothstep(.02, .07, .5 - abs(f.x)); v = mix(1., (.80 + t * .42) * (1. - lap * .50) * (1. - gap * .38) * (.88 + .24 * f.y) * (1. + (cn(P2 * 7.) - .5) * .22), k1); bmp = mix(bmp, vec2(cn(P2 * 5.) - .5, (t - .5)) * .30, k1); diffuseColor.rgb *= mix(vec3(1.), mix(vec3(.93, .98, 1.05), vec3(1.09, .99, .90), fract(t * 7.7)), k1 * .8); }
          diffuseColor.rgb *= 1. - top * st * (1. - uIn) * ${world ? '0.' : '.30'};
          diffuseColor.rgb *= mix(mix(1.0, v, ${soft.toFixed(2)}), 1.0, lit);
          warm = lit * step(vColor.b * 1.7, vColor.r) * (1. - uIn) * (1. - step(252.5, cd) * step(cd, 254.5)); dayl = 1. - smoothstep(.6, 1.15, uLamp); diffuseColor.rgb *= 1. - warm * uDead * .82;
          if (warm > .01) { vec2 L = vec2(p2.x + p2.y, p2.y - p2.x) / ${(CB * .62).toFixed(3)}, li = floor(L), lf = abs(fract(L) - .5); float w = length(fwidth(L)), k1 = 1. - smoothstep(.35, 1.1, w); pane = (1. - warm * .72 * smoothstep(.43 - w * .5, .47, max(lf.x, lf.y)) * k1) * (1. + warm * (ch(li) - .5) * .34 * k1) * (1. + warm * (cn(p2 * 1.6) - .5) * .5); } // small diamond panes set in lead
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.045,.05,.055), diffuseColor.rgb, .13), warm * dayl) * pane;
          ${foot ? `{ float y = vLP.y; float g = (1. - smoothstep(0., ${foot.toFixed(2)}, y + (bh(c) - .5) * .5)) * (1. - lit); diffuseColor.rgb *= mix(vec3(1.), vec3(.58,.62,.50), g * step(-.2, y)); }` : ''} }
        #ifdef USE_FOG
        { vec2 w = vFW.xz * .0042 + vec2(uT * .022, uT * .009); float s = smoothstep(.50, .70, cn(w) * .7 + cn(w * 2.3 + 5.) * .3); diffuseColor.rgb *= mix(vec3(1.), vec3(.60,.66,.80), s * (1. - lit) * (1. - uNight) * (1. - uIn)); diffuseColor.rgb *= 1. - uWet * (1. - uIn) * .30 * (1. - lit) * (.5 + .5 * abs(vLN.y)); } // cloud shadows crossing the valley
        #endif`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n        if (!(dot(normal, normal) > .2)) normal = vec3(0., 0., 1.); normal = normalize(normal + mat3(vTU, vTV, vTW) * (FN.yzx * bmp.x + FN.zxy * bmp.y + bmp3));')
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += pow(clamp(vColor.rgb, 0., 1.), vec3(2.2)) * lit * ${glow.toFixed(2)} * (.55 + .45 * uLamp) * mix(1., .07, warm * dayl) * (1. - warm * uDead * .97) * pane; if (cd > 3.5 && cd < 4.5) { vec3 h = normalize(vec3(-.35, .55, .75)); float s = max(dot(normal, h), 0.); totalEmissiveRadiance += diffuseColor.rgb * (pow(s, 22.) * 2.2 + pow(s, 5.) * .5) * (1. - uNight * .7); }${world ? '\n#ifdef USE_FOG\nif (pud > .01) { vec3 V = normalize(cameraPosition - vFW); float fr = pow(1. - clamp(V.y, 0., 1.), 2.6); totalEmissiveRadiance += mix(uMist, uAir, .40 + .5 * V.y) * pud * (.04 + .52 * fr) * (1. - .45 * uWet) * (.92 + .16 * cn(vFW.xz * 2.2 + uT * .15)); }\n#endif' : ''}`);
  };
  m.customProgramCacheKey = () => [grain, world, sway, flap, glow, soft, fade, grow, !!uF, foot, worn, moss, CB, pale].join();
  return m;
}

// Grass and flowers: tapered blades that bend over, lit like the ground they stand in. k as in models.js tuft()
export function blades(k, seed = 3) {
  let q = seed * 977 + k * 131; const R = () => { q = Math.imul(q ^ q >>> 15, q | 1); q ^= q + Math.imul(q ^ q >>> 7, q | 61); return ((q ^ q >>> 14) >>> 0) / 4294967296; }, pos = [], nor = [], cl = [], idx = [], H = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const v = (x, y, z, c, n = [0, 1, 0]) => { pos.push(x, y, z); nor.push(n[0] * 127, n[1] * 127, n[2] * 127, 0); cl.push(c[0], c[1], c[2], 255); return pos.length / 3 - 1; }, tri = (a, b, c) => idx.push(a, b, c, a, c, b), mixc = (a, b, t) => a.map((u, i) => u + (b[i] - u) * t);
  const dry = k === 4, low = k === 6, base = H(dry ? '#6f7a42' : '#4c6936'), tips = (dry ? ['#b3aa6c', '#a09a5c', '#bfae70'] : ['#7f9f55', '#8fab60', '#98ae66', '#769650']).map(H);
  const blade = (x, z, h, w, a, bend) => { const t = tips[R() * tips.length | 0], cx = Math.cos(a), cz = Math.sin(a), n = [cz * .35, .92, -cx * .35]; let p = null; for (const u of [0, .4, .75]) { const W = w * (1 - u * .75), o = bend * u * u, X = x - cz * o, Z = z + cx * o, y = h * u * (1 - bend * .25 * u), c = mixc(base, t, u); const l = v(X - cx * W, y, Z - cz * W, c, n), r = v(X + cx * W, y, Z + cz * W, c, n); if (p) { tri(p[0], p[1], r); tri(p[0], r, l); } p = [l, r]; } const e = v(x - cz * bend, h * (1 - bend * .25), z + cx * bend, t, n); tri(p[0], p[1], e); };
  if (low) { const g = ['#5f8a48', '#6f9a52', '#557f42'].map(H); for (let i = 0; i < 13; i++) { const x = (R() - .5) * .6, z = (R() - .5) * .6, y = .04 + R() * .13, c = g[R() * 3 | 0]; for (let j = 0; j < 3; j++) { const a = j * 2.094 + i, r = .052 + R() * .02, m = v(x, y, z, mixc(c, [255, 255, 255], .12)); const p = [-.75, 0, .75].map((d, w) => v(x + Math.cos(a + d) * r * (w === 1 ? 1.15 : 1), y + .012, z + Math.sin(a + d) * r * (w === 1 ? 1.15 : 1), c)); tri(m, p[0], p[1]); tri(m, p[1], p[2]); } } }
  else { for (let i = 0; i < (dry ? 15 : 19); i++) blade((R() - .5) * .52, (R() - .5) * .52, (dry ? .30 : .20) + R() * (dry ? .40 : .30), .011 + R() * .008, R() * 6.283, .04 + R() * .17); }
  const F = [null, ['#8a6fc4', '#a38ad6', '#7558ae'], ['#fbfaf2', '#f4f0e2'], ['#dc5f62', '#e67e80', '#c9454e'], null, ['#efc93f', '#f3d45c', '#e8b4d0'], null][k];
  if (F) for (let i = 0; i < 5; i++) { const x = (R() - .5) * .46, z = (R() - .5) * .46, h = .30 + R() * .22, c = H(F[R() * F.length | 0]); blade(x, z, h + .02, .006, R() * 6, .01);
    if (k === 1) for (let j = 0; j < 9; j++) { const a = j * 2.4, y = h - .10 + j * .024, r = .026 - j * .0018, d = v(x, y + .03, z, mixc(c, [255, 255, 255], .2)), p = [-.6, .6].map(e => v(x + Math.cos(a + e) * r, y, z + Math.sin(a + e) * r, c, [Math.cos(a) * .7, .7, Math.sin(a) * .7])); tri(d, p[0], p[1]); tri(v(x, y - .012, z, c), p[0], p[1]); }
    else { const n = k === 2 ? 9 : 5, r = k === 2 ? .05 : .046, up = k === 3 ? .03 : .008, hub = H(k === 2 ? '#f0c63e' : k === 3 ? '#3a2430' : '#d9a52c'); for (let j = 0; j < n; j++) { const a = j / n * 6.283, w = 3.0 / n, m = v(x, h, z, c), p = [-w, 0, w].map((e, q) => v(x + Math.cos(a + e) * r * (q === 1 ? 1.12 : .92), h + up, z + Math.sin(a + e) * r * (q === 1 ? 1.12 : .92), q === 1 ? mixc(c, [255, 255, 255], .25) : c)); tri(m, p[0], p[1]); tri(m, p[1], p[2]); } const m = v(x, h + .022, z, mixc(hub, [255, 255, 255], .2)); const e = []; for (let j = 0; j < 6; j++) e.push(v(x + Math.cos(j * 1.047) * .017, h + .008, z + Math.sin(j * 1.047) * .017, hub)); for (let j = 0; j < 6; j++) tri(m, e[j], e[(j + 1) % 6]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(nor), 4, true)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(cl), 4, true)); g.setIndex(idx); g.computeBoundingSphere(); return g;
}
