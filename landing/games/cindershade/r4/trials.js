// Trials: races against ghosts, ruin runs, the long night, the four guardians and a new challenge each day.
import { THREE, G, U, GLSL, clamp, lerp, damp, rr, R, smooth, rng } from './core.js';
import { hAt, PL, setDay, resetWorld } from './world.js';
import { resetBuild } from './build.js';
import { P, flash, shock, lightning } from './fx.js';
import { foes, spawn, clearFoes, GUARD, center } from './foes.js';
import { callDragon, dragon } from './dragon.js';
import { audio } from './audio.js';
import { wiz } from './wizard.js';
import { PAGES } from './book.js';
import { NET, toLobby } from './net.js';
import { meta, keep, count, checkDeeds, SKINS, paint, DEEDS } from './meta.js';

const $ = id => document.getElementById(id), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(); let H, scene; // H: what main.js lends us
const FULL = Object.fromEntries(PAGES.map(([k]) => [k, 3])), NONE = {};
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const goal = t => Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
export const clock = t => { const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2); };

// ---------- The list ----------
// Race gates: x, z, metres above the ground. m: bronze, silver, gold.
export const TRIALS = [
  { id: 'road', kind: 'race', name: 'The Old Road', text: 'From the standing stones to the citadel gate.', m: [85, 66, 54], gates: [[24, 640, 3], [22, 575, 6], [-18, 480, 4], [8, 405, 9], [32, 345, 3], [58, 262, 17], [118, 165, 5], [135, 95, 10], [98, 0, 4], [72, -85, 12], [34, -190, 4], [48, -290, 8], [72, -385, 3], [90, -470, 10], [90, -528, 16]], lamps: [[-42, 520], [60, 380], [90, 215], [168, 60], [62, -140], [40, -345], [120, -430]] },
  { id: 'salt', kind: 'race', name: 'Ash and Salt', text: 'Tight turns around the village and through its smoke.', from: [60, 336, Math.PI * .25], m: [50, 38, 30], gates: [[28, 300, 3], [-14, 262, 5], [-10, 205, 3], [30, 166, 10], [78, 158, 3], [122, 190, 4], [140, 240, 12], [112, 292, 4], [62, 262, 18], [44, 236, 8], [84, 216, 14], [60, 336, 3]], lamps: [[0, 300], [-30, 230], [55, 140], [150, 205], [96, 250]] },
  { id: 'crown', kind: 'race', name: 'The Broken Crown', text: 'Every beacon, both coasts, one breath. The long one.', from: [340, 446, 0], m: [270, 210, 172], gates: [[340, 396, 6], [306, 214, 17], [326, 70, 5], [352, -70, 8], [440, -128, 14], [345, -212, 20], [252, -220, 12], [165, -225, 20], [30, -205, 4], [-80, -118, 14], [-180, -262, 5], [-290, -300, 8], [-398, -328, 16], [-500, -200, 6], [-566, -34, 14], [-420, 36, 5], [-226, 82, 26], [-330, 160, 6], [-498, 326, 14], [-370, 402, 5], [-242, 522, 22], [-120, 508, 5], [60, 470, 8], [234, 552, 24], [340, 446, 5]], lamps: [[322, 140], [400, -110], [298, -190], [90, -240], [-130, -190], [-350, -340], [-540, -110], [-300, 60], [-420, 240], [-300, 470], [140, 520]] },
  { id: 'harrow', kind: 'ruin', name: 'Flatten Harrowmere', text: 'Sixty seconds. One village. Every power fully learned.', at: [60, 330, 0], T: 60, m: [30000, 55000, 90000] },
  { id: 'citadel', kind: 'ruin', name: 'Break the citadel', text: 'Ninety seconds against the biggest walls in the valley.', at: [90, -478, 0], T: 90, m: [60000, 130000, 220000] },
  { id: 'water', kind: 'ruin', name: 'The Long Water', text: 'Bring down the aqueduct before the minute ends.', at: [255, -160, 0], T: 60, m: [12000, 25000, 42000] },
  { id: 'valley', kind: 'ruin', name: 'Everything', text: 'Three minutes and the whole valley. Keep the chain alive between towns.', at: [60, 330, 0], T: 180, m: [100000, 220000, 380000] },
  { id: 'night', kind: 'night', name: 'The Long Night', text: 'Waves that never stop. You start with nothing and choose a new power after each one.', at: [-52, -96, .6], m: [5, 10, 15] },
  { id: 'four', kind: 'four', name: 'The Four', text: 'All four guardians, one after another, against the clock. Every power fully learned.', at: [90, -520, 0], m: [330, 200, 130] },
  { id: 'bones', kind: 'four', solo: 1, name: 'The Unburied', text: 'A dragon of bone, a storm and you. Every power fully learned.', at: [30, 330, 0], m: [300, 190, 120] }];
export const ARENAS = [
  { id: 'd-harrow', kind: 'duel', name: 'Duel: Harrowmere', text: 'First to three. The houses are cover until you break them.', spots: [[60, 298], [66, 188]] }, { id: 'd-king', kind: 'duel', name: 'Duel: The Forgotten King', text: 'First to three among the old stones.', spots: [[-80, -78], [-80, -164]] }, { id: 'd-fort', kind: 'duel', name: 'Duel: The war camp', text: 'First to three around the palisade.', spots: [[295, 252], [295, 150]] }];
