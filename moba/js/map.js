// 地图：可行走区域由一组胶囊形走廊和圆形空地拼成，左右两半按 180° 旋转对称。
// field[i] > 0 表示可行走，数值约等于到墙的距离；< 0 表示在墙里。
(function (G) {
  const M = (G.M = G.M || {});
  const W = 176, H = 104, CELL = 0.5;
  const NX = W / CELL + 1, NZ = H / CELL + 1;
  const HX = W / 2, HZ = H / 2;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  // 两点距离：比 Math.hypot 快得多，逻辑里每秒要算几万次
  const hyp = (M.hyp = (x, z) => Math.sqrt(x * x + z * z));
  M.clamp = clamp; M.lerp = lerp; M.smooth = smooth;
  M.dist = (a, b) => hyp(a.x - b.x, a.z - b.z);
  M.rng = function (seed) { let s = seed >>> 0 || 1; return () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

  // 值噪声，给墙边和地面颜色用
  function hash(x, y) { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function noise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }
  M.noise = noise;
  M.fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1 + 7, y * 2.1 + 3) * 0.3 + noise(x * 4.3 + 1, y * 4.3 + 9) * 0.15;

  // —— 左半边的布局，右半边旋转得到 ——
  const TOP = [[-58, -3], [-56, -15], [-49, -27], [-38, -34.5], [-22, -38.5], [0, -40], [22, -38.5], [38, -34.5], [49, -27], [56, -15], [58, -3]];
  const MID = [[-58, 0], [58, 0]];
  const BOT = [[-58, 3], [-56, 15], [-49, 27], [-38, 34.5], [-22, 38.5], [0, 40], [22, 38.5], [38, 34.5], [49, 27], [56, 15], [58, 3]];
  const RIVER = [[0, -40], [-3, -32], [-4, -22], [-1, -12], [0, 0], [1, 12], [4, 22], [3, 32], [0, 40]];

  const half = {
    paths: [
      // 北侧野区
      [[-54, -11], [-44, -15], [-33, -21], [-19, -13], [-2, -14]],
      [[-33, -21], [-33, -35]],
      [[-33, -21], [-19, -27], [-4, -29]],
      [[-19, -27], [-16, -38]],
      [[-19, -13], [-22, 0]],
      [[-44, -15], [-40, 0]],
      // 南侧野区
      [[-54, 11], [-45, 17], [-31, 20], [-17, 13], [0, 13]],
      [[-31, 20], [-36, 34]],
      [[-31, 20], [-19, 28], [-6, 31], [3, 31]],
      [[-19, 28], [-21, 38]],
      [[-17, 13], [-15, 0]],
      [[-45, 17], [-37, 9], [-34, 0]],
    ],
    clear: [[-67, 0, 14.5], [-78, 0, 6.5], [-33, -21, 5.2], [-46, -16, 4.2], [-19, -13, 4.4], [-31, 20, 5.2], [-46, 17.5, 4.2], [-17, 13.5, 4.4], [-19, 28, 4], [-20, -27, 3.6], [-6.5, 22, 6.2]],
    pillars: [[-71, -8.5, 1.5], [-71, 8.5, 1.5], [-9.5, -20, 1.6], [-26, -7.5, 1.2], [-27, 7.5, 1.3]],
    bushes: [
      [-10, -36.2, 2.3], [-32, -38.8, 2], [-9, 42, 2.2], [-30, 33.2, 2],            // 边路
      [-11, -3.9, 1.7], [-28, 4, 1.7],                                                  // 中路两侧
      [-6.2, -9.6, 1.9], [-7.2, 14.8, 1.8], [-26, -24.6, 1.9], [-24.6, 15.6, 1.9],     // 野区路口
      [-39, -20.4, 1.7], [-38.5, 21, 1.8], [-6.5, -26.6, 1.9], [-12.5, 29.2, 1.9], [-20, 0, 0],
    ].filter((b) => b[2] > 0),
    camps: [
      { type: 'indigo', x: -33, z: -21 }, { type: 'inkstone', x: -46.5, z: -16.5 }, { type: 'deer', x: -19, z: -13.4 },
      { type: 'cinnabar', x: -31, z: 20.4 }, { type: 'bamboo', x: -46.5, z: 18 }, { type: 'cricket', x: -17, z: 13.8 },
    ],
    towers: [
      { lane: 0, tier: 1, x: -24, z: -36 }, { lane: 0, tier: 2, x: -43.5, z: -29.2 }, { lane: 0, tier: 3, x: -58.5, z: -12.8 },
      { lane: 1, tier: 1, x: -18.5, z: 2.5 }, { lane: 1, tier: 2, x: -35, z: -2.5 }, { lane: 1, tier: 3, x: -53, z: 2.6 },
      { lane: 2, tier: 1, x: -24, z: 36 }, { lane: 2, tier: 2, x: -43.5, z: 29.2 }, { lane: 2, tier: 3, x: -58.5, z: 12.8 },
    ],
  };
  const flipP = (p) => [-p[0], -p[1]].concat(p.slice(2));
  const LANE_R = 4.6;

  function segD(px, pz, a, b) {
    const dx = b[0] - a[0], dz = b[1] - a[1]; const l2 = dx * dx + dz * dz;
    const t = l2 ? clamp(((px - a[0]) * dx + (pz - a[1]) * dz) / l2, 0, 1) : 0;
    return hyp(px - a[0] - dx * t, pz - a[1] - dz * t);
  }
  function polyD(px, pz, pts) { let m = 1e9; for (let i = 0; i < pts.length - 1; i++) { const d = segD(px, pz, pts[i], pts[i + 1]); if (d < m) m = d; } return m; }

  function rawField(x, z) {
    // 噪声也要旋转对称，保证两边公平
    const s = x < 0 || (x === 0 && z < 0) ? 1 : -1, nx = x * s, nz = z * s;
    let d = -1e9;
    const lanes = Math.min(polyD(x, z, TOP), polyD(x, z, MID), polyD(x, z, BOT));
    d = Math.max(d, LANE_R - lanes, 4.5 - polyD(x, z, RIVER));
    for (const p of half.paths) { d = Math.max(d, 2.7 - polyD(x, z, p), 2.7 - polyD(-x, -z, p)); }
    for (const c of half.clear) { d = Math.max(d, c[2] - hyp(x - c[0], z - c[1]), c[2] - hyp(-x - c[0], -z - c[1])); }
    if (Math.abs(x) < 52 && lanes > 3.6) d += (noise(nx * 0.35 + 50, nz * 0.35 + 50) - 0.5) * 1.5;
    for (const c of half.pillars) { d = Math.min(d, hyp(x - c[0], z - c[1]) - c[2], hyp(-x - c[0], -z - c[1]) - c[2]); }
    return clamp(d, -9, 9);
  }

  const field = new Float32Array(NX * NZ);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) field[j * NX + i] = rawField(i * CELL - HX, j * CELL - HZ);

  // 太薄的墙立不起来，看着像草地却走不过去：薄于一米的整段打通
  const disc = (r) => { const k = Math.ceil(r / CELL), L = []; for (let b = -k; b <= k; b++) for (let a = -k; a <= k; a++) { const l = hyp(a, b) * CELL; if (l <= r) L.push([a, b, l]); } return L; };
  const scan = (D, o, f) => { const i = o % NX, j = (o / NX) | 0; for (const [a, b, l] of D) { const u = i + a, v = j + b; if (u >= 0 && v >= 0 && u < NX && v < NZ) f(v * NX + u, l); } };
  const thick = (r) => { const D = disc(r), T = new Float32Array(NX * NZ); for (let o = 0; o < T.length; o++) { let m = 0; if (field[o] < 0) { m = -field[o]; if (m < 1.2) scan(D, o, (q) => { if (-field[q] > m) m = -field[q]; }); } T[o] = m; } return T; };
  { const T = thick(0.8), near = new Set(), D = disc(3), D2 = disc(2.2); for (let o = 0; o < T.length; o++) if (field[o] < 0 && T[o] < 0.5) scan(D2, o, (q) => near.add(q));
    const wall = field.map((d, o) => (d < 0 && T[o] >= 0.5 ? d : 1)); for (const o of near) { if (wall[o] < 0) continue; let d = 2.4; scan(D, o, (q, l) => { if (wall[q] < 0) d = Math.min(d, l + wall[q]); }); if (d > field[o]) field[o] = d; } }
  // 画面用的墙深：窄墙按自己的厚度拉伸，照样能立到该有的高度
  const deep = field.slice(); { const T = thick(2); for (let o = 0; o < T.length; o++) if (T[o] > 0 && T[o] < 1.2) deep[o] *= 1.2 / T[o]; }

  const pick = (F) => (x, z) => {
    const fx = (x + HX) / CELL, fz = (z + HZ) / CELL;
    if (fx < 0 || fz < 0 || fx >= NX - 1 || fz >= NZ - 1) return -9;
    const i = fx | 0, j = fz | 0, a = fx - i, b = fz - j, k = j * NX + i;
    return (F[k] * (1 - a) + F[k + 1] * a) * (1 - b) + (F[k + NX] * (1 - a) + F[k + NX + 1] * a) * b;
  };
  const at = pick(field), look = pick(deep);
  // 把点推回可行走区域，沿墙滑动就靠它
  function resolve(p, r) {
    for (let n = 0; n < 5; n++) {
      const d = at(p.x, p.z); if (d >= r) return p;
      const e = 0.35; let gx = at(p.x + e, p.z) - at(p.x - e, p.z), gz = at(p.x, p.z + e) - at(p.x, p.z - e);
      const l = hyp(gx, gz); if (l < 1e-4) { gx = -p.x; gz = -p.z; const q = hyp(gx, gz) || 1; p.x += gx / q * 0.5; p.z += gz / q * 0.5; continue; }
      const push = Math.min(r - d + 0.01, 1.5); p.x += gx / l * push; p.z += gz / l * push;
    }
    return p;
  }
  function los(x0, z0, x1, z1, lim) {
    lim = lim === undefined ? -0.5 : lim;
    const l = hyp(x1 - x0, z1 - z0), n = Math.ceil(l / 0.6);
    for (let i = 1; i < n; i++) { const t = i / n; if (at(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t) < lim) return false; }
    return true;
  }

  // —— A* 寻路，1 米一格 ——
  const GX = W, GZ = H, walk = new Uint8Array(GX * GZ);
  for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) { const d = at(i + 0.5 - HX, j + 0.5 - HZ); walk[j * GX + i] = d > 0.55 ? (d > 1.3 ? 1 : 2) : 0; }
  const gs = new Float32Array(GX * GZ), from = new Int32Array(GX * GZ), stamp = new Int32Array(GX * GZ), done = new Int32Array(GX * GZ); let run = 0;
  const heapK = [], heapF = [];
  function hpush(k, f) { let i = heapK.length; heapK.push(k); heapF.push(f); while (i > 0) { const p = (i - 1) >> 1; if (heapF[p] <= f) break; heapK[i] = heapK[p]; heapF[i] = heapF[p]; i = p; } heapK[i] = k; heapF[i] = f; }
  function hpop() {
    const top = heapK[0], k = heapK.pop(), f = heapF.pop(), n = heapK.length; if (!n) return top;
    let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && heapF[c + 1] < heapF[c]) c++; if (heapF[c] >= f) break; heapK[i] = heapK[c]; heapF[i] = heapF[c]; i = c; }
    heapK[i] = k; heapF[i] = f; return top;
  }
  function nearestWalk(x, z) {
    let i = clamp(Math.floor(x + HX), 0, GX - 1), j = clamp(Math.floor(z + HZ), 0, GZ - 1);
    if (walk[j * GX + i]) return j * GX + i;
    for (let r = 1; r < 14; r++) { let best = -1, bd = 1e9; for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= GX || v >= GZ || !walk[v * GX + u]) continue; const d = a * a + b * b; if (d < bd) { bd = d; best = v * GX + u; } } if (best >= 0) return best; }
    return -1;
  }
  function path(x0, z0, x1, z1) {
    if (los(x0, z0, x1, z1, 0.45)) return [{ x: x1, z: z1 }];
    const s = nearestWalk(x0, z0), g = nearestWalk(x1, z1); if (s < 0 || g < 0) return [{ x: x1, z: z1 }];
    run++; heapK.length = heapF.length = 0; const gi = g % GX, gj = (g / GX) | 0;
    gs[s] = 0; stamp[s] = run; from[s] = -1; hpush(s, 0); let ok = false;
    while (heapK.length) {
      const k = hpop(); if (done[k] === run) continue; done[k] = run; if (k === g) { ok = true; break; }
      const i = k % GX, j = (k / GX) | 0;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        if (!a && !b) continue; const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= GX || v >= GZ) continue; const q = v * GX + u; if (!walk[q] || done[q] === run) continue;
        if (a && b && (!walk[j * GX + u] || !walk[v * GX + i])) continue;
        const c = gs[k] + (a && b ? 1.414 : 1) * (walk[q] === 2 ? 1.6 : 1);
        if (stamp[q] !== run || c < gs[q]) { stamp[q] = run; gs[q] = c; from[q] = k; hpush(q, c + hyp(u - gi, v - gj)); }
      }
    }
    if (!ok) return [{ x: x1, z: z1 }];
    const cells = []; for (let k = g; k >= 0; k = from[k]) cells.push({ x: (k % GX) + 0.5 - HX, z: ((k / GX) | 0) + 0.5 - HZ });
    cells.reverse(); if (at(x1, z1) > 0.4) cells.push({ x: x1, z: z1 });
    const out = []; let cx = x0, cz = z0, i = 0;
    while (i < cells.length) { let j = Math.min(cells.length - 1, i + 26); while (j > i && !los(cx, cz, cells[j].x, cells[j].z, 0.5)) j--; out.push(cells[j]); cx = cells[j].x; cz = cells[j].z; i = j + 1; }
    return out;
  }

  const both = (arr, f) => arr.map((a) => f(a, 0)).concat(arr.map((a) => f(a, 1)));
  const bushes = half.bushes.concat(half.bushes.map(flipP)).concat([[2.6, -37.2, 0], [0, 0, 0]].filter((b) => b[2] > 0)).map((b, i) => ({ id: i + 1, x: b[0], z: b[1], r: b[2] }));
  function bushAt(x, z) { for (const b of bushes) if ((x - b.x) * (x - b.x) + (z - b.z) * (z - b.z) < b.r * b.r) return b.id; return 0; }

  M.map = {
    W, H, HX, HZ, CELL, NX, NZ, field, at, look, resolve, los, path, bushAt, bushes, polyD, LANE_R,
    lanes: [TOP, MID, BOT], river: RIVER, paths: both(half.paths, (p, t) => (t ? p.map(flipP) : p)),
    clear: half.clear.concat(half.clear.map(flipP)), pillars: half.pillars.concat(half.pillars.map(flipP)),
    // 敌方的上路塔由我方下路塔旋转得到，路的编号要对调
    towers: both(half.towers, (t, k) => (k ? { lane: 2 - t.lane, tier: t.tier, x: -t.x, z: -t.z, team: 1 } : { ...t, team: 0 })),
    camps: both(half.camps, (c, k) => (k ? { type: c.type, x: -c.x, z: -c.z, side: 1 } : { ...c, side: 0 })),
    core: [{ x: -65, z: 0 }, { x: 65, z: 0 }],
    fountain: [{ x: -79, z: 0 }, { x: 79, z: 0 }],
    pits: { carp: { x: -6.8, z: 22 }, kiln: { x: 6.8, z: -22 } },
    drift: [{ x: -3.8, z: -31 }, { x: 3.8, z: 31 }],
    laneDist(x, z) { return Math.min(polyD(x, z, TOP), polyD(x, z, MID), polyD(x, z, BOT)); },
  };
})(typeof window !== 'undefined' ? window : globalThis);
