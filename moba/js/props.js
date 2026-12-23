// 路边、营地、崖顶的摆件：灯笼杆、石灯、旗、木箱、瓷坛、水井、染布架……按 22 米分区，每区合成一个网格一次画完。
// 能打碎的在合并网格里各占一段索引，碎了把这一段清零，过一阵子没人看着的时候再补回来。
(function (G) {
  const M = (G.M = G.M || {}), T = G.THREE, { map, clamp, lerp, smooth, noise } = M, { sin, cos, atan2, hypot, abs, floor, PI } = Math, TAU = PI * 2;
  const L = M.LAY, { dAt, isOuter, sd, RS, LS, PS } = L;

  // —— 崖顶的小景 ——
  // 只挑南边两三米就是路的崖顶，镜头正好看得见；那一小块地整平，树也让开
  M.pads = function () {
    if (L.pads) return L.pads; const C = [], P = (L.pads = []);
    for (let z = -46; z < 44; z += 0.8) for (let x = -82; x < 82; x += 0.8) {
      const d = dAt(x, z); if (d > -1.95 || d < -3.6 || hypot(abs(x) - 87, z) < 9 || (isOuter(x, z) && d < -3.3)) continue; let f = 9; for (let k = 1.8; k < 4.6; k += 0.4) if (dAt(x, z + k) > 0.1) { f = k; break; } if (f > 4.5) continue;
      const w = min2(dAt(x - 1.7, z), dAt(x + 1.7, z)); if (w > -1.35) continue; const ld = sd(LS, x, z + f), pd = sd(PS, x, z + f); C.push([(ld < 5 ? 3 : ld < 8 ? 1.4 : pd < 4 ? 1 : 0) + noise(x * 0.21 + 3, z * 0.21) * 2.2 - w * 0.4 + smooth(-1.9, -2.6, d) * 0.8, x, z]);
    }
    C.sort((a, b) => b[0] - a[0]); for (const [, x, z] of C) { if (P.length >= 26) break; if (P.some((p) => hypot(p.x - x, p.z - z) < 11.5)) continue; P.push({ x, z, r: 2.7, h: 0 }); }
    for (const p of P) { let s = 0, n = 0; for (let i = 0; i < 9; i++) { const a = i * 0.7, q = i ? 1 : 0; s += L.height(p.x + sin(a) * q, p.z + cos(a) * q); n++; } p.h = s / n; } L.padsOn = 1; return P;
  };
  const min2 = (a, b) => Math.max(a, b); // 两侧里离崖边更近的那个
  // 每组小景：[名字, 左右, 前后, 朝向, 大小, 离地]
  const SCENE = [
    [['kiln', 0, -0.2, 0.12, 1.1], ['jarA', -1.8, 0.5, 0, 0.85], ['jarB', -1.55, -0.35, 1, 0.85], ['jarC', 1.75, 0.75, 0, 0.85]],
    [['well', 0, -0.1, 0.35, 0.98], ['basket', 1.45, 0.55, 0, 0.95], ['jarC', -1.45, 0.45, 0.5, 0.9]],
    [['rack', 0.1, 0.0, 0.12, 1.12], ['crate', 1.9, 0.0, 0.35, 0.95], ['flag', -1.75, -0.3, 0, 0.95]],
    [['dye', 0, -0.25, 0.08, 0.98], ['basket', -1.75, 0.7, 0, 0.95]],
    [['ding', 0, 0.15, 0, 1.3], ['slamp', -1.5, -0.2, 0.3, 1.08], ['slamp', 1.5, -0.2, 0, 1.08]],
    [['cart', 0.1, 0.1, 0.22, 1.05], ['crate', -1.85, -0.35, 0.5, 1], ['crate', -1.8, -0.3, 0.95, 0.72, 0.62], ['jarA', -1.75, 0.65, 0, 0.7]],
    [['ink', 0, 0.2, 0.25, 1.5], ['slamp', -1.7, -0.35, 0, 1.0], ['jarB', 1.6, -0.35, 0, 1.05], ['jarA', 1.75, 0.5, 0, 0.7]],
    [['column', 0.1, 0, 0.6, 1.1], ['shrooms', -1.35, 0.75, 0, 1.3], ['slamp', -1.6, -0.5, 0, 0.95]],
  ];
  const BR = { jarA: 1, jarB: 1, jarC: 1, crate: 1, basket: 1 }, SOLID = { jarA: 0.43, jarB: 0.3, jarC: 0.3, crate: 0.42, basket: 0.35 };
  const GROUPS = [[['jarA', 0], ['jarC', 0.72, 0.9]], [['crate', 0], ['basket', 0.86], ['jarC', -0.72, 0.85]], [['jarB', 0, 1.05], ['jarA', 0.74, 0.8]], [['crate', 0], ['crate', 0.72, 0.86], ['crate', 0.3, 0.72, 0.60]], [['jarC', 0], ['jarC', 0.62, 0.9], ['jarC', 0.3, 0.82, 0.44]], [['basket', 0], ['jarB', 0.68, 0.9]], [['jarA', 0, 1.05], ['jarB', 0.72, 0.85], ['basket', -0.80, 0.9]]];

  const V0 = new T.Vector3(), V1 = new T.Vector3(), Q0 = new T.Quaternion(), E0 = new T.Euler();
  Object.assign(M.World.prototype, {
    props() {
      const R = M.rng(63), sec = {}, busy = []; this.brk = []; this.brkT = 0; const mat = (this.propMat = M.kitMat(this.r, 'props', { size: this.ks })), lod = this.q > 0 ? 0 : 1;
      const add = (name, x, z, o = {}) => {
        const s = o.s || 1, y = o.y === undefined ? 0 : o.y, m = new T.Matrix4().compose(V0.set(x, y, z), Q0.setFromEuler(E0.set(o.rx || 0, o.r || 0, o.rz || 0, 'YXZ')), V1.set(s, s, s)), k = floor((x + 110) / 22) + ',' + floor((z + 66) / 22); (sec[k] = sec[k] || []).push({ name, m, red: o.red === undefined ? x > 0 : o.red, b: o.b ? { k: name, x, y, z, r: SOLID[name] * s, s, t: 0 } : null }); busy.push([x, z, o.pad || 0.5 * s]);
      };
      const free = (x, z, r) => !busy.some((b) => hypot(b[0] - x, b[1] - z) < b[2] + r) && !map.towers.some((t) => hypot(t.x - x, t.z - z) < (t.kind === 'core' ? 5 : 2.6) + r) && !map.bushes.some((b) => hypot(b.x - x, b.z - z) < b.r + r * 0.5);
      // 沿着离墙距离的坡度挪到指定的位置，返回那里朝路面的方向
      const snap = (x, z, d) => { let gx = 0, gz = 0; for (let i = 0; i < 6; i++) { gx = map.at(x + 0.6, z) - map.at(x - 0.6, z); gz = map.at(x, z + 0.6) - map.at(x, z - 0.6); const l = hypot(gx, gz); if (l < 0.35) return null; gx /= l; gz /= l; const e = d - map.at(x, z); if (abs(e) < 0.03) break; x += gx * e * 0.85; z += gz * e * 0.85; } return abs(map.at(x, z) - d) < 0.12 ? [x, z, gx, gz] : null; };
      const inRiver = (x, z) => abs(x) < 14 && sd(RS, x, z) < 4.4 && abs(z) < 41;
      // 一小堆能打碎的东西
      const bunch = (x, z, rad) => { const g = GROUPS[(R() * GROUPS.length) | 0], p = snap(x, z, 0.5); if (!p || inRiver(p[0], p[1]) || !free(p[0], p[1], rad || 1.1)) return 0; const [px, pz, nx, nz] = p, sg = R() < 0.5 ? -1 : 1; for (const [name, t, s = 1, y = 0] of g) { const rr = SOLID[name] * s, qx = px - nz * t * sg, qz = pz + nx * t * sg, q = y ? [qx, qz] : snap(qx, qz, rr + 0.02 + R() * 0.12); if (!q || hypot(q[0] - qx, q[1] - qz) > 0.6) continue; add(name, q[0], q[1], { s: s * (0.94 + R() * 0.12), y: y ? y * 0.98 : 0, r: name === 'crate' ? atan2(nx, nz) + (R() - 0.5) * 0.5 : R() * TAU, b: 1 }); } return 1; };

      // 三条路：灯笼杆、石灯笼、长旗隔着立在路边，中间放能打碎的坛子箱子
      for (const P of map.lanes) {
        let acc = 3; for (let i = 0; i < P.length - 1; i++) {
          const [ax, az] = P[i], [bx, bz] = P[i + 1], l = hypot(bx - ax, bz - az), dx = (bx - ax) / l, dz = (bz - az) / l;
          for (let t = 0; t < l; t += 1) {
            acc++; const x = ax + dx * t, z = az + dz * t; if (hypot(abs(x) - 65, z) < 16.5 || abs(x) > 80) continue;
            for (const s of [-1, 1]) {
              const nx = -dz * s, nz = dx * s, k = acc + (s > 0 ? 0 : 6); if (k % 12 && k % 12 !== 6) continue; let hit = 0; for (let q = 2.6; q < 7.4; q += 0.2) if (map.at(x + nx * q, z + nz * q) < 0.3) { hit = q; break; } if (!hit) continue; const ex = x + nx * hit, ez = z + nz * hit;
              if (k % 12) { if (R() < 0.92) bunch(ex, ez); continue; } const p = snap(ex, ez, 0.12); if (!p || inRiver(p[0], p[1]) || !free(p[0], p[1], 0.7)) continue; const c = floor(k / 12) % 4;
              if (c === 1) add('slamp', p[0] + p[2] * 0.2, p[1] + p[3] * 0.2, { s: 1.05, r: atan2(p[2], p[3]), pad: 0.8 }); else if (c === 3) add('flag', p[0], p[1], { s: 1.0, r: (R() - 0.5) * 0.5 + (p[2] < -0.5 ? 0.35 : 0), pad: 0.9 }); else add('pole', p[0], p[1], { s: 1.02, r: atan2(p[3], -p[2]) + PI, pad: 0.8 });
            }
          }
        }
      }
      // 小路进野区的口子立个路牌
      for (const P of map.paths) for (const e of [P[0], P[P.length - 1]]) { if (sd(LS, e[0], e[1]) > 5.5 || abs(e[0]) > 62) continue; let best = null; for (let a = 0; a < 8; a++) { const q = snap(e[0] + sin(a * 0.785) * 3.6, e[1] + cos(a * 0.785) * 3.6, 0.22); if (q && free(q[0], q[1], 0.8) && !inRiver(q[0], q[1]) && (!best || q[1] < best[1])) best = q; } if (best) add('sign', best[0], best[1], { r: (R() - 0.5) * 0.6, s: 1.05, pad: 1 }); }
      // 野怪营地：树桩、倒木和几样能打碎的
      for (const c of map.camps) { let n = 0; for (let a = 0; a < 9 && n < 3; a++) { const t = a * 2.4 + c.x, x = c.x + sin(t) * 4.2, z = c.z + cos(t) * 4.2; if (map.at(x, z) > 2.2) continue; if (n === 1) { const p = snap(x, z, 0.28); if (p && free(p[0], p[1], 1.0) && !inRiver(p[0], p[1])) { add(R() < 0.5 ? 'stump' : 'log', p[0], p[1], { r: atan2(p[2], p[3]) + (R() - 0.5) * 0.3, s: 0.95 + R() * 0.15, pad: 1.2 }); n++; } } else if (bunch(x, z, 1.2)) n++; } }
      // 野区的墙脚：倒木、树桩、断柱、蘑菇、竹篱
      for (let i = 0, n = 0; i < 900 && n < 74; i++) {
        const x = (R() - 0.5) * 128, z = (R() - 0.5) * 92, d = map.at(x, z), ld = sd(LS, x, z); if (d < 0.05 || d > 1.6 || ld < 5.2 || inRiver(x, z)) continue; const u = R(), p = snap(x, z, u < 0.34 ? 0.1 : 0.2); if (!p) continue; const [px, pz, nx, nz] = p, f = atan2(nx, nz);
        if (u < 0.16) { if (!free(px, pz, 1.9)) continue; add('log', px, pz, { r: f + (R() - 0.5) * 0.25, s: 0.9 + R() * 0.25, pad: 1.8 }); } else if (u < 0.34) { if (!free(px, pz, 1.6)) continue; add(R() < 0.6 ? 'stump' : 'column', px, pz, { r: R() * TAU, s: 0.85 + R() * 0.25, pad: 1.5 }); }
        else if (u < 0.60) { if (!free(px, pz, 0.8)) continue; add('shrooms', px, pz, { r: R() * TAU, s: 0.8 + R() * 0.6, pad: 0.8 }); }
        else if (u < 0.80) { if (!free(px, pz, 1.8) || nz < -0.4) continue; let k = 0; for (const t of [0, 1.94, -1.94]) { const q = snap(px - nz * t, pz + nx * t, 0.14); if (!q || hypot(q[0] - px + nz * t, q[1] - pz - nx * t) > 0.45) continue; add('fence', q[0], q[1], { r: atan2(q[2], q[3]), s: 0.98, pad: 1.0 }); k++; } if (!k) continue; }
        else if (!bunch(px, pz, 1.4)) continue; n++;
      }
      // 基地：外圈立柱和石栏，殿前香炉、石灯和旗
      for (const s of [-1, 1]) {
        for (let i = 0; i < 48; i++) { const a = (i + 0.5) / 48 * TAU, x = s * 65 + sin(a) * 15.45, z = cos(a) * 15.45, d = map.at(x, z); if (d > 0.9 || d < -2.6) continue; if (i % 6 === 1) add('pillar', x, z, { r: a + PI, s: 1.12, pad: 1 }); else if (i % 6 !== 0 && i % 6 !== 2) add('rail', x, z, { r: a + PI, s: 0.985, pad: 1 }); }
        for (const c of map.pillars) if (c[0] * s > 60) add('pillar', c[0], c[1], { s: 1.75, pad: 1.8 });
        for (const e of [-1, 1]) { const p = snap(s * 73.5, e * 13.2, 0.45); if (p) add('flag', p[0], p[1], { s: 1.25, r: 0.1, pad: 1 }); const q = snap(s * 71.5, e * 14.2, 0.55); if (q) add('ding', q[0], q[1], { s: 1.25, r: 0.4, pad: 1.2 }); }
        for (let i = 0; i < 14; i++) { const a = i / 14 * TAU + 0.2, x = s * 79 + sin(a) * 8.6, z = cos(a) * 8.6, p = map.at(x, z) < 1.4 && snap(x, z, 0.5); if (p && hypot(abs(p[0]) - 79, p[1]) > 7.2) bunch(x, z, 1.2); }
      }
      // 炉荒和锦鲤潭：一圈刻文立石；坑边各有一座小景
      for (const [p, red] of [[map.pits.kiln, true], [map.pits.carp, false]]) for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.2, x = p.x + sin(a) * 6.7, z = p.z + cos(a) * 6.7, d = map.at(x, z); if (d < 1.0 && d > -1.6 && cos(a) < 0.75) add('stele', x, z, { s: 0.92 + R() * 0.35, r: a, red, y: d < 0 ? Math.max(0, L.height(x, z) * 0.6) : 0, pad: 1 }); }
      // 过河的石堤，两边砌边石
      for (const e of [-1, 1]) for (let i = 0; i < 6; i++) add('curb', -5 + i * 2, e * 4.62, { r: e > 0 ? 0 : PI, y: -0.10, pad: 1 });
      for (const e of [-1, 1]) for (let i = 0; i < 6; i++) { const x = -5 + i * 2; add('curb', x, e * (M.sill(x) - 0.22), { r: (e < 0 ? 0 : PI) + (x > 0 ? 1 : -1) * e * 0.068, y: -0.10, pad: 1 }); }
      // 河面的荷花，靠岸的小船
      let nl = 0; for (const e of this.leaves || []) if (R() < 0.42) { add('lotus', e[0] + (R() - 0.5) * 0.5, e[2] + (R() - 0.5) * 0.5, { y: -0.14, s: 0.8 + R() * 0.45, r: R() * TAU, pad: 0.3, red: false }); nl++; }
      for (const z0 of [-31, -13, 12.5, 30]) { let ok = null; for (let k = 0; k < 6 && !ok; k++) for (const sx of [1, -1]) { const p = snap(sx * 4, z0 + k * 0.9, 0.95); if (p && sd(RS, p[0], p[1]) < 3.9 && sd(RS, p[0], p[1]) > 2.0 && free(p[0], p[1], 1.6)) { ok = p; break; } } if (ok) add('boat', ok[0], ok[1], { r: atan2(-ok[3], ok[2]) + PI / 2 + (R() - 0.5) * 0.3, y: -0.13, s: 0.95, pad: 1.6 }); }
      // 崖顶小景
      M.pads().forEach((p, i) => { const S = SCENE[i % SCENE.length], fl = i % 2 ? -1 : 1; for (const [name, dx, dz, r, s = 1, y = 0] of S) { const x = p.x + dx * fl, z = p.z + dz; add(name, x, z, { r: r * fl + (name === 'cart' && fl < 0 ? PI : 0), s, y: Math.max(L.height(x, z), p.h - 0.5) - 0.04 + y }); } });

      for (const k in sec) {
        const S = sec[k], g = M.kitMerge(S.map((e) => [e.name, e.m, e.red]), lod), m = new T.Mesh(g, mat), at = g.userData.at; m.castShadow = this.q > 0; m.receiveShadow = true; m.matrixAutoUpdate = false; this.group.add(m);
        S.forEach((e, i) => { if (!e.b) return; const b = e.b; b.g = g; b.i0 = at[i][0]; b.n = at[i][1]; b.src = g.index.array.slice(b.i0, b.i0 + b.n); this.brk.push(b); });
      }
      // 泉水台和殿宇
      for (const s of [-1, 1]) {
        const km = M.kitMat(this.r, 'tower', { size: this.ks, red: s > 0, rim: s > 0 ? '#ffd0b0' : '#cfe8ff' }), put = (g, x, y, z, r, sc, cast) => { const m = new T.Mesh(g, km); m.position.set(x, y, z); m.rotation.y = r; m.scale.setScalar(sc); m.castShadow = cast && this.q > 0; m.receiveShadow = true; m.updateMatrix(); m.matrixAutoUpdate = false; this.group.add(m); };
        put(M.kitGeo('dais', lod), s * 79, 0, 0, 0, 1, 0); const at = (x, y, z, r, sc) => new T.Matrix4().compose(V0.set(x, y, z), Q0.setFromEuler(E0.set(0, r, 0)), V1.set(sc, sc, sc)); put(M.kitMerge([['pavilion', at(0, 0, 0, 0, 1.18)], ['pavilion', at(-0.6, 0, -6.3, 0, 0.88)], ['pavilion', at(-0.6, 0, 6.3, 0, 0.88)]], lod), s * 89.2, 0.1, 0, s > 0 ? PI : 0, 1, 1);
      }
    },
    // 震到或扫到的坛子箱子当场碎掉
    smash(x, z, r, a, F) {
      let n = 0; for (const b of this.brk) { if (b.t) continue; const ex = b.x - x, ez = b.z - z, d = hypot(ex, ez); if (d > r + b.r) continue; if (++n > 5) break; this.crush(b, d > 0.1 ? ex / d : 0, d > 0.1 ? ez / d : 1, a, F); } return n;
    },
    crush(b, dx, dz, a, F) {
      b.t = this.time || 0.001; const ix = b.g.index; ix.array.fill(b.src[0], b.i0, b.i0 + b.n); ix.addUpdateRange(b.i0, b.n); ix.needsUpdate = true; F.wreck(b, dx, dz, a); if (M.onBreak) M.onBreak(b.k === 'crate' || b.k === 'basket' ? 'wood' : 'jar', b.x, b.z);
      // 垫在上面的一起塌下来
      for (const c of this.brk) if (!c.t && c.y > b.y + 0.2 && hypot(c.x - b.x, c.z - b.z) < 0.6) this.crush(c, dx, dz, a, F);
    },
    fix(b) { const ix = b.g.index; ix.array.set(b.src, b.i0); ix.addUpdateRange(b.i0, b.n); ix.needsUpdate = true; b.t = 0; },
    // 隔一会儿看一眼：碎了四十秒以上、又不在镜头里的补回来
    mend(time, cx, cz, all) { this.time = time || 0.001; if (!all && time - this.brkT < 1.5 && time >= this.brkT) return; this.brkT = time; for (const b of this.brk || []) if (b.t && (all || (time - b.t > 40 && (abs(b.x - cx) > 24 || abs(b.z - cz) > 20)))) this.fix(b); },
  });
})(typeof window !== 'undefined' ? window : globalThis);
