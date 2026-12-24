// Records, medals, deeds and ember colours. These live apart from the campaign, so "Start over" never erases them.
import { G, U, THREE } from './core.js';
const KEY = 'cs-meta-1', blank = () => ({ v: 1, best: {}, ghost: {}, daily: { last: '', streak: 0, top: 0 }, deeds: {}, n: {}, skin: 'ember' });
export let meta = blank(); try { const m = JSON.parse(localStorage.getItem(KEY)); if (m && m.v === 1) meta = { ...blank(), ...m }; } catch { }
export function keep() { try { localStorage.setItem(KEY, JSON.stringify(meta)); } catch { } }
export const slim = () => { const { ghost, ...m } = meta; return m; };
export function mergeMeta(o) { // from the player's other device: the better of the two always wins
  if (!o || o.v !== 1) return; for (const k in o.best || {}) { const a = meta.best[k], b = o.best[k]; if (!Number.isFinite(b)) continue; if (a == null || (k.startsWith('t:') ? b < a : b > a)) { meta.best[k] = b; delete meta.ghost[k]; } }
  for (const k in o.deeds || {}) meta.deeds[k] = 1; for (const k in o.n || {}) meta.n[k] = Math.max(meta.n[k] || 0, +o.n[k] || 0); if (o.daily && o.daily.last > meta.daily.last) meta.daily = { ...o.daily, top: Math.max(o.daily.top || 0, meta.daily.top || 0) }; if (meta.skin === 'ember' && o.skin) meta.skin = o.skin; keep(); paint();
}

// ---------- Deeds: things worth bragging about ----------
export const DEEDS = [
  ['first', 'First blood', 'Break one suit of armor', m => m.n.foes >= 1], ['hundred', 'Scrap heap', 'Break 250 of the Legion', m => m.n.foes >= 250], ['thousand', 'No Legion left', 'Break 1,500 of the Legion', m => m.n.foes >= 1500],
  ['crit', 'Between the eyes', 'Land 50 head shots', m => m.n.crit >= 50], ['dodge', 'Not even close', 'Make 25 perfect dodges', m => m.n.dodge >= 25], ['air', 'Skeet', 'Finish 30 enemies while they are in the air', m => m.n.air >= 30],
  ['stones', 'Demolition', 'Knock loose 10,000 stones', m => m.n.stones >= 10000], ['trees', 'Clear cut', 'Bring down 1,500 trees', m => m.n.trees >= 1500], ['chain', 'Ruinous', 'Reach a chain of 600', m => m.n.chain >= 600], ['chain2', 'The name they fear', 'Reach a chain of 2,000', m => m.n.chain >= 2000],
  ['one', 'One stone, many birds', 'Break 8 enemies with a single blow', m => m.n.multi >= 8], ['guard', 'Four locks broken', 'Beat every guardian', m => m.n.guards >= 4], ['king', 'Kingless', 'Bring down the Colossus', m => m.n.king >= 1], ['dragon', 'Bones to dust', 'Bring down the dragon', m => m.n.dragon >= 1],
  ['night', 'Dawn never comes', 'Reach wave 10 of The Long Night', m => m.n.wave >= 10], ['daily', 'Creature of habit', 'Finish the daily trial 5 days running', m => m.daily.top >= 5], ['duel', 'Two is one too many', 'Win a duel', m => m.n.duel >= 1]];
export const DEED_NOW = []; // newly earned, waiting to be announced
export function count(k, v = 1, max = false) { const n = meta.n[k] || 0; meta.n[k] = max ? Math.max(n, v) : n + v; }
export function checkDeeds() { let any = false; for (const [id, name, , f] of DEEDS) if (!meta.deeds[id] && f(meta)) { meta.deeds[id] = 1; DEED_NOW.push(name); any = true; } if (any) keep(); return any; }

// ---------- Ember colours ----------
// a = the deep colour, b = the hot colour, l = the colour of the light he throws
export const SKINS = [
  { id: 'ember', name: 'Ember', need: 0, a: [1, .06, .01], b: [1, .55, .15], l: 0xff6a1c, css: '#ff7a26' }, { id: 'blood', name: 'Blood', need: 3, a: [.9, 0, .02], b: [1.15, .3, .26], l: 0xff1a1a, css: '#e01b24' },
  { id: 'grave', name: 'Grave green', need: 7, a: [.03, .55, .08], b: [.62, 1.15, .32], l: 0x46ff5a, css: '#4ddb55' }, { id: 'violet', name: 'Violet', need: 12, a: [.34, .02, .95], b: [1, .5, 1.25], l: 0x9a3cff, css: '#9b4dff' },
  { id: 'gold', name: 'Molten gold', need: 18, a: [.95, .42, .02], b: [1.2, 1.02, .5], l: 0xffc040, css: '#ffc83d' }, { id: 'void', name: 'Void rose', need: 24, a: [.95, 0, .42], b: [1.2, .62, 1.05], l: 0xff2f9a, css: '#ff3d9e' }];
export function paint(id = meta.skin) { const s = SKINS.find(q => q.id === id) || SKINS[0]; U.uEa.value.set(...s.a); U.uEb.value.set(...s.b); U.uEm.value = s.id === 'ember' ? 0 : 1; G.light = s.l; G.skin = s.id; }
const TC = new THREE.Color(), TS = new THREE.Color();
export function paint2(id) { const s = SKINS.find(q => q.id === id) || SKINS[0]; U.uFa.value.set(...s.a); U.uFb.value.set(...s.b); U.uFm.value = s.id === 'ember' ? 0 : 1; G.light2 = s.l; }
export function tint(hex) { const o = G.who; if (!(o ? U.uFm : U.uEm).value) return hex; TC.set(hex); if (TC.b > TC.r) return hex; return TS.set(o ? G.light2 : G.light).lerp(TC.set(0xffffff), Math.min(.35, TC.g * .5)).getHex(); } // cold lights stay cold
