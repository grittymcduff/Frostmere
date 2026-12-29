// Heads built from blocks half the size of the rest of the body: a real jaw, nose, ears, eyes with lids, brows and hair.
import * as THREE from 'three';
import { Vox, col, mix, mesh } from './voxel.js';
const rng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const F = .025, N = 26, C = 13;
const shade = (hex, k) => '#' + [1, 3, 5].map(i => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('');
// o: skin, iris, hair, style, beard, brow, jaw (width at the chin), age, child, lips, freckles
export function head(o) {
  const r = rng(o.seed ?? 5), S = o.skin, sk = mix(S, shade(S, .975), shade(S, 1.02)), dim = col(shade(S, .86)), deep = col(shade(S, .74)), blush = col(o.blush ?? shade(S, .95).replace(/^#(..)(..)(..)$/, (m, a, b, c) => '#' + a + Math.round(parseInt(b, 16) * .88).toString(16).padStart(2, '0') + Math.round(parseInt(c, 16) * .86).toString(16).padStart(2, '0')));
  const v = new Vox(N, N, N), jaw = o.jaw ?? 7.4, top = 21, W = o.child ? 9.8 : 9.4;
  const half = y => (y < 6 ? jaw + (W - jaw) * Math.sin(Math.min(1, y / 6) * 1.57) : y > 17 ? W * Math.sqrt(Math.max(0, 1 - ((y - 17) / 7.2) ** 2.4)) : W), solid = (x, y, z, g = 0) => { if (y < 0 || y > top + g) return false; const w = half(Math.min(y, top - .3)) + g, d = (y < 5 ? 8.4 + y * .16 : 9.3) * (y > 17 ? Math.sqrt(Math.max(0, 1 - ((y - 17) / 7.4) ** 2.4)) : 1) + g; if (w <= 0 || d <= 0) return false; return Math.abs((x + .5 - C) / w) ** 3.1 + Math.abs((z + .5 - C + .4) / d) ** 3.1 <= 1; };
  for (let y = 0; y <= top; y++) for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) if (solid(x, y, z)) v.set(x, y, z, sk(r()));
  const fz = (x, y) => { for (let z = N - 1; z > 0; z--) if (v.get(x, y, z)) return z; return -1; }, paint = (x, y, c) => { const z = fz(x, y); if (z > 0) v.set(x, y, z, c); }, out = (x, y, c, n = 1) => { const z = fz(x, y); for (let i = 1; i <= n; i++) v.set(x, y, z + i, c); };
  const both = f => { f(d => C - 1 - d); f(d => C + d); }; // the same thing on each side, d blocks from the middle
  const ey = o.child ? 9 : 10, white = col('#f4f0e8'), iris = col(o.iris), pup = col('#17120f'), lash = col('#2a1c15'), brow = col(shade(o.brow ?? o.hair, .72));
  both(X => {
    for (let d = 2; d <= 7; d++) for (let y = ey - 1; y <= ey + 4; y++) paint(X(d), y, (d === 2 || d === 7 || y === ey - 1 || y === ey + 4) ? sk(.4) : dim);
    for (let d = 3; d <= 6; d++) for (let y = ey; y <= ey + 2 + (o.child ? 1 : 0); y++) paint(X(d), y, white);
    for (let y = ey; y <= ey + 2 + (o.child ? 1 : 0); y++) for (const d of [4, 5]) paint(X(d), y, iris); paint(X(4), ey + 1, pup); paint(X(5), ey + 1, pup);
    for (let d = 3; d <= 7; d++) paint(X(d), ey + 3 + (o.child ? 1 : 0), lash); if (o.lashes) { paint(X(7), ey + 2, lash); }
    for (let d = 2; d <= 7; d++) out(X(d), ey + 6 - (d === 7 ? 1 : 0) + (o.stern && d < 4 ? -1 : 0), brow); if (o.thick) for (let d = 3; d <= 6; d++) out(X(d), ey + 5, brow);
    for (let d = 4; d <= 7; d++) for (let y = ey - 4; y <= ey - 2; y++) if (!((d === 7 || d === 4) && y !== ey - 3)) paint(X(d), y, blush);
    if (o.freckles) for (const [d, y] of [[3, ey - 2], [5, ey - 3], [6, ey - 2], [4, ey - 4]]) paint(X(d), y, col(shade(S, .72)));
    if (o.age) { for (let d = 3; d <= 6; d++) paint(X(d), ey - 1, dim); paint(X(5), ey - 5, dim); paint(X(5), ey - 6, dim); paint(X(8), ey + 1, dim); }
  });
  { const z = fz(X0(0), ey) + 2; v.set(C + 4, ey + 2, fz(C + 4, ey + 2), col('#ffffff')); v.set(C - 4, ey + 2, fz(C - 4, ey + 2), col('#ffffff')); } // a glint from the same side in each eye
  function X0(d) { return C + d; }
  const nw = o.nose ?? 1; for (const x of [C - 1, C]) { for (let y = ey - 4; y <= ey + 2; y++) out(x, y, y > ey ? sk(.2) : sk(.9), y < ey - 1 ? 2 : 1); } for (let k = 1; k <= nw; k++) for (const x of [C - 1 - k, C + k]) for (let y = ey - 4; y <= ey - 3; y++) out(x, y, k === nw ? dim : sk(.4)); for (const x of [C - 1, C]) v.set(x, ey - 5, fz(x, ey - 5), dim);
  const my = ey - 7, lip = col(o.lips ?? shade(S, .72)); for (let d = -3; d < 3; d++) { paint(C + d, my, col(shade(S, .6))); if (Math.abs(d + .5) < 2.6) { paint(C + d, my - 1, lip); if (Math.abs(d + .5) > .6 || !o.lashes) paint(C + d, my + 1, o.lashes ? lip : dim); } } paint(C - 4, my + (o.stern ? 0 : 1), deep); paint(C + 3, my + (o.stern ? 0 : 1), deep); for (let d = -2; d < 2; d++) paint(C + d, my - 3, dim);
  if (o.smile) { paint(C - 5, my + 2, dim); paint(C + 4, my + 2, dim); }
  for (const s of [-1, 1]) { const x = s < 0 ? C - 11 : C + 10; for (let y = ey - 3; y <= ey + 3; y++) for (let z = C - 3; z <= C; z++) { const e = Math.hypot(y - ey, (z - C + 1.5) * 1.5); if (e < 3.8) { v.set(x, y, z, e < 1.9 ? deep : sk(.4)); v.set(x - s, y, z, sk(.4)); } } }
  if (o.beard === 'stubble') { const blend = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join(''), c1 = col(blend(S, o.hair, .42)), c2 = col(blend(S, o.hair, .30)); for (let y = 0; y < ey - 2; y++) for (let x = 0; x < N; x++) { const e = Math.abs(x + .5 - C), z = fz(x, y); if (z < 0) continue; if ((y >= my - 1 && y <= my + 1 && e < 4) || (y > my + 2 && e < 6.4)) continue; const c = r() < .6 ? c1 : c2; for (let k = z; k > z - 9; k--) if (v.get(x, y, k)) v.set(x, y, k, c); } }
  // hair and beard are a second model, so a crowd can share faces and differ in colour
  const h = new Vox(N + 4, N + 8, N + 4), HC = o.tint ? mix('#ffffff', '#ececec', '#d6d6d6', '#f4f4f4') : mix(o.hair, shade(o.hair, .86), shade(o.hair, 1.12), shade(o.hair, .94)), strand = (x, z) => HC((Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5)) % 1), st = o.style ?? 'short';
  const TIP = o.tips && mix(o.tips, shade(o.tips, .9), shade(o.tips, 1.08)), put = (x, y, z) => h.set(x + 2, y + 2, z + 2, TIP && y + Math.sin(Math.atan2(z - C, x - C) * 7) * 2.4 < 3 ? TIP(r()) : strand(Math.round(Math.atan2(z - C, x - C) * 9), y > 19 ? x : 0)); const lineF = { short: 17, messy: 16, fringe: 16.4, back: 18, side: 17, long: 16, bun: 17, bald: 99, bob: 15, cap: 15 }[st], down = { short: 9, messy: 7, fringe: 8, back: 8, side: 9, long: -2, bun: 8, bob: 2, bald: 12, cap: 9 }[st], thick = { short: 1.1, messy: 1.7, fringe: 1.7, back: 1.5, side: 1.4, long: 1.6, bun: 1.1, bob: 1.8, bald: .9, cap: 1 }[st];
  for (let y = -2; y < N + 3; y++) for (let z = -2; z < N + 2; z++) for (let x = -2; x < N + 2; x++) {
    if (solid(x, y, z) || !solid(x, y < 0 ? 0 : y, z, thick) || y > top + thick) continue; const front = z > C + 6, ear = Math.abs(x + .5 - C) > 8 && z > C - 5 && z < C + 3, jag = (Math.sin(x * 1.7 + (o.seed || 0)) + Math.sin(x * .63)) * (st === 'messy' ? 1.3 : .5);
    if (st === 'bald') { if (!front && y > 6 && y < 14 && z < C + 2 && !ear) put(x, y, z); continue; }
    if (front ? y < lineF + jag + (st === 'side' ? (x - C) * .22 : st === 'fringe' ? (x - C) * -.10 : 0) : ear ? y < (st === 'long' || st === 'bob' ? down : ey + 4) : y < down + (z > C + 2 ? 4 : 0)) continue; put(x, y, z);
  }
  if (st === 'back') for (let x = C - 7; x < C + 7; x++) for (let z = C - 7; z < C + 8; z++) { const e = 1.9 - ((x + .5 - C) / 7) ** 2 * 1.3 - ((z - C - 3) / 11) ** 2 * 1.4 + Math.sin(x * 1.5) * .55; let y = N + 4; while (y > 10 && !h.get(x + 2, y + 2, z + 2)) y--; if (y > 12) for (let k = 1; k <= e; k++) put(x, y + k, z); } // swept up and back
  if (st === 'messy' || st === 'side') for (let i = 0; i < (st === 'messy' ? 34 : 14); i++) { const a = r() * 6.283, q = r() * 8, x = Math.round(C + Math.cos(a) * q), z = Math.round(C + Math.sin(a) * q - 1); let y = N + 4; while (y > 10 && !h.get(x + 2, y + 2, z + 2)) y--; for (let k = 1; k <= 1 + r() * 2.4; k++) put(x, y + k, z); }
  if (st === 'bun') h.ball(C + 2, 19, 1.5, 4.6, (x, y) => strand(x, y)); if (o.tail) for (let y = 0; y < 15; y++) for (let x = C - 2; x < C + 2; x++) for (let z = 0; z < 3; z++) h.set(x + 2, y + 1, z, strand(x, z));
  const hz = (x, y) => { let z = fz(x, y); return z; }; if (o.beard) for (let y = -1; y < ey - 2; y++) for (let x = 0; x < N; x++) { const e = Math.abs(x + .5 - C), full = o.beard === 'full', mou = y > my - 2 && y < my + 2 && e < 3.6; if (mou || e > 9 || (y > my + 2 && e < 5.6)) continue; const z = hz(x, Math.max(0, y)); if (z < 0) continue; if (full) { for (let k = 1; k <= (y < my ? 2 : 1); k++) put(x, y, z + k); if (y === -1) for (let k = -2; k > (e < 5 ? -4 : -2); k--) put(x, k + 1, z); } }
  if (o.beard) for (let d = -4; d < 4; d++) { const z = hz(C + d, my + 2); if (o.beard === 'full') h.set(C + d + 2, my + 4, z + 3, strand(d, 1)); }
  if (o.hat) { const c = mix(o.hat, shade(o.hat, .88)); for (let y = 0; y < 7; y++) h.ball(C + 2, 20.5 + y, C + 1.6, y < 1 ? 15 : 11.2 - y * .35, () => c(r()), .05); }
  return { head: v, hair: h, eyeY: ey, mouthY: my, front: fz(C + 4, ey + 1), lidSkin: shade(S, .93) };
}
const org = [C, 0, C - .4], orgH = [C + 2, 2, C + 1.6];
export const headMesh = (h, f = 1, flat = false) => [f === 1 ? mesh(h.head, F, org, null, flat) : mesh(h.head.shrink(f), F * f, org.map(q => q / f), null, flat), f === 1 ? mesh(h.hair, F, orgH, null, flat) : mesh(h.hair.shrink(f), F * f, orgH.map(q => q / f), null, flat)];
// One living face: blinks by itself, and the mouth moves while it speaks.
export function face(o, mat) {
  const h = head(o), g = new THREE.Group(), [a, b] = headMesh(h), add = (geo, m) => { const q = new THREE.Mesh(geo, m); q.castShadow = q.receiveShadow = true; q.frustumCulled = false; g.add(q); return q; }; add(a, mat); add(b, mat);
  const lidC = new Vox(12, 4 + (o.child ? 1 : 0), 1), lc = col(h.lidSkin), n = lidC.ny; lidC.box(0, 0, 0, 4, n, 1, lc); lidC.box(0, 0, 0, 4, 1, 1, col('#2a1c15')); lidC.box(8, 0, 0, 12, n, 1, lc); lidC.box(8, 0, 0, 12, 1, 1, col('#2a1c15')); // d 3..6 each side: 7 blocks out from centre, 6 between
  const L = new Vox(14, n, 1); for (let x = 0; x < 4; x++) for (let y = 0; y < n; y++) { L.set(x, y, 0, y ? lc : col('#2a1c15')); L.set(13 - x, y, 0, y ? lc : col('#2a1c15')); }
  const lids = add(mesh(L, F, [7, n, 0]), mat); lids.position.set(0, (h.eyeY + 3 + (o.child ? 1 : 0) + .6) * F, (h.front + 1.02 - org[2]) * F); const mo = new Vox(4, 3, 1); mo.box(0, 0, 0, 4, 3, 1, col('#4a1f1c')); mo.box(1, 2, 0, 3, 3, 1, col('#efe8dc')); const mouth = add(mesh(mo, F, [2, 3, 0]), mat); mouth.position.set(0, (h.mouthY + 1.2) * F, (h.front + 1.05 - org[2]) * F);
  let next = 1 + Math.random() * 3, b0 = 0; g.talk = 0; g.shut = 0;
  g.tick = (t, dt) => { next -= dt; if (next < 0) { b0 = 1; next = 2 + Math.random() * 4; } b0 = Math.max(0, b0 - dt * 6.5); const s = Math.max(g.shut, Math.sin(Math.min(1, b0) * Math.PI)); lids.scale.y = Math.max(.001, s); lids.visible = s > .03; g.talk = Math.max(0, g.talk - dt); const m = g.talk > 0 ? Math.abs(Math.sin(t * 13)) * .7 + Math.abs(Math.sin(t * 7.3)) * .3 : 0; mouth.visible = m > .12; mouth.scale.y = Math.max(.01, m); };
  g.tick(0, 0); return g;
}
export const DAD = { seed: 11, skin: '#dfab88', iris: '#6a5a44', hair: '#2e211b', style: 'back', beard: 'full', jaw: 8.1, thick: 1, nose: 1 };
export const BRADY = { seed: 23, skin: '#ecc0a0', iris: '#5f7f98', hair: '#54382a', brow: '#a87c5a', smile: 1, style: 'fringe', child: 1, jaw: 7.2, nose: 1, lips: '#c47a6c' };
// Faces the crowd shares. Skin starts pale so a person's own tone can be laid over it.
const pale = '#f6e3d2'; export const CROWD = [
  { seed: 1, skin: pale, iris: '#5a4632', hair: '#444444', tint: 1, style: 'short', jaw: 8, thick: 1 }, { seed: 2, skin: pale, iris: '#4f6f8f', hair: '#444444', tint: 1, style: 'long', jaw: 6.4, lashes: 1, lips: '#c9766c' }, { seed: 3, skin: pale, iris: '#5b6b4a', hair: '#555555', tint: 1, style: 'short', beard: 'full', jaw: 8.2, thick: 1, nose: 2 },
  { seed: 4, skin: pale, iris: '#6a4a30', hair: '#444444', tint: 1, style: 'bun', jaw: 6.8, lashes: 1, lips: '#b9655e', age: 1 }, { seed: 6, skin: pale, iris: '#55708a', hair: '#777777', tint: 1, style: 'bald', beard: 'full', jaw: 7.8, age: 1, nose: 2, thick: 1 }, { seed: 7, skin: pale, iris: '#4a5a3a', hair: '#444444', tint: 1, style: 'bob', jaw: 6.6, lashes: 1, lips: '#c9766c' },
  { seed: 8, skin: pale, iris: '#5a4a34', hair: '#555555', tint: 1, style: 'messy', child: 1, jaw: 7, freckles: 1 }, { seed: 9, skin: pale, iris: '#46688a', hair: '#555555', tint: 1, style: 'bob', child: 1, jaw: 6.8, lashes: 1 }];
