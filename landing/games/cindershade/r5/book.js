// The spell book: spend souls to deepen each power.
import { G } from './core.js';
export const COST = [15, 35, 70];
export const PAGES = [
  ['bolt', 'Cinder bolts', ['Bolts hit a third harder', 'Throw two bolts at once', 'Each bolt bursts far wider']],
  ['beam', 'Blackfire beam', ['Burns through less wrath', 'A thicker, crueller beam', 'The ground erupts where it strikes']],
  ['q', 'Ruin wave', ['Reaches further, throws harder', 'A second wave follows the first', 'Fire bursts up in a ring around you']],
  ['e', 'The Maw', ['Lasts longer, pulls from further off', 'Its final blast grows by half', 'It crawls toward wherever you look']],
  ['r', 'Stormcall', ['Eleven strikes instead of seven', 'Lightning leaps to a second target', 'Sixteen strikes, each one heavier']],
  ['f', 'Meteor', ['A larger stone, a deeper crater', 'Two shards fall beside it', 'Three great stones at once']],
  ['x', 'Cataclysm', ['The sky burns for longer', 'The rain of fire thickens', 'True meteors fall among the rest']],
  ['life', 'Iron flesh', ['+30 life', '+30 more life', '+30 more life, and wounds close faster']],
  ['wrath', 'Deep wrath', ['+20 wrath, returns faster', '+20 more wrath, faster still', '+20 more wrath, faster still']]];
export const total = () => PAGES.reduce((a, [k]) => a + (G.up[k] || 0), 0);
export const tier = () => { const t = total(); return t >= 20 ? 3 : t >= 12 ? 2 : t >= 5 ? 1 : 0; };
const $ = id => document.getElementById(id);
export function drawBook(onBuy) {
  $('souls2').textContent = G.souls; $('rank').textContent = ['Embers barely lit. Five powers learned will make his runes burn brighter.', 'His runes burn. At twelve, a crown of embers.', 'He wears a crown of embers. At twenty, his shoulders catch fire.', 'Rebulock burns in full.'][tier()];
  const box = $('pages'); if (!box.children.length) for (const [k, name] of PAGES) { const d = document.createElement('div'), h = document.createElement('h3'), p = document.createElement('p'), pips = document.createElement('i'), b = document.createElement('button'); h.textContent = name; b.dataset.k = k; b.onclick = () => { const n = G.up[k] || 0; if (n > 2 || G.souls < COST[n]) return; G.souls -= COST[n]; G.up[k] = n + 1; onBuy(k); drawBook(onBuy); }; d.append(h, pips, p, b); box.append(d); }
  PAGES.forEach(([k, , T], i) => { const n = G.up[k] || 0, d = box.children[i], b = d.querySelector('button'); d.querySelector('i').textContent = '◆'.repeat(n) + '◇'.repeat(3 - n); d.querySelector('p').textContent = n > 2 ? T[2] : T[n]; b.textContent = n > 2 ? 'Mastered' : `${COST[n]} souls`; const can = n < 3 && G.souls >= COST[n]; b.setAttribute('aria-disabled', !can); d.className = n > 2 ? 'full' : can ? 'can' : ''; });
}