const ONES = Object.fromEntries(PAGES.map(([k]) => [k, k === 'life' ? 2 : 1]));
const unit = d => d.kind === 'race' || d.kind === 'four' ? 't:' : 's:', key = d => unit(d) + d.id + (d.kind === 'four' || d.kind === 'night' ? '@' + G.diff : '');
const bestOf = d => d.kind === 'four' || d.kind === 'night' ? [1, 1.35, 1.8].map(q => meta.best[unit(d) + d.id + '@' + q]).filter(q => q != null).sort((a, b) => unit(d) === 't:' ? a - b : b - a)[0] : meta.best[key(d)];
export const medal = (d, v) => v == null || !d.m ? 0 : unit(d) === 't:' ? d.m.filter(m => v <= m).length : d.m.filter(m => v >= m).length;
const mark = (d, k) => unit(d) === 't:' ? goal(d.m[k]) : show(d, d.m[k]);
const show = (d, v) => unit(d) === 't:' ? clock(v) : d.kind === 'night' ? 'Wave ' + v : v.toLocaleString('en-US');
export const stars = () => TRIALS.reduce((a, d) => a + medal(d, bestOf(d)), 0) + Object.keys(meta.deeds).length;
const NAMES = ['', 'Bronze', 'Silver', 'Gold'];

// ---------- Today's trial: the date decides, so everyone gets the same one ----------
export const TWISTS = {
  stone: { name: 'Only stone', text: 'Meteors cost nothing. Nothing else works.', only: 'f', cd: .16, wr: 9 }, maw: { name: 'Hungry dark', text: 'The Maw costs nothing. Nothing else works.', only: 'e', cd: .3, wr: 9 },
  storm: { name: 'Thunderhead', text: 'Stormcall costs nothing. Nothing else works.', only: 'r', cd: .12, wr: 9, storm: 1 }, glass: { name: 'Glass wizard', text: 'You hit for triple. So do they.', out: 3, take: 3 },
  moon: { name: 'Feather', text: 'The ground barely holds you, or anything else.', grav: .32 }, flood: { name: 'Bottomless', text: 'Wrath never runs dry and every spell returns twice as fast.', wr: 30, cd: .5, foe: 1.6 }, giants: { name: 'Giants only', text: 'Every enemy is a brute.', all: 'brute', out: 1.3 }, archers: { name: 'Arrow storm', text: 'Every enemy is an archer.', all: 'archer' } };
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function daily(day = dayKey()) {
  let h = 2166136261; for (const c of day) h = Math.imul(h ^ c.charCodeAt(0), 16777619); const r = rng((h >>> 0) % 2147483647 || 1); for (let i = 0; i < 5; i++) r();
  const night = r() < .5, tw = night ? ['glass', 'flood', 'giants', 'archers', 'moon', 'storm', 'maw'] : ['stone', 'maw', 'storm', 'moon', 'flood'], t = tw[r() * tw.length | 0], spots = [['Harrowmere', [60, 330, 0]], ['the citadel', [90, -478, 0]], ['the Long Water', [255, -160, 0]], ['Saltreach', [-570, 40, 0]], ['the war camp', [295, 262, 0]], ['the Hollow Abbey', [-240, 590, 0]]], s = spots[r() * spots.length | 0];
  return { id: 'day-' + day, day, kind: night ? 'night' : 'ruin', twist: t, daily: true, name: TWISTS[t].name, text: (night ? 'Last as long as you can. ' : `Ninety seconds at ${s[0]}. `) + TWISTS[t].text, at: night ? [-52, -96, .6] : s[1], T: 90 };
}

// ---------- Gates, lamps and ghosts ----------
let gateM = [], lampM = [], ghostM = []; const glow = (c, side = THREE.DoubleSide) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side, blending: THREE.AdditiveBlending, uniforms: { uT: U.uT, tNoise: U.tNoise, uC: { value: new THREE.Color(...c) }, uK: { value: 1 } }, vertexShader: 'varying vec3 vN,vV,vP;void main(){vP=position;vec4 w=modelMatrix*vec4(position,1.);vN=normalize(mat3(modelMatrix)*normal);vV=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: 'uniform vec3 uC;uniform float uT,uK;uniform sampler2D tNoise;varying vec3 vN,vV,vP;void main(){float f=clamp(1.-abs(dot(normalize(vN),normalize(vV))),0.,1.);float n=texture(tNoise,vP.xy*.13+vec2(uT*.07,-uT*.11)).g;gl_FragColor=vec4(uC*(.35+1.4*f*f+n*.9)*uK,1.);}' });
function props() {
  const ring = new THREE.TorusGeometry(5, .24, 10, 64), disc = new THREE.CircleGeometry(4.8, 40), lamp = new THREE.OctahedronGeometry(1, 0); lamp.scale(.8, 1.5, .8);
  for (let i = 0; i < 26; i++) { const g = new THREE.Group(), a = new THREE.Mesh(ring, glow([4, 1.1, .16])), b = new THREE.Mesh(disc, glow([.5, .13, .02])); g.add(a, b); g.visible = false; g.userData = { a, b }; scene.add(g); gateM.push(g); }
  for (let i = 0; i < 14; i++) { const o = new THREE.Mesh(lamp, new THREE.MeshStandardMaterial({ color: 0x9fd8ff, emissive: new THREE.Color(.5, 2.1, 3.3), roughness: .15, flatShading: true })); o.visible = false; scene.add(o); lampM.push(o); }
  const pts = [[.02, 1.86], [.12, 1.84], [.17, 1.74], [.165, 1.6], [.13, 1.5], [.24, 1.42], [.29, 1.2], [.27, .9], [.33, .5], [.42, .12], [.44, 0]].map(p => new THREE.Vector2(...p)), fig = new THREE.LatheGeometry(pts, 26); for (const c of [[.25, .85, 1.2], [1.5, .42, .06]]) { const o = new THREE.Mesh(fig, glow(c)); o.visible = false; o.renderOrder = 13; scene.add(o); ghostM.push(o); }
}
const hide = () => { for (const o of [...gateM, ...lampM, ...ghostM]) o.visible = false; };
const place = (o, x, z, h) => o.position.set(x, Math.max(hAt(x, z), 0) + h, z);

