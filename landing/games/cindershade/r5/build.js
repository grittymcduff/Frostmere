// Buildings made of separate pieces that hold each other up, and the physics of them coming down.
import { THREE, G, U, use, clamp, rng, rr, R, smooth, noise, lerp } from './core.js';
import { hAt, rubble, addRubble, PL, pathAt, nAt } from './world.js';
import { P } from './fx.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export const pieces = []; const CELL = 8, grid = new Map(), moving = new Set(), queue = []; let meshes;
const ck = (x, z) => (Math.floor(x / CELL) + 200) * 1000 + Math.floor(z / CELL) + 200;
export const cellAt = (x, z) => grid.get(ck(x, z));
const enter = p => { const r = p.r; p.cells = []; for (let i = Math.floor((p.p.x - r) / CELL); i <= (p.p.x + r) / CELL; i++) for (let j = Math.floor((p.p.z - r) / CELL); j <= (p.p.z + r) / CELL; j++) { const k = (i + 200) * 1000 + j + 200; let c = grid.get(k); if (!c) grid.set(k, c = new Set()); c.add(p); p.cells.push(c); } };
const leave = p => { p.cells?.forEach(c => c.delete(p)); p.cells = null; };
const seen = new Set();
export function piecesNear(x, z, r, fn) { seen.clear(); for (let i = Math.floor((x - r) / CELL); i <= (x + r) / CELL; i++) for (let j = Math.floor((z - r) / CELL); j <= (z + r) / CELL; j++) { const c = grid.get((i + 200) * 1000 + j + 200); if (c) for (const p of c) if (!seen.has(p)) { seen.add(p); fn(p); } } }

const L = { turf: 0, dirt: 1, rock: 2, wood: 3, tile: 4, bark: 5, brick: 6 };
const q0 = new THREE.Quaternion(), e0 = new THREE.Euler(), v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), m0 = new THREE.Matrix4();
let group = null, poi = null, defs = [[], [], [], []]; const spin = []; // box, cone, boulder, keg
const place = (name, x, z, r) => { poi = { name, x, z, r, n: 0, d: 0 }; G.pois.push(poi); };
function begin(x, z, rot, y) { group = { x, z, rot, y, l: [], c: Math.cos(rot), s: Math.sin(rot) }; }
function add(layer, x, y, z, sx, sy, sz, o = {}) { // x,z centre; y = underside, in the building's own space
  const q = new THREE.Quaternion().setFromEuler(e0.set(o.rx || 0, o.ry || 0, o.rz || 0)), g = group; let hy = sy / 2; if (o.rx || o.rz) { m0.makeRotationFromQuaternion(q); const e = m0.elements; hy = Math.abs(e[1]) * sx / 2 + Math.abs(e[5]) * sy / 2 + Math.abs(e[9]) * sz / 2; }
  const cy = o.cy ?? y + hy; const p = { m: o.m || 0, layer, s: new THREE.Vector3(sx, sy, sz), lx: x, ly: cy, lz: z, hx: (o.ry ? Math.abs(Math.cos(o.ry)) * sx + Math.abs(Math.sin(o.ry)) * sz : sx) / 2, hy, hz: (o.ry ? Math.abs(Math.cos(o.ry)) * sz + Math.abs(Math.sin(o.ry)) * sx : sz) / 2, p: new THREE.Vector3(g.x + x * g.c + z * g.s, g.y + cy, g.z - x * g.s + z * g.c), q: new THREE.Quaternion().setFromAxisAngle(v0.set(0, 1, 0), g.rot).multiply(q), st: 0, dep: [], n: 0, n0: 0, free: o.free, tone: o.tone ?? .82 + R() * .36, r: Math.hypot(sx, sy, sz) / 2, ch: 0 };
  p.mass = Math.max(.4, sx * sy * sz * (layer === L.wood ? .5 : 1)); p.hard = o.hard ?? (layer === L.wood || layer === L.tile ? 5 : 8.5); g.l.push(p); return p;
}
function end() {
  const l = group.l, lo = Math.min(...l.map(p => p.ly - p.hy));
  for (const a of l) { if (a.free || a.ly - a.hy < lo + .35) { a.base = true; continue; } for (const b of l) if (b !== a && b.ly < a.ly + .01 && b.ly + b.hy > a.ly - a.hy - .3 && Math.abs(a.lx - b.lx) < a.hx + b.hx - .12 && Math.abs(a.lz - b.lz) < a.hz + b.hz - .12) { b.dep.push(a); a.n0++; } a.n = a.n0; }
  for (const p of l) if (p.base || p.n0) { if (poi) { p.poi = poi; poi.n++; } p.i = defs[p.m].length; defs[p.m].push(p); pieces.push(p); enter(p); }
}

