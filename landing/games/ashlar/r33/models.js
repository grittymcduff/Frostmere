// Everything built from small blocks: houses, trees, bridges, the castle, the ruins and the people.
import { castleShape, churchShape, townBridgeShape, greatBridgeShape } from './stonework.js';
import { S as SG } from './sights.js';
import * as THREE from 'three';
import { dress } from './shape.js';
import { T as TH, barrel as barrelM, crate as crateM } from './things.js';
import { mixTagged, unseen, Vox, col, mix, mesh } from './voxel.js';
import { arch } from './props.js';

export const rng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const STONE = mix('#8b8a86', '#7b7b7c', '#9a9890', '#6e6f73'), PALE = mix('#a9a69c', '#9d9a92', '#b4b0a4', '#94928d'), MOSS = mix('#5f8a38', '#4f7a30', '#6f9a40');
const TEAL = mix('#2f8a7c', '#27786d', '#38998a', '#226a62'), GOLD = col('#e8b440');
const TIMBER = col('#4d3524'), TIMBER2 = col('#5c4130'), WIN = col('#ffae48', 1), WINF = col('#3b2a1e');
const PLASTER = [mix('#e6d8b8', '#ddcda9'), mix('#d9c6a0', '#cfbb93'), mix('#efe6d2', '#e4d9c1'), mix('#c9b48e', '#d2bd98')], BRICK = mix('#9a6552', '#8b5746', '#a6725e', '#835044');
const mixT = (...h) => mixTagged(6, ...h);
const ROOF = [mixT('#4a5362', '#414a58', '#555f6f'), mixT('#93513e', '#824534', '#a05e49'), mixT('#59493d', '#4c3e34', '#66554a'), mixT('#3f5a68', '#365060', '#4a6876')];

export function house(seed, o = {}) {
  const r = rng(seed * 7919 + 13), P = 3, B = 6; // P: roof overhang, B: buried footing
  const w = o.w ?? 26 + (r() * 14 | 0), dp = o.d ?? 24 + (r() * 8 | 0), fl = o.floors ?? 1 + (r() * 2.4 | 0), fh = 11;
  const wallH = 3 + fl * fh, rh = Math.ceil(dp / 2) + P + 2, v = new Vox(w + P * 2 + 2, B + wallH + rh + 14, dp + P * 2 + 2);
  const x0 = P + 1, z0 = P + 1, x1 = x0 + w, z1 = z0 + dp, wall = o.brick ?? r() < 0.22 ? BRICK : PLASTER[(r() * 4) | 0], roof = ROOF[o.roof ?? [0, 3, 0, 1, 2, 0, 3, 0, 1, 3, 2, 0, 3, 0, 1, 2][seed % 16]];
  v.box(x0, 0, z0, x1, B + 3, z1, () => STONE(r()));
  for (let f = 0; f < fl; f++) {
    const y = B + 3 + f * fh, j = f ? 1 : 0, a = x0 - j, b = x1 + j, c = z0 - j, d = z1 + j;
    v.box(a, y, c, b, y + fh, d, (x, yy, z) => (f === 0 && r() < 0.1 ? STONE(r()) : wall(r())));
    if (wall !== BRICK) {
      const post = (x, z) => v.box(x, y, z, x + 1, y + fh, z + 1, TIMBER);
      for (const x of [a, b - 1]) for (const z of [c, d - 1]) post(x, z);
      const n = Math.max(2, Math.round(w / 9)); for (let i = 1; i < n; i++) { const x = Math.round(a + (b - a - 1) * i / n); post(x, c); post(x, d - 1); }
      const m = Math.max(2, Math.round(dp / 9)); for (let i = 1; i < m; i++) { const z = Math.round(c + (d - c - 1) * i / m); post(a, z); post(b - 1, z); }
      for (const yy of [y, y + fh - 1]) { v.box(a, yy, c, b, yy + 1, c + 1, TIMBER2); v.box(a, yy, d - 1, b, yy + 1, d, TIMBER2); v.box(a, yy, c, a + 1, yy + 1, d, TIMBER2); v.box(b - 1, yy, c, b, yy + 1, d, TIMBER2); }
      if (f) for (let i = 0; i < 8; i++) { v.set(a + 1 + i, y + 1 + i, d - 1, TIMBER); v.set(b - 2 - i, y + 1 + i, d - 1, TIMBER); }
    }
    const win = (x, z, side) => { // recessed, framed and lit
      const g = r() < 0.72 ? WIN : col('#54708a');
      if (side) { v.box(x, y + 3, z - 1, x + 1, y + 8, z + 4, WINF); v.box(x, y + 4, z, x + 1, y + 7, z + 3, (X, Y, Z) => (Z === z + 1 ? WINF : g)); }
      else { v.box(x - 1, y + 3, z, x + 4, y + 8, z + 1, WINF); v.box(x, y + 4, z, x + 3, y + 7, z + 1, (X) => (X === x + 1 ? WINF : g)); }
    };
    const k = Math.max(1, Math.floor((w - 6) / 9));
    for (let i = 0; i < k; i++) { const x = Math.round(a + 4 + i * (w - 6) / k); win(x, d - 1, 0); win(x, c, 0);
      if (r() < 0.5) { v.box(x - 1, y + 2, d, x + 4, y + 3, d + 1, TIMBER2); v.box(x - 1, y + 3, d, x + 4, y + 4, d + 1, () => (r() < 0.45 ? col('#d9455f') : r() < 0.5 ? col('#f0c23c') : MOSS(r()))); } }
    for (const z of [c + 6, d - 10]) { win(a, z, 1); win(b - 1, z, 1); }
  }
  const dx = Math.round((x0 + x1) / 2 - 2), dy = B + 1; // door, step, lamp
  v.box(dx - 1, dy, z1 - 1, dx + 5, dy + 10, z1 + 1, TIMBER); v.box(dx, dy, z1 - 1, dx + 4, dy + 9, z1 + 1, 0); v.box(dx, dy, z1 - 1, dx + 4, dy + 9, z1, mix('#7b4a2a', '#6b3f24')(0.2)); v.set(dx + 3, dy + 4, z1, col('#d8a53a'));
  v.box(dx - 1, B - 1, z1, dx + 5, B + 1, z1 + 3, () => STONE(r())); v.box(dx + 6, dy + 7, z1, dx + 7, dy + 9, z1 + 1, col('#ffb347', 1));
  { const q = rng(seed * 131 + 7), dk = mix('#6f7076', '#62636a', '#7c7d82'); v.box(x0 - 1, 0, z0 - 1, x1 + 1, B + 1, z1 + 1, (x, y, z) => (x < x0 || x >= x1 || z < z0 || z >= z1 ? (z === z1 && x >= dx - 1 && x < dx + 5 ? undefined : dk(q())) : undefined));
    v.box(dx - 2, B - 1, z1 + 1, dx + 6, B, z1 + 4, () => STONE(q()));
    if (seed % 3 !== 1) { const side = q() < .5 ? x0 - 1 : x1, zc0 = z0 + 3 + (q() * (dp - 12) | 0), top = 7 + (q() * (wallH - 8) | 0); for (let y = 0; y < top; y++) { const wd = 5 * (1 - y / top) + 1.5; for (let z = -6; z < 7; z++) if (Math.abs(z + Math.sin(y * .7) * 1.2) < wd && q() < .82) { const X = side + (y > 13 && fl > 1 ? (side < x0 ? -1 : 1) : 0); v.set(X, B + 1 + y, zc0 + z, MOSS(q())); } } } }
  // stepped roof, ridge along x
  const y0 = B + 3 + fl * fh, zc = (z0 + z1) / 2, half = dp / 2 + P;
  for (let i = 0; i <= half; i++) {
    const y = y0 - 2 + i, za = Math.round(zc - half + i), zb = Math.round(zc + half - i);
    v.box(x0 - P, y, za, x1 + P, y + 2, za + 1, () => roof(r())); v.box(x0 - P, y, zb - 1, x1 + P, y + 2, zb, () => roof(r()));
    if (y >= y0) for (const x of [x0, x1 - 1]) v.box(x, y, za + 1, x + 1, y + 1, zb - 1, () => (wall === BRICK ? BRICK(r()) : wall(r())));
    for (const x of [x0 - P, x1 + P - 1]) { v.set(x, y, za, TIMBER); v.set(x, y, zb - 1, TIMBER); }
  }
  for (const x of [x0 - 1, x1]) { v.box(x, y0, zc - .5, x + 1, y0 + half - 1, zc + .5, TIMBER); }
  for (const x of [x0, x1 - 1]) v.box(x, y0 + 3, zc - 1, x + 1, y0 + 7, zc + 2, WIN);
  if (r() < 0.55) { // dormer
    const cx = Math.round((x0 + x1) / 2 + (r() - .5) * 8), zf = Math.round(zc + half * 0.62), yb = y0 + 2;
    v.box(cx - 4, yb, zc, cx + 4, yb + 6, zf, () => wall(r())); v.box(cx - 2, yb + 1, zf - 1, cx + 2, yb + 5, zf, WIN); for (let i = 0; i < 6; i++) v.box(cx - 5 + i, yb + 5 + i, zc, cx + 5 - i, yb + 6 + i, zf + 1, () => roof(r()));
  }
  const chx = r() < .5 ? x0 + 4 : x1 - 8, chz = Math.round(zc - 6), top = y0 + rh + 5;
  v.box(chx, y0, chz, chx + 4, top, chz + 4, () => (wall === BRICK ? STONE(r()) : BRICK(r()))); v.box(chx - 1, top - 1, chz - 1, chx + 5, top, chz + 5, () => STONE(r())); v.box(chx + 1, top - 1, chz + 1, chx + 3, top + 1, chz + 3, 0);
  if (o.tower) { const s = 12, h = B + wallH + 16, tx = x1 - s, tz = z1 - s; v.box(tx, 0, tz, tx + s, h, tz + s, () => (r() < .12 ? STONE(r()) : BRICK(r()))); v.box(tx + 4, h - 9, tz + s - 1, tx + 8, h - 3, tz + s, WIN); for (let i = 0; i < 12; i++) v.box(tx - 1 + i * .55, h + i, tz - 1 + i * .55, tx + s + 1 - i * .55, h + i + 1, tz + s + 1 - i * .55, () => roof(r())); }
  tidy({ vox: v }, 12);
  const s = 0.3, o3 = [v.nx / 2, B, v.nz / 2];
  return { vox: v, size: s, origin: o3, w: (w + 1) * s, d: (dp + 1) * s, h: (wallH + rh) * s, floors: fl, smoke: [(chx + 2 - o3[0]) * s, (top - B) * s, (chz + 2 - o3[2]) * s] };
}

