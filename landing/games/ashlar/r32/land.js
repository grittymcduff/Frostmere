// Finer work on the land: crisp edges between grass, earth and rock, weathered cliffs, honest soil, crops in rows, and people seen from far off.
import * as THREE from 'three';
import { Form } from './shape.js';
import { blades } from './voxel.js';

// The ground carries one colour every few hand-widths, and those blur into each other. Here each point asks which of the three it mostly is
// (grass, stone or earth), with some noise in the asking, and takes that colour outright. Written on top of the shared world material.
export function landMaterial(m) {
  const was = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { was.call(m, s, r); let f = s.fragmentShader; const cut = f.indexOf('float cd = floor('), end = f.indexOf('{ vec2 w = vFW.xz * .0042'); if (cut < 0 || end < cut) { console.warn('land: the world material has changed'); return; }
    f = f.slice(0, cut) + `vec3 gC3 = vColor.rgb; float wS = 0., wD = 0., wG = 0., nearD = 1. - smoothstep(38., 80., length(vFW - cameraPosition));
        { vec2 q = gC3.rb / max(gC3.g, .01); const vec2 S0 = vec2(1.02, .955), D0 = vec2(1.275, .70), G0 = vec2(.845, .505); vec2 a = D0 - S0, b = G0 - S0, c = q - S0; float k = a.x * b.y - a.y * b.x; wD = (c.x * b.y - c.y * b.x) / k; wG = (a.x * c.y - a.y * c.x) / k; wS = 1. - wD - wG;
          float ok = smoothstep(-.55, -.25, min(wS, min(wD, wG))) * (1. - smoothstep(.70, .80, gC3.g)); vec3 W = vFW; float fd = 1. - smoothstep(120., 420., length(W - cameraPosition)), n1 = mix(.5, n3(W * 1.9), fd), n2 = mix(.5, n3(W * 7.3 + 5.), nearD), n4 = mix(.5, n3(W * 1.9 + 40.), fd); wS -= .30 * smoothstep(.25, .55, wD); wS += (n1 - .5) * .55 + (n2 - .5) * .45; wD += (n4 - .5) * .55 - (n2 - .5) * .3; vec3 w = vec3(wS, wD, wG); float t = max(w.x, max(w.y, w.z)); float e = mix(1.1, mix(.34, .09, nearD), fd); w = smoothstep(t - e, t, w); w /= w.x + w.y + w.z; wS = w.x * ok; wD = w.y * ok; wG = w.z * ok;
          vec3 pure = gC3.g * (w.x * vec3(1.02, 1., .955) + w.y * vec3(1.24, 1., .72) + w.z * vec3(.85, 1., .52)); gC3 = mix(gC3, pure, ok); }
        ` + f.slice(cut, end).replace(/vColor\.rgb/g, 'gC3').replace(/vColor\.r\b/g, 'gC3.r').replace(/vColor\.g\b/g, 'gC3.g').replace(/vColor\.b\b/g, 'gC3.b') + f.slice(end);
    // rock and soil go in at the end of the colouring, before the cloud shadows
    const at = f.indexOf('{ vec2 w = vFW.xz * .0042'), hash = f.lastIndexOf('#ifdef USE_FOG', at);
    f = f.slice(0, hash) + `{ vec3 W = vFW; float steep = (1. - smoothstep(.66, .82, abs(vLN.y))) * wS;
          if (steep > .01) { // beds of rock lying one on another, cracked across, worn round at the lips
            float far = 1. - nearD, wav = n3(W * vec3(.11, .05, .11)) * 2.6 + n3(W * .5) * .5, y0 = W.y * .40 + wav, y = y0 + (n3(vec3(3., y0 * .9, 7.)) - .5) * 1.1, bed = floor(y), fy = y - bed, hb = ch(vec2(bed, 3.7)), show = smoothstep(.30, .55, n3(W * .21 + 50.)) * mix(.45, 1., nearD); float lip = smoothstep(.0, .10, fy) * (1. - smoothstep(.84, 1., fy)); lip = mix(1., lip, show); float big = n3(W * .33 + hb * 9.), mid = n3(W * 1.3 + hb * 5.), fine = n3(W * 6.5), grit = n3(W * 23.);
            float cx = abs(n3(vec3(W.x, W.y * .35, W.z) * .55 + hb * 13.) - .5), ck = 1. - smoothstep(.0, .028, cx), c2 = 1. - smoothstep(.0, .02, abs(n3(W * 1.15 + hb * 7.) - .5));
            float v = (.80 + hb * .26) * (.72 + .56 * big) * (.84 + .32 * mid) * (.88 + .24 * mix(fine, .5, far)) * (.92 + .16 * mix(grit, .5, far)) * mix(.62, 1., lip) * (1. - ck * .42) * (1. - c2 * .20 * nearD);
            vec3 rock = pow(vec3(.475, .468, .462), vec3(2.2)) * v * mix(vec3(.93, .98, 1.08), vec3(1.12, 1.0, .86), smoothstep(.3, .75, big * .6 + hb * .4)); float damp = smoothstep(.56, .74, n3(vec3(W.x * .7, W.y * .09, W.z * .7))) * .28; rock *= 1. - damp;
            float moss = smoothstep(.58, .70, n3(W * .9 + 21.) * .55 + (1. - smoothstep(.0, .35, fy)) * .24 + fine * .16); rock = mix(rock, pow(vec3(.32, .40, .20), vec3(2.2)) * (.7 + .6 * fine), moss * .8);
            rock *= mix(1., .72, 1. - smoothstep(6.2, 7.1, W.y)); diffuseColor.rgb = mix(diffuseColor.rgb, rock, steep);
            vec3 b = (vec3(n3(W * 1.3 + 3.), 0., n3(W * 1.3 + 33.)) - vec3(.5, 0., .5)) * .75 + (vec3(n3(W * 6.5 + 3.), n3(W * 6.5 + 13.), n3(W * 6.5 + 33.)) - .5) * .55 * nearD; b.y += (smoothstep(.80, 1., fy) - (1. - smoothstep(.0, .12, fy))) * .55 * show; bmp = mix(bmp, vec2(0.), steep); bmp3 = mix(bmp3, b, steep); }
          if (wD > .01) { // earth: clods, small stones, and a few pale straws trodden in
            float a = n3(W * 1.1 + 9.), b = n3(W * 5.2), c = n3(W * 17.); vec4 p = cobble(W.xz * 11. + (vec2(n3(W * 9.), n3(W * 9. + 20.)) - .5) * .5, 1.); float peb = smoothstep(.82, .86, p.w * (.72 + .5 * a)) * smoothstep(.16, .30, p.z) * nearD, clod = n3(W * 9.3 + 70.); vec3 e = pow(vec3(.435, .345, .245), vec3(2.2)) * (.66 + .40 * a) * (.80 + .40 * b) * (.84 + .32 * mix(c, .5, 1. - nearD)) * (.88 + .24 * clod); e = mix(e, pow(vec3(.50, .45, .39), vec3(2.2)) * (.55 + .5 * fract(p.w * 31.)), peb); diffuseColor.rgb = mix(diffuseColor.rgb, e, wD);
            bmp = mix(bmp, vec2(0.), wD); bmp3 = mix(bmp3, vec3(b - .5, 0., n3(W * 5.2 + 40.) - .5) * .7 * nearD + vec3(clod - .5, 0., c - .5) * .5 * nearD + vec3(-p.x, 0., -p.y) * peb * .8, wD); } }
        ` + f.slice(hash); s.fragmentShader = f; };
  const key = m.customProgramCacheKey; m.customProgramCacheKey = () => key.call(m) + ',land'; return m;
}