// ---------- Running one ----------
let run = null; const RULE = { out: 1, take: 1, wr: 1, cd: 1, grav: 1, foe: 1 };
export function initTrials(host, sc) { H = host; scene = sc; props(); buildPanel(); }
function pace(d, T) { // a made-up rival that glides through every gate and finishes exactly on time
  const S = d.from || [PL.start[0], PL.start[1]], pts = [[S[0], S[1], .2], ...d.gates], L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], Math.max(hAt(p[0], p[1]), 0) + p[2] - 1, p[1])), false, 'centripetal'), n = pts.length - 1, end = L[n];
  const at = t => { const s = clamp(t / T) * end; let i = 1; while (i < n && L[i] < s) i++; return (i - 1 + (s - L[i - 1]) / (L[i] - L[i - 1] || 1)) / n; }, a = new THREE.Vector3(), b = new THREE.Vector3(); return { at(t, o) { const u = at(t); c.getPoint(u, a); c.getPoint(Math.min(1, u + .004), b); o.position.set(a.x, Math.max(a.y, hAt(a.x, a.z) + .2, .2), a.z); o.rotation.y = Math.atan2(b.x - a.x, b.z - a.z); }, split: i => L[i + 1] / end * T };
}
const own = g => ({ at(t, o) { const k = t * 10, i = Math.floor(k), n = g.p.length / 4 - 1, a = Math.min(i, n) * 4, b = Math.min(i + 1, n) * 4, f = k - i; const da = Math.atan2(Math.sin((g.p[b + 3] - g.p[a + 3]) / 100), Math.cos((g.p[b + 3] - g.p[a + 3]) / 100)); o.position.set(lerp(g.p[a], g.p[b], f) / 10, lerp(g.p[a + 1], g.p[b + 1], f) / 10, lerp(g.p[a + 2], g.p[b + 2], f) / 10); o.rotation.y = g.p[a + 3] / 100 + da * f; }, split: i => g.s[i] });