export function church(big) {
  const r = rng(big ? 61 : 67), v = new Vox(44, big ? 140 : 112, 92), st = () => PALE(r()), rf = ROOF[0], B = 6, h = big ? 34 : 28;
  v.box(8, 0, 6, 36, B + h, 66, () => (r() < .12 ? STONE(r()) : PALE(r())));
  for (let i = 0; i < 17; i++) { v.box(5 + i, B + h - 2 + Math.floor(i * 1.3), 4, 6 + i, B + h + Math.floor(i * 1.3) + 1, 68, () => rf(r())); v.box(38 - i, B + h - 2 + Math.floor(i * 1.3), 4, 39 - i, B + h + Math.floor(i * 1.3) + 1, 68, () => rf(r())); v.box(6 + i, B + h - 3 + Math.floor(i * 1.3), 6, 38 - i, B + h - 1 + Math.floor(i * 1.3), 8, st); }
  for (let i = 0; i < 5; i++) for (const x of [7, 36]) { v.box(x - 1, 0, 8 + i * 12, x + 2, B + h - 8, 11 + i * 12, st); v.box(x === 7 ? 8 : 35, B + 8, 13 + i * 12, x === 7 ? 9 : 36, B + 22, 16 + i * 12, WIN); }
  { const q = rng(5), dk = mix('#77787c', '#6a6b70', '#85868a'); v.box(6, 0, 5, 38, B + 2, 65, (x, y, z) => (x < 8 || x > 35 || z < 6 ? dk(q()) : undefined)); v.box(11, 0, 62, 33, B + 2, 84, (x, y, z) => ((x < 12 || x > 31 || z > 82) && !(z > 80 && x > 17 && x < 27) ? dk(q()) : undefined)); v.box(17, B - 1, 83, 27, B, 87, () => STONE(q())); }
  const t = B + (big ? 72 : 56); v.box(13, 0, 64, 31, t, 82, () => (r() < .12 ? STONE(r()) : PALE(r()))); for (const x of [12, 29]) for (const z of [63, 80]) v.box(x, 0, z, x + 3, t + 4, z + 3, st);
  v.box(19, B, 81, 25, B + 11, 83, 0); v.box(19, B, 80, 25, B + 11, 81, TIMBER2); v.box(17, B + 22, 81, 27, B + 32, 83, (x, y) => (Math.hypot(x - 21.5, y - B - 26.5) < 4.6 ? WIN : undefined)); for (const z of [63, 81]) v.box(19, t - 14, z, 25, t - 3, z + 2, WINF); for (const x of [12, 30]) v.box(x, t - 14, 70, x + 2, t - 3, 76, WINF);
  const H = big ? 52 : 40; for (let y = 0; y < H; y++) { const q = 10 * (1 - y / H); v.box(22 - q, t + y, 73 - q, 22 + q, t + y + 1, 73 + q, (x, Y, z) => (Math.abs(x + .5 - 22) + Math.abs(z + .5 - 73) < q * 1.5 + 1 ? TEAL(r()) : undefined)); } v.box(21, t + H - 12, 72, 23, t + H, 74, () => TEAL(r())); v.box(21, t + H - 1, 72, 23, t + H + 5, 74, GOLD);
  return dress({ vox: v, size: .52, origin: [22, B, 46], w: 17, d: 42 }, churchShape(big), 67);
}
const BARK = mix('#5b3f29', '#4d3422', '#694a32', '#443020');
export function pine(seed) {
  const r = rng(seed + 400), h = 34 + (r() * 22 | 0), R = 8 + r() * 4, n = 26, v = new Vox(n, h + 4, n), c = n / 2, L = mix('#36523a', '#3e5e40', '#2e4733', '#496a46');
  v.box(c - 1, 0, c - 1, c + 1, h - 4, c + 1, () => BARK(r()));
  for (let y = 6; y < h + 3; y++) { const t = 1 - (y - 6) / (h - 3), rr = R * t * (0.62 + 0.38 * (1 - ((y - 6) % 6) / 6)) + 0.6; for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) { const d = Math.hypot(x + .5 - c, z + .5 - c); if (d < rr && (d > rr - 3 || y > h - 6) ) v.set(x, y, z, L(r())); } }
  for (let y = 6; y < h - 2; y += 3) { const rr = R * (1 - (y - 6) / (h - 3)) * .8, k = (y / 3 | 0) & 1; for (let i = 1; i < rr; i++) for (const q of [-1, 1]) { const x = k ? c + q * i : c, z = k ? c : c + q * i; if (!v.get(x | 0, y, z | 0)) v.set(x | 0, y, z | 0, BARK(.3)); } } v.box(c - 1, h - 6, c - 1, c + 1, h + 1, c + 1, (x, y, z) => (v.get(x, y, z) ? undefined : L(.2)));
  return dress(tidy({ vox: v, size: .25, origin: [c, 2, c] }), P => TH.pine(P, h, R, c), 60 + seed, { far: 1 });
}
export function oak(seed, fruit) {
  const r = rng(seed + 900), n = 34, h = fruit ? 24 : 34, v = new Vox(n, h + 8, n), c = n / 2, L = fruit ? mix('#6b8a44', '#5e7c3c', '#799a50') : mix('#587a3e', '#4b6b36', '#66894a', '#759854');
  v.box(c - 1.5, 0, c - 1.5, c + 1.5, h * .6, c + 1.5, () => BARK(r()));
  const B = [], red = [], ball0 = v.ball; v.ball = function (x, y, z, q, f, s = 1) { B.push([x, y, z, q, s, q < 3.6]); return ball0.call(this, x, y, z, q, f, s); }; const leaf = (x, y, z, d) => (d < .55 ? undefined : L(r())), puffs = (X, Y, Z, q, m) => { for (let i = 0; i < m; i++) { const u = r() * 1.7 - .7, a = r() * 6.283, w = Math.sqrt(1 - Math.min(1, u * u)); v.ball(X + Math.cos(a) * w * q, Y + u * q * .8, Z + Math.sin(a) * w * q, 1.8 + r() * 1.7, leaf, .85); } };
  v.ball(c, h * .7, c, fruit ? 9 : 11, leaf, .8); puffs(c, h * .7, c, fruit ? 8.6 : 10.6, 26);
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + r(), q = fruit ? 5 : 8; v.ball(c + Math.cos(a) * q, h * (.55 + r() * .3), c + Math.sin(a) * q, 5 + r() * 3, leaf, .8); }
  if (fruit) for (let i = 0, k = 0; i < 4000 && k < 26; i++) { const x = r() * n | 0, y = r() * (h + 8) | 0, z = r() * n | 0; if (!v.get(x, y, z) && y > h * .4 && (v.get(x + 1, y, z) || v.get(x - 1, y, z) || v.get(x, y, z + 1) || v.get(x, y, z - 1))) { red.push([x, y, z]); k++; } }
  if (fruit) return dress(tidy({ vox: v, size: .25, origin: [c, 2, c] }), (P, lo) => (P.f > 1 ? TH.crown(P, B, [[[[c, 0, c], [c, h * .6, c]], [2, 1.5]]], ['#6b8a44', '#5e7c3c', '#799a50'], red) : TH.apples(P, red)), 70 + seed, { under: Object.assign(new Vox(1, 1, 1), v), near: 1 });
  return dress(tidy({ vox: v, size: .25, origin: [c, 2, c] }), P => TH.crown(P, B, [[[[c, 0, c], [c, h * .6, c]], [2, 1.5]]], fruit ? ['#6b8a44', '#5e7c3c', '#799a50'] : ['#587a3e', '#4b6b36', '#66894a'], red), 70 + seed, { far: 1 });
}
export function bigTree() { // frames the first view, with the lantern hanging from its branch
  const r = rng(5), v = new Vox(92, 84, 72), cx = 26, cz = 34, L = mix('#527640', '#5f864a', '#456536', '#6d9455');
  for (let y = 0; y < 60; y++) { const R = 6.2 + 5 * Math.exp(-y / 7) - y * .035; for (let z = -12; z < 12; z++) for (let x = -12; x < 12; x++) if (Math.hypot(x + .5, z + .5) < R + Math.sin(Math.atan2(z, x) * 5) * .9) v.set(cx + x, y, cz + z, BARK(r())); }
  const B = [], arms = [], ball0 = v.ball; v.ball = function (x, y, z, q, f, s = 1) { B.push([x, y, z, q, s, 0]); return ball0.call(this, x, y, z, q, f, s); }; const limb = (x, y, z, dx, dy, dz, n, w) => { arms.push([[[x, y, z], [x + dx * n, y + dy * n, z + dz * n]], [w + .6, w * .7]]); for (let i = 0; i < n; i++) { v.box(x - w, y - w, z - w, x + w, y + w, z + w, () => BARK(r())); x += dx; y += dy; z += dz; } return [x, y, z]; };
  const leaf = (x, y, z, d) => (d < .5 || d > .80 + .2 * (Math.sin(x * .62 + z * .41) * Math.sin(z * .57 - y * .5) * Math.sin(y * .66 + x * .3) * 1.6 + .6) ? undefined : L(r()));
  for (const [dx, dy, dz, n] of [[1, .35, .1, 44], [.8, .6, -.6, 34], [-.7, .7, .3, 22], [.3, .7, .7, 30], [-.2, .8, -.6, 26], [.9, .5, .45, 36]]) { const e = limb(cx, 48, cz, dx, dy, dz, n, 2); v.ball(e[0], Math.min(72, e[1]), e[2], 13, leaf, .62); v.ball(e[0] - dx * 12, Math.min(74, e[1]), e[2] + 6, 11, leaf, .62); }
  v.ball(cx + 4, 70, cz, 16, leaf, .7);
  { const e = limb(cx, 30, cz + 2, 1, .10, .12, 26, 2); v.ball(e[0] - 2, 39, e[2], 11, leaf, .5); v.ball(e[0] + 10, 37, e[2] + 3, 9, leaf, .55); v.ball(e[0] - 14, 42, e[2] + 5, 9, leaf, .5); v.ball(e[0] + 20, 40, e[2] - 4, 7, leaf, .55); }
  return dress(tidy({ vox: v, size: .22, origin: [cx, 3, cz] }), P => TH.crown(P, B, [[[[cx, 0, cz], [cx, 8, cz], [cx, 60, cz]], [11, 7.5, 4]], ...arms], ['#527640', '#5f864a', '#456536', '#6d9455']), 80, { far: 1 });
}
export function lantern(big) {
  const v = new Vox(9, 14, 9), D = col('#3a2c22'), M = col('#59442f'), g = col('#ffb03a', 1);
  v.box(1, 1, 1, 8, 2, 8, D); v.box(2, 2, 2, 7, 8, 7, g); for (const x of [1, 7]) for (const z of [1, 7]) v.box(x, 1, z, x + 1, 9, z + 1, D); v.box(4, 2, 1, 5, 8, 8, D); v.box(1, 2, 4, 8, 8, 5, D); v.box(2, 3, 2, 7, 7, 7, g);
  v.box(0, 8, 0, 9, 9, 9, M); v.box(1, 9, 1, 8, 10, 8, D); v.box(3, 10, 3, 6, 11, 6, M); v.box(4, 11, 4, 5, 14, 5, D);
  return dress({ vox: v, size: big ? .085 : .07, origin: [4.5, 14, 4.5] }, SG.lantern);
}
export function lampPost() {
  const v = new Vox(9, 30, 9), D = col('#35302e'), g = col('#ffb84d', 1), r = rng(2);
  v.box(2, 0, 2, 7, 3, 7, () => STONE(r())); v.box(4, 3, 4, 5, 22, 5, D); v.box(3, 20, 3, 6, 21, 6, D); v.box(2, 21, 2, 7, 22, 7, D); v.box(3, 22, 3, 6, 26, 6, g); for (const x of [2, 6]) for (const z of [2, 6]) v.box(x, 22, z, x + 1, 26, z + 1, D); v.box(1, 26, 1, 8, 27, 8, D); v.box(2, 27, 2, 7, 28, 7, D); v.box(4, 28, 4, 5, 30, 5, D);
  return dress({ vox: v, size: .14, origin: [4.5, 1, 4.5] }, TH.lampPost);
}
const GONE = unseen(col('#2440a1')), BLUE = mix('#2440a0', '#1f3890', '#2a4ab0');
export function bannerPost() {
  const v = new Vox(12, 40, 5), r = rng(3), D = col('#4a3626');
  v.box(1, 0, 1, 4, 2, 4, () => STONE(r())); v.box(2, 0, 2, 3, 39, 3, D); v.box(2, 36, 2, 11, 37, 3, D); v.set(2, 39, 2, GOLD);
  for (let x = 3; x < 11; x++) { const e = Math.abs(x - 6.5), b = 14 + Math.floor(e * 1.0); for (let y = b; y < 36; y++) { const dia = e + Math.abs(y - 27) * .7; v.set(x, y, 2, x === 3 || x === 10 || y === b || (dia > 1.6 && dia < 3) ? GOLD : BLUE(r())); } }
  return dress({ vox: v, size: .125, origin: [2.5, 1, 2.5] }, TH.banner);
}
// a cartwheel standing in the x-y plane: a closed rim, a hub and four spokes across
export const spoked = (v, cx, cy, z, R, rim, sp) => { for (let y = 0; y < v.ny; y++) for (let x = 0; x < v.nx; x++) { const a = x + .5 - cx, b = y + .5 - cy, d = Math.hypot(a, b); if (d > R) continue; if (d > R - 1.6) v.set(x, y, z, rim); else if (d < 1.7 || Math.abs(a) < .8 || Math.abs(b) < .8) v.set(x, y, z, sp); } };
// drops crumbs: groups of blocks that touch nothing else and do not stand on the floor
export function tidy(m, least = 60) {
  const v = m.vox, X = v.nx, XZ = v.nx * v.nz, n = v.d.length, L = new Uint8Array(n), st = new Int32Array(n);
  for (let s = 0; s < n; s++) { if (!v.d[s] || L[s]) continue; let c = 1, k = 0; st[0] = s; L[s] = 1; while (k < c) { const q = st[k++], x = q % X, z = ((q / X) | 0) % v.nz, y = (q / XZ) | 0; for (const [t, ok] of [[q + 1, x < X - 1], [q - 1, x > 0], [q + X, z < v.nz - 1], [q - X, z > 0], [q + XZ, y < v.ny - 1], [q - XZ, y > 0]]) if (ok && v.d[t] && !L[t]) { L[t] = 1; st[c++] = t; } } if (c < least) for (let i = 0; i < c; i++) v.d[st[i]] = 0; }
  return m;
}
export function stall(i) {
  const v = new Vox(30, 26, 22), r = rng(70 + i), A = [['#c93a34', '#f2ead8'], ['#2b4fb0', '#f2ead8'], ['#d99a2b', '#f2ead8'], ['#3f8f5a', '#f2ead8']][i % 4].map(c => col(c));
  const awn = z => 18 + Math.round(5 - Math.abs(z - 9) * .45);
  for (const x of [2, 27]) for (const z of [3, 18]) v.box(x, 0, z, x + 1, awn(z), z + 1, TIMBER);
  v.box(2, 0, 13, 28, 7, 18, () => (r() < .5 ? TIMBER2 : TIMBER)); v.box(1, 7, 12, 29, 8, 19, col('#8a6242'));
  const goods = [['#d8402c', '#e8862c', '#7fae3a'], ['#e3c169', '#c98f45', '#b87838'], ['#8f5fb5', '#e8c23c', '#d9455f'], ['#6fa7b8', '#d6dde0', '#9a7fc0']][i % 4].map(c => col(c));
  for (let k = 0; k < 4; k++) v.box(3 + k * 6, 8, 13, 8 + k * 6, 10, 18, () => (r() < .85 ? goods[(k + (r() < .15)) % 3] : 0));
  const cloth = x => A[(x / 3 | 0) & 1]; for (let z = 0; z < 22; z++) { const y = awn(z); v.box(0, y - 1, z, 30, y + 1, z + 1, cloth); for (const x of [2, 27]) if (z > 2 && z < 19) v.box(x, y - 2, z, x + 1, y - 1, z + 1, TIMBER); }
  for (const z of [3, 18]) v.box(2, awn(z) - 2, z, 28, awn(z) - 1, z + 1, TIMBER); v.box(2, awn(9) - 2, 9, 28, awn(9) - 1, 10, TIMBER);
  for (const z of [0, 21]) v.box(0, awn(z) - 3, z, 30, awn(z), z + 1, (x, y) => (y > awn(z) - 3 + ((x % 3) === 1 ? 0 : 1) || y === awn(z) - 1 ? cloth(x) : undefined));
  return dress({ vox: v, size: .16, origin: [15, 0, 11] }, P => TH.stallSmall(P, i), 20 + i);
}
export function prop(kind) {
  const r = rng(31 + kind.length); let v, s = .12;
  if (kind === 'barrels') { v = new Vox(22, 16, 14); const b = (x, z, y) => { for (let k = 0; k < 8; k++) v.ball(x, y + k + .5, z, k === 0 || k === 7 ? 3 : 3.6, k === 2 || k === 5 ? col('#3d3a3a') : BARK(r()), .14); }; b(5, 6, 0); b(13, 7, 0); b(9, 6, 8); v.box(16, 0, 3, 22, 6, 9, () => (r() < .5 ? TIMBER2 : col('#8a6242'))); }
  if (kind === 'fence') { v = new Vox(26, 12, 3); for (const x of [0, 12, 24]) v.box(x, 0, 0, x + 2, 12, 3, TIMBER2); for (const y of [4, 8]) v.box(0, y, 1, 26, y + 2, 2, col('#7d5a3c')); }
  if (kind === 'well') { v = new Vox(44, 46, 44); s = .14; for (let y = 0; y < 8; y++) v.ball(22, y + .5, 22, 21, (x, Y, z, d) => (d > .84 ? PALE(r()) : y < 6 ? col('#4fb0b8') : undefined), .03); v.box(19, 0, 19, 25, 26, 25, () => PALE(r())); v.ball(22, 26, 22, 9, () => PALE(r()), .2); v.ball(22, 28.5, 22, 7.6, col('#7fd0d4'), .1); v.box(20, 28, 20, 24, 36, 24, () => PALE(r())); v.ball(22, 38, 22, 3, GOLD); }
  if (kind === 'cart') { v = new Vox(34, 20, 20); v.box(4, 7, 3, 28, 9, 17, () => (r() < .5 ? TIMBER2 : col('#8a6242'))); v.box(4, 9, 3, 28, 13, 4, TIMBER2); v.box(4, 9, 16, 28, 13, 17, TIMBER2); v.box(5, 9, 4, 27, 15, 16, (x, y) => (r() < .9 - (y - 9) * .1 ? (r() < .5 ? col('#d9b44c') : col('#c79f3c')) : undefined)); for (const z of [1, 18]) spoked(v, 16, 7, z, 7.4, TIMBER, TIMBER2); v.box(15, 6, 1, 18, 9, 19, TIMBER); v.box(28, 7, 6, 34, 8, 7, TIMBER); v.box(28, 7, 13, 34, 8, 14, TIMBER); }
  if (kind === 'rocks') { v = new Vox(20, 12, 16); s = .125; for (const [x, z, w, d, h] of [[2, 2, 9, 8, 9], [9, 5, 8, 9, 6], [1, 9, 7, 5, 4]]) { v.box(x, 0, z, x + w, h, z + d, () => STONE(r())); v.box(x, h - 1, z, x + w, h, z + d, () => (r() < .6 ? MOSS(r()) : STONE(r()))); v.box(x, h, z, x + w, h + 1, z + d, () => (r() < .3 ? MOSS(r()) : undefined)); } }
  if (kind === 'hay') { v = new Vox(18, 14, 18); s = .16; v.ball(9, 3, 9, 8.6, () => (r() < .5 ? col('#d9b44c') : col('#c39a38')), 1.1); }
  if (kind === 'boat') { v = new Vox(46, 40, 16); s = .14; for (let x = 0; x < 46; x++) { const w = 7 * Math.sqrt(1 - ((x - 22.5) / 23.5) ** 2); for (let y = 0; y < 7; y++) for (let z = 0; z < 16; z++) { const e = Math.abs(z - 7.5); if (e < w - (6 - y) * .5 && (y < 2 || e > w - (6 - y) * .5 - 1.9)) v.set(x, y + (Math.abs(x - 22) > 17 ? 1 : 0), z, y === 6 ? GOLD : BARK(r())); } } v.box(22, 1, 7, 24, 38, 9, TIMBER); v.box(24, 9, 8, 41, 10, 9, TIMBER); for (let y = 10; y < 36; y++) v.box(24, y, 7.5, 24 + (36 - y) * .62, y + 1, 8.5, (x) => ((y / 4 | 0) & 1 ? col('#efe6d2') : BLUE(.4))); }
  const m = tidy({ vox: v, size: s, origin: [v.nx / 2, 1, v.nz / 2] }, 12), f = { barrels: P => { barrelM(P, 5, 0, 6, 3.6, 8.2); barrelM(P, 13, 0, 7, 3.6, 8.2, '#6b4a34'); barrelM(P, 9, 8.2, 6, 3.6, 8.2); crateM(P, 16, 0, 3, 6, 6, 6); }, fence: TH.fence, well: TH.fountain, cart: TH.cart, rocks: TH.rocks, hay: TH.hay, boat: TH.boat }[kind]; return f ? dress(m, f, 5 + kind.length) : m;
}
export function sheep(head) {
  const r = rng(12), W = mix('#f1ece0', '#e2dccd', '#fbf8f0'), F = col('#4b4038'); let v;
  if (head) { v = new Vox(6, 7, 7); v.box(1, 0, 0, 5, 5, 6, F); v.box(0, 3, 0, 6, 7, 4, () => W(r())); return dress({ vox: v, size: .1, origin: [3, 4, 0] }, TH.sheepHead); }
  v = new Vox(10, 12, 15); for (const x of [2, 6]) for (const z of [2, 11]) v.box(x, 0, z, x + 2, 5, z + 2, F); v.box(1, 4, 1, 9, 10, 14, () => W(r())); v.box(0, 5, 2, 10, 9, 13, () => W(r())); v.box(2, 10, 2, 8, 11, 13, () => W(r()));
  return dress({ vox: v, size: .1, origin: [5, 0, 7.5] }, TH.sheep);
}
export function tuft(k) { // 0 grass, 1 lavender, 2 daisies, 3 poppies, 4 dry stalks, 5 buttercups and pinks, 6 clover
  const v = new Vox(11, 15, 11), r = rng(90 + k), dry = k === 4, low = k === 6, base = dry ? mix('#6f7a42', '#667240') : mix('#54733a', '#4c6936', '#5c7c3e'), tip = dry ? mix('#a09a5c', '#aca364', '#949356', '#8c9654') : mix('#7f9f55', '#8fab60', '#769650', '#98ae66');
  const blade = (x, z, h) => { const a = base(r()), b = tip(r()), m = tip(r() * .3), lean = r() < .4 && h > 5 ? (r() < .5 ? 1 : -1) : 0; for (let y = 0; y < h; y++) v.set(x + (y > h * .7 ? lean : 0), y, z, y < h * .35 ? a : y < h * .7 ? m : b); if (dry && h > 7) v.box(x + lean, h, z, x + lean + 1, h + 2, z + 1, col(r() < .5 ? '#bfae70' : '#ab9a5c')); };
  if (low) { for (let i = 0; i < 15; i++) { const x = 1 + r() * 9 | 0, z = 1 + r() * 9 | 0, h = 1 + (r() * 3 | 0), c = col(r() < .5 ? '#5f8a48' : '#6f9a52'); v.set(x, h - 1, z, base(r())); v.box(x - 1, h, z, x + 2, h + 1, z + 1, c); v.box(x, h, z - 1, x + 1, h + 1, z + 2, c); if (i % 6 === 0) v.set(x, h + 1, z, col('#e9dfe6')); } return { vox: v, size: .065, origin: [5.5, 1, 5.5] }; }
  for (let i = 0; i < (dry ? 13 : 13); i++) blade(1 + r() * 9 | 0, 1 + r() * 9 | 0, (dry ? 3 : 3) + (r() * (dry ? 7 : 6) | 0));
  const F = [null, ['#8a6fc4', '#a38ad6', '#7558ae'], ['#fbfaf2', '#fbfaf2', '#f0c63e'], ['#dc5f62', '#e67e80', '#c9454e'], null, ['#efc93f', '#efc93f', '#d9a52c']][k];
  if (F) for (let i = 0; i < 5; i++) { const x = 1 + r() * 9 | 0, z = 1 + r() * 9 | 0, h = 6 + (r() * 4 | 0), P = k === 5 && i > 2 ? ['#dd9ec0', '#e8b4d0', '#c47aa2'] : F; v.box(x, 0, z, x + 1, h, z + 1, base(r())); if (k === 1) for (let q = 0; q < 3; q++) v.box(x, h - 1 + q * 2, z, x + 1, h + 1 + q * 2, z + 1, col(P[q])); else { v.box(x - 1, h, z, x + 2, h + 1, z + 1, col(P[0])); v.box(x, h, z - 1, x + 1, h + 1, z + 2, col(P[1])); v.set(x, h, z, col(P[2])); v.set(x, h + 1, z, col(P[2])); } }
  return { vox: v, size: .065, origin: [5.5, 1, 5.5] };
}

