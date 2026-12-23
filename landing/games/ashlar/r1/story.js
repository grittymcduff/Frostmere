// Chapter One: the cabin, the bell, the first sight of Crownwatch, and the Ancient Ring.
import * as THREE from 'three';
import * as M from './models.js';
import { mesh, blockMaterial } from './voxel.js';
const $ = i => document.getElementById(i), V = (x, y, z) => new THREE.Vector3(x, y, z), ease = t => t * t * (3 - 2 * t);
export const ORDER = [2, 0, 3]; // mountain, sun, eye
const KEEP = [['Tin soldier', 'Left behind at an old camp.', -64, -124], ["Miller's weight", 'Brass, and heavier than it looks.', 304, -393], ['Coin of two kings', 'Two faces, both scratched out.', 86.5, -538], ['A very good bone', "Found outside Charlie's.", 55, -565], ["Fisher's whistle", 'Still plays one note.', 187, -969], ['Bell clapper', 'From a bell that no longer hangs.', 97, -858], ['Checkpoint seal', "Wax from the King's Road.", 193, -1291], ['Blue rose', 'It grows only in the castle garden.', 474, -1370]];

export function createStory(G) {
  const { scene, core, rect, G2, groundAt, audio } = G, C = core.CABIN, RX = core.RUINS.x, RZ = core.RUINS.z;
  const S = { stage: 0, items: [], pil: [0, 1, 1] }, mats = {}, mat = (g, o = {}) => (mats[g + JSON.stringify(o)] ||= blockMaterial({ grain: g, glow: 1.4, ...o }));
  const add = (m, x, y, z, ry = 0, o) => { const q = new THREE.Mesh(mesh(m.vox, m.size, m.origin), mat(m.size, o)); q.position.set(x, y, z); q.rotation.y = ry; q.castShadow = q.receiveShadow = true; scene.add(q); return q; };
  const near = (a, x, z) => Math.hypot(a.pos.x - x, a.pos.z - z);

  // ---- the cabin ----
  const cab = M.cabin(), cy = 98.27, fy = cy + .25; add(cab, C.x, cy, C.z); G.solid(cab, C.x, cy, C.z); const fade = { value: 0 };
  const roof = new THREE.Mesh(mesh(cab.roof.vox, .25, cab.roof.origin), blockMaterial({ grain: .25, uF: fade })); roof.position.set(C.x, cy, C.z); roof.castShadow = roof.receiveShadow = true; scene.add(roof); G.smokes.unshift([C.x + cab.smoke[0], cy + cab.smoke[1], C.z + cab.smoke[2]]);
  const L = (i, k) => [C.x + (i - 18) * .25, C.z + (k - 15) * .25], wallR = (i0, k0, i1, k1) => { const a = L(i0, k0), b = L(i1, k1); return rect((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, b[0] - a[0], b[1] - a[1], 'cabin'); };
  for (const w of [[0, 0, 15, 2], [21, 0, 36, 2], [0, 0, 2, 30], [34, 0, 36, 30], [0, 28, 36, 30], [29, 12, 34, 22], [2, 18, 11, 25], [2, 4, 11, 9], [22, 23, 29, 28], [13, 26, 21, 28]]) wallR(...w);
  const door = add(M.cabinDoor(), L(15, 0)[0], fy, L(0, 1)[1]), doorR = wallR(15, 0, 21, 2);
  const boardP = L(9.5, 13), boardO = add(M.board(), boardP[0], fy + .005, boardP[1], .06), rel = M.relic(), relic = add(rel, boardP[0] + .5, fy + .1, boardP[1]);
  const fire = []; for (let i = 0; i < 9; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(.14, .14, .14), new THREE.MeshBasicMaterial({ color: new THREE.Color(...[[3, 1.1, .2], [3, .6, .1], [3.2, 1.9, .5]][i % 3]), fog: false })); scene.add(f); fire.push(f); } const fp = L(31.4, 17);
  const shelf = KEEP.map((k, i) => { const p = L(14 + (i % 4) * 1.95, 27); const o = add(M.keepsake(i), p[0], cy + (i < 4 ? 2.27 : 1.27), p[1], Math.PI); o.visible = false; return o; });
  let signAt; // ---- the woods ----
  const tp = core.paths[core.paths.length - 2].pts, at = z => tp.reduce((b, p) => (Math.abs(p[1] - z) < Math.abs(b[1] - z) ? p : b)), lg = at(47), logM = M.fallenTree(), log = add(logM, lg[0], G2(lg[0], lg[1]) + .1, lg[1], .08), logR = rect(lg[0], lg[1], 8, 1.3, 'log');
  { const s = M.shopSign('CROWNWATCH', 1), p = at(27), x = p[0] - 3.1, y = G2(x, p[1]); add(s, x, y + 1.1, p[1], .3); signAt = { x, z: p[1], a: .3 }; const post = new THREE.Mesh(new THREE.BoxGeometry(.16, 2.1, .16), G.airy(new THREE.MeshLambertMaterial({ color: 0x4a3526 }))); post.position.set(x, y + 1, p[1] - .12); post.castShadow = true; scene.add(post); }
  { const p = at(66), c = M.prop('cart'), o = add(c, p[0] - 3.2, G2(p[0] - 3.2, p[1]) - .25, p[1], .7); o.rotation.z = .28; for (let i = 0; i < 7; i++) { const q = at(80 - i * 1.7), r = M.prop('rocks'); add(r, q[0] + 2.7, G2(q[0] + 2.7, q[1]) - .1, q[1], i * 1.57); } }
  { const x = -64, z = -128, y = G2(x, z); add(M.tent(), x, y, z, .5); rect(x, z, 2.4, 2.4); add(M.embers(), x + 1, G2(x + 1, z + 4), z + 4); }
  // ---- the ring ----
  const PX = [-5, 0, 5], ay = G2(RX, RZ + 27), pils = PX.map((x, i) => { const o = add(M.pillar(), RX + x, G2(RX + x, RZ + 18), RZ + 18 + Math.abs(x) * .25); rect(RX + x, RZ + 18 + Math.abs(x) * .25, 1.4, 1.4); return { o, x: RX + x, z: RZ + 18 + Math.abs(x) * .25, a: -S.pil[i] * Math.PI / 2 }; });
  add(M.altar(), RX, ay, RZ + 27); rect(RX, RZ + 27, 2.4, 2.4); const placed = add(rel, RX, ay + 1.5, RZ + 27); placed.visible = false;
  const SL = [RX + 13, RZ + 35], slabO = add(M.slab(ORDER), SL[0], G2(...SL) - .75, SL[1], -.35), mound = add(M.prop('hay'), SL[0], G2(...SL) - 1.0, SL[1]); mound.visible = false;
  { const p = core.paths[core.paths.length - 1].pts, w = M.waystone(), g = mesh(w.vox, w.size, w.origin), a = []; for (let i = 14; i < p.length - 8; i += 24) a.push([p[i][0] - (p[i + 1][1] - p[i][1]) / 2.5 * 3.1, p[i][1] + (p[i + 1][0] - p[i][0]) / 2.5 * 3.1, Math.atan2(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1])]); const im = new THREE.InstancedMesh(g, mat(w.size), a.length), o = new THREE.Object3D(); a.forEach(([x, z, r], i) => { o.position.set(x, G2(x, z), z); o.rotation.y = r; o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.castShadow = true; im.frustumCulled = false; scene.add(im); }
  const beamM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 }, t: { value: 0 } }, vertexShader: 'varying vec2 u; varying vec3 n, v; void main(){ u = uv; vec4 p = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }', fragmentShader: 'varying vec2 u; varying vec3 n, v; uniform float k, t; void main(){ float e = pow(abs(dot(n, v)), 1.6), y = floor(u.y * 260.), s = .75 + .25 * sin(y * .7 - t * 14.); gl_FragColor = vec4(vec3(.25,.95,1.5) * e * s * k * smoothstep(1., .55, u.y) * step(u.y, k * 1.05) * 3.4, 1.); }' });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(15, 9, 1100, 28, 1, true), beamM); beam.position.set(RX, 118 + 550, RZ); beam.frustumCulled = false; beam.visible = false; scene.add(beam);
  // ---- keepsakes ----
  const keeps = KEEP.map(([n, d, x, z], i) => { let y = groundAt(x, z, i === 7 ? 152 : 160); if (y < 0) y = G2(x, z); const o = add(M.keepsake(i), x, y + .25, z); o.scale.setScalar(1.25); return { n, d, x, y, z, o, i }; });

  for (const g of ORDER) { const c = document.createElement('canvas'); c.width = c.height = 7; const x = c.getContext('2d'); x.fillStyle = '#41f0e0'; M.GLYPHS[g].forEach((r, j) => [...r].forEach((b, i) => { if (b === '1') x.fillRect(i, j, 1, 1); })); $('slab').append(c); }
  // ---- words on screen ----
  let lines = [], lineT = 0; const speaker = n => { const c = G.chars(); return n === 'Dad' ? c.dad : n === 'Brady' ? c.brady : G.adv?.people[n]; };
  const show = () => { const l = lines[0]; if (l) { const s = speaker(l[0]); if (s?.face) s.face.talk = .5 + l[1].length * .045; } $('say').style.opacity = l ? 1 : 0; if (l) { $('who').textContent = l[0]; $('words').textContent = l[1]; lineT = 1.7 + l[1].length * .058; } };
  const say = (...l) => { const idle = !lines.length; lines.push(...l); if (idle) show(); };
  let toastT = 0; const toast = (a, b) => { $('toast').querySelector('b').textContent = a; $('toast').querySelector('span').textContent = b; $('toast').style.opacity = 1; toastT = 4.5; };

  // ---- cameras that tell the story ----
  let cine = null; const play = (shots, events, done) => { cine = { t: 0, shots, events: events.map(e => [...e]), done }; $('bars').classList.add('on'); G.setAuto(false); };
  const cineCam = (cam, dt) => { cine.t += dt; while (cine.events.length && cine.events[0][0] <= cine.t) cine.events.shift()[1](); let t = cine.t, s = cine.shots[0]; for (const q of cine.shots) { s = q; if (t < q.d) break; t -= q.d; } const total = cine.shots.reduce((a, q) => a + q.d, 0), k = ease(Math.min(1, t / s.d)); cam.position.lerpVectors(s.e[0], s.e[1], k); cam.lookAt(s.l[0].clone().lerp(s.l[1], k)); if (cine.t >= total) { const d = cine.done; cine = null; $('bars').classList.remove('on'); d?.(); } };
  const fwd = cam => cam.position.clone().add(cam.getWorldDirection(V()).multiplyScalar(300));

  // ---- what happens ----
  let doorA = 0, boardA = 0, logT = S.stage > 0 ? 0 : 0, logUp = 0, ringK = 0, scatter = 0, digT = 0, marks = null;
  const apply = () => { const s = S.stage; if (s >= 1) { doorR.x0 = 1e9; doorA = 1; boardA = 1; relic.visible = false; } if (S.log) { logR.x0 = 1e9; logUp = 1; } if (s >= 3) slabO.position.y = G2(...SL) - .1; placed.visible = s >= 6; beam.visible = s >= 6; ringK = s >= 6 ? 1 : 0; S.items.forEach(i => { keeps[i].o.visible = false; shelf[i].visible = true; }); pils.forEach((p, i) => { p.a = p.o.rotation.y = -S.pil[i] * Math.PI / 2; }); };
  const takeRelic = () => { S.stage = 1; const { brady, dad } = G.chars(); brady.bend = 1; audio.chime(); say(['Brady', 'Dad, this board is loose. There is something under it.']);
    G.later(2.6, () => { boardA = .001; relic.userData.up = 1; audio.chime(); }); G.later(5.2, () => { brady.bend = 0; audio.bell(1); G.shake(1.4); G.chars().dog.sleep = false; });
    G.later(7.6, () => { audio.bark(2); say(['Dad', 'That was no church bell.'], ['Brady', 'It got warm when it rang. Feel it.'], ['Dad', 'Bring it. Charlie already wants out.']); }); G.later(9, () => { relic.visible = false; doorR.x0 = 1e9; doorA = .001; audio.music(.32); G.buttons(); G.save(); }); };
  const lift = () => { S.log = 1; const { dad } = G.chars(); dad.bend = 1; audio.grind(); logUp = .001; G.later(2.4, () => { dad.bend = 0; logR.x0 = 1e9; say(['Dad', 'There. Go on through.']); G.save(); }); };
  const reveal = cam => { S.stage = 2; marks = { dad: [-1.6, -1.2], brady: [-.3, -1.0], dog: [.75, -1.1] }; const W = G.view(), e0 = cam.position.clone(), l0 = fwd(cam), far = W.e.clone().add(V(1.2, 1.1, 3.2)); audio.music(1);
    play([{ d: 5.5, e: [e0, W.e], l: [l0, W.l] }, { d: 11.5, e: [W.e, far], l: [W.l, W.l.clone().add(V(0, 9, 0))] }], [[7.2, () => audio.bell(.7)], [10.2, () => say(['Brady', 'Dad… was that bell coming from the castle?'])], [14, () => { marks = null; }]], () => { G.face(-.16); G.clockOn(); audio.music(.45); G.later(30, () => audio.music(.12)); G.save(); G.later(3, () => say(['Dad', 'Maybe. But look west. That ring is glowing like your stone.'])); }); };
  const read = () => { S.stage = Math.max(S.stage, 4); $('slab').classList.add('on'); say(['Brady', 'Mountain. Sun. Eye. I think that is an order.'], ['Dad', 'Then those pillars are mine. Tell me when to stop.']); G.later(7, () => $('slab').classList.remove('on')); G.save(); };
  const turnP = i => { S.pil[i] = (S.pil[i] + 1) % 4; pils[i].a -= Math.PI / 2; audio.grind(); const d = G.chars().dad; d.bend = .6; G.later(1, () => { d.bend = 0; if (S.stage < 5 && S.pil.every((p, k) => p === ORDER[k])) { S.stage = 5; audio.chime(); G.shake(.5); say(['Brady', 'It clicked! The altar just lit up. My turn.']); } G.save(); }); };
  const light = cam => { S.stage = 6; placed.visible = true; audio.chime(); const b = G.chars().brady; b.bend = .7; const g = ay, e0 = cam.position.clone(), l0 = fwd(cam), RV = (x, y, z) => V(RX + x, g + y, RZ + z), castle = V(core.CASTLE.x, 250, core.CASTLE.z); audio.music(.9);
    play([{ d: 3.2, e: [e0, RV(9, 4.5, 40)], l: [l0, RV(0, 12, 0)] }, { d: 6, e: [RV(9, 4.5, 40), RV(20, 3, 62)], l: [RV(0, 12, 0), RV(0, 95, 0)] }, { d: 9, e: [RV(-16, 16, 52), RV(-10, 20, 48)], l: [castle, castle.clone().add(V(0, 25, 0))] }],
      [[2.6, () => { b.bend = 0; beam.visible = true; audio.beam(); G.shake(1.6); scatter = 1; }], [9.6, () => audio.bell(1)], [11.6, () => audio.bell(.8)], [12.4, () => say(['Dad', 'Every bell in Crownwatch.'])], [15, () => say(['Brady', 'It heard us.'])]],
      () => { G.save(); audio.music(.4); G.later(1, () => toast('Chapter One: The Bell', 'The ring is awake. Something in Crownwatch answered.')); G.later(9, () => say(['Dad', 'Whoever rang that bell knows we are here. The castle is next.'], ['Brady', 'Can we ask in the village first? Somebody there must know something.'])); G.later(40, () => audio.music(.1)); }); };
  const grab = k => { S.items.push(k.i); k.o.visible = false; shelf[k.i].visible = true; audio.chime(); toast(k.n, `${k.d} ${S.items.length} of 8 keepsakes. It will be on the cabin shelf.`); G.save(); };

  // Things you can do, and whose hands they need
  const spots = () => { const s = S.stage, o = []; if (s === 0) o.push({ x: boardP[0] + .5, z: boardP[1], r: 1.7, who: 'brady', label: 'Lift the loose board', go: takeRelic });
    if (s >= 1 && !S.log) o.push({ x: lg[0], z: lg[1], r: 3.4, who: 'dad', label: 'Lift the fallen tree', go: lift });
    if (s >= 3 && s < 5) o.push({ x: SL[0], z: SL[1], r: 2.6, who: 'brady', label: 'Read the symbols', go: read });
    if (s >= 2 && s < 5) pils.forEach((p, i) => o.push({ x: p.x, z: p.z, r: 2.1, who: 'dad', label: 'Turn the pillar', go: () => turnP(i) }));
    if (s === 5) o.push({ x: RX, z: RZ + 27, r: 2.8, who: 'brady', label: 'Set the stone in the altar', go: light });
    for (const k of keeps) if (!S.items.includes(k.i)) o.push({ x: k.x, z: k.z, y: k.y, r: 1.9, who: null, label: 'Pick up: ' + k.n, go: () => grab(k) }); return G.adv.cur ? G.adv.spots() : [...o, ...(s >= 1 ? G.adv.spots() : [])]; };
  let cur = null, busy = 0, held = '', heldT = 0; const act = cam => { if (!cur && lines.length && !cine) { lines.shift(); show(); return; } if (!cur || cine || busy > 0) return; const { who } = G.chars(); if (cur.who && cur.who !== who) { held = cur.label; heldT = 8; G.swap(); return; } busy = 1.1; const c = cur; cur = null; c.go(cam); };
  // Charlie noses out the closest thing worth finding
  const find = () => { const { lead, dog } = G.chars(); if (cine || S.stage === 0) return; const inR = !!G.adv.cur, c = inR ? [] : keeps.filter(k => !S.items.includes(k.i)).map(k => [near(lead, k.x, k.z), k.x, k.z, k]); for (const q of G.adv.targets()) c.push([near(lead, q.x, q.z) * .6, q.x, q.z, { run: q.run }]); if (S.stage === 2 && !inR) c.push([near(lead, ...SL) * .3, SL[0], SL[1], 'slab']); c.sort((a, b) => a[0] - b[0]); const b = c[0]; if (!b || near(lead, b[1], b[2]) > 130) { audio.bark(1); say(['', 'Charlie sniffs the air. Nothing close by.']); return; } audio.bark(2); dog.goal = { x: b[1], z: b[2], what: b[3], t: 0 }; };
  const api = { S, play, get sign() { return signAt; }, beam, api_place: n => { $('place').textContent = n; $('place').style.opacity = 1; G.later(3, () => { $('place').style.opacity = 0; }); }, apply, find, act, say, toast, keeps, marks: () => marks, spots, get cine() { return cine; }, get locked() { return !!cine || busy > .4; }, get scatter() { return scatter; }, cineCam, reveal, skip() { if (cine) { while (cine.events.length) cine.events.shift()[1](); const d = cine.done; cine = null; $('bars').classList.remove('on'); d?.(); } else if (lines.length) { lines.shift(); show(); } },
    inCabin: p => Math.abs(p.x - C.x) < 4.6 && Math.abs(p.z - C.z) < 3.95, wake: { x: L(18, 19), dad: L(26.5, 13), dog: L(18, 5) },
    update(t, dt, started) {
      const { lead, brady, dad, dog, who } = G.chars(); busy = Math.max(0, busy - dt); heldT -= dt; if (lines.length && (lineT -= dt) <= 0) { lines.shift(); show(); } if (toastT > 0 && (toastT -= dt) <= 0) $('toast').style.opacity = 0;
      const inside = started && api.inCabin(lead.pos); const f = (fade.v ?? 0) + ((inside ? 1 : 0) - (fade.v ?? 0)) * Math.min(1, dt * 5); fade.v = f; roof.visible = f < .98; fade.value = f > .02 ? 1 - f : 0;
      fire.forEach((q, i) => { const u = (t * (.9 + i * .07) + i * .31) % 1; q.position.set(fp[0] + Math.sin(i * 2.4 + t * 2) * .08, fy + .18 + u * .75, fp[1] + (((i * .37) % 1) - .5) * .6 * (1 - u * .6)); q.scale.setScalar(1.25 - u * 1.05); q.rotation.y = t + i; });
      if (doorA > 0 && doorA < 1) doorA = Math.min(1, doorA + dt * .8); door.rotation.y = -ease(doorA) * 1.9; if (boardA > 0 && boardA < 1) boardA = Math.min(1, boardA + dt); boardO.rotation.z = ease(boardA) * 1.9; boardO.position.y = fy + .005;
      if (relic.visible) { const u = relic.userData.up = relic.userData.up ? Math.min(2, relic.userData.up + dt * .5) : 0; relic.position.y = fy - .12 + Math.max(0, u - 1) * 1.35 + (u ? Math.sin(t * 3) * .02 : 0); relic.rotation.set(u ? 0 : -1.57, u ? t * 1.6 : 0, 0); relic.scale.setScalar(u ? 1 : .8); if (S.stage === 0) boardO.position.y += Math.max(0, Math.sin(t * 1.9)) ** 8 * .035; }
      if (logUp > 0) { if (logUp < 1) logUp = Math.min(1, logUp + dt * .42); const k = ease(logUp); log.position.y = G2(lg[0], lg[1]) + .1 + Math.sin(k * Math.PI) * 1.2; log.rotation.y = .08 + k * 1.35; log.position.x = lg[0] + k * 4.6; }
      for (const p of pils) p.o.rotation.y += (p.a - p.o.rotation.y) * Math.min(1, dt * 4); if (beam.visible) ringK = Math.min(1, ringK + dt * .5); beamM.uniforms.k.value = ringK; beamM.uniforms.t.value = t; if (scatter > 0 && !cine) scatter = Math.max(0, scatter - dt * .05);
      if (placed.visible) { placed.rotation.y = t; placed.position.y = ay + 1.7 + Math.sin(t * 1.5) * .06; } for (const k of keeps) if (k.o.visible && near(lead, k.x, k.z) < 60) { k.o.rotation.y = t * 1.3 + k.i; k.o.position.y = k.y + .22 + Math.sin(t * 2 + k.i) * .06; }
      if (!started) return;
      if (dog.goal) { const g = dog.goal; if (near(dog, g.x, g.z) < 1.1) { g.t += dt; if (g.what === 'slab' && S.stage === 2) { digT += dt; dog.dig = 1; if (Math.random() < dt * 6) audio.step('grass'); slabO.position.y = G2(...SL) - .75 + Math.min(1, digT / 2.6) * .65; if (digT > 2.6) { S.stage = 3; dog.dig = 0; dog.goal = null; audio.bark(1); say(['Brady', 'Charlie dug something up! It has writing on it.']); G.save(); } } else if (g.what.run) { dog.dig = 1; if (Math.random() < dt * 6) audio.step('grass'); if (g.t > 1.7) { dog.dig = 0; dog.goal = null; audio.bark(1); g.what.run(); } } else if (g.t > .3 && !g.b) { g.b = 1; audio.bark(1); } if (dog.goal && (g.t > 14 || (g.what.i !== undefined && S.items.includes(g.what.i)))) dog.goal = null; } }
      if (S.stage === 1 && lead.pos.z < 9.5 && Math.abs(lead.pos.x) < 16 && lead.pos.z > -8 && !cine) reveal(G.cam);
      if (S.stage === 2 && !S.ringSaid && near(lead, RX, RZ + 30) < 32) { S.ringSaid = 1; say(['Dad', 'Three pillars. They turn, but which way?'], ['Brady', "Charlie smells something. Let's have him find it."]); }
      cur = null; if (!cine && busy <= 0) { let b = 1e9; for (const s of spots()) { const o = lead === dad ? brady : dad, d = s.who ? Math.min(near(lead, s.x, s.z), near(o, s.x, s.z) + .3) : near(lead, s.x, s.z), pick = heldT > 0 && s.label === held ? d * .1 : d; if (pick < b && d < s.r * (heldT > 0 && s.label === held ? 2.4 : 1) && (s.y === undefined || Math.abs(s.y - lead.pos.y) < 2.5)) { b = pick; cur = s; } } }
      if (cur && lines.length && cur.label.startsWith('Talk')) cur = null;
      const a = $('act'); a.hidden = !cur; if (cur) { const need = cur.who && cur.who !== who, txt = need ? `${cur.label}: switch to ${cur.who === 'dad' ? 'Dad' : 'Brady'}` : cur.label; if (a.lastChild.textContent !== txt) a.lastChild.textContent = txt; }
    } };
  return api;
}
