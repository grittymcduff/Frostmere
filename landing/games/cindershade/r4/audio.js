// Sound: heavy pre-rendered hits, looping beds, and Rebulock's voice. The recordings are in sounds.js.
import { G, clamp, rr, R, damp } from './core.js';
const VOX = { wake: 1, q: 3, e: 3, r: 2, f: 3, x: 2, beam: 2, ruin: 2, low: 1, dead: 1, kill: 1, boss: 1, win: 1, idle: 2, dragon: 2, storm: 1, night: 1, duel: 1 };
const FX = 'boomS0 boomS1 boomS2 boomM0 boomM1 boomM2 boomL0 boomL1 thunder0 thunder1 thunder2 thud0 thud1 thud2 crumble0 crumble1 crumble2 iron0 iron1 iron2 iron3 bolt0 bolt1 bolt2 swing charge fall ghost soul roar hurt foot drum horn shriek breath flap L_beam L_maw L_wind L_drone L_rain'.split(' ');
const names = [...FX, ...Object.entries(VOX).flatMap(([k, n]) => Array.from({ length: n }, (_, i) => `v_${k}${i + 1}`))], raw = {}, buf = {};
let c, master, fx, bed, vox, duck = 0, muted = false, live = 0, loops = null, last = {}, drumT = 0, beat = 0, vEnd = 0, vLast = {}, fightWas = 0, idleT = 45;
const pack = import('./sounds.js').then(m => m.SOUNDS).catch(() => ({}));
for (const n of names) raw[n] = pack.then(S => { if (!S[n]) return null; const b = atob(S[n]), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; });
const lim = (k, s) => { const t = c.currentTime; if (last[k] !== undefined && t - last[k] < s) return false; last[k] = t; return true; };
const at = p => { if (!p || !G.player) return { v: 1, pan: 0, d: 0 }; const dx = p.x - G.player.p.x, dz = p.z - G.player.p.z, d = Math.hypot(dx, dz), y = G.yaw || 0; return { v: 1 / (1 + d * .016), pan: clamp((dx * Math.cos(y) - dz * Math.sin(y)) / (d + 9), -.75, .75), d }; };
function play(n, vol = 1, o = {}) {
  const b = buf[n]; if (!c || !b || c.state !== 'running' || (live > 30 && vol < .5)) return null; const s = c.createBufferSource(); s.buffer = b; s.playbackRate.value = (o.rate || 1) * (o.exact ? 1 : rr(.9, 1.06)); const g = c.createGain(); g.gain.value = vol; let h = s;
  if (o.d > 25) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.max(420, 9000 * Math.exp(-o.d * .011)); h.connect(f); h = f; } if (o.pan) { const p = c.createStereoPanner(); p.pan.value = o.pan; h.connect(p); h = p; }
  h.connect(g).connect(o.bus || fx); live++; s.onended = () => { live--; g.disconnect(); }; s.start(c.currentTime + (o.wait || 0)); return s;
}
const hit = (n, k, p, vol, o = {}) => { const a = at(p); return play(n + (k ? R() * k | 0 : ''), vol * a.v, { pan: a.pan, d: a.d, wait: Math.min(a.d / 340, 1.1), ...o }); };
export const audio = {
  start() {
    if (c) { c.resume(); return; } try { c = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); } catch { return; } c.resume?.();
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.knee.value = 8; comp.attack.value = .012; comp.release.value = .18; // slow enough to let the first slam through
    const sat = c.createWaveShaper(), cv = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const x = i / 1024 - 1; cv[i] = Math.tanh(x * 1.7) / Math.tanh(1.7); } sat.curve = cv; master = c.createGain(); master.gain.value = muted ? 0 : .95; comp.connect(sat).connect(master).connect(c.destination);
    fx = c.createGain(); fx.gain.value = .85; fx.connect(comp); bed = c.createGain(); bed.gain.value = .8; bed.connect(comp); vox = c.createGain(); vox.gain.value = 1.15; vox.connect(comp);
    for (const n of names) raw[n].then(a => a && c.decodeAudioData(a, b => { buf[n] = b; if (n[0] === 'L') this.loop(n); if (n === 'v_wake1') setTimeout(() => this.speak('wake', 1), 1400); }, () => { }));
  },
  loop(n) { loops = loops || {}; const s = c.createBufferSource(), g = c.createGain(), d = buf[n].duration; s.buffer = buf[n]; s.loop = true; s.loopStart = d * .25; s.loopEnd = d * .25 + { L_beam: 4, L_maw: 4, L_wind: 8, L_drone: 16, L_rain: 8 }[n]; g.gain.value = 0; s.connect(g).connect(n === 'L_wind' || n === 'L_drone' || n === 'L_rain' ? bed : fx); s.start(0, s.loopStart); loops[n] = { s, g }; },
  // Rebulock mutters. chance is 0..1; he never talks over himself.
  speak(k, chance = 1, force = false) { if (!c || R() > chance || (c.currentTime < vEnd && !force)) return false; let i = 1 + (R() * VOX[k] | 0); if (VOX[k] > 1 && i === vLast[k]) i = i % VOX[k] + 1; const s = play(`v_${k}${i}`, 1, { bus: vox, exact: true }); if (!s) return false; vLast[k] = i; vEnd = c.currentTime + s.buffer.duration + .7; duck = Math.max(duck, .3); idleT = rr(40, 75); return true; },
  mute() { muted = !muted; if (master) master.gain.value = muted ? 0 : .95; return muted; }, suspend() { c?.suspend(); }, resume() { c?.resume(); },
  boom(p, s = 1) { if (!c) return; const t = s < .45 ? 'boomS' : s < 1.05 ? 'boomM' : 'boomL'; if (!lim(t, .06)) return; hit(t, t === 'boomL' ? 2 : 3, p, s < .45 ? .62 : s < 1.05 ? .95 : 1.25, { rate: s < .45 ? 1 : .94 }); if (s > .9) { hit('crumble', 3, p, .5, { wait: .45 }); const a = at(p); duck = Math.max(duck, .75 * a.v); } },
  thud(p, s = .5) { if (c && lim('t', .07)) hit('thud', 3, p, Math.min(1.1, .35 + s * .6), { rate: s > 1 ? .72 : 1 }); }, crumble(p) { if (c && lim('c', .22)) hit('crumble', 3, p, .75); },
  boltAt(p) { if (c) hit('bolt', 3, p, .6); }, bolt() { if (c) play('bolt' + (R() * 3 | 0), .6); }, thunder(p) { if (!c) return; hit('thunder', 3, p, 1.1); duck = Math.max(duck, .5); },
  clank(p) { if (c && lim('k', .07)) hit('iron', 4, p, .55); }, swing(p) { if (c && lim('w', .05)) hit('swing', 0, p, .5); }, pale(p) { if (c && lim('p', .3)) hit('ghost', 0, p, .4, { rate: rr(.7, 1) }); },
  roar(p) { if (c && lim('r', .9)) hit('roar', 0, p, 1.15, { rate: .85 }); }, rise(d = 1) { if (c) play('charge', .6, { rate: 1.25 / d, exact: true }); }, fall() { if (c) play('fall', .95, { rate: 1.1, exact: true }); }, horn() { if (c && lim('h', 20)) play('horn', .5, { exact: true }); },
  shriek(p) { if (c && lim('sh', 1.5)) { hit('shriek', 0, p, 1.25); duck = Math.max(duck, .4); } }, breath(p) { if (c && lim('br', .8)) hit('breath', 0, p, 1.2); }, flap(p) { if (c && lim('fl', .2)) hit('flap', 0, p, 1.1); },
  hurt() { if (c && lim('u', .1)) play('hurt', .8); }, soul() { if (c && lim('s', .12)) play('soul', .3); }, foot() { if (c) play('foot', .22); },
  update(dt, st) {
    if (!c || c.state !== 'running') return; const t = c.currentTime, set = (n, v, k = .08, r) => { const l = loops?.[n]; if (!l) return; l.g.gain.setTargetAtTime(v, t, k); if (r) l.s.playbackRate.setTargetAtTime(r, t, .1); }; duck = damp(duck, 0, 1.6, dt); bed.gain.setTargetAtTime(.8 * (1 - duck), t, .03);
    set('L_wind', .3 + st.speed * .022, .3, .8 + st.speed * .016); set('L_beam', st.beam * .72, .03, .92 + .06 * Math.sin(t * 7)); set('L_maw', Math.min(1, st.hole) * .95, .06, .8 + st.hole * .25); set('L_drone', .42 + st.fight * .4, 1); set('L_rain', (G.wet || 0) * .55, .4);
    if (st.fight > .45 && fightWas <= .45) this.horn(); fightWas = st.fight > .45 ? 1 : st.fight < .1 ? 0 : fightWas; drumT -= dt; if (st.fight > .3 && drumT <= 0) { drumT = .31; const b = beat++ % 16; const v = { 0: 1, 3: .5, 6: .75, 8: .9, 11: .5, 12: .6, 14: .8, 15: .5 }[b]; if (v) play('drum', v * (.35 + st.fight * .35), { bus: bed, rate: b % 8 ? 1.12 : .92, exact: true }); }
    if (st.fight < .1 && (idleT -= dt) < 0) { idleT = rr(45, 80); this.speak('idle'); }
  }
};
G.audio = audio;
