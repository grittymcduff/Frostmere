// The spell book: spend souls to deepen each power.
import { G } from './core.js';
export const COST = [15, 35, 70];
export const PAGES = [
  ['bolt', 'Cinder bolts', ['Bolts hit nearly half again as hard', 'Throw two bolts at once', 'Wider bursts, and every sixth throw is a lance that rocks guardians']],
  ['beam', 'Blackfire beam', ['A third more damage for far less wrath', 'Twice the damage of the first beam', 'The ground erupts where it strikes, staggering what stands there']],
  ['q', 'Ruin wave', ['Reaches half again as far and hurls guardians back', 'A second wave follows the first', 'Heavy fire bursts up in a ring around you']],
  ['e', 'The Maw', ['Lasts longer and drags guardians into it', 'Its final blast hits far harder', 'It crawls toward wherever you look']],
  ['r', 'Stormcall', ['Twelve strikes instead of seven', 'Lightning leaps hard to a second target', 'Eighteen strikes, each far heavier']],
  ['f', 'Meteor', ['A much larger stone that staggers harder', 'Two shards fall beside it', 'Three great stones at once']],
  ['x', 'Cataclysm', ['Burns for seven seconds longer', 'Twice as much fire falls', 'True meteors fall among the rest']],
  ['life', 'Iron flesh', ['+40 life', '+40 more life', '+40 more life, and wounds close three times as fast']],
  ['wrath', 'Deep wrath', ['+25 wrath, returns nearly half again as fast', '+25 more wrath, faster still', '+25 more wrath, more than twice as fast as he began']]];
export const total = () => PAGES.reduce((a, [k]) => a + (G.up[k] || 0), 0);
export const tier = () => { const t = total(); return t >= 20 ? 3 : t >= 12 ? 2 : t >= 5 ? 1 : 0; };
const $ = id => document.getElementById(id);
export function drawBook(onBuy) {
  $('souls2').textContent = G.souls; $('rank').textContent = ['Embers barely lit. Five powers learned will make his runes burn brighter.', 'His runes burn. At twelve, a crown of embers.', 'He wears a crown of embers. At twenty, his shoulders catch fire.', 'Rebulock burns in full.'][tier()];
  const box = $('pages'); if (!box.children.length) for (const [k, name] of PAGES) { const d = document.createElement('div'), h = document.createElement('h3'), p = document.createElement('p'), pips = document.createElement('i'), b = document.createElement('button'); h.textContent = name; b.dataset.k = k; b.onclick = () => { const n = G.up[k] || 0; if (n > 2 || G.souls < COST[n]) return; G.souls -= COST[n]; G.up[k] = n + 1; onBuy(k); drawBook(onBuy); }; d.append(h, pips, p, b); box.append(d); }
  PAGES.forEach(([k, , T], i) => { const n = G.up[k] || 0, d = box.children[i], b = d.querySelector('button'); d.querySelector('i').textContent = '◆'.repeat(n) + '◇'.repeat(3 - n); d.querySelector('p').textContent = n > 2 ? T[2] : T[n]; b.textContent = n > 2 ? 'Mastered' : `${COST[n]} souls`; const can = n < 3 && G.souls >= COST[n]; b.setAttribute('aria-disabled', !can); d.className = n > 2 ? 'full' : can ? 'can' : ''; });
}