export function townBridge(len) { // runs along z, gentle hump
  const s = .5, L = len * 2, v = new Vox(20, 34, L), r = rng(8), base = 22;
  const deck = z => base + Math.round(Math.sin(Math.PI * z / L) * 5);
  for (let z = 0; z < L; z++) { const t = deck(z), u = (z % (L / 3)) / (L / 3) - .5, arch = Math.abs(u) < .42 ? 6 + Math.sqrt(1 - (u / .42) ** 2) * (t - 11) : 0;
    v.box(1, arch, z, 19, t, z + 1, (x, y) => (y >= t - 1 ? (r() < .5 ? col('#9c9382') : col('#b0a690')) : arch && y < arch + 1.5 ? PALE(r()) : STONE(r()))); if (arch === 0) v.box(0, 0, z, 20, t - 4, z + 1, () => STONE(r()));
    for (const x of [0, 19]) v.box(x, t - 2, z, x + 1, t + 2, z + 1, () => PALE(r())); }
  const posts = []; for (let z = 4; z < L; z += 16) for (const x of [0, 18]) { const t = deck(z); v.box(x, t, z, x + 2, t + 10, z + 2, GONE); posts.push([x + 1, t, z + 1]); }
  return dress({ vox: v, size: s, origin: [10, base, L / 2] }, P => { townBridgeShape(P, L, base); SG.townBridge(P, { posts }); }, 7);
}
export function greatBridge(len, drop) { // runs along x at castle level, on tall pointed arches
  const v = new Vox(len, drop + 12, 16), r = rng(18), span = len / 4;
  for (let x = 0; x < len; x++) { const u = (x % span) / span - .5, a = Math.abs(u) / .37, t = drop;
    const arch = a < 1 ? t - 8 - Math.pow(a, 2.2) * 34 : -1;
    v.box(x, a < 1 ? arch : 0, 2, x + 1, t, 14, (X, y) => (y === t - 1 ? (r() < .5 ? col('#9c9382') : col('#b0a690')) : a < 1 && y < arch + 2 ? PALE(r()) : STONE(r())));
    if (a >= 1) v.box(x, 0, 0, x + 1, t - 24, 16, () => STONE(r()));
    for (const z of [1, 14]) v.box(x, t - 3, z, x + 1, t + (x % 4 < 2 ? 3 : 2), z + 1, () => PALE(r())); }
  const posts = []; for (let x = 6; x < len; x += 16) for (const z of [1, 14]) { v.box(x, drop, z, x + 1, drop + 8, z + 1, GONE); posts.push([x + .5, drop, z + .5]); }
  return dress({ vox: v, size: 1, origin: [0, drop, 8] }, P => { greatBridgeShape(P, len, drop); SG.greatBridge(P, { posts }); }, 7);
}

