// 角色与小兵模型：全部由代码生成。人体用放样曲面，带平滑蒙皮；衣甲、头发、兵器各自成形。
(function (G) {
  const M = (G.M = G.M || {}), T = G.THREE, K = M.MK;
  const cs = {}; const C = (h) => cs[h] || (cs[h] = new T.Color(h)); const PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos;
  const cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), sm = (a, b, v) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t); }, lp = (a, b, t) => a + (b - a) * t;

  // —— 基础几何（缓存，合并时再复制变换） ——
  const cache = {}; const geo = (k, f) => cache[k] || (cache[k] = ((q) => (q.index ? q.toNonIndexed() : q))(f()));
  const g = {
    sph: (a = 16, b = 12) => geo(`s${a},${b}`, () => new T.SphereGeometry(1, Math.max(12, Math.round(a * 1.35)), Math.max(8, Math.round(b * 1.35)))),
    box: () => geo('b', () => { const s = new T.Shape(); const r = 0.06, a = 0.5 - r; s.moveTo(-a, -a); s.lineTo(a, -a); s.lineTo(a, a); s.lineTo(-a, a); const e = new T.ExtrudeGeometry(s, { depth: 1 - r * 2, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: 1 }); e.translate(0, 0, -(0.5 - r)); return e; }),
    cyl: (rt, rb, n = 12, open) => geo(`c${rt},${rb},${n},${open}`, () => new T.CylinderGeometry(rt, rb, 1, Math.max(n, n < 7 ? n : 12), 1, !!open)),
    cone: (n = 12) => geo(`k${n}`, () => new T.ConeGeometry(1, 1, n)),
    tor: (t, a = 20, arc = 6.2832) => geo(`t${t},${a},${arc}`, () => new T.TorusGeometry(1, t, 8, Math.max(a, 18), arc)),
    cap: (l) => geo(`p${l}`, () => new T.CapsuleGeometry(1, l, 5, 12)),
    lathe: (pts, n = 16) => geo('l' + n + pts.join(), () => new T.LatheGeometry((pts[0][1] > pts[pts.length - 1][1] ? pts.slice().reverse() : pts).map((p) => new T.Vector2(Math.max(p[0], 0.0001), p[1])), n)),
    vase: (pts, n = 30, k = 4) => geo('v' + n + k + pts.join(), () => { const o = [], L = pts.length; let q0 = pts[0][1] > pts[L - 1][1] ? pts.slice().reverse() : pts; const cv = new T.CatmullRomCurve3(q0.map((p) => new T.Vector3(p[0], p[1], 0)), false, 'centripetal'); for (const p of cv.getPoints((L - 1) * k)) o.push(new T.Vector2(Math.max(p.x, 0.0001), p.y)); return new T.LatheGeometry(o, n); }),
    ext: (pts, d, bev = 0.02) => geo('e' + d + bev + pts.join(), () => { const s = new T.Shape(pts.map((p) => new T.Vector2(p[0], p[1]))); const e = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: bev > 0, bevelSize: bev, bevelThickness: bev, bevelSegments: 1, curveSegments: 6 }); e.translate(0, 0, -d / 2); return e; }),
    dome: (th = 1.35, n = 18) => geo(`d${th},${n}`, () => new T.SphereGeometry(1, n, 8, 0, TAU, 0, th)),
    oct: () => geo('o', () => new T.OctahedronGeometry(1, 0)), ico: (d = 0) => geo('i' + d, () => new T.IcosahedronGeometry(1, d)),
  };
  M.geo = g;
  const m4 = new T.Matrix4(), q = new T.Quaternion(), e3 = new T.Euler(), v3 = new T.Vector3(), s3 = new T.Vector3(), n3 = new T.Matrix3(), hsl = {};
  const kindOf = {}; // 没写材质的零件按颜色猜：金色当金属，其余当布
  const guess = (c, d) => { const k = c + d; if (k in kindOf) return kindOf[k]; C(c).getHSL(hsl, T.SRGBColorSpace); return (kindOf[k] = hsl.h > 0.085 && hsl.h < 0.15 && hsl.s > 0.55 && hsl.l > 0.38 && hsl.l < 0.76 ? K.gold : d); };

  // 合并器：把一堆零件并成一个几何体，带颜色、材质编号、发光
  class Kit {
    constructor(def) { this.def = def || 0; this.P = []; this.N = []; this.K = []; this.GL = []; this.MT = []; this.bones = []; this.byName = {}; }
    bone(name, parent, x, y, z) { const p = parent ? this.byName[parent] : null; const b = { name, i: this.bones.length, parent: p ? p.i : -1, x, y, z, wx: x + (p ? p.wx : 0), wy: y + (p ? p.wy : 0), wz: z + (p ? p.wz : 0) }; this.bones.push(b); this.byName[name] = b; return this; }
    vert(x, y, z, nx, ny, nz, r, gg, b, gl, mt) { this.P.push(x, y, z); this.N.push(nx, ny, nz); this.K.push(r, gg, b); this.GL.push(gl); this.MT.push(mt); }
    // o: p 位置, r 旋转, s 缩放, gl 发光 0..1, top 顶部颜色(渐变), m 材质
    add(bone, gm, col, o = {}) {
      const b = this.byName[bone] || { i: 0, wx: 0, wy: 0, wz: 0 }; const p = o.p || [0, 0, 0], r = o.r || [0, 0, 0], s = typeof o.s === 'number' ? [o.s, o.s, o.s] : o.s || [1, 1, 1], mt = o.m === undefined ? guess(col, this.def) : o.m;
      m4.compose(v3.set(p[0] + b.wx, p[1] + b.wy, p[2] + b.wz), q.setFromEuler(e3.set(r[0], r[1], r[2])), s3.set(s[0], s[1], s[2])); n3.getNormalMatrix(m4);
      const pos = gm.attributes.position, nor = gm.attributes.normal, c0 = C(col), c1 = o.top ? C(o.top) : null, c = new T.Color(); if (!gm.boundingBox) gm.computeBoundingBox(); const y0 = gm.boundingBox.min.y, yh = gm.boundingBox.max.y - y0 || 1; const flip = s[0] * s[1] * s[2] < 0;
      for (let i = 0; i < pos.count; i++) { const k = flip ? i - (i % 3) + [0, 2, 1][i % 3] : i; const t = (pos.getY(k) - y0) / yh; v3.fromBufferAttribute(pos, k).applyMatrix4(m4); const x = v3.x, y = v3.y, z = v3.z; v3.fromBufferAttribute(nor, k).applyMatrix3(n3).normalize(); c.copy(c0); if (c1) c.lerp(c1, t); const ao = o.gl ? 1 : 0.78 + 0.22 * Math.min(1, t * 1.4); this.vert(x, y, z, v3.x, v3.y, v3.z, c.r * ao, c.g * ao, c.b * ao, o.gl || 0, mt); }
      return this;
    }
    mir(o) { const p = o.p || [0, 0, 0], r = o.r || [0, 0, 0], s = typeof o.s === 'number' ? [o.s, o.s, o.s] : o.s || [1, 1, 1]; return { ...o, s: [-s[0], s[1], s[2]], p: [-p[0], p[1], p[2]], r: [r[0], -r[1], -r[2]] }; }
    pair(bone, gm, col, o = {}) { this.add(bone + 'L', gm, col, o); return this.add(bone + 'R', gm, col, this.mir(o)); }
    both(bone, gm, col, o = {}) { this.add(bone, gm, col, o); return this.add(bone, gm, col, this.mir(o)); }
    // 曲面：f(u,v) 给位置；b(u,v) 给 [骨骼, 骨骼, 权重]；c(u,v) 给颜色或 [色, 色, t]；m 材质（可为函数）
    sheet(o) {
      const f = o.f, nu = o.nu, nv = o.nv, loc = o.at ? this.byName[o.at] : null, P = [], N = new Float32Array((nu + 1) * (nv + 1) * 3), id = (i, j) => j * (nu + 1) + i; let cx = 0, cy = 0, cz = 0;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = f(i / nu, j / nv); if (loc) { p[0] += loc.wx; p[1] += loc.wy; p[2] += loc.wz; } P.push(p); }
      const quad = [], nrm = (a, b, c) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; };
      const acc = (k, n) => { N[k * 3] += n[0]; N[k * 3 + 1] += n[1]; N[k * 3 + 2] += n[2]; }; let out = 0;
      for (let j = 0; j < nv; j++) { cx = cy = cz = 0; for (let i = 0; i < nu; i++) { const p = P[id(i, j)]; cx += p[0]; cy += p[1]; cz += p[2]; } cx /= nu; cy /= nu; cz /= nu; for (let i = 0; i < nu; i++) { const a = id(i, j), b = id(i + 1, j), c = id(i + 1, j + 1), d = id(i, j + 1), n1 = nrm(P[a], P[b], P[c]), n2 = nrm(P[a], P[c], P[d]); acc(a, n1); acc(b, n1); acc(c, n1); acc(a, n2); acc(c, n2); acc(d, n2); if (o.closed) { const p = P[a]; out += (n1[0] + n2[0]) * (p[0] - cx) + (n1[1] + n2[1]) * (p[1] - cy) + (n1[2] + n2[2]) * (p[2] - cz); } quad.push([i, j, a, b, c, d]); } }
      if (o.closed) for (let j = 0; j <= nv; j++) { const a = id(0, j) * 3, b = id(nu, j) * 3; for (let k = 0; k < 3; k++) { const s = N[a + k] + N[b + k]; N[a + k] = N[b + k] = s; } }
      const flip = (o.closed && out < 0) !== !!o.flip, sg = flip ? -1 : 1; for (let i = 0; i < P.length; i++) { const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; N[i * 3] *= sg / l; N[i * 3 + 1] *= sg / l; N[i * 3 + 2] *= sg / l; }
      const c = new T.Color(), cf = typeof o.c === 'function' ? o.c : () => o.c, mf = typeof o.m === 'function' ? o.m : () => (o.m === undefined ? this.def : o.m);
      for (const [i, j, a, b, cc, d] of quad) { const uc = (i + 0.5) / nu, vc = (j + 0.5) / nv, mt = mf(uc, vc); if (mt < 0) continue; const V = flip ? [[a, 0, 0], [cc, 1, 1], [b, 1, 0], [a, 0, 0], [d, 0, 1], [cc, 1, 1]] : [[a, 0, 0], [b, 1, 0], [cc, 1, 1], [a, 0, 0], [cc, 1, 1], [d, 0, 1]];
        for (const [k, du, dv] of V) { const u = (i + du) / nu, v = (j + dv) / nv, un = lp(u, uc, 0.04), vn = lp(v, vc, 0.04), col = cf(un, vn), p = P[k]; if (Array.isArray(col)) c.copy(C(col[0])).lerp(C(col[1]), cl(col[2])); else c.copy(C(col)); const ao = o.ao ? o.ao(u, v) : 1, fu = o.fuv ? o.fuv(p, u, v) : null; this.vert(p[0], p[1], p[2], N[k * 3], N[k * 3 + 1], N[k * 3 + 2], c.r * ao, c.g * ao, c.b * ao, o.gl || 0, mt); } }
      return this;
    }
    // 沿路径的管子：发绺、绳带、角。w 宽 t 厚，pr(v) 粗细曲线
    tube(o) {
      const pts = o.pts.map((p) => new T.Vector3(...p)), cv = new T.CatmullRomCurve3(pts), n = o.n || 8, S = []; const up = new T.Vector3(...(o.up || [0, 0, 1])); for (let i = 0; i <= n; i++) { const p = cv.getPoint(i / n), t = cv.getTangent(i / n), s = new T.Vector3().crossVectors(t, up).normalize(), b = new T.Vector3().crossVectors(s, t).normalize(); S.push([p, s, b]); }
      const pr = o.pr || ((v) => sin(cl(v * 0.93 + 0.07) * PI) ** 0.7), th = o.t === undefined ? o.w : o.t; const w = o.w; return this.sheet({ nu: o.k || 6, nv: n, closed: 1, at: o.at, b: o.b, c: o.c, m: o.m, gl: o.gl, ao: o.ao, f: (u, v) => { const [p, s, b] = S[Math.round(v * n)], a = u * TAU, r = Math.max(0.001, pr(v)); return [p.x + s.x * cos(a) * w * r + b.x * sin(a) * th * r, p.y + s.y * cos(a) * w * r + b.y * sin(a) * th * r, p.z + s.z * cos(a) * w * r + b.z * sin(a) * th * r]; } });
    }
    // 合并相同顶点并压缩属性，减少显卡负担
    geometry() {
      const n = this.MT.length, H = 1 << Math.ceil(Math.log2(n * 1.6 + 16)), tab = new Int32Array(H).fill(-1), idx = new Uint32Array(n), src = new Int32Array(n), key = new Int32Array(n * 5); let m = 0; const { P, N, K: KC, GL, MT } = this, q8 = (v) => Math.max(0, Math.min(255, Math.round(Math.sqrt(Math.max(0, v)) * 255)));
      for (let i = 0; i < n; i++) {
        const k0 = Math.round(P[i * 3] * 4096), k1 = Math.round(P[i * 3 + 1] * 4096), k2 = Math.round(P[i * 3 + 2] * 4096), k3 = (Math.round(N[i * 3] * 15) + 16) | ((Math.round(N[i * 3 + 1] * 15) + 16) << 6) | ((Math.round(N[i * 3 + 2] * 15) + 16) << 12) | (MT[i] << 18), k4 = (q8(KC[i * 3]) >> 3) | ((q8(KC[i * 3 + 1]) >> 3) << 5) | ((q8(KC[i * 3 + 2]) >> 3) << 10) | (Math.round(GL[i] * 15) << 15);
        let h = (Math.imul(k0, 73856093) ^ Math.imul(k1, 19349663) ^ Math.imul(k2, 83492791) ^ Math.imul(k3, 2654435761 | 0) ^ Math.imul(k4, 1597334677)) >>> 0; h = (h ^ (h >>> 15)) & (H - 1);
        for (;;) { const t = tab[h]; if (t < 0) { tab[h] = m; const o = m * 5; key[o] = k0; key[o + 1] = k1; key[o + 2] = k2; key[o + 3] = k3; key[o + 4] = k4; src[m] = i; idx[i] = m++; break; } const o = t * 5; if (key[o] === k0 && key[o + 1] === k1 && key[o + 2] === k2 && key[o + 3] === k3 && key[o + 4] === k4) { idx[i] = t; break; } h = (h + 1) & (H - 1); }
      }
      const ps = new Float32Array(m * 3), nr = new Int8Array(m * 4), cl8 = new Uint8Array(m * 4), gm = new Uint8Array(m * 4);
      for (let j = 0; j < m; j++) { const i = src[j]; for (let k = 0; k < 3; k++) { ps[j * 3 + k] = P[i * 3 + k]; nr[j * 4 + k] = Math.round(N[i * 3 + k] * 127); cl8[j * 4 + k] = q8(KC[i * 3 + k]); } cl8[j * 4 + 3] = 255; gm[j * 4] = MT[i]; gm[j * 4 + 1] = Math.round(GL[i] * 255); }
      const G0 = new T.BufferGeometry(), A = (nm, a, c, z) => G0.setAttribute(nm, new T.BufferAttribute(a, c, !!z)); A('position', ps, 3); A('normal', nr, 4, 1); A('color', cl8, 4, 1); A('aGM', gm, 4);
      G0.setIndex(new T.BufferAttribute(m < 65536 ? new Uint16Array(idx) : idx, 1)); G0.computeBoundingSphere(); this.tris = n / 3; this.verts = m; this.P = this.N = this.K = this.GL = this.MT = null; return G0;
    }
  }
  M.Kit = Kit;

  // 平滑插值的剖面曲线：keys = [[t, a, b, ...], ...]
  const prof = (keys, t) => { let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++; const A = keys[i], B = keys[i + 1], p0 = keys[Math.max(0, i - 1)], p3 = keys[Math.min(keys.length - 1, i + 2)], h = B[0] - A[0] || 1, k = cl((t - A[0]) / h); return A.slice(1).map((a, j) => { const b = B[j + 1], ma = (b - p0[j + 1]) / (B[0] - p0[0] || 1) * h, mb = (p3[j + 1] - a) / (p3[0] - A[0] || 1) * h, k2 = k * k, k3 = k2 * k; return (2 * k3 - 3 * k2 + 1) * a + (k3 - 2 * k2 + k) * ma + (-2 * k3 + 3 * k2) * b + (k3 - k2) * mb; }); };
  const gs = (x, s) => Math.exp(-(x * x) / (s * s)); M.prof = prof;

  function tassel(k, b, p, col, s = 1) { k.add(b, g.sph(8, 6), '#e0ac48', { p, s: 0.014 * s, m: K.gold }); for (let i = 0; i < 5; i++) { const a = i * 1.257; k.tube({ at: b, k: 4, n: 4, w: 0.006 * s, c: col, m: K.silk, pr: (v) => 0.7 + 0.5 * v, pts: [p, [p[0] + sin(a) * 0.008 * s, p[1] - 0.06 * s, p[2] + cos(a) * 0.008 * s], [p[0] + sin(a) * 0.018 * s, p[1] - 0.13 * s, p[2] + cos(a) * 0.018 * s]] }); } }
  const GD = '#dca545';
  function bellG() { return g.lathe([[0, 1], [0.25, 0.96], [0.5, 0.7], [0.6, 0.2], [0.72, -0.4], [1, -0.85], [0.95, -0.9], [0.6, -0.5]], 18); }
  M.bellG = bellG;
  function lantern(k, b, x, y, z, s, col) { k.sheet({ nu: 20, nv: 10, closed: 1, at: b, b, c: (u, v) => [col, '#ffe9a8', gs(v - 0.5, 0.4)], m: K.silk, gl: 0.95, f: (u, v) => { const a = u * TAU, r = s * (0.55 + 0.48 * sin(cl(v * 0.9 + 0.05) * PI)) * (1 - 0.04 * Math.abs(cos(a * 4))); return [x + sin(a) * r, y - s + v * s * 2, z + cos(a) * r]; } }); for (const q2 of [1, -1]) { k.add(b, g.cyl(q2 > 0 ? 0.8 : 1, q2 > 0 ? 1 : 0.8, 14), '#7a241c', { p: [x, y + s * 1.06 * q2, z], s: [s * 0.62, s * 0.18, s * 0.62], m: K.wood }); k.add(b, g.tor(0.1, 18), GD, { p: [x, y + s * 0.96 * q2, z], r: [PI / 2, 0, 0], s: s * 0.62, m: K.gold }); } for (let i = 0; i < 4; i++) { const a = i * PI / 2 + 0.4; k.tube({ at: b, b, k: 4, n: 8, w: s * 0.028, c: GD, m: K.gold, pr: () => 1, pts: [[x + sin(a) * s * 0.6, y + s, z + cos(a) * s * 0.6], [x + sin(a) * s * 1.05, y + s * 0.4, z + cos(a) * s * 1.05], [x + sin(a) * s * 1.05, y - s * 0.4, z + cos(a) * s * 1.05], [x + sin(a) * s * 0.6, y - s, z + cos(a) * s * 0.6]] }); } tassel(k, b, [x, y - s * 1.2, z], '#d8402c', s * 9); }
  M.lanternInto = lantern;

  // 实例化一个带骨骼的模型：英雄在 actor.js，野怪在 beasts.js
  M.makeRig = (kind, id, o = {}) => (kind === 'h' ? M.actorRig(o.r, id, o) : M.beastRig(id, o));

  // —— 姿势 ——
  const mix = (a, b, t) => a + (b - a) * t, ease = (t) => t * t * (3 - 2 * t), eo = (t) => 1 - (1 - t) ** 3;
  // 蓄力 -1，命中 1，再收回 0：蓄力慢入、出手极快、收招带惯性
  const keyed = (k, w, h) => { if (k < w) return -eo(k / w); if (k < h) { const q = (k - w) / (h - w); return mix(-1, 1, q * q * (1.6 - 0.6 * q)); } const q = (k - h) / (1 - h); return q < 0.2 ? 1 + 0.07 * sin(q * 5 * PI) : 1 - ease(Math.min(1, (q - 0.2) / 0.8)); };
  const SOFT = { skirt: [120, 13], cape: [70, 9], cape2: [55, 7], hair: [85, 9], lamp: [45, 4], back: [120, 14] };
  const tgt = {}; for (const n of ['hip', 'spine', 'head', 'hair', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'legL', 'shinL', 'legR', 'shinR', 'skirt', 'cape', 'cape2', 'back', 'wep', 'off', 'lamp']) tgt[n] = [0, 0, 0];
  const set = (n, x, y, z) => { const t = tgt[n]; t[0] = x || 0; t[1] = y || 0; t[2] = z || 0; }; let W = 0; const arm = (n, x, y, z) => { const o = tgt[n]; o[0] = mix(o[0], x, W); o[1] = mix(o[1], y || 0, W); o[2] = mix(o[2], z || 0, W); };
  // 站姿：重心压在一条腿上，肩胯反向倾斜。数值是相对基本姿势的目标角度，h 为 [胯左右, 胯高低]
  const CON = { hip: [0, 0.10, 0.075], legL: [0.03, 0.12, -0.125], shinL: [0.05], legR: [-0.24, -0.42, -0.19], shinR: [0.46], spine: [0, -0.06, -0.12], head: [0, 0, 0.055], h: [0.034, -0.012] };
  const STANCE = {
    smash: { hip: [0, 0.16, 0.03], legL: [-0.12, 0.3, 0.14], shinL: [0.16], legR: [0.16, -0.42, -0.17], shinR: [0.14], spine: [-0.03, -0.1, -0.05], head: [0.02, -0.06, 0.02], armL: [0.32, 0, 0.66], foreL: [-0.42, 0, -1.32], h: [0.02, -0.022] },
    punch: { hip: [-0.05, 0.1, 0.05], legL: [-0.05, 0.32, 0.10], shinL: [0.12], legR: [0.05, -0.38, -0.2], shinR: [0.12], spine: [-0.04, -0.06, -0.09], head: [0.06, 0, 0.09], armL: [0.3, 0, 0.62], foreL: [-0.55, 0, -1.2], armR: [-0.12, 0, -0.34], foreR: [-0.42], wep: [0.58], h: [0.03, -0.02] },
    dual: { hip: [0.05, 0.42, 0.02], legL: [-0.62, 0.05, 0.10], shinL: [0.78], legR: [0.34, -0.55, -0.16], shinR: [0.44], spine: [0.20, -0.22, -0.04], head: [-0.2, -0.2, 0.02], armL: [-0.15, 0, 0.62], foreL: [-1.05], armR: [0.5, 0, -0.58], foreR: [-0.95], wep: [0.62], off: [0.42], h: [0, -0.078] },
    stab: { ...CON, armR: [0.06, 0, -0.46], foreR: [-0.34], wep: [0.72, 0.1], armL: [-0.62, 0, 0.52], foreL: [-1.95, 0, -0.35] },
    brush: { hip: [0, 0.05, 0.04], legL: [0.02, 0.15, -0.03], shinL: [0.04], legR: [-0.12, -0.38, -0.12], shinR: [0.22], spine: [-0.02, -0.03, -0.06], head: [0.02, 0, 0.03], armR: [0.02, 0, -0.62], foreR: [-1.3, 0, -0.12], wep: [-0.04, -0.80, 0], armL: [0.55, 0, 0.36], foreL: [-0.25, 0, -1.35], h: [0.02, -0.006], slide: 0.47 },
    cast: { ...CON, armR: [0.02, 0, -0.62], foreR: [-1.3, 0, -0.12], wep: [-0.02, -0.88, 0], armL: [-0.42, 0, 0.46], foreL: [-1.32, 0, 0.18], handL: [0, 0, -0.9], slide: 0.47 },
    bow: { ...CON, armR: [0.36, 0, -0.66], foreR: [-0.45, 0, 1.36], armL: [-0.5, 0, 0.42], foreL: [-0.62], off: [1.05] },
    gun: { hip: [0, -0.12, -0.05], legL: [-0.1, 0.42, 0.15], shinL: [0.22], legR: [0.08, -0.32, -0.13], shinR: [0.1], spine: [-0.05, 0.1, 0.09], head: [0.02, -0.08, -0.10], h: [-0.02, -0.018] },
    heavy: { hip: [0, 0.1, 0.02], legL: [-0.08, 0.28, 0.14], shinL: [0.14], legR: [0.08, -0.3, -0.16], shinR: [0.14], spine: [0.06, -0.08, -0.03], head: [-0.04, 0, 0], armL: [-0.12, 0, 0.44], foreL: [-0.7, 0, -0.2], armR: [0.05, 0, -0.5], foreR: [-0.85, 0, 0.2], h: [0, -0.03] },
  };
  // st: {move 0..1, act, k 0..1, dead 0..1, stun, spin, dash, glide, idle}
  M.pose = function (rig, st, dt, time) {
    if (rig.kind === 'm') return M.beastPose(rig, st, dt, time);
    const B = rig.B; for (const n in tgt) { const t = tgt[n]; t[0] = t[1] = t[2] = 0; } rig.phase += dt * (st.moveRate || 0); const p = rig.phase, m = st.move, s = sin(p), c = cos(p), br = sin(time * 2.1 + rig.s * 9) * 0.03; let hipY = 0, hipX = 0, hipZ = 0, slide = 0;
    {
      const heavy = rig.def.heavy, run = m, R1 = heavy ? 0.6 : 1, idle = 1 - run, sw = sin(time * 1.05 + rig.s * 5);
      // 跑动：髋带动，肩反拧，膝盖折叠
      set('hip', 0.06 * run, s * 0.2 * run * R1 + sw * 0.03 * idle, c * 0.05 * run); set('legL', s * 1.02 * run * R1 - 0.12 * run + 0.06 * idle, 0.1 * idle, 0.07 * idle); set('legR', -s * 1.02 * run * R1 - 0.12 * run - 0.08 * idle, -0.14 * idle, -0.07 * idle); set('shinL', (0.18 + Math.max(0, -c * 0.9 - s * 0.35) * 1.55) * run * R1 + 0.05 * idle); set('shinR', (0.18 + Math.max(0, c * 0.9 + s * 0.35) * 1.55) * run * R1 + 0.1 * idle); set('spine', 0.03 + 0.2 * run + br, -s * 0.34 * run * R1 + sw * 0.04 * idle, -c * 0.03 * run); set('head', -0.03 - 0.16 * run + br * 0.5, s * 0.16 * run + sin(time * 0.6 + rig.s * 5) * 0.16 * idle, 0); hipY = (Math.abs(c) * 0.075 - 0.045) * run + br * 0.25; hipX = sw * 0.012 * idle;
      set('armL', -s * 0.85 * run + 0.06, 0, 0.2 + 0.03 * sw); set('armR', s * 0.7 * run - 0.08, 0, -0.2); set('foreL', -0.32 - 0.85 * run); set('foreR', -0.45 - 0.55 * run); set('wep', 0.35, 0, 0); set('off', 0.35, 0, 0);
      if (rig.carry === 'shoulder') { set('armR', 0.3 + s * 0.12 * run, 0, -0.3); set('foreR', -2.15 + br); set('wep', -0.55, 0, 0.06); } if (rig.atk === 'dual') { set('armL', 0.35 - s * 0.35 * run, 0, 0.42); set('armR', 0.35 + s * 0.35 * run, 0, -0.42); set('foreL', -0.75); set('foreR', -0.75); set('wep', 0.75 + 0.5 * run, 0, 0); set('off', 0.75 + 0.5 * run, 0, 0); }
      if (rig.atk === 'bow') { set('armL', -0.45 - s * 0.25 * run, 0, 0.3); set('foreL', -0.6); set('off', 1.0, 0, 0); } if (rig.atk === 'gun') { set('armR', -0.5 + s * 0.12 * run, 0, -0.12); set('foreR', -0.85); set('armL', -0.75 + s * 0.12 * run, -0.35, 0.05); set('foreL', -1.05); set('wep', 1.25, 0, 0); } if (rig.atk === 'cast' || rig.atk === 'brush') { set('armR', -0.42 + s * 0.2 * run, 0, -0.3); set('foreR', -0.8); set('wep', -0.35 + 0.25 * run, 0, 0); set('armL', 0.05 - s * 0.6 * run, 0, 0.26); }
      if (heavy) { set('armL', -s * 0.55 * run, 0, 0.32); set('armR', s * 0.55 * run, 0, -0.32); set('foreL', -0.42); set('foreR', -0.42); hipX = s * 0.05 * run; }
      set('skirt', -0.04 - 0.2 * run, 0, s * 0.08 * run); set('cape', 0.1 + 0.75 * run + sin(time * 2.6) * 0.05, 0, s * 0.1 * run + sin(time * 1.7) * 0.03); set('cape2', 0.08 + 0.3 * run + sin(time * 2.6 - 1.1) * 0.1 * (1 + run)); set('hair', 0.04 + 0.5 * run + sin(time * 2.3) * 0.05, 0, s * 0.14 * run + sin(time * 1.4) * 0.04); set('lamp', sin(time * 2.4 + p) * 0.14 - 0.4 * run, 0, s * 0.12 * run); set('back', 0.05 * run, 0, s * 0.03 * run);
      const SN = STANCE[heavy ? 'heavy' : rig.atk]; if (SN && idle > 0.01) { const j = idle * idle; for (const n in SN) { const q = SN[n]; if (n === 'h') { hipX += q[0] * j; hipY += q[1] * j; continue; } if (n === 'slide') { slide = st.act ? 0 : q * j; continue; } const t = tgt[n]; for (let i = 0; i < 3; i++) t[i] = mix(t[i], (q[i] || 0) + (n === 'spine' ? (i ? sw * 0.03 : br + 0.02) : n === 'head' && i === 0 ? br * 0.5 : n === 'foreL' || n === 'foreR' ? br * 0.6 : 0), j); } if (st.look !== undefined) tgt.head[1] += st.look; }
      if (st.act) { const hk = st.hk || 0.42, k = Math.min(1, st.k), a = keyed(k, hk * 0.62, hk), alt = st.swing % 2 ? 1 : -1, ty = st.act === 'atk' ? rig.atk : st.pose || rig.atk, u = a < 0 ? -a : 0, d = a > 0 ? a : 0; W = Math.min(1, Math.abs(a) * 1.35);
        if (ty === 'smash') { arm('armR', -2.75 * u - 0.75 * d, 0, -0.1); arm('armL', -2.5 * u - 0.85 * d, 0, 0.1); arm('foreR', -0.95 * u - 0.12 * d); arm('foreL', -0.95 * u - 0.3 * d); arm('wep', -0.95 * u + 0.85 * d); arm('spine', -0.38 * u + 0.72 * d, -0.45 * u + 0.4 * d); arm('head', 0.2 * u - 0.45 * d); tgt.legL[0] = mix(tgt.legL[0], -0.75, d * idle); tgt.shinL[0] = mix(tgt.shinL[0], 0.75, d * idle); tgt.legR[0] = mix(tgt.legR[0], 0.45, d * idle); hipY -= d * 0.13; hipZ = 0.16 * d - 0.05 * u; }
        else if (ty === 'punch') { const L = alt > 0 ? 'L' : 'R', R = alt > 0 ? 'R' : 'L', sg = alt; arm('arm' + R, 0.85 * u - 1.6 * d, 0, (-0.55 * u + 0.12 * d) * sg); arm('fore' + R, -1.8 * u - 0.05 * d); arm('arm' + L, -0.7, 0, 0.45 * sg); arm('fore' + L, -1.6); arm('spine', 0.22 * d, a * 0.8 * sg); arm('hip', 0, a * 0.35 * sg); arm('head', 0, -a * 0.75 * sg); hipZ = 0.18 * d - 0.06 * u; hipY -= 0.05 * d; }
        else if (ty === 'dual') { const R = alt > 0 ? 'R' : 'L', L = alt > 0 ? 'L' : 'R', sg = alt; arm('arm' + R, -2.35 * u - 0.55 * d, 1.0 * d * sg, (-0.75 * u + 0.55 * d) * sg); arm('fore' + R, -0.9 * u - 0.1 * d); arm(alt > 0 ? 'wep' : 'off', 0.1 * u + 1.0 * d); arm('arm' + L, 0.5, 0, 0.7 * sg); arm('spine', 0.28 * d, a * 0.95 * sg); arm('hip', 0, a * 0.4 * sg); arm('head', 0, -a * 0.8 * sg); hipZ = 0.2 * d; hipY -= 0.07 * d; }
        else if (ty === 'stab') { arm('armR', 0.55 * u - 1.52 * d, 0, -0.45 * u + 0.1 * d); arm('foreR', -2.0 * u - 0.02 * d); arm('wep', 1.4 * u + 1.52 * d); arm('armL', -0.7, 0, 0.9); arm('foreL', -0.5); arm('spine', 0.2 * d, a * 0.72); arm('head', 0, -a * 0.6); tgt.legL[0] = mix(tgt.legL[0], -0.7, d * idle); tgt.shinL[0] = mix(tgt.shinL[0], 0.6, d * idle); tgt.legR[0] = mix(tgt.legR[0], 0.5, d * idle); hipZ = 0.24 * d - 0.05 * u; hipY -= 0.08 * d; }
        else if (ty === 'bow') { W = Math.min(1, u * 1.6 + d * 1.35); arm('armL', -1.52, -0.12, 0.1); arm('foreL', -0.05); arm('off', 1.52); arm('armR', -1.42, 0.55 * u - 0.5 * d, -0.25 - 0.5 * d); arm('foreR', -2.2 * u - 0.9 * d); arm('spine', -0.05 * d, -0.5); arm('head', 0, 0.42); hipZ = -0.05 * d; }
        else if (ty === 'gun') { arm('armR', -1.35 - d * 0.45); arm('foreR', -0.15 - 0.3 * d); arm('wep', 1.5 - 0.3 * d); arm('armL', -1.25, -0.5, 0); arm('foreL', -0.5); arm('spine', u * 0.12 - d * 0.2, 0.15); hipZ = -0.12 * d; }
        else { arm('armR', -2.45 * u - 1.38 * d, 0, -0.55 * u + 0.1 * d); arm('foreR', -0.7 * u - 0.15 * d); arm('wep', -0.5 * u + 1.1 * d); arm('armL', -0.6 * u - 1.3 * d, 0, 0.6); arm('foreL', -0.5 * u - 0.2 * d); arm('spine', -0.14 * u + 0.24 * d, a * 0.5); arm('head', -0.15 * u, -a * 0.35); hipZ = 0.1 * d; hipY += 0.05 * u; } }
      if (st.recall) { set('armL', -2.4 + sin(time * 2) * 0.1, 0, 0.5); set('armR', -2.4 - sin(time * 2) * 0.1, 0, -0.5); set('foreL', -0.4); set('foreR', -0.4); set('head', -0.35); hipY += 0.18 + sin(time * 2.5) * 0.05; set('legL', 0.12); set('legR', -0.05); set('shinL', 0.3); set('shinR', 0.35); }
      if (st.stun) { set('head', 0.4, sin(time * 5) * 0.3, 0.2); set('spine', 0.3, 0, sin(time * 5) * 0.08); set('armL', 0.1, 0, 0.1); set('armR', 0.1, 0, -0.1); } if (st.dash) { set('spine', 0.75); set('head', -0.5); set('armL', 0.95, 0, 0.4); if (!st.act) set('armR', 0.95, 0, -0.4); set('legL', -0.9); set('shinL', 1.0); set('legR', 0.75); set('shinR', 0.35); set('cape', 1.35); set('cape2', 0.3); set('hair', 1.1); set('skirt', -0.6); hipY -= 0.14; } if (st.glide) { set('armL', -2.8, 0, 0.3); set('armR', -2.8, 0, -0.3); set('foreL'); set('foreR'); set('legL', 0.4); set('legR', 0.2); hipY += 0.9; }
      if (st.win) { const b = Math.abs(sin(time * 4)); hipY += b * 0.12; set('armR', -2.7, 0, -0.3); set('foreR', -0.2); set('armL', -0.4, 0, 0.6); set('foreL', -1.4); }
    }
    if (rig.actor) return M.actorPose(rig, tgt, hipX, hipY, hipZ, slide, st, dt, time);
    const kf = 1 - Math.exp(-dt * (st.act ? 34 : 17)), sd = Math.min(dt, 0.034), N = rig.names; for (let i = 0; i < N.length; i++) { const n = N[i], b = B[n], t = tgt[n]; if (!t || n === 'root') continue; const r = b.rotation, sf = SOFT[n];
      if (sf) { const v = b.userData.v; v[0] += ((t[0] - r.x) * sf[0] - v[0] * sf[1]) * sd; v[1] += ((t[1] - r.y) * sf[0] - v[1] * sf[1]) * sd; v[2] += ((t[2] - r.z) * sf[0] - v[2] * sf[1]) * sd; r.set(r.x + v[0] * sd, r.y + v[1] * sd, r.z + v[2] * sd); } else r.set(r.x + (t[0] - r.x) * kf, r.y + (t[1] - r.y) * kf, r.z + (t[2] - r.z) * kf); }
    // 长杆兵器拄地时，手往上握
    if (B.wep && (slide || rig.slide)) { const w = B.wep, o = w.userData.o; rig.slide = (rig.slide || 0) + (slide - (rig.slide || 0)) * kf; if (Math.abs(rig.slide) < 0.002) rig.slide = 0; v3.set(0, 0, -rig.slide).applyEuler(w.rotation); w.position.set(o.x + v3.x, o.y + v3.y, o.z + v3.z); }
    const h = B.hip, o = h.userData.o; h.position.y += (o.y + hipY - h.position.y) * kf; h.position.z += (o.z + hipZ - h.position.z) * kf; h.position.x += (o.x + hipX - h.position.x) * kf; const d = st.dead || 0, r = B.root; r.rotation.x = -ease(Math.min(1, d * 2.2)) * 1.5; r.position.y = d > 0 ? 0.12 * Math.min(1, d * 3) - Math.max(0, d - 0.6) * 1.8 : 0;
  };
})(typeof window !== 'undefined' ? window : globalThis);
