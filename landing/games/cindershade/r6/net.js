// Two wizards, one valley. The two games talk straight to each other; a free public service only introduces them.
import { THREE, G, U, clamp, damp, angDiff, rr, R } from './core.js';
import { P } from './fx.js';
import { foes, hurt, rock, snapshot, mirror, incoming, ring } from './foes.js';
import { begin, running, quit, TRIALS, netWave, netReady, netEnd, duelPoint, ARENAS } from './trials.js';
import { SKINS, meta, paint2, count, checkDeeds } from './meta.js';
import { audio } from './audio.js';
import { ctl } from './controls.js';
const LIB = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js', AB = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', $ = id => document.getElementById(id), r2 = v => Math.round(v * 100) / 100, num = (a, n) => Array.isArray(a) && a.length >= n && a.every(v => typeof v === 'number' && Number.isFinite(v));
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
let H, peer, con, W2 = null, heard = 0, poseWas = 0, foeT = 0, raise = 0, waiting = false, made = false; const v = new THREE.Vector3();
export const live = () => NET.on && !!running();
export const emitFx = (k, q) => { if (NET.on && running() && !G.who) NET.send({ fx: [k, q] }); };
export const NET = G.net = { on: false, host: false, guest: false, code: '', name: 'Rebulock', far: 'Rebulock', ready: false, farReady: false, fail: null,
  send(d) { if (con?.open) try { con.send(d); } catch { } },
  step, lobby, again: id => start(id), down() { NET.send({ dn: 1 }); }, leave };
try { NET.name = localStorage.getItem('cs-name') || 'Rebulock'; } catch { }
export function initNet(h) { H = h; setInterval(tick, 70); }

const lib = () => window.Peer ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = LIB; s.onload = ok; s.onerror = () => no(new Error('lib')); document.head.append(s); });
const words = e => ({ 'peer-unavailable': 'No game is open with that code. Check it and try again.', 'browser-incompatible': 'This page cannot make a direct connection. Playing together works on pixellabarcade.com.', 'unavailable-id': 'That code is taken. Try again.', network: 'Could not reach the service that introduces the two games. Check your connection.', lib: 'Could not load the online part. Check your connection.' }[e?.type || e?.message] || 'The connection did not work. Some school, work and hotel networks block it.');
const open = id => new Promise((ok, no) => { if (!window.RTCPeerConnection) return no({ type: 'browser-incompatible' }); let p; try { p = new window.Peer(id, window.CINDER_PEER || {}); } catch (e) { return no(e); } p.on('open', () => ok(p)); p.on('error', e => { no(e); NET.fail?.(words(e)); }); });
const wire = c => { con = c; heard = 0; c.on('data', d => { heard = 0; try { take(d); } catch (e) { console.warn(e); } }); c.on('close', lost); c.on('error', lost); };
const hello = () => ({ hello: { n: NET.name, s: meta.skin } });
async function hostGame() { await lib(); NET.code = ''; for (let i = 0; i < 4 && !NET.code; i++) { const code = Array.from(crypto.getRandomValues(new Uint8Array(6)), b => AB[b % AB.length]).join(''); try { peer = await open('cinder-' + code); NET.code = code; } catch (e) { if (e?.type !== 'unavailable-id') throw new Error(words(e)); } } if (!NET.code) throw new Error('Could not make a code. Try again.'); NET.host = true; NET.guest = false; peer.on('connection', c => c.on('open', () => { if (NET.on) { c.send({ full: 1 }); setTimeout(() => c.close(), 400); return; } wire(c); NET.on = true; NET.send(hello()); })); }
async function joinGame(code) { await lib(); try { peer = await open(undefined); } catch (e) { throw new Error(words(e)); } await new Promise((ok, no) => { const T = setTimeout(() => no(new Error('No answer. The other game has to be open and showing its code.')), 20000); NET.fail = m => { clearTimeout(T); no(new Error(m)); }; const c = peer.connect('cinder-' + code, { reliable: true }); c.on('open', () => { clearTimeout(T); NET.fail = null; wire(c); NET.host = false; NET.guest = true; NET.on = true; NET.send(hello()); ok(); }); }); }
function lost() { if (!NET.on) return; const n = NET.far; close(); if (running()) quit(); lobby(`${n} has left.`); }
function close() { NET.on = NET.host = NET.guest = false; NET.code = ''; made = false; waiting = false; const c = con, p = peer; con = peer = null; try { c?.close(); p?.destroy(); } catch { } gone(); }
function leave() { NET.send({ bye: 1 }); setTimeout(close, 60); NET.on = false; }
function gone() { G.other = null; G.coop = G.pvp = false; if (W2) W2.wiz.root.visible = false; $('mate').hidden = true; }