const GLASS = col('#ffab42', 1), KEEP = mix('#a3a199', '#96948e', '#afaca2', '#8b8a87', '#9f9b90');
export function castle() { // 1 m blocks; grid y=20 is the courtyard
  const G = 20, v = new Vox(280, 268, 232), r = rng(77), flags = [], windows = [], slits = [];
  const wallf = () => KEEP(r()), leafy = () => MOSS(r());
  const towers = [], tower = (x, z, y0, R, h, roof, flag) => { towers.push([x, z, y0, R, h, roof]);
    const top = y0 + h;
    for (let y = y0; y < top + 3; y++) { const q = y > top - 5 ? R + 1.6 : y < y0 + 5 ? R + 1 : R; for (let b = -14; b < 14; b++) for (let a = -14; a < 14; a++) { const d = Math.hypot(a + .5, b + .5); if (d < q && d > q - 3.2 && (y < top || ((Math.atan2(b, a) * R / 2 + 100 | 0) & 1))) v.set(x + a, y, z + b, y === top - 5 || y === y0 + 5 ? PALE(r()) : wallf()); if (d < q && y === top - 1) v.set(x + a, y, z + b, PALE(r())); } }
    for (let y = y0 + 12; y < top - 11; y += 14) for (let k = 0; k < 4; k++) { const dx = [1, 0, -1, 0][k], dz = [0, 1, 0, -1][k], o = n => (n > 0 ? R - 1 : n < 0 ? -R : 0), X = x + o(dx), Z = z + o(dz); let ok = true; for (let i = -2; i < 2; i++) for (const j of [0, 6]) if (v.get(X + dx + (dz ? i : 0), y + j, Z + dz + (dx ? i : 0))) ok = false; if (!ok) continue; for (let j = 0; j < 6; j++) for (let i = j < 5 ? -1 : 0; i < (j < 5 ? 1 : 0); i++) { v.set(X + (dz ? i : 0), y + j, Z + (dx ? i : 0), 0); v.set(X - dx + (dz ? i : 0), y + j, Z - dz + (dx ? i : 0), GLASS); } slits.push([x + dx * R, y, z + dz * R, 2, 6, Math.atan2(dx, dz)]); }
    for (let y = 0; y < roof; y++) { const q = (R - .4) * Math.pow(1 - y / roof, 1.12) + .5; for (let b = -14; b < 14; b++) for (let a = -14; a < 14; a++) { const d = Math.hypot(a + .5, b + .5); if (d < q && d > q - 3) v.set(x + a, top + y, z + b, TEAL(r())); } }
    v.box(x - .5, top + roof - 2, z - .5, x + .5, top + roof + 5, z + .5, GOLD); if (flag) flags.push([x, top + roof + 4, z]);
  };
  const wall = (x0, z0, x1, z1, y0, h, t = 5) => { // straight curtain wall with battlements, buttresses and slit windows
    const ax = x1 - x0 > z1 - z0; if (ax) z1 = z0 + t; else x1 = x0 + t;
    v.box(x0, y0, z0, x1, y0 + h, z1, (x, y) => (y === y0 + h - 4 ? PALE(r()) : wallf()));
    v.box(x0, y0 + h, z0, x1, y0 + h + 3, z1, (x, y, z) => { const e = ax ? z === z0 || z === z1 - 1 : x === x0 || x === x1 - 1, k = (ax ? x : z) % 4 < 2; return e && (y === y0 + h || k) ? PALE(r()) : undefined; });
    for (let k = (ax ? x0 : z0) + 12; k < (ax ? x1 : z1) - 6; k += 16) { for (const s of [-1, 1]) { const e = ax ? (s < 0 ? z0 - 2 : z1) : (s < 0 ? x0 - 2 : x1); if (ax) v.box(k, y0, e, k + 3, y0 + h - 8, e + 2, wallf); else v.box(e, y0, k, e + 2, y0 + h - 8, k + 3, wallf); }
      { const y = y0 + h - 14; for (let j = 0; j < 5; j++) for (const i of [8, 9]) for (const [c, n] of ax ? [[z0, 1], [z1 - 1, -1]] : [[x0, 1], [x1 - 1, -1]]) { if (ax) { v.set(k + i, y + j, c, 0); v.set(k + i, y + j, c + n, GLASS); } else { v.set(c, y + j, k + i, 0); v.set(c + n, y + j, k + i, GLASS); } } if (ax) slits.push([k + 9, y, z0, 2, 6, Math.PI], [k + 9, y, z1, 2, 6, 0]); else slits.push([x0, y, k + 9, 2, 6, -Math.PI / 2], [x1, y, k + 9, 2, 6, Math.PI / 2]); } }
  };
  // windows are cut into the wall; a finer model of frame, tracery and leaded glass fills each one
  const gothic = (x, y, c, w, h, f) => { const n = f === 's' ? -1 : 1; for (let i = -w / 2; i < w / 2; i++) { const H = Math.round(arch(w, h, Math.abs(i + .5))); for (let j = 0; j < H; j++) { if (f === 's') { v.set(x + i, y + j, c, 0); v.set(x + i, y + j, c - 1, GLASS); } else { v.set(c, y + j, x + i, 0); v.set(c + 1, y + j, x + i, GLASS); } } } windows.push(f === 's' ? [x, y, c + 1, w, h, 0] : [c, y, x, w, h, -Math.PI / 2]); };
  const trim = { banners: [], lamps: [] }, lampSeen = unseen(col('#ffb34b', 1)); const banner = (x, y, z, w, h) => { trim.banners.push([x, y, z, w, h]); for (let i = 0; i < w; i++) { const e = Math.abs(i - (w - 1) / 2), b = Math.floor((w / 2 - e) * -1 + w / 2); for (let j = b; j < h; j++) { const q = e + Math.abs(j - h * .6) * .7; v.set(x + i, y + j, z, i === 0 || i === w - 1 || j === b || j === h - 1 || (q > w * .22 && q < w * .34) ? GONE : GONE); } } };
  // rock footing, then three stacked wards
  v.box(8, 0, 8, 272, G, 224, () => STONE(r()));
  v.box(13, G - 1, 13, 267, G, 219, () => (r() < .5 ? col('#9c9382') : col('#a99f8a')));
  wall(8, 219, 272, 224, G, 30); wall(8, 8, 272, 13, G, 30); wall(8, 13, 13, 219, G, 30); wall(267, 13, 272, 219, G, 30);
  v.box(72, G, 34, 262, G + 30, 186, (x, y, z) => (x < 76 || x > 257 || z < 38 || z > 181 || y > G + 28 ? wallf() : col('#77777a')));
  v.box(104, G + 30, 44, 250, G + 60, 160, (x, y, z) => (x < 108 || x > 245 || z < 48 || z > 155 || y > G + 58 ? wallf() : col('#77777a')));
  const parapet = (x0, z0, x1, z1, y) => v.box(x0, y, z0, x1, y + 2, z1, (x, Y, z) => ((x === x0 || x === x1 - 1 || z === z0 || z === z1 - 1) && (Y === y || (x + z) % 4 < 2) ? PALE(r()) : undefined));
  parapet(72, 34, 262, 186, G + 30); parapet(104, 44, 250, 160, G + 60); v.box(156, G + 61, 159, 198, G + 64, 160, 0);
  for (let i = 0; i < 9; i++) { gothic(84 + i * 20, G + 7, 185, 6, 16, 's'); gothic(116 + i * 16, G + 37, 159, 6, 16, 's'); v.box(92 + i * 20, G, 186, 95 + i * 20, G + 24, 189, wallf); v.box(122 + i * 16, G + 30, 160, 125 + i * 16, G + 54, 163, wallf); }
  for (let i = 0; i < 6; i++) { gothic(48 + i * 14, G + 8, 72, 6, 15, 'w'); }
  // the keep: a tall hall with a great window, flanked by spires
  const K = G + 60, kx0 = 138, kx1 = 214, kz0 = 62, kz1 = 124, kh = 46;
  v.box(kx0, K, kz0, kx1, K + kh, kz1, (x, y, z) => (x < kx0 + 4 || x > kx1 - 5 || z < kz0 + 4 || z > kz1 - 5 || y > K + kh - 3 ? wallf() : undefined));
  for (let i = 0; i < 34; i++) v.box(kx0 - 2 + i * 1.1, K + kh + i, kz0 - 2, kx1 + 2 - i * 1.1, K + kh + i + 1, kz1 + 2, (x, y, z) => (z < kz1 - 3 && z > kz0 + 2 ? (x < kx0 + 1 + i * 1.1 || x > kx1 - 2 - i * 1.1 ? TEAL(r()) : undefined) : z >= kz1 ? undefined : wallf()));
  gothic(176, K + 20, kz1 - 1, 18, 44, 's'); gothic(154, K + 10, kz1 - 1, 8, 28, 's'); gothic(198, K + 10, kz1 - 1, 8, 28, 's');
  for (let i = -6; i < 6; i++) v.box(176 + i, K, kz1 - 1, 177 + i, K + Math.round(arch(12, 14, Math.abs(i + .5))), kz1, 0); // the great door stands in here
  for (let i = 0; i < 4; i++) gothic(73 + i * 13, K + 12, kx0, 6, 24, 'w');
  // stairs: courtyard to middle ward to upper ward
  for (const [x0, y0] of [[36, G], [100, G + 30]]) for (let i = 0; i < 60; i++) { v.box(x0 + i, y0, 134, x0 + i + 1, y0 + 34, 150, 0); v.box(x0 + i, y0 - 1, 134, x0 + i + 1, y0 + Math.floor(i / 2) + 1, 150, () => PALE(r())); for (const z of [133, 150]) if (y0 + i / 2 + 3 > y0) v.box(x0 + i, y0 - 1, z, x0 + i + 1, y0 + i / 2 + 3, z + 1, wallf); }
  v.box(94, G + 30, 134, 101, G + 34, 150, 0); v.box(158, G + 60, 133, 166, G + 64, 151, 0);
  // working doors: kitchens on the courtyard, the cathedral on the middle ward
  for (const [x, y, z] of [[99, G, 186], [119, G, 186], [139, G, 186], [131, G + 30, 160]]) { v.box(x - 5, y, z, x + 5, y + 11, z + 2, () => PALE(r())); v.box(x - 3, y, z, x + 3, y + 8, z + 2, (X, Y) => (Y > y + 6 && Math.abs(X + .5 - x) > 2 ? undefined : X === x ? TIMBER : TIMBER2)); v.box(x - 5, y + 7, z + 2, x - 4, y + 9, z + 3, lampSeen); v.box(x + 4, y + 7, z + 2, x + 5, y + 9, z + 3, lampSeen); trim.lamps.push([x - 4.5, y + 6, z + 2, .75], [x + 4.5, y + 6, z + 2, .75]); v.box(x - 5, y, z + 2, x + 5, y + 14, z + 14, (X, Y, Z) => (Y >= y && v.get(X, Y, Z) && Z > z + 3 ? 0 : undefined)); }
  // towers
  for (const [x, z, y, R, h, rf, f] of [[14, 218, G, 11, 62, 40, 1], [266, 218, G, 11, 66, 42, 1], [14, 14, G, 11, 62, 38, 1], [266, 14, G, 11, 66, 40, 0], [92, 220, G, 8, 46, 30, 0], [178, 220, G, 9, 50, 34, 1],
    [76, 182, G + 20, 9, 56, 38, 1], [258, 182, G + 20, 10, 66, 42, 1], [76, 40, G + 20, 9, 58, 36, 0], [258, 40, G + 20, 9, 66, 40, 1], [108, 156, G + 50, 8, 52, 36, 1], [246, 156, G + 50, 9, 62, 40, 1], [108, 48, G + 50, 8, 58, 36, 0], [246, 48, G + 50, 8, 60, 38, 0],
    [138, 122, K, 8, 66, 44, 1], [214, 122, K, 8, 66, 44, 1], [138, 64, K, 8, 74, 44, 0], [214, 64, K, 8, 74, 44, 0], [176, 92, K + 30, 10, 74, 56, 1]]) tower(x, z, y, R, h, rf, f);
  // west gate, facing the great bridge (grid z=145)
  tower(12, 130, G, 9, 48, 32, 1); tower(12, 160, G, 9, 48, 32, 1);
  v.box(4, G, 138, 18, G + 40, 152, wallf); v.box(0, G, 139, 24, G + 18, 151, (x, y, z) => (y < G + 13 || Math.abs(z - 144.5) < G + 18 - y ? 0 : undefined)); gothic(145, G + 24, 4, 6, 12, 'w'); v.box(4, G - 1, 139, 24, G, 151, () => PALE(r()));
  v.box(0, G - 8, 137, 9, G, 153, () => PALE(r()));
  // great banners on the front
  banner(128, G + 2, 224, 14, 24); banner(218, G + 2, 224, 14, 24); banner(50, G + 2, 224, 14, 24); banner(140, G + 33, 163, 9, 22); banner(204, G + 33, 163, 9, 22);
  for (let x = 24; x < 262; x += 24) { v.box(x, G + 25, 224, x + 2, G + 28, 226, lampSeen); trim.lamps.push([x + 1, G + 23.4, 224, 1.4]); }
  return { vox: v, size: 1.3, origin: [140, G, 116], flags, windows, slits: slits.filter(([x, y, z]) => !(x < 26 && z > 137 && z < 153 && y < G + 19)), G, trim: dress({ vox: new Vox(1, 1, 1), size: 1.3, origin: [140, G, 116] }, P => SG.castleTrim(P, trim)), tile: castleShape({ G, size: 1.3, origin: [140, G, 116] }, towers) };
}
export function ruins() { // a broken ring with old light still running through it
  const v = new Vox(100, 104, 18), r = rng(41), Cy = col('#41f0e0', 1), bits = [];
  for (let y = 0; y < 104; y++) for (let x = 0; x < 100; x++) { const d = Math.hypot(x - 50, y - 48), a = Math.atan2(y - 48, x - 50), gap = a > .15 && a < .75, q = 47 + Math.sin(a * 11) * 1.3; if (d > 34 && d < q && !gap) v.box(x, y, 2, x + 1, y + 1, 16, (X, Y, z) => { const face = z === 15 || z === 2; if (a > 1.0 && d > q - 2 - r() * 2) return MOSS(r()); return r() < .03 && face ? 0 : STONE(r()); }); }
  for (let i = 0; i < 40; i++) { const a = 1 + r() * 2, x = 50 + Math.cos(a) * 36 | 0, y = 48 + Math.sin(a) * 36 | 0; for (let j = 0; j < 4 + r() * 12; j++) v.set(x, y - j, r() < .5 ? 15 : 14, MOSS(r())); }
  for (let i = 0; i < 4; i++) { const n = 10 + (r() * 8 | 0), b = new Vox(n, n, n); b.ball(n / 2, n / 2, n / 2, n / 2, (x, y, z, d) => (r() < .2 && d > .8 ? undefined : y > n * .7 ? MOSS(r()) : STONE(r()))); bits.push({ vox: b, size: .9, origin: [n / 2, n / 2, n / 2] }); }
  return { ...dress(tidy({ vox: v, size: 1.05, origin: [50, 6, 9] }, 20), SG.ring, 7, { under: Object.assign(new Vox(1, 1, 1), v) }), bits: bits.map(b => tidy(b, 20)) };
}
// what carries the mill wheel: a beam out of the mill wall and a trestle standing in the channel
export function trestle() { const v = new Vox(26, 48, 30), T = () => TIMBER; for (let y = 0; y < 44; y++) for (const s of [-1, 1]) { const z = 14 + Math.round(s * (12 - y * .25)); v.box(22, y, z, 25, y + 1, z + 3, TIMBER2); } v.box(22, 20, 6, 25, 22, 25, TIMBER); v.box(21, 40, 11, 26, 46, 19, TIMBER2); v.box(0, 40, 13, 26, 43, 17, T); return dress({ vox: v, size: .2, origin: [0, 41.5, 15] }, SG.trestle); }
export function wheel() {
  const v = new Vox(58, 58, 12), r = rng(6); for (let y = 0; y < 58; y++) for (let x = 0; x < 58; x++) { const a = x - 28.5, b = y - 28.5, d = Math.hypot(a, b), t = Math.atan2(b, a), spoke = Math.abs(Math.sin(t * 4)) * d / 4 < 1.15 && d < 24, vane = d > 18 && d < 28.5 && Math.abs(Math.sin(t * 8)) * d / 8 < .95;
    if (vane) v.box(x, y, 1, x + 1, y + 1, 11, () => BARK(r())); for (const z of [1, 10]) if ((d > 20.5 && d < 24.5) || spoke) v.set(x, y, z, d > 20 ? TIMBER2 : TIMBER); if (d < 3.4) v.box(x, y, 0, x + 1, y + 1, 12, TIMBER); }
  return dress({ vox: v, size: .2, origin: [29, 29, 6] }, SG.waterwheel);
}

