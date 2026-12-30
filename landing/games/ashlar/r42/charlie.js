// How Charlie gets about: he keeps his whole body out of walls and stalls, finds his way round what is in front of him, and waits for you when he leads.
const STEP = .5, RING = Array.from({ length: 8 }, (_, i) => [Math.sin(i * .7854), Math.cos(i * .7854)]);
const turn = (a, b, k) => { const d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + Math.max(-k, Math.min(k, d)) * 1; };
export function createCharlie(G) { // G: dog, lead(), free, hit, ground, natural, solids, room(), vel, trail(), top(), afloat, riding(), halls
  const dog = G.dog, p = dog.pos, C = { v: 0, dir: 0, lead: 0, go: 0, stuck: 0, sm: 0, path: null, at: 0, look: 0, job: null, wait: 0, lost: 0, block: 0 };
  let near = [], nx = 1e9, nz = 1e9;
  const local = (x, z) => { if (Math.hypot(x - nx, z - nz) < 6) return near; nx = x; nz = z; near = G.solids.filter(s => x > s.x - 9 && z > s.z - 9 && x < s.x + s.w + 9 && z < s.z + s.d + 9); return near; };
  const floor = (list, x, z, y) => { let g = -1e9; for (const s of list) { const a = x - s.x, b = z - s.z; if (a < 0 || b < 0 || a >= s.w || b >= s.d) continue; const i = a / s.s | 0, k = b / s.s | 0; for (let j = Math.min(s.v.ny - 1, Math.floor((y + 1.45 - s.y) / s.s) - 1); j >= 0; j--) if (s.v.get(i, j, k)) { g = Math.max(g, s.y + (j + 1) * s.s); break; } } return g; };
  // Can a dog of this breadth stand here, coming from height y?
  const clear = (x, z, y, r = .5) => { if (!G.free(x, z, y)) return false; if (G.room()) { const g = G.ground(x, z, y); for (const [i, k] of RING) if (G.ground(x + i * r, z + k * r, y) > g + .62) return false; return true; }
    if (G.hit(x, z, Math.max(.35, r))) return false; const l = local(x, z), g = G.ground(x, z, y); if (g < y - 2.6) return false; if (l.length) for (const [i, k] of RING) if (floor(l, x + i * r, z + k * r, y) > g + (r > .4 ? .42 : .62)) return false; return g - y < (G.natural(x, z) >= g - .01 ? 1.4 : .8); };
  const line = (x0, z0, x1, z1, y, r = .5) => { const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / .4); for (let i = 1; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n; if (!clear(x, z, y, r)) return false; y = G.ground(x, z, y); } return true; };
  // Route finding, a few steps a frame so it never holds a frame up.
  const search = (gx, gz, max, r = .5) => { const ox = p.x, oz = p.z, h = (i, k) => Math.hypot(ox + i * STEP - gx, oz + k * STEP - gz), S = { gx, gz, r, max, n: 0, done: 0, best: null, seen: new Map(), heap: [] };
    const push = q => { const H = S.heap; let i = H.push(q) - 1; while (i) { const u = (i - 1) >> 1; if (H[u].f <= q.f) break; H[i] = H[u]; i = u; } H[i] = q; }, pop = () => { const H = S.heap, t = H[0], q = H.pop(); if (H.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1].f < H[c].f) c++; if (H[c].f >= q.f) break; H[i] = H[c]; i = c; } H[i] = q; } return t; };
    const a = { i: 0, k: 0, y: p.y, g: 0, f: h(0, 0), h: h(0, 0), up: null }; push(a); S.seen.set(0, 0); S.best = a;
    S.run = ms => { const t0 = performance.now(); while (S.heap.length && S.n < S.max) { const q = pop(); if (q.g > (S.seen.get(q.i * 4096 + q.k) ?? 1e9) + 1e-6) continue; S.n++; if (q.h < S.best.h) S.best = q; if (q.h < .6) { S.best = q; S.done = 1; break; }
      for (let i = -1; i < 2; i++) for (let k = -1; k < 2; k++) { if (!i && !k) continue; const I = q.i + i, K = q.k + k, g = q.g + (i && k ? .7072 : .5), key = I * 4096 + K; if (g >= (S.seen.get(key) ?? 1e9) - 1e-6) continue; const x = ox + I * STEP, z = oz + K * STEP; if (!clear(x, z, q.y, r)) continue; S.seen.set(key, g); const H = h(I, K); push({ i: I, k: K, y: G.ground(x, z, q.y), g, h: H, f: g + H * 1.35, up: q }); }
      if (!(S.n & 7) && performance.now() - t0 > ms) return false; } S.done = 1; const out = []; for (let q = S.best; q; q = q.up) out.push([ox + q.i * STEP, oz + q.k * STEP]); S.path = out.reverse(); S.miss = S.best.h; return true; };
    return S; };
  const settle = (dt, m) => { const L = G.lead(), g = G.ground(p.x, p.z, Math.max(p.y, G.room() ? p.y : Math.min(p.y + 1, L.pos.y - 3)), .30); dog.swim = G.afloat(p, .30) ? 1 : 0; p.y = Math.abs(g - p.y) > 6 ? g : p.y + (g - p.y) * Math.min(1, dt * 14); C.sm += (m - C.sm) * Math.min(1, dt * 10); dog.update(dt, C.sm, G.time()); };
  // Trot toward a heading: speed builds and fades, he turns in a curve, and he slides along what he touches.
  const trot = (dt, head, want, tight) => { dog.yaw = turn(dog.yaw, head, dt * (tight || (C.v > 5 ? 7 : C.v > 1.6 ? 5 : 3.2))); const off = Math.cos(head - dog.yaw); want *= Math.max(0, off) ** 1.5; C.v += Math.max(-24 * dt, Math.min(16 * dt, want - C.v)); if (C.v < .05) C.v = 0; const x0 = p.x, z0 = p.z; let y = p.y;
    if (C.v > 0) { const d = C.v * dt, n = Math.max(1, Math.ceil(d / .25)), a = Math.sin(dog.yaw) * d / n, b = Math.cos(dog.yaw) * d / n, r = clear(p.x, p.z, y, .5) ? .5 : clear(p.x, p.z, y, .3) ? .3 : 0, ok = (x, z) => (r ? clear(x, z, y, r) : G.free(x, z, y));
      for (let i = 0; i < n; i++) { if (ok(p.x + a, p.z + b)) { p.x += a; p.z += b; } else if (ok(p.x + a, p.z)) p.x += a; else if (ok(p.x, p.z + b)) p.z += b; else break; y = Math.max(y, G.ground(p.x, p.z, y)); }
      const m = Math.hypot(p.x - x0, p.z - z0); if (m < d * .4) { C.stuck += dt; C.v *= .8; } else C.stuck = Math.max(0, C.stuck - dt * 2); }
    if ((C.nb = (C.nb || 0) + 1) % 3 === 0 || C.ease > 0) { if (C.nb % 3 === 0) { C.ease = 0; if (!clear(p.x, p.z, p.y, .5)) for (let q = .2; q < .7 && !C.ease; q += .16) for (const [i, k] of RING) if (clear(p.x + i * q, p.z + k * q, p.y, .5) && G.free(p.x + i * q * .5, p.z + k * q * .5, p.y)) { C.ease = 1; C.ex = i; C.ez = k; break; } } if (C.ease) { p.x += C.ex * dt * 1.6; p.z += C.ez * dt * 1.6; } } // give himself room to turn beside a wall
    settle(dt, Math.hypot(p.x - x0, p.z - z0) / Math.max(dt, 1e-4)); };
  // Aim for the furthest point of the route he can walk to in a straight line.
  const along = () => { const P = C.path; if (!P) return null; if (G.time() > C.look) { C.look = G.time() + .12; for (let i = Math.min(P.length - 1, C.at + 9); i > C.at; i--) if (line(p.x, p.z, P[i][0], P[i][1], p.y, C.r)) { C.at = i; break; } } while (C.at < P.length - 1 && Math.hypot(P[C.at][0] - p.x, P[C.at][1] - p.z) < .45) C.at++; return P[C.at]; };
  const drop = () => { C.path = C.job = null; C.at = 0; C.stuck = 0; };
  const put = q => { p.set(q[0], G.ground(q[0], q[1], G.lead().pos.y), q[1]); C.v = 0; drop(); };
  const behind = () => G.trail(6) || [G.lead().pos.x, G.lead().pos.z];

  C.heel = (dt, moved) => { if (C.goal) { C.goal = null; drop(); } const L = G.lead(), P = L.pos, gap = Math.hypot(P.x - p.x, P.z - p.z); if (gap > 26) { put(behind()); return; }
    const vx = G.vel.x, vz = G.vel.z, mv = moved > .6 && Math.hypot(vx, vz) > .5; if (mv) C.dir = turn(C.dir, Math.atan2(vx, vz), dt * 2.6); C.lead += ((mv ? Math.min(2.4, .8 + moved * .26) : 0) - C.lead) * Math.min(1, dt * 1.6);
    const s = Math.sin(C.dir), c = Math.cos(C.dir); let tx = P.x, tz = P.z;
    if (C.path || C.job) { // on his way round something
      if (C.job && C.job.run(1.6)) { const j = C.job; C.job = null; if (j.miss > 2.2 && j.r > .4) C.job = search(P.x, P.z, 1400, .3); else if (j.miss > 2.2) { C.lost += 1; if (C.lost > 1) { C.lost = 0; if (gap > 5) { put(behind()); return; } } } else { C.path = j.path; C.r = j.r; C.at = 0; C.look = 0; C.lost = 0; } }
      const q = along(); if (q && (Math.hypot(P.x - p.x, P.z - p.z) < 1.8 || G.time() > C.wait && line(p.x, p.z, P.x, P.z, p.y))) drop(); else if (q) { if (G.time() > C.wait) C.wait = G.time() + .3; const e = C.path[C.path.length - 1]; if (Math.hypot(e[0] - p.x, e[1] - p.z) < .6 || C.stuck > .6 || Math.hypot(e[0] - P.x, e[1] - P.z) > 6 && !C.job) { drop(); C.job = search(P.x, P.z, 1400); } trot(dt, Math.atan2(q[0] - p.x, q[1] - p.z), Math.min(G.riding() ? 17 : 10.5, 3 + gap * 1.2)); return; } else { trot(dt, dog.yaw, 0); return; } }
    let A = C.lead, S = 1.25; for (let k = 0; k < 4; k++) { const x = P.x + s * A - c * S, z = P.z + c * A + s * S; if (clear(x, z, P.y + .2) && (k > 2 || line(P.x, P.z, x, z, P.y + .2, .3))) { tx = x; tz = z; break; } A *= .4; S = k === 1 ? -1.25 : S * .7; }
    const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz); C.go = mv || (C.go ? d > .55 : d > 1.7); let want = 0, head = dog.yaw;
    if (C.go) { const al = dx * s + dz * c; if (mv && al < .15 && d < 3.4) { want = moved * Math.max(.25, .8 + al * .3); head = C.dir + Math.max(-.5, Math.min(.5, (dx * c - dz * s) * .5)); } else { want = Math.min(G.riding() ? 17 : 10.5, (mv ? moved : 0) + d * 1.7); head = Math.atan2(dx, dz); } }
    trot(dt, head, want); if (C.stuck > .3 && gap > 1.6) { C.stuck = 0; C.job = search(P.x, P.z, 1400); } };

  // Leading the way to something he has found. True while he is standing at it.
  C.to = (dt, gl, hall) => { const P = G.lead().pos, far = Math.hypot(p.x - P.x, p.z - P.z); if (C.goal !== gl || C.gx !== gl.x || C.gz !== gl.z) { drop(); C.goal = gl; C.gx = gl.x; C.gz = gl.z; C.force = C.there = C.held = 0; C.tries = 0; } const dx = gl.x - p.x, dz = gl.z - p.z, d = Math.hypot(dx, dz);
    if (d < .9 || C.there) { C.there = d < 1.05; trot(dt, d > .3 ? Math.atan2(dx, dz) : dog.yaw, 0); return true; }
    if (far > 40) { drop(); return false; } if (!hall && d > 7 && (far > 13 || C.held && far > 8)) { if (!C.held) { C.held = 1; C.bark = G.time() + 2.5; } if (G.time() > C.bark) { C.bark = G.time() + 5; G.bark(); } trot(dt, Math.atan2(P.x - p.x, P.z - p.z), 0, 6); return false; } C.held = 0;
    if (C.force) { const v = Math.min(5, 2 + d * 2) * dt; p.x += dx / d * v; p.z += dz / d * v; dog.yaw = turn(dog.yaw, Math.atan2(dx, dz), dt * 9); settle(dt, v / Math.max(dt, 1e-4)); return false; } // only in the old halls, where a plate must be reached
    if (!C.path && !C.job) C.job = search(gl.x, gl.z, 14000); if (C.job && C.job.run(2.5)) { const j = C.job; C.job = null; C.tries++; if (j.miss > 1 && j.r > .4) C.job = search(gl.x, gl.z, 14000, .3); else { C.path = j.path; C.r = j.r; C.at = 0; C.look = 0; if (j.miss > 1) { if (hall) C.force = 1; else { const e = j.path[j.path.length - 1]; gl.x = C.gx = e[0]; gl.z = C.gz = e[1]; } } } }
    const q = along(); if (!q) { trot(dt, Math.atan2(dx, dz), 0); return false; } if (C.stuck > .7) { drop(); if (C.tries > 4) { if (hall) C.force = 1; else { gl.x = C.gx = p.x; gl.z = C.gz = p.z; } } return false; }
    trot(dt, Math.atan2(q[0] - p.x, q[1] - p.z), Math.min(G.top || 8, far < 5 ? 8 : Math.max(3.4, G.speed() * (1.25 - (far - 5) * .07)), 1.5 + d * 2)); return false; };
  // an unhurried walk: he leans into the turn and never spins on the spot
  C.amble = (dt, head, v) => { const e = Math.atan2(Math.sin(head - dog.yaw), Math.cos(head - dog.yaw)); C.tr = (C.tr || 0) + (Math.max(-1, Math.min(1, e * 1.6)) - (C.tr || 0)) * Math.min(1, dt * 4); trot(dt, dog.yaw + (v ? C.tr : 0) * .5, Math.abs(e) > 1.2 ? Math.min(v, .5) : v, v ? .45 + 1.5 * Math.abs(C.tr) : .01); };
  C.still = () => { C.v = 0; C.sm = 0; drop(); C.goal = null; };
  // keeping you company in the old places: he lets you go ahead, then walks over
  C.near = dt => { const P = G.lead().pos, gap = Math.hypot(P.x - p.x, P.z - p.z); C.goal = null; C.up = C.up ? gap > 2.1 : gap > 4.2; if (!C.up) { drop(); C.amble(dt, dog.yaw, 0); return; } if (gap > 22) { put(behind()); return; }
    if (C.job && C.job.run(1.6)) { const j = C.job; C.job = null; C.path = j.path; C.r = j.r; C.at = 0; C.look = 0; C.end = [P.x, P.z]; } if (!C.job && (!C.path || Math.hypot(C.end[0] - P.x, C.end[1] - P.z) > 3)) C.job = search(P.x, P.z, 1400, .3);
    const q = along(); if (q) trot(dt, Math.atan2(q[0] - p.x, q[1] - p.z), Math.min(3.1, .9 + gap * .4)); else trot(dt, dog.yaw, 0); if (C.stuck > .8) drop(); };
  C.clear = clear; C.search = search; C.line = line; return C;
}