// ---------- The other wizard ----------
async function body() { // a second copy of the wizard's own file gives a second body, cloak and all
  if (!W2) { W2 = await import('./wizard.js?p=2'); W2.initWizard(H.scene); for (const o of W2.wiz.root.children) o.frustumCulled = false; }
}
export async function setOther(d) { await body(); const o = G.other = { p: new THREE.Vector3(), v: new THREE.Vector3(), to: new THREE.Vector3(), aim: new THREE.Vector3(), wiz: W2.wiz, hp: 100, max: 100, s: 1, dead: false, wraith: false, wT: -9, wP: new THREE.Vector3(), yaw: 0, lp: 0, ly: 0, ground: true, beam: 0, chg: 0, score: 0, down: false, bn: 0, k: 'other', st: 'other', far: 0 }; W2.wiz.root.visible = true; W2.wiz.tier = 0; o.fresh = true; return o; }
function step(dt) {
  const o = G.other; if (!NET.on || !o || !W2) { if (W2 && !G.other) W2.wiz.root.visible = false; return; }
  if (o.fresh || o.p.distanceTo(o.to) > 14) { o.p.copy(o.to); W2.wiz.yaw = o.yaw; W2.wiz.root.position.copy(o.p); W2.resetCloth(); o.fresh = false; } o.to.addScaledVector(o.v, dt * .9); o.p.lerp(o.to, 1 - Math.exp(-14 * dt)); const w = W2.wiz; w.yaw += angDiff(w.yaw, o.yaw) * (1 - Math.exp(-14 * dt)); w.lookPitch = damp(w.lookPitch || 0, o.lp, 12, dt); w.lookYaw = damp(w.lookYaw || 0, o.ly, 12, dt); w.ghost = o.wraith || o.hp <= 0 ? 1 : 0; w.tier = o.tier || 0; w.faceT = 0;
  G.who = 1; try { if (o.hp > 0 || w.ghost) W2.stepWizard(dt, o.p, o.v, o.ground, o.chg); } finally { G.who = 0; }
  // the name over his head
  const m = $('mate'); v.copy(o.p); v.y += 2.35; const D = v.distanceTo(H.cam.position); v.project(H.cam); const vis = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1 && !(G.pvp && (o.wraith || D > 90)); m.hidden = !vis; if (vis) { m.style.transform = `translate(-50%,-100%) translate(${((v.x * .5 + .5) * innerWidth).toFixed(1)}px,${((-v.y * .5 + .5) * innerHeight).toFixed(1)}px)`; $('m-n').textContent = o.hp <= 0 ? `${NET.far} is down` : NET.far; $('m-h').style.transform = `scaleX(${clamp(o.hp / o.max)})`; }
  // raising a fallen partner
  if (G.coop && o.hp <= 0 && H.pl.hp > 0) { if (Math.hypot(o.p.x - H.pl.p.x, o.p.z - H.pl.p.z) < 3.4) { raise += dt; if (R() < dt * 40) P.put(6, v.set(o.p.x + rr(-1, 1), o.p.y + .2, o.p.z + rr(-1, 1)), 0, rr(1, 4), 0, 1, .12, .02, 0, 0, 3); if (raise > .15) H.say(`Raising ${NET.far}`, .4); if (raise > 2.4) { raise = 0; NET.send({ up: 1 }); audio.boom(o.p, .5); audio.soul(); } } else raise = 0; } else raise = 0;
}

