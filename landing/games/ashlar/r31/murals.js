// Pictures inlaid in the walls and floors of the Makers' halls: hands, paws, and small people at work.
// Drawn with either kit, craft.js Pile or shape.js Form, in blocks, on the plane x, y with z towards you.
const TAU = Math.PI * 2, T = .16;
const bar = (P, a, b, r, cat, c) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); P.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0, 0, 0, Math.atan2(dy, dx), 1, () => P.ball(0, 0, 0, L / 2 + r, r, T, cat, c, { n: 12, m: 5, j: .02, f: v => { const k = Math.min(1, Math.max(0, (Math.abs(v.x) - L / 2) / r)); v.y = Math.sign(v.y || 1) * Math.min(Math.abs(v.y) * 1.6, r * Math.sqrt(Math.max(0, 1 - k * k))); } })); };
const dot = (P, x, y, rx, ry, cat, c, o = {}) => P.ball(x, y, 0, rx, ry, T, cat, c, { n: 16, m: 5, j: .02, ...o });
export const mark = (P, k, c, cat = 'plain') => {
  if (k === 'paw') { dot(P, 0, -1.5, 2.5, 1.9, cat, c); for (const [x, y] of [[-3, .7], [-1.15, 2.5], [1.15, 2.5], [3, .7]]) dot(P, x, y, .85, 1.25, cat, c, { rz: -x * .1 }); return; }
  const s = k === 'big' ? 1 : .73; P.at(0, 0, 0, 0, 0, 0, s, () => { dot(P, .2, -2.4, 3.1, 3, cat, c); for (const [x, y, X, Y, r] of [[-1.9, 0, -2.5, 3.2, .78], [-.5, .3, -.7, 4.7, .82], [1, .3, 1.2, 4.4, .8], [2.4, -.2, 3, 2.8, .72], [-1.8, -3.2, -4.6, -.4, .84]]) bar(P, [x, y], [X, Y], r, cat, c); }); };
// little people, feet at 0, 0
export const figure = (P, k, c, cat = 'plain') => { const B = (a, b, r) => bar(P, a, b, r, cat, c), D = (x, y, a, b, o) => dot(P, x, y, a, b, cat, c, o); ({
  man: () => { D(0, 11.4, 1.35, 1.5); D(0, 7, 1.7, 2.6); B([-1.6, 8.4], [-2.9, 4.4], .55); B([1.6, 8.4], [2.9, 4.4], .55); B([-.8, 4.6], [-1.1, .5], .75); B([.8, 4.6], [1.1, .5], .75); }, lift: () => { D(0, 9.4, 1.3, 1.45); D(0, 5.6, 1.7, 2.6); B([-1.5, 7.2], [-2.9, 12.4], .55); B([1.5, 7.2], [2.9, 12.4], .55); B([-.8, 3.4], [-1.3, .5], .75); B([.8, 3.4], [1.3, .5], .75); },
  boy: () => { D(0, 6.9, 1.2, 1.25); D(0, 3.9, 1.15, 1.7); B([-1, 4.8], [-2, 3], .4); B([1, 4.8], [2, 3], .4); B([-.5, 2.2], [-.8, .4], .5); B([.5, 2.2], [.8, .4], .5); }, crawl: () => { D(2.6, 4, 1.1, 1.15); D(0, 2.2, 2.4, 1); B([1.4, 1.8], [2.4, .4], .42); B([-1.6, 1.8], [-1.2, .4], .45); B([-2, 1.6], [-3.2, .4], .45); },
  dog: () => { D(0, 2.7, 2.6, 1.1); D(2.7, 4.3, 1.15, .95); B([3.2, 4.1], [4.1, 3.9], .45); B([2.1, 5], [2, 5.6], .35); B([-2.4, 3.3], [-3.6, 4.9], .35); for (const x of [-1.8, -.9, 1.1, 1.9]) B([x, 2], [x, .4], .38); } })[k](); };
// a cushion of moss on a stone floor
export const mossAt = (P, x, y, z, r, i) => { const C = ['#5a713a', '#677f45', '#4e6433']; for (let k = 0; k < 3; k++) { const a = i * 2.4 + k * 2.1, q = k ? r * .75 : 0; P.ball(x + Math.cos(a) * q, y - .04, z + Math.sin(a) * q, r * (k ? .62 : 1), .16 + .06 * (k & 1), r * (k ? .55 : .8), 'plain', C[(i + k) % 3], { n: 11, m: 5, ry: a, f: v => { const w = 1 + .16 * Math.sin(Math.atan2(v.z, v.x) * 5 + i); v.x *= w; v.z *= w; } }); } void TAU; };
// the Makers' four signs: sun, water, mountain, eye
export const sign = (P, k, c, cat = 'glow') => { const B = (a, b, r = .36) => bar(P, a, b, r, cat, c); [
  () => { dot(P, 0, 0, 1.35, 1.35, cat, c); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; B([Math.cos(a) * 2.2, Math.sin(a) * 2.2], [Math.cos(a) * 3.2, Math.sin(a) * 3.2]); } },
  () => { for (const y of [1.4, -1.6]) for (let i = 0; i < 4; i++) { const u = -3.1 + i * 1.55, d = i & 1 ? .7 : -.7; B([u, y + d], [u + 1.55, y - d]); } },
  () => { B([-3.1, -2.9], [0, 3.1]); B([0, 3.1], [3.1, -2.9]); B([-3.1, -2.9], [3.1, -2.9]); B([-1.2, .3], [0, -1]); B([0, -1], [1.2, .3]); },
  () => { for (const s of [1, -1]) for (let i = 0; i < 6; i++) { const f = u => [-3.2 + 6.4 * u, s * 2 * Math.sin(u * Math.PI)]; B(f(i / 6), f((i + 1) / 6), .32); } dot(P, 0, 0, .95, .95, cat, c); }][k](); };
