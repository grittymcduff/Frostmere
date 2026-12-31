// Jointed bodies. Every limb hangs from the one before it, so a step travels from hip to knee to foot.
import * as THREE from 'three';
import { face } from './faces.js';
import { body, dog as dogShape } from './body.js';
import { mesh } from './voxel.js';
import { humanParts, dogParts, BODY as S, DOG as U } from './models.js';
const J = (p, x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); p.add(o); return o; };
export function skeleton(hd = 0) { // hd: head size for the shaped figures; 0 keeps the old square build
  const root = new THREE.Object3D(), hips = J(root, 0, 17 * S, 0), waist = J(hips, 0, 0, 0), neck = J(waist, 0, 13 * S, 0);
  const b = { root, hips, waist, neck, flapB: J(hips, 0, 0, -.13), flapF: J(hips, 0, 0, .13), pack: J(waist, 0, 8 * S, -.17) };
  for (const [n, s] of [['L', 1], ['R', -1]]) { b['sh' + n] = J(waist, s * (hd ? hd > .7 ? .252 : hd < .61 ? .240 : .284 : 7.4 * S), hd ? .505 : 11.5 * S, 0); b['el' + n] = J(b['sh' + n], 0, -5.5 * S, 0); b['hip' + n] = J(hips, s * (hd ? hd < .61 ? .088 : .102 : 2.8 * S), 0, 0); b['kn' + n] = J(b['hip' + n], 0, -8 * S, 0); }
  if (hd) { neck.position.y = .672; neck.position.z = .012; neck.scale.setScalar(hd); }
  return b;
}
export const headOf = f => (f?.child ? .93 : f?.lashes ? .60 : .615);
export const SLOTS = [['waist', 'torso'], ['neck', 'head'], ['flapB', 'skirtB'], ['flapF', 'skirtF'], ['shL', 'armU'], ['shR', 'armU'], ['elL', 'armL'], ['elR', 'armL'], ['hipL', 'legU'], ['hipR', 'legU'], ['knL', 'legL'], ['knR', 'legL']];
// ph: stride phase, k: 0 still .. 1 walking .. 2 running
export function pose(b, ph, k, t, seed = 0) {
  const w = Math.min(k, 1), run = Math.max(0, k - 1), s = Math.sin(ph), c = Math.cos(ph), A = .52 * w + .42 * run, br = Math.sin(t * 1.6 + seed);
  b.hipL.rotation.x = -A * s - .08 * run; b.hipR.rotation.x = A * s - .08 * run;
  b.knL.rotation.x = .06 + (.75 * w + .75 * run) * Math.max(0, c) ** 1.3 + .12 * w; b.knR.rotation.x = .06 + (.75 * w + .75 * run) * Math.max(0, -c) ** 1.3 + .12 * w;
  b.shL.rotation.x = A * .95 * s + br * .02; b.shR.rotation.x = -A * .95 * s + br * .02; b.shL.rotation.z = .07 + run * .10; b.shR.rotation.z = -.07 - run * .10;
  b.elL.rotation.x = -.14 - .25 * w - .95 * run - .22 * w * Math.max(0, -s); b.elR.rotation.x = -.14 - .25 * w - .95 * run - .22 * w * Math.max(0, s);
  b.hips.position.y = 17 * S - .015 * w - .03 * run + Math.abs(c) * (.035 * w + .055 * run); b.hips.rotation.y = -s * .09 * w; b.hips.rotation.z = c * .03 * w;
  b.waist.rotation.set(.05 * w + .20 * run + br * .008, s * .17 * w, -c * .025 * w); b.neck.rotation.set(-.04 * w - .13 * run, -s * .09 * w + (1 - w) * Math.sin(t * .4 + seed) * .35, 0);
  b.flapB.rotation.x = .05 + .16 * w + .42 * run + Math.sin(ph * 2 - .8) * (.09 * w + .13 * run); b.flapF.rotation.x = -.05 - A * Math.abs(s) * .85;
}
const mat4 = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; return o; };
export function traveller(look, scale, mat) {
  const g = look.bare ? {} : look.face ? body(look, mesh, look.hero ? .0150 : look.fine || .021) : humanParts(look), b = skeleton(look.face ? headOf(look.face) : 0); if (!look.face) g.skirtB = g.skirtF = g.skirt; if (!look.bare) for (const [j, p] of SLOTS) if (p !== 'head' || !look.face) b[j].add(mat4(g[p], look.face ? look.faceMat || mat : mat)); const fc = look.face && !look.bare ? face(look.face, look.faceMat || mat) : null; if (fc) b.neck.add(fc); if (g.pack) b.pack.add(mat4(g.pack, look.face ? look.faceMat || mat : mat));
  b.root.scale.setScalar(scale); b.root.rotation.order = 'YXZ';
  return { b, face: fc, root: b.root, scale, ph: Math.random() * 6, k: 0, yaw: Math.PI, pos: new THREE.Vector3(), vy: 0, packV: 0, packA: 0, lastY: 0, bend: 0, bd: 0, swim: 0, sw: 0, ride: 0, swing: 0, shoot: 0, fish: 0,
    update(dt, speed, t, air) {
      const kT = air ? 1.5 : speed < .15 ? 0 : speed < 3.4 ? speed / 3.0 : 1 + Math.min(1, (speed - 3.4) / 4.5); this.k += (kT - this.k) * Math.min(1, dt * 9);
      if (!air) this.ph += dt * speed * (2.35 - .85 * Math.max(0, this.k - 1)) / Math.sqrt(scale); pose(b, this.ph, this.k, t, scale * 9);
      if (air) { b.hipL.rotation.x = -.7; b.knL.rotation.x = 1.1; b.hipR.rotation.x = .25; b.knR.rotation.x = .6; b.shL.rotation.z = .7; b.shR.rotation.z = -.7; }
      this.bd += (this.bend - this.bd) * Math.min(1, dt * 6); if (this.bd > .01) { const q = this.bd; b.waist.rotation.x += .95 * q; b.neck.rotation.x -= .4 * q; b.shL.rotation.x -= 1.35 * q; b.shR.rotation.x -= 1.35 * q; b.elL.rotation.x -= .3 * q; b.elR.rotation.x -= .3 * q; for (const n of ['L', 'R']) { b['hip' + n].rotation.x -= .5 * q; b['kn' + n].rotation.x += .9 * q; } b.hips.position.y -= .09 * q; }
      this.sw += (this.swim - this.sw) * Math.min(1, dt * 6); let tilt = 0, lift = 0; const S1 = this.sw;
      if (S1 > .02) { const mv = Math.min(1, speed / 1.8), a = t * (3 + 2.2 * mv), L = (o, x) => { o.rotation.x += (x - o.rotation.x) * S1; }; tilt = (.10 + 1.22 * mv) * S1; lift = (.05 + .62 * mv) * scale * S1; L(b.shL, mv > .3 ? -1.6 + 1.5 * Math.sin(a) : -.5 + .3 * Math.sin(a)); L(b.shR, mv > .3 ? -1.6 - 1.5 * Math.sin(a) : -.5 + .3 * Math.sin(a + .5)); b.shL.rotation.z = .3 + .5 * (1 - mv) * (1 + Math.sin(a)) * .6; b.shR.rotation.z = -b.shL.rotation.z; L(b.elL, -.3); L(b.elR, -.3); L(b.hipL, .3 * Math.sin(a * 2)); L(b.hipR, -.3 * Math.sin(a * 2)); L(b.knL, .25 + .2 * Math.sin(a * 2)); L(b.knR, .25 - .2 * Math.sin(a * 2)); b.neck.rotation.x -= .75 * mv * S1; }
      if (this.ride) { const k = Math.sin(t * 7) * .04; for (const [n, s] of [['L', 1], ['R', -1]]) { b['hip' + n].rotation.set(-1.15, 0, s * .52); b['kn' + n].rotation.x = 1.05; b['sh' + n].rotation.set(-.75 + k, 0, s * .06); b['el' + n].rotation.x = -.55; } b.waist.rotation.set(.08 + k, 0, 0); b.flapB.rotation.x = .9; b.flapF.rotation.x = -1.1; } else { b.hipL.rotation.z = b.hipR.rotation.z = 0; }
      if (this.swing > 0) { this.swing += dt / (this.cuts ? .60 : .44) * (this.swk || 1); const q = this.swing, w = q < .42 ? q / .42 : 1 - Math.min(1, (q - .42) / .26), z = q < .42 ? -.35 - 2.5 * w : -2.85 * w + .15; b.shR.rotation.x = z; b.shL.rotation.x = z * .9; b.shL.rotation.z = -.35; b.elR.rotation.x = -.35 * w - .1; b.elL.rotation.x = -.9; b.waist.rotation.y = q < .42 ? -.45 * w : .5 * (1 - w); b.waist.rotation.x += q < .42 ? -.18 * w : .42 * (1 - w); if (q >= 1) this.swing = 0; }
      if (this.shoot > 0) { this.shoot += dt / .36; const q = this.shoot, w = q < .45 ? q / .45 : Math.max(0, 1 - (q - .45) * 5); b.shL.rotation.x = -.45 * w; b.elL.rotation.x = -.5 * w; b.shR.rotation.x = -1.45 - 1.15 * w; b.elR.rotation.x = -.12 - 1.0 * w; b.waist.rotation.y = .3 * w; b.waist.rotation.x += .12 * (1 - w); if (q >= 1) this.shoot = 0; }
      if (this.hold > 0) { const h = this.hold; b.shR.rotation.x += (-.80 + Math.sin(t * 1.6) * .04 - b.shR.rotation.x) * h; b.elR.rotation.x += (-.45 - b.elR.rotation.x) * h; }
      if (this.fish) { b.shL.rotation.x = -.95 + Math.sin(t * 1.2) * .03; b.elL.rotation.x = -.35; b.shR.rotation.x = -.75; b.elR.rotation.x = -.8; b.shR.rotation.z = .25; }
      // the pack is loose on its straps: a spring driven by how the body rises and falls
      fc?.tick(t, dt); const y = b.hips.position.y + this.pos.y, a = dt > 0 ? (y - this.lastY) / dt : 0; this.lastY = y; this.packV += (-this.packA * 190 - this.packV * 11 - a * 9) * dt; this.packA = Math.max(-.35, Math.min(.35, this.packA + this.packV * dt)); b.pack.rotation.x = this.packA * .5; b.pack.position.y = 8 * S + this.packA * .05;
      if (this.guard) { b.shL.rotation.set(-1.2, 0, -.5); b.elL.rotation.x = -.95; b.shR.rotation.set(.25, 0, -.35); b.elR.rotation.x = -.8; b.waist.rotation.y = -.25; } if (this.carry) for (const [n, s] of [['L', 1], ['R', -1]]) { b['sh' + n].rotation.set(-1.75, 0, s * .12); b['el' + n].rotation.x = -1.75; } if (this.hug) for (const [n, s] of [['L', 1], ['R', -1]]) { b['sh' + n].rotation.set(-1.45, 0, s * -.32); b['el' + n].rotation.x = -.7; } if (this.perch) for (const [n, s] of [['L', 1], ['R', -1]]) { b['hip' + n].rotation.set(-1.45, 0, s * .2); b['kn' + n].rotation.x = 1.5; b['sh' + n].rotation.set(-.6, 0, s * .1); b['el' + n].rotation.x = -.9; }
      this.root.position.copy(this.pos); this.root.position.y += lift + (this.perch || 0); if (this.perch) { this.root.position.x -= Math.sin(this.yaw) * .17; this.root.position.z -= Math.cos(this.yaw) * .17; } this.root.rotation.set(tilt, this.yaw + (this.spin || 0), 0);
    } };
}
export function hound(mat) {
  const g = dogShape(mesh), root = new THREE.Object3D(), D = {}, H = 15.5 * U; const add = (p, k, x, y, z) => { const o = J(p, x * U, y * U, z * U); o.add(mat4(g[k], mat)); return o; }; // offsets in blocks
  D.body = add(root, 'body', 0, 15.5, 0); D.neck = add(D.body, 'neck', 0, 2, 8.5); D.head = add(D.neck, 'head', 0, 9.5, .5);
  D.ears = [1, -1].map(s => { const e = add(D.head, 'ear', s * 2.7, 4.7, -.3), t = add(e, 'earTip', 0, 4.0, 0); e.scale.setScalar(.82); return { e, t, s, a: 0, v: 0 }; });
  D.legs = [[3, 8], [-3, 8], [3, -8.5], [-3, -8.5]].map(([x, z], i) => { const u = add(D.body, i < 2 ? 'legF' : 'legB', x, i < 2 ? -3.6 : -2.6, z), l = add(u, 'shin', 0, i < 2 ? -5.2 : -5.6, i < 2 ? 0 : -.6); return [u, l]; });
  D.tail = ['tail', 'tail', 'tailDark', 'tailDark', 'tailTip', 'tailTip'].map((k, i, a) => (a[i] = add(i ? a[i - 1] : D.body, k, 0, i ? 4.3 : 4.2, i ? 0 : -10.6)));
  return { root, joints: D, neck: D.neck, pos: new THREE.Vector3(), yaw: Math.PI, ph: 0, k: 0, up: 0, still: 0, sit: 0, sleep: false, sl: 0, dig: 0,
    update(dt, speed, t) {
      this.k += (Math.min(1, speed / 6) - this.k) * Math.min(1, dt * 8); this.v = speed; const k = this.k, m = this.swim ? Math.max(.7, Math.min(1, speed / 1.5)) : Math.min(1, speed / 1.5); this.ph += this.swim ? dt * 9 : dt * speed * (7.4 - 4.2 * k);
      D.legs.forEach(([u, l], i) => { const q = this.ph + (k > .6 ? [0, .5, Math.PI, Math.PI + .5][i] : [0, Math.PI, Math.PI, 0][i]), s = Math.sin(q), c = Math.max(0, Math.cos(q)), A = .5 * m + .45 * k; if (i < 2) { u.rotation.x = -A * s; l.rotation.x = .04 + (.8 * m + .3 * k) * c; } else { u.rotation.x = -.16 - A * s; l.rotation.x = .26 - (.45 * m + .2 * k) * c; } });
      D.body.position.y = H + Math.abs(Math.sin(this.ph)) * (.012 * m + .045 * k); D.body.rotation.x = Math.sin(this.ph) * .13 * k; D.neck.rotation.x = .42 + .22 * k - Math.sin(this.ph) * .08 * k;
      D.head.rotation.set(-.36 - .2 * k + Math.sin(t * 1.1) * .06, (1 - m) * Math.sin(t * .7) * .55, (1 - m) * Math.sin(t * .31) * .2);
      // ears: the base swings a little, the tips flop after it. One stands taller than the other.
      D.ears.forEach((q, i) => { q.v += (-q.a * 130 - q.v * 7 + Math.cos(this.ph + i * .5) * 34 * k + (i ? 1 : -1) * Math.cos(t * .31) * 1.5 * (1 - m)) * dt; q.a += q.v * dt; q.e.rotation.set(-k * .45 - q.a * .4, 0, -q.s * (.52 + i * .12)); q.t.rotation.set((i ? 1.75 : 1.45) + q.a * 2.2 - k * .5, 0, -q.s * (i ? .75 : .45)); });
      this.up += (m - this.up) * Math.min(1, dt * 3); D.tail.forEach((q, i) => { q.rotation.x = i ? .20 + .06 * this.up : -2.05 + .75 * this.up; q.rotation.z = Math.sin(t * (8 + 4 * m + (this.joy > 0 ? 9 : 0)) - i * .55) * (.10 + i * .035 + (this.joy > 0 ? .12 : 0)); });
      // left waiting, he sits
      this.still = speed < .1 ? this.still + dt : 0; this.sit += (((this.still > 2.5 || this.joy > 0) && !this.swim && !this.sleep && !this.dig ? 1 : 0) - this.sit) * Math.min(1, dt * 4); const z = this.sit;
      if (z > .01) { D.body.rotation.x -= .62 * z; D.body.position.y -= 2.6 * U * z; D.neck.rotation.x += .30 * z; D.head.rotation.x += .30 * z; D.legs.forEach(([u, l], i) => { if (i < 2) { u.rotation.x += .60 * z; } else { u.rotation.x += -.62 * z; l.rotation.x += 1.0 * z; } }); D.tail[0].rotation.x += .72 * z; }
      this.sl += ((this.sleep ? 1 : 0) - this.sl) * Math.min(1, dt * 5); const q = this.sl; if (q > .01) { D.body.position.y -= (9.6 - Math.sin(t * 1.5) * .25) * U * q; D.neck.rotation.x += .95 * q; D.head.rotation.set(D.head.rotation.x * (1 - q) - .75 * q, .25 * q, 0); D.legs.forEach(([u, l], i) => { u.rotation.x += (i < 2 ? -1.35 : -1.3) * q; l.rotation.x += (i < 2 ? .1 : 2.3) * q; }); D.tail.forEach((s, i) => { s.rotation.z = (i ? .3 : .5) * q + s.rotation.z * (1 - q); }); }
      if (this.nose > .01) { const q = this.nose * (1 - this.sit) * (1 - this.sl); D.neck.rotation.x += (1.02 + Math.sin(t * 5.3) * .05) * q; D.head.rotation.x += (.28 + Math.sin(t * 9) * .03) * q; D.head.rotation.y += Math.sin(t * 1.3) * .35 * q; } if (this.dig) { D.body.rotation.x += .28; D.neck.rotation.x += .5; D.legs.forEach(([u, l], i) => { if (i < 2) { u.rotation.x = -.7 + Math.sin(t * 17 + i * 3.1) * .6; l.rotation.x = .4; } }); }
      this.root.position.copy(this.pos); this.root.rotation.y = this.yaw;
    } };
}
