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
let ver = 0; const FAM = [], TAG = [], KIN = []; // ver: goes up whenever any of these change, so the copy handed to the workers is made again
// KIN: colours of one mixture are drawn alike, so their flat faces can be joined
// marks colours as something the shader paints in its own way: 5 = carved stone, 6 = roof tiles
export const tagged = (ids, code) => { for (const i of ids) TAG[i] = code; ver++; return ids; };
// colours that are only there to bump into: something shaped is drawn in their place
const UNSEEN = []; let some = 0; export const unseen = id => { UNSEEN[id] = 1; some = 1; ver++; return id; };
export const mixTagged = (code, ...hex) => { tagged(hex.map(h => col(h)), code); return mix(...hex); };
export const mix = (...hex) => { const a = hex.map(h => col(h)), m = [0, 1, 2].map(k => a.reduce((t, i) => t + PAL[i][k], 0) / a.length); const F0 = [...m, 0]; for (const i of a) if (!FAM[i]) { ver++; FAM[i] = PAL[i][3] === 255 ? (F0[3] = 255, F0) : [...m, PAL[i][3]]; if (FAM[i] === F0) KIN[i] = F0.id ||= i; } return r => a[(r * a.length) | 0]; };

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
    const o = new Vox(Math.ceil(this.nx / f), Math.ceil(this.ny / f), Math.ceil(this.nz / f)); o.d = skin.shrink(this.d, this.nx, this.ny, this.nz, f, kitNow());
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
// A model may bring its own shape (see shape.js): then the grid is only used for walking and bumping into, and the shape is what you see.
// Wood remembers which way it runs: alpha 255 up, 254 along x, 253 along z. 252 is plain (cloth, fur, paint), 251 metal, 250 carved stone, 249 roof tiles; 1 and 2 are fire and coloured light, which shine by day as well.
// The work itself is self-contained because a copy also runs inside a Web Worker. It takes a padded grid of colour ids and gives back plain arrays.
export function makeSkin() {
  // loose leaves standing off a crown, so its outline is not a hard edge
  const leafy = (g, share) => {
    const P = g.pos, N = g.nor, L = g.col, n = P.length / 3, p = [], m = [], c = [], id = []; let q = 77; const R = () => { q = Math.imul(q ^ q >>> 15, q | 1); q ^= q + Math.imul(q ^ q >>> 7, q | 61); return ((q ^ q >>> 14) >>> 0) / 4294967296; };
    for (let v = 0; v < n; v += 4) { if (L[v * 4 + 1] < Math.max(L[v * 4], L[v * 4 + 2]) * 1.06 || R() > share) continue; const x = (P[v * 3] + P[v * 3 + 6]) / 2, y = (P[v * 3 + 1] + P[v * 3 + 7]) / 2, z = (P[v * 3 + 2] + P[v * 3 + 8]) / 2, a = N[v * 4] / 127, b = N[v * 4 + 1] / 127, d = N[v * 4 + 2] / 127, k = .13 + R() * .13, t = .82 + R() * .42;
      let ux = R() - .5, uy = R() - .7, uz = R() - .5; ux += a * .8; uy += b * .5; uz += d * .8; const l = Math.hypot(ux, uy, uz) || 1; ux /= l; uy /= l; uz /= l; let wx = uy * d - uz * b, wy = uz * a - ux * d, wz = ux * b - uy * a; const e = Math.hypot(wx, wy, wz) || 1; wx /= e; wy /= e; wz /= e;
      const o = n + p.length / 3, w = k * .42; for (const [f, s] of [[-.15, 0], [.5, -1], [1.25, 0], [.5, 1]]) { p.push(x + ux * k * f + wx * w * s, y + uy * k * f + wy * w * s, z + uz * k * f + wz * w * s); m.push(N[v * 4], N[v * 4 + 1], N[v * 4 + 2], 0); for (let i = 0; i < 3; i++) c.push(Math.min(255, L[v * 4 + i] * t * (f > 1 ? 1.12 : 1))); c.push(255); } id.push(o, o + 1, o + 2, o, o + 2, o + 3, o, o + 2, o + 1, o, o + 3, o + 2); }
    const j = (a, b, T) => { const u = new T(a.length + b.length); u.set(a); u.set(b, a.length); return u; }; return { pos: j(P, p, Float32Array), nor: j(N, m, Int8Array), col: j(L, c, Uint8Array), idx: j(g.idx, id, Uint32Array) };
  };
  // half (or less) resolution copy: each group of blocks becomes its commonest colour, and lights count for more
  const shrink = (D, NX, NY, NZ, f, { pal, un }) => {
    const ox = Math.ceil(NX / f), oy = Math.ceil(NY / f), oz = Math.ceil(NZ / f), o = new Uint16Array(ox * oy * oz), n = new Uint16Array(Math.max(4096, pal.length >> 2)), seen = new Uint16Array(f * f * f);
    for (let y = 0, i = 0; y < oy; y++) for (let z = 0; z < oz; z++) for (let x = 0; x < ox; x++, i++) {
      const xe = Math.min(NX, x * f + f), ye = Math.min(NY, y * f + f), ze = Math.min(NZ, z * f + f); let tot = 0, best = 0, bc = 0, ns = 0;
      for (let b = y * f; b < ye; b++) for (let c = z * f; c < ze; c++) for (let k = (b * NZ + c) * NX + x * f, e = k - x * f + xe; k < e; k++) { const v = D[k]; if (v && !(un && un[v])) { if (!n[v]) seen[ns++] = v; n[v]++; tot++; } }
      for (let q = 0; q < ns; q++) { const v = seen[q], s = n[v] * (pal[v * 4 + 3] < 200 ? 4 : 1); if (s > best) { best = s; bc = v; } n[v] = 0; }
      if (tot * 3 >= f * f * f) o[i] = bc;
    }
    return o;
  };
  // cut the part to be made out of a grid, with a border around it
  const plan = (D, NX, NY, NZ, size, origin, tile, flat, v, kit, leaves) => {
    const P = tile ? 7 : 1, [tx, tz, ex, ez] = tile || [0, 0, NX, NZ], X = ex - tx + 2 * P, Z = ez - tz + 2 * P, Y = NY + 2, d = new Uint16Array(X * Z * Y), xa = Math.max(0, tx - P), xb = Math.min(NX, ex + P);
    for (let y = 0; y < NY; y++) for (let z = Math.max(0, tz - P); z < Math.min(NZ, ez + P); z++) { const o = (y * NZ + z) * NX; d.set(D.subarray(o + xa, o + xb), ((y + 1) * Z + z - tz + P) * X + P + xa - tx); }
    return { d, X, Y, Z, P, tx, tz, size, origin, flat, v, kit, leaves };
  };
  // job: d padded ids, X Y Z its size, P the padding, size, origin, flat (1 no corner shading, 2 square blocks as they stand, for far away), v the bevel, leaves,
  // kit what is known of each colour id: pal (r g b a), kin (whose flat faces it joins), tag (painted its own way), wood, un (never drawn)
  const work = ({ d, X, Y, Z, P, tx, tz, size, origin, flat, v: bevel, kit, leaves }) => {
    const { pal, kin, tag, wood, un } = kit; if (un) for (let k = 0; k < d.length; k++) if (un[d[k]]) d[k] = 0;
    const XZ = X * Z, LX = X + 1, LZ = Z + 1, LY = LX * LZ, st = [1, XZ, X], ls = [1, LY, LX], vid = new Int32Array(LY * (Y + 1)).fill(-1);
    // what kind of colour each id is: 1 woody, 2 green
    const tone = new Uint8Array(pal.length >> 2); for (let i = 0; i < tone.length; i++) { const a = pal[i * 4], b = pal[i * 4 + 1], c = pal[i * 4 + 2]; tone[i] = (a > b && b > c && c < b * .78 && b > a * .63 && a < 168 && a - c > a * .28 ? 1 : 0) | (b > Math.max(a, c) * 1.05 ? 2 : 0); }
    const big = (a, n) => { const b = new a.constructor(n); b.set(a); return b; };
    let qc = 16384, nq = 0, qv = new Int32Array(qc * 4), qi = new Uint32Array(qc), qd = new Uint8Array(qc), vc = 16384, nv = 0, lat = new Int32Array(vc), fm = new Uint8Array(vc);
    for (let y = 1; y < Y - 1; y++) for (let z = 1; z < Z - 1; z++) { let k = (y * Z + z) * X + 1; const l0 = (y * LZ + z) * LX; for (let x = 1; x < X - 1; x++, k++) { if (!d[k]) continue;
      const open = (d[k - 1] ? 0 : 1) | (d[k + 1] ? 0 : 2) | (d[k - XZ] || y === 1 ? 0 : 4) | (d[k + XZ] ? 0 : 8) | (d[k - X] ? 0 : 16) | (d[k + X] ? 0 : 32); if (!open) continue; const l = l0 + x;
      if (nq + 6 > qc) { qc *= 2; qv = big(qv, qc * 4); qi = big(qi, qc); qd = big(qd, qc); } if (nv + 8 > vc) { vc *= 2; lat = big(lat, vc); fm = big(fm, vc); }
      for (let q = 0; q < 6; q++) { if (!(open >> q & 1)) continue; const ax = q >> 1, u = ax === 0 ? LY : ax === 1 ? LX : 1, w = ax === 0 ? LX : ax === 1 ? 1 : LY, b = q & 1 ? l + (ax === 0 ? 1 : ax === 1 ? LY : LX) : l, e = nq * 4, m = 1 << q; let v;
        if ((v = vid[b]) < 0) { v = vid[b] = nv; lat[nv++] = b; } fm[v] |= m; qv[e] = v; if ((v = vid[b + u]) < 0) { v = vid[b + u] = nv; lat[nv++] = b + u; } fm[v] |= m; qv[e + 1] = v; if ((v = vid[b + u + w]) < 0) { v = vid[b + u + w] = nv; lat[nv++] = b + u + w; } fm[v] |= m; qv[e + 2] = v; if ((v = vid[b + w]) < 0) { v = vid[b + w] = nv; lat[nv++] = b + w; } fm[v] |= m; qv[e + 3] = v; qi[nq] = k; qd[nq++] = q; } } }
    const plain = flat === 2, lim = new Float32Array(nv), kind = new Uint8Array(nv), one = new Uint8Array(nv), hard = Math.min(.5, bevel / size), loose = size > .9 ? .85 : .5, vl = vid.length; for (let v = 0; v < nv; v++) { const m = fm[v]; one[v] = (m & (m - 1)) === 0 ? 1 : 0; } // 0 still, 1 straight corner, 2 free
    if (!plain) for (let v = 0; v < nv; v++) { if (one[v]) continue; const l = lat[v]; let axes = 0; for (let a = 0; a < 3; a++) { const s = ls[a]; for (let g = 0; g < 2; g++) { let o = l, n = 0; for (; n < 3; n++) { o += g ? -s : s; if (o < 0 || o >= vl) break; const w = vid[o]; if (w < 0 || !one[w]) break; } if (n === 3) { axes++; break; } } } if (axes < 2) { kind[v] = 2; lim[v] = loose; } else { kind[v] = 1; lim[v] = hard; } }
    if (!plain) for (let pass = 0; pass < 3; pass++) { const was = kind.slice(); for (let e = 0; e < nq * 4; e += 4) { const a = qv[e], b = qv[e + 1], g = qv[e + 2], h = qv[e + 3]; if (was[a] !== 2 && was[b] !== 2 && was[g] !== 2 && was[h] !== 2 || kind[a] && kind[b] && kind[g] && kind[h]) continue; for (let c = 0; c < 4; c++) { const v = qv[e + c]; if (!kind[v]) { kind[v] = 2; lim[v] = pass > 1 ? .3 : loose; } } } }
    // slim parts keep most of their width
    for (let q = 0; q < nq; q++) { const k = qi[q], a = qd[q] >> 1; if (qd[q] & 1 && !d[k - st[a]]) { const y = k / XZ | 0, z = (k - y * XZ) / X | 0, x = k - (y * Z + z) * X, l = (y * LZ + z) * LX + x; for (let c = 0; c < 8; c++) { const v = vid[l + (c & 1) + (c >> 1 & 1) * LY + (c >> 2) * LX]; if (v >= 0 && lim[v] > .2) lim[v] = .2; } } }
    const p = new Float32Array(nv * 3), home = new Float32Array(nv * 3), nm = new Float32Array(nv * 3);
    for (let v = 0; v < nv; v++) { const l = lat[v], y = l / LY | 0, r = l - y * LY, z = r / LX | 0; home[v * 3] = p[v * 3] = r - z * LX; home[v * 3 + 1] = p[v * 3 + 1] = y; home[v * 3 + 2] = p[v * 3 + 2] = z; }
    { // only points that may move are visited, each with a list of its neighbours made once
      const at = new Int32Array(nv + 1), mv = new Int32Array(nv); let nm2 = 0, t = 0; for (let e = 0; e < nq * 4; e++) { const v = qv[e]; if (kind[v]) at[v] += 2; } for (let v = 0; v < nv; v++) { const c = at[v]; at[v] = t; t += c; if (c) mv[nm2++] = v; } at[nv] = t;
      const nb = new Int32Array(t), put = at.slice(), sm = new Float64Array(nm2 * 3), fr = Math.fround; for (let e = 0; e < nq * 4; e += 4) for (let c = 0; c < 4; c++) { const v = qv[e + c]; if (!kind[v]) continue; const o = put[v]; nb[o] = qv[e + ((c + 1) & 3)] * 3; nb[o + 1] = qv[e + ((c + 3) & 3)] * 3; put[v] = o + 2; }
      for (let it = size > .9 ? 16 : 9; it--;) {
        for (let i = 0, j = 0; i < nm2; i++, j += 3) { const v = mv[i], e = at[v + 1]; let x = 0, y = 0, z = 0; for (let o = at[v]; o < e; o += 2) { const a = nb[o], b = nb[o + 1]; x = fr(x + (p[a] + p[b])); y = fr(y + (p[a + 1] + p[b + 1])); z = fr(z + (p[a + 2] + p[b + 2])); } sm[j] = x; sm[j + 1] = y; sm[j + 2] = z; }
        for (let i = 0, j = 0; i < nm2; i++, j += 3) { const v = mv[i], o = v * 3, n = at[v + 1] - at[v], m = lim[v]; let h = home[o], q = p[o], t = q + (sm[j] / n - q) * .6; p[o] = t < h - m ? h - m : t > h + m ? h + m : t; h = home[o + 2]; q = p[o + 2]; t = q + (sm[j + 2] / n - q) * .6; p[o + 2] = t < h - m ? h - m : t > h + m ? h + m : t; h = home[o + 1]; if (h === 1) continue; q = p[o + 1]; t = q + (sm[j + 1] / n - q) * .6; p[o + 1] = t < h - m ? h - m : t > h + m ? h + m : t; } } }
    // normals, how enclosed each point is, and its mean colour
    const cs = new Float32Array(nv * 4), al = new Float32Array(nv * 4), cg = new Uint8Array(nv), soft = size > .8 && size < 1.2, ga = new Float32Array(soft ? nv : 0), sol = new Uint8Array(nv);
    for (let q = 0; q < nq; q++) { const e = q * 4, a = qv[e] * 3, b = qv[e + 1] * 3, c = qv[e + 2] * 3, f = qv[e + 3] * 3, k = qd[q] & 1 ? 1 : -1, ux = p[c] - p[a], uy = p[c + 1] - p[a + 1], uz = p[c + 2] - p[a + 2], wx = p[f] - p[b], wy = p[f + 1] - p[b + 1], wz = p[f + 2] - p[b + 2], x = (uy * wz - uz * wy) * k, y = (uz * wx - ux * wz) * k, z = (ux * wy - uy * wx) * k, id = d[qi[q]], C0 = pal[id * 4], C1 = pal[id * 4 + 1], C2 = pal[id * 4 + 2], C3 = pal[id * 4 + 3], tn = tone[id], lit = !soft && C3 < 200 || tn & 1, gb = tn & 2 ? 1 : 2;
      for (let i = 0; i < 4; i++) { const v = qv[e + i], o = v * 3, w = v * 4; nm[o] += x; nm[o + 1] += y; nm[o + 2] += z; if (C3 >= 200) { al[w] += C0; al[w + 1] += C1; al[w + 2] += C2; al[w + 3]++; cg[v] |= gb; } if (!lit) { cs[w] += C0; cs[w + 1] += C1; cs[w + 2] += C2; cs[w + 3]++; if (soft) ga[v] += C3; } } }
    for (let v = 0; v < nv; v++) { const o = v * 3, L = Math.hypot(nm[o], nm[o + 1], nm[o + 2]); if (L < .02) { nm[o] = nm[o + 2] = 0; nm[o + 1] = 1; } else { nm[o] /= L; nm[o + 1] /= L; nm[o + 2] /= L; } const k = cs[v * 4 + 3]; if (k) { if (soft) ga[v] /= k; cs[v * 4] /= k; cs[v * 4 + 1] /= k; cs[v * 4 + 2] /= k; } if (one[v] || flat) { sol[v] = 4; continue; } const l = lat[v], y = l / LY | 0, r = l - y * LY, z = r / LX | 0, x = r - z * LX; let c = 0; for (let i = 0; i < 8; i++) { const a = x - (i & 1), b = y - (i >> 1 & 1), e = z - (i >> 2); if (a >= 0 && b >= 0 && e >= 0 && a < X && b < Y && e < Z && d[(b * Z + e) * X + a]) c++; } sol[v] = y === 1 && c < 4 ? 4 : c; }
    const ao = new Float32Array(nv); for (let v = 0; v < nv; v++) ao[v] = sol[v] > 4 ? 1 - (sol[v] - 4) * .125 : 1 + (4 - sol[v]) * .03;
    if (!flat) { const an = new Float32Array(nv), ac = new Uint8Array(nv); for (let it = 0; it < 3; it++) { an.fill(0); ac.fill(0); for (let e = 0; e < nq * 4; e += 4) for (let c = 0; c < 4; c++) { const v = qv[e + c]; if (kind[v] !== 2) continue; an[v] += ao[qv[e + ((c + 1) & 3)]] + ao[qv[e + ((c + 3) & 3)]]; ac[v] += 2; } for (let v = 0; v < nv; v++) if (ac[v]) ao[v] += (an[v] / ac[v] - ao[v]) * .7; } } // on rounded skin the shade in the hollows runs out softly
    const run = (k, s) => { let n = 1; for (let i = k + s; n < 12 && i >= 0 && i < d.length && wood[d[i]]; i += s) n++; for (let i = k - s; n < 12 && i >= 0 && wood[d[i]]; i -= s) n++; return n; };
    const lie = (k, ax) => { const id = d[k]; if (tag[id]) return tag[id]; if (!wood[id]) return 0; if (ax === 1) return run(k, X) > run(k, 1) * 1.3 ? 2 : 0; const h = run(k, st[2 - ax]), v = run(k, XZ); return v <= 5 && h > v * 1.4 ? (ax === 0 ? 2 : 1) : 0; };
    let cap = 16384, ne = 0, ni = 0, pos = new Float32Array(cap * 3), nor = new Int8Array(cap * 4), cl = new Uint8Array(cap * 4), idx = new Uint32Array(cap * 2);
    const room = () => { if (ne + 4 > cap) { cap *= 2; pos = big(pos, cap * 3); nor = big(nor, cap * 4); cl = big(cl, cap * 4); idx = big(idx, cap * 2); } }, ox = origin[0] - tx + P, oy = origin[1] + 1, oz = origin[2] - tz + P;
    const quad = up => { const b = ne - 4; idx[ni++] = b; idx[ni++] = up ? b + 1 : b + 2; idx[ni++] = up ? b + 2 : b + 1; idx[ni++] = b; idx[ni++] = up ? b + 2 : b + 3; idx[ni++] = up ? b + 3 : b + 2; };
    const still = new Map(), sh = [[1, 2], [2, 0], [0, 1]], dm = [X, Y, Z];
    for (let q = 0; q < nq; q++) {
      const k = qi[q], y = k / XZ | 0, z = (k - y * XZ) / X | 0, x = k - (y * Z + z) * X; if (x < P || z < P || x >= X - P || z >= Z - P) continue;
      const e = q * 4, id = d[k], C0 = pal[id * 4], C1 = pal[id * 4 + 1], C2 = pal[id * 4 + 2], C3 = pal[id * 4 + 3], lit = C3 < 200 && !soft, own = lit || (tone[id] & 1) === 1; let calm = true;
      if (!plain) for (let i = 0; i < 4 && calm; i++) { const v = qv[e + i]; if (kind[v] || sol[v] !== 4) calm = false; else if (!lit && cg[v] === 3) calm = false; else if (!own) { const o = v * 4; if (Math.abs(cs[o] - C0) + Math.abs(cs[o + 1] - C1) + Math.abs(cs[o + 2] - C2) > .5 || soft && Math.abs(ga[v] - C3) > .5) calm = false; } }
      if (calm) { const ax = qd[q] >> 1, w = ax === 0 ? x : ax === 1 ? y : z, i = ax === 0 ? y : ax === 1 ? z : x, j = ax === 0 ? z : ax === 1 ? x : y, key = (qd[q] + 6 * lie(k, ax)) * 8192 + w, [a, b] = sh[ax]; let g = still.get(key); if (!g) still.set(key, g = new Uint16Array(dm[a] * dm[b])); g[j * dm[a] + i] = kin[id]; continue; }
      const way = lie(k, qd[q] >> 1); room(); const near = tone[id] & 2 ? 90 : soft ? 300 : 62;
      for (let i = 0; i < 4; i++) { const v = qv[e + i], o = v * 3, w = v * 4, t = ne * 4, r = ne * 3, f = lit ? 1 : ao[v]; pos[r] = (p[o] - ox) * size; pos[r + 1] = (p[o + 1] - oy) * size; pos[r + 2] = (p[o + 2] - oz) * size; nor[t] = nm[o] * 127; nor[t + 1] = nm[o + 1] * 127; nor[t + 2] = nm[o + 2] * 127;
        let A = C0, B = C1, D = C2; if (!lit && cg[v] === 3) { const k = al[w + 3]; A = al[w] / k; B = al[w + 1] / k; D = al[w + 2] / k; } else if (!own && cs[w + 3]) { const a = cs[w], b = cs[w + 1], c = cs[w + 2]; if (Math.sqrt((a - A) * (a - A) + (b - B) * (b - B) + (c - D) * (c - D)) < (b > Math.max(a, c) * 1.03 ? 90 : near)) { A = a; B = b; D = c; } }
        cl[t] = Math.min(255, A * f); cl[t + 1] = Math.min(255, B * f); cl[t + 2] = Math.min(255, D * f); cl[t + 3] = way < 3 && soft && cs[w + 3] ? ga[v] : C3 - way; ne++; }
      quad(qd[q] & 1);
    }
    const r = [0, 0, 0];
    for (const [key, g] of still) { const q6 = key / 8192 | 0, way = q6 / 6 | 0, q = q6 % 6, ax = q >> 1, up = q & 1, s0 = key % 8192 + up, [a, b] = sh[ax], U = dm[a], W = dm[b];
      for (let j = 0; j < W; j++) for (let i = 0; i < U;) { const m = g[j * U + i]; if (!m) { i++; continue; } let w = 1, h = 1; while (i + w < U && g[j * U + i + w] === m) w++; grow: while (j + h < W) { for (let e = 0; e < w; e++) if (g[(j + h) * U + i + e] !== m) break grow; h++; }
        room(); for (let c = 0; c < 4; c++) { r[ax] = s0; r[a] = i + (c === 1 || c === 2 ? w : 0); r[b] = j + (c > 1 ? h : 0); const t = ne * 4; pos[ne * 3] = (r[0] - ox) * size; pos[ne * 3 + 1] = (r[1] - oy) * size; pos[ne * 3 + 2] = (r[2] - oz) * size; nor[t + ax] = up ? 127 : -127; cl[t] = pal[m * 4]; cl[t + 1] = pal[m * 4 + 1]; cl[t + 2] = pal[m * 4 + 2]; cl[t + 3] = pal[m * 4 + 3] - way; ne++; }
        quad(up); for (let e = 0; e < h; e++) g.fill(0, (j + e) * U + i, (j + e) * U + i + w); i += w; } }
    let o = { pos: pos.slice(0, ne * 3), nor: nor.slice(0, ne * 4), col: cl.slice(0, ne * 4), idx: ne > 65535 ? idx.slice(0, ni) : new Uint16Array(idx.subarray(0, ni)) }; if (leaves) o = leafy(o, leaves);
    // the ball around it, worked out as three.js does
    const A = o.pos; let a0 = Infinity, a1 = Infinity, a2 = Infinity, b0 = -Infinity, b1 = -Infinity, b2 = -Infinity, far = 0; for (let i = 0; i < A.length; i += 3) { const x = A[i], y = A[i + 1], z = A[i + 2]; if (x < a0) a0 = x; if (x > b0) b0 = x; if (y < a1) a1 = y; if (y > b1) b1 = y; if (z < a2) a2 = z; if (z > b2) b2 = z; }
    const c = A.length ? [(a0 + b0) * .5, (a1 + b1) * .5, (a2 + b2) * .5] : [0, 0, 0]; for (let i = 0; i < A.length; i += 3) { const x = c[0] - A[i], y = c[1] - A[i + 1], z = c[2] - A[i + 2], q = x * x + y * y + z * z; if (q > far) far = q; } o.ball = [...c, Math.sqrt(far)]; return o;
  };
  // a job may still be a whole grid that has to be made coarser first
  const run = j => work(j.f ? plan(shrink(j.d, j.nx, j.ny, j.nz, j.f, j.kit), Math.ceil(j.nx / j.f), Math.ceil(j.ny / j.f), Math.ceil(j.nz / j.f), j.size * j.f, j.origin.map(o => o / j.f), null, false, j.v, j.kit, 0) : j);
  return { run, plan, shrink, leafy };
}
const skin = makeSkin();
// what is known of the colours at this moment, one row per id
let kitA = null, kitV = -1; const kitNow = () => {
  if (kitA && kitV === ver && kitA.kin.length === PAL.length) return kitA; const n = PAL.length, pal = new Float64Array(n * 4), kin = new Uint16Array(n), tag = new Uint8Array(n), wood = new Uint8Array(n), un = some ? new Uint8Array(n) : null; kitV = ver;
  for (let i = 0; i < n; i++) { const C = FAM[i] || PAL[i]; pal.set(C, i * 4); kin[i] = KIN[i] || i; tag[i] = TAG[i] || 0; wood[i] = i && !tag[i] && PAL[i][3] === 255 && isWood(C) ? 1 : 0; if (un && UNSEEN[i]) un[i] = 1; } return (kitA = { pal, kin, tag, wood, un });
};
const mid = vx => [vx.nx / 2, 0, vx.nz / 2];
const plan = (vx, size, origin = mid(vx), tile = null, flat = false, leaves = 0) => skin.plan(vx.d, vx.nx, vx.ny, vx.nz, size, origin, tile, flat, BEVEL.v, kitNow(), leaves);
const whole = (vx, size, origin = mid(vx), f = 1) => ({ d: vx.d.slice(), nx: vx.nx, ny: vx.ny, nz: vx.nz, f, size, origin, v: BEVEL.v, kit: kitNow() });
const fill = (g, o) => {
  g.setAttribute('position', new THREE.BufferAttribute(o.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(o.nor, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(o.col, 4, true));
  g.setIndex(new THREE.BufferAttribute(o.idx, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(o.ball[0], o.ball[1], o.ball[2]), o.ball[3]); return g;
};
const plainOf = g => ({ pos: g.attributes.position.array, nor: g.attributes.normal.array, col: g.attributes.color.array, idx: g.index.array }), leafed = (g, n) => { const h = fill(g, { ...skin.leafy(plainOf(g), n), ball: [0, 0, 0, 0] }); h.computeBoundingSphere(); return h; };
const loOf = flat => (flat === 2 ? 2 : flat ? 1 : 0);
export const mesh = (vx, size, origin = mid(vx), tile = null, flat = false, leaves = 0) => {
  if (vx.shape && !tile) { const g = vx.shape(size, origin, vx.lo || loOf(flat), vx.f || 1); return leaves ? leafed(g, leaves) : g; }
  return fill(new THREE.BufferGeometry(), skin.run(plan(vx, size, origin, tile, flat, leaves)));
};
// The same, worked out beside the game: gives back an empty shape at once, and fills it in when the work is done (g.ready). Without workers it is made on the spot.
const crew = { all: [], jobs: new Map(), wait: [], n: 0, most: 0 };
export const setCrew = n => { if (crew.lost) n = 0; crew.most = n; while (crew.all.length > n) { const w = crew.all.find(w => !w.load); if (!w) break; w.terminate(); crew.all.splice(crew.all.indexOf(w), 1); } };
const done = (j, o) => { fill(j.g, o); j.ok(j.g); };
const hire = () => {
  try {
    const w = new Worker(crew.url ||= URL.createObjectURL(new Blob([`const skin=(${makeSkin.toString()})();onmessage=e=>{const [k,j]=e.data,o=skin.run(j);postMessage([k,o],[o.pos.buffer,o.nor.buffer,o.col.buffer,o.idx.buffer])}`], { type: 'text/javascript' }))); w.load = 0;
    w.onmessage = e => { const [k, o] = e.data, j = crew.jobs.get(k); w.load--; w.still = 0; crew.jobs.delete(k); if (j) done(j, o); next(); };
    w.onerror = e => { e?.preventDefault?.(); crew.lost = true; crew.most = 0; crew.all.splice(crew.all.indexOf(w), 1); w.terminate(); for (const [k, j] of crew.jobs) if (j.w === w) { crew.jobs.delete(k); done(j, skin.run(j.make())); } next(); };
    w.still = 0; crew.all.push(w); crew.watch ||= setInterval(() => { for (const w of [...crew.all]) if (w.load && ++w.still > 9) w.onerror(); }, 3000); return w; // one that has gone quiet for half a minute with work in hand is given up on
  } catch { crew.lost = true; crew.most = 0; return null; }
};
const next = () => {
  while (crew.wait.length) {
    const w = crew.all.find(w => !w.load) || (crew.all.length < crew.most ? hire() : crew.all.find(w => w.load < 2)); if (!w && crew.most) return;
    const j = crew.wait.shift(), t = j.make(); if (!w) { done(j, skin.run(t)); continue; }
    const k = ++crew.n; j.w = w; crew.jobs.set(k, j); w.load++; w.postMessage([k, t], [t.d.buffer]);
  }
  if (crew.all.length > crew.most) setCrew(crew.most);
};
const due = new Set(), later = (make, idle = false) => { const j = { g: new THREE.BufferGeometry(), make, idle }; const r = j.g.ready = new Promise(ok => { j.ok = ok; }); if (!idle) { due.add(r); r.then(() => due.delete(r)); } let i = crew.wait.length; if (!idle) while (i && crew.wait[i - 1].idle) i--; crew.wait.splice(i, 0, j); next(); return j.g; }; // idle: after everything else
export const shaped = async () => { while (due.size) await Promise.all(due); }; // every shape asked for so far is ready, apart from the idle ones
// A model with its own shape cannot leave this page (its builder is a function), so that part is made here at once; the blocks below it still go to a worker.
const take = (g, h) => { for (const k in h.attributes) g.setAttribute(k, h.attributes[k]); g.setIndex(h.index); if (!h.boundingSphere) h.computeBoundingSphere(); g.boundingSphere = h.boundingSphere; return g; };
const shapeLater = (s, size, origin, lo, f, leaves, idle) => {
  const g = new THREE.BufferGeometry(); let ok; const r = g.ready = new Promise(q => { ok = q; }); if (!idle) { due.add(r); r.then(() => due.delete(r)); }
  if (!s.parts) { take(g, s(size, origin, lo, f)); ok(g); return g; } const p = s.parts(size, origin, lo, f), end = h => { take(g, h); if (leaves) leafed(g, leaves); ok(g); };
  if (!p.u) { end(p.g); return g; } const b = p.f > 1 ? later(() => whole(p.u, p.size, p.origin, p.f), idle) : meshLater(p.u, p.size, p.origin, null, false, 0, idle); b.ready.then(() => end(p.g ? s.join(b, p.g) : b)); return g;
};
export const meshLater = (vx, size, origin = mid(vx), tile = null, flat = false, leaves = 0, idle = false) => { if (vx.shape && !tile) return shapeLater(vx.shape, size, origin, vx.lo || loOf(flat), vx.f || 1, leaves, idle); const kit = kitNow(); return later(() => Object.assign(plan(vx, size, origin, tile, flat, leaves), { kit }), idle); };
// several finished shapes set down in one: [{ g, x, y, z, a (turn about the upright) }]. The parts are let go of.
export const gather = list => {
  let v = 0, n = 0; for (const { g } of list) { v += g.attributes.position.count; n += g.index.count; } const pos = new Float32Array(v * 3), nor = new Int8Array(v * 4), col = new Uint8Array(v * 4), idx = v > 65535 ? new Uint32Array(n) : new Uint16Array(n); let o = 0, e = 0;
  for (const { g, x, y, z, a } of list) { const P = g.attributes.position.array, N = g.attributes.normal.array, I = g.index.array, c = Math.cos(a), s = Math.sin(a), k = P.length / 3; for (let i = 0; i < k; i++) { const p = i * 3, q = i * 4, w = o + i; pos[w * 3] = P[p] * c + P[p + 2] * s + x; pos[w * 3 + 1] = P[p + 1] + y; pos[w * 3 + 2] = P[p + 2] * c - P[p] * s + z; nor[w * 4] = Math.round(N[q] * c + N[q + 2] * s); nor[w * 4 + 1] = N[q + 1]; nor[w * 4 + 2] = Math.round(N[q + 2] * c - N[q] * s); } col.set(g.attributes.color.array, o * 4); for (let i = 0; i < I.length; i++) idx[e + i] = I[i] + o; o += k; e += I.length; g.dispose(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(col, 4, true)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere(); return g;
};
// meshes of one model at several resolutions; 0 means full shape without corner shading,
// for slim things (posts, fences, masts) that would vanish if their blocks were merged; -1 is that shape in square blocks, for far away
export const lods = (vx, size, factors, origin = mid(vx), wear = .2, leaves = 0) => factors.map(f => f < 1 ? mesh(vx, size, origin, null, f ? 2 : 1) : f === 1 ? mesh(vx, size, origin, null, false, leaves) : mesh(vx.shrink(f), size * f, origin.map(o => o / f)));
// lazy: the closest one may come last, after the game has opened
export const lodsLater = (vx, size, factors, origin = mid(vx), leaves = 0, lazy = false) => { const kit = kitNow(); return factors.map(f => f < 1 ? meshLater(vx, size, origin, null, f ? 2 : 1) : f === 1 ? meshLater(vx, size, origin, null, false, leaves, lazy) : vx.shape || vx.far ? shapeLater(vx.shape || vx.far, size, origin, f > 4 ? 3 : f > 2 ? 2 : 1, f, 0, false) : later(() => Object.assign(whole(vx, size, origin, f), { kit }))); };

// Shared material: every face shows a finer grain of blocks with worn edges and slight colour changes.
export const clock = { value: 0 }, shared = {}; // sky.js fills in shared: light, air and weather
export const near = { value: new THREE.Vector4(0, 0, 1e6, 0) }; // player x, z and how far undergrowth reaches
// fade: instances carry aF. 0 = solid, f = show that share of the pixels, -f = show the rest.
export function blockMaterial({ grain = 0.25, world = false, sway = 0, flap = false, glow = 3.2, soft = 1, fade = false, grow = false, uF = null, foot = 0, worn = 1, moss = 1, cob = 0, pale = 0, both = false } = {}) {
  const CB = cob || (grain >= .5 ? .52 : grain <= .13 ? .17 : .27);
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: both ? THREE.DoubleSide : THREE.FrontSide }); // both: thin blades seen from either side, lit the same on each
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
          vec2 N1 = p2 / ${(grain * 5).toFixed(3)}; float nw = length(fwidth(N1)), fn = 1. - smoothstep(.25, 1.1, nw * 2.2), v = 1.; // each layer of grain is only worked out while it is large enough to be seen
          if (nw < 4.) v += ((cd > 2.5 ? n3(vLP / ${(grain * 5).toFixed(3)}) : cn(N1)) - .5) * .15 * (1. - smoothstep(2., 4., nw)) * (1. - lit); if (fn > 0.) v += ((cd > 2.5 ? n3(vLP / ${(grain * 1.6).toFixed(3)} + 7.) : cn(N1 * 3.1 + 7.)) - .5) * .11 * fn * (1. - lit);
          if (fn > 0. && cd < 2.5) bmp = (vec2(cn(N1 * 2.3 + 3.), cn(N1 * 2.3 + 19.)) - .5) * .22 * fn * (1. - lit) * ${worn ? '1.' : '.4'} * step(cd, 2.5);
          if (wood > .02) { vec3 A = cd < .5 ? vec3(0., 1., 0.) : cd < 1.5 ? vec3(1., 0., 0.) : vec3(0., 0., 1.); if (abs(dot(A, FN)) > .5) A = abs(FN.y) > .5 ? vec3(1., 0., 0.) : vec3(0., 1., 0.); vec2 g = vec2(dot(vLP, cross(abs(FN), A)), dot(vLP, A)); float fw = 1. - smoothstep(.3, 1.2, length(fwidth(g * 26.))); if (fw > 0.) { float a = cn(vec2(g.x * 26. + cn(g * 1.7) * 3., g.y * 1.6)), b = cn(vec2(g.x * 60., g.y * 3.)); v *= 1. + ((a - .5) * .42 + (b - .5) * .20) * wood * fw; { vec3 T = cross(abs(FN), A) * (a - .5) * .5 * wood * fw; bmp += vec2(dot(T, FN.yzx), dot(T, FN.zxy)); } } }
          ${world ? 'if (leaf > .02) { float pw = length(fwidth(p2)), a = pw < 3.6 ? (cn(p2 * 1.1) - .5) * (1. - smoothstep(1.8, 3.6, pw)) : 0., fl = 1. - smoothstep(.2, .9, pw * 5.5), b = fl > 0. ? cn(p2 * 5.5) : .5; v *= 1. + (a * .22 + (b - .5) * .30 * fl) * leaf; float f3 = 1. - smoothstep(.2, .9, pw * 21.); if (f3 > 0.) v *= 1. + (cn(p2 * 21.) - .5) * .34 * f3 * leaf; if (fl > 0.) bmp += (vec2(cn(p2 * 9.), cn(p2 * 9. + 30.)) - .5) * .55 * fl * leaf; }' : !sway ? 'if (leaf > .02) { float pw = length(fwidth(p2)), a = pw < 1.4 ? (cn(p2 * 3.) - .5) * (1. - smoothstep(.7, 1.4, pw)) : 0., fl = 1. - smoothstep(.2, .9, pw * 13.), b = fl > 0. ? cn(p2 * 13.) : .5; v *= 1. + (a * .30 + (b - .5) * .46 * fl) * leaf; if (fl > 0.) bmp += (vec2(cn(p2 * 17.), cn(p2 * 17. + 30.)) - .5) * .95 * fl * leaf; }' : `if (leaf > .02) { vec2 L2 = p2 / .22; float lw = length(fwidth(L2)), fl = 1. - smoothstep(.25, 1., lw), fm = 1. - smoothstep(4., 8., lw); float m = fm > 0. ? (cobble(L2 * .43 + 4., .95).w - .5) * fm : 0.; if (fl <= 0.) v *= 1. + m * .32 * leaf; else { vec4 k = cobble(L2, .95); v *= 1. + ((k.w - .5) * .55 * fl + m * .32 - (1. - smoothstep(.0, .22, k.z)) * .30 * fl) * leaf; bmp += (vec2(k.w, fract(k.w * 7.3)) - .5) * 1.5 * fl * leaf; diffuseColor.rgb *= mix(vec3(1.), mix(vec3(.90, 1., .92), vec3(1.10, 1.04, .80), fract(k.w * 3.7)), leaf * fl * .8); } }`}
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
        if (uIn < .5) { vec2 w = vFW.xz * .0042 + vec2(uT * .022, uT * .009); float s = smoothstep(.50, .70, cn(w) * .7 + cn(w * 2.3 + 5.) * .3); diffuseColor.rgb *= mix(vec3(1.), vec3(.60,.66,.80), s * (1. - lit) * (1. - uNight) * (1. - uIn)); diffuseColor.rgb *= 1. - uWet * (1. - uIn) * .30 * (1. - lit) * (.5 + .5 * abs(vLN.y)); } // cloud shadows crossing the valley
        #endif`)
      .replace('#include <normal_fragment_maps>', (both ? 'normal = normalize(vNormal);\n' : '') + '#include <normal_fragment_maps>\n        if (!(dot(normal, normal) > .2)) normal = vec3(0., 0., 1.); normal = normalize(normal + mat3(vTU, vTV, vTW) * (FN.yzx * bmp.x + FN.zxy * bmp.y + bmp3));')
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += pow(clamp(vColor.rgb, 0., 1.), vec3(2.2)) * lit * ${glow.toFixed(2)} * (.55 + .45 * uLamp) * mix(1., .07, warm * dayl) * (1. - warm * uDead * .97) * pane; if (cd > 3.5 && cd < 4.5) { vec3 h = normalize(vec3(-.35, .55, .75)); float s = max(dot(normal, h), 0.); totalEmissiveRadiance += diffuseColor.rgb * (pow(s, 22.) * 2.2 + pow(s, 5.) * .5) * (1. - uNight * .7); }${world ? '\n#ifdef USE_FOG\nif (pud > .01) { vec3 V = normalize(cameraPosition - vFW); float fr = pow(1. - clamp(V.y, 0., 1.), 2.6); totalEmissiveRadiance += mix(uMist, uAir, .40 + .5 * V.y) * pud * (.04 + .52 * fr) * (1. - .45 * uWet) * (.92 + .16 * cn(vFW.xz * 2.2 + uT * .15)); }\n#endif' : ''}`);
  };
  m.customProgramCacheKey = () => [grain, world, sway, flap, glow, soft, fade, grow, !!uF, foot, worn, moss, CB, pale, both].join();
  return m;
}

// Grass and flowers: tapered blades that bend over, lit like the ground they stand in. k as in models.js tuft()
export function blades(k, seed = 3) {
  let q = seed * 977 + k * 131; const R = () => { q = Math.imul(q ^ q >>> 15, q | 1); q ^= q + Math.imul(q ^ q >>> 7, q | 61); return ((q ^ q >>> 14) >>> 0) / 4294967296; }, pos = [], nor = [], cl = [], idx = [], H = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const v = (x, y, z, c, n = [0, 1, 0]) => { pos.push(x, y, z); nor.push(n[0] * 127, n[1] * 127, n[2] * 127, 0); cl.push(c[0], c[1], c[2], 255); return pos.length / 3 - 1; }, tri = (a, b, c) => idx.push(a, b, c), mixc = (a, b, t) => a.map((u, i) => u + (b[i] - u) * t);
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
