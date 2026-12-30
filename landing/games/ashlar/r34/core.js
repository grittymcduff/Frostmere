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

  const UP = 0.25, WATER = 6, FLOOR = 12, TOP = 150;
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
    const pu = (x + 150) / 1150, pv = (z + 4150) / 900, pd = sqrt(pu * pu + pv * pv);
    if (pd < 1.3) h += 780 * Math.pow(max(0, 1 - pd / 1.3), 1.25) * (0.62 + 0.6 * ridge(x * 0.0016, z * 0.0016, 5));
    // the overlook ridge
    const w = (noise(x * 0.02, 3.1) - 0.5) * 26;
    const od = clamp((-6 - z - w * ss(10, 50, abs(x))) / 200, 0, 1), ov = (1 - Math.pow(od, lerp(1.0, 0.5, ss(-26, 2, x)))) * exp(-((x / 620) ** 4));
    h = lerp(h, 92 + ss(12, 90, abs(x)) * 14 * roll + max(0, z) * 0.12, ov);
    // the hill the road climbs
    const wob = (fbm(z * 0.018, x * 0.01 + 9, 3) - 0.5) * 90, hx = ss(-190, -22, x + wob) * (1 - ss(208, 275, x - abs(wob) * 0.4));
    const hill = clamp((-1100 - z) / 290, 0, 1) * hx * (z < -1440 ? 1 - ss(1440, 1560, -z) : 1);
    if (hill > 0) { const rough = (fbm(x * 0.03, z * 0.03, 4) - 0.5) * 44 * min(1, hill * 3) + (noise(x / 5, z / 5) - 0.5) * 6 * hill; h = max(h, lerp(h, TOP, hill) + (z < -1390 ? min(rough, 6) : rough)); }
    // the castle crag
    const cx = abs(x - CASTLE.x) / 226, cz = abs(z - CASTLE.z) / 208;
    const cd = Math.pow(cx ** 4 + cz ** 4, 0.25) + (fbm(x * 0.022, z * 0.022, 3) - 0.5) * 0.12;
    if (cd < 1.75) {
      const k = 1 - ss(0.95, 1.24, cd);
      const col = noise(x / 6, z / 6) * 0.6 + noise(x / 15, z / 15 + 40) * 0.8 - 0.2, skirt = (1 - ss(1.02, 1.6, cd)) * 46;
      let lift = lerp(h + skirt * (0.4 + col), TOP - 0.2, k) + (k > 0.02 && k < 0.98 ? (col - 0.5) * 46 * sin(k * PI) : 0);
      if (k > 0.015 && k < 0.985) { const st = 15, o = noise(x / 24, z / 24 + 7) * st * 1.4, u = (lift + o) / st, f = u - floor(u); lift = lerp(lift, (floor(u) + ss(0.52, 0.94, f)) * st - o, 0.92 * min(1, (0.985 - k) * 12)); } // ledges for moss, pines and falling water
      h = max(h, min(lift, TOP));
    }
    // the ruin hill
    const ru = x - RUINS.x, rw = (z - RUINS.z) * 1.15, rd = sqrt(ru * ru + rw * rw) / 250 + (noise(x * 0.018, z * 0.018) - 0.5) * 0.22;
    if (rd < 1) { const k = 1 - ss(0.3, 0.86, rd); h = max(h, lerp(h, 118, k) + (noise(x / 8, z / 8) - 0.5) * 14 * sin(k * PI)); }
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
    let w = 99, p = 99, t = 99, f = 99, c = 99; const l = marks.get(mk(floor(x / 16), floor(z / 16)));
    if (l) for (let i = 0; i < l.length; i++) {
      const s = l[i], ex = x - s[0], ez = z - s[1], k = s[5];
      if (k === 2 || k === 3) { const d = sqrt(ex * ex + ez * ez) - s[2]; if (k === 2) { if (d < p) p = d; } else if (d < t) t = d; }
      else { const dx = abs(ex) - s[2], dz = abs(ez) - s[3], d = dx > 0 && dz > 0 ? sqrt(dx * dx + dz * dz) : max(dx, dz); if (k === 6) { if (d < c) c = d; } else if (k === 5) { if (d < f) { f = d; M0.fy = s[4]; } } else if (d < w) { w = d; M0.y = s[4]; M0.k = k; } }
    }
    M0.w = w; M0.p = p; M0.t = t; M0.f = f; M0.c = c; return M0;
  };
  // soft dark contact under walls and trunks, in a few flat steps so faces still merge
  const contact = (x, z) => { const m = mark(x, z); let k = 1; if (m.k !== 5 && m.w > -.6 && m.w < 1.6) k = .56 + .44 * max(0, m.w) / 1.6; if (m.t < 1.5) k = min(k, .66 + .34 * max(0, m.t) / 1.5); return min(1, floor(k * 8 + .5) / 8); };

  const height = (x, z) => {
    let h = natural(x, z);
    const rd = roadD(x, z);
    if (rd < 13) h = lerp(field(fRoadY, x, z, h), h, ss(0.4, 13, rd));
    const rv = rivD(x, z);
    const m = mark(x, z); if (m.f < 1.6) h = lerp(h, m.fy - UP, 1 - ss(.2, 1.6, m.f)); if (m.w < 3 && m.k !== 4) h = lerp(h, m.y - UP, (1 - ss(.7, 3, m.w)) * (m.k === 5 ? 1 : ss(-.1, 1.4, rd)));
    if (rv < 14) { const n = (noise(x / 2.2, z / 2.2) - 0.5) * 2.8; const c = ss(-5, 1.5, rv + n); h = lerp(1.5, max(h, 8.4), c); }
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
  const G = [[102, 121, 62], [93, 114, 57], [113, 127, 68], [84, 105, 55], [114, 125, 66], [82, 106, 56]], R = [[122, 122, 124], [104, 106, 110], [138, 136, 134], [92, 94, 98]];
  const C = [[126, 121, 112], [121, 117, 109], [131, 125, 115], [116, 112, 106]], D = [[122, 96, 66], [108, 84, 58]], W = [[236, 242, 250], [222, 232, 246]];
  const CROPS = [[206, 172, 74], [92, 150, 52], [168, 186, 70], [128, 104, 66], [150, 116, 168]];
  const colour = (x, z, h, slope, cell) => {
    const s = max(cell, 0.25), v = hash(floor(x / s), floor(z / s)), n = noise(x * 0.03, z * 0.03);
    const rd = roadD(x, z), rv = rivD(x, z);
    if (h < 7.6 && rv < 8) return v < 0.5 ? R[1] : v < 0.8 ? [150, 138, 108] : R[3];
    if (rd < 0.2 + v * 0.9 && (z > 24 || (z > 14 && v < 0.4))) return v < 0.3 ? G[3] : D[v < 0.65 ? 0 : 1];
    const mk1 = mark(x, z), dw = mk1.k === 5 ? 99 : mk1.w, dp = mk1.p, dt = mk1.t;
    if (cell > 1.1) { if (rd < 0.2 + v * 0.9) return C[(v * 37 % 4) | 0]; }
    else if (rd < 0.75) { // laid paving in courses, with a kerb along both sides
      if (z > 24) return D[v < 0.6 ? 0 : 1]; // the woodland trail is bare earth to its edge
      if (rd > 0.2) return v < 0.5 ? R[1] : R[3];
      const j = floor(z), i = floor((x + (j & 1) * 0.5)), q = hash(i, j + 31); return q < 0.07 && v < 0.5 ? R[0] : C[(q * 37 % 4) | 0];
    }
    if (dw < 3 && h < 200) { // trodden, stony ground around the foot of a wall
      if (dw < 0.55) return v < 0.45 ? R[1] : v < 0.8 ? R[3] : D[1];
      if (dw < 0.8 + 0.9 * noise(x * 0.5, z * 0.5) + v * 0.3) return mk1.k === 4 ? R[(v * 53 % 4) | 0] : D[v < 0.7 ? 0 : 1];
    }
    if (dp < 0) return v < 0.72 ? C[(hash(floor(x), floor(z)) * 37 % 4) | 0] : D[1];
    if (dt < 0.35 + v * 0.5) return D[v < 0.5 ? 0 : 1];
    const snow = 330 + (n - 0.5) * 150 + slope * 45;
    if (h > snow) return slope > 1.9 ? R[v < 0.5 ? 0 : 1] : W[v < 0.7 ? 0 : 1];
    if (slope > 1.05 + (noise(x * 0.4, z * 0.4) - 0.5) * 0.7) return h < 240 && noise(x * 0.075, z * 0.075) * 0.6 + noise(x * 0.33 + 5, z * 0.33) * 0.4 > 0.60 ? G[3] : R[(noise(x * 0.12 + 8, z * 0.12) * 3.99) | 0];
    const c = crop(x, z);
    if (c) { const row = floor(z / max(1, cell)) & 1, q = CROPS[c - 1]; if (cell > .6) return c === 4 ? D[row] : row ? q : D[1]; return row && c !== 4 ? [(q[0] + D[0][0] * 5) / 6, (q[1] + D[0][1] * 5) / 6, (q[2] + D[0][2] * 5) / 6] : D[row]; } // close by it is tilled earth, and real plants stand in it
    if (rd < 7 && h < 40 && z < -300 && noise(x * 0.23 + 7, z * 0.23) > 0.60 + rd * 0.035 && v < 0.8) return D[v < 0.5 ? 0 : 1];
    if (rv < 0.9 + v || (rv < 6 && v < 0.8 && noise(x * 0.27 + 9, z * 0.27) > 0.54 + rv * 0.03)) return R[(v * 40 % 4) | 0];
    if (h > 210) return v < ss(210, 330, h) ? R[(v * 53 % 4) | 0] : G[3];
    { const dr = noise(x * 0.045 + 40, z * 0.045), f = noise(x * 0.31 + 11, z * 0.31); if (dr < 0.44 && f > 0.50 && v < 0.55) return f > 0.70 && v < 0.24 ? D[v < 0.12 ? 0 : 1] : G[4]; if (dr > 0.56 && f < 0.40 && v < 0.7) return G[5]; } // dry patches with earth showing, and clover in the damp ones
    return G[n > 0.62 ? (v < 0.6 ? 2 : 0) : n < 0.36 ? (v < 0.6 ? 3 : 1) : v < 0.5 ? 0 : v < 0.8 ? 1 : 2];
  };

  // --- one square of ground: a smooth sheet with a skirt that hides the seam to coarser neighbours ---
  const chunk = (ox, oz, cell, N) => {
    const M = N + 5, F = new Float32Array(M * M), K = new Float32Array(M * M * 3);
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) F[j * M + i] = height(ox + (i - 2) * cell, oz + (j - 2) * cell);
    for (let j = 1; j < M - 1; j++) for (let i = 1; i < M - 1; i++) { const k = j * M + i, x = ox + (i - 2) * cell, z = oz + (j - 2) * cell, gx = (F[k + 1] - F[k - 1]) / (2 * cell), gz = (F[k + M] - F[k - M]) / (2 * cell), c = colour(x + .01, z + .01, F[k], max(abs(gx), abs(gz)), cell); let m = 1; if (cell >= 2) { const l = 1 / sqrt(gx * gx + gz * gz + 1); m = lerp(1, 0.7 + 0.55 * clamp((gx * 0.8 + 0.5 - gz * 0.12) * l, 0, 1), min(1, cell / 8)); } else m = contact(x, z); K[k * 3] = c[0] * m; K[k * 3 + 1] = c[1] * m; K[k * 3 + 2] = c[2] * m; }
    const n = N + 3, V = n * n, pos = new Float32Array(V * 3), nor = new Int8Array(V * 4), col = new Uint8Array(V * 4); let lo = 1e9, steep = 0; for (const h of F) lo = min(lo, h); for (let j = 1; j < M - 2; j++) for (let i = 1; i < M - 2; i++) { const k = j * M + i, s = max(abs(F[k + 1] - F[k]), abs(F[k + M] - F[k])); if (s > steep) steep = s; } lo = floor(lo) - 8; const drop = 1 + min(12, cell * .6) / cell;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const I = clamp(i, 1, N + 1), J = clamp(j, 1, N + 1), k = (J + 1) * M + I + 1, v = j * n + i, edge = i !== I || j !== J;
      pos[v * 3] = I - 1; pos[v * 3 + 1] = (F[k] + UP - lo) / cell - (edge ? drop : 0); pos[v * 3 + 2] = J - 1;
      const nx = F[k - 1] - F[k + 1], nz = F[k - M] - F[k + M], ny = 2 * cell, l = 127 / hypot(nx, ny, nz); nor[v * 4] = nx * l; nor[v * 4 + 1] = ny * l; nor[v * 4 + 2] = nz * l;
      for (let c = 0; c < 3; c++) { const q = k * 3 + c, m = M * 3; col[v * 4 + c] = min(255, (K[q] * 4 + (K[q - 3] + K[q + 3] + K[q - m] + K[q + m]) * 2 + K[q - m - 3] + K[q - m + 3] + K[q + m - 3] + K[q + m + 3]) / 16); } col[v * 4 + 3] = 255;
    }
    const idx = new Uint16Array((n - 1) * (n - 1) * 6); let e = 0;
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; if (abs(pos[a * 3 + 1] - pos[d * 3 + 1]) < abs(pos[b * 3 + 1] - pos[c * 3 + 1])) { idx[e++] = a; idx[e++] = c; idx[e++] = d; idx[e++] = a; idx[e++] = d; idx[e++] = b; } else { idx[e++] = a; idx[e++] = c; idx[e++] = b; idx[e++] = b; idx[e++] = c; idx[e++] = d; } }
    return { pos, nor, col, idx, y: lo, ch: cell, steep: steep / cell };
  };

  return { UP, stamp, mark, height, natural, roadD, rivD, crop, noise, fbm, hash, ss, clamp, lerp, chunk, paths, PLAZAS, WATER, FLOOR, TOP, CASTLE, RUINS, CABIN, fields: { fRiv, fRoad, S, X0, Z0, NX, NZ } };
}