// ---------- crops, sown in rows ----------
// k: 1 wheat, 2 cabbages, 3 barley, 4 young leeks on bare soil, 5 lavender. The same few triangles as the wild tufts.
export function cropPlant(k, touch) { const P = new Form(40 + k, 0), r = P.r, TAU = Math.PI * 2; const tri = (a, b, c, col, n = [0, 1, 0]) => P.raw([...a, ...b, ...c], [...n, ...n, ...n], [], [0, 1, 2, 0, 2, 1], 'leaf', col, .06);
  if (k === 1 || k === 3) { const stem = k === 1 ? '#b59a4e' : '#9aa552', ear = k === 1 ? '#d8b455' : '#bcc468', n = touch ? 13 : 24; for (let i = 0; i < n; i++) { const x = (r() - .5) * .62, z = (r() - .5) * .5, h = .55 + r() * .22, a = r() * TAU, b = .05 + r() * .09, tx = x + Math.cos(a) * b, tz = z + Math.sin(a) * b, w = .012, N = [Math.cos(a) * .4, .85, Math.sin(a) * .4]; tri([x - w, 0, z], [x + w, 0, z], [tx, h, tz], stem, N); const ex = tx + Math.cos(a) * .035, ez = tz + Math.sin(a) * .035, sx = -Math.sin(a) * .022, sz = Math.cos(a) * .022; tri([tx - sx, h - .015, tz - sz], [tx + sx, h - .015, tz + sz], [ex, h + .13, ez], ear, N); tri([tx, h - .02, tz], [tx + .02, h + .05, tz + .02], [ex + .012, h + .12, ez], ear, N); } }
  else if (k === 5) { for (let i = 0; i < (touch ? 14 : 26); i++) { const a = i * 2.4, q = Math.sqrt(i / 26) * .24, x = Math.cos(a) * q, z = Math.sin(a) * q, h = .30 + r() * .14, l = .5 + q, tx = x * (1 + l), tz = z * (1 + l), N = [Math.cos(a) * .5, .8, Math.sin(a) * .5]; tri([x - .012, 0, z], [x + .012, 0, z], [tx, h, tz], '#6f8458', N); const sx = -Math.sin(a) * .024, sz = Math.cos(a) * .024, c = ['#8a6fc4', '#7a5fb4', '#9c84d2'][i % 3]; tri([tx - sx, h - .07, tz - sz], [tx + sx, h - .07, tz + sz], [tx * 1.1, h + .09, tz * 1.1], c, N); tri([tx - sz, h - .05, tz + sx], [tx + sz, h - .05, tz - sx], [tx * 1.08, h + .07, tz * 1.08], c, N); } }
  else { const big = k === 2, rings = big ? [[7, .24, .05, .12, '#5f8f4a'], [6, .19, .11, .2, '#76a65a'], [5, .12, .16, .16, '#93bd72']] : [[5, .16, .20, .03, '#5d8a52'], [4, .09, .28, .03, '#7aa868']]; for (const [n, R, h, w, c] of rings) for (let i = 0; i < n; i++) { const a = i / n * TAU + r() * .4, ca = Math.cos(a), sa = Math.sin(a), sx = -sa * w * .6, sz = ca * w * .6, N = [ca * .35, .9, sa * .35], m = [ca * R * .7, h * .8, sa * R * .7]; P.raw([ca * .02, .02, sa * .02, m[0] - sx, m[1] + .02, m[2] - sz, ca * R * 1.1, h, sa * R * 1.1, m[0] + sx, m[1] + .02, m[2] + sz], [...N, ...N, ...N, ...N], [], [0, 2, 1, 0, 3, 2, 0, 1, 2, 0, 2, 3], 'leaf', c, .08); } if (big) P.ball(0, .12, 0, .10, .09, .10, 'leaf', '#a8cb86', { n: 8, m: 5 }); }
  return P.bake(); }
