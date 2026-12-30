// Ground tiles that sharpen as you get near, and crowds of repeated models drawn at the right detail.
import * as THREE from 'three';
import { makeCore } from './core.js';
import { landMaterial } from './land.js';
import { blockMaterial } from './voxel.js';

export class Ground {
  constructor(scene, Q) {
    this.scene = scene; this.N = Q.cells; this.split = Q.split; this.cell = Q.cell; this.mat = landMaterial(blockMaterial({ grain: Q.cell > .3 ? .25 : .2, world: true, moss: .5, cob: .23 })); this.tiles = new Map(); this.busy = 0; this.queue = []; this.came = []; this.made = 0; this.px = 1e9;
    const src = `const core=(${makeCore.toString()})();onmessage=e=>{if(e.data.stamp){core.stamp(e.data.stamp);return}const [k,x,z,c,n]=e.data;const m=core.chunk(x,z,c,n);let a=1e9,b=-1e9;for(let i=1;i<m.pos.length;i+=3){const y=m.pos[i];if(y<a)a=y;if(y>b)b=y}m.lo=a;m.hi=b;postMessage([k,m],[m.pos.buffer,m.nor.buffer,m.col.buffer,m.idx.buffer])}`;
    const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
    this.workers = Array.from({ length: Q.workers }, () => { const w = new Worker(url); w.load = 0; w.onmessage = e => { w.load--; this.came.push(e.data); }; return w; });
    this.root = { x: -4096, z: -6144, s: 8192, k: 'r' };
  }
  stamp(list) { for (const w of this.workers) w.postMessage({ stamp: list }); }
  receive([k, m]) {
    const t = this.tiles.get(k); if (!t) return; const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(m.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m.nor, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(m.col, 4, true)); g.setIndex(new THREE.BufferAttribute(m.idx, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(this.N / 2, (m.lo + m.hi) / 2, this.N / 2), Math.hypot(this.N * .75, (m.hi - m.lo) / 2 + 1));
    const o = new THREE.Mesh(g, this.mat), c = t.s / this.N; o.position.set(t.x, m.y, t.z); o.scale.set(c, m.ch, c); o.receiveShadow = true; o.castShadow = c <= 1 && m.steep > .4; /* ground this gentle never stands between the light and anything */ o.visible = false; o.matrixAutoUpdate = false; o.updateMatrix(); this.scene.add(o); t.mesh = o; t.wait = false; this.made++;
  }
  // Only looked over again when you have moved a little or new ground has come in, and new ground is taken in a piece or two a frame.
  update(p, all) {
    this.frame = (this.frame || 0) + 1; const lots = all ? 99 : this.queue.length > 40 ? 6 : this.queue.length > 12 ? 2 : 1; let fresh = 0; for (; fresh < lots && this.came.length; fresh++) this.receive(this.came.shift());
    if (!fresh && Math.abs(p.x - this.px) + Math.abs(p.y - this.py) + Math.abs(p.z - this.pz) < .8) { if (this.queue.length) this.send(); return this.queue.length + this.came.length; }
    this.px = p.x; this.py = p.y; this.pz = p.z; this.queue.length = 0; for (const t of this.tiles.values()) { t.was = t.mesh ? t.mesh.visible : false; t.show = false; }
    this.visit(this.root, p); for (const t of this.tiles.values()) if (t.mesh && t.was !== t.show) t.mesh.visible = t.show;
    this.queue.sort((a, b) => a.d - b.d); this.send();
    if (this.frame - (this.swept || 0) > 60) { this.swept = this.frame; for (const [k, t] of this.tiles) if ((t.mesh || !t.sent) && this.frame - t.seen > 900) { if (t.mesh) { this.scene.remove(t.mesh); t.mesh.geometry.dispose(); } this.tiles.delete(k); } }
    return this.queue.length + this.came.length;
  }
  away(n, p) { return Math.hypot(Math.max(n.x - p.x, 0, p.x - n.x - n.s), Math.max(n.z - p.z, 0, p.z - n.z - n.s), Math.max(0, p.y - 260) * .5); }
  want(n, d) { let t = this.tiles.get(n.k); if (!t) { t = { x: n.x, z: n.z, s: n.s, k: n.k, wait: true, sent: false, d: 0 }; this.tiles.set(n.k, t); } t.seen = this.frame; if (t.wait && !t.sent) { t.d = d; this.queue.push(t); } return t; }
  visit(n, p) {
    const d = this.away(n, p), t = this.want(n, d - n.s * 4);
    if (n.s > this.N * this.cell && d < n.s * this.split) { const h = n.s / 2, ch = n.ch ||= [0, 1, 2, 3].map(i => ({ x: n.x + (i & 1) * h, z: n.z + (i >> 1) * h, s: h, k: n.k + i })); let all = true; for (let i = 0; i < 4; i++) if (!this.want(ch[i], this.away(ch[i], p) - h * 4).mesh) all = false; if (all) { for (let i = 0; i < 4; i++) this.visit(ch[i], p); return; } }
    if (t.mesh) t.show = true;
  }
  send() { let i = 0; for (; i < this.queue.length; i++) { const t = this.queue[i]; if (t.sent) continue; let w = this.workers[0]; for (const q of this.workers) if (q.load < w.load) w = q; if (w.load >= 3) break; w.load++; t.sent = true; w.postMessage([t.k, t.x, t.z, t.s / this.N, this.N]); } if (i) this.queue.splice(0, i); }
}

const up = (a, n) => { a.clearUpdateRanges(); a.addUpdateRange(0, n); a.needsUpdate = true; };
const F = new THREE.Frustum(), PM = new THREE.Matrix4();
const FP = new Float64Array(16), was = new Float64Array(16); let looks = 0; // the four sides of the view, and how many different views there have been
export const setFrustum = cam => { F.setFromProjectionMatrix(PM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const e = PM.elements; let same = true; for (let i = 0; i < 16; i++) if (was[i] !== e[i]) { was[i] = e[i]; same = false; } if (same) return; looks++; for (let i = 0; i < 4; i++) { const p = F.planes[i]; FP[i * 4] = p.normal.x; FP[i * 4 + 1] = p.normal.y; FP[i * 4 + 2] = p.normal.z; FP[i * 4 + 3] = p.constant; } };
export class Crowd { // one model, many places; each place picks a level of detail every frame
  constructor(scene, geos, dists, mat, { tint = false, shadow = 1, r, hide = 0, lazy = false } = {}) { Object.assign(this, { scene, geos, dists, mat, tint, shadow, hide, lazy }); this.items = []; this.r = r ?? 1; this.own = r === undefined; }
  add(x, y, z, ry = 0, s = 1, c) { const co = Math.cos(ry) * s, si = Math.sin(ry) * s; this.items.push({ x, y, z, r: this.r * s, m: [co, 0, -si, 0, 0, s, 0, 0, si, 0, co, 0, x, y, z, 1], c: c || [1, 1, 1] }); }
  build() {
    if (this.own) { const b = (this.geos[0].index ? this.geos[0] : this.geos[1]).boundingSphere; this.r = b.radius + b.center.length(); for (const it of this.items) it.r *= this.r; } // shapes may arrive after the places
    const n = Math.max(1, this.items.length); this.fades = [];
    this.meshes = this.geos.map((g, i) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aF', a); this.fades.push(a);
      const m = new THREE.InstancedMesh(g, this.mat, n); if (this.tint) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3);
      m.frustumCulled = false; m.castShadow = i < this.shadow; m.receiveShadow = true; m.count = 0;
      // only the instances near enough to cast a visible shadow are listed first and drawn into the shadow map
      m.onBeforeShadow = () => { m.all = m.count; m.count = this.ns[i]; }; m.onAfterShadow = () => { m.count = m.all; };
      this.scene.add(m); return m;
    });
    this.ns = new Int32Array(this.meshes.length); this.late = []; this.n = new Int32Array(this.meshes.length); return this;
  }
  // the places as plain numbers in one run of memory: thousands of them are looked at every frame
  pack() { const I = this.items, n = I.length; this.src = I; this.cnt = n; this.at = new Float32Array(n * 4); this.mt = new Float32Array(n * 16); this.tn = this.tint ? new Float32Array(n * 3) : null; for (let i = 0; i < n; i++) { const it = I[i]; this.at[i * 4] = it.x; this.at[i * 4 + 1] = it.y; this.at[i * 4 + 2] = it.z; this.at[i * 4 + 3] = it.r; this.mt.set(it.m, i * 16); if (this.tn) this.tn.set(it.c, i * 3); } }
  put(l, i, f, d) { if (d > 95) { const t = this.late, k = this.nl; t[k] = l; t[k + 1] = i; t[k + 2] = f; this.nl = k + 3; } else this.write(l, i, f); }
  write(l, i, f) { const m = this.meshes[l], k = this.n[l]++, A = m.instanceMatrix.array, B = this.mt; for (let a = k * 16, b = i * 16, e = b + 16; b < e; a++, b++) A[a] = B[b]; this.fades[l].array[k] = f; if (this.tn) { const C = m.instanceColor.array, T = this.tn; C[k * 3] = T[i * 3]; C[k * 3 + 1] = T[i * 3 + 1]; C[k * 3 + 2] = T[i * 3 + 2]; } }
  // Near a change of detail both copies are drawn. The new one comes in over the old, which stays whole until the new is whole, so nothing is ever seen through.
  // sight: the line from camera to player; slim things standing right on it dissolve too.
  update(cam, sight) {
    const D = this.dists, last = D.length - 1, first = this.lazy && !this.geos[0].index ? 1 : 0, hide = this.hide && sight ? this.hide : 0, sx = hide ? sight.x : 0, sz = hide ? sight.z : 0; let fresh = false;
    if (this.items !== this.src || this.items.length !== this.cnt) { this.pack(); fresh = true; } if (!fresh && this.seen === looks && this.sx === sx && this.sz === sz && this.first === first) return; this.seen = looks; this.sx = sx; this.sz = sz; this.first = first; // nothing has moved since last time
    const n = this.n.fill(0), px = cam.x, py = cam.y, pz = cam.z, P = FP, at = this.at, most = D[last] * D[last], N = this.cnt * 4; this.nl = 0;
    for (let k = 0; k < N; k += 4) {
      const x = at[k], y = at[k + 1], z = at[k + 2], dx = x - px, dy = y - py, dz = z - pz, dd = dx * dx + dy * dy + dz * dz; if (dd > most) continue; const d = Math.sqrt(dd), it = k >> 2;
      if (d > 12) { const slack = -(at[k + 3] + (d < 95 ? 16 : 0)); if (P[0] * x + P[1] * y + P[2] * z + P[3] < slack || P[4] * x + P[5] * y + P[6] * z + P[7] < slack || P[8] * x + P[9] * y + P[10] * z + P[11] < slack || P[12] * x + P[13] * y + P[14] * z + P[15] < slack) continue; }
      if (hide && d < 34) {
        const q = Math.max(0, Math.min(.85, (dx * sx + dz * sz) / (sx * sx + sz * sz))), wide = hide * (1 + 1.1 * Math.max(0, Math.min(1, (17 - d) / 7))), u = dx - q * sx, w = dz - q * sz, h = (Math.sqrt(u * u + w * w) / wide - .55) / .45;
        if (h <= .02) continue; if (h < 1) { let l = first; while (d > D[l]) l++; this.put(l, it, h, d); continue; }
      }
      let l = first; while (d > D[l]) l++; const f = (D[l] - d) / (D[l] * .22);
      if (f >= 1) this.put(l, it, 0, d); else if (l === last) this.put(l, it, Math.max(f, .001), d); else { this.put(l, it, f >= .5 ? 0 : Math.max(f * 2, .001), d); this.put(l + 1, it, f <= .5 ? 0 : 1 - f * 2, d); }
    }
    const late = this.late; this.ns.set(n); for (let i = 0; i < this.nl; i += 3) this.write(late[i], late[i + 1], late[i + 2]);
    this.meshes.forEach((m, i) => { m.count = n[i]; m.visible = n[i] > 0; if (!n[i]) return; up(m.instanceMatrix, n[i] * 16); up(this.fades[i], n[i]); if (this.tint) up(m.instanceColor, n[i] * 3); });
  }
}
