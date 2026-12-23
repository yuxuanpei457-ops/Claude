// 走路和跑步：踩在地上的脚钉在原地不动，抬起来的脚往下一个落脚点迈；身子跟着脚步起伏、拧转。
// 起步往前倾，急停往后仰一下再收步站稳，拐弯时身子往里压。边走边出招时，腿照样走，上身归 motion.js。
(function (G) {
  const M = (G.M = G.M || {}), T = G.THREE; const { sin, cos, min, max, abs, PI, exp, atan2, hypot } = Math, TAU = PI * 2;
  const lim = (x, a, b) => (x < a ? a : x > b ? b : x), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { x = lim((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, wrap = (a) => atan2(sin(a), cos(a));
  const { NC, I, FT, qC, pC, pelvis, torso } = M.MOI;

  // —— 每位英雄跑起来的样子 ——（坐标和 motion.js 一样：x 左为正，y 向上，z 朝前）
  // R L 右手、左手的位置  Rs Ls 跟着步子前后摆多少  Rl Ll 摆到两头时抬高多少
  // r l 兵器朝向  rs ls 朝向跟着摆多少  W w 双手握住兵器  tw 两脚左右分开多少  lean 前倾  sway 左右晃  tq 肩膀拧转  cad 步频
  const FREE = { p: [0.30, 0.97, 0.08], s: [-0.075, 0.075, 0.27], l: [0.02, 0.07, -0.03] }, SOFT = { p: [0.30, 0.95, 0.05], s: [-0.05, 0.05, 0.20], l: [0.02, 0.05, -0.02] };
  const RUN = {
    xiuli: { R: [-0.42, 0.93, -0.10], Rs: [0.02, 0.03, 0.10], r: [-0.22, -0.30, -0.93], rs: [0.04, 0.05, 0], F: SOFT, tw: 0.05, roll: 0.075, tq: 0.85 },
    tieyun: { R: [-0.27, 1.20, 0.17], Rs: [0, 0.03, 0.03], r: [-0.15, 0.72, -0.68], rs: [0, 0.05, 0], F: { p: [0.37, 0.96, 0.10], s: [-0.08, 0.06, 0.25], l: [0.03, 0.06, 0] }, tw: 0.11, sway: 0.035, cad: 0.93, lean: 1.1 },
    zuichuan: { R: [-0.40, 0.95, 0.06], Rs: [-0.04, 0.05, 0.20], r: [0, 1, -0.1], F: { p: [0.36, 1.02, 0.06], s: [-0.10, 0.08, 0.27], l: [0.04, 0.09, 0] }, tw: 0.13, sway: 0.055, roll: 0.10, cad: 0.95, lean: 1.15, tq: 1.2 },
    caiyue: { R: [-0.42, 0.93, -0.20], Rs: [0.02, 0.03, 0.07], r: [-0.34, -0.10, -0.93], rs: [0.03, 0.06, 0], L: [0.42, 0.93, -0.20], Ls: [-0.02, 0.03, 0.07], l: [0.34, -0.10, -0.93], ls: [-0.03, 0.06, 0], tw: 0.05, lean: 1.6, tq: 0.8, cad: 1.06 },
    yanqiu: { R: [-0.35, 0.99, -0.02], Rs: [0.01, 0.03, 0.08], r: [-0.22, 0.46, -0.86], rs: [0.02, 0.05, 0], F: FREE, tw: 0.07 },
    dengye: { R: [-0.33, 1.08, 0.15], Rs: [0.01, 0.02, 0.05], r: [-0.12, 0.90, 0.42], rs: [0, 0, 0.06], F: SOFT, tw: 0.055, roll: 0.07, tq: 0.8 },
    yuanfei: { L: [0.40, 0.95, 0.05], Ls: [-0.02, 0.04, 0.13], l: [-0.18, -0.28, 0.94], ls: [0, 0.08, 0], F: FREE, right: 1, tw: 0.05, roll: 0.06, lean: 1.2, cad: 1.04 },
    yantang: { R: [-0.25, 1.00, 0.10], Rs: [0.015, 0.02, 0.035], r: [0.56, 0.36, 0.75], rs: [0.05, 0.03, 0], W: 1, w: 0.32, F: SOFT, tw: 0.055, roll: 0.07, tq: 0.9 },
    taoyuan: { R: [-0.52, 0.86, 0.06], Rs: [0.10, 0.07, 0.34], Rl: [-0.03, 0.06, 0], L: [0.52, 0.86, 0.06], Ls: [-0.10, 0.07, 0.34], Ll: [0.03, 0.06, 0], tw: 0.17, sway: 0.06, roll: 0.09, bob: 1.35, cad: 0.86, lean: 1.3, tq: 1.35 },
    lingshuang: { R: [-0.33, 1.06, 0.12], Rs: [0.01, 0.02, 0.05], r: [-0.10, 0.80, 0.58], rs: [0, 0.02, 0.06], F: SOFT, tw: 0.05, roll: 0.07, tq: 0.75 },
  };
  for (const id in RUN) { const R = RUN[id], F = R.F; if (F) { if (R.right) { R.R = [-F.p[0], F.p[1], F.p[2]]; R.Rs = [-F.s[0], F.s[1], F.s[2]]; R.Rl = [-F.l[0], F.l[1], F.l[2]]; } else { R.L = F.p; R.Ls = F.s; R.Ll = F.l; } } R.r = R.r || [0, -0.1, 1]; R.l = R.l || [0, -0.1, 1]; for (const k of ['rs', 'ls', 'Rl', 'Ll']) R[k] = R[k] || [0, 0, 0]; }

  const v = new T.Vector3(), qb = new T.Quaternion(), qi = new T.Quaternion(), ID = new T.Quaternion(), foot = () => ({ on: 1, x: 0, z: 0, yw: 0, x0: 0, z0: 0, w0: 0, y0: 0, a0: 0, tx: 0, tz: 0, lo: 0, u: 0, T: 0, y: 0, a: 0, set: 0, hold: 0 });
  // 现在脚在哪（身体坐标，骨架单位）
  function where(rig, i) { const B = rig.B, s = i ? 'R' : 'L'; v.set(0, -rig.l2, 0).applyQuaternion(B['shin' + s].quaternion); v.y -= rig.l1; v.applyQuaternion(B['leg' + s].quaternion).add(B['leg' + s].userData.o).applyQuaternion(B.hip.quaternion).add(B.hip.position); return v; }

  // st.vx st.vz 世界里的速度，st.go 是不是在走；tn 出招时身子额外转了多少。返回 {C 姿势, w 腿的比重, u 上身的比重}，没在走就返回 null
  M.gait = function (rig, st, dt, tn) {
    let g = rig.ga; if (st.vx === undefined || rig.kind !== 'h') return null; const ok = !(st.dash || st.glide || st.recall || st.stun || st.win || st.dead > 0), go = ok && !!st.go; if (!g) { if (!go) return null; g = rig.ga = { C: new Float32Array(M.MOI.NC), f: [foot(), foot()], on: 0, ph: 0, go: 0, w: 0, u: 0, a: 0, qx: 0, qz: 0, kx: 0, kz: 0, vx: 0, vz: 0, px: 0, pz: 0, py: 0, hx: 0, hy: 0, hz: 0, tx: 0, tz: 0, land: -1, yp: 0, idle: M.idleFeet(rig) }; }
    if (!ok || (!g.on && !go)) { g.on = g.w = g.u = g.a = g.go = 0; g.qx = g.qz = g.kx = g.kz = g.vx = g.vz = 0; g.land = -1; return null; }
    const R = RUN[rig.actor.id], gp = rig.group.position, S0 = rig.group.scale.y, mk = rig.mk, S = S0 * mk, yaw = rig.group.rotation.y + tn, cy = cos(yaw), sy = sin(yaw), F = g.f, o = rig.B.hip.userData.o, rest = o.y + rig.B.legL.userData.o.y - rig.l1 - rig.l2; g.land = -1;
    const put = (f, i) => { where(rig, i); const bx = v.x, bz = v.z; f.x = gp.x + S0 * (bx * cy + bz * sy); f.z = gp.z + S0 * (-bx * sy + bz * cy); f.y = max(0, (v.y - rest) / mk); f.yw = yaw; f.a = 0; f.on = 1; f.set = 0; };
    if (!g.on) { // 从站着开始：脚从现在的位置接着走，胯的位置慢慢过渡
      g.on = 1; g.w = 1; g.u = g.a = 0; g.go = 0; g.vx = g.vz = g.qx = g.qz = g.kx = g.kz = 0; put(F[0], 0); put(F[1], 1); const h = rig.B.hip.position; g.hx = (h.x - o.x) / mk; g.hy = (h.y - o.y) / mk; g.hz = (h.z - o.z) / mk; g.yp = 0; g.px = gp.x; g.pz = gp.z; const e = rig.B.hip.rotation; g.ex = e.x; g.ey = e.y; g.ez = e.z; g.blend = 1; g.py = yaw;
    }
    { const jx = gp.x - g.px, jz = gp.z - g.pz; if (hypot(jx, jz) > 1.6) for (const f of F) { f.x += jx; f.z += jz; f.x0 += jx; f.z0 += jz; f.tx += jx; f.tz += jz; } g.px = gp.x; g.pz = gp.z; }
    const vx = go ? st.vx : 0, vz = go ? st.vz : 0, V = hypot(vx, vz), vb = V / S, dx = V > 0.05 ? vx / V : sy, dz = V > 0.05 ? vz / V : cy;

    // —— 身子的倾斜 ——（世界方向）速度变多少，就被甩多少，再弹回来
    const lean = 0.052 * (R.lean || 1), kick = 1.15, W2 = 150, DM = 13.5; g.kx += (vx - g.vx) / S * kick; g.kz += (vz - g.vz) / S * kick; const turned = V > 0.4 && g.vx * vx + g.vz * vz < 0.26 * V * hypot(g.vx, g.vz); g.vx = vx; g.vz = vz;
    for (let n = Math.ceil(dt / 0.012), h = dt / max(1, n), i = 0; i < n; i++) { g.kx += ((vx / S * lean - g.qx) * W2 - g.kx * DM) * h; g.kz += ((vz / S * lean - g.qz) * W2 - g.kz * DM) * h; g.qx += g.kx * h; g.qz += g.kz * h; } { const l = hypot(g.qx, g.qz); if (l > 0.42) { g.qx *= 0.42 / l; g.qz *= 0.42 / l; } }
    const tx = (g.tx = g.qx * cy - g.qz * sy), tz = (g.tz = g.qx * sy + g.qz * cy);

    // —— 步子 ——
    const cad = (0.72 + 0.265 * min(vb, 4.6)) * (R.cad || 1), duty = lim(0.53 - 0.055 * vb, 0.27, 0.6), trav = vb * duty / cad, A = 0.43 * trav, back = 0.60 * trav + 0.06;
    const th0 = atan2(dx * cy - dz * sy, dx * sy + dz * cy), rev = abs(th0) > 1.75, thp = go && V > 0.4 ? (rev ? wrap(th0 + PI) : th0) : 0; g.yp += (lim(thp * 0.66, -0.85, 0.85) - g.yp) * (1 - exp(-dt * 14));
    const fw = yaw + g.yp, cf = cos(fw), sf = sin(fw), tw = R.tw;
    if (go) {
      if (!g.go || turned) { // 起步、掉头：靠后的脚先迈，靠前的脚撑住
        const b0 = (F[0].x - gp.x) * dx + (F[0].z - gp.z) * dz, b1 = (F[1].x - gp.x) * dx + (F[1].z - gp.z) * dz, r = !F[0].on && F[1].on ? 0 : !F[1].on && F[0].on ? 1 : b0 < b1 ? 0 : 1, q = duty + (1 - duty) * 0.34; g.ph = (q - r * 0.5 + 1) % 1; const f = F[r]; f.on = 0; f.set = 0; f.lo = q; f.x0 = f.x; f.z0 = f.z; f.w0 = f.yw; f.y0 = f.y; f.a0 = f.a; f.u = 0; f.hold = 0; const e = F[1 - r]; if (e.on) e.hold = 1; else { e.lo = (g.ph + (1 - r) * 0.5) % 1; e.x0 = e.x; e.z0 = e.z; e.w0 = e.yw; e.y0 = e.y; e.a0 = e.a; e.u = 0; } g.go = 1;
      }
      g.ph = (g.ph + cad * dt) % 1;
      for (let i = 0; i < 2; i++) {
        const f = F[i], sd = i ? -1 : 1, p = (g.ph + i * 0.5) % 1, tl = (p < 0.06 && !f.on ? 0 : 1 - p) / cad, X = gp.x + vx * tl + dx * A * S + sd * tw * cf * S, Z = gp.z + vz * tl + dz * A * S - sd * tw * sf * S;
        if (f.on) {
          const ox = (f.x - gp.x) / S, oz = (f.z - gp.z) / S, bk = -(ox * dx + oz * dz), far = hypot(ox, oz); if (p < duty) f.hold = 0; const s = p / duty, up = f.hold ? 0 : p < duty ? 0.78 * ss(0.42, 1.04, s) - 0.2 * (1 - ss(0, 0.16, s)) : 0; f.a += (up * lim(vb / 2.2, 0.35, 1) - f.a) * (1 - exp(-dt * 34)); f.y *= exp(-dt * 30);
          if ((p >= duty && p < 0.9 && !f.hold) || (bk > back + 0.12 && far > 0.34) || far > 0.72) { f.on = 0; f.set = 0; f.lo = p >= duty ? p : min(p, 0.99); f.x0 = f.x; f.z0 = f.z; f.w0 = f.yw; f.y0 = f.y; f.a0 = f.a; f.u = 0; f.tx = X; f.tz = Z; f.hold = 0; if (p < duty) f.late = 1; else f.late = 0; }
        }
        if (!f.on) {
          let u = p >= f.lo ? (p - f.lo) / (1 - f.lo) : 1; if (f.set) { f.set = 0; f.lo = min(p, 0.9); f.x0 = f.x; f.z0 = f.z; f.w0 = f.yw; f.y0 = f.y; f.a0 = f.a; f.u = 0; f.tx = X; f.tz = Z; u = 0; } if (u < f.u) u = 1; if (!f.u) { f.tx = X; f.tz = Z; } const kk = 1 - exp(-dt * 26); f.tx += (X - f.tx) * kk; f.tz += (Z - f.tz) * kk; f.u = max(u, 1e-3);
          const e = u * u * (3 - 2 * u), H = lim(0.09 + 0.085 * vb, 0.08, 0.40) * (1 - 0.3 * f.lo); f.x = mix(f.x0, f.tx, e); f.z = mix(f.z0, f.tz, e); f.yw = f.w0 + wrap(fw + sd * 0.06 - f.w0) * e; f.y = f.y0 * (1 - e) + H * Math.pow(sin(PI * u * (1.42 - 0.42 * u)), 1.45);
          const k = lim(vb / 2.4, 0.3, 1.1) * (rev ? 0.4 : 1); f.a = u < 0.2 ? mix(f.a0, 1.12 * k, ss(0, 0.2, u)) : u < 0.86 ? mix(1.12, -0.24, ss(0.2, 0.86, u)) * k : -0.24 * k; if (u >= 1) { f.on = 1; f.x = f.tx; f.z = f.tz; f.y = 0; g.land = i; f.hold = 0; }
        }
      }
    } else { // 收步：抬着的脚就近放下，站歪了的再挪一小步
      g.go = 0; for (let i = 0; i < 2; i++) {
        const f = F[i], h = g.idle[i], X = gp.x + S0 * (h[0] * cy + h[1] * sy), Z = gp.z + S0 * (-h[0] * sy + h[1] * cy), far = hypot(X - f.x, Z - f.z) / S, e2 = F[1 - i];
        if (f.on) { f.a *= exp(-dt * 24); f.y *= exp(-dt * 24); if (far > 0.05 && (e2.on || e2.u > 0.72) && !(e2.on && i === 1 && hypot(gp.x + S0 * (g.idle[0][0] * cy + g.idle[0][1] * sy) - F[0].x, gp.z + S0 * (-g.idle[0][0] * sy + g.idle[0][1] * cy) - F[0].z) / S > far)) { f.on = 0; f.set = 1; f.T = 0.15 + min(0.09, far * 0.16); f.u = 0; f.x0 = f.x; f.z0 = f.z; f.w0 = f.yw; f.y0 = f.y; f.a0 = f.a; f.up = 0.05 + min(0.09, far * 0.16); } }
        else { if (!f.set) { f.set = 1; f.T = 0.15 + f.y * 0.2; f.u = 0; f.x0 = f.x; f.z0 = f.z; f.w0 = f.yw; f.y0 = f.y; f.a0 = f.a; f.up = 0.01; } f.u = min(1, f.u + dt / f.T); const u = f.u, e = 1 - (1 - u) * (1 - u); f.x = mix(f.x0, X, e); f.z = mix(f.z0, Z, e); f.yw = f.w0 + wrap(yaw - f.w0) * e; f.y = f.y0 * (1 - e) * (1 - u) + f.up * sin(PI * u); f.a = f.a0 * (1 - e) + sin(PI * u) * 0.18; if (u >= 1) { f.on = 1; f.set = 0; f.y = f.a = 0; g.land = i; } }
      }
    }
    const calm = !go && F[0].on && F[1].on && hypot(g.qx, g.qz) < 0.035 && hypot(g.kx, g.kz) < 0.4, r8 = (n) => 1 - exp(-dt * n);
    g.a += ((go ? lim(vb / 2.1, 0.3, 1.12) : 0) - g.a) * r8(go ? 13 : 11); g.u += ((go ? 1 : 0) - g.u) * r8(go ? 13 : 8.5); if (calm || (!go && rig.mo)) { g.w -= dt * 8; if (g.w <= 0) { g.on = g.w = g.u = g.a = 0; return null; } } else g.w = min(1, g.w + dt * 9);

    // —— 胯和腰 —— 着地时沉下去，腾空时升起来；胯和肩反着拧
    const C = g.C, a = g.a, th = TAU * (g.ph - duty / 2), s1 = sin(th), c1 = cos(th), c2 = cos(2 * th), hop = mix(-0.016, 0.036, ss(1.1, 2.1, vb)) * (R.bob || 1), roll = (R.roll || 0.055) * a, Ay = 0.20 * a, Ac = 0.30 * (R.tq || 1) * a, yp = g.yp * a;
    g.blend = max(0, g.blend - dt * 7); const b = g.blend * g.blend * (3 - 2 * g.blend), set3 = (i, x, y, z) => { C[i] = x; C[i + 1] = y; C[i + 2] = z; }; C.fill(0);
    set3(I.h, (R.sway || 0.018) * c1 * a + tx * 0.12 + (g.idle.hx || 0) * (1 - min(1, a)), -(0.045 + 0.012 * vb) * a - hop * c2 * a + (g.idle.hy || 0) * (1 - min(1, a)), tz * 0.16 + 0.012 * sin(2 * th) * a);
    set3(I.H, 0.05 * a + tz * 0.42, yp + Ay * s1, roll * c1 - tx * 0.42); if (b > 0) { C[I.h] = mix(C[I.h], g.hx, b); C[I.h + 1] = mix(C[I.h + 1], g.hy, b); C[I.h + 2] = mix(C[I.h + 2], g.hz, b); C[I.H] = mix(C[I.H], g.ex, b); C[I.H + 1] = mix(C[I.H + 1], g.ey, b); C[I.H + 2] = mix(C[I.H + 2], g.ez, b); }
    let yr = dt > 0 ? wrap(yaw - g.py) / dt : 0; g.py = yaw; g.yr = (g.yr || 0) + (lim(yr, -12, 12) - (g.yr || 0)) * r8(16); const lag = g.yr * 0.022;
    set3(I.s, 0.02 + tz * 0.62 + 0.028 * cos(2 * th - 0.7) * a, -yp * 0.95 - (Ay + Ac) * s1 - lag, -roll * 1.55 * c1 - tx * 0.62); set3(I.d, -0.02 + 0.035 * cos(2 * th - 1.5) * a, lag * 1.6, 0);

    // —— 手 —— 位置按胸口来定，胸口怎么动手就跟着怎么动；加速时手慢半拍
    const w1 = sin(th - 0.35), aL = w1 * a, aR = -aL, bb = cos(2 * th - 0.9) * a, k = mk, lz = lim(-(g.kx * sy + g.kz * cy) * 0.035, -0.10, 0.10), lx = lim(-(g.kx * cy - g.kz * sy) * 0.035, -0.10, 0.10);
    pelvis(rig, C); torso(rig, C); const cx0 = rig.B.spine.userData.o, cx1 = rig.B.chest.userData.o, nx = o.x + cx0.x + cx1.x, ny = o.y + cx0.y + cx1.y, nz = o.z + cx0.z + cx1.z; qb.copy(ID).slerp(qC, 0.9);
    for (let i = 0; i < 2; i++) { const P = i ? R.L : R.R, Q = i ? R.Ls : R.Rs, E = i ? R.Ll : R.Rl, D = i ? R.l : R.r, D2 = i ? R.ls : R.rs, q = i ? aL : aR, c = i ? I.L : I.R, d = i ? I.l : I.r; v.set((P[0] + Q[0] * q + E[0] * q * q + lx) * k - nx, (P[1] + Q[1] * q + E[1] * q * q - 0.014 * bb) * k - ny, (P[2] + Q[2] * q + E[2] * q * q + lz) * k - nz).applyQuaternion(qb).add(pC); C[c] = v.x / k; C[c + 1] = v.y / k; C[c + 2] = v.z / k; v.set(D[0] + D2[0] * q, D[1] + D2[1] * q - 0.05 * bb, D[2] + D2[2] * q).normalize().applyQuaternion(qb); C[d] = v.x; C[d + 1] = v.y; C[d + 2] = v.z; }
    C[I.W] = R.W || 0; C[I.w] = R.w || 0;

    // —— 脚 —— 换回身体坐标；脚跟抬起来的时候，以脚趾为轴
    for (let i = 0; i < 2; i++) { const f = F[i], n = i ? 'R' : 'L', t = rig.B['toe' + n].userData.o, ax = (f.x - gp.x) / S0, az = (f.z - gp.z) / S0, y = lim(wrap(f.yw - yaw), -1.3, 1.3), p = max(0, f.a), q = I[i ? 'Q' : 'P']; const uy = t.y * (1 - cos(p)) + t.z * sin(p), uz = t.z * (1 - cos(p)) - t.y * sin(p) * 1; C[q] = (ax * cy - az * sy + uz * sin(y)) / k; C[q + 1] = f.y + max(0, uy) / k; C[q + 2] = (ax * sy + az * cy + uz * cos(y)) / k; C[i ? I.q : I.p] = y; FT.f[i] = f.a; FT.b[i] = f.on ? p : p * 0.25; }
    return g;
  };
})(typeof window !== 'undefined' ? window : globalThis);
