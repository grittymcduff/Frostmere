// Kyle's song. She has been humming it for years, and it turns out she never made it up: it is twelve sounds of this valley, one after another.
// Stand still where one of them is, listen, then hum it back.
import * as THREE from 'three';
const TUNE = [293.7, 370, 440, 493.9, 440, 370, 392, 493.9, 440, 370, 329.6, 293.7], GAP = .40, OPEN = .30, LEAD = 1.15;
const night = h => h > 18.6 || h < 6, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// key: [name, what the journal says, rhythm of the call in seconds, what is said when it is found]
export const NOTES = {
  lantern: ['The lantern on the branch', 'something squeaks at the overlook', [0, .9, 1.8], [['Brady', 'Squeak. Squeak. ...Squeak.'], ['Dad', 'I was going to oil that. I’m glad I didn’t.']]],
  sheep: ['Hale’s flock', 'the noisiest field by the south road, in daylight', [0, .7, 1.9], [['Brady', 'Is “baaa” a note?'], ['Dad', 'It is if your mom says so.']]],
  forge: ['Bram’s hammer', 'a hammer in Bellwater, while the forge is open', [0, .6, 1.8], [['Dad', 'Clang, clang, and then he thinks about it.'], ['Brady', 'That’s the loud bit! She always does the loud bit on the pots.']]],
  fountain: ['The fountain, after hours', 'Market Square, once everybody has gone home', [0, .8, 1.6], [['Brady', 'You can’t hear it in the daytime. Everybody’s too busy.'], ['Dad', 'She’d have come down here at night on purpose. In her slippers.']]],
  mill: ['The mill wheel', 'something that goes round and round, east of the square', [0, 1, 2], [['Brady', 'It goes round, and so does the tune.'], ['Dad', 'So that’s why it never ends. I’ve had it in my head for twelve years.']]],
  dock: ['Under Joss’s dock', 'the end of the dock, after dark', [0, .5, 1], [['Dad', 'Frogs?'], ['Brady', 'Bubbles. I think something under there is humming back.']]],
  tree: ['The bottle tree', 'a tree that rings, out in the far west', [0, .6, 1.2], [['Brady', 'This is the twinkly bit!'], ['Dad', 'She stood right here. I bet she made that same face, too.']]],
  falls: ['Fallsbridge', 'the river, just before the second bridge', [0, 1.1, 2.2], [['Brady', 'It’s just loud.'], ['Dad', 'Listen under the loud.'], ['Brady', '...Oh.']]],
  arch: ['The old checkpoint', 'the first arch on the King’s Road', [0, 1.2, 2], [['Brady', 'The gate’s snoring.'], ['Dad', 'That’s the wind. It’s been on this road longer than anybody.']]],
  ring: ['Morning at the ring', 'the Ancient Ring, just as the sun comes up', [0, .5, 1.4], [['Dad', 'Eleven birds. No. Twelve!'], ['Brady', 'You’re getting better at this.']]],
  fenwick: ['Fenwick, in good voice', 'a friend in the western hills, at night', [0, 1.3, 2.6], [['Fenwick', 'Was somebody humming along? To ME?'], ['Brady', 'You’re in my mom’s song.'], ['Fenwick', 'I need to sit down.']]],
  charlie: ['Charlie, fast asleep', 'somebody small, asleep. Don’t wake him', [0, 1.1, 2.2], [['Brady', '(Hoo... pff. Hoo... pff.)'], ['Dad', '(That’s how it ends. That’s the last note.)'], ['Brady', '(She didn’t make it up. She was just listening to him.)']]],
};
export const KEYS = Object.keys(NOTES);