// ---------- people ----------
// Limbs are separate block models joined at hip, knee, shoulder, elbow, waist and neck.
const S = .05, SKIN = mix('#e0a982', '#d79d76'), BOOT = mix('#4a3324', '#3e2a1e');
const part = (x, y, z, org, f) => { const v = new Vox(x, y, z); f(v); return mesh(v, S, org); };
export function humanParts(o) {
  const r = rng(o.seed ?? 1), C = mix(...o.coat), T = mix(...o.trim), P = mix(...o.pants), H = mix(...o.hair), c = () => C(r()), t = () => T(r()), p = () => P(r()), h = () => H(r()), s = () => (o.skin ? col(o.skin) : SKIN(r())), BT = o.boot ? mix(...o.boot) : BOOT, SH = o.shirt && mix(...o.shirt), LK = o.locks && mix(...o.locks), TP = o.locks && mix(...(o.tips || o.locks)), lock = (y, x = 0) => (y + Math.sin(x * 2.1) * .16 > .42 ? LK(r()) : TP(r()));
  const g = {};
  g.torso = part(11, 13, 8, [5.5, 0, 3.5], v => { v.box(0, 0, 0, 11, 13, 7, c); if (LK) for (const x of [0, 9]) v.box(x, 4 + (x ? 1 : 0), 7, x + 2, 13, 8, (a, y) => lock((y - 4) / 9, a));
    if (o.knit) { v.box(0, 0, 0, 11, 2, 7, (x, y, z) => ((x + z) % 2 ? t() : c())); v.box(1, 12, 1, 10, 13, 6, t); v.box(4, 12, 6, 7, 13, 7, t); return; } // a jumper: ribbed hem and collar, no belt
    if (SH) { v.box(3, 0, 6, 8, 13, 7, () => SH(r())); v.box(4, 11, 6, 7, 13, 7, s); v.box(3, 11, 6, 4, 13, 7, () => SH(r())); v.box(7, 11, 6, 8, 13, 7, () => SH(r())); v.box(2, 0, 6, 3, 13, 7, t); v.box(8, 0, 6, 9, 13, 7, t); v.box(1, 12, 1, 10, 13, 6, t); return; } /* a coat worn open */ v.box(5, 0, 6, 6, 13, 7, t); v.box(0, 0, 0, 11, 2, 7, () => BOOT(r())); v.box(4, 0, 6, 7, 2, 7, GOLD); v.box(1, 12, 1, 10, 13, 6, t); });
  g.skirt = part(12, 7, 3, [6, 7, 1.5], v => { if (o.knit) { v.box(1, 5, 0, 11, 7, 3, p); return; } v.box(0, 0, 0, 12, 7, 3, c); v.box(0, 0, 0, 12, 1, 3, t); });
  g.head = part(11, 11, 11, [5.5, 0, 5.5], v => { v.box(1, 0, 1, 10, 9, 10, s); v.box(0, 5, 0, 11, 11, 9, h); v.box(0, 2, 0, 11, 6, 4, h); v.box(0, 8, 0, 11, 11, 11, (x) => (r() < .8 ? H(r()) : undefined)); v.box(1, 0, 9, 10, 8, 10, s); for (const x of [3, 7]) { v.box(x, 4, 9, x + 1, 6, 10, col('#3a2a22')); v.set(x, 6, 9, H(.1)); } v.set(5, 3, 10, SKIN(.9)); v.box(4, 1, 9, 7, 2, 10, col('#b86a55')); });
  g.armU = part(4, 7, 5, [2, 6, 2.5], v => { v.box(0, 0, 0, 4, 7, 5, c); if (!o.knit) v.box(0, 6, 0, 4, 7, 5, t); });
  g.armL = part(4, 7, 4, [2, 7, 2], v => { v.box(0, 2, 0, 4, 7, 4, o.sleeve ? () => col(o.sleeve) : c); v.box(0, o.knit ? 2 : 3, 0, 4, o.knit ? 3 : 4, 4, t); v.box(0, 0, 0, 4, 2, 4, s); });
  g.legU = part(5, 8, 5, [2.5, 8, 2.5], v => v.box(0, 0, 0, 5, 8, 5, p));
  g.legL = part(5, 9, 7, [2.5, 9, 2.5], v => { const k = o.boot ? 3 : 6; v.box(0, k - 1, 0, 5, 9, 5, p); v.box(0, 0, 0, 5, k, 5, () => BT(r())); if (!o.boot) v.box(0, 5, 0, 5, 6, 5, () => col('#6b4a33')); v.box(0, 0, 0, 5, 2, 7, () => BT(r())); if (o.boot) v.box(0, 0, 0, 5, 1, 7, () => col(o.sole || '#3a2a20')); });
  if (LK && !o.pack) g.pack = part(11, 12, 3, [5.5, 6, 2], v => { for (let x = 0; x < 11; x++) for (let y = Math.round(1.5 + Math.sin(x * 1.9) * 1.3); y < 12; y++) for (let z = 0; z < 3; z++) if (!((x === 0 || x === 10) && z === 0) && (z || Math.sin(y * .9 + x * .5) > -.5)) v.set(x, y, z, lock(y / 12, x)); }); // long hair down the back, loose enough to swing
  if (o.pack) g.pack = part(13, 16, 8, [6.5, 8, 8], v => { const L = mix('#6d4a2f', '#5e3f28', '#7a5536'); v.box(1, 0, 2, 12, 12, 8, () => L(r())); v.box(2, 1, 0, 11, 6, 2, () => L(r())); v.box(1, 9, 1, 12, 12, 2, () => L(r())); for (const x of [3, 9]) v.box(x, 1, 0, x + 1, 12, 2, col('#3b281b')); v.set(6, 6, 0, GOLD); v.set(6, 5, 0, GOLD); if (o.bedroll) { v.box(0, 12, 2, 13, 16, 7, (x, y) => (x === 3 || x === 9 ? col('#6b4a33') : (x === 0 || x === 12) && y > 12 && y < 15 ? col('#a8895f') : mix('#e0cfa8', '#d3c096')(r()))); } });
  return g;
}
// A small, slim terrier: caramel back, white chest and stockings, white muzzle and blaze, tipped ears, white-tipped tail.
export const DOG = .024;
export function dogParts() {
  const r = rng(9), T = mix('#bb8850', '#b07d46', '#c5935c'), K = mix('#86603f', '#785436'), W = mix('#f6f1e8', '#ece5d9', '#fffdf8'), t = () => T(r()), k = () => K(r()), w = () => W(r()), N = col('#1c1716'), PINK = col('#d99a90'), g = {};
  const p = (x, y, z, o, f) => { const v = new Vox(x, y, z); f(v); return mesh(v, DOG, o); };
  g.body = p(9, 11, 23, [4.5, 5, 11.5], v => { for (let z = 0; z < 23; z++) { // rump, tucked waist, deep chest
    const lo = z < 5 ? 3 : z < 8 ? 4 : z < 12 ? 4 - (z - 8) / 4 : z < 15 ? 2 : 1, hi = z < 6 ? 11 : z < 16 ? 10 : 11, e = z === 0 || z === 22 ? 2 : z > 5 && z < 13 ? 1 : 0;
    for (let y = Math.round(lo); y < hi; y++) for (let x = e; x < 9 - e; x++) { if ((y === hi - 1 || y === Math.round(lo)) && (x === e || x === 8 - e)) continue; const bib = z > 18 + (y > 7 ? 2 : 0) || (z > 15 && y < 4), belly = y < lo + 1.5 && z > 4; v.set(x, y, z, bib || belly ? w() : y === hi - 1 && r() < .4 ? k() : t()); } } });
  g.neck = p(6, 11, 6, [3, 0, 3], v => { v.box(0, 0, 0, 6, 11, 6, (x, y, z) => (z > 3 || (z > 2 && (x === 0 || x === 5)) ? w() : t())); v.box(0, 5, 0, 6, 7, 6, (x, y, z) => ((x + z + y) % 3 === 0 ? col('#c2352f') : N)); v.box(2, 3, 5, 4, 5, 6, GOLD); });
  g.head = p(9, 9, 14, [4.5, 2, 3], v => {
    v.box(1, 0, 0, 8, 8, 7, t); v.box(0, 1, 1, 9, 6, 6, t); v.box(2, 7, 1, 7, 9, 6, t); v.box(1, 0, 2, 8, 1, 7, w); // skull
    v.box(2, 0, 7, 7, 4, 10, w); v.box(3, 0, 10, 6, 3, 12, w); v.box(3, 4, 7, 6, 5, 9, t); v.box(3, 3, 10, 6, 4, 11, w); // muzzle
    v.box(3, 3, 11, 6, 4, 12, N); v.box(3, 2, 12, 6, 3, 13, N); v.set(4, 1, 12, N); v.set(2, 0, 9, N); v.set(6, 0, 9, N); // nose and lips
    for (const x of [2, 6]) { v.box(x, 4, 6, x + 1, 6, 7, N); v.set(x === 2 ? 1 : 7, 4, 6, k()); v.set(x === 2 ? 1 : 7, 5, 6, k()); } // dark eyes, softly rimmed
    v.box(4, 5, 6, 5, 8, 7, w); v.box(4, 8, 3, 5, 9, 6, w); }); // blaze
  g.ear = p(6, 6, 2, [3, 0, 1], v => v.box(0, 0, 0, 6, 6, 2, (x, y, z) => (z && x > 0 && x < 5 ? PINK : k())));
  g.earTip = p(6, 6, 2, [3, 0, 1], v => { for (let y = 0; y < 6; y++) { const e = Math.floor(y / 2); v.box(e, y, 0, 6 - e, y + 1, 2, (x, Y, z) => (z && y < 3 && x > e && x < 5 - e ? PINK : k())); } });
  g.legF = p(3, 7, 4, [1.5, 6, 2], v => v.box(0, 0, 0, 3, 7, 4, (x, y) => (y > 3 ? t() : w()))); g.legB = p(3, 7, 5, [1.5, 6, 2.5], v => v.box(0, 0, 0, 3, 7, 5, (x, y, z) => (y > 1 || z < 2 ? t() : w())));
  g.shin = p(3, 6, 5, [1.5, 6, 1.5], v => { v.box(0, 0, 0, 3, 6, 3, w); v.box(0, 0, 0, 3, 1, 5, w); });
  g.tail = p(3, 5, 3, [1.5, 0, 1.5], v => v.box(0, 0, 0, 3, 5, 3, t)); g.tailDark = p(2, 5, 2, [1, 0, 1], v => v.box(0, 0, 0, 2, 5, 2, k)); g.tailTip = p(2, 5, 2, [1, 0, 1], v => v.box(0, 0, 0, 2, 5, 2, w)); return g;
}
// A painted shop board with block letters and a paw print at each end
const FONT = { K: '10001 10010 10100 11000 10100 10010 10001', P: '11110 10001 10001 11110 10000 10000 10000', U: '10001 10001 10001 10001 10001 10001 01110', ' ': '00 00 00 00 00 00 00', F: '11111 10000 10000 11110 10000 10000 10000', G: '01111 10000 10000 10011 10001 10001 01111', M: '10001 11011 10101 10101 10001 10001 10001', C: '01110 10001 10000 10000 10000 10001 01110', H: '10001 10001 10001 11111 10001 10001 10001', A: '01110 10001 10001 11111 10001 10001 10001', R: '11110 10001 10001 11110 10100 10010 10001', L: '10000 10000 10000 10000 10000 10000 11111', I: '111 010 010 010 010 010 111', E: '11111 10000 10000 11110 10000 10000 11111', S: '01111 10000 10000 01110 00001 00001 11110', O: '01110 10001 10001 10001 10001 10001 01110', W: '10001 10001 10001 10101 10101 11011 10001', N: '10001 11001 10101 10101 10011 10001 10001', T: '11111 00100 00100 00100 00100 00100 00100', "'": '1 1 0 0 0 0 0' };
const PAW = '0100010 0101010 0001000 1000001 0011100 0111110 0110110';
export function shopSign(text, plain) { // plain: a bare wooden trail sign
  const rows = [...(plain ? [] : [PAW]), ...[...text].map(c => FONT[c]), ...(plain ? [] : [PAW])].map(g => g.split(' ')), w = rows.reduce((a, g) => a + g[0].length + 1, 3) + 4, v = new Vox(w + 2, 15, 4), r = rng(21);
  v.box(0, 0, 0, w + 2, 15, 2, plain ? TIMBER : GOLD); v.box(1, 1, 0, w + 1, 14, 3, () => (plain ? (r() < .5 ? TIMBER2 : col('#6b4c36')) : BLUE(r()))); let x = 4;
  rows.forEach((g, i) => { g.forEach((row, j) => [...row].forEach((b, k) => { if (b === '1') v.set(x + k, 10 - j, 3, !plain && (i === 0 || i === rows.length - 1) ? GOLD : col('#fff3d6')); })); x += g[0].length + 1 + (i === 0 || i === rows.length - 2 ? 1 : 0); });
  return dress({ vox: v, size: .08, origin: [v.nx / 2, 0, 0] }, P => TH.shopSign(P, { w: w + 2, rows, plain, text }));
}

