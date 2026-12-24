// Touch screen and game controller input. main.js reads "ctl" beside the keyboard and mouse.
import { G, clamp } from './core.js';
export const ctl = { dev: 'kb', mx: 0, mz: 0, bolt: false, beam: false, jump: false, smoke: false };
const $ = id => document.getElementById(id); let api, stickId = null, sx = 0, sy = 0; const looks = new Map();
export function setDevice(d) { ctl.dev = d; document.body.dataset.dev = d; }
const clear = () => { ctl.mx = ctl.mz = 0; ctl.bolt = ctl.beam = ctl.jump = ctl.smoke = false; stickId = null; looks.clear(); $('stick').classList.remove('on'); document.querySelectorAll('#tb .on').forEach(e => e.classList.remove('on')); };
ctl.clear = clear;

export function initControls(a) { // a: { playing, look(dx,dy), cast(k), pause, start }
  api = a; const gl = $('gl'), R = 62; let lastTouch = -9999; ctl.touching = () => performance.now() - lastTouch < 900;
  if (matchMedia('(hover:none) and (pointer:coarse)').matches || (navigator.maxTouchPoints > 1 && matchMedia('(pointer:coarse)').matches)) setDevice('touch'); else setDevice('kb');
  addEventListener('pointerdown', e => { if (e.pointerType === 'touch') { lastTouch = performance.now(); if (ctl.dev !== 'touch') setDevice('touch'); } }, true); addEventListener('keydown', () => { if (ctl.dev !== 'kb') setDevice('kb'); }); addEventListener('mousemove', e => { if (ctl.dev !== 'kb' && !ctl.touching() && Math.abs(e.movementX) + Math.abs(e.movementY) > 3) setDevice('kb'); });
  // Left side of the screen: a stick appears under the thumb. Right side: drag to look.
  gl.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch' || !api.playing()) return; e.preventDefault(); try { gl.setPointerCapture(e.pointerId); } catch { } if (e.clientX < innerWidth * .42 && stickId === null) { stickId = e.pointerId; sx = e.clientX; sy = e.clientY; const s = $('stick'); s.style.left = sx + 'px'; s.style.top = sy + 'px'; s.classList.add('on'); knob(0, 0); } else looks.set(e.pointerId, [e.clientX, e.clientY]); });
  const knob = (x, y) => { $('knob').style.transform = `translate(${x}px,${y}px)`; };
  const move = e => { if (e.pointerId === stickId) { let x = e.clientX - sx, y = e.clientY - sy; const l = Math.hypot(x, y); if (l > R) { x *= R / l; y *= R / l; } knob(x, y); const k = Math.min(l / R, 1), m = k < .14 ? 0 : (k - .14) / .86; ctl.mx = l ? x / Math.min(l, R) * m : 0; ctl.mz = l ? -y / Math.min(l, R) * m : 0; } const q = looks.get(e.pointerId); if (q) { api.look((e.clientX - q[0]) * .0048, (e.clientY - q[1]) * .0042); q[0] = e.clientX; q[1] = e.clientY; } };
  const up = e => { if (e.pointerId === stickId) { stickId = null; ctl.mx = ctl.mz = 0; $('stick').classList.remove('on'); } looks.delete(e.pointerId); };
  addEventListener('pointermove', e => { if (e.pointerType === 'touch') move(e); }); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  // Hold buttons: you can keep dragging from one to aim while it fires
  for (const k of ['bolt', 'beam', 'jump', 'smoke']) { const b = $('t-' + k), off = e => { ctl[k] = false; b.classList.remove('on'); looks.delete(e.pointerId); }; b.addEventListener('pointerdown', e => { if (!api.playing()) return; e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch { } ctl[k] = true; b.classList.add('on'); looks.set(e.pointerId, [e.clientX, e.clientY]); }); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('lostpointercapture', off); }
  for (const k of ['q', 'e', 'r', 'f', 'x']) $('s-' + k).addEventListener('pointerdown', e => { if (api.playing()) { e.preventDefault(); api.cast(k); } });
  $('t-pause').addEventListener('click', () => api.pause());
  for (const n of [gl, $('hud')]) n.addEventListener('touchstart', e => { if (api.playing() && !e.target.closest('#t-pause,#t-book')) e.preventDefault(); }, { passive: false }); document.addEventListener('gesturestart', e => e.preventDefault());
}

// ---------- Controller (Xbox, PlayStation or any standard pad) ----------
let navWas = '', was = [], shakeWas = 0, padOn = false, blocked = false; const dead = (x, y) => { const l = Math.hypot(x, y); if (l < .16) return [0, 0, 0]; const m = Math.min(1, (l - .16) / .8); return [x / l * m, y / l * m, m]; };
const CAST = { 5: 'q', 2: 'e', 3: 'r', 1: 'f', 12: 'x' }; // RB, X, Y, B, d-pad up
export function pollPad(dt) {
  if (blocked) return; let p = null; try { for (const q of navigator.getGamepads?.() || []) if (q && q.connected && (!p || q.timestamp > p.timestamp)) p = q; } catch { blocked = true; return; }
  if (!p) { if (padOn) { padOn = false; clear(); was = []; if (ctl.dev === 'pad') { setDevice('kb'); api.pause(); } } return; }
  const b = p.buttons.map(q => q.pressed || q.value > .35), hit = i => b[i] && !was[i], [lx, ly] = dead(p.axes[0] || 0, p.axes[1] || 0), [rx, ry, rm] = dead(p.axes[2] || 0, p.axes[3] || 0);
  if (ctl.dev !== 'pad' && (b.some(q => q) || lx || ly || rx || ry)) { clear(); setDevice('pad'); } padOn = true;
  if (ctl.dev === 'pad') {
    if (api.inBook()) { const ax = Math.abs(lx) > Math.abs(ly) ? (lx > .5 ? 'r' : lx < -.5 ? 'l' : '') : (ly > .5 ? 'd' : ly < -.5 ? 'u' : ''); if (ax && ax !== navWas) api.nav(ax); navWas = ax; for (const [i, d] of [[12, 'u'], [13, 'd'], [14, 'l'], [15, 'r']]) if (hit(i)) api.nav(d); if (hit(0)) api.ok(); if (hit(1) || hit(8) || hit(9)) api.shut(); }
    else if (!api.playing()) { if (hit(0) || hit(9)) { was = b; api.start(); return; } if (hit(3)) { was = b; api.trials(); return; } }
    else { ctl.mx = lx; ctl.mz = -ly; ctl.bolt = b[7]; ctl.beam = b[6]; ctl.jump = b[0]; ctl.smoke = b[4]; const k = (.35 + .65 * rm) * dt * 3.1; api.look(rx * k, ry * k * .72); for (const i in CAST) if (hit(+i)) api.cast(CAST[i]); if (hit(9)) { clear(); api.pause(); } if (hit(8)) { was = b; clear(); api.book(); return; } if (hit(13)) api.mute(); }
    if (G.shake > .3 && G.shake > shakeWas + .12) { const s = clamp(G.shake * .6); try { p.vibrationActuator?.playEffect?.('dual-rumble', { duration: 120 + s * 380, strongMagnitude: s, weakMagnitude: s * .6 })?.catch?.(() => { }); } catch { } }
  }
  shakeWas = G.shake; was = b;
}
