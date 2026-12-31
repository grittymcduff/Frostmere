// Charlie's own life. He does not walk at anyone's heels: he has places he likes, and you meet him there, ambling, sniffing, sitting in the sun or asleep by a fire.
const TAU = Math.PI * 2;
// rooms he keeps to when he is indoors: [x, z, how far he wanders] in blocks and metres
const ROOMS = { bakery: [25, 23, 2], inn: [30, 17, 2.4], chamber: [38, 28, 1.6], kitchen: [38, 20, 2], hall: [33, 24, 4], long: [60, 22, 4], stables: [26, 24, 3], servants: [30, 30, 3], barracks: [28, 26, 2.4] };
export function createHome(G) { // dog, charlie, chars, doors, core, day, story, adv, cam, room, ground, hit, free, roomyNear, time, audio, danger
  const dog = G.dog, p = dog.pos, C = G.charlie, H = { at: null, st: 'stand', t: 0, go: null, off: false };
  const front = (d, out, side) => ({ x: d.x + Math.sin(d.a) * out + Math.cos(d.a) * side, z: d.z + Math.cos(d.a) * out - Math.sin(d.a) * side });
  let spots = null; const list = () => { if (spots) return spots; const { RUINS, CABIN } = G.core, D = G.doors, S = (id, x, z, r, n = {}) => ({ id, x, z, r, ...n }); spots = [S('cabin', CABIN.x + .3, CABIN.z - 1, 1.3), S('overlook', 3.2, -.6, 2.6), S('ring', RUINS.x + 5, RUINS.z + 39, 5)]; const near = (id, d, out, side, r) => { if (!d) return; const q = front(d, out, side); spots.push(S(id, q.x, q.z, r)); };
    near('bakery', D.bakery, 2.6, 3.4, 4); near('inn', D.inn, 2.4, 3, 3.5); near('church', D.church, 5, 4, 5); near('mill', D.mill, 4.5, -3, 4); near('yard', D.kitchen, 7, 5, 5); near('terrace', D.hall, 5, 5, 5); spots.push(S('fair', 112, -826, 5), S('gate', 455, -1396, 4)); for (const s of spots) { if (s.id === 'cabin') continue; const y = s.id === 'yard' || s.id === 'terrace' ? D[s.id === 'yard' ? 'kitchen' : 'hall'].y : undefined; s.y = y; const g = G.ground(s.x, s.z, y === undefined ? 1e9 : y + 1.2), q = G.roomyNear(s.x, s.z, g + .1, 7); if (q) { s.x = q[0]; s.z = q[1]; } s.y ??= G.ground(s.x, s.z, 1e9); } return spots; };
  const seen = (x, y, z) => { const c = G.cam, e = c.matrixWorld.elements, dx = x - c.position.x, dy = y - c.position.y, dz = z - c.position.z, d = Math.hypot(dx, dy, dz) || 1; return d < 90 && (-e[8] * dx - e[9] * dy - e[10] * dz) / d > .45; };
  const away = () => { H.at = null; H.off = true; p.set(p.x, -60, p.z); dog.root.visible = false; dog.sleep = false; dog.dig = 0; };
  const put = (x, z, y) => { p.set(x, G.ground(x, z, y + 1.2), z); C.still(); dog.yaw = Math.random() * TAU; dog.root.visible = true; H.off = false; const nap = night() ? .75 : .14; if (Math.random() < nap) { H.st = 'nap'; H.t = 30 + Math.random() * 60; dog.sleep = true; dog.sl = 1; } else { H.st = 'sit'; H.t = 3 + Math.random() * 8; dog.sleep = false; } H.go = null; };
  const night = () => G.day.hour > 20.5 || G.day.hour < 6;
  // rooms where the story has him with you: the Makers' halls, and the bell below
  H.along = () => { const r = G.room(); return !!r && (!!r.R.hall || r.id === 'below'); };
  H.entered = rm => { if (H.along()) { dog.root.visible = true; H.off = false; H.at = null; dog.sleep = false; return; } const s = ROOMS[rm.id]; if (!s) return away(); let [x, z] = rm.W(s[0], s[1]); for (let i = 0; i < 60 && !C.clear(x, z, 300.4, .4); i++) { const a = i * 2.4, r = .25 * Math.sqrt(i); [x, z] = rm.W(s[0], s[1]); x += Math.cos(a) * r * 2; z += Math.sin(a) * r * 2; } H.at = { id: rm.id, x, z, r: s[2], y: 300 }; put(x, z, 300); };
  H.left = () => { away(); H.pick = 0; };
  const nearest = () => { const L = G.chars().lead.pos; let b = null, bd = 78; for (const s of list()) { if (s.id === 'ring' && G.stage() > 5 && G.stage() < 2) continue; const d = Math.hypot(s.x - L.x, s.z - L.z) + (Math.abs((s.y ?? L.y) - L.y) > 25 ? 99 : 0); if (d < bd) { bd = d; b = s; } } return b; };
  const pace = (dt, head, v) => C.amble(dt, head, v);
  const still = dt => { C.amble(dt, dog.yaw, 0); };
  H.update = dt => { const { lead } = G.chars(), L = lead.pos;
    if (!G.room() && (H.pick = (H.pick || 0) - dt) <= 0) { H.pick = .5; const s = nearest(); if (s !== H.at && !(s && H.at && s.id === H.at.id)) { const d = Math.hypot(p.x - L.x, p.z - L.z), gone = H.off || d > 60 || d > 14 && !seen(p.x, p.y + .4, p.z); if (gone) { if (s && (H.fresh || Math.hypot(s.x - L.x, s.z - L.z) > 24 || !seen(s.x, (s.y ?? L.y) + .4, s.z))) { H.at = s; put(s.x, s.z, s.y ?? L.y); } else if (!s) away(); } } H.fresh = false; }
    if (H.off || !H.at) { if (!H.off) still(dt); return; }
    const s = H.at, d = Math.hypot(L.x - p.x, L.z - p.z), dy = Math.abs(L.y - p.y); H.t -= dt; dog.nose = (dog.nose || 0) + ((H.st === 'sniff' ? 1 : 0) - (dog.nose || 0)) * Math.min(1, dt * 3);
    if (G.danger() > 0 && dog.sleep) { dog.sleep = false; H.st = 'stand'; }
    // someone he knows has come: he lifts his head, looks, and his tail goes
    const met = d < 3.6 && dy < 1.5 && !(dog.sleep && G.speed() < 2.3); if (met && !H.met) { H.met = 1; if (!(dog.sleep && (night() || G.speed() < 2.3))) { dog.sleep = false; if (H.st !== 'sit') { H.st = 'greet'; H.t = 5 + Math.random() * 4; H.go = null; } dog.joy = Math.max(dog.joy || 0, 2.4); if (Math.random() < .4) G.audio.pant(); } } else if (!met && d > 7) H.met = 0;
    if (H.st === 'nap') { still(dt); if (H.t < 0) { dog.sleep = false; H.st = 'stand'; H.t = 2; } return; }
    if (H.st === 'greet') { const a = Math.atan2(L.x - p.x, L.z - p.z); if (d > 1.9 && H.t > 3 && C.line(p.x, p.z, p.x + (L.x - p.x) * .5, p.z + (L.z - p.z) * .5, p.y, .4)) pace(dt, a, .8); else { dog.sit > .5 || Math.abs(Math.atan2(Math.sin(a - dog.yaw), Math.cos(a - dog.yaw))) < .5 ? still(dt) : pace(dt, a, .32); } if (H.t < 0) { H.st = 'sit'; H.t = 4 + Math.random() * 8; } return; }
    if (H.st === 'walk') { const g = H.go, gx = g.x - p.x, gz = g.z - p.z, D = Math.hypot(gx, gz); if (D < .45 || H.t < 0 || C.stuck > .5) { H.go = null; H.st = Math.random() < .6 ? 'sniff' : 'stand'; H.t = 1.6 + Math.random() * 3; } else pace(dt, Math.atan2(gx, gz), Math.min(g.v, .25 + D * .8)); return; }
    still(dt); if (H.t > 0) return;
    const q = Math.random(); if (q < .05 + (night() ? .5 : 0)) { H.st = 'nap'; H.t = 40 + Math.random() * 80; dog.sleep = true; return; } if (q < .36) { H.st = 'sit'; H.t = 6 + Math.random() * 12; return; } if (q < .46) { H.st = 'sniff'; H.t = 2 + Math.random() * 3; return; }
    for (let i = 0; i < 8; i++) { const a = dog.yaw + (Math.random() - .5) * (i < 5 ? 2.4 : TAU), r = 1.2 + Math.random() * s.r, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r; if (Math.hypot(x - s.x, z - s.z) > s.r + .5 || !C.line(p.x, p.z, x, z, p.y, .45)) continue; H.st = 'walk'; H.go = { x, z, v: .62 + Math.random() * .45 }; H.t = r / .4 + 2; return; }
    if (Math.hypot(p.x - s.x, p.z - s.z) > 1 && C.line(p.x, p.z, s.x, s.z, p.y, .4)) { H.st = 'walk'; H.go = { x: s.x, z: s.z, v: .8 }; H.t = 14; } else { H.st = 'stand'; H.t = 2 + Math.random() * 3; } };
  dog.bring = () => { dog.root.visible = true; dog.sleep = false; H.off = false; H.at = null; H.pick = 3; C.still(); };
  H.reset = () => { H.fresh = true; H.pick = 0; if (!G.room() && G.stage() > 0) away(); };
  return H;
}
// The light that shows the way to hidden things. It has no body, so it can hurry; it waits when you fall behind.
export function createWisp(T, G) { // THREE; airy scene, audio
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), q = x.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.18, 'rgba(190,255,245,.9)'); q.addColorStop(.5, 'rgba(80,230,215,.28)'); q.addColorStop(1, 'rgba(60,220,210,0)'); x.fillStyle = q; x.fillRect(0, 0, 64, 64); const tex = new T.CanvasTexture(c);
  const mk = s => { const m = new T.Sprite(new T.SpriteMaterial({ map: tex, blending: T.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); m.scale.setScalar(s); m.visible = false; G.scene.add(m); return m; }, core = mk(.62), tail = Array.from({ length: 12 }, (_, i) => mk(.30 - i * .018)), hist = [];
  const w = { pos: new T.Vector3(), yaw: 0, goal: null, swim: 0, dig: 0, k: 0, core, tail, root: core, update(dt, v, t) { this.v = v; },
    show(dt, t) { const on = this.goal ? 1 : 0; this.k += (on - this.k) * Math.min(1, dt * (on ? 4 : 2)); const vis = this.k > .02; core.visible = vis; if (!vis) { for (const s of tail) s.visible = false; hist.length = 0; return; } const h = this.dig ? .25 + Math.sin(t * 9) * .1 : 1.05 + Math.sin(t * 2.3) * .16, r = this.dig ? .35 : .12; core.position.set(this.pos.x + Math.cos(t * (this.dig ? 7 : 1.7)) * r, this.pos.y + h, this.pos.z + Math.sin(t * (this.dig ? 7 : 1.7)) * r); core.scale.setScalar(this.k * (.62 + Math.sin(t * 5) * .07)); core.material.opacity = this.k;
      if (!this.last || t - this.last > .045) { this.last = t; hist.unshift(core.position.clone()); hist.length = Math.min(hist.length, 24); } tail.forEach((s, i) => { const a = hist[i * 2 + 1]; s.visible = !!a; if (a) { s.position.copy(a); s.position.y -= i * .012; s.material.opacity = this.k * (1 - i / 12) * .7; } }); } };
  return w;
}