export function begin(d) {
  const again = !!run; H.leaveCampaign(again); hide(); clearFoes(true); if (!(again && d.kind === 'race')) { resetWorld(); resetBuild(); }
  const tw = d.twist ? TWISTS[d.twist] : {}; run = G.run = { d, t: ['race', 'ruin', 'duel'].includes(d.kind) ? -3.2 : 0, rule: { ...RULE, ...tw }, up: { ...(d.kind === 'night' ? NONE : d.kind === 'duel' ? ONES : FULL) }, me: 0, them: 0, score: 0, stones: 0, kills: 0, wave: 0, gate: 0, bonus: 0, splits: [], rec: [], recT: 0, over: 0, boons: {}, last: 4 };
  G.up = run.up; G.souls = 0; G.grave = null; G.won = false; H.reset(); const pl = G.player, S = d.kind === 'race' ? (d.from || [PL.start[0], PL.start[1], 0]) : d.kind === 'duel' ? stand(d) : d.at; pl.p.set(S[0], hAt(S[0], S[1]), S[1]); if (d.net && d.kind !== 'duel') { pl.p.x += NET.host ? -1.6 : 1.6; pl.p.y = hAt(pl.p.x, pl.p.z); } H.look.yaw = d.kind === 'race' ? Math.atan2(S[0] - d.gates[0][0], S[1] - d.gates[0][1]) : S[2] || 0; H.look.pitch = -.05; wiz.yaw = H.look.yaw + Math.PI; pl.spawn = [S[0], S[1]];
  setDay({ duel: Math.PI - .28, race: .35, ruin: Math.PI - .42, night: Math.PI + .9, four: Math.PI - .05 }[d.kind]); G.storm = tw.storm || d.kind === 'four' ? 1 : d.kind === 'night' ? .35 : 0; if (d.kind === 'ruin') pl.ult = 100;
  if (d.kind === 'race') { d.gates.forEach(([x, z, h], i) => { const o = gateM[i]; place(o, x, z, h + 2.4); const n = d.gates[i + 1], p = i ? d.gates[i - 1] : S; o.rotation.y = Math.atan2((n ? n[0] : x) - p[0], (n ? n[1] : z) - p[1]); }); run.lamps = d.lamps.map(([x, z], i) => { const o = lampM[i]; o.visible = true; place(o, x, z, 7 + (i % 3) * 2.5); return { o, on: true }; }); light();
    const b = meta.best[key(d)], g = meta.ghost[key(d)], md = medal(d, b); run.rival = md < 3 ? pace(d, d.m[md]) : null; run.mine = g ? own(g) : null; if (d.net) run.rival = run.mine = null; ghostM[0].visible = !!run.rival; ghostM[1].visible = !!run.mine; run.vs = run.mine || run.rival; }
  if (d.kind === 'night') { run.gap = 2.5; } if (d.kind === 'four') run.gap = 3; H.say(d.name, 3); if (d.kind === 'night') H.later(1.4, () => audio.speak('night', 1, true)); document.body.classList.toggle('run', true); $('r-b').textContent = ''; H.play();
}
const stand = d => { const a = d.spots[NET.host ? 0 : 1], b = d.spots[NET.host ? 1 : 0]; return [a[0], a[1], Math.atan2(a[0] - b[0], a[1] - b[1])]; };
export function duelPoint(mine) { // one round is over
  if (!run || run.d.kind !== 'duel' || run.over) return; mine ? run.me++ : run.them++; const end = Math.max(run.me, run.them) >= 3; H.say(end ? (mine ? 'The valley is yours' : `${NET.far} takes the valley`) : `${run.me} : ${run.them}`, 2.6); audio.horn(); if (mine) audio.speak('duel', .35);
  if (end) { run.over = .01; run.won = mine; return; } const r = run; H.later(2.4, () => { if (run !== r || run.over) return; const pl = G.player, S = stand(run.d); H.reset(); pl.p.set(S[0], hAt(S[0], S[1]), S[1]); H.look.yaw = S[2]; H.look.pitch = -.05; wiz.yaw = S[2] + Math.PI; run.t = -3.2; run.last = 4; });
}
export function netWave(w) { if (!run || run.d.kind !== 'night' || w <= run.wave) return; run.wave = w; H.say(w % 5 ? `Wave ${w}` : GUARD[(w / 5 - 1) % 4].name, 2.4); audio.horn(); G.storm = Math.min(1, .3 + w * .07); checkDeeds(); }
export function netReady(k, w) { if (!run) return; if (k === 'open') { run.wave = w; count('wave', w, true); if (G.player.hp <= 0) G.player.dead = .01; run.farR = run.meR = false; H.later(.8, () => { if (run && !run.over) boon(); }); } else { run.farR = true; go2(); } }
function go2() { if (NET.host && run.farR && run.meR) { run.farR = run.meR = false; run.gap = 1.6; } }
export function netEnd() { if (run && !run.over) { run.over = .01; run.fallen = true; H.say('The night takes them both', 3); } }
function light() { const d = run.d; gateM.forEach((o, i) => { const k = i - run.gate; o.visible = i < d.gates.length && k >= 0 && k < 4; if (!o.visible) return; const s = k === 0 ? 1 : .22 / k; o.userData.a.material.uniforms.uK.value = s; o.userData.b.material.uniforms.uK.value = s * .8; }); }
export const frozen = () => !!run && run.t < 0;
export const nextGate = () => run?.d.kind === 'race' && run.d.gates[run.gate];

// Bolts look here for things only a trial has
export function hitTrial(p) { if (!run?.lamps) return false; for (const l of run.lamps) if (l.on && l.o.position.distanceTo(p) < 2.6) { l.on = false; l.o.visible = false; run.bonus += 1; G.player.wrath = Math.min(H.wrMax(), G.player.wrath + 35); P.pale(l.o.position, 12, 60, .1); P.blast(l.o.position, 3, l.o.position.y - 8); audio.pale(p); audio.clank(p); H.say('One second back', 1); H.mark(true); return true; } return false; }

