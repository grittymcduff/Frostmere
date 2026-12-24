// Progress: kept in this browser straight away, and in the page's private store so it follows the player to another device.
import { G, clamp } from './core.js';
import { slim, mergeMeta } from './meta.js';
const KEY = 'cs-save-1'; let doc = null, ready = false, busy = false, cloudT = -99, next = null, localData = null;
export const save = { data: null, newer: null, collect: null, off: false };
const ok = s => s && typeof s === 'object' && s.v === 1 && Array.isArray(s.beacons) && s.up && typeof s.up === 'object';
try { const s = JSON.parse(localStorage.getItem(KEY)); if (ok(s)) save.data = localData = s; } catch { }
export async function linkCloud(onFound, started) { // answers late or never; the game never waits for it
  try {
    const c = window.claude; if (!c?.use) return; const [db, user] = await Promise.all([c.use('db'), c.use('user')]); if (!db || !user) return; const id = await user.id(); if (!id) return; const d = db.doc('data/users/' + id + '/cindershade'), snap = await d.get(); if (!snap.exists && snap.metadata?.fromCache) return; doc = d;
    if (snap.exists) { try { mergeMeta(JSON.parse(snap.data().meta)); } catch { } let s = null; try { s = JSON.parse(snap.data().json); } catch { } if (ok(s) && s.t > (save.data?.t || 0) + 2000) { if (!started()) { save.data = s; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { } } else { save.newer = s; } onFound(s); } }
    ready = !save.newer;
  } catch { }
}
export function store(force) {
  if (save.off || !save.collect) return; const s = save.collect(); save.data = s; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { }
  if (!ready || !doc) return; next = s; const now = performance.now() / 1000; if (busy || (!force && now - cloudT < 25)) return; busy = true; cloudT = now; const w = next; next = null; doc.set({ json: JSON.stringify(w), t: w.t, meta: JSON.stringify(slim()) }).catch(() => { }).finally(() => { busy = false; });
}
export function takeNewer() { try { localStorage.setItem(KEY, JSON.stringify(save.newer)); } catch { } save.off = true; location.reload(); }
export async function wipe() { save.off = true; try { localStorage.removeItem(KEY); } catch { } try { if (doc && ready) await Promise.race([doc.set({ json: 'null', t: 0, meta: JSON.stringify(slim()) }), new Promise(r => setTimeout(r, 4000))]); } catch { } location.reload(); }

export function syncMeta() { if (!ready || !doc) return; doc.set({ json: JSON.stringify(save.data), t: save.data?.t || 0, meta: JSON.stringify(slim()) }).catch(() => { }); }