function house(x, z, rot, w, d, seed, ruin) {
  const r = rng(seed), y = hAt(x, z) - .35, H = 2.9; begin(x, z, rot, y); const nx = Math.round(w / 1.6), nz = Math.round(d / 1.6), sx = w / nx, sz = d / nz, two = r() < .45 && !ruin ? 2 : 1;
  for (let i = 0; i < nx; i++) for (const s of [-1, 1]) add(L.brick, -w / 2 + sx * (i + .5), 0, s * d / 2, sx, .95, .5); for (let i = 0; i < nz; i++) for (const s of [-1, 1]) add(L.brick, s * w / 2, 0, -d / 2 + sz * (i + .5), .5, .95, sz);
  for (let f = 0; f < two; f++) {
    const by = .95 + f * (H + .25); for (let i = 0; i < nx; i++) for (const s of [-1, 1]) { const k = -w / 2 + sx * (i + .5), door = !f && s > 0 && i === (nx >> 1), win = r() < .3; if (door || (ruin && r() < .35)) continue; if (win) { add(L.wood, k, by, s * d / 2, sx, H * .36, .2); add(L.wood, k - sx * .4, by + H * .36, s * d / 2, sx * .2, H * .4, .22); add(L.wood, k + sx * .4, by + H * .36, s * d / 2, sx * .2, H * .4, .22); add(L.wood, k, by + H * .76, s * d / 2, sx, H * .24, .2); } else add(L.wood, k, by, s * d / 2, sx, H, .2, { tone: .9 + r() * .5 }); }
    for (let i = 0; i < nz; i++) for (const s of [-1, 1]) if (!(ruin && r() < .35)) add(L.wood, s * w / 2, by, -d / 2 + sz * (i + .5), .2, H, sz, { tone: .9 + r() * .5 });
    for (const a of [-1, 1]) for (const b of [-1, 1]) add(L.wood, a * w / 2, by, b * d / 2, .34, H, .34, { tone: .55 }); for (const s of [-1, 1]) { add(L.wood, 0, by + H, s * d / 2, w + .4, .25, .3, { tone: .55 }); add(L.wood, s * w / 2, by + H, 0, .3, .25, d, { tone: .55 }); }
  }
  const ry = .95 + two * (H + .25), rise = d * .62, sl = Math.atan2(rise, d / 2), len = Math.hypot(rise, d / 2) + .6; for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const hh = rise * (1 - (k + .5) / 3), ww = d * (1 - (k + .5) / 3); if (ww > .3) add(L.wood, s * w / 2, ry + rise * k / 3, 0, .18, rise / 3, ww, { tone: 1.1 }); }
  if (!(ruin && r() < .6)) for (let i = 0; i < nx; i++) for (const s of [-1, 1]) { if (ruin && r() < .4) continue; add(L.tile, -w / 2 + sx * (i + .5), 0, s * (d / 4 + .12), sx * 1.03, .16, len, { rx: s * sl, cy: ry + rise / 2 - .08 }); }
  if (r() < .8) for (let k = 0; k < 7; k++) add(L.brick, w / 2 + .55, k * 1.35, d * .18, 1, 1.35, 1.1); end();
}
function tower(x, z, y, rad, n, courses, ch, roof, o = {}) {
  begin(x, z, o.rot || 0, y); const w = 2 * Math.PI * rad / n * 1.02; for (let c = 0; c < courses; c++) for (let i = 0; i < n; i++) { const a = (i + (c % 2) * .5) / n * 6.2832; if (o.ruin && c > courses * .55 && noise(a * .8 + x, c * .3) > .02) continue; if (c === 1 && o.slit && i % 3 === 0) continue; add(L.brick, Math.cos(a) * rad, c * ch, Math.sin(a) * rad, w, ch, o.th || 1.3, { ry: Math.PI / 2 - a }); }
  const top = courses * ch; if (!o.ruin) { for (let i = 0; i < n; i++) { const a = i / n * 6.2832; add(L.brick, Math.cos(a) * rad * 1.1, top, Math.sin(a) * rad * 1.1, w * 1.1, .7, (o.th || 1.3) * 1.3, { ry: Math.PI / 2 - a }); if (!roof && i % 2) add(L.brick, Math.cos(a) * rad * 1.12, top + .7, Math.sin(a) * rad * 1.12, w * .9, 1.4, .8, { ry: Math.PI / 2 - a }); } if (roof) { add(L.tile, 0, top + .7, 0, rad * 2.7, roof, rad * 2.7, { m: 1 }); } } end();
}
function wall(x0, z0, x1, z1, y, h, th = 2.4) { // long curtain wall
  const l = Math.hypot(x1 - x0, z1 - z0), n = Math.round(l / 4), w = l / n; begin((x0 + x1) / 2, (z0 + z1) / 2, -Math.atan2(z1 - z0, x1 - x0), y); const cs = Math.round(h / 2.6), ch = h / cs; for (let c = 0; c < cs; c++) { const off = c % 2 ? .5 : 0; for (let i = 0; i < n + (off ? 1 : 0); i++) { const half = off && (i === 0 || i === n), cx = off ? (i === 0 ? -l / 2 + w / 4 : i === n ? l / 2 - w / 4 : -l / 2 + w * i) : -l / 2 + w * (i + .5); add(L.brick, cx, c * ch, 0, half ? w / 2 : w, ch, th); } } for (let i = 0; i < n * 2; i += 2) add(L.brick, -l / 2 + w / 2 * (i + .5), h, th * .32, w * .5, 1.3, .7); end();
}
function citadel([X, Z]) {
  const y = 61.3, a = 74, b = 66; const C = [[-a, -b], [a, -b], [a, b], [-a, b]]; wall(X - a, Z - b, X + a, Z - b, y, 13); wall(X + a, Z - b, X + a, Z + b, y, 13); wall(X - a, Z + b, X - a, Z - b, y, 13); wall(X + a, Z + b, X + 10, Z + b, y, 13); wall(X - 10, Z + b, X - a, Z + b, y, 13);
  C.forEach(c => tower(X + c[0], Z + c[1], y, 7, 11, 8, 2.7, 17, { th: 1.6 })); for (const s of [-1, 1]) { tower(X + s * 11, Z + b, y, 5, 9, 9, 2.6, 13, { th: 1.5 }); tower(X + s * a, Z, y, 5.5, 9, 7, 2.6, 0, { th: 1.5 }); }
  begin(X, Z + b, 0, y); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) add(L.brick, s * 5.6, i * 2.6, 0, 1.4, 2.6, 2.6); add(L.brick, 0, 10.4, 0, 13, 2, 2.4, { hard: 13 }); for (let i = -2; i <= 2; i++) add(L.brick, i * 2.5, 12.4, 0, 1.3, 1.6, 1); end();
  const kz = Z - 22, W = 36; begin(X, kz, 0, y); const n = 9, w = W / n; for (let c = 0; c < 9; c++) for (let s = 0; s < 4; s++) for (let i = 0; i < n; i++) { if (s === 0 && c < 3 && (i === 4)) continue; if (c === 4 && i % 2) continue; const k = -W / 2 + w * (i + .5); if (s < 2) add(L.brick, k, c * 3, (s ? -1 : 1) * W / 2, w, 3, 2); else add(L.brick, (s === 2 ? 1 : -1) * W / 2, c * 3, k, 2, 3, w); }
  for (const i of [-1, 1]) for (const j of [-1, 1]) for (let c = 0; c < 9; c++) add(L.brick, i * 8, c * 3, j * 8, 2.4, 3, 2.4); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) add(L.brick, -13.5 + i * 9, 27, -13.5 + j * 9, 9, 1.4, 9, { hard: 7 }); for (let i = 0; i < 12; i++) for (const s of [-1, 1]) { add(L.brick, -16.5 + i * 3, 28.4, s * 17.4, 1.5, 1.8, 1); add(L.brick, s * 17.4, 28.4, -16.5 + i * 3, 1, 1.8, 1.5); } end();
  for (const i of [-1, 1]) for (const j of [-1, 1]) tower(X + i * 18, kz + j * 18, y, 4.4, 9, 14, 2.7, 18, { th: 1.4 }); tower(X, kz - 4, y + 28.2, 6, 10, 7, 2.6, 24, { th: 1.4 });
  for (let i = 0; i < 10; i++) { const s = i % 2 ? 1 : -1; begin(X + s * 13, Z + 14 + (i >> 1) * 10, 0, y); for (let c = 0; c < 4; c++) add(L.brick, 0, c * 2, 0, 1.5, 2, 1.5); if (i % 3) add(L.brick, 0, 8, 0, 2.2, .7, 2.2); end(); }
}
function standing(x, z, n, rad, h) { for (let i = 0; i < n; i++) { const a = i / n * 6.283; begin(x + Math.cos(a) * rad, z + Math.sin(a) * rad, -a, hAt(x + Math.cos(a) * rad, z + Math.sin(a) * rad) - .6); add(L.rock, 0, 0, 0, 1.35, h * rr(.8, 1.2), 2.4, { m: 2, rz: rr(-.09, .09), rx: rr(-.06, .06), hard: 9 }); end(); } }
function props() {
  const r = rng(12); for (let t = 0, n = 0; n < 620 && t < 9000; t++) { const x = (r() - .5) * 1900, z = (r() - .5) * 1900, h = hAt(x, z); if (h < -1.5 || pathAt(x, z) > .02 || Math.hypot(x - PL.citadel[0], z - PL.citadel[1]) < 118 || Math.hypot(x - PL.village[0], z - PL.village[1]) < 60) continue; if (noise(x / 60, z / 60) + r() * .4 < .22 && nAt(x, z).y > .87) continue; const s = .7 + Math.pow(r(), 3) * 6; begin(x, z, r() * 6, h - s * .28); add(L.rock, 0, 0, 0, s * rr(.9, 1.5), s * rr(.6, 1), s * rr(.9, 1.4), { m: 2, hard: 6 + s * 1.6, free: true }); end(); n++; }
  const g = PL.village; for (let i = 0; i < 26; i++) { const x = g[0] - 60 + (i % 7) * 3.4 + r(), z = g[1] - 46 - (i / 7 | 0) * 4 + r(); begin(x, z, r() * .4 - .2, hAt(x, z) - .25); add(L.rock, 0, 0, 0, .9, 1.1 + r() * .6, .22, { rx: rr(-.15, .15), rz: rr(-.12, .12), hard: 3 }); end(); }
}
// Soulfire kegs: knock one loose and it goes off, along with any others nearby
function keg(x, z, y) { begin(x, z, R() * 6, y ?? hAt(x, z) - .05); add(L.wood, 0, 0, 0, .95, 1.25, .95, { m: 3, hard: 2, free: true, tone: 1.2 }).boom = true; end(); }
const kegs = (x, z, n, sp = 1.3) => { for (let i = 0; i < n; i++) keg(x + (i % 3) * sp + rr(-.15, .15), z + (i / 3 | 0) * sp + rr(-.15, .15)); };
function windmill(x, z) {
  const y = hAt(x, z) - .4; tower(x, z, y, 4, 10, 7, 2.1, 6.5, { th: 1 }); const hold = group.l.filter(p => p.ly > 9 && p.lz > 1.5 && p.m === 0); begin(x, z, 0, y); const hub = add(L.wood, 0, 12.6, 5.6, .8, .8, 3, { free: true }); const bl = [hub];
  for (let k = 0; k < 4; k++) for (const [d, w] of [[2.6, .3], [6.6, .3]]) { const p = add(L.wood, 0, 0, 0, w, 4.2, .25, { free: true, tone: .7 }); p.sp = [k * Math.PI / 2, d, 0]; bl.push(p); const c = add(L.wood, 0, 0, 0, 1.7, 3.8, .08, { free: true, tone: 1.6 }); c.sp = [k * Math.PI / 2, d, 1]; bl.push(c); }
  end(); for (const p of bl) { p.n = p.n0 = hold.length; hold.forEach(h => h.dep.push(p)); if (p.sp) { p.cx = x; p.cy = y + 13; p.cz = z + 7.2; p.t = 0; spin.push(p); turn(p); leave(p); enter(p); } }
}
function turn(p) { const a = p.sp[0] + p.t, s = Math.sin(a), c = Math.cos(a), o = p.sp[2] ? 1 : 0; p.p.set(p.cx - s * p.sp[1] + c * o, p.cy + c * p.sp[1] + s * o, p.cz); p.q.setFromAxisAngle(v0.set(0, 0, 1), a); }
function abbey(x, z) {
  const y = hAt(x, z) - .4, W = 13, D = 30, n = 9, w = D / n; begin(x, z, 0, y); for (let c = 0; c < 5; c++) { for (let i = 0; i < n; i++) for (const s of [-1, 1]) { if ((c === 1 || c === 2) && i % 2) continue; if (c > 2 && s > 0 && i > 5) continue; add(L.brick, s * W / 2, c * 2.4, -D / 2 + w * (i + .5), 1.3, 2.4, w); } for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { if (s > 0 && c < 2 && (i === 1 || i === 2)) continue; add(L.brick, -W / 2 + W / 4 * (i + .5), c * 2.4, s * D / 2, W / 4, 2.4, 1.3); } }
  for (let k = 0; k < 4; k++) for (const s of [-1, 1]) add(L.brick, 0, 12 + k * 1.9, s * D / 2, W * (1 - (k + .5) / 4), 1.9, 1.1); const sl = Math.atan2(7.6, W / 2); for (let i = 0; i < n; i++) for (const s of [-1, 1]) { if (s > 0 && i > 4) continue; add(L.tile, s * W / 4, 0, -D / 2 + w * (i + .5), 10.4, .25, w * 1.02, { rz: -s * sl, cy: 15.7 }); }
  for (let i = 0; i < n; i += 2) for (const s of [-1, 1]) { add(L.brick, s * (W / 2 + 1.7), 0, -D / 2 + w * (i + .5), 2, 4.2, 1.1); add(L.brick, s * (W / 2 + 1.2), 4.2, -D / 2 + w * (i + .5), 1.2, 3.4, 1.1); } for (let i = 0; i < 5; i++) for (const s of [-1, 1]) add(L.wood, s * 2.6, .3, -9 + i * 4, 3.6, .8, .7); end(); tower(x - W / 2 - 3.6, z + D / 2 - 2, y, 3.3, 8, 10, 2.3, 13, { th: 1 });
  for (let i = 0; i < 24; i++) { const gx = x + 14 + (i % 4) * 3.2, gz = z - 12 + (i / 4 | 0) * 4; begin(gx, gz, rr(-.2, .2), hAt(gx, gz) - .25); add(L.rock, 0, 0, 0, .9, rr(1.1, 1.7), .22, { rx: rr(-.15, .15), rz: rr(-.12, .12), hard: 3 }); end(); }
}
function fort(x, z) { // palisade, tents and far too much soulfire in one place
  const y = hAt(x, z) - .6, S = 27; for (let i = 0; i < 76; i++) { const a = i / 76 * 6.283; if (Math.abs(a - Math.PI) < .16) continue; const px = x + Math.cos(a) * S, pz = z + Math.sin(a) * S; begin(px, pz, -a, hAt(px, pz) - .7); add(L.bark, 0, 0, 0, .8, 5 + R() * .9, 2.1, { hard: 6 }); end(); }
  for (let k = 0; k < 4; k++) { const a = .785 + k * 1.571, tx = x + Math.cos(a) * 21, tz = z + Math.sin(a) * 21; begin(tx, tz, a, y); for (const i of [-1, 1]) for (const j of [-1, 1]) for (let c = 0; c < 3; c++) add(L.bark, i * 1.8, c * 3, j * 1.8, .5, 3, .5); add(L.wood, 0, 9, 0, 5, .35, 5, { hard: 4 }); for (const s of [-1, 1]) { add(L.wood, s * 2.3, 9.35, 0, .2, 1.2, 5); add(L.wood, 0, 9.35, s * 2.3, 4.4, 1.2, .2); for (const j of [-1, 1]) add(L.bark, s * 2.2, 10.5, j * 2.2, .3, 2.2, .3); } add(L.wood, 0, 12.7, 0, 7, 3, 7, { m: 1 }); end(); kegs(tx + 3, tz + 1, 3); }
  for (let i = 0; i < 7; i++) { const a = i * .9 + .4, tx = x + Math.cos(a) * 12, tz = z + Math.sin(a) * 12; begin(tx, tz, a, hAt(tx, tz) - .2); add(L.wood, 0, 0, 0, 5.4, 3.8, 5.4, { m: 1, hard: 3, tone: .5 }); end(); } kegs(x - 1.5, z - 1.5, 9);
}
function lighthouse(x, z) { const y = hAt(x, z) - .5; tower(x, z, y, 3.8, 10, 11, 2.3, 0, { th: 1.1 }); tower(x, z, y + 26, 2, 7, 1, 2.2, 5, { th: .5 }); begin(x + 8, z + 3, .3, y); for (let i = 0; i < 9; i++) { add(L.wood, i * 2.2, 1.6, 0, 2.15, .25, 3); if (i % 2 === 0) for (const s of [-1, 1]) add(L.bark, i * 2.2, -4, s * 1.3, .4, 5.6, .4, { free: true }); } end(); }
function king(x, z) { // a forgotten king, thirty metres of him
  begin(x, z, 0, hAt(x, z) - .5); const b = (px, py, pz, sx, sy, sz, o) => add(L.rock, px, py, pz, sx, sy, sz, { hard: 9, tone: 1.15, ...o }); for (const i of [-1, 1]) for (const j of [-1, 1]) for (let c = 0; c < 2; c++) add(L.brick, i * (3 - c * .5), c * 2.6, j * (3 - c * .5), 6 - c, 2.6, 6 - c);
  for (let c = 0; c < 5; c++) for (const s of [-1, 1]) b(s * (1.9 - c * .1), 5.2 + c * 2, -.1, 3.6 - c * .22, 2, 3.8 - c * .15); b(0, 15.2, 0, 5.4, 1.1, 3.4, { tone: .8 }); b(0, 16.3, 0, 5.6, 2.4, 3.2); b(0, 18.7, 0, 6.8, 2.6, 3.6); for (const s of [-1, 1]) { b(s * 2.4, 21.3, 0, 4.6, 1.5, 3.8, { rz: s * -.22 }); b(s * 4.5, 17.6, .1, 1.9, 4.4, 2.3, { free: false }); b(s * 3.2, 15.9, 2.1, 3.4, 1.5, 1.6); }
  b(0, 22.3, 0, 1.9, 1.3, 1.9); b(0, 23.5, .1, 2.9, 3.6, 3); b(0, 23.2, 1.6, 2.2, 2.2, .7); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; b(Math.cos(a) * 1.4, 27, Math.sin(a) * 1.4 + .1, .5, i % 2 ? 1.4 : 2.3, .5); }
  b(0, 5.2, 3.3, .8, 9.6, .4); b(0, 14.8, 3.3, 3.6, .7, .7); b(0, 15.5, 3.3, .6, 2.2, .6); for (let c = 0; c < 4; c++) b(0, 5.2 + c * 4, -2.3, 6.4 - c * .5, 4, .8); end();
}
function aqueduct([[x0, z0], [x1, z1]]) { const l = Math.hypot(x1 - x0, z1 - z0), n = 13, sp = l / (n - 1), rot = -Math.atan2(z1 - z0, x1 - x0); let top = 0; for (let i = 0; i < n; i++) top = Math.max(top, hAt(lerp(x0, x1, i / (n - 1)), lerp(z0, z1, i / (n - 1)))); top += 15; begin((x0 + x1) / 2, (z0 + z1) / 2, rot, 0); for (let i = 0; i < n; i++) { const g = hAt(lerp(x0, x1, i / (n - 1)), lerp(z0, z1, i / (n - 1))) - 1, k = Math.max(3, Math.round((top - g) / 3)), h = (top - g) / k, X = -l / 2 + i * sp; for (let c = 0; c < k; c++) add(L.brick, X, g + c * h, 0, 3.1 - c * .1, h, 3.4, { free: c === 0 }); for (const s of [-1, 1]) add(L.brick, X + s * 2.4, top - 1.6, 0, 2.2, 1.6, 3); if (i < n - 1 && i !== 8) for (const q of [0, 1]) { add(L.brick, X + sp * (.25 + q * .5), top, 0, sp / 2, 1.5, 3.8); for (const s of [-1, 1]) add(L.brick, X + sp * (.25 + q * .5), top + 1.5, s * 1.6, sp / 2, 1.1, .6); } } end(); }