// ---------- the cabin, the woods and the Ancient Ring ----------
// small things that stand against a wall, back edge at z = 0
export function lean(kind) {
  const r = rng(900 + kind * 17); let v; const LF = mix('#4f7f38', '#5c8f40', '#467232');
  if (kind === 0) { v = new Vox(18, 9, 8); for (const [x, z, R] of [[4, 3.6, 3.8], [9, 4, 4], [14, 3.6, 3.7]]) v.ball(x, 3.4, z, R, () => LF(r()), 1.05); for (let i = 0; i < 16; i++) { const x = 1 + (r() * 16 | 0); for (let y = 8; y > 2; y--) if (v.get(x, y, 5)) { v.set(x, y, 5, col(r() < .5 ? '#f2d4e0' : '#e8a0b8')); break; } } }
  if (kind === 1) { v = new Vox(20, 7, 6); v.box(0, 0, 0, 20, 2, 6, () => STONE(r())); v.box(1, 1, 1, 19, 2, 5, col('#4b3524')); const F = ['#d9455f', '#f0c23c', '#f4f0e6', '#8a5cc8'].map(c => col(c)); for (let x = 1; x < 19; x++) for (let z = 1; z < 5; z++) if (r() < .6) { const h = 2 + (r() * 3 | 0); v.box(x, 2, z, x + 1, h, z + 1, LF(r())); if (r() < .55) v.set(x, h, z, F[(x / 5 | 0) % 4]); } }
  if (kind === 2) { v = new Vox(20, 13, 7); for (let y = 0; y < 4; y++) for (let x = 0; x < 6; x++) { const X = 1 + x * 3 + (y & 1), Y = y * 3; if (X > 17) continue; v.box(X, Y, 1, X + 2, Y + 2, 7, () => TIMBER2); v.box(X, Y, 6, X + 2, Y + 2, 7, () => (r() < .6 ? col('#c49a68') : col('#b08655'))); } v.box(1, 0, 1, 19, 11, 5, (x, y, z) => (v.get(x, y, z) ? undefined : col('#4a3324'))); v.box(0, 0, 1, 1, 12, 6, TIMBER); v.box(19, 0, 1, 20, 12, 6, TIMBER); }
  if (kind === 3) { v = new Vox(16, 11, 9); for (let k = 0; k < 8; k++) v.ball(4, k + .5, 4.5, k === 0 || k === 7 ? 3 : 3.7, k === 2 || k === 5 ? col('#3d3a3a') : BARK(r()), .14); v.box(9, 0, 1, 15, 6, 7, (x, y, z) => ((y === 0 || y === 5) || x === 9 || x === 14 ? TIMBER2 : col('#8a6242'))); }
  return dress({ vox: v, size: .13, origin: [v.nx / 2, 0, 0], w: v.nx * .13, d: v.nz * .13 }, TH['lean' + kind], 40 + kind);
}
const LOGS = mix('#7a5638', '#6d4b30', '#866042'), PLANK = mix('#9a7550', '#8c6845', '#a5805a'), GLYPHC = col('#41f0e0', 1);
export const GLYPHS = [ // sun, water, mountain, eye
  '0001000 0100010 0011100 1011101 0011100 0100010 0001000', '0000000 0100010 1010101 0001000 0100010 1010101 0001000', '0001000 0010100 0010100 0100010 0101010 1000001 1111111', '0000000 0011100 0100010 1001001 0100010 0011100 0000000'].map(g => g.split(' '));
