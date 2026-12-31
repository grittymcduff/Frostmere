// Three real cuts with the sword, posed by hand: a slash down across the body, a backhand that comes back along the same line,
// and a two-handed chop. The feet and hips go first, then the shoulders, then the arm, and the point of the blade arrives last.
// Metres in Dad's own model, seen from inside him: +x is his left, +y up, +z straight ahead.
import * as THREE from 'three';
const V3 = THREE.Vector3, cl = x => Math.max(0, Math.min(1, x)), sm = x => { x = cl(x); return x * x * (3 - 2 * x); };
// each key: time, grip, which way the blade points, [lean, turn, tilt of the trunk], [hips across, down, forward], where the elbow goes
export const TIME = .60, HIT = .34;
const CUTS = {
  slash: { two: 0, keys: [
    [.17, [-.36, 1.50, .02], [-.30, .80, -.52], [-.05, -.52, -.05], [-.02, -.030, -.05], [-1, -.25, -.35]],
    [.26, [-.30, 1.47, .30], [-.42, .66, .62], [.06, -.26, 0], [-.01, -.045, .03], [-1, -.35, -.1]],
    [HIT, [-.06, 1.24, .54], [-.02, .12, .99], [.16, .10, .05], [.01, -.070, .09], [-.8, -.8, .1]],
    [.42, [.17, 1.03, .47], [.56, -.24, .79], [.22, .36, .08], [.02, -.080, .11], [-.6, -.9, .2]],
    [.53, [.30, .92, .30], [.88, -.42, .22], [.22, .50, .09], [.025, -.080, .11], [-.5, -.9, .3]],
    [.64, [.31, .91, .26], [.92, -.36, .08], [.19, .48, .08], [.02, -.070, .10], [-.5, -.9, .3]]], foot: [-.13, .20], from: 0 },
  back: { two: 0, keys: [
    [.15, [.31, 1.06, .22], [.86, .30, -.40], [.10, .55, .06], [.02, -.050, .02], [-.4, -.9, .4]],
    [.25, [.20, 1.10, .42], [.80, .14, .58], [.12, .30, .03], [.01, -.065, .06], [-.5, -.9, .3]],
    [HIT, [-.06, 1.17, .55], [.08, .10, .99], [.10, -.05, 0], [0, -.070, .09], [-.6, -.8, .2]],
    [.42, [-.31, 1.24, .46], [-.60, .16, .78], [.05, -.32, -.03], [-.015, -.060, .09], [-.8, -.7, 0]],
    [.53, [-.48, 1.31, .22], [-.94, .28, .18], [.01, -.47, -.05], [-.025, -.050, .08], [-.9, -.6, -.3]],
    [.64, [-.50, 1.32, .17], [-.93, .34, .02], [.01, -.45, -.05], [-.025, -.045, .07], [-.9, -.6, -.3]]], foot: [.18, -.14], from: 1 },
  chop: { two: 1, keys: [
    [.20, [-.07, 1.76, .10], [.02, .42, -.90], [-.17, -.10, 0], [0, -.010, -.06], [-1, .1, .2]],
    [.27, [-.06, 1.72, .32], [.01, .93, .36], [-.02, -.06, 0], [0, -.040, .02], [-1, -.1, .2]],
    [HIT, [-.04, 1.42, .52], [0, .30, .95], [.18, 0, 0], [0, -.090, .09], [-.9, -.6, .1]],
    [.41, [-.03, 1.08, .50], [0, -.26, .97], [.34, .04, 0], [0, -.130, .12], [-.8, -.8, 0]],
    [.52, [-.03, .92, .42], [0, -.50, .87], [.40, .05, 0], [0, -.140, .12], [-.8, -.8, 0]],
    [.66, [-.03, .93, .40], [0, -.46, .89], [.36, .05, 0], [0, -.125, .11], [-.8, -.8, 0]]], foot: [.22, -.16], from: 0 },
  // round and round, arm straight out: the turning itself is done by the whole body (moves.js)
  whirl: { two: 0, keys: [
    [.10, [-.56, 1.16, .10], [-.93, .08, -.34], [.04, -.20, -.06], [0, -.06, 0], [-.9, -.5, -.2]],
    [.20, [-.62, 1.12, .20], [-.97, .02, .22], [.12, .16, -.08], [0, -.09, .02], [-.8, -.6, .1]],
    [.54, [-.60, 1.10, .24], [-.95, .00, .30], [.12, .22, -.08], [0, -.09, .02], [-.8, -.6, .1]],
    [.64, [-.42, 1.02, .34], [-.70, -.20, .68], [.10, .16, -.04], [0, -.05, .02], [-.6, -.8, .1]]], foot: [.10, .10], from: 0 },
  // both hands over the head on the way up, and all of it coming down at once
  leap: { two: 1, keys: [
    [.12, [-.06, 1.62, .12], [.04, .72, -.69], [-.20, .06, 0], [0, .02, -.02], [-.9, .1, .3]],
    [.26, [-.05, 1.66, .10], [.03, .60, -.80], [-.26, .04, 0], [0, .03, -.03], [-.9, .1, .3]],
    [HIT, [-.02, 1.04, .56], [.02, -.18, .98], [.40, 0, 0], [0, -.15, .08], [-.8, -.6, .1]],
    [.42, [-.02, .82, .52], [.02, -.46, .89], [.52, 0, 0], [0, -.20, .09], [-.7, -.8, .1]],
    [.64, [-.05, .88, .46], [.05, -.36, .93], [.40, .02, 0], [0, -.14, .07], [-.7, -.8, .1]]], foot: [-.10, .16], from: 0 },
};
// a smooth line through the keys that never overshoots a key that is a turning point
const curve = (K, t, get, n, out) => { let i = 0; while (i < K.length - 2 && K[i + 1][0] < t) i++; const a = K[i], b = K[i + 1], h = b[0] - a[0], u = cl((t - a[0]) / h), z = K[i - 1], y = K[i + 2], u2 = u * u, u3 = u2 * u; for (let k = 0; k < n; k++) { const pa = get(a, k), pb = get(b, k), d = (pb - pa) / h, d0 = z ? (pa - get(z, k)) / (a[0] - z[0]) : 0, d1 = y ? (get(y, k) - pb) / (y[0] - b[0]) : 0, m0 = z && d0 * d > 0 ? 2 * d0 * d / (d0 + d) : 0, m1 = y && d1 * d > 0 ? 2 * d1 * d / (d1 + d) : 0; out[k] = pa * (2 * u3 - 3 * u2 + 1) + m0 * h * (u3 - 2 * u2 + u) + pb * (3 * u2 - 2 * u3) + m1 * h * (u3 - u2); } return out; };
const tmp = [0, 0, 0];
export function createCuts() {
  const X = { on: 0, w: 0, name: 'slash', t: 0, last: -9, grip: new V3(), blade: new V3(0, 0, 1), body: [0, 0, 0], hips: [0, 0, 0], elbow: [0, -1, 0], foot: [0, 0], two: 0, power: 0 }, g0 = new V3(-.30, .95, .22), b0 = new V3(-.1, .1, 1); let K = null, n = 0, clock = 0;
  const pick = heavy => { n = clock - X.last < 1.15 && !heavy ? (n + 1) % 3 : 0; X.name = CUTS[heavy] ? heavy : heavy ? 'chop' : ['slash', 'back', 'chop'][n]; const c = CUTS[X.name], live = X.w > .25; const s = live ? [X.grip.toArray(), X.blade.toArray(), [...X.body], [...X.hips], [...X.elbow]] : [g0.toArray(), b0.toArray(), [0, 0, 0], [0, 0, 0], [-.6, -.8, -.2]]; X.f0 = live ? [...X.foot] : [0, 0]; K = [[0, ...s], ...c.keys]; X.two = c.two; X.c = c; };
  X.at = (t, grip, blade) => { curve(K, t, (q, k) => q[1][k], 3, tmp); grip.fromArray(tmp); curve(K, t, (q, k) => q[2][k], 3, tmp); return blade.fromArray(tmp).normalize(); };
  // swing: 0 when not swinging, otherwise how far through it is
  X.step = (dt, swing, heavy) => { clock += dt; if (swing > 0 && (!X.on || swing < X.t - .2)) { pick(heavy); X.on = 1; } if (!(swing > 0) && X.on) X.on = 0; const p0 = X.t; if (X.on) { X.t = swing; X.last = clock; } X.prev = X.on ? Math.min(p0, X.t) : 0; if (!K) return X;
    const t = X.on ? X.t : 1; X.at(Math.min(t, .66), X.grip, X.blade); curve(K, Math.min(t, .66), (q, k) => q[3][k], 3, X.body); curve(K, Math.min(t, .66), (q, k) => q[4][k], 3, X.hips); curve(K, Math.min(t, .66), (q, k) => q[5][k], 3, X.elbow);
    const st = sm((t - .10) / .24); for (const k of [0, 1]) X.foot[k] = X.f0[k] + (X.c.foot[k] - X.f0[k]) * st; X.stepUp = Math.sin(Math.PI * cl((t - .10) / .24)) * .05; X.lead = X.c.foot[1] > X.c.foot[0] ? 1 : 0;
    const to = X.on ? (t < .68 ? 1 : 1 - sm((t - .68) / .32)) : 0; X.w = to < X.w ? Math.max(to, X.w - dt * 6) : Math.min(to, X.w + dt * 11); return X; };
  return X;
}
// the light left hanging in the air behind the blade, worked out from the cut itself, so it is a clean curve at any frame rate
export function createTrail(airy) { const N = 22, pos = new Float32Array(N * 6), col = new Float32Array(N * 8), idx = []; for (let i = 0; i < N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 4)); g.setIndex(idx); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: THREE.AdditiveBlending })); m.frustumCulled = false; m.visible = false; m.renderOrder = 3; const gr = new V3(), bl = new V3();
  m.show = (X, len, K) => { const t = X.t, head = Math.min(t, .56), tail = Math.max(.235, t - .17), life = X.on ? 1 - sm((t - .46) / .18) : 0; m.visible = life > .01 && head > tail + .01; if (!m.visible) return; for (let i = 0; i < N; i++) { const u = i / (N - 1), s = tail + (head - tail) * u; X.at(s, gr, bl); const q = i * 6; for (const [k, d] of [[0, len * (.46 - .0 * u)], [3, len]]) { pos[q + k] = (gr.x + bl.x * d) * K; pos[q + k + 1] = (gr.y + bl.y * d) * K; pos[q + k + 2] = (gr.z + bl.z * d) * K; } const a = u * u * life * .55; col.set([.75, .88, 1, 0, 1, .98, .9, a], i * 8); } g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true; }; return m; }
