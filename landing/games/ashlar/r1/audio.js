// Every sound is made here from tones and noise; there are no recordings.
export function makeAudio() {
  let ac = null, out, wet, on = true; const loops = {}; let next = 0, chord = 0, level = 0, want = 0, birdT = 0;
  const N = (type, f, t, d, v, dest = out, end = f) => { if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (end !== f) o.frequency.exponentialRampToValueAtTime(end, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + Math.min(.02, d * .2)); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g); g.connect(dest); o.start(t); o.stop(t + d + .05); };
  let noiseBuf; const burst = (t, d, v, f, q = 1, type = 'bandpass') => { if (!ac) return; const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(b); b.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + d); };
  const loop = (name, f, q, type) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b); b.connect(g); g.connect(out); s.start(0, Math.random() * 2); loops[name] = { g, b }; };
  const CH = [[146.8, 220, 293.7, 349.2, 440], [116.5, 233.1, 293.7, 349.2, 466.2], [174.6, 261.6, 349.2, 440, 523.3], [130.8, 196, 329.6, 392, 523.3], [98, 196, 293.7, 392, 466.2], [146.8, 220, 293.7, 440, 587.3]], LINE = [[4, 3, 2, 3], [4, 2, 3, 4], [3, 4, 2, 4], [2, 3, 4, 3], [4, 3, 2, 1], [2, 3, 4, 4]];
  const strings = (f, t, d, v) => { for (const k of [-4, 3]) { const o = ac.createOscillator(), l = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = k; l.type = 'lowpass'; l.frequency.setValueAtTime(420, t); l.frequency.linearRampToValueAtTime(700 + 1700 * level, t + d * .5); l.frequency.linearRampToValueAtTime(420, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + d * .35); g.gain.linearRampToValueAtTime(0, t + d * 1.12); o.connect(l); l.connect(g); g.connect(wet); g.connect(out); o.start(t); o.stop(t + d * 1.2); } };
  return {
    get on() { return on; },
    start() { if (ac) { ac.resume?.(); return; } try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
      const comp = ac.createDynamicsCompressor(); out = ac.createGain(); out.gain.value = on ? .8 : 0; out.connect(comp); comp.connect(ac.destination);
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const ir = ac.createBuffer(2, ac.sampleRate * 3.2, ac.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 2.6); } wet = ac.createConvolver(); wet.buffer = ir; const wg = ac.createGain(); wg.gain.value = .5; wet.connect(wg); wg.connect(out);
      loop('wind', 420, .5, 'lowpass'); loop('high', 1500, .8, 'bandpass'); loop('water', 900, .4, 'bandpass'); loop('fire', 240, .6, 'lowpass'); loop('town', 520, 1.2, 'bandpass'); loop('rain', 2600, .3, 'bandpass'); loop('drip', 700, .3, 'lowpass'); },
    toggle() { on = !on; if (ac) out.gain.setTargetAtTime(on ? .8 : 0, ac.currentTime, .1); return on; },
    music(v) { want = v; },
    // place: { wind, water, fire, town, birds } each 0..1
    update(t, dt, p) { if (!ac || ac.state !== 'running') return; const now = ac.currentTime, set = (n, v) => loops[n].g.gain.setTargetAtTime(v, now, .6);
      set('wind', (.05 + .13 * p.wind) * (.75 + .25 * Math.sin(t * .37) * Math.sin(t * .13 + 1))); set('high', .02 * p.wind * p.wind * (.6 + .4 * Math.sin(t * .6))); loops.wind.b.frequency.setTargetAtTime(300 + 260 * p.wind + 120 * Math.sin(t * .29), now, .8);
      set('rain', .11 * (p.rain || 0)); set('drip', .07 * (p.rain || 0)); set('water', .16 * p.water); set('fire', .10 * p.fire); set('town', .028 * p.town * (.7 + .3 * Math.sin(t * 1.7) * Math.sin(t * .9)));
      if (p.fire > .1 && Math.random() < dt * 7) burst(now, .03 + Math.random() * .04, .12 * p.fire, 1200 + Math.random() * 2600, 2);
      if (p.town > .2 && Math.random() < dt * 1.1) burst(now, .05, .05 * p.town, 2600, 9);
      if ((p.night || 0) > .5 && !(p.rain > .3) && Math.random() < dt * 1.6) for (let i = 0; i < 3; i++) N('sine', 4300 + Math.random() * 200, now + i * .06, .04, .010, wet); // crickets
      if (t > birdT && p.birds > .1) { birdT = t + 1.2 + Math.random() * 4 / p.birds; const f = 2300 + Math.random() * 1700, n = 2 + (Math.random() * 4 | 0); for (let i = 0; i < n; i++) N('sine', f * (1 + (i % 2) * .16), now + i * .11, .09, .022 * p.birds, wet, f * 1.2); }
      level += (want - level) * Math.min(1, dt * .35);
      if (level > .03 && now > next - .2) { const c = CH[chord % 6], l = LINE[chord % 6], T = Math.max(now, next) + .05, D = 5.4; chord++; next = T + D; strings(c[0] / 2, T, D, .035 * level); strings(c[1], T, D, .022 * level); strings(c[2], T, D, .018 * level); if (level > .5) { strings(c[3], T, D, .016 * level); strings(c[0] / 4, T, D, .05 * level); }
        for (let i = 0; i < 8; i++) if (i % 2 === 0 || level > .35) N('triangle', c[[0, 2, 3, 4, 3, 2, 4, 3][i]] * 2, T + i * D / 8, 1.5, .022 * level, wet); if (level > .6) l.forEach((k, i) => strings(c[k] * 2, T + i * D / 4, D / 4, .012 * level)); } },
    step(kind) { if (!ac) return; const t = ac.currentTime; if (kind === 'wood') { burst(t, .07, .10, 260, 1.5); N('sine', 120, t, .06, .07); } else if (kind === 'stone') burst(t, .05, .07, 1500 + Math.random() * 500, 1.2); else burst(t, .09, .05, 700 + Math.random() * 300, .7); },
    bell(v = 1) { if (!ac) return; const t = ac.currentTime + .02; [[36.7, 1, 11], [73.4, .8, 9], [110.6, .32, 7], [147.5, .42, 6], [184, .2, 5], [221, .16, 4], [303, .08, 3]].forEach(([f, a, d]) => { N('sine', f, t, d, .30 * a * v, wet); N('sine', f * 1.003, t, d, .20 * a * v); }); burst(t, .25, .16 * v, 320, 1); },
    chime() { if (!ac) return; const t = ac.currentTime; [587, 880, 1175, 1760].forEach((f, i) => N('sine', f, t + i * .09, 2.2, .05, wet)); },
    grind() { if (!ac) return; const t = ac.currentTime; burst(t, .9, .22, 170, 1.4); burst(t + .1, .7, .08, 700, 2); },
    bark(n = 2) { if (!ac) return; for (let i = 0; i < n; i++) { const t = ac.currentTime + i * .26; N('sawtooth', 620, t, .11, .10, out, 300); burst(t, .09, .13, 1100, 1.6); } },
    thunder() { if (!ac) return; const t = ac.currentTime; burst(t, 3.6, .55, 110, .5, 'lowpass'); burst(t + .12, .5, .16, 900, .5); burst(t + .7, 2.6, .30, 80, .5, 'lowpass'); },
    door() { if (!ac) return; const t = ac.currentTime; burst(t, .16, .20, 240, 1.2); N('sine', 95, t, .12, .12); burst(t + .28, .12, .12, 420, 1); },
    page() { if (!ac) return; burst(ac.currentTime, .16, .07, 3400, .8); },
    bleat() { if (!ac) return; const t = ac.currentTime; for (let i = 0; i < 7; i++) N('sawtooth', 430 + (i % 2) * 40, t + i * .06, .07, .05); },
    tone(n, v = .7) { if (!ac) return; const t = ac.currentTime + .01, f = [146.8, 220, 329.6][n]; [[1, 1, 5], [2, .45, 3.6], [2.98, .22, 2.4], [4.1, .10, 1.6]].forEach(([k, a, d]) => { N('sine', f * k, t, d, .16 * a * v, wet); N('sine', f * k * 1.002, t, d, .11 * a * v); }); },
    beam() { if (!ac) return; const t = ac.currentTime; N('sawtooth', 55, t, 5, .09, wet, 220); N('sine', 110, t, 7, .16, wet, 440); burst(t, 3.5, .14, 1800, .5); },
  };
}