export function cabin() { // 9 by 7.5 m, door towards -z; the roof is a second model so it can lift away
  const W = 36, D = 30, r = rng(501), v = new Vox(W, 20, D), X = W / 2, logc = y => (y % 3 === 0 ? TIMBER : LOGS(r()));
  v.box(0, 0, 0, W, 5, D, () => STONE(r())); v.box(0, 5, 0, W, 6, D, (x, y, z) => (z % 4 === 0 ? TIMBER2 : PLANK(r())));
  v.box(0, 6, 0, W, 18, D, (x, y, z) => (x < 2 || z < 2 || x > W - 3 || z > D - 3 ? logc(y) : 0));
  for (const x of [0, W - 2]) for (const z of [0, D - 2]) v.box(x, 6, z, x + 2, 19, z + 2, TIMBER);
  for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) if ((x === 0 || z === 0 || x === W - 1 || z === D - 1) && !(z === 0 && x > 13 && x < 22)) v.box(x, 6, z, x + 1, 7 + (r() < .35 ? 1 : 0), z + 1, () => STONE(r()));
  v.box(14, 6, 0, 22, 17, 2, TIMBER); v.box(15, 6, 0, 21, 16, 2, 0);
  const pane = col('#ffe2a0', .62); for (const [x, z, a] of [[0, 11, 1], [W - 2, 4, 1], [6, 0, 0], [26, 0, 0]]) { if (a) { v.box(x, 9, z - 1, x + 2, 15, z + 7, TIMBER); v.box(x, 10, z, x + 2, 14, z + 6, (q, y, k) => (k === z + 3 || y === 12 ? TIMBER2 : pane)); } else { v.box(x - 1, 9, z, x + 7, 15, z + 2, TIMBER); v.box(x, 10, z, x + 6, 14, z + 2, (q, y) => (q === x + 3 || y === 12 ? TIMBER2 : pane)); } }
  const bare = new Vox(W, 20, D); bare.d.set(v.d); // the furniture below is only there to bump into; craft.js draws it
  v.box(30, 6, 12, 34, 18, 22, () => STONE(r())); v.box(29, 12, 12, 34, 13, 22, () => PALE(r())); v.box(30, 6, 15, 33, 11, 19, 0); v.box(29, 6, 14, 31, 7, 20, () => PALE(r())); // hearth
  const rug = [col('#8f2f2a'), col('#c79a4a'), col('#2f4a78')]; v.box(12, 5, 8, 25, 6, 19, (x, y, z) => { const e = Math.min(x - 12, 24 - x, z - 8, 18 - z); return e === 0 ? rug[1] : e === 1 ? rug[2] : (x + z) % 6 === 0 ? rug[1] : rug[0]; });
  for (const [z, c, w] of [[18, '#2f4a78', 7], [4, '#8c2f2a', 5]]) { v.box(2, 6, z, 12, 8, z + w, TIMBER2); v.box(2, 8, z, 12, 9, z + w, (x) => (x < 4 ? col('#f5dfba') : col(c))); v.box(2, 6, z, 3, 11, z + w, TIMBER); v.box(2, 9, z + 1, 4, 10, z + w - 1, col('#fbe4bd')); }
  v.box(22, 10, 23, 29, 11, 28, () => PLANK(r())); for (const x of [22, 28]) for (const z of [23, 27]) v.box(x, 6, z, x + 1, 10, z + 1, TIMBER); v.box(24, 11, 25, 26, 12, 27, col('#c9b48e')); v.set(27, 11, 24, col('#d8402c')); // table, bread, apple
  for (const y of [9, 13]) v.box(13, y, 26, 21, y + 1, 28, () => PLANK(r())); for (const x of [13, 20]) v.box(x, 6, 26, x + 1, 17, 28, TIMBER); // the shelf for what you bring home
  const R = new Vox(W + 8, 34, D + 8), sh = ROOF[2]; for (let i = 0; i < D / 2 + 4; i++) for (const s of [0, 1]) { const z = s ? D + 7 - i : i; R.box(0, i, z, W + 8, i + 2, z + 1, () => (r() < .12 ? MOSS(r()) : sh(r()))); if (i > 4) for (const x of [4, W + 2]) R.box(x, 4, z, x + 2, i, z + 1, (q, y) => logc(y)); }
  R.box(34, 2, 18, 40, 33, 26, () => STONE(r())); R.box(36, 31, 20, 38, 34, 24, 0);
  const under = Object.assign(new Vox(1, 1, 1), bare); void under; dress({ vox: bare, size: .25 }, SG.cabin); dress({ vox: R, size: .25 }, P => SG.cabinRoof(P, { w: W + 8, d: D + 8 }));
  return { vox: v, bare, size: .25, origin: [X, 5, D / 2], roof: { vox: R, size: .25, origin: [X + 4, -10, D / 2 + 4] }, smoke: [4.5, 10.8, .75] };
}
export const cabinDoor = () => { const v = new Vox(6, 10, 1), r = rng(8); v.box(0, 0, 0, 6, 10, 1, (x, y) => (y === 1 || y === 8 ? TIMBER : PLANK(r()))); v.set(4, 5, 0, GOLD); return dress({ vox: v, size: .25, origin: [0, 0, .5] }, SG.cabinDoor); };
export const board = () => { const v = new Vox(14, 1, 4), r = rng(3); v.box(0, 0, 0, 14, 1, 4, () => (r() < .5 ? TIMBER2 : PLANK(r()))); return dress({ vox: v, size: .08, origin: [0, 0, 2] }, SG.board); };
export function chest() { // long side along x, front towards +z; the lid is its own piece, hinged along the back
  const W = 20, D = 12, r = rng(77), iron = mix('#4a4d57', '#3f424c', '#565a66'), wood = mix('#7a4f2e', '#6c4527', '#885a36'), b = new Vox(W, 9, D), l = new Vox(W, 7, D);
  const band = x => x === 0 || x === W - 1 || x === 5 || x === 14;
  b.box(0, 0, 0, W, 8, D, (x, y, z) => (y === 0 || band(x) ? iron(r()) : y === 4 ? TIMBER2 : wood(r()))); b.box(0, 8, 0, W, 9, D, () => iron(r())); b.box(2, 2, 2, W - 2, 9, D - 2, 0);
  const wool = [col('#8f2f2a'), col('#c79a4a')]; b.box(2, 1, 2, W - 2, 3, D - 2, (x, y, z) => ((x + z) % 5 === 0 ? wool[1] : wool[0])); b.box(3, 3, 3, 7, 4, 9, col('#2f4a78')); b.box(3, 4, 4, 7, 5, 8, col('#e6d8b8')); for (let i = 0; i < 7; i++) b.set(13 + (i >> 1), 3, 3 + i, col('#e6d8b8')); // blanket, two books, a rolled map
  for (const x of [1, W - 2]) for (const z of [1, D - 2]) b.set(x, 8, z, GOLD);
  for (let y = 0; y < 7; y++) for (let z = 0; z < D; z++) { const a = (z + .5 - D / 2) / (D / 2), h = y < 2 || Math.hypot(a, (y - 1) / 5.6) < 1.02, h2 = y < 1 ? z < 1 || z > D - 2 : Math.hypot(a * 1.22, (y - 1) / 4.4) >= 1.0 || y > 5; if (h && (h2 || y > 5)) for (let x = 0; x < W; x++) l.set(x, y, z, band(x) || y === 0 ? iron(r()) : wood(r())); if (h) for (const x of [0, W - 1]) l.set(x, y, z, iron(r())); }
  b.box(8, 5, D - 1, 12, 9, D, GOLD); b.box(9, 6, D - 1, 11, 8, D, GLYPHC); l.box(9, 0, D - 1, 11, 2, D, GOLD);
  dress({ vox: b, size: .068 }, SG.storyChest); dress({ vox: l, size: .068 }, SG.storyLid);
  return { vox: b, size: .068, origin: [W / 2, 0, D / 2], lid: { vox: l, size: .068, origin: [W / 2, 0, 0] }, w: W * .068, d: D * .068, h: 9 * .068 };
}
export function relic() { const v = new Vox(11, 11, 3), r = rng(5); for (let y = 0; y < 11; y++) for (let x = 0; x < 11; x++) { const d = Math.hypot(x - 5, y - 5); if (d < 5.4 && d > 2.2) v.box(x, y, 0, x + 1, y + 1, 3, (X, Y, z) => (z === 1 ? STONE(r()) : Math.abs(d - 3.8) < .7 ? GLYPHC : STONE(r()))); } return dress({ vox: v, size: .045, origin: [5.5, 5.5, 1.5] }, SG.relic); }
export function fallenTree() { const v = new Vox(40, 9, 9), r = rng(14); for (let x = 0; x < 40; x++) for (let y = 0; y < 9; y++) for (let z = 0; z < 9; z++) { const d = Math.hypot(y - 4, z - 4); if (d < 3.6 - x * .03) v.set(x, y, z, x === 0 || x === 39 ? (d < 1.5 ? col('#c9a777') : col('#b08d5f')) : y > 5 && r() < .5 ? MOSS(r()) : BARK(r())); } for (const x of [9, 22, 31]) v.box(x, 5, 3, x + 2, 9, 5, () => BARK(r())); return dress({ vox: v, size: .22, origin: [20, 1, 4.5] }, SG.fallenTree); }
export function tent() { const v = new Vox(28, 18, 26), r = rng(15), C = mix('#c9b98f', '#bcab80', '#d3c49c'); for (let i = 0; i < 14; i++) for (const x of [i, 27 - i]) v.box(x, i, 0, x + 1, i + 2, 26, () => (r() < .05 ? 0 : C(r()))); v.box(13, 0, 0, 15, 17, 1, TIMBER); v.box(13, 0, 25, 15, 17, 26, TIMBER); v.box(6, 0, 4, 12, 2, 20, col('#6b4a7a')); return dress({ vox: v, size: .1, origin: [14, 0, 13] }, SG.tent); }
export function embers() { const v = new Vox(12, 6, 12), r = rng(16); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; v.box(6 + Math.cos(a) * 5 - .5, 0, 6 + Math.sin(a) * 5 - .5, 6 + Math.cos(a) * 5 + 1, 2, 6 + Math.sin(a) * 5 + 1, () => STONE(r())); } v.box(3, 0, 5, 9, 2, 7, TIMBER); v.box(5, 0, 3, 7, 3, 9, TIMBER2); v.set(5, 2, 5, col('#ff7a2a', 1)); v.set(7, 1, 6, col('#ff7a2a', 1)); return dress({ vox: v, size: .1, origin: [6, 0, 6] }, SG.embers); }
export function pillar() { const n = 11, v = new Vox(n, 26, n), r = rng(17); v.box(1, 0, 1, n - 1, 24, n - 1, () => (r() < .06 ? MOSS(r()) : PALE(r()))); v.box(0, 0, 0, n, 3, n, () => STONE(r())); v.box(0, 22, 0, n, 25, n, () => STONE(r())); v.box(2, 25, 2, 9, 26, 9, () => MOSS(r()));
  GLYPHS.forEach((g, f) => g.forEach((row, j) => [...row].forEach((b, i) => { if (b !== '1') return; const y = 17 - j, a = i + 2, m = n - 1 - a; if (f === 0) v.set(a, y, n - 2, GLYPHC); if (f === 1) v.set(n - 2, y, m, GLYPHC); if (f === 2) v.set(m, y, 1, GLYPHC); if (f === 3) v.set(1, y, a, GLYPHC); }))); return dress({ vox: v, size: .13, origin: [n / 2, 1, n / 2] }, SG.pillar); }