export function initBuild(scene) {
  place('Harrowmere', ...PL.village, 62);
  const [vx, vz] = PL.village, r = rng(8); const spots = []; for (let i = 0; i < 17; i++) { const a = i * 2.4 + .7, d = 17 + Math.sqrt(i) * 13.5, x = vx + Math.cos(a) * d, z = vz + Math.sin(a) * d; if (pathAt(x, z) > .02 || spots.some(s => Math.hypot(s[0] - x, s[1] - z) < 13.5)) continue; spots.push([x, z]); house(x, z, Math.atan2(vx - x, vz - z) + (r() - .5) * .5, 6.4 + r() * 4.8, 5.2 + r() * 2.2, 100 + i, r() < .3); }
  begin(vx - 9, vz - 8, .2, hAt(vx - 9, vz - 8) - .3); for (let c = 0; c < 4; c++) for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { add(L.brick, -7.2 + i * 3.6, c * 2.1, s * 5, 3.6, 2.1, 1); if (i < 3 && !(s > 0 && i === 1 && c < 2)) add(L.brick, s * 9, c * 2.1, -3.3 + i * 3.3, 1, 2.1, 3.3); } for (let i = 0; i < 5; i++) for (const s of [-1, 1]) add(L.tile, -7.2 + i * 3.6, 0, s * 3, 3.7, .22, 9, { rx: s * .86, cy: 11.6 }); end(); tower(vx + 2.6, vz - 11, hAt(vx, vz - 10) - .3, 2.9, 7, 8, 2.1, 10, { th: .9 });
  kegs(vx + 9, vz + 6, 4); poi = null;
  PL.beacons.forEach(([x, z], i) => { kegs(x + 9, z + 9, 3); const y = hAt(x, z) - .4; standing(x, z, 9, 13, 5.5); tower(x + 20, z - 6, y - .3, 3.6, 8, 6, 2.2, i % 2 ? 7 : 0, { th: 1, rot: i }); tower(x - 17, z + 13, y - .3, 3.8, 8, 6, 2.2, 0, { ruin: true, th: 1 }); wall(x - 24, z - 14, x - 6, z - 24, y - .3, 5.2, 1.4); });
  [[180, 10], [-60, -300], [-330, 130], [250, -340]].forEach(([x, z], i) => { if (hAt(x, z) > 2) { tower(x, z, hAt(x, z) - 1.2, 4.4, 9, 9, 2.2, 0, { ruin: true, th: 1.1, rot: i }); standing(x + 16, z + 9, 5, 5, 3); } }); standing(PL.start[0] + 2, PL.start[1] - 2, 8, 11, 5);
  place('The Pale Citadel', ...PL.citadel, 88); citadel(PL.citadel); kegs(PL.citadel[0] + 40, PL.citadel[1] + 40, 9); kegs(PL.citadel[0] - 44, PL.citadel[1] + 38, 9);
  place('Crow Mill', ...PL.mill, 32); { const [x, z] = PL.mill; windmill(x, z); house(x - 17, z + 6, .7, 8, 6, 301, false); house(x + 16, z + 11, -.5, 10, 6.4, 302, false); kegs(x + 9, z - 7, 3); for (let i = 0; i < 9; i++) { begin(x - 16 + i * 3.1, z - 17, 0, hAt(x - 16 + i * 3.1, z - 17) - .3); add(L.wood, 0, 0, 0, .3, 1.7, .3, { hard: 2 }); if (i < 8) add(L.wood, 1.5, 1.7, 0, 3.1, .25, .25, { hard: 2, free: true }); end(); } }
  place('The Hollow Abbey', ...PL.abbey, 36); abbey(...PL.abbey); place('Legion war camp', ...PL.fort, 36); fort(...PL.fort); place('Drowned Light', ...PL.light, 34); lighthouse(...PL.light); place('The Forgotten King', ...PL.king, 26); king(...PL.king);
  place('Saltreach', ...PL.hamlet, 46); { const [x, z] = PL.hamlet; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + .3, d = 21 + (i % 2) * 9, hx = x + Math.cos(a) * d, hz = z + Math.sin(a) * d; if (pathAt(hx, hz) < .05) house(hx, hz, Math.atan2(x - hx, z - hz), 7 + (i % 3) * 1.6, 6, 400 + i, i % 4 === 3); } tower(x, z, hAt(x, z) - .4, 2.6, 8, 5, 2, 6, { th: .8 }); kegs(x + 6, z + 5, 4); }
  place('The Long Water', (PL.aqueduct[0][0] + PL.aqueduct[1][0]) / 2, (PL.aqueduct[0][1] + PL.aqueduct[1][1]) / 2, 80); aqueduct(PL.aqueduct); poi = null; props();
  const mat = new THREE.MeshStandardMaterial({ roughness: .93 }); mat.onBeforeCompile = s => {
    use(s, ['tA', 'tN', 'tNoise']);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aL;varying vec3 vL,vNl,vA;varying mat3 vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{vec3 a=instanceMatrix[0].xyz,b=instanceMatrix[1].xyz,c=instanceMatrix[2].xyz;vec3 S=vec3(length(a),length(b),length(c));vL=position*S+aL.y*vec3(7.3,0.,3.1);vNl=normal/S;vA=aL;vR=mat3(viewMatrix)*mat3(a/S.x,b/S.y,c/S.z);}');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform highp sampler2DArray tA,tN;uniform sampler2D tNoise;varying vec3 vL,vNl,vA;varying mat3 vR;vec3 gN;')
      .replace('#include <map_fragment>', `{vec3 n=normalize(vNl);vec3 w=pow(abs(n),vec3(8.));w/=w.x+w.y+w.z;float l=floor(vA.x+.5);float k=l==3.?.42:l==4.?.24:l==6.?.19:.24;vec2 a=vL.zy*k,b=vL.xz*k,c=vL.xy*k;
 vec4 t=texture(tA,vec3(a,l))*w.x+texture(tA,vec3(b,l))*w.y+texture(tA,vec3(c,l))*w.z;vec3 A=texture(tN,vec3(a,l)).xyz*2.-1.,B=texture(tN,vec3(b,l)).xyz*2.-1.,C=texture(tN,vec3(c,l)).xyz*2.-1.;
 gN=normalize(vR*normalize(n+vec3(0.,A.y,A.x)*w.x+vec3(B.x,0.,B.y)*w.y+vec3(C.x,C.y,0.)*w.z));float g=texture(tNoise,vL.xz*.031+vL.y*.023).r;
 vec3 cc=t.rgb*t.rgb*vA.y*(.7+g*.6);cc=mix(cc,cc*vec3(.62,.8,.5),smoothstep(.52,.7,g)*step(l,6.)*step(5.,l)*.8);diffuseColor.rgb=cc*(1.-.85*min(vA.z,1.));}`)
      .replace('#include <normal_fragment_maps>', 'normal=gN;').replace('#include <emissivemap_fragment>', 'if(vA.z>.05){float g=texture(tNoise,vL.xy*.2+vL.z*.13).b;totalEmissiveRadiance+=vec3(3.2,.45,.03)*smoothstep(.62,.9,g)*max(vA.z-.3,0.);}');
  };
  const box = new THREE.BoxGeometry(1, 1, 1), cone = new THREE.ConeGeometry(.5, 1, 9, 5).toNonIndexed(); cone.computeVertexNormals(); let bl = new THREE.IcosahedronGeometry(.5, 6); bl.deleteAttribute('uv'); bl.deleteAttribute('normal'); bl = mergeVertices(bl); { const p = bl.attributes.position; for (let i = 0; i < p.count; i++) { v0.fromBufferAttribute(p, i); let k = 1 + noise(v0.x * 3 + 5, v0.y * 3 + v0.z * 2.3) * .4 + noise(v0.z * 7, v0.x * 7 + v0.y * 5) * .16 + noise(v0.x * 15 + v0.y * 6, v0.z * 15 - v0.y * 9) * .06; for (const c of [[1, .3, .2, .4], [-.7, .5, .6, .41], [.1, -.4, -1, .4], [-.4, 1, -.3, .42], [.5, .6, 1, .41]]) { const q = (v0.x * c[0] + v0.y * c[1] + v0.z * c[2]) / Math.hypot(c[0], c[1], c[2]) * k; if (q > c[3]) k *= lerp(1, c[3] / q, .8); } p.setXYZ(i, v0.x * k, v0.y * k, v0.z * k); } bl.computeVertexNormals(); }
  const kg = new THREE.CylinderGeometry(.42, .42, 1, 12, 5); { const p = kg.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + .2 * (1 - 4 * p.getY(i) ** 2); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } kg.computeVertexNormals(); } pieces.forEach(p => { if (p.boom) p.ch = .55; });
  meshes = [box, cone, bl, kg].map((g, k) => { const l = defs[k], o = new THREE.InstancedMesh(g, mat, l.length), a = new Float32Array(l.length * 3); l.forEach((p, i) => { a[i * 3] = p.layer; a[i * 3 + 1] = p.tone; a[i * 3 + 2] = p.ch; o.setMatrixAt(i, m0.compose(p.p, p.q, p.s)); }); g.setAttribute('aL', new THREE.InstancedBufferAttribute(a, 3)); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; scene.add(o); return { o, a: g.attributes.aL }; });
}