export function createSong(G) { // scene, audio, adv, story, wild, core, roam (its plan), tale, hush, doors, day, cam, net, chars, ground, speed, later, save
  const { audio, day } = G, F = () => G.adv.f(), S = () => G.story.S, say = (...l) => G.story.say(...l), toast = (a, b) => G.story.toast(a, b), lead = () => G.chars().lead;
  const has = k => !!F().song?.[k], n = () => KEYS.filter(has).length, h = () => day.hour, light = () => h() > 6 && h() < 19, RU = G.core.RUINS, D = G.doors, T = G.roam.tree, den = G.tale.den;
  const P = { // where each one is, how far off you can stand, and when it can be heard
    lantern: [-3, -1.6, 7], sheep: [-66, -329, 18, light], forge: [D.forge.x + Math.sin(D.forge.a) * 3, D.forge.z + Math.cos(D.forge.a) * 3, 8, () => h() > 7 && h() < 18.6], fountain: [80, -545, 13, () => night(h())], mill: [324, -397, 11, () => !!F().mill], dock: [54, -664, 8, () => night(h())],
    tree: T && [T.x, T.z, T.R + 8], falls: [175, -984, 12], arch: [126, -1184, 10], ring: [RU.x, RU.z + 30, 16, () => h() > 4.4 && h() < 8.6], fenwick: [den.f[0], den.f[1], 13, () => night(h()) && !!F().wolf],
  };
  const CALL = { lantern: () => audio.note(1180, 0, .10, .16, 1420), sheep: () => audio.bleat(), forge: () => audio.clack(.9), fountain: () => audio.splash(.3), mill: () => audio.grind(), dock: () => audio.bubble(), tree: i => audio.tone(i % 3, .3), falls: () => audio.splash(.8), arch: () => audio.breath(), ring: () => audio.birds(), fenwick: () => audio.howl(.5, .2), charlie: () => audio.growl(.22) };
  const Q = { busy: false, n, has }; let g = null, far = 4, told = 0, still = 0, tune = null;
  // is it there to be heard right now?
  const at = k => { if (k === 'charlie') { const d = G.chars().dog; return d.sleep && d.root.visible && S().stage >= 2 ? [d.pos.x, d.pos.z, 6.5] : null; } const p = P[k]; return !p || G.adv.cur || p[3] && !p[3]() ? null : p; };
  const open = () => S().stage >= 2 && !G.hush?.on && !G.story.cine && !G.wild.riding && !G.wild.down && !(G.wild.danger > 0) && !(lead().swim > .5) && !G.wild.line;
  const here = () => { if (!open() || !F().songs && !(F().verse && S().stage >= 6)) return null; const p = lead().pos; let b = null, bd = 1e9; for (const k of KEYS) { if (has(k)) continue; const q = at(k); if (!q) continue; const d = Math.hypot(q[0] - p.x, q[1] - p.z); if (d < q[2] && d < bd) { b = k; bd = d; } } return b; };

  // ---- a ring that closes round you, and twelve beads: one for each part of the tune ----
  const gold = (o, c) => new THREE.MeshBasicMaterial({ color: c || new THREE.Color(2.3, 1.5, .55), transparent: true, opacity: o, depthWrite: false, depthTest: false, fog: false, side: THREE.DoubleSide });
  const face = new THREE.Group(); face.visible = false; G.scene.add(face); const ringG = new THREE.RingGeometry(.955, 1, 56), base = new THREE.Mesh(ringG, gold(.55)); base.renderOrder = 6; face.add(base);
  const closers = [0, 1, 2].map(() => { const m = new THREE.Mesh(ringG, gold(0)); m.renderOrder = 7; face.add(m); return m; });
  const beadG = new THREE.SphereGeometry(.055, 12, 8), LIT = new THREE.Color(2.6, 1.7, .5), DIM = new THREE.Color(.16, .20, .36), beads = KEYS.map((_, i) => { const m = new THREE.Mesh(beadG, gold(1)), a = Math.PI / 2 - i / 12 * Math.PI * 2; m.position.set(Math.cos(a) * 1.16, Math.sin(a) * 1.16, 0); m.renderOrder = 8; face.add(m); m.hot = 0; return m; });
  const hold = () => { const L = lead(); face.position.set(L.pos.x, L.pos.y + 1.05 * Math.max(.8, L.scale || 1), L.pos.z); face.quaternion.copy(G.cam.quaternion); };

  // the tune so far, with a gap for every part you have not found
  const play = () => { tune = { t: 0, i: 0 }; };
  const begin = k => { if (g || tune) return; g = { k, i: KEYS.indexOf(k), st: 'hear', t: 0, b: 0, tries: 0, beats: NOTES[k][2], got: [] }; Q.busy = true; still = 0; };
  const stop = l => { g = null; Q.busy = false; if (l) say(...l); };
  const press = () => { if (!g || g.st !== 'hum') return; let b = -1, bd = 9; g.beats.forEach((t, i) => { if (g.got[i] !== undefined) return; const d = Math.abs(g.t - LEAD - t); if (d < bd) { bd = d; b = i; } }); if (b < 0) return;
    if (bd < OPEN) { g.got[b] = 1; audio.note(TUNE[g.i], 0, .5, 1.1); beads[g.i].hot = 1; G.wild.burst(lead().pos.clone().setY(lead().pos.y + 1.4), '#ffd27a', 7, 1.6, .2); } else if (g.t - LEAD - g.beats[b] > -.75) { g.got[b] = 0; audio.note(TUNE[g.i] * .944, 0, .22, .25); } };
  const found = () => { const k = g.k, [name, , , lines] = NOTES[k]; stop(); (F().song ||= {})[k] = 1; G.save(); const c = n(); audio.chime(); G.later(.8, play); G.later(1.2, () => { const gift = { 4: ['You have her ear', 'The parts of the song you haven’t found show on the compass from much further away.'], 8: ['One more heart', 'It’s hard to be frightened with that tune in your head.'], 12: ['The whole song', F().end ? 'Take it home to the overlook, and sing it for her.' : 'Every part of it. Now there’s only one person to sing it to.'] }[c]; toast(gift ? gift[0] : name, gift ? gift[1] : `${c} of 12 parts of Kyle’s song.`); if (c === 8) G.wild.hearts = G.wild.maxH(); say(...lines); }); };

  // ---- singing it to her ----
  const HOME = [-1.2, -1.2], atHome = () => !G.adv.cur && Math.hypot(lead().pos.x - HOME[0], lead().pos.z - HOME[1]) < 6;
  const sing = () => { if (!F().end) { play(); return; } if (F().songk) { play(); G.later(5.2, () => say(...[[['Kyle', 'You two are flat.'], ['Brady', 'You’re flat.']], [['Dad', 'Again?'], ['Kyle', 'Again.']], [['Kyle', 'Charlie’s bit is my favorite.']]][(F().songn = (F().songn || 0) + 1) % 3])); return; }
    const c = G.chars(), K = G.adv.people.Kyle, solo = !G.net()?.on, e0 = G.cam.position.clone(), l0 = e0.clone().add(G.cam.getWorldDirection(V()).multiplyScalar(6)); if (solo) { day.set(18.1, 'clear'); for (const [o, x] of [[c.dad, -2], [K, -.6], [c.brady, .6]]) if (o) { o.pos.set(x, G.ground(x, -1.4, 120), -1.4); o.yaw = Math.PI; o.lastY = o.pos.y; } } F().songk = 1; G.save();
    const y = G.ground(-.6, -1.4, 120), W = (x, u, z) => V(x, y + u, z);
    G.story.play([{ d: 3, e: [e0, W(2.6, 1.7, -7)], l: [l0, W(-.6, 1.05, -1.4)] }, { d: 9, e: [W(2.6, 1.7, -7), W(1.4, 1.5, -5.6)], l: [W(-.6, 1.05, -1.4), W(-.6, 1.15, -1.4)] }, { d: 9, e: [W(.2, 2.3, 3.6), W(.2, 3.1, 5.6)], l: [W(-.6, 1, -5), W(20, -6, -200)] }], [[.6, () => say(['Brady', 'Mom. Close your eyes. We brought you something.'])], [3.6, play], [9.2, () => say(['Kyle', 'That’s my song. Where did you get my song?'], ['Brady', 'Everywhere. It was all still there.'])], [14.5, () => say(['Dad', 'You hummed it for twelve years, and I never asked you what it was called.'])], [18.4, play]], () => { say(['Kyle', 'It hasn’t got a name. I just kept picking up bits of it. I never did find the last note.'], ['Brady', 'It’s Charlie snoring.'], ['Kyle', '...Of COURSE it is.']); toast('Kyle’s song', 'Come back to the overlook any time, and hum it together.'); }); };

  Q.spots = () => { const p = lead().pos, o = []; if (g) return [{ x: p.x, z: p.z, y: p.y, r: 9, who: null, soft: -60, quick: 1, label: g.st === 'hear' ? 'Shh... listen' : 'Hum it back!', go: press }]; if (tune) return o; const k = here(); if (k && F().songs && G.speed() < 9) o.push({ x: p.x, z: p.z, y: p.y, r: 9, who: null, soft: 4, quick: 1, label: 'Stand still and listen', go: () => begin(k) }); else if (n() === 12 && atHome() && open()) o.push({ x: p.x, z: p.z, y: p.y, r: 9, who: null, soft: 4, label: F().end && !F().songk ? 'Sing it for Kyle' : 'Hum Kyle’s song', go: sing }); return o; };
  Q.heart = () => (n() >= 8 ? 1 : 0);
  Q.hints = () => (F().songs && open() ? KEYS.filter(k => !has(k) && k !== 'charlie').map(at).filter(Boolean).map(q => [q[0], q[1]]) : []);
  Q.marks = () => { const p = lead().pos, R = n() >= 4 ? 240 : 80; return !F().songs || !open() ? [] : KEYS.filter(k => !has(k)).map(at).filter(q => q && Math.hypot(q[0] - p.x, q[1] - p.z) < R).map(q => ({ x: q[0], z: q[1], c: '#fff2c0' })); };
  Q.aim = o => { if (!F().end) return null; if (n() === 12) return F().songk ? null : o('Take the song home, and sing it for Kyle', HOME[0], HOME[1]); const p = lead().pos, q = KEYS.filter(k => !has(k) && at(k)).map(k => [k, at(k)]).sort((a, b) => Math.hypot(a[1][0] - p.x, a[1][1] - p.z) - Math.hypot(b[1][0] - p.x, b[1][1] - p.z))[0]; return q ? o(`Kyle’s song, ${n()} of 12: ${NOTES[q[0]][1]}`, q[1][0], q[1][1]) : null; };
  Q.journal = J => { if (!F().songs) return; const c = n(); if (c === 12) { J.push(F().songk ? 'Kyle’s song: all of it, and she knows the last note now.' : 'Kyle’s song: every part. Sing it to her at the overlook.'); return; } J.push(`Kyle’s song: ${c} of 12 parts. Still to find: ${KEYS.filter(k => !has(k)).slice(0, 3).map(k => NOTES[k][1]).join('; ')}.`); };

  Q.update = (t, dt) => { const L = lead();
    if (g) { const mv = G.speed() > .7; still = mv ? still + dt : 0; g.t += dt; if (G.wild.danger > 0) stop([['Dad', 'Later, bud. Behind me.']]); else if (G.story.cine || G.wild.riding || L.swim > .5) stop(); else if (still > .25) stop([[G.chars().who === 'dad' ? 'Brady' : 'Dad', 'Shh. It stops when we walk. Stand still a second.']]); }
    if (g) { const B = g.beats, end = LEAD + B[B.length - 1] + .75; if (g.st === 'hear') { while (g.b < B.length && g.t > LEAD + B[g.b]) { CALL[g.k](g.b++); beads[g.i].hot = 1; } } else B.forEach((b, i) => { if (g.got[i] === undefined && g.t - LEAD - b > OPEN) g.got[i] = 0; });
      if (g.t > end) { if (g.st === 'hear') { g.st = 'hum'; g.t = 0; g.got = []; } else { const ok = g.got.filter(Boolean).length; if (ok > 1 || g.tries >= 2) found(); else { g.tries++; g.st = 'hear'; g.t = -.4; g.b = 0; say(g.tries === 1 ? ['Dad', 'Nearly. Hum just as the circle closes.'] : ['Brady', 'One more time. She gets it wrong too, you know.']); } } } }
    if (tune) { tune.t += dt; while (tune.i < 12 && tune.t > tune.i * GAP) { const i = tune.i++; if (has(KEYS[i])) { const last = i === 11; audio.note(TUNE[i], 0, .5, last ? 2.6 : 1.3); if (n() === 12) audio.note(TUNE[i] / 2, 0, .22, last ? 2.6 : 1); beads[i].hot = 1; G.wild.burst(L.pos.clone().setY(L.pos.y + 1.7), '#ffd27a', 3, 1.2, .3); } } if (tune.t > 12 * GAP + 1.4) tune = null; }
    // what you see
    const on = !!(g || tune) && !(G.story.cine && !tune); face.visible = on; if (on) { hold(); beads.forEach((b, i) => { b.hot = Math.max(0, b.hot - dt * 1.7); const mine = has(KEYS[i]), me = g?.i === i; b.material.color.copy(DIM).lerp(LIT, mine ? .75 : me ? .35 + .25 * Math.sin(t * 6) : 0).multiplyScalar(1 + b.hot * .8); b.scale.setScalar(1 + b.hot * 1.3 + (me ? .35 : 0)); }); base.visible = !!g; closers.forEach((m, i) => { const u = g ? (g.t - g.beats[i]) / LEAD : -1, f = u - 1; m.visible = !!g && u > 0 && f < .25 && !(g.st === 'hum' && g.got[i] !== undefined && f < 0); if (!m.visible) return; m.scale.setScalar(Math.max(1, 2.5 - 1.5 * u) + Math.max(0, f) * 1.2); m.material.opacity = f > 0 ? Math.max(0, 1 - f * 4) * (g.st === 'hear' || g.got[i] ? 1 : .2) : (g.st === 'hear' ? .35 : .9) * Math.min(1, u * 2); }); }
    // hearing it before you see where it is, and being told about it once
    if (g || tune || !open() || document.body.classList.contains('talking')) { far = Math.max(far, 1.5); told = 0; return; } const p = L.pos;
    if ((far -= dt) < 0) { far = 6 + Math.random() * 4; if (F().songs) for (const k of KEYS) { const q = has(k) ? null : at(k); if (q && Math.hypot(q[0] - p.x, q[1] - p.z) < q[2] + 16) { CALL[k](0); break; } } }
    if (!F().songs && !(F().eve >= 1 && F().eve <= 7) && !G.story.roam?.busy() && (!G.story.extra || G.story.extra.may('song'))) { const k = here(); told = k ? told + dt : 0; if (told > 1.2) { F().songs = 1; G.story.extra?.taught('song'); G.save(); say(...(k === 'lantern' ? [['Brady', 'The lantern’s squeaking. That’s how Mom’s song starts!'], ['Dad', 'The one she hums? ...Huh. So it is.'], ['Brady', 'Can we listen? Just for a second?']] : [['Brady', 'Wait, stop a second. Hear that? That’s a bit of Mom’s song!'], ['Dad', 'The one she hums? ...Huh. So it is. Let’s listen.']])); G.later(5, () => toast('Kyle’s song', document.body.classList.contains('touch') ? 'Stand still and tap Listen. Then hum it back as each circle closes.' : 'Stand still and press E to listen. Then press E as each circle closes to hum it back.')); } } };
  Object.assign(Q, { begin, press, play, sing, at, P }); Object.defineProperties(Q, { g: { get: () => g }, tune: { get: () => tune } }); return Q;
}
