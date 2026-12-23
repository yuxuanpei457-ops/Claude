// 英雄动作：普攻三连和每个技能各有一段，由几个关键姿势连成（数据在 moves.js）。
// 关键姿势只写手脚放在哪、兵器指向哪、身子怎么拧，关节角度当场解出来，所以脚踩得住地，兵器能划出完整的弧线。
(function (G) {
  const M = (G.M = G.M || {}), T = G.THREE; const { sin, cos, min, max, abs, PI, exp, sqrt, acos, atan2 } = Math, TAU = PI * 2;
  const lim = (x, a, b) => (x < a ? a : x > b ? b : x), ss = (a, b, x) => { x = lim((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

  // —— 姿势的写法 ——（身体坐标：x 左为正，y 向上，z 朝前；单位大约是米，肩高 1.4）
  // o 全身位移[左右,跳起,前后]  t 全身转角  h 胯的位移  H 胯的转角[前俯,左拧,右倾]  s 腰背转角  d 头
  // R L 右手、左手掌心的位置  r l 右手、左手兵器的朝向  w W 左手也握住兵器：离右手多远、握住的程度
  // P Q 左脚、右脚[左右,抬高,前后]  p q 左右脚尖朝向  z 拉长(+)压扁(-)  g 兵器发光变大
  const CH = {}; let NC = 0; for (const [k, n] of [['o', 3], ['t', 1], ['h', 3], ['H', 3], ['s', 3], ['d', 3], ['R', 3], ['r', 3], ['L', 3], ['l', 3], ['w', 1], ['W', 1], ['P', 3], ['Q', 3], ['p', 1], ['q', 1], ['z', 1], ['g', 1]]) { CH[k] = { i: NC, n }; NC += n; }
  const I = {}; for (const k in CH) I[k] = CH[k].i;
  const REST = { o: [0, 0, 0], t: 0, h: [0, -0.04, 0], H: [0, 0, 0], s: [0.03, 0, 0], d: [0, 0, 0], R: [-0.25, 0.92, 0.16], r: [0, -0.1, 1], L: [0.25, 0.92, 0.16], l: [0, -0.1, 1], w: -0.3, W: 0, P: [0.13, 0, 0.1], Q: [-0.14, 0, -0.1], p: 0.25, q: -0.3, z: 0, g: 0 };
  const EASE = { l: (k) => k, s: (k) => k * k * (3 - 2 * k), i: (k) => Math.pow(k, 2.2), I: (k) => Math.pow(k, 3.4), o: (k) => 1 - Math.pow(1 - k, 2.4), O: (k) => 1 - Math.pow(1 - k, 4), b: (k) => { const q = k - 1; return 1 + 2.7 * q * q * q + 1.7 * q * q; } };
  const put = (A, k, v) => { const c = CH[k]; if (!c) throw new Error('姿势里没有 ' + k); if (c.n === 1) A[c.i] = v; else for (let j = 0; j < 3; j++) A[c.i + j] = v[j]; };
  const nrm = (A, i) => { const l = Math.hypot(A[i], A[i + 1], A[i + 2]) || 1; A[i] /= l; A[i + 1] /= l; A[i + 2] /= l; };
  // k: [[时间, 快慢, 姿势], …]。时间：负数是蓄力的进度（-1 开始，0 打中），正数是打中之后的秒数。没写的部分沿用上一个姿势
  // tr 哪一段留光痕；th 只留哪只手的（0 右 1 左）；pt pw 突刺和拳头用拖尾：取兵器上离手多远的一点、多宽；hold 停在这一刻，等外面放行
  function compile(def, base) {
    let last = new Float32Array(NC); for (const k in REST) put(last, k, REST[k]); for (const k in base) put(last, k, base[k]); const K = []; for (const [t, e, p] of def.k) { const A = new Float32Array(last); for (const k in p) put(A, k, p[k]); nrm(A, I.r); nrm(A, I.l); K.push({ t, e: EASE[e], A }); last = A; }
    return { K, end: K[K.length - 1].t, tr: def.tr || null, th: def.th, pt: def.pt, pw: def.pw, life: def.life, hold: def.hold, in: def.in || 0.07 };
  }
  // 左右对调
  const flip = (p) => { const o = {}, X = (v) => [-v[0], v[1], v[2]], Y = (v) => [v[0], -v[1], -v[2]]; for (const k in p) { const v = p[k]; if (k === 'o' || k === 'h') o[k] = X(v); else if (k === 'H' || k === 's' || k === 'd') o[k] = Y(v); else if (k === 't') o.t = -v; else if (k === 'R') o.L = X(v); else if (k === 'L') o.R = X(v); else if (k === 'r') o.l = X(v); else if (k === 'l') o.r = X(v); else if (k === 'P') o.Q = X(v); else if (k === 'Q') o.P = X(v); else if (k === 'p') o.q = -v; else if (k === 'q') o.p = -v; else o[k] = v; } return o; };
  M.mirror = (def) => ({ ...def, th: def.th === undefined ? undefined : 1 - def.th, k: def.k.map(([t, e, p]) => [t, e, flip(p)]) });

  // —— 取某一刻的姿势 ——
  const C = new Float32Array(NC), CX = 0, CY = 1.3, CZ = 0;
  // 方向按球面走，手的位置绕着胸口走弧线
  const turnTo = (A, B, i, k, out) => { let ax = A[i], ay = A[i + 1], az = A[i + 2], bx = B[i], by = B[i + 1], bz = B[i + 2], d = lim(ax * bx + ay * by + az * bz, -1, 1); if (d > 0.9995) { out[i] = ax + (bx - ax) * k; out[i + 1] = ay + (by - ay) * k; out[i + 2] = az + (bz - az) * k; return; } const a = acos(d), s = sin(a) || 1e-3, u = sin((1 - k) * a) / s, v = sin(k * a) / s; out[i] = ax * u + bx * v; out[i + 1] = ay * u + by * v; out[i + 2] = az * u + bz * v; };
  const ta = new Float32Array(3), tb = new Float32Array(3), tc = new Float32Array(3);
  const arcTo = (A, B, i, k, out) => { let la = 0, lb = 0; for (let j = 0; j < 3; j++) { const c = j === 0 ? CX : j === 1 ? CY : CZ; ta[j] = A[i + j] - c; tb[j] = B[i + j] - c; la += ta[j] * ta[j]; lb += tb[j] * tb[j]; } la = sqrt(la); lb = sqrt(lb); if (la < 0.12 || lb < 0.12) { for (let j = 0; j < 3; j++) out[i + j] = A[i + j] + (B[i + j] - A[i + j]) * k; return; } for (let j = 0; j < 3; j++) { ta[j] /= la; tb[j] /= lb; } const d = ta[0] * tb[0] + ta[1] * tb[1] + ta[2] * tb[2], l = la + (lb - la) * k; if (d < -0.8) { for (let j = 0; j < 3; j++) out[i + j] = A[i + j] + (B[i + j] - A[i + j]) * k; return; } turnTo(ta, tb, 0, k, tc); out[i] = CX + tc[0] * l; out[i + 1] = CY + tc[1] * l; out[i + 2] = CZ + tc[2] * l; };
  function sample(c, t) {
    const K = c.K; let i = 0; while (i < K.length - 1 && t >= K[i + 1].t) i++; if (t <= K[0].t || i === K.length - 1) { C.set(K[t <= K[0].t ? 0 : i].A); return C; } const a = K[i], b = K[i + 1], x = (t - a.t) / (b.t - a.t), k = b.e(x), A = a.A, B = b.A; for (let j = 0; j < NC; j++) C[j] = A[j] + (B[j] - A[j]) * k;
    turnTo(A, B, I.r, k, C); turnTo(A, B, I.l, k, C); arcTo(A, B, I.R, k, C); arcTo(A, B, I.L, k, C);
    // 换步的时候脚要离地
    for (const f of [I.P, I.Q]) { const l = Math.hypot(B[f] - A[f], B[f + 2] - A[f + 2]); if (l > 0.06) C[f + 1] += sin(x * PI) * min(0.16, l * 0.35); } return C;
  }

  // —— 解关节 ——
  const V = () => new T.Vector3(), Q = () => new T.Quaternion(), BN = ['hip', 'spine', 'chest', 'neck', 'head', 'clavL', 'armL', 'foreL', 'handL', 'clavR', 'armR', 'foreR', 'handR', 'legL', 'shinL', 'footL', 'toeL', 'legR', 'shinR', 'footR', 'toeR', 'wep', 'off'], LOW = new Set(['hip', 'legL', 'shinL', 'footL', 'toeL', 'legR', 'shinR', 'footR', 'toeR']);
  const OUT = {}; for (const n of BN) OUT[n] = Q(); const e0 = new T.Euler(), m0 = new T.Matrix4(), d0 = V(), n0 = V(), E = V(), u0 = V(), x0 = V(), y0 = V(), z0 = V(), pole = V(), S = V(), W = V(), v0 = V(), v1 = V(), qi = Q(), qm = Q(), qh = Q(), qx = Q(), ID = Q(), X1 = new T.Vector3(1, 0, 0), Z1 = new T.Vector3(0, 0, 1);
  const pH = V(), qH = Q(), pC = V(), qS = Q(), qC = Q(), pK = V(), qK = Q(), qA = Q(), qF = Q(), palm = [V(), V()], dir = [V(), V()], jt = [V(), V()], HAND = 0.084;
  // 两段骨头够到目标 W：先定肘（膝）的位置，再定两段的朝向。sg 1 手臂 -1 腿；pole 手臂是手肘朝哪边，腿是膝盖那根转轴
  function reach(a, b, sg) {
    d0.subVectors(W, S); let l = d0.length() || 1e-3; const m = (a + b) * 0.998; if (l > m) { W.copy(S).addScaledVector(d0, m / l); d0.subVectors(W, S); l = m; } l = max(l, abs(a - b) + 0.02); d0.normalize(); if (sg > 0) n0.copy(pole).addScaledVector(d0, -pole.dot(d0)); else n0.crossVectors(d0, pole); if (n0.lengthSq() < 1e-4) n0.set(0, d0.z, -d0.y); n0.normalize();
    const x = (a * a - b * b + l * l) / (2 * l), y = sqrt(max(0, a * a - x * x)); E.copy(S).addScaledVector(d0, x).addScaledVector(n0, y); u0.subVectors(E, S).divideScalar(a); v0.subVectors(W, E).normalize(); y0.copy(u0).negate(); z0.copy(n0).multiplyScalar(x).addScaledVector(d0, -y).normalize().multiplyScalar(-sg); x0.crossVectors(y0, z0); m0.makeBasis(x0, y0, z0); qA.setFromRotationMatrix(m0); qF.copy(qA).multiply(qx.setFromAxisAngle(X1, -sg * acos(lim(u0.dot(v0), -1, 1))));
  }
  const local = (n, parent, world) => OUT[n].copy(qi.copy(parent).invert()).multiply(world), off = (B, n) => B[n].userData.o;
  function pelvis(rig, C) { const o = off(rig.B, 'hip'), k = rig.mk; qH.setFromEuler(e0.set(C[I.H], C[I.H + 1], C[I.H + 2], 'XYZ')); pH.set(o.x + C[I.h] * k, o.y + C[I.h + 1] * k, o.z + C[I.h + 2] * k); }
  function torso(rig, C) { const B = rig.B, s0 = C[I.s], s1 = C[I.s + 1], s2 = C[I.s + 2]; OUT.spine.setFromEuler(e0.set(s0 * 0.45, s1 * 0.42, s2 * 0.5, 'XYZ')); OUT.chest.setFromEuler(e0.set(s0 * 0.55, s1 * 0.58, s2 * 0.5, 'XYZ')); qS.copy(qH).multiply(OUT.spine); qC.copy(qS).multiply(OUT.chest); pC.copy(off(B, 'spine')).applyQuaternion(qH).add(pH).add(v1.copy(off(B, 'chest')).applyQuaternion(qS)); }
  // 走路时脚掌的角度由脚步决定（gait.js 填写）：f 抬脚跟的角度，b 脚趾往回弯多少，w 占多大比重
  const FT = { f: [0, 0], b: [0, 0], w: 0 };
  function solve(rig) {
    const B = rig.B, l1 = rig.l1, l2 = rig.l2, L = (l1 + l2) * 0.985, k = rig.mk, fw = FT.w; pelvis(rig, C); const o = off(B, 'hip'), ay = o.y + off(B, 'legL').y - l1 - l2;
    // 腿不够长就把胯放低，不让脚悬空
    for (let i = 0; i < 2; i++) { const f = i ? I.Q : I.P; jt[i].copy(off(B, i ? 'legR' : 'legL')).applyQuaternion(qH).add(pH); const dx = jt[i].x - C[f] * k, dz = jt[i].z - C[f + 2] * k, y = ay + C[f + 1] * k + sqrt(max(0.05, L * L - dx * dx - dz * dz)); if (jt[i].y > y) pH.y -= jt[i].y - y; }
    OUT.hip.copy(qH);
    for (let i = 0; i < 2; i++) { const s = i ? 'R' : 'L', f = i ? I.Q : I.P, yaw = C[i ? I.q : I.p], lift = C[f + 1]; S.copy(off(B, 'leg' + s)).applyQuaternion(qH).add(pH); W.set(C[f] * k, ay + lift * k, C[f + 2] * k); const back = ss(0.30, 0.75, (S.z - W.z) / (l1 + l2)) * 0.6 * (1 - fw); W.y += back * 0.10 * k; const y = yaw * 0.6 + C[I.H + 1] * 0.35 + (i ? -0.10 : 0.10); pole.set(cos(y), 0, -sin(y)); reach(l1, l2, -1); local('leg' + s, qH, qA); local('shin' + s, qA, qF); qm.setFromEuler(e0.set((min(0.9, lift * 2.2) + back) * (1 - fw) + FT.f[i] * fw, yaw, 0, 'YXZ')); local('foot' + s, qF, qm); OUT['toe' + s].setFromAxisAngle(X1, -back * 0.8 - FT.b[i] * fw); }
    torso(rig, C); const s0 = C[I.s], s1 = C[I.s + 1], s2 = C[I.s + 2];
    // 头始终盯着前方
    const hx = C[I.d] - (C[I.H] + s0) * 0.72, hy = lim(C[I.d + 1] - (C[I.H + 1] + s1) * 0.92, -1.25, 1.25), hz = C[I.d + 2] - (C[I.H + 2] + s2) * 0.6; OUT.neck.setFromEuler(e0.set(hx * 0.4, hy * 0.42, hz * 0.4, 'XYZ')); OUT.head.setFromEuler(e0.set(hx * 0.6, hy * 0.58, hz * 0.6, 'XYZ'));
    for (let i = 0; i < 2; i++) {
      const s = i ? 'L' : 'R', g = i ? 1 : -1, la = -off(B, 'fore' + s).y, lb = -off(B, 'hand' + s).y + HAND * k, two = i ? C[I.W] : 0, ch = i ? I.L : I.R, cd = i ? I.l : I.r, P = palm[i], D = dir[i], wn = i ? 'off' : 'wep'; P.set(C[ch] * k, C[ch + 1] * k, C[ch + 2] * k); D.set(C[cd], C[cd + 1], C[cd + 2]).normalize(); if (two > 0) P.lerp(v1.copy(palm[0]).addScaledVector(dir[0], C[I.w] * k), two);
      // 抬手时肩膀跟着耸起、送出
      pK.copy(off(B, 'clav' + s)).applyQuaternion(qC).add(pC); S.copy(off(B, 'arm' + s)).applyQuaternion(qC).add(pK); v1.subVectors(P, S).divideScalar(la + lb).applyQuaternion(qi.copy(qC).invert()); OUT['clav' + s].setFromEuler(e0.set(0, -g * lim(v1.z, -0.6, 1) * 0.28, g * lim(v1.y, -0.1, 1) * 0.42, 'XYZ')); qK.copy(qC).multiply(OUT['clav' + s]); S.copy(off(B, 'arm' + s)).applyQuaternion(qK).add(pK);
      W.copy(P); pole.set(g * 0.62, -0.72, -0.34).applyQuaternion(qC); reach(la, lb, 1); P.copy(W); local('arm' + s, qK, qA); local('fore' + s, qA, qF);
      // 兵器从手里的自然朝向转到要指的方向，手腕分担一半
      v1.set(0, 0, 1).applyQuaternion(qF); let tgt = D; if (i && two > 0.5) { tgt = v0.copy(dir[0]); if (v1.dot(tgt) < 0) tgt.negate(); } const hasW = B[wn] && !(i === 0 && rig.fist), free = i ? !(two > 0.5) && !B.off : rig.fist; if (free) { OUT['hand' + s].identity(); D.copy(v0.subVectors(W, E).normalize()); } else {
        qm.setFromUnitVectors(v1, tgt); if (rig.up && hasW) { x0.crossVectors(y0.set(0, 1, 0), tgt); if (x0.lengthSq() < 0.01) x0.set(1, 0, 0); x0.normalize(); y0.crossVectors(tgt, x0); m0.makeBasis(x0, y0, z0.copy(tgt)); qm.setFromRotationMatrix(m0).multiply(qi.copy(qF).invert()); } const a = 2 * acos(min(1, abs(qm.w))), f = min(0.55, 0.85 / (a + 1e-3)); qh.copy(ID).slerp(qm, f).multiply(qF); local('hand' + s, qF, qh); if (hasW) { qm.multiply(qF); local(wn, qh, qm); } }
    }
  }
  M.MOI = { NC, I, C, REST, OUT, FT, qC, pC, pH, pelvis, torso, put, turnTo, arcTo };
  M.moSolve = (rig, c, t) => { FT.w = 0; sample(c, t); solve(rig); return { C, I, palm, dir, OUT }; };

  // —— 播放 ——
  // 从一出手开始：w 是蓄力的秒数，t 是离打中还有多久（负数）或已经过去多久
  M.moPlay = function (rig, c, w, t = -w) {
    let m = rig.mo; if (!m) { m = rig.mb || (rig.mb = { sn: BN.map(() => Q()), hp: V(), rp: V(), hist: [] }); rig.mo = m; }
    const B = rig.B; BN.forEach((n, i) => { if (B[n]) m.sn[i].copy(B[n].quaternion); }); m.hp.copy(B.hip.position); m.rp.copy(B.root.position); m.rt = B.root.rotation.y; m.rt = atan2(sin(m.rt), cos(m.rt)); B.root.rotation.y = m.rt; m.c = c; m.w = max(w, 1e-3); m.t = m.lt = t; m.a = 0; m.lk = 0; m.fired = w <= 0; m.held = c.hold !== undefined; m.sw = null; return m;
  };
  M.moStop = (rig) => { if (rig.mo) { rig.mo.sw = null; rig.mo = null; } };
  const nt = (m, t) => (t < 0 ? max(-1, t / m.w) : t);
  // 边走边出招：腿归脚步管，胸口的朝向和手上的动作还是这一招的；打完那一下，手也慢慢还给跑步
  const LW = ['h', 'H', 'P', 'Q', 'p', 'q'].flatMap((k) => Array.from({ length: CH[k].n }, (_, j) => I[k] + j)), UP = ['d', 'w', 'W', 'z', 'g'].flatMap((k) => Array.from({ length: CH[k].n }, (_, j) => I[k] + j)), KA = new Float32Array(NC);
  function merge(g, u) {
    FT.w = g ? g.w : 0; if (!g) return; const V = g.C, w = g.w, a = C[I.H], b = C[I.H + 1], c = C[I.H + 2], y = C[I.h + 1]; for (const i of LW) C[i] += (V[i] - C[i]) * w; C[I.h + 1] += min(0, y + 0.06) * 0.5 * w; const e = 1 - u;
    C[I.s] = (C[I.s] + a - C[I.H] + g.tz * 0.5 * w) * e + V[I.s] * u; C[I.s + 1] = (C[I.s + 1] + b - C[I.H + 1]) * e + V[I.s + 1] * u; C[I.s + 2] = (C[I.s + 2] + c - C[I.H + 2] - g.tx * 0.5 * w) * e + V[I.s + 2] * u; C[I.o] *= e; C[I.o + 2] *= (1 - w * 0.6) * e; C[I.t] += (Math.round(C[I.t] / TAU) * TAU - C[I.t]) * u;
    if (u > 0) { KA.set(C); for (const i of UP) C[i] += (V[i] - C[i]) * u; turnTo(KA, V, I.r, u, C); turnTo(KA, V, I.l, u, C); arcTo(KA, V, I.R, u, C); arcTo(KA, V, I.L, u, C); }
  }
  // dt 走过的时间（被打中定住时变慢），st 里有速度，见 gait.js
  M.moApply = function (rig, dt, st) {
    let m = rig.mo; const B = rig.B, c = m && m.c; if (m) { m.lt = m.t; m.t += dt; if (!m.fired) m.t = min(m.t, -1e-4); else if (m.t < 0) m.t = 0; if (m.held && m.t > c.hold) m.t = c.hold; m.a += dt; if (m.t >= c.end) { M.moStop(rig); m = null; } }
    const k = m ? ss(0, c.in, m.a) : 1; if (m) sample(c, nt(m, m.t)); const g = M.gait ? M.gait(rig, st, st.rdt === undefined ? dt : st.rdt, m ? m.rt + (C[I.t] - m.rt) * k : 0) : null; if (!m && !g) return 0; const u = m && g && m.t > 0 && !m.held ? g.w * g.u * ss(m.k === 'atk' ? 0.14 : 0.2, m.k === 'atk' ? 0.36 : 0.5, m.t) : 0;
    // 光痕：两帧之间补几个中间点，低帧率下弧线也是圆的
    if (m && m.sw && c.tr) { const [a, b] = c.tr, t1 = nt(m, m.t); let t0 = nt(m, m.lt); if (t1 > a && t0 < b && t1 > t0) { const n = min(10, 1 + Math.floor((m.t - m.lt) / 0.0035)); for (let i = 1; i <= n; i++) { const t = nt(m, m.lt + (m.t - m.lt) * i / n); if (t < a || t > b) continue; sample(c, t); merge(g, 0); solve(rig); m.sw.push(rig, C, I, palm, dir, 1 - i / n); } } }
    if (m) { sample(c, nt(m, m.t)); merge(g, u); } else { C.set(g.C); FT.w = 1; } solve(rig); const ts = rig.mk, wl = g ? g.w : 0;
    for (let i = 0; i < BN.length; i++) { const n = BN[i], b = B[n]; if (!b || (n === 'wep' && rig.fist)) continue; const lo = LOW.has(n); if (m) b.quaternion.copy(m.sn[i]).slerp(OUT[n], lo ? max(k, wl) : k); else b.quaternion.slerp(OUT[n], lo ? wl : g.u); }
    const r = rig.mv || (rig.mv = {}); if (!m) { r.m = 0; r.w = wl; r.x = pH.x; r.y = pH.y; r.z = pH.z; return 1; } const kl = max(k, wl); r.m = r.w = 1; r.x = m.hp.x + (pH.x - m.hp.x) * kl; r.y = m.hp.y + (pH.y - m.hp.y) * kl; r.z = m.hp.z + (pH.z - m.hp.z) * kl;
    r.ox = m.rp.x + (C[I.o] * ts - m.rp.x) * k; r.oy = C[I.o + 1] * ts * k; r.oz = m.rp.z + (C[I.o + 2] * ts - m.rp.z) * k; r.tn = m.rt + (C[I.t] - m.rt) * k; r.sq = C[I.z] * k; r.gl = C[I.g] * k; return 1;
  };
  // 每副骨架的尺寸：肩高决定姿势放大多少
  M.moRig = function (rig) { const B = rig.B, o = (n) => B[n].userData.o; rig.mk = (o('hip').y + o('spine').y + o('chest').y + o('clavL').y + o('armL').y) / 1.38; rig.fist = rig.atk === 'punch' && !B.wep; rig.up = rig.atk === 'bow' || rig.atk === 'gun'; };

  // —— 兵器划过留下的光痕 —— 挥砍是一片弧面（近手处、中间、刀尖），突刺和拳头是一条拖尾
  const SN = 44, EYE = [0, -0.787, -0.617];
  class Swish {
    constructor(scene, max2 = 14) {
      this.max = max2; const N = max2 * SN * 3; this.P = new Float32Array(N * 3); this.A = new Float32Array(N * 4); this.K = new Float32Array(N * 3); const idx = []; for (let r = 0; r < max2; r++) for (let i = 0; i < SN - 1; i++) for (let j = 0; j < 2; j++) { const a = (r * SN + i) * 3 + j, b = a + 3; idx.push(a, b, a + 1, a + 1, b, b + 1); }
      const g = (this.geo = new T.BufferGeometry()), at = (n, a, s) => { const b = new T.BufferAttribute(a, s); b.setUsage(T.DynamicDrawUsage); g.setAttribute(n, b); return b; }; this.bP = at('position', this.P, 3); this.bA = at('aA', this.A, 4); this.bK = at('aK', this.K, 3); g.setIndex(idx); g.setDrawRange(0, 0);
      const m = new T.ShaderMaterial({ side: T.DoubleSide, transparent: true, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { uN: { value: M.TEX.detail } },
        // 往镜头这边挪一点，不会被挨打的人挡住
        vertexShader: 'attribute vec4 aA; attribute vec3 aK; varying vec4 vA; varying vec3 vK; void main(){ vA=aA; vK=aK; vec4 m=viewMatrix*vec4(position,1.), p=projectionMatrix*m, q=projectionMatrix*(m+vec4(0.,0.,1.2,0.)); gl_Position=vec4(p.xy,q.z/q.w*p.w,p.w); }',
        // u 新旧，v 从手到刀尖（弧面）或从左到右（拖尾，记成 2 到 4）
        fragmentShader: `uniform sampler2D uN; varying vec4 vA; varying vec3 vK; void main(){ float u=vA.x, v=vA.y; if(vA.z<.004) discard; float tail=pow(max(0.,1.-u),1.35), body, edge, hot;
          if(v<1.5){ float n=texture2D(uN,vec2(u*.10+vA.w,v*2.3+vA.w*.7)).r*.6+texture2D(uN,vec2(u*.26+vA.w*1.3,v*5.3)).r*.4, i=smoothstep(.0,.92,v); body=i*smoothstep(1.,.95,v)*smoothstep(u*1.1-.30,u*1.1+.06,n*.9+i*.35-.18)*(1.-u*u); edge=smoothstep(.84,.955,v)*smoothstep(1.,.978,v)*pow(max(0.,1.-u),.8); hot=exp(-u*8.)*smoothstep(.3,.95,v)*smoothstep(1.,.95,v); body*=.55+.6*smoothstep(.40,.60,n); }
          else { float d=v-3.; d*=d; body=exp(-d*4.)*smoothstep(1.,.55,d)*tail; edge=exp(-d*26.)*tail; hot=exp(-u*6.)*exp(-d*9.); }
          vec3 w=mix(vK*1.5,vec3(1.9,1.75,1.5),.55), c=vK*(.5+.75*smoothstep(.2,.95,min(v,1.)))*body+w*(edge+hot*.5); float a=clamp(body*.92+edge+hot*.5,0.,1.); gl_FragColor=vec4(c*vA.z,a*vA.z); }` });
      this.mesh = new T.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 12; this.mesh.visible = false; scene.add(this.mesh); this.L = Array.from({ length: max2 }, () => ({ on: 0, n: 0, d: new Float32Array(SN * 10), c: new T.Color() }));
    }
    // 给一段动作配上光痕，双手兵器两条
    ride(rig, c, O) { const L = [], H = c.th !== undefined ? [c.th] : O.off ? [0, 1] : [0]; for (const h of H) { let t = this.L.find((q) => !q.on); if (!t) t = this.L.reduce((p, q) => (p.now - p.at > q.now - q.at ? p : q)); const b = h ? O.off || O.blade : O.blade; Object.assign(t, { on: 1, n: 0, i: 0, rig, hand: h, b0: b[0], b1: c.pt === undefined ? b[1] : c.pt, w: c.pt === undefined ? 0 : c.pw || 0.12, life: c.life || 0.18, seed: Math.random(), now: 0, at: 0 }); t.c.set(O.c); L.push(t); }
      return { push: (R, C0, I0, P, D, age) => { for (const t of L) if (t.on && t.rig === R) this.add(t, R, C0, I0, P, D, age); } }; }
    clear() { for (const t of this.L) t.on = 0; }
    leave(rig) { for (const t of this.L) if (t.rig === rig) t.on = 0; }
    // 一个截面：存在身体坐标里，人移动时跟着走
    add(t, rig, C0, I0, palm0, dir0, age) {
      const P = palm0[t.hand], D = dir0[t.hand], k = rig.mk, a = C0[I0.t], ca = cos(a), sa = sin(a), d = t.d, o = (t.i % SN) * 10, g = 1 + 0.25 * C0[I0.g]; for (let j = 0; j < (t.w ? 1 : 3); j++) { const l = (t.w ? t.b1 : j === 0 ? t.b0 : j === 1 ? t.b0 + (t.b1 - t.b0) * 0.72 : t.b1) * k * g, x = P.x + D.x * l, y = P.y + D.y * l, z = P.z + D.z * l; d[o + j * 3] = x * ca + z * sa + C0[I0.o] * k; d[o + j * 3 + 1] = y + C0[I0.o + 1] * k; d[o + j * 3 + 2] = -x * sa + z * ca + C0[I0.o + 2] * k; } d[o + 9] = t.now - age * 0.016; t.i++; t.n = min(SN, t.n + 1); t.at = t.now;
    }
    // 出手的人被定住时，他的光痕也跟着停（rig.pd 是他自己走过的时间）
    tick(dt) {
      let r = 0; const P = this.P, A = this.A, K = this.K; for (const t of this.L) { if (!t.on) continue; const now = (t.now += t.rig.pd === undefined ? dt : t.rig.pd); if (t.n && now - t.at > t.life + 0.05) { t.on = 0; continue; } if (!t.n) { if (now > 1.6 || !t.rig.mo) t.on = 0; continue; } const G0 = t.rig.group; G0.updateMatrix(); const m = G0.matrix.elements, n = t.n, B = r * SN * 3, d = t.d, up = max(1, min(4, Math.floor(SN / n))), ix = (i) => (((t.i - 1 - (i < 0 ? 0 : i >= n ? n - 1 : i)) % SN + SN) % SN) * 10;
        // 抡得快的时候一圈只有七八个截面，直接连起来是个八边形，中间用曲线补上
        for (let s = 0; s < SN; s++) { const e = min(s / up, n - 1), i = Math.floor(e), f = e - i, a0 = ix(i - 1), a1 = ix(i), a2 = ix(i + 1), a3 = ix(i + 2), f2 = f * f, f3 = f2 * f, w0 = f2 - 0.5 * (f3 + f), w1 = 1.5 * f3 - 2.5 * f2 + 1, w2 = 2 * f2 - 1.5 * f3 + 0.5 * f, w3 = 0.5 * (f3 - f2), u = min(1, (now - d[a1 + 9] * (1 - f) - d[a2 + 9] * f) / t.life), q = B + s * 3; for (let v = 0; v < 3; v++) { const h = t.w ? 0 : v * 3, x = d[a0 + h] * w0 + d[a1 + h] * w1 + d[a2 + h] * w2 + d[a3 + h] * w3, y = d[a0 + h + 1] * w0 + d[a1 + h + 1] * w1 + d[a2 + h + 1] * w2 + d[a3 + h + 1] * w3, z = d[a0 + h + 2] * w0 + d[a1 + h + 2] * w1 + d[a2 + h + 2] * w2 + d[a3 + h + 2] * w3, p = (q + v) * 3, a = (q + v) * 4; P[p] = m[0] * x + m[4] * y + m[8] * z + m[12]; P[p + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; P[p + 2] = m[2] * x + m[6] * y + m[10] * z + m[14]; A[a] = u; A[a + 1] = t.w ? 2 + v : v === 0 ? 0 : v === 1 ? 0.72 : 1; A[a + 2] = u >= 1 ? 0 : 1; A[a + 3] = t.seed; K[p] = t.c.r; K[p + 1] = t.c.g; K[p + 2] = t.c.b; } }
        // 拖尾摊开成正对镜头的带子，越往后越细
        if (t.w) { let ax = 1, ay = 0, az = 0; for (let s = 0; s < SN; s++) { const q = (B + s * 3) * 3, e = (B + min(s + 1, SN - 1) * 3) * 3, f = (B + max(s - 1, 0) * 3) * 3, dx = P[f + 3] - P[e + 3], dy = P[f + 4] - P[e + 4], dz = P[f + 5] - P[e + 5]; let x = dy * EYE[2] - dz * EYE[1], y = dz * EYE[0] - dx * EYE[2], z = dx * EYE[1] - dy * EYE[0]; const l = sqrt(x * x + y * y + z * z); if (l > 1e-4) { ax = x / l; ay = y / l; az = z / l; } const w = t.w * rig0(t) * (0.25 + 0.75 * sqrt(max(0, 1 - A[(B + s * 3) * 4]))); P[q] -= ax * w; P[q + 1] -= ay * w; P[q + 2] -= az * w; P[q + 6] += ax * w; P[q + 7] += ay * w; P[q + 8] += az * w; } } r++; }
      this.geo.setDrawRange(0, r * (SN - 1) * 12); this.mesh.visible = r > 0; if (r) { this.bP.needsUpdate = this.bA.needsUpdate = this.bK.needsUpdate = true; }
    }
  }
  const rig0 = (t) => t.rig.mk * t.rig.group.scale.y;
  M.Swish = Swish;

  M.moCompile = function (src) { const o = {}; for (const id in src) { const S0 = src[id], b = S0.N; o[id] = { a: S0.a.map((d) => compile(d, b)), s: S0.s.map((d) => (d ? compile(d, b) : null)), x: {}, blade: S0.blade, off: S0.off, c: S0.c }; for (const k in S0.x || {}) o[id].x[k] = compile(S0.x[k], b); } return o; };
})(typeof window !== 'undefined' ? window : globalThis);