function boon() { // choose one of three between waves
  const L = PAGES.filter(([k]) => (run.up[k] || 0) < 3 && (!run.rule.only || [run.rule.only, 'life', 'wrath'].includes(k))).map(([k, name, T]) => ({ name: name + (run.up[k] ? ' ' + 'II III'.split(' ')[run.up[k] - 1] : ''), text: T[run.up[k] || 0], go: () => { run.up[k] = (run.up[k] || 0) + 1; if (k === 'life') G.player.hp = Math.min(H.hpMax(), G.player.hp + 60); } }));
  const b = run.boons, X = [['cruel', 'Cruelty', 'Everything you do hits a fifth harder', () => { run.rule.out *= 1.2; }], ['quick', 'Quick hands', 'Every spell returns a quarter sooner', () => { run.rule.cd *= .75; }], ['smoke', 'Thin smoke', 'Becoming smoke costs half as much', () => { run.rule.smoke = .5; }], ['skin', 'Ember skin', 'Anything that comes close to you burns', () => { run.rule.skin = (run.rule.skin || 0) + 1; }], ['feast', 'Feast', 'Each kill gives back life', () => { run.rule.feast = (run.rule.feast || 0) + 5; }], ['wind', 'Second wind', 'The next killing blow leaves you standing', () => { run.rule.wind = (run.rule.wind || 0) + 1; }]].filter(([k]) => !(k === 'smoke' && b.smoke) && (b[k] || 0) < 3).map(([k, name, text, go]) => ({ name, text, go: () => { b[k] = (b[k] || 0) + 1; go(); } }));
  const pick = (A, n) => { const o = []; A = [...A]; while (o.length < n && A.length) o.push(A.splice(R() * A.length | 0, 1)[0]); return o; }, c = pick(L, run.wave % 5 === 0 ? 1 : 2); for (const q of pick(X, 3 - c.length)) c.push(q);
  const box = $('p-body'); box.className = 'cards three'; box.replaceChildren(...c.map(q => { const e = el('div', 'can'); e.append(el('h3', '', q.name), el('p', '', q.text)); const bt = el('button', '', 'Take it'); bt.onclick = () => { q.go(); G.player.hp = Math.min(H.hpMax(), G.player.hp + H.hpMax() * .35); if (run.d.net) { run.meR = true; NET.send({ rd: 1 }); go2(); } else run.gap = 1.6; audio.boom(G.player.p, .5); audio.speak('kill', .3); H.play(); }; e.append(bt); return e; }));
  $('p-title').textContent = `Wave ${run.wave} is broken`; $('p-sub').textContent = run.d.net ? 'Take one each. The next wave waits for you both.' : 'Take one. It lasts until you fall.'; $('p-foot').replaceChildren(); H.panel();
}
function wave() {
  const n = ++run.wave, pl = G.player, all = run.rule.all; G.storm = Math.min(1, .3 + n * .07); const add = (k, g) => { const a = R() * 6.283, d = rr(26, 40); let x = pl.p.x + Math.cos(a) * d, z = pl.p.z + Math.sin(a) * d; for (let i = 0; i < 12 && (hAt(x, z) < .6 || Math.abs(x) > 820 || Math.abs(z) > 820); i++) { const q = R() * 6.283; x = pl.p.x + Math.cos(q) * d; z = pl.p.z + Math.sin(q) * d; } const f = spawn(k, x, z, [x, z], null, g); if (!f) return; f.hunt = true; f.st = 'chase'; f.cd = rr(1, 2.4); if (g) { f.hp = f.max = g.hp * (.3 + n * .035) * (G.coop ? 1.6 : 1); } else f.hp *= run.rule.foe * (1 + n * .035); P.pale(center(f), 9, 26, .1); };
  const boss = n % 5 === 0; H.say(boss ? GUARD[(n / 5 - 1) % 4].name : `Wave ${n}`, 2.4); audio.horn(); if (boss) add(GUARD[(n / 5 - 1) % 4].k, GUARD[(n / 5 - 1) % 4]);
  const k = Math.min(36, (4 + n * 1.7) * (G.coop ? 1.5 : 1)) * (boss ? .5 : 1); for (let i = 0; i < k; i++) { const r = R(); H.later(i * .12, () => { if (run) add(all || (n > 2 && r < Math.min(.2, .05 + n * .01) ? 'brute' : n > 3 && r < Math.min(.36, .1 + n * .018) ? 'seer' : r < .56 ? 'archer' : 'soldier')); }); } run.busy = 1.5 + k * .12; checkDeeds();
}
function guardian() { const i = run.wave++, pl = G.player; if (run.d.solo) { callDragon().f.hunt = true; H.say('Vaelgrim, the Unburied', 3); audio.horn(); H.later(2.5, () => audio.speak('dragon', 1, true)); run.busy = 1; return; } if (i > 3) return; const g = GUARD[i], a = H.look.yaw, x = pl.p.x - Math.sin(a) * 26, z = pl.p.z - Math.cos(a) * 26, c = Math.hypot(x - 90, z + 560) > 90 ? [90, -545] : [x, z], f = spawn(g.k, c[0], c[1], [90, -550], null, g); f.hunt = true; f.st = 'chase'; f.cd = 1.5; P.pale(center(f), 16, 80, .14); shock(center(f).clone(), 1.6); audio.roar(f.p); H.say(g.name, 3); run.busy = 1; }