export function slab(order) { const v = new Vox(31, 14, 5), r = rng(18); v.box(0, 0, 0, 31, 13, 4, (x, y) => ((x < 2 && y > 9) || (x > 28 && y > 7) || r() < .02 ? 0 : STONE(r()))); order.forEach((g, k) => GLYPHS[g].forEach((row, j) => [...row].forEach((b, i) => { if (b === '1') v.set(3 + k * 9 + i, 10 - j, 3, GLYPHC); }))); return dress({ vox: v, size: .07, origin: [15.5, 0, 2] }, P => SG.slab(P, order)); }
export function altar() { const v = new Vox(20, 11, 20), r = rng(19); v.box(0, 0, 0, 20, 2, 20, () => STONE(r())); v.box(2, 2, 2, 18, 4, 18, () => STONE(r())); v.box(5, 4, 5, 15, 9, 15, () => PALE(r())); v.box(4, 9, 4, 16, 11, 16, () => PALE(r())); v.box(7, 10, 9, 13, 11, 11, 0); v.box(3, 3, 3, 17, 4, 17, (x, y, z) => ((x === 3 || x === 16 || z === 3 || z === 16) ? GLYPHC : undefined)); return dress({ vox: v, size: .12, origin: [10, 1, 10] }, SG.altar); }
export function waystone() { const v = new Vox(7, 13, 5), r = rng(20); v.box(0, 0, 0, 7, 12, 5, (x, y) => (y > 9 && Math.abs(x - 3) > 12 - y ? 0 : r() < .15 ? MOSS(r()) : STONE(r()))); for (const [x, y] of [[3, 9], [2, 8], [4, 8], [1, 7], [5, 7], [3, 7], [3, 6], [3, 5], [3, 4]]) { v.set(x, y, 4, GLYPHC); v.set(x, y, 0, GLYPHC); } return dress({ vox: v, size: .12, origin: [3.5, 1, 2.5] }, SG.waystone); }
export function keepsake(i) { // eight small finds
  const v = new Vox(9, 11, 5), c = h => col(h), g = c('#e8b440'), b = c('#b98a3a');
  [() => { v.box(3, 0, 1, 4, 3, 3, c('#29426c')); v.box(5, 0, 1, 6, 3, 3, c('#29426c')); v.box(3, 3, 1, 6, 7, 3, c('#b0322c')); v.box(3, 7, 1, 6, 9, 3, c('#e0a982')); v.box(3, 9, 1, 6, 11, 3, c('#2b2422')); v.box(7, 2, 1, 8, 9, 2, b); },
    () => { v.box(2, 0, 0, 7, 5, 5, g); v.box(3, 5, 1, 6, 6, 4, b); v.box(4, 6, 2, 5, 8, 3, g); },
    () => { v.ball(4.5, 4.5, 2.5, 4, (x, y, z) => (z === 2 ? (Math.hypot(x - 4, y - 4) < 2 ? b : g) : undefined)); },
    () => { v.box(2, 3, 2, 7, 5, 4, c('#f4ecd8')); for (const x of [1, 6]) for (const y of [2, 4]) v.box(x, y, 1, x + 2, y + 2, 4, c('#fff8e8')); },
    () => { v.box(1, 2, 1, 8, 4, 3, c('#8a6242')); v.box(2, 3, 1, 3, 4, 3, c('#2b2422')); v.box(4, 3, 1, 5, 4, 3, c('#2b2422')); v.box(7, 1, 1, 9, 5, 3, g); },
    () => { v.box(4, 3, 2, 5, 11, 3, b); v.ball(4.5, 2.5, 2.5, 2.6, g); },
    () => { v.ball(4.5, 4.5, 2.5, 4, (x, y, z) => (z === 2 ? ((x + y) % 3 ? c('#a32a24') : c('#c33c34')) : z === 3 && Math.abs(x - 4) + Math.abs(y - 4) < 3 ? g : undefined)); },
    () => { v.box(4, 0, 2, 5, 5, 3, c('#4c7d30')); v.ball(4.5, 7, 2.5, 2.8, () => c('#5a7ff0')); v.set(4, 7, 4, g); }][i]();
  return { vox: v, size: .05, origin: [4.5, 0, 2.5] };
}
export { S as BODY };
