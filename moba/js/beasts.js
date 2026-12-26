// 小兵和野怪：读取 tools/atelier/beasts.py 做好的一整包（assets/beast.js）。小兵按部件绕枢轴摆动，一次画一群；野怪带骨架。
(function (G) {
  const M = (G.M = G.M || {}), T = G.THREE; const { sin, cos, min, max, PI } = Math;
  let P = null, job = null; const RIG = {};

  // 每个部件的 [走路摆幅, 出手摆幅]。走路填 100 表示车轮一直滚，填 -100 表示开火时往后坐
  const SWING = {
    melee: { legL: [0.75, 0], legR: [-0.75, 0], armR: [-0.2, 0.95], armL: [0.16, -0.22] }, range: { legL: [0.7, 0], legR: [-0.7, 0], armR: [0.05, -0.2] },
    siege: { w: [100, 0], a1: [-100, -0.1] }, super: { legL: [0.6, 0], legR: [-0.6, 0], armR: [-0.12, 1.15], armL: [0.1, -0.2] },
  };

  // 带骨架的一只：只取属于它的三角形，骨头换成它自己的顺序
  function skinned(a, name, rig) {
    const names = Object.keys(rig.bones), at = {}; names.forEach((n, i) => { at[n] = i; }); const own = a.bones.map((b) => { const [q] = b.name.split('|'), k = q.indexOf('.'); return q.slice(0, k) === name ? { i: at[q.slice(k + 1)], t: b.t } : null; });
    return a.geo.map((g) => {
      const ix = g.index.array, A = g.attributes, S = A.skinIndex.array, W = A.skinWeight.array, map = new Map(), idx = []; for (let t = 0; t < ix.length; t += 3) if (own[S[ix[t] * 4]]) for (let j = 0; j < 3; j++) { const i = ix[t + j]; let v = map.get(i); if (v === undefined) map.set(i, (v = map.size)); idx.push(v); }
      const n = map.size, pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), tan = new Int8Array(n * 4), uv = new Uint16Array(n * 2), cls = new Uint8Array(n * 4), si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4);
      for (const [i, v] of map) { const o = own[S[i * 4]].t; for (let j = 0; j < 3; j++) pos[v * 3 + j] = A.position.array[i * 3 + j] - (j === 1 ? 0 : o[j]); for (let j = 0; j < 4; j++) { nor[v * 4 + j] = A.normal.array[i * 4 + j]; tan[v * 4 + j] = A.aTan.array[i * 4 + j]; const b = own[S[i * 4 + j]]; si[v * 4 + j] = W[i * 4 + j] && b ? b.i : 0; sw[v * 4 + j] = W[i * 4 + j]; } cls[v * 4] = A.aCls.array[i * 4]; uv[v * 2] = A.uv.array[i * 2]; uv[v * 2 + 1] = A.uv.array[i * 2 + 1]; }
      const q = new T.BufferGeometry(); q.setAttribute('position', new T.BufferAttribute(pos, 3)); q.setAttribute('normal', new T.BufferAttribute(nor, 4, true)); q.setAttribute('aTan', new T.BufferAttribute(tan, 4, true)); q.setAttribute('uv', new T.BufferAttribute(uv, 2, true)); q.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); q.setAttribute('skinWeight', new T.BufferAttribute(sw, 4, true)); q.setAttribute('aCls', new T.BufferAttribute(cls, 4)); q.setIndex(new T.BufferAttribute(new Uint16Array(idx), 1)); q.boundingSphere = new T.Sphere(new T.Vector3(0, 1.5, 0), 4); return q;
    });
  }
  M.loadBeasts = () => job || (job = M.loadActor('beast').then((a) => { P = a; const R = a.meta.rig; for (const k in R) RIG[k] = { ...R[k], geo: R[k].skin ? skinned(a, k, R[k]) : null }; return M.kitSplit(a); }).catch((e) => { job = null; throw e; }));
  M.beast = (id) => RIG[id];

  // 小兵：几件合成一个网格，每个顶点记住自己的枢轴和摆幅
  M.creepGeo = function (type, team, lod = 0) {
    const R = RIG[type], L = [], V = new T.Matrix4(); for (const b in R.bones) { L.push([b, null, R.bones[b]]); if (b === 'w') L.push([b, new T.Matrix4().makeTranslation(0, 0, -2 * R.bones[b][2]), [R.bones[b][0], R.bones[b][1], -R.bones[b][2]]]); }
    const g = M.kitMerge(L.map(([b, m]) => [type + '.' + b, m, team]), lod), n = g.attributes.position.count, pv = new Float32Array(n * 3), sw = new Float32Array(n * 2); let v = 0;
    for (const [b, , p] of L) { const k = M.KIT[type + '.' + b], c = k.lod[Math.min(lod, k.lod.length - 1)].nv, s = (SWING[type] || {})[b] || [0, 0]; for (let i = 0; i < c; i++, v++) { pv.set(p, v * 3); sw.set(s, v * 2); } }
    g.setAttribute('aPivot', new T.BufferAttribute(pv, 3)); g.setAttribute('aSwing', new T.BufferAttribute(sw, 2)); return { geo: g, s: R.s, y: R.y, tris: g.index.count / 3 };
  };

  // 野怪：骨架、材质
  M.beastRig = function (id, o = {}) {
    const R = RIG[id], names = Object.keys(R.bones), B = {}, bones = names.map((n) => { const b = new T.Bone(); b.name = n; B[n] = b; return b; });
    names.forEach((n, i) => { const [x, y, z, p] = R.bones[n], q = p ? R.bones[p] : [0, 0, 0], b = bones[i]; b.position.set(x - q[0], y - q[1], z - q[2]); b.userData.o = b.position.clone(); if (p) B[p].add(b); });
    const x = M.actorTex(o.r, 'beast', o.size), mat = M.actorMat({ rim: o.rim, rimK: 0.28, fill: 0.5, war: o.war, cheap: o.cheap, tex: x }), mesh = new T.SkinnedMesh(R.geo[min(o.lod || 0, R.geo.length - 1)], mat); mesh.add(bones[0]); mesh.updateMatrixWorld(true); mesh.bind(new T.Skeleton(bones), new T.Matrix4()); mesh.frustumCulled = false; mesh.castShadow = o.shadow !== false; mesh.customDepthMaterial = M.depthMat('s'); mesh.receiveShadow = !!o.receive;
    const group = new T.Group(), s = R.s * (o.scale || 1); group.add(mesh); group.scale.setScalar(s); return { group, mesh, mat, U: mat.userData.U, B, names, def: R, gait: GAIT[R.gait], phase: Math.random() * 6, s, y: R.y * s, kind: 'm' };
  };

  // —— 动作 ——
  // 每根骨头的目标：前三个是转角，后三个是相对站姿的位移
  const TG = {}, rot = (n, x, y = 0, z = 0) => { const t = TG[n]; if (t) { t[0] += x; t[1] += y; t[2] += z; } }, mov = (n, x, y, z = 0) => { const t = TG[n]; if (t) { t[3] += x; t[4] += y; t[5] += z; } };
  // q：p 步伐相位，m 走路程度，t 时间，u 蓄力 0..1，d 命中 0..1，w 左右交替，slam 砸地
  const GAIT = {
    // 狮、鹿：对角步，前腿后腿都会屈膝；出手时先往后坐，再扑出去
    quad(q) {
      const { p, m, t, u, d } = q, s = sin(p), c = cos(p), A = 0.62 * m, F = 0.95 * m, id = 1 - m, br = sin(t * 2.1);
      rot('foL', -A * s - 0.95 * d + 0.35 * u); rot('foR', A * s - 0.95 * d + 0.35 * u); rot('fkL', F * max(0, c) + 0.75 * d); rot('fkR', F * max(0, -c) + 0.75 * d); rot('baL', A * s + 0.55 * d - 0.4 * u); rot('baR', -A * s + 0.55 * d - 0.4 * u); rot('bkL', F * max(0, -c) * 0.8 + 0.55 * u); rot('bkR', F * max(0, c) * 0.8 + 0.55 * u);
      mov('hip', 0, 0.055 * m * Math.abs(c) + 0.008 * br * id - 0.13 * u + 0.05 * d, -0.22 * u + 0.42 * d); rot('hip', 0.05 * m * sin(p * 2) - 0.10 * u - 0.10 * d, 0, 0.03 * m * s); rot('spine', -0.16 * u + 0.12 * d + 0.012 * br, 0.05 * m * s, 0); rot('head', 0.05 * sin(t * 1.3) * id + 0.04 * m * sin(p * 2) - 0.30 * u + 0.34 * d, 0.26 * sin(t * 0.55) * id * (1 - u - d), 0.05 * sin(t * 0.8) * id); rot('jaw', 0.03 + 0.03 * br + 0.62 * u + 0.05 * d); rot('hair', 0.10 * sin(t * 2.0) - 0.3 * d, 0.34 * sin(t * 1.6) + 0.2 * m * s, 0);
    },
    // 龟：步子小而慢，出手靠伸脖子
    turtle(q) {
      const { p, m, t, u, d } = q, s = sin(p * 0.8), c = cos(p * 0.8), A = 0.42 * m, id = 1 - m, br = sin(t * 1.6);
      rot('foL', -A * s, 0, 0.16 * m * max(0, c)); rot('foR', A * s, 0, -0.16 * m * max(0, -c)); rot('baL', A * s, 0, 0.16 * m * max(0, -c)); rot('baR', -A * s, 0, -0.16 * m * max(0, c)); mov('hip', 0, 0.02 * m * Math.abs(c) + 0.008 * br - 0.07 * u, -0.05 * u + 0.12 * d); rot('hip', 0.10 * d - 0.07 * u, 0, 0.045 * m * s); mov('head', 0, -0.05 * u, -0.26 * u + 0.30 * d); rot('head', 0.05 * br * id - 0.20 * u + 0.22 * d, 0.30 * sin(t * 0.45) * id * (1 - u - d), 0.06 * sin(t * 0.7) * id); rot('hair', 0.08 * br, 0.22 * sin(t * 1.4), 0);
    },
    // 竹节虫、蟋蟀：腿往两边撑着，三条一组交替；竹节虫有刀臂，蟋蟀用头撞
    bug(q) {
      const { p, m, t, u, d, w, B } = q, k = p * 1.35, s = sin(k), c = cos(k), A = 0.44 * m, L = 0.34 * m, id = 1 - m, knife = !!B.foreL, mid = !!B.armL && !knife;
      const leg = (n, sg, q1) => { rot(n, 0, sg * A * q1 * s, sg * L * max(0, q1 * c)); }; leg('foL', 1, 1); leg('foR', -1, -1); leg('baL', 1, knife ? -1 : 1); leg('baR', -1, knife ? 1 : -1); if (mid) { leg('armL', 1, -1); leg('armR', -1, 1); }
      mov('hip', 0, 0.018 * m * Math.abs(s) + 0.012 * sin(t * 2.4) * id - 0.10 * u + 0.05 * d, -0.14 * u + (knife ? 0.26 : 0.44) * d); rot('hip', 0.04 * m * s - (knife ? 0.10 : 0.20) * u + 0.16 * d, 0, 0); rot('head', 0.08 * sin(t * 1.9) * id + 0.25 * d - 0.18 * u, 0.24 * sin(t * 0.9) * id, 0.14 * sin(t * 0.7) * id); rot('hair', 0.03 * sin(t * 3) + (u + d) * 0.16 * sin(t * 70), 0, 0);
      if (knife) { const a = w > 0 ? 1 : 0.55, b = w > 0 ? 0.55 : 1; rot('armL', -0.75 * u * a + 0.45 * d * a + 0.05 * sin(t * 2.2), 0.25 * u * a - 0.42 * d * a, 0); rot('armR', -0.75 * u * b + 0.45 * d * b + 0.05 * sin(t * 2.2 + 1), -0.25 * u * b + 0.42 * d * b, 0); rot('foreL', -0.95 * u * a + 0.30 * d * a - 0.05 * sin(t * 2.2)); rot('foreR', -0.95 * u * b + 0.30 * d * b - 0.05 * sin(t * 2.2 + 1)); }
      else { rot('baL', 0.18 * u - 0.30 * d); rot('baR', 0.18 * u - 0.30 * d); }
    },
    // 河灯：浮着，花瓣慢慢转，灯笼左右晃
    float(q) {
      const { m, t, u, d } = q; mov('hip', 0, 0.10 + 0.07 * sin(t * 1.8) + 0.12 * u, 0.24 * d - 0.10 * u); rot('hip', 0.12 * m + 0.25 * d, 0, 0.05 * sin(t * 1.3)); rot('spine', 0.04 * sin(t * 1.5), t * 0.35 - Math.floor(t * 0.35 / (PI * 2)) * PI * 2, 0.04 * cos(t * 1.5)); rot('head', 0.08 * sin(t * 2.1) + 0.35 * d - 0.2 * u, 0.24 * sin(t * 0.8) - (t * 0.35 - Math.floor(t * 0.35 / (PI * 2)) * PI * 2), 0.10 * sin(t * 1.6)); mov('head', 0, 0.025 * sin(t * 2.6), 0); rot('hair', 0.25 * m, 0.2 * sin(t * 0.9), 0);
    },
    // 坛怪、窑怪：两条腿的巨物，左右拳轮着砸，大招双手举过头
    golem(q) {
      const { p, m, t, u, d, w, slam } = q, s = sin(p * 0.8), c = cos(p * 0.8), A = 0.5 * m, id = 1 - m, br = sin(t * 1.5), l = slam ? 1 : w > 0 ? 1 : 0.12, r = slam ? 1 : w > 0 ? 0.12 : 1, sd = slam ? 0 : w > 0 ? 1 : -1;
      rot('legL', -A * s - 0.18 * d); rot('legR', A * s + 0.14 * d); mov('hip', 0.03 * m * s, 0.05 * m * Math.abs(c) + 0.014 * br - 0.10 * d + 0.05 * u, 0.20 * d - 0.08 * u); rot('hip', 0, 0.14 * m * s, 0.05 * m * c); rot('spine', 0.02 * br - 0.26 * u + 0.40 * d + 0.05 * m, -0.12 * m * s + sd * (-0.45 * u + 0.38 * d), 0.02 * sin(t * 0.8) * id);
      rot('armL', 0.45 * m * s - 2.25 * u * l - 0.62 * d * l, 0, 0.05 * br + 0.12 * u * l - 0.10 * d * l); rot('armR', -0.45 * m * s - 2.25 * u * r - 0.62 * d * r, 0, -0.05 * br - 0.12 * u * r + 0.10 * d * r); rot('foreL', -0.14 - 0.10 * m - 0.55 * u * l - 0.28 * d * l); rot('foreR', -0.14 - 0.10 * m - 0.55 * u * r - 0.28 * d * r);
      rot('head', 0.05 * sin(t * 1.7) + 0.14 * u - 0.10 * d, 0.20 * sin(t * 0.6) * id * (1 - u - d) - sd * (-0.3 * u + 0.25 * d), 0.07 * sin(t * 1.1)); if (B0(q)) mov('head', 0.02 * sin(t * 1.9), 0.05 * sin(t * 2.4) + 0.16 * u + 0.10 * d, 0); rot('hair', 0.03 * sin(t * 2.2), 0, 0.03 * sin(t * 1.7));
    },
    // 锦鲤：浮在水上，身子一浪一浪地摆；出手先仰头，再连身子扑下去咬
    fish(q) {
      const { t, u, d, w, slam } = q, f = t * 1.9, k = 1 - 0.6 * (u + d); mov('hip', 0.06 * sin(f), 0.12 * sin(t * 1.25) + (slam ? 1.1 : 0.45) * u - 0.35 * d, -0.45 * u + 0.75 * d); rot('hip', -0.32 * u + 0.26 * d + 0.03 * sin(t * 1.25 + 1), 0.05 * sin(f), 0.04 * sin(t * 0.9)); rot('spine', -0.14 * u + 0.10 * d, 0.09 * sin(f - 0.4) * k, 0); rot('head', -0.24 * u + 0.36 * d + 0.03 * sin(t * 1.25), 0.12 * sin(f + 0.4) * k, 0.03 * sin(f)); rot('jaw', 0.06 + 0.05 * sin(t * 1.4) + 0.62 * u - 0.04 * d);
      rot('t1', 0.12 * u - 0.10 * d, -0.17 * sin(f - 1.0) + w * 0.30 * d, 0); rot('t2', 0.16 * u - 0.12 * d, -0.26 * sin(f - 1.7) + w * 0.42 * d, 0); rot('t3', 0.10 * sin(t * 1.25 - 1), -0.36 * sin(f - 2.4) + w * 0.52 * d, 0); rot('dor', 0, 0, 0.05 * sin(f - 0.8)); const fl = 0.22 * sin(t * 2.3) + 0.55 * u - 0.45 * d; rot('armL', 0, 0.10 * sin(t * 2.3 - 1), fl); rot('armR', 0, -0.10 * sin(t * 2.3 - 1), -fl); rot('wsk', 0.10 * sin(t * 1.7) - 0.25 * d, 0.10 * sin(t * 1.3), 0.05 * sin(t * 1.1));
    },
  };
  const B0 = (q) => q.lid;

  // 蓄力 -1，命中 1，再收回 0
  const eo = (t) => 1 - (1 - t) ** 3, ea = (t) => t * t * (3 - 2 * t), keyed = (k, w, h) => { if (k < w) return -eo(k / w); if (k < h) { const q = (k - w) / (h - w); return -1 + 2 * q * q * (1.6 - 0.6 * q); } const q = (k - h) / (1 - h); return q < 0.2 ? 1 + 0.07 * sin(q * 5 * PI) : 1 - ea(min(1, (q - 0.2) / 0.8)); };
  const Q = {};
  M.beastPose = function (rig, st, dt, time) {
    const B = rig.B, N = rig.names; for (let i = 0; i < N.length; i++) (TG[N[i]] || (TG[N[i]] = new Float32Array(6))).fill(0);
    rig.phase += dt * (st.moveRate || 0); const hk = st.hk || 0.5, a = st.act ? keyed(min(1, st.k), hk * 0.66, hk) : 0, dead = st.dead || 0; Q.p = rig.phase; Q.m = dead ? 0 : st.move || 0; Q.t = dead ? 0 : time; Q.u = a < 0 ? -a : 0; Q.d = a > 0 ? a : 0; Q.w = st.swing % 2 ? 1 : -1; Q.slam = st.act === 'slam'; Q.B = B; Q.lid = !B.hair && !!B.foreL; rig.gait(Q);
    if (Q.slam && !rig.def.fly && rig.def.gait !== 'fish') mov('hip', 0, sin(min(1, st.k * 1.25) * PI) * 0.45, 0);
    if (st.stun && !dead) { rot('head', 0.35, sin(time * 5) * 0.3, 0.2); rot('spine', 0.12, 0, sin(time * 5) * 0.06); }
    // 挨打：身子顺着受力方向一歪，头慢半拍
    if (st.hit) { const e = st.hit * 0.42; rot('hip', st.hz * e * 0.6, 0, -st.hx * e * 0.6); rot('spine', st.hz * e * 0.6, 0, -st.hx * e * 0.6); const f = (st.hit2 || 0) * 0.5; rot('head', st.hz * f, st.hx * f, -st.hx * f * 0.6); mov('hip', st.hx * e * 0.16, -Math.abs(e) * 0.05, st.hz * e * 0.16); }
    const kf = 1 - Math.exp(-dt * (st.act ? 34 : 17));
    for (let i = 0; i < N.length; i++) { const n = N[i]; if (n === 'root') continue; const b = B[n], g = TG[n], r = b.rotation, o = b.userData.o, P0 = b.position; let dy = g[1] - r.y; if (dy > PI) dy -= PI * 2; else if (dy < -PI) dy += PI * 2; r.set(r.x + (g[0] - r.x) * kf, dead ? r.y : r.y + dy * kf, r.z + (g[2] - r.z) * kf); if (n === 'hip' || n === 'head') P0.set(P0.x + (o.x + g[3] - P0.x) * kf, P0.y + (o.y + g[4] - P0.y) * kf, P0.z + (o.z + g[5] - P0.z) * kf); }
    // 倒下：四条腿的往旁边翻，巨物往后仰，最后沉进地里
    const R0 = B.root, f = ea(min(1, dead * 2.1)), tall = rig.def.gait === 'golem'; R0.rotation.set(tall ? -f * 1.45 : 0, 0, tall ? 0 : f * (rig.def.gait === 'float' ? 0.5 : 1.35)); R0.position.y = dead > 0 ? (tall ? 0.25 : 0.32) * min(1, dead * 3) - max(0, dead - 0.7) * 1.9 : 0;
  };
})(typeof window !== 'undefined' ? window : globalThis);