export function stepTrial(dt) {
  if (!run || run.over > 1) return; const pl = G.player, d = run.d, was = run.t; run.t += dt; for (const l of run.lamps || []) l.o.rotation.y += dt;
  if (was < 0) { const n = Math.ceil(-run.t); if (n < run.last && n > 0 && n < 4) { run.last = n; H.say(String(n), .8); audio.thud(pl.p, .9); } if (run.t >= 0) { H.say(d.kind === 'race' ? 'Go' : 'Ruin it', 1); audio.boom(pl.p, .5); audio.horn(); } else { hud(); return; } }
  if (run.over) { run.over += dt * (run.fast ? 1 : .3); if (run.over > 1) finish(); hud(); return; }
  if (d.kind === 'race') race(dt, pl, d); else if (d.kind === 'duel') { } else if (d.kind === 'ruin') { if (run.t >= d.T) { run.over = .01; H.say('Time', 2.5); audio.horn(); } else if (d.T - run.t < 5.2 && Math.ceil(d.T - run.t) !== run.last) { run.last = Math.ceil(d.T - run.t); audio.thud(pl.p, .8); } }
  else if (G.coop && NET.guest) { skinBurn(dt, pl); } else { if (G.coop && pl.hp <= 0 && G.other && G.other.hp <= 0) { NET.send({ end: 1 }); netEnd(); return; } run.busy = Math.max(0, (run.busy || 0) - dt); if (run.gap > 0) { run.gap -= dt; if (run.gap <= 0) d.kind === 'night' ? wave() : guardian(); } else if (!run.busy && !foes.some(f => !f.dead)) { if (d.kind === 'four') { if (run.wave > (d.solo ? 0 : 3)) { run.over = .01; run.won = true; H.say(d.solo ? 'Bones again' : 'All four are broken', 3); } else { run.gap = 2.4; pl.hp = Math.min(H.hpMax(), pl.hp + H.hpMax() * .4); pl.wrath = H.wrMax(); } } else { count('wave', run.wave, true); run.busy = 99; H.later(1.4, () => { if (run && !run.over) { if (G.coop) { NET.send({ bo: run.wave }); run.farR = run.meR = false; if (pl.hp <= 0) pl.dead = .01; H.later(.8, () => { if (run && !run.over) boon(); }); } else if (pl.hp > 0) boon(); } }); } }
    skinBurn(dt, pl); }
  if (G.storm > .6 && !d.net && R() < dt * .12) { const a = R() * 6.28, r = rr(20, 90), q = v1.set(pl.p.x + Math.cos(a) * r, 0, pl.p.z + Math.sin(a) * r).clone(); q.y = Math.max(hAt(q.x, q.z), 0); strike(q); }
  hud();
}
function skinBurn(dt, pl) { if (run.rule.skin && pl.hp > 0) for (const f of foes) if (!f.dead && Math.hypot(f.p.x - pl.p.x, f.p.z - pl.p.z) < 5.5) { H.hurt(f, 22 * run.rule.skin * dt, 0, 0, 0); if (R() < dt * 20) P.fire(center(f), 1, 2); }  }
export function strike(q) { lightning(v2.set(q.x + rr(-30, 30), q.y + 170, q.z + rr(-30, 30)), q, .3, .4); G.world.blast(q, 5, 14, { dmg: 40, dig: .7, cr: 2.6, heat: 9 }); P.blast(q, 3, q.y); flash(v2.copy(q).setY(q.y + 8), 0xbfd8ff, 2600, 170, .35); audio.thunder(q); }
function race(dt, pl, d) {
  const T = run.t - run.bonus; if (run.vs) { const t = Math.max(0, run.t); if (run.rival) run.rival.at(t, ghostM[0]); if (run.mine) run.mine.at(t, ghostM[1]); for (const o of ghostM) if (o.visible) { o.material.uniforms.uK.value = .75 * smooth(2.5, 7, o.position.distanceTo(pl.p)); if (R() < dt * 26) P.put(o === ghostM[0] ? 4 : 0, v1.copy(o.position).setY(o.position.y + rr(.2, 1.7)), rr(-.4, .4), rr(0, .8), rr(-.4, .4), .9, .07, 0, 1, 0, 4); } }
  if ((run.recT -= dt) <= 0) { run.recT += .1; run.rec.push(Math.round(pl.p.x * 10), Math.round(pl.p.y * 10), Math.round(pl.p.z * 10), Math.round(wiz.yaw * 100)); }
  const o = gateM[run.gate], q = v1.copy(pl.p).setY(pl.p.y + 1.2).sub(o.position), n = v2.set(Math.sin(o.rotation.y), 0, Math.cos(o.rotation.y)), s = q.dot(n), lat = Math.sqrt(Math.max(0, q.lengthSq() - s * s)), ps = run.side; run.side = s; const near = Math.abs(s) < Math.max(1.4, Math.hypot(pl.v.x, pl.v.z) * dt + .6);
  if ((near || (ps != null && Math.sign(ps) !== Math.sign(s) && Math.abs(s) < 4)) && lat < 5.8) {
    run.splits.push(+T.toFixed(2)); run.side = null; pl.wrath = Math.min(H.wrMax(), pl.wrath + 24); P.ember(o.position, 11, 2, 50, .08); shock(o.position, .7, 1.6); audio.thud(pl.p, .8); audio.rise(.25); const v = run.vs?.split(run.gate); if (v != null) { const e = T - v; $('r-b').textContent = (e < 0 ? '−' : '+') + Math.abs(e).toFixed(2); $('r-b').className = e < 0 ? 'up' : 'dn'; }
    run.gate++; if (run.gate >= d.gates.length) { run.time = +T.toFixed(2); run.over = .01; run.fast = true; hide(); H.say(clock(run.time), 3); audio.boom(pl.p, 1); audio.horn(); G.shake = .6; } else light();
  }
}
function hud() { const d = run.d, a = $('r-a'), O = d.net && G.other; if (d.kind === 'duel') { a.textContent = `${run.me} : ${run.them}`; $('r-b').textContent = `You against ${NET.far}`; $('r-b').className = ''; return; } if (d.kind === 'race') a.textContent = clock(Math.max(0, run.time ?? run.t - run.bonus)); else if (d.kind === 'ruin') { a.textContent = clock(Math.max(0, d.T - Math.max(0, run.t))).slice(0, -1); $('r-b').textContent = Math.round(run.score).toLocaleString('en-US'); $('r-b').className = ''; } else if (d.kind === 'night') { a.textContent = `Wave ${Math.max(1, run.wave)}`; const n = foes.filter(f => !f.dead).length; $('r-b').textContent = n ? `${n} left` : ''; $('r-b').className = ''; } else { a.textContent = clock(run.t).slice(0, -1); $('r-b').textContent = d.solo ? '' : `${Math.max(0, run.wave - 1)} of 4 broken`; $('r-b').className = ''; } if (O && d.kind === 'ruin') $('r-b').textContent += `  against  ${O.score.toLocaleString('en-US')}`; if (O && d.kind === 'race') { $('r-b').className = ''; $('r-b').textContent = O.gate > run.gate ? `${NET.far} is ${O.gate - run.gate} ahead` : O.gate < run.gate ? `${run.gate - O.gate} ahead of ${NET.far}` : 'Neck and neck'; return; } if (d.kind === 'race' && !run.splits.length) $('r-b').textContent = run.mine ? 'against your best' : run.rival ? `against ${NAMES[medal(d, meta.best[key(d)]) + 1].toLowerCase()}` : ''; }
export function addScore(n) { if (run && run.d.kind === 'ruin' && run.t >= 0 && run.over < 1) { run.score += n; run.stones++; } }
export function runKill(f) { if (!run) return; run.kills++; const pl = G.player; if (run.rule.feast) pl.hp = Math.min(H.hpMax(), pl.hp + run.rule.feast); }
export function runDead() { if (!run || run.over) return; if (run.d.kind === 'duel') { G.player.dead = 9; NET.send({ lost: 1 }); duelPoint(false); return; } run.over = .01; run.fallen = true; }