const inv = new THREE.Quaternion(), lp = new THREE.Vector3();
export function inside(p, x, y, z, pad = 0) { lp.set(x, y, z).sub(p.p); if (lp.lengthSq() > (p.r + pad) * (p.r + pad)) return false; lp.applyQuaternion(inv.copy(p.q).invert()); const k = p.m ? .42 : .5; return Math.abs(lp.x) < p.s.x * k + pad && Math.abs(lp.y) < p.s.y * k + pad && Math.abs(lp.z) < p.s.z * k + pad; }
export function hitPiece(x, y, z, pad = 0) { const c = cellAt(x, z); if (c) for (const p of c) if (p.st !== 1 && inside(p, x, y, z, pad)) return p; return null; }
// Push a walker out of walls; returns the height of anything he can stand on
export function collide(pos, rad, h) {
  let top = -999; piecesNear(pos.x, pos.z, rad, p => {
    if (p.st === 1 || (p.st === 2 && p.r < 1.4)) return; const ymin = p.p.y - (p.hyw ?? p.hy), ymax = p.p.y + (p.hyw ?? p.hy); if (pos.y + h < ymin || pos.y > ymax) return;
    lp.set(pos.x - p.p.x, clamp(pos.y + h * .5 - p.p.y, -p.hy * .8, p.hy * .8), pos.z - p.p.z).applyQuaternion(inv.copy(p.q).invert()); const k = p.m ? .42 : .5, ex = p.s.x * k, ey = p.s.y * k, ez = p.s.z * k; const cx = clamp(lp.x, -ex, ex), cy = clamp(lp.y, -ey, ey), cz = clamp(lp.z, -ez, ez); let dx = lp.x - cx, dy = lp.y - cy, dz = lp.z - cz, d = Math.hypot(dx, dy, dz); if (d > rad) return;
    if (pos.y > ymax - .75) { if (d < rad * .7) top = Math.max(top, ymax); return; }
    if (d < 1e-4) { const a = ex - Math.abs(lp.x), c = ez - Math.abs(lp.z); if (a < c) { dx = Math.sign(lp.x) || 1; dz = 0; d = -a; } else { dx = 0; dz = Math.sign(lp.z) || 1; d = -c; } dy = 0; v1.set(dx, 0, dz); } else v1.set(dx, dy, dz).divideScalar(d); v1.applyQuaternion(p.q); v1.y = 0; if (v1.lengthSq() < .01) return; v1.normalize(); pos.x += v1.x * (rad - d); pos.z += v1.z * (rad - d);
  }); return top;
}

