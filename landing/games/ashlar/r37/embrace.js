// A real hug: arms that go round somebody, hands that land on a back, a head that comes down to rest.
// Give a figure o.embrace = { w, L: [point, elbow], R: [point, elbow], lean, turn, head: [nod, look, tilt] }, points in the world; it is laid over whatever pose he is in.
import * as THREE from 'three';
const Q = THREE.Quaternion, V3 = THREE.Vector3, X = new V3(1, 0, 0), Y = new V3(0, 1, 0), Z = new V3(0, 0, 1);
// a spot on somebody: side (+ is their left), height, forward, in metres
export const on = (o, side, up, fwd, out = new V3()) => out.set(o.pos.x + Math.cos(o.yaw) * side + Math.sin(o.yaw) * fwd, o.pos.y + up, o.pos.z - Math.sin(o.yaw) * side + Math.cos(o.yaw) * fwd);
export function canHug(o) {
  const F = o.fig; if (!F || o.canHug) return !!F; o.canHug = 1; const { H, bones, wq, wp, restP, order, K } = F, at = k => H.bones.indexOf(k), par = H.par, A = ['Left', 'Right'].map(s => [at(s + 'Arm'), at(s + 'ForeArm'), at(s + 'Hand')]), SP = ['Spine02', 'Spine01', 'Spine'].map(at).filter(i => i >= 0), NK = at('neck'), HD = at('Head');
  const len = A.map(([, b, c]) => [restP[b].length(), restP[c].length()]), q = new Q(), q2 = new Q(), t = new V3(), d = new V3(), e = new V3(), h = new V3(), c0 = new V3(), before = A.map(l => l.map(() => new Q())); let w = 0;
  const fk = i => { const p = par[i]; if (p < 0) return; wq[i].copy(wq[p]).multiply(bones[i].quaternion); wp[i].copy(restP[i]).applyQuaternion(wq[p]).add(wp[p]); }, all = () => { for (const i of order) fk(i); };
  const spin = (i, a, x) => { q.setFromAxisAngle(x, a); q2.copy(q).multiply(wq[i]); bones[i].quaternion.copy(q.copy(wq[par[i]]).invert().multiply(q2)); all(); };
  const aim = (i, tip, dir) => { c0.copy(wp[tip]).sub(wp[i]).normalize(); q.setFromUnitVectors(c0, dir).multiply(wq[i]); bones[i].quaternion.copy(q2.copy(wq[par[i]]).invert().multiply(q)); };
  const old = o.manner; o.manner = function (dt, ...a) {
    old?.call(this, dt, ...a); const E = this.embrace, go = E ? E.w ?? 1 : 0; w += (go - w) * Math.min(1, dt * 3.2); if (w < .004) { w = go ? w : 0; return; } const S = E || this.lastHug; if (!S) return; this.lastHug = S;
    if (S.lean) for (const i of SP) spin(i, S.lean / SP.length * w, X); if (S.turn) for (const i of SP) spin(i, S.turn / SP.length * w, Y); if (S.head) for (const i of [NK, HD]) { spin(i, S.head[0] / 2 * w, X); spin(i, S.head[1] / 2 * w, Y); spin(i, S.head[2] / 2 * w, Z); }
    this.root.position.copy(this.pos); this.root.updateWorldMatrix(true, false);
    for (const k of [0, 1]) { const s = k ? S.R : S.L; if (!s) continue; const [a, b, c] = A[k], [l1, l2] = len[k]; before[k].forEach((m, j) => m.copy(bones[A[k][j]].quaternion)); this.root.worldToLocal(t.copy(s[0])).divideScalar(K); d.copy(t).sub(wp[a]); let D = d.length(); d.divideScalar(D || 1); D = Math.min(D - .05, (l1 + l2) * .985); D = Math.max(D, Math.abs(l1 - l2) + .03);
      const x = (l1 * l1 - l2 * l2 + D * D) / (2 * D), y = Math.sqrt(Math.max(0, l1 * l1 - x * x)); h.set(...s[1]); h.addScaledVector(d, -h.dot(d)).normalize(); e.copy(d).multiplyScalar(x).addScaledVector(h, y).normalize(); aim(a, b, e); fk(a); fk(b); fk(c); c0.copy(wp[a]).addScaledVector(d, D).sub(wp[b]).normalize(); { const v = c0.clone(); aim(b, c, v); } fk(b); fk(c);
      [a, b, c].forEach((i, j) => { bones[i].quaternion.copy(before[k][j].slerp(bones[i].quaternion, w)); }); fk(a); fk(b); fk(c); }
  }; return true; }
// three of them, all at once
export const family = (dad, mom, boy) => { const p = (...a) => on(...a); dad.embrace = { w: 1, L: [p(mom, -.05, 1.20, -.17), [.75, -.35, -.2]], R: [p(boy, 0, .86, -.15), [-.8, -.4, 0]], lean: .20, head: [.34, .10, .16] }; mom.embrace = { w: 1, R: [p(dad, .02, 1.44, -.10), [-.9, .1, -.1]], L: [p(boy, 0, 1.06, -.13), [.8, -.5, 0]], lean: .08, head: [.22, -.20, .20] }; boy.embrace = { w: 1, L: [p(mom, -.13, .98, -.13), [.8, -.3, -.2]], R: [p(mom, .15, .94, -.12), [-.8, -.3, -.2]], lean: .10, head: [.05, .55, .10] }; };
export const pair = (dad, boy) => { dad.embrace = { w: 1, L: [on(boy, -.05, .84, -.15), [.8, -.35, -.1]], R: [on(boy, .06, 1.04, -.13), [-.8, -.35, -.1]], lean: .52, head: [.10, -.25, .12] }; boy.embrace = { w: 1, L: [on(dad, -.17, 1.02, -.05), [.8, -.2, 0]], R: [on(dad, .17, 1.00, -.05), [-.8, -.2, 0]], lean: .02, head: [-.05, .5, .08] }; };
export const letGo = (...l) => { for (const o of l) if (o) o.embrace = null; };