// ---------- Messages ----------
function tick() {
  if (!NET.on) return; heard += .07; if (heard > 12) { lost(); return; } const run = running(); if (!run) { NET.send({ a: 1 }); return; } const p = H.pl, w = H.wiz, a = H.aim.p;
  NET.send({ s: [r2(p.p.x), r2(p.p.y), r2(p.p.z), r2(p.v.x), r2(p.v.y), r2(p.v.z), r2(w.yaw), r2(w.lookPitch || 0), r2(w.lookYaw || 0), p.ground ? 1 : 0, p.wraith ? 1 : 0, Math.round(p.hp), Math.round(H.hpMax()), H.mouse.r && p.hp > 0 && !p.wraith && p.wrath > 1 && H.state() === 'play' ? 1 : 0, r2(a.x), r2(a.y), r2(a.z), r2(Math.min(1.2, H.chg())), Math.round(run.score || 0), w.tier || 0, H.up('beam'), run.gate || 0] });
  if (w.poseT > poseWas + .01) NET.send({ ps: [w.pose, r2(w.poseT)] }); poseWas = w.poseT;
  if (NET.host && G.coop && (foeT += 1) % 1 === 0) NET.send({ e: snapshot(), wv: [run.wave, foes.filter(f => !f.dead).length] });
}
function take(d) {
  if (!d || typeof d !== 'object') return; if (d.full) { NET.on = false; close(); lobby('Two people are already playing in that game.'); return; } if (d.bye) { lost(); return; }
  if (d.hello) { NET.far = String(d.hello.n || 'Rebulock').slice(0, 14); let s = String(d.hello.s || 'ember'); if (s === meta.skin) s = s === 'violet' ? 'ember' : 'violet'; paint2(s); made = true; body(); audio.horn(); lobby(); return; }
  if (d.go && NET.guest) { start(d.go); return; } if (d.menu && NET.guest) { if (running()) quit(); lobby(); return; } const o = G.other, run = running(); if (!run || !o) return;
  if (num(d.s, 22)) { const q = d.s; o.to.set(q[0], q[1], q[2]); o.v.set(q[3], q[4], q[5]); o.yaw = q[6]; o.lp = q[7]; o.ly = q[8]; o.ground = !!q[9]; if (q[10] && !o.wraith) { o.wT = G.time; o.wP.copy(o.p); } o.wraith = !!q[10]; o.hp = q[11]; o.max = Math.max(1, q[12]); o.dead = o.hp <= 0; o.beam = q[13]; o.aim.set(q[14], q[15], q[16]); o.chg = q[17]; o.score = q[18]; o.tier = clamp(q[19] | 0, 0, 3); o.bn = q[20]; o.gate = q[21]; }
  if (d.ps && W2) W2.setPose(String(d.ps[0]), clamp(+d.ps[1] || 0, 0, 2)); if (d.fx && H.remote[d.fx[0]] && num(d.fx[1], 4) && !((run.d.kind === 'ruin' || run.d.kind === 'race') && 'wm'.includes(d.fx[0]))) H.remote[d.fx[0]](d.fx[1]);
  if (d.e && NET.guest && Array.isArray(d.e)) mirror(d.e); if (num(d.wv, 2) && NET.guest) netWave(d.wv[0], d.wv[1]); if (d.ar && NET.guest) incoming(d.ar); if (num(d.rg, 4) && NET.guest) ring(v.set(d.rg[0], d.rg[1], d.rg[2]).clone(), d.rg[3]);
  if (num(d.hi, 5) && NET.host) { const f = foes.find(q => q.id === d.hi[0]); if (f) { G.relay = true; try { hurt(f, clamp(d.hi[1], 0, 3000), d.hi[2], d.hi[3], d.hi[4]); } finally { G.relay = false; } } }
  if (num(d.rk, 6) && NET.host) rock(foes.find(q => q.id === d.rk[0]), clamp(d.rk[1], 0, 200), { fl: clamp(d.rk[2], 0, 2), push: clamp(d.rk[3], 0, 80), x: clamp(d.rk[4], -1, 1), z: clamp(d.rk[5], -1, 1) });
  if (num(d.hu, 5)) G.hitPlayer(d.hu[0], v.set(d.hu[1], d.hu[2], d.hu[3]).clone(), d.hu[4]); if (d.up && H.pl.hp <= 0) { H.pl.dead = .01; H.say('Raised', 1.5); audio.speak('kill', .5); } if (d.ow) { const r = $('ret'); r.classList.add('hit'); setTimeout(() => r.classList.remove('hit'), 120); }
  if (d.bo) netReady('open', d.bo); if (d.rd) netReady('far'); if (d.end) netEnd(d.end); if (d.lost) duelPoint(true);
}
export function start(id) { waiting = false; const T = TRIALS.find(t => t.id === id), A = ARENAS.find(q => q.id === id); const d = A ? { ...A, net: true } : T && { ...T, net: true, coop: T.kind === 'night', name: T.kind === 'night' ? 'The Long Night, together' : T.name }; if (!d) return; if (NET.host) NET.send({ go: id }); G.coop = !!d.coop; G.pvp = d.kind === 'duel'; setOther().then(() => { begin(d); }); }
export const toLobby = () => { if (NET.host) NET.send({ menu: 1 }); lobby(); };