// Lay a landmark that fell in an earlier session down as rubble, without the noise
export function ruinNow(q) {
  if (q.done) return; q.done = true; for (const p of pieces) { if (p.poi !== q) continue; const keep = p.base && !p.boom && !p.sp && p.p.y - p.hy < hAt(p.p.x, p.p.z) + 1.3 && R() < .62; if (keep) continue; leave(p); p.st = 2; p.boom = false; p.n = 0; if (p.m === 3 || R() < .22) { p.p.y = -400; p.s.setScalar(.001); } else { const m = Math.min(p.s.x, p.s.y, p.s.z), x = p.p.x + rr(-4, 4), z = p.p.z + rr(-4, 4), h = m / 2 + R() * 1.1; if (p.s.y === m) p.q.setFromAxisAngle(v0.set(0, 1, 0), R() * 6); else { p.q.setFromAxisAngle(v0.set(0, 1, 0), R() * 6); dq.setFromAxisAngle(v0.set(p.s.z === m ? 1 : 0, 0, p.s.z === m ? 0 : 1), Math.PI / 2 + rr(-.12, .12)); p.q.multiply(dq); } p.p.set(x, hAt(x, z) + h * .8, z); p.hyw = m / 2; enter(p); } const M = meshes[p.m]; M.o.setMatrixAt(p.i, m0.compose(p.p, p.q, p.s)); M.a.array[p.i * 3 + 2] = R() * .5; M.o.instanceMatrix.needsUpdate = M.a.needsUpdate = true; }
}
let crumbs = 0;
export function release(p, vx = 0, vy = 0, vz = 0) {
  if (p.st === 0) { for (const d of p.dep) if (d.st === 0) { d.n--; if (d.n <= d.n0 * .34) queue.push([G.time + rr(.03, .28), d]); } G.stats.stones++; crumbs++; G.onStone?.(p); if (R() < .4) P.dust(p.p, 2.5, 1, 1.4 + p.r); if (p.poi) { p.poi.d++; G.onRuin?.(p.poi); } if (p.boom) queue.push([G.time + rr(.05, .32), p, 1]); }
  if (p.st !== 1) { leave(p); p.v = p.v || new THREE.Vector3(); p.w = p.w || new THREE.Vector3(); p.v.set(0, 0, 0); p.w.set(rr(-1, 1), rr(-1, 1), rr(-1, 1)); p.st = 1; p.rest = 0; moving.add(p); }
  p.v.x += vx; p.v.y += vy; p.v.z += vz; const s = Math.min(9, Math.hypot(vx, vy, vz) * .35 / Math.max(p.r, .6)); p.w.x += rr(-s, s); p.w.y += rr(-s, s); p.w.z += rr(-s, s);
}
export function char(p, k) { if (p.ch < 1) { p.ch = Math.min(1, p.ch + k); p.chD = true; moving.add(p); } }
export const moved = moving;
const mats = new Set(), dq = new THREE.Quaternion(), ax = new THREE.Vector3(), f3 = new THREE.Vector3();
export function stepBuild(dt) {
  for (let i = queue.length; i--;) if (queue[i][0] < G.time) { const p = queue[i][1], bm = queue[i][2]; queue[i] = queue[queue.length - 1]; queue.pop(); if (bm) { const c = p.p.clone(); p.boom = false; p.p.y = -400; p.s.setScalar(.001); meshes[p.m].o.setMatrixAt(p.i, m0.compose(p.p, p.q, p.s)); mats.add(meshes[p.m].o.instanceMatrix); if (p.cells) leave(p); moving.delete(p); p.st = 1; G.onKeg(c); } else if (p.st === 0) release(p, rr(-.7, .7), 0, rr(-.7, .7)); }
  if (crumbs > 5) { crumbs = 0; const p = moving.values().next().value; if (p) G.audio?.crumble(p.p); } else crumbs *= .95;
  for (const p of spin) if (p.st === 0) { p.t += dt * .5; turn(p); meshes[p.m].o.setMatrixAt(p.i, m0.compose(p.p, p.q, p.s)); mats.add(meshes[p.m].o.instanceMatrix); }
  let n = 0;
  for (const p of moving) {
    const M = meshes[p.m]; if (p.chD) { M.a.array[p.i * 3 + 2] = p.ch; mats.add(M.a); p.chD = false; if (p.st !== 1) { moving.delete(p); continue; } }
    if (p.st !== 1) { moving.delete(p); continue; }
    p.v.y -= 21 * dt; p.p.addScaledVector(p.v, dt); const wl = p.w.length(); if (wl > .001) p.q.premultiply(dq.setFromAxisAngle(ax.copy(p.w).divideScalar(wl), wl * dt)).normalize();
    m0.makeRotationFromQuaternion(p.q); const e = m0.elements, g = hAt(p.p.x, p.p.z); if (p.p.y - p.r < g + 5) {
      const gy = g + (p.r > .5 ? rubble(p.p.x, p.p.z) * .8 : 0), hy = Math.abs(e[1]) * p.s.x / 2 + Math.abs(e[5]) * p.s.y / 2 + Math.abs(e[9]) * p.s.z / 2;
      if (p.p.y - hy < gy) {
        const im = -p.v.y; p.p.y += (gy + hy - p.p.y) * Math.min(1, dt * 22); if (im > 5) { if (R() < .3) P.dust(f3.copy(p.p).setY(gy + .2), 2 + im * .15, 1 + (p.r > 1.5), 1 + p.r); if (im > 8 && p.r > 1) G.audio?.thud(p.p, .5); if (g < -.5) P.dust(f3.copy(p.p).setY(.2), 4, 3, 2); }
        p.v.y = im > 3 ? im * .2 : 0; const fr = Math.exp(-5 * dt); p.v.x *= fr; p.v.z *= fr; p.w.multiplyScalar(Math.exp(-4 * dt));
        let b = 0, bv = -1; for (let i = 0; i < 3; i++) { const a = Math.abs(e[i * 4 + 1]); if (a > bv) { bv = a; b = i; } } ax.set(e[b * 4], e[b * 4 + 1], e[b * 4 + 2]); f3.set(0, Math.sign(ax.y), 0); if (bv < .999) p.q.premultiply(dq.setFromUnitVectors(ax, f3.lerp(ax, 1 - Math.min(1, dt * 6)).normalize())).normalize();
        p.rest += dt; if ((p.rest > .6 && p.v.lengthSq() < .5 && bv > .985) || p.rest > 5) { p.st = 2; p.hyw = hy; addRubble(p.p.x, p.p.z, p.s.x * p.s.y * p.s.z / 9); enter(p); moving.delete(p); }
      }
    }
    if (Math.abs(p.p.x) > 1010 || Math.abs(p.p.z) > 1010) { p.st = 2; p.s.setScalar(.001); moving.delete(p); }
    M.o.setMatrixAt(p.i, m0.compose(p.p, p.q, p.s)); mats.add(M.o.instanceMatrix); n++;
  }
  mats.forEach(a => a.needsUpdate = true); mats.clear(); return n;
}

// ---------- Putting the valley back together, for trials ----------
let first = null;
export function saveBuild() { first = pieces.map(p => [p.p.clone(), p.q.clone(), p.s.clone(), p.n, p.hy, p.boom, p.ch, p.hyw]); }
export function resetBuild() {
  if (!first) return; queue.length = 0; moving.clear(); crumbs = 0;
  pieces.forEach((p, k) => { const o = first[k]; p.n = o[3]; p.boom = o[5]; if (p.st === 0 && p.ch === o[6]) return; leave(p); p.p.copy(o[0]); p.q.copy(o[1]); p.s.copy(o[2]); p.hy = o[4]; p.ch = o[6]; p.hyw = o[7]; p.chD = false; p.st = 0; p.rest = 0; enter(p); const M = meshes[p.m]; M.o.setMatrixAt(p.i, m0.compose(p.p, p.q, p.s)); M.a.array[p.i * 3 + 2] = p.ch; mats.add(M.o.instanceMatrix); mats.add(M.a); });
  for (const q of G.pois) { q.d = 0; q.done = false; q.seen = false; } mats.forEach(a => a.needsUpdate = true); mats.clear();
}
