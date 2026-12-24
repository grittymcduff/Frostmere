// Ground tiles that sharpen as you get near, and crowds of repeated models drawn at the right detail.
import * as THREE from 'three';
import { makeCore } from './core.js';
import { blockMaterial } from './voxel.js';

export class Ground {
  constructor(scene, Q) {
    this.scene = scene; this.N = Q.cells; this.split = Q.split; this.cell = Q.cell; this.mat = blockMaterial({ grain: Q.cell > .3 ? .25 : .2, world: true, moss: .5, cob: .23 }); this.tiles = new Map(); this.busy = 0; this.queue = []; this.made = 0;
    const src = `const core=(${makeCore.toString()})();onmessage=e=>{if(e.data.stamp){core.stamp(e.data.stamp);return}const [k,x,z,c,n]=e.data;const m=core.chunk(x,z,c,n);postMessage([k,m],[m.pos.buffer,m.nor.buffer,m.col.buffer,m.idx.buffer])}`;
    const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
    this.workers = Array.from({ length: Q.workers }, () => { const w = new Worker(url); w.load = 0; w.onmessage = e => { w.load--; this.receive(e.data); }; return w; });
    this.root = { x: -4096, z: -6144, s: 8192, k: 'r' };
  }
  stamp(list) { for (const w of this.workers) w.postMessage({ stamp: list }); }
  receive([k, m]) {
    const t = this.tiles.get(k); if (!t) return; const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(m.pos, 4)); g.setAttribute('normal', new THREE.BufferAttribute(m.nor, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(m.col, 4, true)); g.setIndex(new THREE.BufferAttribute(m.idx, 1)); g.computeBoundingSphere();
    const o = new THREE.Mesh(g, this.mat), c = t.s / this.N; o.position.set(t.x, m.y, t.z); o.scale.set(c, m.ch, c); o.receiveShadow = true; o.castShadow = c <= 1; o.visible = false; o.matrixAutoUpdate = false; o.updateMatrix(); this.scene.add(o); t.mesh = o; t.wait = false; this.made++;
  }
  want(n, d) { let t = this.tiles.get(n.k); if (!t) { t = { ...n, wait: true, sent: false }; this.tiles.set(n.k, t); } t.seen = this.frame; if (t.wait && !t.sent) this.queue.push([d, t]); return t; }
  update(p) {
    this.frame = (this.frame || 0) + 1; this.queue.length = 0; for (const t of this.tiles.values()) if (t.mesh) t.mesh.visible = false;
    const visit = n => {
      const dx = Math.max(n.x - p.x, 0, p.x - n.x - n.s), dz = Math.max(n.z - p.z, 0, p.z - n.z - n.s), d = Math.hypot(dx, dz, Math.max(0, p.y - 260) * .5), t = this.want(n, d - n.s * 4);
      if (n.s > this.N * this.cell && d < n.s * this.split) {
        const h = n.s / 2, ch = [0, 1, 2, 3].map(i => ({ x: n.x + (i & 1) * h, z: n.z + (i >> 1) * h, s: h, k: n.k + i }));
        const ts = ch.map(c => this.want(c, d - c.s * 4)); if (ts.every(q => q.mesh)) { ch.forEach(visit); return; }
      }
      if (t.mesh) t.mesh.visible = true;
    };
    visit(this.root);
    this.queue.sort((a, b) => a[0] - b[0]);
    for (const [, t] of this.queue) { const w = this.workers.reduce((a, b) => (a.load <= b.load ? a : b)); if (w.load >= 2) break; w.load++; t.sent = true; w.postMessage([t.k, t.x, t.z, t.s / this.N, this.N]); }
    if (this.frame % 60 === 0) for (const [k, t] of this.tiles) if (t.mesh && this.frame - t.seen > 900) { this.scene.remove(t.mesh); t.mesh.geometry.dispose(); this.tiles.delete(k); }
    return this.queue.length;
  }
}

const F = new THREE.Frustum(), PM = new THREE.Matrix4();
export const setFrustum = cam => F.setFromProjectionMatrix(PM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
export class Crowd { // one model, many places; each place picks a level of detail every frame
  constructor(scene, geos, dists, mat, { tint = false, shadow = 1, r, hide = 0 } = {}) { Object.assign(this, { scene, geos, dists, mat, tint, shadow, hide }); this.items = []; this.r = r ?? geos[0].boundingSphere.radius + geos[0].boundingSphere.center.length(); }
  add(x, y, z, ry = 0, s = 1, c) { const co = Math.cos(ry) * s, si = Math.sin(ry) * s; this.items.push({ x, y, z, r: this.r * s, m: [co, 0, -si, 0, 0, s, 0, 0, si, 0, co, 0, x, y, z, 1], c: c || [1, 1, 1] }); }
  build() {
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
  put(l, it, f, d) { if (d > 95) { this.late.push(l, it, f); return; } this.write(l, it, f); }
  write(l, it, f) { const m = this.meshes[l], k = this.n[l]++; m.instanceMatrix.array.set(it.m, k * 16); this.fades[l].array[k] = f; if (this.tint) m.instanceColor.array.set(it.c, k * 3); }
  // Near a change of detail both copies are drawn, each on part of the pixels, so one dissolves into the other.
  // sight: the line from camera to player; slim things standing right on it dissolve too.
  update(cam, sight) {
    const n = this.n.fill(0), px = cam.x, py = cam.y, pz = cam.z, D = this.dists, P = F.planes, last = D.length - 1, late = this.late; late.length = 0;
    for (const it of this.items) {
      const dx = it.x - px, dy = it.y - py, dz = it.z - pz, d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d > D[last]) continue;
      if (d > 12) { const slack = it.r + (d < 95 ? 16 : 0); let out = false; for (let i = 0; i < 4; i++) { const p = P[i]; if (p.normal.x * it.x + p.normal.y * it.y + p.normal.z * it.z + p.constant < -slack) { out = true; break; } } if (out) continue; }
      if (this.hide && d < 34 && sight) {
        const q = Math.max(0, Math.min(.85, (dx * sight.x + dz * sight.z) / (sight.x * sight.x + sight.z * sight.z))), wide = this.hide * (1 + 1.1 * Math.max(0, Math.min(1, (17 - d) / 7))), h = (Math.hypot(dx - q * sight.x, dz - q * sight.z) / wide - .55) / .45;
        if (h <= .02) continue; if (h < 1) { let l = 0; while (d > D[l]) l++; this.put(l, it, h, d); continue; }
      }
      let l = 0; while (d > D[l]) l++; const f = (D[l] - d) / (D[l] * .22);
      if (f >= 1) this.put(l, it, 0, d); else { this.put(l, it, Math.max(f, .001), d); if (l < last) this.put(l + 1, it, -Math.max(f, .001), d); }
    }
    this.ns.set(n); for (let i = 0; i < late.length; i += 3) this.write(late[i], late[i + 1], late[i + 2]);
    this.meshes.forEach((m, i) => { m.count = n[i]; m.visible = n[i] > 0; if (!n[i]) return; for (const [a, w] of [[m.instanceMatrix, 16], [this.fades[i], 1], [this.tint && m.instanceColor, 3]]) if (a) { a.clearUpdateRanges(); a.addUpdateRange(0, n[i] * w); a.needsUpdate = true; } });
  }
}