// ---------- The page where two players meet ----------
function lobby(note) {
  $('p-title').textContent = 'Together'; const box = $('p-body'), foot = $('p-foot'); foot.replaceChildren(); const sub = $('p-sub'); sub.textContent = note || (NET.on ? `Joined with ${NET.far}.` : 'Two players on two devices. Fight each other, or hold out side by side.'); const btn = (t, f, q) => { const b = el('button', q ? 'quiet' : '', t); b.onclick = f; return b; };
  if (!/pixellabarcade\.com$|game\.local$|localhost$/.test(location.hostname) && !window.CINDER_PEER) { box.className = 'result'; box.replaceChildren(el('p', '', 'Playing together works on pixellabarcade.com. Open Cindershade there on both devices. This copy of the game is not allowed to connect two devices.')); H.toPanel(); return; }
  if (!NET.on) {
    box.className = 'cards two'; const a = el('div', 'can'), b = el('div', 'can'), who = el('label', 'nm', 'Your name'), n = el('input'); n.maxLength = 14; n.value = NET.name; n.autocomplete = 'off'; n.spellcheck = false; n.onchange = () => { NET.name = n.value.trim().slice(0, 14) || 'Rebulock'; try { localStorage.setItem('cs-name', NET.name); } catch { } }; who.append(n);
    const say = el('p', 'code', NET.code), mk = btn(NET.code ? 'Waiting for the other player…' : 'Get a code', async () => { if (NET.code || waiting) return; n.onchange(); waiting = true; mk.textContent = 'Asking for a code…'; try { await hostGame(); say.textContent = NET.code; mk.textContent = 'Waiting for the other player…'; } catch (e) { sub.textContent = e.message; mk.textContent = 'Get a code'; } waiting = false; });
    a.append(el('h3', '', 'Open a game'), el('p', '', 'You get a six-letter code. Read it to the other player.'), say, mk); const c = el('input'); c.maxLength = 8; c.placeholder = 'Code'; c.autocapitalize = 'characters'; c.autocomplete = 'off'; c.spellcheck = false; c.setAttribute('aria-label', 'Code from the other player');
    const jn = btn('Join', async () => { if (waiting) return; const k = c.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (k.length !== 6) { sub.textContent = 'The code has six letters and numbers.'; return; } n.onchange(); waiting = true; jn.textContent = 'Joining…'; try { await joinGame(k); } catch (e) { sub.textContent = e.message; jn.textContent = 'Join'; } waiting = false; }); c.onkeydown = e => { if (e.key === 'Enter') jn.click(); }; b.append(el('h3', '', 'Join a game'), el('p', '', 'Type the code from the other player.'), c, jn); box.replaceChildren(a, b); foot.append(who); H.toPanel(); return;
  }
  if (NET.guest) { box.className = 'result'; box.replaceChildren(el('p', '', `${NET.far} is choosing what to play.`)); foot.append(btn('Leave', () => { leave(); setTimeout(() => lobby('You left the game.'), 90); }, 1)); H.toPanel(); return; }
  box.className = 'cards'; const card = (id, name, text) => { const e = el('div'); e.append(el('h3', '', name), el('i'), el('p', '', text), btn('Play', () => start(id))); return e; };
  box.replaceChildren(...ARENAS.map(q => card(q.id, q.name, q.text)), card('night', 'The Long Night, together', 'Waves for two. If one falls, the other can raise him.'), ...TRIALS.filter(t => t.kind === 'race').map(t => card(t.id, 'Race: ' + t.name, 'First through the last gate wins.')), ...TRIALS.filter(t => ['harrow', 'citadel'].includes(t.id)).map(t => card(t.id, 'Rivals: ' + t.name, 'Each in your own valley. Highest score wins.')));
  foot.append(btn('Leave', () => { leave(); setTimeout(() => lobby('You left the game.'), 90); }, 1)); H.toPanel();
}
