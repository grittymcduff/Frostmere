// The edges of a room: rounded beams along the wall tops, coping on the low front wall, turned door posts, and living rock where a room is a cave.
// The block grid R.v is never touched; only R.vis, the copy that is drawn.
import * as THREE from 'three';
import { Clay, Form, wob, rgb } from './shape.js';
import { blockMaterial } from './voxel.js';

export function trimRoom(R, wk, wc, rock) { const { w, d, h, vis } = R, wood = wk === 'boards', D = (f) => (R.deco ||= []).push(f), gone = (x0, y0, z0, x1, y1, z1) => { for (let y = y0; y < y1; y++) for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) vis.set(x, y, z, 0); };
  if (!vis.get(0, 2 + h, d >> 1)) return; gone(0, 2 + h, 0, w, 3 + h, 2); gone(0, 2 + h, 0, 2, 3 + h, d); gone(w - 2, 2 + h, 0, w, 3 + h, d);
  if (!rock) D(P => { const c = '#5f432c', o = { r: .26, j: .05 }; P.box(-.25, h - .05, -.25, w + .5, 1.15, 2.5, 'wood', c, { ...o, g: 0 }); for (const x of [-.25, w - 2.25]) { P.box(x, h - .08, 1.6, 2.5, 1.12, d - 1.35, 'wood', c, { ...o, g: 2 }); } });
  const p = R.front, gap = []; let a = 0; for (let x = 0; x <= w; x++) { const on = x < w && vis.get(x, 4, d - 1) && !(p !== undefined && x === p) ; if (!on) { if (x - a > 1) gap.push([a, x]); a = x + 1; } }
  // the door posts stand at either side of the opening
  let q = null; if (p !== undefined) for (const k of [5, 3]) if (vis.get(p - k - 1, 7, d - 1) && vis.get(p + k, 7, d - 1)) { q = [p - k - 1, p + k]; break; } if (q) for (const x of q) gone(x, 2, d - 2, x + 1, 8, d);
  D(P => { const stone = !wood && wk !== 'plaster', cat = stone ? 'stone' : 'wood', col = stone ? wc.clone().lerp(new THREE.Color('#b4b0a4'), .28) : '#6d4b32'; if (!rock) for (const [x0, x1] of gap) { let s = x0, e = x1; if (q) for (const x of q) { if (s === x) s++; if (e === x + 1) e--; } if (e - s > .5) P.box(s - (s ? 0 : .15), 2.95, d - 2.2, e - s + (s ? 0 : .15) + (e === w ? .15 : 0), .42, 2.4, cat, col, { r: .16, j: .04, g: 0 }); }
    if (q) for (const x of q) { P.box(x - .12, -.05, d - 2.15, 1.24, 6.1, 2.3, 'wood', '#5a3e29', { r: .24, g: 1 }); P.box(x - .34, -.05, d - 2.36, 1.68, .75, 2.72, 'wood', '#4a3222', { r: .2 }); P.box(x - .3, 5.75, d - 2.32, 1.6, .5, 2.64, 'wood', '#6d4b32', { r: .2 }); P.ball(x + .5, 6.5, d - 1, .42, .36, .42, 'wood', '#6d4b32', { n: 12, m: 8 }); for (const z of [d - 2.2]) P.box(x - .16, 1.0, z, 1.32, .35, .08, 'metal', '#43454d', { r: .04 }); } });
}

let rockM = null;
// the rock of a cave, smoothed from its blocks: how much of each point's surroundings is rock says where the skin lies
export function rockSkin(R, ids, B) { const vis = R.vis, { nx, ny, nz } = vis, X = nx + 4, Y = ny + 4, Z = nz + 4, S = new Float32Array(X * Y * Z), at = (x, y, z) => (z * Y + y) * X + x; let any = 0; for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const v = vis.get(x, y, z); if (y < 2 || !v) continue; if (ids.has(v)) { S[at(x + 2, y + 2, z + 2)] = 1; any = 1; } } if (!any) return null;
  // carry the rock down into the floor so that no seam shows at its foot
  for (let z = 0; z < Z; z++) for (let x = 0; x < X; x++) { const v = S[at(x, 4, z)]; for (let y = 1; y < 4; y++) S[at(x, y, z)] = v; } for (let z = 0; z < nz; z++) for (let y = 2; y < ny; y++) for (let x = 0; x < nx; x++) if (ids.has(vis.get(x, y, z))) vis.set(x, y, z, 0);
  for (const st of [1, X, X * Y]) { const T = S.slice(); for (let i = st; i < S.length - st; i++) S[i] = T[i - st] * .25 + T[i] * .5 + T[i + st] * .25; }
  const c = new Clay(.1, 250), sam = (x, y, z) => { x += 1.5; y += 1.5; z += 1.5; const i = Math.max(0, Math.min(X - 2, x | 0)), j = Math.max(0, Math.min(Y - 2, y | 0)), k = Math.max(0, Math.min(Z - 2, z | 0)), f = x - i, g = y - j, h = z - k, o = at(i, j, k), l = (a, b, t) => a + (b - a) * t; return l(l(l(S[o], S[o + 1], f), l(S[o + X], S[o + X + 1], f), g), l(l(S[o + X * Y], S[o + X * Y + 1], f), l(S[o + X * Y + X], S[o + X * Y + X + 1], f), g), h); };
  const A = rgb('#5c565c'), D = rgb('#443f49'), E = rgb('#756b68'); c.lo = [-1, 1.4, -1]; c.hi = [nx + 1, ny + 1, nz + 1]; c.at = (x, y, z, q) => { if (q) { const t = wob(x * .35, y * .9, z * .35), u = wob(x * 1.1 + 5, y * .7, z * 1.1); for (let i = 0; i < 3; i++) q[i] = A[i] + ((t > 0 ? E : D)[i] - A[i]) * Math.min(1, Math.abs(t) * .9 + Math.max(0, u) * .2); q[3] = 250; } return (.5 - sam(x, y, z)) * 1.6 + wob(x * .8, y * .9, z * .8) * .16 + wob(x * 2.1, y * 2.3, z * 2.1) * .05; };
  const P = new Form(5, 0); P.m.makeScale(B, B, B).multiply(new THREE.Matrix4().makeTranslation(-R.w / 2, -2, -R.d / 2)); P.clay(c, 1, { ao: .9 }); const m = new THREE.Mesh(P.bake(), rockM ||= blockMaterial({ grain: .16 })); m.castShadow = m.receiveShadow = true; return m; }