function finish() {
  if (run.d.net) { finishTwo(); return; }
  const d = run.d, r = run; run.over = 2; let v = d.kind === 'race' ? r.time : d.kind === 'ruin' ? Math.round(r.score) : d.kind === 'night' ? (d.daily ? Math.max(0, r.wave - (r.fallen ? 1 : 0)) * 1000 + r.kills * 50 : r.wave) : r.won ? +r.t.toFixed(2) : null;
  const k = key(d), old = d.daily ? meta.best['s:' + d.id] : meta.best[k], better = v != null && (old == null || (unit(d) === 't:' ? v < old : v > old)), m0 = medal(d, bestOf(d)); let line = '';
  if (d.daily) { if (better) meta.best['s:' + d.id] = v; for (const q of Object.keys(meta.best)) if (q.startsWith('s:day-') && q < 's:day-' + dayKey(new Date(Date.now() - 12096e5))) delete meta.best[q]; const D = meta.daily; if (D.last !== d.day) { const y = new Date(d.day + 'T12:00'); y.setDate(y.getDate() - 1); D.streak = D.last === dayKey(y) ? D.streak + 1 : 1; D.last = d.day; D.top = Math.max(D.top || 0, D.streak); } line = `${D.streak} day${D.streak > 1 ? 's' : ''} running.`; }
  else if (better) { meta.best[k] = v; if (d.kind === 'race') { for (const q in meta.ghost) if (q !== k && Object.keys(meta.ghost).length > 5) delete meta.ghost[q]; meta.ghost[k] = { p: r.rec, s: r.splits }; } }
  const m = medal(d, v), m1 = medal(d, bestOf(d)); checkDeeds(); keep(); H.synced();
  const say = v == null ? (d.solo ? 'The dragon still flies.' : `${Math.max(0, r.wave - 1)} of 4 guardians broken before he fell.`) : d.daily ? `${v.toLocaleString('en-US')} points. ${line}` : d.kind === 'night' ? `He fell on wave ${v}, with ${r.kills} broken around him.` : d.kind === 'ruin' ? `${r.stones.toLocaleString('en-US')} stones torn loose.` : '';
  const next = v == null || d.daily || m1 > 2 ? '' : `${NAMES[m1 + 1]} ${unit(d) === 't:' ? 'needs' : 'starts at'} ${mark(d, m1)}.`, box = $('p-body'); box.className = 'result';
  const big = el('p', 'big', v == null ? 'Not this time' : d.daily ? v.toLocaleString('en-US') : show(d, v)), md = el('p', 'md m' + m, v == null || d.daily ? '' : m ? `${NAMES[m]} medal${m > m0 ? ', and it is new' : ''}` : 'No medal yet'); box.replaceChildren(big, md, el('p', '', [better && old != null ? `Your best yet. Before: ${d.daily ? old.toLocaleString('en-US') : show(d, old)}.` : better ? 'Your first mark on this one.' : old != null ? `Your best is ${d.daily ? old.toLocaleString('en-US') : show(d, old)}.` : '', say, next].filter(Boolean).join(' ')));
  const f = $('p-foot'), b = (t, fn, q) => { const e = el('button', q ? 'quiet' : '', t); e.onclick = fn; return e; }; f.replaceChildren(b('Again', () => begin(d)), b('Other trials', () => { quit(); openTrials(); }, 1), b('Back to the valley', () => { quit(); H.play(); }, 1)); $('p-title').textContent = d.name; $('p-sub').textContent = d.daily ? "Today's trial" : ''; if (better || m > m0) audio.speak('win', 1, true); else if (r.fallen) audio.speak('dead', .5); H.panel();
}
function finishTwo() { // the page after a game for two
  const d = run.d, r = run, o = G.other; run.over = 2; let big = '', say = ''; if (d.kind === 'duel') { big = r.won ? 'Victory' : 'Defeat'; say = `${r.me} : ${r.them} against ${NET.far}.`; if (r.won) count('duel'); } else if (d.kind === 'night') { big = 'Wave ' + r.wave; say = `You broke ${r.kills} between you.`; count('wave', r.wave, true); } else if (d.kind === 'ruin') { const a = Math.round(r.score), b = o?.score || 0; big = a >= b ? 'Victory' : 'Defeat'; say = `${a.toLocaleString('en-US')} against ${b.toLocaleString('en-US')}.`; } else { const first = !o || o.gate < d.gates.length; big = first ? 'First' : 'Second'; say = clock(r.time) + '.'; const k = 't:' + d.id; if (meta.best[k] == null || r.time < meta.best[k]) { meta.best[k] = r.time; meta.ghost[k] = { p: r.rec, s: r.splits }; say += ' Your best time yet.'; } }
  checkDeeds(); keep(); H.synced(); const box = $('p-body'); box.className = 'result'; box.replaceChildren(el('p', 'big', big), el('p', '', say)); $('p-title').textContent = d.name; $('p-sub').textContent = NET.host ? '' : `${NET.far} chooses what comes next.`; const f = $('p-foot'), b = (t, fn, q) => { const e = el('button', q ? 'quiet' : '', t); e.onclick = fn; return e; }; f.replaceChildren(...(NET.host ? [b('Again', () => NET.again(d.id)), b('Choose another', () => { quit(); toLobby(); }, 1)] : []), b('Leave', () => { quit(); NET.leave(); setTimeout(() => NET.lobby('You left the game.'), 90); }, 1)); if (r.won) audio.speak('duel', 1, true); H.panel();
}
export function quit() { if (!run) return; run = G.run = null; hide(); G.storm = null; G.other = null; G.coop = G.pvp = false; $('mate').hidden = true; document.body.classList.remove('run'); H.backToCampaign(); }
export const running = () => run;

