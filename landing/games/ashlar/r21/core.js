// The land itself: height, roads, river and ground colour.
// makeCore is self-contained because a copy also runs inside a Web Worker.
export function makeCore() {
  const { min, max, abs, floor, sqrt, exp, sin, cos, PI, hypot } = Math;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const hash = (x, z) => {
    let h = (x * 374761393 + z * 668265263) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const noise = (x, z) => {
    const ix = floor(x), iz = floor(z); let fx = x - ix, fz = z - iz;
    fx = fx * fx * (3 - 2 * fx); fz = fz * fz * (3 - 2 * fz);
    const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
    return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
  };
  const fbm = (x, z, o) => { let s = 0, a = 0.5, n = 0; for (let i = 0; i < o; i++) { s += a * noise(x, z); n += a; a *= 0.5; x = x * 2.03 + 17.1; z = z * 2.03 - 9.7; } return s / n; };
  const ridge = (x, z, o) => { let s = 0, a = 0.5, n = 0, p = 1; for (let i = 0; i < o; i++) { let v = 1 - abs(2 * noise(x, z) - 1); v *= v; s += a * v * p; p = clamp(v * 1.6, 0, 1); n += a; a *= 0.5; x = x * 2.07 + 31.3; z = z * 2.07 + 11.9; } return s / n; };

  const WATER = 6, FLOOR = 12, TOP = 150;
  const CASTLE = { x: 600, z: -1438 }, RUINS = { x: -560, z: -1180 };

  // Roads: [halfWidth, [x, z, y?], ...]. The first is the journey.
  const ROADS = [
    [3.2, [0, 8, 92], [-1, -4, 92], [-13, -16, 91], [-36, -30, 88], [-85, -58, 79], [-92, -98, 70], [-20, -125, 52], [55, -142, 37], [62, -185, 28], [5, -216, 20], [-20, -270, 13], [20, -340, 12],
      [40, -420, 12], [70, -500, 12], [85, -550, 12], [135, -612, 12], [135, -640, 12], [135, -700, 12], [135, -730, 12], [112, -790, 12], [112, -850, 12], [172, -920, 12], [175, -970, 12], [175, -1030, 12], [175, -1085, 12],
      [120, -1122, 14], [30, -1140, 22], [2, -1160, 29], [30, -1180, 34], [160, -1184, 52], [188, -1202, 57], [160, -1222, 62], [30, -1226, 80], [2, -1244, 85], [30, -1264, 90], [160, -1268, 108], [188, -1286, 113], [160, -1306, 118], [50, -1312, 132], [22, -1334, 138], [40, -1366, 144], [100, -1396, 149], [160, -1400, 150], [210, -1400, 150]],
    [3, [380, -1400, 150], [440, -1400, 150]],
    [2.6, [-150, -420], [20, -400], [180, -410], [268, -396]],
    [2.6, [-180, -540], [0, -545], [80, -540], [220, -530], [322, -500]],
    [2.4, [-90, -360], [-100, -480], [-110, -620]],
    [2.4, [200, -350], [210, -470], [215, -598]],
    [2.4, [-110, -620], [0, -622], [135, -612], [250, -596]],
    [2.2, [-20, -462], [90, -466], [210, -470]],
    [2.6, [-25, -765], [135, -755], [300, -750], [425, -780]],
    [2.4, [0, -862], [110, -845], [280, -850], [430, -870]],
    [2.4, [285, -700], [290, -850], [300, -950]],
    [2.4, [20, -918], [172, -920], [300, -932], [420, -920]],
    [2.4, [40, -1088], [175, -1080], [340, -1092]],
    [2.4, [-110, -620], [-160, -690], [-180, -780], [-150, -900], [-80, -1010]],
    [2.2, [-180, -780], [-300, -770], [-400, -700]],
    [2.4, [440, -300], [430, -480], [420, -600], [430, -700], [425, -780]],
    [2.2, [-150, -420], [-300, -440], [-420, -400]],
  ];
  const PLAZAS = [[80, -545, 24], [112, -838, 18], [0, 4, 4.6]];
  // open ground that is not a town square: [x, z, radius, height]
  const CABIN = { x: 0, z: 99.5 }, CLEARINGS = [[0, 97, 9.5, 98], [RUINS.x, RUINS.z + 34, 15, 118]];
  const RIVER = [[570, -1200], [480, -1112], [360, -1042], [230, -1002], [175, -1000], [120, -1000], [20, -960], [-60, -880], [-72, -780], [0, -700], [90, -670], [135, -670], [180, -670], [290, -622], [362, -520], [346, -410], [300, -312], [345, -228], [540, -175], [860, -130], [1180, -90]];
  const HALF = 17;

  const spline = (pts, step) => {
    const out = [], n = pts.length;
    for (let i = 0; i < n - 1; i++) {
      const p = [pts[max(0, i - 1)], pts[i], pts[i + 1], pts[min(n - 1, i + 2)]];
      const len = hypot(p[2][0] - p[1][0], p[2][1] - p[1][1]), k = max(1, Math.round(len / step));
      for (let j = 0; j < k; j++) {
        const t = j / k, t2 = t * t, t3 = t2 * t;
        const c = q => 0.5 * (2 * p[1][q] + (p[2][q] - p[0][q]) * t + (2 * p[0][q] - 5 * p[1][q] + 4 * p[2][q] - p[3][q]) * t2 + (3 * p[1][q] - p[0][q] - 3 * p[2][q] + p[3][q]) * t3);
        const y = p[1][2] === undefined ? undefined : lerp(p[1][2], p[2][2] ?? p[1][2], t);
        out.push([c(0), c(1), y]);
      }
    }
    const e = pts[n - 1]; out.push([e[0], e[1], e[2]]);
    return out;
  };

  // --- land before roads and river ---
  const natural = (x, z) => {
    const roll = fbm(x * 0.006, z * 0.006, 3);
    let h = FLOOR - 1 + roll * 2.6;
    const side = max(0, (abs(x - 150) - 560) / 900), back = max(0, (-z - 1620) / 1300), front = max(0, (z - 30) / 700);
    const t = sqrt(side * side + back * back + front * front);
    if (t > 0) {
      h += ss(0, 0.5, t) * (40 + 90 * fbm(x * 0.0035, z * 0.0035, 4));
      const m = ss(0.3, 1.7, t);
      if (m > 0) h += m * (90 + 620 * ridge(x * 0.00085 + 3.3, z * 0.00085 + 1.7, 6));
    }
    const pd = hypot((x + 150) / 1150, (z + 4150) / 900);
    if (pd < 1.3) h += 780 * Math.pow(max(0, 1 - pd / 1.3), 1.25) * (0.62 + 0.6 * ridge(x * 0.0016, z * 0.0016, 5));
    // the overlook ridge
    const w = (noise(x * 0.02, 3.1) - 0.5) * 26;
    const od = clamp((-6 - z - w * ss(10, 50, abs(x))) / 200, 0, 1), ov = (1 - Math.pow(od, lerp(1.0, 0.5, ss(-26, 2, x)))) * exp(-((x / 620) ** 4));
    h = lerp(h, 92 + ss(12, 90, abs(x)) * 14 * roll + max(0, z) * 0.12, ov);
    // the hill the road climbs
    const wob = (fbm(z * 0.018, x * 0.01 + 9, 3) - 0.5) * 90, hx = ss(-190, -22, x + wob) * (1 - ss(208, 275, x - abs(wob) * 0.4));
    const hill = clamp((-1100 - z) / 290, 0, 1) * hx * (z < -1440 ? 1 - ss(1440, 1560, -z) : 1);
    if (hill > 0) { const rough = (fbm(x * 0.03, z * 0.03, 4) - 0.5) * 44 * min(1, hill * 3) + (hash(floor(x / 4), floor(z / 4)) - 0.5) * 5 * hill; h = max(h, lerp(h, TOP, hill) + (z < -1390 ? min(rough, 6) : rough)); }
    // the castle crag
    const cx = abs(x - CASTLE.x) / 226, cz = abs(z - CASTLE.z) / 208;
    const cd = Math.pow(cx ** 4 + cz ** 4, 0.25) + (fbm(x * 0.022, z * 0.022, 3) - 0.5) * 0.12;
    if (cd < 1.75) {
      const k = 1 - ss(0.95, 1.24, cd);
      const col = hash(floor(x / 5), floor(z / 5)) * 0.6 + hash(floor(x / 13), floor(z / 13) + 40) * 0.8 - 0.2, skirt = (1 - ss(1.02, 1.6, cd)) * 46;
      let lift = lerp(h + skirt * (0.4 + col), TOP - 0.2, k) + (k > 0.02 && k < 0.98 ? (col - 0.5) * 46 * sin(k * PI) : 0);
      if (k > 0.015 && k < 0.985) { const st = 15, o = hash(floor(x / 17), floor(z / 17) + 7) * st, u = (lift + o) / st, f = u - floor(u); lift = lerp(lift, (floor(u) + ss(0.52, 0.94, f)) * st - o, 0.92 * min(1, (0.985 - k) * 12)); } // ledges for moss, pines and falling water
      h = max(h, min(lift, TOP));
    }
    // the ruin hill
    const rd = hypot(x - RUINS.x, (z - RUINS.z) * 1.15) / 250 + (noise(x * 0.018, z * 0.018) - 0.5) * 0.22;
    if (rd < 1) { const k = 1 - ss(0.3, 0.86, rd); h = max(h, lerp(h, 118, k) + (hash(floor(x / 6), floor(z / 6)) - 0.5) * 12 * sin(k * PI)); }
    return h;
  };

  // --- baked distance fields for roads and river ---
  const S = 4, X0 = -820, Z0 = -1520, NX = 510, NZ = 410;
  const fRoad = new Float32Array(NX * NZ).fill(99), fRoadY = new Float32Array(NX * NZ).fill(FLOOR), fRiv = new Float32Array(NX * NZ).fill(99);
  const paths = [];
  const splat = (px, pz, hw, y, R, D, Y) => {
    const i0 = max(0, floor((px - R - X0) / S)), i1 = min(NX - 1, floor((px + R - X0) / S) + 1), j0 = max(0, floor((pz - R - Z0) / S)), j1 = min(NZ - 1, floor((pz + R - Z0) / S) + 1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const d = hypot(X0 + i * S - px, Z0 + j * S - pz) - hw, k = j * NX + i;
      if (d < D[k]) { D[k] = d; if (Y) Y[k] = y; }
    }
  };
  // the woodland trail from the cabin, and the old road that winds up to the Ancient Ring
  const QUIET = ROADS.length;
  ROADS.push([1.3, [0, 90, 98], [3, 76, 98], [-5, 62, 96], [5, 48, 93], [-4, 34, 90], [2, 20, 89.6], [0, 8, 92]]);
  { const p = [[-400, -700, 13], [-392, -850, 14], [-372, -985, 15]]; for (let i = 0; i <= 20; i++) { const u = i / 20, a = 0.95 + u * 5.333, r = lerp(232, 40, u); p.push([RUINS.x + r * sin(a), RUINS.z + r * cos(a) / 1.15, max(15, lerp(13, 118, 1 - ss(0.3, 0.86, r / 250)))]); } ROADS.push([1.9, ...p]); }
  for (const [hw, ...pts] of ROADS) {
    const s = spline(pts, 2.5);
    for (const p of s) { if (p[2] === undefined) p[2] = clamp(natural(p[0], p[1]), 11.5, 13); splat(p[0], p[1], hw, p[2], 60, fRoad, fRoadY); }
    paths.push({ hw, pts: s, quiet: paths.length >= QUIET });
  }
  for (const [x, z, r, y] of CLEARINGS) splat(x, z, r, y, r + 40, fRoad, fRoadY);
  for (const [x, z, r] of PLAZAS) splat(x, z, r, z > -50 ? 92 : FLOOR, r + 40, fRoad, fRoadY);
  for (const p of spline(RIVER, 3)) splat(p[0], p[1], HALF + (p[1] < -1170 ? 24 : 0), 0, 70, fRiv);
  const field = (F, x, z, out) => {
    const u = (x - X0) / S, v = (z - Z0) / S;
    if (u < 0 || v < 0 || u >= NX - 1 || v >= NZ - 1) return out;
    const i = u | 0, j = v | 0, fu = u - i, fv = v - j, k = j * NX + i;
    return (F[k] * (1 - fu) + F[k + 1] * fu) * (1 - fv) + (F[k + NX] * (1 - fu) + F[k + NX + 1] * fu) * fv;
  };
  const roadD = (x, z) => field(fRoad, x, z, 99), rivD = (x, z) => field(fRiv, x, z, 99);

  // Marks left by what was built: [x, z, half width, half depth, y, kind]. 1 = house, 2 = stepping path, 3 = tree, 4 = great walls, 5 = level pad only, 6 = channel cut down to the river bed
  const marks = new Map(), M0 = { w: 99, y: 0, p: 99, t: 99, f: 99, fy: 0, c: 99 }, mk = (i, j) => i * 8192 + j;
  const stamp = list => { for (const s of list) { const r = s[5] === 2 || s[5] === 3 ? 2 : 4; for (let i = floor((s[0] - s[2] - r) / 16); i <= floor((s[0] + s[2] + r) / 16); i++) for (let j = floor((s[1] - s[3] - r) / 16); j <= floor((s[1] + s[3] + r) / 16); j++) { const k = mk(i, j); marks.has(k) ? marks.get(k).push(s) : marks.set(k, [s]); } } };
  const mark = (x, z) => {
    M0.w = M0.p = M0.t = M0.f = M0.c = 99; const l = marks.get(mk(floor(x / 16), floor(z / 16))); if (!l) return M0;
    for (const s of l) {
      const dx = abs(x - s[0]) - s[2], dz = abs(z - s[1]) - s[3], k = s[5];
      if (k === 2 || k === 3) { const d = hypot(x - s[0], z - s[1]) - s[2]; if (k === 2) { if (d < M0.p) M0.p = d; } else if (d < M0.t) M0.t = d; }
      else { const d = dx > 0 && dz > 0 ? hypot(dx, dz) : max(dx, dz); if (k === 6) { if (d < M0.c) M0.c = d; } else if (k === 5) { if (d < M0.f) { M0.f = d; M0.fy = s[4]; } } else if (d < M0.w) { M0.w = d; M0.y = s[4]; M0.k = k; } }
    }
    return M0;
  };
  // soft dark contact under walls and trunks, in a few flat steps so faces still merge
  const contact = (x, z) => { const m = mark(x, z); let k = 1; if (m.k !== 5 && m.w > -.6 && m.w < 1.6) k = .56 + .44 * max(0, m.w) / 1.6; if (m.t < 1.5) k = min(k, .66 + .34 * max(0, m.t) / 1.5); return min(1, floor(k * 8 + .5) / 8); };

  const height = (x, z) => {
    let h = natural(x, z);
    const rd = roadD(x, z);
    if (rd < 13) h = lerp(field(fRoadY, x, z, h), h, ss(0.4, 13, rd));
    const rv = rivD(x, z);
    const m = mark(x, z); if (m.f < 1.6) h = lerp(h, m.fy - .02, 1 - ss(.2, 1.6, m.f)); if (m.w < 3 && m.k !== 4) h = lerp(h, m.y - .02, (1 - ss(.7, 3, m.w)) * (m.k === 5 ? 1 : ss(-.1, 1.4, rd)));
    if (rv < 14) { const n = (hash(floor(x / 1.5), floor(z / 1.5)) - 0.5) * 2.4; const c = ss(-5, 1.5, rv + n); h = lerp(1.5, max(h, 8.4), c); }
    if (m.c < 0.9) h = lerp(min(h, 1.5), h, ss(0, 0.9, m.c));
    return h;
  };

  // Farm plots on the valley floor: returns crop id 1..5, or 0
  const crop = (x, z) => {
    const west = x > -560 && x < -120 && z > -640 && z < -300, east = x > 480 && x < 860 && z > -820 && z < -330;
    if (!west && !east) return 0;
    const cx = floor(x / 46), cz = floor(z / 34), lx = x - cx * 46, lz = z - cz * 34;
    if (lx < 3 || lz < 3 || hash(cx, cz + 77) < 0.22) return 0;
    if (roadD(x, z) < 3 || rivD(x, z) < 12) return 0;
    return 1 + floor(hash(cx + 5, cz) * 5);
  };

  // --- ground colours (sRGB) ---
  const G = [[104, 124, 62], [91, 113, 56], [122, 132, 72], [79, 101, 54], [122, 128, 70], [76, 102, 54]], R = [[122, 122, 124], [104, 106, 110], [138, 136, 134], [92, 94, 98]];
  const C = [[142, 136, 124], [122, 119, 112], [158, 150, 134], [108, 106, 102]], D = [[122, 96, 66], [108, 84, 58]], W = [[236, 242, 250], [222, 232, 246]];
  const CROPS = [[206, 172, 74], [92, 150, 52], [168, 186, 70], [128, 104, 66], [150, 116, 168]];
  const colour = (x, z, h, slope, cell) => {
    const s = max(cell, 0.25), v = hash(floor(x / s), floor(z / s)), n = noise(x * 0.03, z * 0.03);
    const rd = roadD(x, z), rv = rivD(x, z);
    if (h < 7.6 && rv < 8) return v < 0.5 ? R[1] : v < 0.8 ? [150, 138, 108] : R[3];
    if (rd < 0.2 + v * 0.9 && (z > 24 || (z > 14 && v < 0.4))) return v < 0.12 ? C[3] : v < 0.3 ? G[3] : D[v < 0.65 ? 0 : 1];
    const mk1 = mark(x, z), dw = mk1.k === 5 ? 99 : mk1.w, dp = mk1.p, dt = mk1.t;
    if (cell > 1.1) { if (rd < 0.2 + v * 0.9) return C[(v * 37 % 4) | 0]; }
    else if (rd < 0.75) { // laid paving in courses, with a kerb along both sides
      if (rd > 0.2) return v < 0.5 ? R[1] : R[3];
      const j = floor(z), i = floor((x + (j & 1) * 0.5)), q = hash(i, j + 31); return q < 0.07 && v < 0.5 ? R[0] : C[(q * 37 % 4) | 0];
    }
    if (dw < 3 && h < 200) { // trodden, stony ground around the foot of a wall
      if (dw < 0.55) return v < 0.45 ? R[1] : v < 0.8 ? R[3] : D[1];
      if (dw < 0.8 + 0.9 * noise(x * 0.5, z * 0.5) + v * 0.3) return mk1.k === 4 ? R[(v * 53 % 4) | 0] : v < 0.3 ? C[3] : D[v < 0.7 ? 0 : 1];
    }
    if (dp < 0) return v < 0.72 ? C[(hash(floor(x), floor(z)) * 37 % 4) | 0] : D[1];
    if (dt < 0.35 + v * 0.5) return D[v < 0.5 ? 0 : 1];
    const snow = 330 + (n - 0.5) * 150 + slope * 45;
    if (h > snow) return slope > 1.9 ? R[v < 0.5 ? 0 : 1] : W[v < 0.7 ? 0 : 1];
    if (slope > 1.15 + (v - 0.5) * 0.5) return h < 240 && noise(x * 0.075, z * 0.075) + (hash(floor(x / 2), floor(z / 2)) - 0.5) * 0.5 > 0.52 ? G[v < 0.6 ? 3 : 1] : R[(v * 53 % 4) | 0];
    const c = crop(x, z);
    if (c) { const row = floor(z / max(1, cell)) & 1; return c === 4 ? D[row] : row ? CROPS[c - 1] : G[1]; }
    if (rd < 7 && h < 40 && z < -300 && noise(x * 0.23 + 7, z * 0.23) > 0.60 + rd * 0.035 && v < 0.8) return v < 0.16 ? C[3] : D[v < 0.5 ? 0 : 1];
    if (rv < 0.9 + v || (rv < 6 && v < 0.8 && noise(x * 0.27 + 9, z * 0.27) > 0.54 + rv * 0.03)) return R[(v * 40 % 4) | 0];
    if (h > 210) return v < ss(210, 330, h) ? R[(v * 53 % 4) | 0] : G[3];
    { const dr = noise(x * 0.045 + 40, z * 0.045), f = noise(x * 0.31 + 11, z * 0.31); if (dr < 0.44 && f > 0.50 && v < 0.55) return f > 0.70 && v < 0.24 ? D[v < 0.12 ? 0 : 1] : G[4]; if (dr > 0.56 && f < 0.40 && v < 0.7) return G[5]; } // dry patches with earth showing, and clover in the damp ones
    return G[n > 0.62 ? (v < 0.6 ? 2 : 0) : n < 0.36 ? (v < 0.6 ? 3 : 1) : v < 0.5 ? 0 : v < 0.8 ? 1 : 2];
  };

  // --- one square of blocky ground ---
  const chunk = (ox, oz, cell, N) => {
    const M = N + 2, ch = min(cell, 6), H = new Int32Array(M * M), F = new Float32Array(M * M);
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const h = height(ox + (i - 0.5) * cell, oz + (j - 0.5) * cell); F[j * M + i] = h; H[j * M + i] = floor(h / ch + 0.001); }
    let lo = 1e9; for (const h of H) lo = min(lo, h); lo -= 8;
    let cap = 4096, nv = 0, ni = 0;
    let pos = new Int16Array(cap * 4 * 4), nor = new Int8Array(cap * 4 * 4), col = new Uint8Array(cap * 4 * 4);
    const grow = () => { cap *= 2; const g = a => { const b = new a.constructor(a.length * 2); b.set(a); return b; }; pos = g(pos); nor = g(nor); col = g(col); };
    const vert = (x, y, z, nx, ny, nz, c, k) => { const o = nv * 4; pos[o] = x; pos[o + 1] = y; pos[o + 2] = z; nor[o] = nx * 127; nor[o + 1] = ny * 127; nor[o + 2] = nz * 127; col[o] = min(255, c[0] * k); col[o + 1] = min(255, c[1] * k); col[o + 2] = min(255, c[2] * k); col[o + 3] = 255; nv++; };
    const room = () => { if ((nv + 8) >= cap * 4) grow(); };
    const macro = (i, j) => {
      if (cell < 2) return 1;
      const k = j * M + i, gx = (F[k + 1] - F[k - 1]) / (2 * cell), gz = (F[k + M] - F[k - M]) / (2 * cell), l = 1 / sqrt(gx * gx + gz * gz + 1);
      const d = (gx * 0.8 + 0.5 - gz * 0.12) * l; return lerp(1, 0.7 + 0.55 * clamp(d, 0, 1), min(1, cell / 8));
    };
    for (let j = 1; j <= N; j++) {
      let run = null;
      const flush = () => { if (!run) return; room(); const { a, b, h, c, k } = run; vert(a, h, j - 1, 0, 1, 0, c, k); vert(a, h, j, 0, 1, 0, c, k); vert(b, h, j, 0, 1, 0, c, k); vert(b, h, j - 1, 0, 1, 0, c, k); run = null; };
      for (let i = 1; i <= N; i++) {
        const k = j * M + i, h = H[k], x = ox + (i - 0.5) * cell, z = oz + (j - 0.5) * cell;
        const e = H[k + 1], w = H[k - 1], s = H[k + M], n = H[k - M];
        const slope = max(abs(F[k + 1] - F[k - 1]), abs(F[k + M] - F[k - M])) / (2 * cell);
        const c = colour(x, z, F[k], slope, cell), m = macro(i, j) * (cell > 2 ? 1 : contact(x, z)), y = h + 1 - lo;
        const oc = (p, q, r) => 1 - 0.13 * ((p > h) + (q > h) + (r > h && !(p > h && q > h) ? 1 : 0) + (p > h && q > h ? 1 : 0));
        const a00 = oc(w, n, H[k - M - 1]), a01 = oc(w, s, H[k + M - 1]), a11 = oc(e, s, H[k + M + 1]), a10 = oc(e, n, H[k - M + 1]);
        if (a00 + a01 + a10 + a11 > 3.99) {
          if (run && run.h === y && run.c === c && abs(run.k - m) < 0.02) run.b = i; else { flush(); run = { a: i - 1, b: i, h: y, c, k: m }; }
        } else {
          flush(); room();
          vert(i - 1, y, j - 1, 0, 1, 0, c, a00 * m); vert(i - 1, y, j, 0, 1, 0, c, a01 * m); vert(i, y, j, 0, 1, 0, c, a11 * m); vert(i, y, j - 1, 0, 1, 0, c, a10 * m);
        }
        const wall = (nh, edge, nx, nz, x0, z0, x1, z1) => {
          const bot = min(nh, edge ? h - 5 : h); if (bot >= h) return;
          room(); const drop = (h - nh) * ch, grassy = G.includes(c);
          const v = hash(floor(x / cell) + nx * 3, floor(z / cell) + 9), sc = drop > 1.6 && c !== W[0] ? ((grassy && v < 0.3) || (h * ch < 170 && noise(x * 0.055 + 3, z * 0.055 + h * ch * 0.03) > 0.63 && v < 0.6) ? G[v < 0.3 ? 3 : 1] : R[(v * 53 % 4) | 0]) : grassy ? (drop < 0.6 ? (v < 0.1 ? D[0] : c) : v < 0.4 ? D[0] : G[3]) : c;
          const low = grassy && drop < 0.6, yb = max(1, bot + 1 - lo), kt = m * (low ? 0.94 : 0.98), kb = m * (low ? 0.80 : 0.66);
          vert(x0, yb, z0, nx, 0, nz, sc, kb); vert(x1, yb, z1, nx, 0, nz, sc, kb); vert(x1, y, z1, nx, 0, nz, sc, kt); vert(x0, y, z0, nx, 0, nz, sc, kt);
        };
        wall(e, i === N, 1, 0, i, j, i, j - 1); wall(w, i === 1, -1, 0, i - 1, j - 1, i - 1, j);
        wall(s, j === N, 0, 1, i - 1, j, i, j); wall(n, j === 1, 0, -1, i, j - 1, i - 1, j - 1);
      }
      flush();
    }
    const idx = new Uint32Array(nv / 4 * 6);
    for (let q = 0; q < nv; q += 4) { idx[ni++] = q; idx[ni++] = q + 1; idx[ni++] = q + 2; idx[ni++] = q; idx[ni++] = q + 2; idx[ni++] = q + 3; }
    return { pos: pos.slice(0, nv * 4), nor: nor.slice(0, nv * 4), col: col.slice(0, nv * 4), idx, y: lo * ch, ch };
  };

  return { stamp, mark, height, natural, roadD, rivD, crop, noise, fbm, hash, ss, clamp, lerp, chunk, paths, PLAZAS, WATER, FLOOR, TOP, CASTLE, RUINS, CABIN, fields: { fRiv, fRoad, S, X0, Z0, NX, NZ } };
}