export const sown = touch => [0, 1, 2, 3, 4, 5, 6].map(k => blades(k)).concat([1, 2, 3, 4, 5].map(k => cropPlant(k, touch)));
// where a plant of the crop at x, z would stand: the middle of the nearest row
export const rowOf = (z, h) => Math.floor(z / 2) * 2 + 1.5 + (h - .4) * .16;

// ---------- people a long way off: coat, head and hands, one leg ----------
export const farFigure = () => { const f = g => { const P = new Form(9, 0); P.few = n => n; g(P); return P.bake(); }; return [
  f(P => { P.turn(0, .60, 0, [[.17, 0], [.205, .06], [.17, .34], [.20, .72], [.12, .86], [0, .90]], 'plain', '#ffffff', { n: 7, j: 0 }); for (const s of [-1, 1]) P.limb([[s * .19, 1.40, 0], [s * .27, 1.08, .02], [s * .27, .90, .08]], [.075, .065, .055], 'plain', '#ffffff', { n: 5, s: 2, open: 1, j: 0 }); }),
  f(P => { P.ball(0, 1.66, .02, .125, .155, .135, 'plain', '#d79d76', { n: 8, m: 6, j: 0 }); P.ball(0, 1.72, -.03, .145, .145, .145, 'plain', '#4c3020', { n: 8, m: 5, j: 0 }); for (const s of [-1, 1]) P.ball(s * .27, .85, .09, .05, .065, .05, 'plain', '#d79d76', { n: 5, m: 4, j: 0 }); }),
  f(P => { P.limb([[0, .02, 0], [0, -.30, .01], [0, -.58, 0]], [.095, .08, .065], 'plain', '#4a4038', { n: 6, s: 2, open: 1, j: 0 }); P.ball(0, -.58, .05, .07, .055, .13, 'plain', '#3a2c22', { n: 6, m: 4, j: 0 }); })]; };