// ---------- The trials page ----------
function buildPanel() { $('p-shut').onclick = () => { if (run) { if (run.over > 1) { if (run.d.net) return; quit(); H.play(); } return; } if (NET.on) NET.leave(); H.close(); }; }
export const canShut = () => !run || (run.over > 1 && !run.d.net);
export function openTrials() {
  $('p-title').textContent = 'Trials'; const box = $('p-body'); box.className = 'cards'; const n = stars(); $('p-sub').textContent = `${n} star${n === 1 ? '' : 's'}. Medals are worth one, two or three; each deed is worth one.`;
  const card = (d, cls) => { const e = el('div', cls || ''), b = bestOf(d), m = medal(d, d.daily ? meta.best['s:' + d.id] : b), q = d.daily ? meta.best['s:' + d.id] : b; const h = el('h3', '', d.name), i = el('i', '', d.daily ? '' : ''); if (!d.daily) for (let k = 1; k < 4; k++) i.append(el('b', 'c' + k + (m >= k ? ' on' : ''))); i.setAttribute('aria-label', d.daily ? '' : NAMES[m] || 'No medal'); const p = el('p', '', d.text), l = el('small', '', q == null ? (d.daily ? 'Same trial for everyone today' : `Bronze ${unit(d) === 't:' ? 'in' : 'at'} ${mark(d, 0)}`) : `Best ${d.daily ? q.toLocaleString('en-US') : show(d, q)}` + (!d.daily && m < 3 ? `. ${NAMES[m + 1]} ${mark(d, m)}` : '')), g = el('button', '', 'Begin'); g.onclick = () => begin(d); e.append(h, i, p, l, g); return e; };
  const dd = daily(), dc = card(dd, 'can wide'); dc.querySelector('h3').textContent = `Today: ${dd.name}`; if (meta.daily.streak && meta.daily.last >= dayKey(new Date(Date.now() - 864e5))) dc.querySelector('i').textContent = `${meta.daily.streak} day${meta.daily.streak > 1 ? 's' : ''} running`;
  box.replaceChildren(dc, ...TRIALS.map(d => card(d)));
  const f = $('p-foot'); f.replaceChildren(); const sk = el('div', 'skins'); sk.append(el('h3', '', 'Ember color')); for (const s of SKINS) { const ok = n >= s.need, b = el('button', 'sw' + (meta.skin === s.id ? ' on' : '')); b.style.setProperty('--s', s.css); b.append(el('span'), document.createTextNode(ok ? s.name : `${s.need} stars`)); b.setAttribute('aria-disabled', !ok); b.setAttribute('aria-pressed', meta.skin === s.id); b.onclick = () => { if (!ok) return; meta.skin = s.id; paint(); keep(); H.synced(); sk.querySelectorAll('.sw').forEach(q => { q.classList.toggle('on', q === b); q.setAttribute('aria-pressed', q === b); }); H.redraw(); }; sk.append(b); }
  const de = el('div', 'deeds'); de.append(el('h3', '', `Deeds: ${Object.keys(meta.deeds).length} of ${DEEDS.length}`)); const ul = el('ul'); for (const [id, name, text] of DEEDS) { const li = el('li', meta.deeds[id] ? 'on' : ''); li.append(el('b', '', name), el('span', '', text)); ul.append(li); } de.append(ul); f.append(sk, de); H.panel();
}
