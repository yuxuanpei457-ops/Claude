// 打架的脑子：估胜负、挑目标、算每个技能值不值得放、每一步往哪走。
// 只用自己这边看得见的东西。对面的技能好没好，是按上一次看见他放的时间估的；弹道和预警圈要过了反应时间才会躲。
(function (G) {
  const M = (G.M = G.M || {}), AI = M.AI, { map, dist, hyp, clamp, CFG } = M, { hpr } = AI, PI = Math.PI, SPAN = 6;

  // 训练出来的参数。tools/train 里的脚本改这张表，再让新旧两版对打，赢得多才留下
  const W = (AI.W = {
    os: 1.9, on: 0, tw: 1.2, mn: 0.05, ra: 11, upR: 0.564, upM: 0.393, hit: 1.6, cw: 0.47, // 估胜负，用一万两千场遭遇战的结果拟合出来的（tools/train/fit.py）
    hm: { taoyuan: 1.48, lingshuang: 0.63, tieyun: 1.3, zuichuan: 1.32, caiyue: 0.85, xiuli: 0.63, yanqiu: 1.23, dengye: 1, yuanfei: 1.05, yantang: 0.92 }, he: { taoyuan: 0.88, lingshuang: 1.87, tieyun: 0.92, zuichuan: 0.85, caiyue: 0.96, xiuli: 0.85, yanqiu: 0.65, dengye: 0.9, yuanfei: 1.41, yantang: 1.14 }, // 每个英雄实际打得出、扛得住多少
    go: 0.278, stay: 0.232, leave: 0.257, low: 0.237, // 上、留、撤的界线
    vd: 1.07, vk: 0.761, vc: 1.3, vs: 0.0245, juke: 0.781, th: 0.0673, thm: 0.228, thp: 0.033, thU: 0.226, gap: 0.647, risk: 0.48, // 放技能
    fear: 0.806, fearC: 0.599, fearF: 2.67, gain: 0.877, pull: 0.0568, dodge: 1.87, tfear: 0.45, side: 0.0132, keep: 0.0535, // 走位。这三行是自己跟自己打了三十一代留下来的（tools/train/evolve.js）
  });
  AI.tune = (j) => { for (const k in j) if (k in W) { if (W[k] && typeof W[k] === 'object') Object.assign(W[k], j[k]); else W[k] = j[k]; } };

  // 每个技能的样子。f 形状：lob 落点 line 直线 cone 扇形 dash 冲过去 leap 跳过去 nova 身边一圈 shield 护盾 buff 加强自己 hop 只挪位置
  // d 起手到生效几秒 v 弹速 r 半径或半宽 R 距离 k 伤害系数 [额外物攻, 法强, 最大生命] n 一般能打中几段 m 法术 cc 控住几秒 sl 减速几秒 one 被第一个人挡住
  const KIT = (AI.KIT = {
    taoyuan: [{ f: 'lob', d: 0.67, r: 2, R: 7, k: [0, 0, 0.03], m: 1, sl: 2 }, { f: 'dash', d: 0.15, v: 17, r: 1, R: 6, k: [0, 0, 0.04], cc: 0.75 }, { f: 'nova', d: 1.2, r: 4.2, k: [0, 0, 0.06], m: 1, cc: 1, pull: 1 }],
    lingshuang: [{ f: 'line', d: 0.2, v: 15, r: 1.1, R: 8, k: [0, 0.55], m: 1, sl: 1.2 }, { f: 'shield', d: 0.1, R: 7, k: [0, 0.6], m: 1 }, { f: 'lob', d: 1, r: 3.4, R: 8, k: [0, 0.7], m: 1, cc: 1.2 }],
    tieyun: [{ f: 'cone', d: 0.28, r: 3.4, h: 0.75, k: [0.95], sl: 1.2 }, { f: 'dash', d: 0.05, v: 19, r: 0.9, R: 4.6, k: [0.6], sh: 1 }, { f: 'leap', d: 0.68, r: 2.7, R: 7, k: [1.1], cc: 1, ex: 0.8 }],
    zuichuan: [{ f: 'cone', d: 0.2, r: 4.8, h: 0.55, k: [1.1], n: 1.35 }, { f: 'dash', d: 0, v: 16, r: 1, R: 3.4, k: [0.5], cc: 0.2 }, { f: 'nova', d: 0.25, r: 3, k: [0.7], buff: 0.35, heal: 0.12 }],
    caiyue: [{ f: 'dash', d: 0, v: 24, r: 0.9, R: 5, k: [0.95] }, { f: 'line', d: 0.15, v: 15, r: 0.8, R: 7.5, k: [0.7], n: 1.4, sl: 1 }, { f: 'nova', d: 1.15, r: 3.2, k: [1.2], ghost: 1, ex: 0.5 }],
    xiuli: [{ f: 'line', d: 0.12, v: 22, r: 0.5, R: 6.5, k: [0.4], n: 2.1, one: 1 }, { f: 'line', d: 0.15, v: 24, r: 0.55, R: 7, k: [0.7], one: 1, to: 1 }, { f: 'nova', d: 0.3, r: 4.8, k: [1], cc: 1.2 }],
    yanqiu: [{ f: 'line', d: 0.22, v: 22, r: 0.8, R: 8.5, k: [0, 0.7], n: 1.15, m: 1 }, { f: 'lob', d: 0.8, r: 2.3, R: 8, k: [0, 0.55], m: 1, cc: 1.1 }, { f: 'line', d: 0.45, v: 13, r: 2.1, R: 11, k: [0, 0.45], n: 2.1, m: 1, sl: 0.6 }],
    dengye: [{ f: 'lob', d: 0.7, r: 2.2, R: 8, k: [0, 0.75], n: 1.15, m: 1 }, { f: 'line', d: 0.2, v: 15, r: 0.6, R: 7.5, k: [0, 0.5], m: 1, cc: 1.3, one: 1 }, { f: 'nova', d: 0.5, r: 5, k: [0, 0.2], n: 4.5, m: 1, sl: 2 }],
    yuanfei: [{ f: 'buff', d: 0, k: [0] }, { f: 'hop', d: 0, v: 15, R: 4.4, k: [0.5] }, { f: 'line', d: 0.4, v: 16, r: 0.9, R: 40, k: [1], cc: 1.3, hero: 1 }],
    yantang: [{ f: 'line', d: 0.22, v: 19, r: 0.5, R: 9, k: [0.9], one: 1 }, { f: 'line', d: 0.05, v: 10, r: 1, R: 5.5, k: [0.6], sl: 1.5, back: 2.8 }, { f: 'lob', d: 0.5, r: 3.4, R: 9.5, k: [0.35], n: 4.5, sl: 2 }],
  });
  const WORTH = { tank: 0.8, support: 0.95, fighter: 0.95, assassin: 1.1, mage: 1.15, marksman: 1.2 };

  // 看见谁放了什么技能，记下来，估他什么时候再有
  AI.onCast = function (S, u, i, team) { if (team === u.team || !u.vis[team]) return; const B = S.brain[team]; (B.cds || (B.cds = {}))[u.idx] = B.cds[u.idx] || [0, 0, 0]; B.cds[u.idx][i] = S.time + S.cdOf(u, i); };
  const left = (S, h, i, team) => { if (h.team === team) return h.cd[i]; const c = S.brain[team].cds; return c && c[h.idx] ? Math.max(0, c[h.idx][i] - S.time) : 0; };
  const skd = (u, i) => { const K = KIT[u.id][i], s = u.S; return K.f === 'buff' ? 0 : (u.D.skills[i].v(Math.max(1, u.sk[i])) + (K.k[0] || 0) * s.bad + (K.k[1] || 0) * s.ap + (K.k[2] || 0) * s.hp) * (K.n || 1); };
  const soft = (u, t, m) => { const s = u.S, d = m ? t.S.mr * (1 - (s.mpp || 0)) - (s.mp2 || 0) : t.S.arm * (1 - (s.app || 0)) - (s.ap2 || 0); return 600 / (600 + Math.max(0, d)) * (1 + (s.amp || 0)); };
  const held = (t, root) => { let m = 0; for (const b of t.buffs) if ((b.cc === 'stun' || b.cc === 'air' || b.cc === 'charm' || (root && b.cc === 'root')) && b.t > m) m = b.t; return m; };

  // 一个人接下来六秒能打出多少（p）、扛得住多少（e）、一秒普攻多少（a），还有他够得着多远（reach：[距离, 每秒伤害]）
  function might(S, h, team) {
    const me = h.team === team, q = me ? h.mg : h.mq; if (q && S.time - q.t < 0.25) return q; const s = h.S, K = KIT[h.id], a = s.ad * CFG.basicK * (1 + s.crit * (0.75 + s.critd)) * s.as * (1 + s.amp), far = h.range > 3, reach = [[h.range + 0.9 + (far ? 0 : 0.8), a]]; let p = a * SPAN * (far ? W.upR : W.upM), e = h.hp + h.shield;
    for (let i = 0; i < 3; i++) {
      if (!h.sk[i] || (me && h.mp < S.mpOf(h, i))) continue; const k = K[i], l = left(S, h, i, team), n = l < SPAN ? 1 + Math.floor((SPAN - l) / S.cdOf(h, i)) : 0; if (!n) continue; const d = skd(h, i) * (1 + s.amp);
      if (k.f === 'shield') { e += d * 0.8 * n; continue; } if (k.f === 'buff') { p *= 1.18; continue; } if (k.heal) e += s.hp * k.heal; if (k.sh) e += 200 + s.hp * 0.05; p += d * n * W.hit + (k.cc || 0) * a * W.cw; if (l < 0.7 && k.R !== 40) reach.push([(k.R || 0) + (k.f === 'line' || k.f === 'dash' ? 0.6 : k.r) + 0.4, d * 0.4 + (k.cc || 0) * a * 0.5]);
    }
    e *= (600 + (s.arm + s.mr) / 2) / 600 / (1 - Math.min(0.7, s.dr || 0)); const r = { t: S.time, p: p * (W.hm[h.id] || 1), e: e * (W.he[h.id] || 1), a, reach }; if (me) h.mg = r; else h.mq = r; return r;
  }

  // 在 (x,z) 打一架，我们这边有几成胜算。附近的人按多快能赶到算分量；刚从视野里消失的人，按可能还在附近算一部分
  function odds(S, team, x, z, me, extra) {
    const B = S.brain[team], T = S.time; let pa = 0, ea = 0, pb = 0, eb = 0, na = 0, nb = 0;
    for (const h of S.heroes) {
      if (!h.alive || S.has(h, 'reviving')) continue; let w; if (h.team === team) { w = h === me ? 1 : clamp(1.4 - hyp(h.x - x, h.z - z) / W.ra, 0, 1); if (h !== me && (h.home || h.recall || h.ai.state === 'retreat')) w *= 0.2; if (extra && extra.has(h.idx)) w = Math.max(w, 0.85); }
      else if (h.vis[team]) w = clamp(1.4 - hyp(h.x - x, h.z - z) / W.ra, 0, 1); else { const m = B.mem && B.mem[h.idx], a = m ? T - m.t : 99; if (a > 9) continue; w = clamp(1.4 - Math.max(0, hyp(m.x - x, m.z - z) - a * 1.5) / W.ra, 0, 1) * (1 - a / 9) * 0.75; }
      if (w < 0.05) continue; const q = might(S, h, team); if (h.team === team) { pa += q.p * w; ea += q.e * w; na += w; } else { pb += q.p * w; eb += q.e * w; nb += w; }
    }
    if (!nb) return 1; if (!na) return 0; let b = 0; for (const w of S.towers) { if (!w.alive) continue; const d = hyp(w.x - x, w.z - z); if (d > w.range + 1.5) continue; const k = W.tw * clamp((w.range + 1.5 - d) / 2, 0, 1); if (w.team === team) b += k; else b -= k * (w.target && w.target.team === team && w.target.kind === 'minion' ? 0.45 : 1); }
    let mm = 0; for (const q of S.units) if (q.alive && q.kind === 'minion' && Math.abs(q.x - x) < 7 && Math.abs(q.z - z) < 7) mm += q.team === team ? 1 : -1; b += clamp(mm, -6, 6) * W.mn; return 1 / (1 + Math.exp(-(W.os * Math.log((pa * ea) / (pb * eb)) + W.on * (na - nb) + b)));
  }

  // 预判：t 过 T 秒会在哪。被控住的人哪也去不了；q 是他还能自由走动的时间，用来估打不打得中
  function lead(S, u, t, T) {
    let q = Math.max(0, T - held(t, true)); if (t.wind || t.casting) q = Math.max(0, q - 0.12); if (q <= 0) return { x: t.x, z: t.z, u: t, q: 0 }; let vx = (t.x - t.px) / S.dt, vz = (t.z - t.pz) / S.dt; const v = hyp(vx, vz), mx = S.speed(t) * 1.15; if (v > mx) { vx *= mx / v; vz *= mx / v; }
    const k = [0, 0.6, 0.9][u.diff] * q, e = [1.5, 0.7, 0.2][u.diff]; let x = t.x + vx * k, z = t.z + vz * k; if (map.at(x, z) < 0) { x = (x + t.x) / 2; z = (z + t.z) / 2; } return { x: x + (S.rand() - 0.5) * e, z: z + (S.rand() - 0.5) * e, u: t, q };
  }

  // 第 i 个技能朝 (x,z) 放，能值多少：打掉几成血、能不能打死、控住几秒
  function worthOf(S, u, i, K, x, z, L, ctx) {
    const dx0 = x - u.x, dz0 = z - u.z, l0 = hyp(dx0, dz0) || 1, dx = dx0 / l0, dz = dz0 / l0, dmg = skd(u, i); let v = 0, n = 0;
    for (const p of L) {
      const t = p.u; let off, room; const rx = p.x - u.x, rz = p.z - u.z;
      if (K.f === 'lob' || K.f === 'leap') { off = hyp(p.x - x, p.z - z); room = K.r + t.r; } else if (K.f === 'nova') { off = hyp(rx, rz) - (K.pull ? 0.8 : 0); room = K.r + t.r; } else { const al = rx * dx + rz * dz; off = Math.abs(rx * dz - rz * dx); room = K.r + t.r; if (al < -0.5 || al > (K.R || K.r) + t.r) continue; if (K.f === 'cone') { if (hyp(rx, rz) > K.r + t.r) continue; const a = Math.acos(clamp(al / (hyp(rx, rz) || 1), -1, 1)); off = a; room = K.h + 0.2; } }
      if (off > room) continue; const run = S.speed(t) * p.q * W.juke, ph = K.f === 'cone' ? 1 - 0.4 * off / room : clamp((room - off * 0.6) / (run + 0.01), 0, 1), hp = t.hp + t.shield; let d = dmg * soft(u, t, K.m); if (K.ex) d *= 1 + K.ex * (1 - hpr(t)); if (S.has(t, 'reviving')) continue;
      let q = Math.min(d, hp) / t.S.hp * W.vd + (d >= hp ? W.vk : 0) + (K.sl || 0) * W.vs; if (K.cc) { const now = held(t), use = Math.max(0, K.cc - Math.max(0, now - (K.d || 0))); q += use * W.vc * clamp((ctx.dps || 0) / hp, 0.06, 0.6); if (t.casting && t.casting.i === 2) q += 0.2; } v += q * ph * (WORTH[t.D.role] || 1); n++;
    }
    return n > 1 && i === 2 ? v * 1.1 : v;
  }

  // 三个技能都算一遍，挑最值得的放。commit 时允许冲进去；没打算打的时候只放远的
  function cast(S, u, t, ctx) {
    if (u.casting || u.dash || S.cc(u, 'silence')) return false; const foes = ctx.foes, commit = ctx.commit; let best = null, bv = 0; const R0 = S.atkRange(u) + t.r, d0 = dist(u, t);
    const heat = u.id === 'tieyun' && (S.has(u, 'heat') || {}).stacks >= 3, pins = u.id === 'xiuli' && (S.has(t, 'pin' + u.idx) || {}).stacks >= 3; if ((heat || pins) && d0 < R0 + 0.3 && u.atkCd < 0.35) return false; // 攒满了先普攻一下
    for (let i = 0; i < 3; i++) {
      if (!S.ready(u, i)) continue; const K = KIT[u.id][i], sk = u.D.skills[i], alt = u.st.alt && u.st.alt[i]; if (K.f === 'shield') continue; const share = alt ? 0 : S.mpOf(u, i) / Math.max(1, u.mp); let th = (i === 2 ? W.thU : W.th + W.thm * share) + (commit ? 0 : W.thp + (i === 2 ? 0.12 : 0)) + (S.rand() - 0.5) * 0.04; if (u.diff === 0 && S.rand() < 0.5) continue;
      if (K.f === 'buff') { if (d0 < R0 + 0.5 && commit && 0.3 - th > bv) { bv = 0.3 - th; best = { i, a: t }; } continue; }
      if (K.f === 'hop') { const kill = commit && ctx.kill && d0 > R0 && d0 < R0 + 3.6; if (kill && bv < 0.3) { bv = 0.3; best = { i, a: t }; } continue; }
      if (u.id === 'tieyun' && K.f === 'leap' && !commit && !ctx.kill) continue; const move = K.f === 'dash' || K.f === 'leap' || K.to; if (move && !commit && !ctx.kill) continue;
      const L = []; for (const f of foes) { const d = dist(u, f), T = (K.d || 0) + (K.v ? d / K.v : 0); if (d < (K.f === 'nova' || K.f === 'cone' ? K.r : K.R) + (K.f === 'lob' || K.f === 'leap' ? K.r : 0) + 2) L.push(lead(S, u, f, T)); } if (!L.length) continue; const mine = L.find((p) => p.u === t), C = [];
      if (K.f === 'nova') C.push(u); else { for (const p of L) if (p.u === t || L.length < 4 || hpr(p.u) < 0.4) C.push(p); if (mine && (K.f === 'lob' || K.f === 'leap')) for (const p of L) if (p !== mine && hyp(p.x - mine.x, p.z - mine.z) < K.r * 1.9) C.push({ x: (p.x + mine.x) / 2, z: (p.z + mine.z) / 2, u: t }); }
      for (const a of C) {
        const d = hyp(a.x - u.x, a.z - u.z); if (K.f !== 'nova' && d > (K.f === 'cone' ? K.r : K.R) + (K.f === 'lob' || K.f === 'leap' ? K.r * 0.5 : t.r)) continue; if (K.one && a.u && S.lineFoes(u.team, u.x, u.z, a.x, a.z, K.r).some((q) => q !== a.u && dist(q, u) < d - 0.3)) continue;
        let v = worthOf(S, u, i, K, a.x, a.z, L, ctx); if (!v && !move) continue; if (K.buff && commit && d0 < 3.2) v += K.buff * (1.2 - hpr(u)); if (K.ghost && hpr(u) < 0.45) v += 0.2; if (K.back && d0 < 3.6 && t.range < 3) v += 0.22;
        if (move) { const e = K.f === 'leap' ? a : { x: u.x + (a.x - u.x) / (d || 1) * (K.to ? d : K.R), z: u.z + (a.z - u.z) / (d || 1) * (K.to ? d : K.R) }; if (d0 > R0 + 0.8 && commit) v += W.gap * Math.max(0, ctx.odds - 0.45) * (ctx.kill ? 1.6 : 1) + (K.to || K.f === 'leap' ? 0 : 0.04); const tw = AI.towerThreat(S, u, e.x, e.z, 0); if (tw && !ctx.dive) v -= 0.6; if (d0 < 1.7 && !K.cc && !alt) v -= 0.12; v -= W.risk * Math.max(0, 0.5 - ctx.odds) * (ctx.kill ? 0.3 : 1); }
        if (v - th > bv) { bv = v - th; best = { i, a }; }
      }
    }
    if (!best) return false; return S.cast(u, best.i, { x: best.a.x, z: best.a.z, u: best.a.u || t });
  }

  // 挑目标：打得动、值钱、够得着、队友也在打的
  function pick(S, u, L, B) {
    let best = null, bs = -1e9; const R = S.atkRange(u), C = AI.coachOf(S, B); for (const h of L) { const d = dist(u, h), q = might(S, h, u.team), gap = Math.max(0, d - R - h.r); let s = (WORTH[h.D.role] || 1) * 0.5 + (1 - hpr(h)) * 0.8 + clamp(q.p / q.e, 0, 3) * 0.16 - gap * (u.range > 3 ? 0.2 : 0.15) + (u.ai.ft === h ? 0.14 : 0) + (B.fo === h && S.time - B.foT < 3 ? 0.16 : 0); if (AI.towerThreat(S, u, h.x, h.z, -1)) s -= 0.5; if (S.has(h, 'reviving') || S.has(h, 'purge')) s -= 1; if (h.shield > h.S.hp * 0.12) s -= 0.12; if (C) s += h.idx === C.focus ? 0.22 : h.idx === C.avoid ? -0.18 : 0; if (s > bs) { bs = s; best = h; } } return best;
  }

  // 要躲的东西：飞过来的、快落下来的、地上烧着的。过了反应时间才算看见，也不是每一个都看得清
  const RT = [9, 0.3, 0.17], SEE = [0, 0.6, 0.92], ZONE = { kilnult: 0.45, lights: 0.12, barrage: 0.16, fire: 0.05, mud: 0.05 };
  const HARD = { thread: 0.4, guide: 0.45, bigkite: 0.6, crane: 0.16, needle: 0.12, inkline: 0.22, wave: 0.18, rocket: 0.22, spinner: 0.2 };
  function dangers(S, u) {
    const D = []; if (!u.diff) return D; const rt = RT[u.diff] * (u.ai.p ? 0.7 + u.ai.p.quick * 0.6 : 1), sees = (id) => ((id * 7919 + u.idx * 104729) % 101) / 101 < SEE[u.diff];
    for (const p of S.projs) { if (p.team === u.team || p.homing || p.dead || (p.dist / p.speed < rt && !p.turned) || !sees(p.id)) continue; const rx = u.x - p.x, rz = u.z - p.z, al = rx * p.dx + rz * p.dz; if (al < -0.6 || al > p.speed * 1.1 || (!p.back && al > p.range - p.dist + 1)) continue; if (Math.abs(rx * p.dz - rz * p.dx) > p.w + u.r + 2.2) continue; D.push({ p, w: p.w + u.r + 0.22, k: HARD[p.vis] || 0.2 }); }
    for (const q of S.warns) if (q.team !== u.team && q.t > S.time && hyp(q.x - u.x, q.z - u.z) < q.r + u.r + 1.5 && sees(Math.round((q.t * 31 + q.x) * 7))) D.push({ c: q, r: q.r + u.r + 0.15, k: 0.5 });
    for (const z of S.zones) if (z.team !== u.team && ZONE[z.vis] && hyp(z.x - u.x, z.z - u.z) < z.r + u.r + 1.5) D.push({ c: z, r: z.r + u.r, k: ZONE[z.vis] }); return D;
  }

  // 走一步：十二个方向加原地不动，挨个打分。t 想打的人，gx/gz 想去的地方，fear 有多怕挨打
  const DIR = []; for (let k = 0; k < 12; k++) DIR.push([Math.sin(k * PI / 6), Math.cos(k * PI / 6)]);
  function feet(S, u, o) {
    const A = u.ai, sp = S.speed(u), T = o.look || 0.42, L = sp * T, me = might(S, u, u.team), t = o.t, D = dangers(S, u), foes = (o.foes || []).filter((h) => !S.has(h, 'reviving')), tw = S.towers.filter((w) => w.alive && w.team !== u.team && hyp(w.x - u.x, w.z - u.z) < w.range + 3), pals = o.pals || [];
    let R = 0, tx = 0, tz = 0, gain = 0; if (t) { R = S.atkRange(u) + t.r - 0.25; const k = Math.min(T, 0.35) * 0.8; tx = t.x + (t.x - t.px) / S.dt * k; tz = t.z + (t.z - t.pz) / S.dt * k; gain = clamp(me.a / Math.max(300, t.hp + t.shield), 0.03, 0.35) * W.gain * (o.gain || 1); } if (!(A.sideT > S.time)) { A.sideT = S.time + 0.5 + S.rand() * 1.1; A.sd = S.rand() < 0.5 ? -1 : 1; }
    let gl = 0, gx = 0, gz = 0; if (o.gx !== undefined) { gx = o.gx - u.x; gz = o.gz - u.z; gl = hyp(gx, gz) || 1; gx /= gl; gz /= gl; } const nf = foes[0]; let bs = -1e9, bk = -1, dang = 0;
    for (let k = -1; k < 12; k++) {
      const ux = k < 0 ? 0 : DIR[k][0], uz = k < 0 ? 0 : DIR[k][1], x = u.x + ux * L, z = u.z + uz * L; if (k >= 0 && (map.at(x, z) < u.r * 0.85 || map.at(u.x + ux * L * 0.5, u.z + uz * L * 0.5) < u.r * 0.85)) continue; let s = 0;
      if (t) { const d = hyp(tx - x, tz - z); s += d <= R ? gain : -(d - R) * (o.pull || W.pull) * (o.gain || 1); if (u.range > 3 && d < R) s += Math.min(d, R - 0.4) * 0.012; if (u.id === 'caiyue' && d < 3) s += -((x - t.x) * Math.sin(t.face) + (z - t.z) * Math.cos(t.face)) / (d || 1) * 0.03; }
      if (gl) s += gl < 0.6 ? (k < 0 ? 0.03 : 0) : (ux * gx + uz * gz) * (o.want || 0.06) * Math.min(1, gl / 2);
      let f = 0; for (const h of foes) { const d = hyp(h.x + (h.x - h.px) / S.dt * 0.25 - x, h.z + (h.z - h.pz) / S.dt * 0.25 - z), q = might(S, h, u.team), c = held(h) > 0.4 ? 0.15 : h.target === u ? 1.15 : 0.9; for (const r of q.reach) if (d < r[0] + 1.6) f += r[1] / me.e * clamp((r[0] + 1.6 - d) / 1.8, 0, 1) * c; } s -= f * (o.fear === undefined ? W.fear : o.fear);
      for (const w of tw) { const d = hyp(w.x - x, w.z - z), e = w.range + u.r + 0.35 - d; if (e > 0) s -= (o.dive ? W.tfear * 0.25 : W.tfear) * Math.min(1, 0.55 + e * 0.35); }
      let g = 0; for (const q of D) { if (q.p) { const p = q.p, rx = x - p.x, rz = z - p.z, al = rx * p.dx + rz * p.dz; if (al < -0.4) continue; const tt = clamp(al / p.speed, 0, T * 1.6), hx = u.x + ux * sp * tt, hz = u.z + uz * sp * tt, off = Math.abs((hx - p.x) * p.dz - (hz - p.z) * p.dx); if (off < q.w) g += q.k * (1.15 - 0.5 * off / q.w); } else { const d = hyp(x - q.c.x, z - q.c.z); if (d < q.r) g += q.k * (1 - 0.55 * d / q.r); } } s -= g * W.dodge; if (k < 0) dang = g;
      if (nf && k >= 0 && !o.flee) { const d = hyp(nf.x - u.x, nf.z - u.z); if (d < 9.5 && d > 2) s += (ux * (nf.z - u.z) - uz * (nf.x - u.x)) / d * A.sd * W.side; } for (const h of pals) { const d = hyp(h.x - x, h.z - z); if (d < 1.1) s -= 0.03; } if (k >= 0 && A.fx !== undefined) s += (ux * A.fx + uz * A.fz) * W.keep; const wl = map.at(x, z); if (wl < 1.1) s -= (1.1 - wl) * 0.05;
      if (s > bs) { bs = s; bk = k; }
    }
    A.dang = dang; return bk;
  }
  // 照着 feet 选的方向走，手上同时打着 t
  function step(S, u, o) {
    const A = u.ai, k = feet(S, u, o), t = o.t; if (u.recall) S.interrupt(u); if (k < 0) { A.fx = undefined; u.path = null; u.joy = null; if (t && dist(u, t) < S.atkRange(u) + t.r + 0.1) S.attack(u, t); else u.target = null; return; }
    A.fx = DIR[k][0]; A.fz = DIR[k][1]; u.path = null; u.joy = { x: A.fx, z: A.fz }; if (t && t.alive) { u.holdAtk = true; S.attack(u, t); } else { u.holdAtk = false; u.target = null; }
  }

  // 手上现成的能打掉他多少
  function burst(S, u, t) { let d = u.S.ad * CFG.basicK * soft(u, t, 0) * (u.range > 3 ? 2 : 1.6); for (let i = 0; i < 3; i++) if (S.ready(u, i)) { const K = KIT[u.id][i]; if (K.f === 'shield' || K.f === 'buff') continue; d += skd(u, i) * soft(u, t, K.m) * (K.f === 'nova' && K.d > 1 ? 0.5 : 0.75) * (K.ex ? 1 + K.ex * (1 - hpr(t)) : 1); } return d - t.shield; }
  // 校准用：把一个人的强弱拆成几份，tools/train/fit.js 拿去拟合
  AI.parts = (S, h) => { const s = h.S; let sk = 0, cc = 0, buff = 1, add = 0; const a = s.ad * CFG.basicK * (1 + s.crit * (0.75 + s.critd)) * s.as * (1 + s.amp); for (let i = 0; i < 3; i++) { if (!h.sk[i] || h.mp < S.mpOf(h, i)) continue; const k = KIT[h.id][i], l = h.cd[i], n = l < SPAN ? 1 + Math.floor((SPAN - l) / S.cdOf(h, i)) : 0; if (!n) continue; const d = skd(h, i) * (1 + s.amp); if (k.f === 'shield') add += d * 0.8 * n; else if (k.f === 'buff') buff = 1.18; else { if (k.heal) add += s.hp * k.heal; if (k.sh) add += 200 + s.hp * 0.05; sk += d * n; cc += (k.cc || 0) * a * 1.5; } } return { id: h.id, far: h.range > 3 ? 1 : 0, a: a * SPAN, sk, cc, buff, e: (h.hp + h.shield + add) * (600 + (s.arm + s.mr) / 2) / 600 / (1 - Math.min(0.7, s.dr || 0)) }; };
  Object.assign(AI, { might, odds, cast, pick, feet, step, burst, lead2: lead, held, skd, worthRole: WORTH });
})(typeof window !== 'undefined' ? window : globalThis);
