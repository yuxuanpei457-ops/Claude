// 电脑英雄的大局：看得到什么、打算做什么、什么时候改主意。
// 这里没有任何到点就触发的动作。每个英雄隔一两秒给眼前的几件事打分（补线、打野、守塔、推进、抓人、支援、打龙、回家、跟人），挑最值得的做；
// 性子、反应快慢、看不看小地图人人不同，只知道自己这边看得见的事。几个人一起动手，是有人看准机会提议、附近的人愿意才会发生，做完就散。
(function (G) {
  const M = (G.M = G.M || {}), AI = M.AI, { map, dist, hyp, clamp } = M, { laneT, laneP, laneFront, frontTower, laneOf, power, hpr } = AI;
  const LEN = [0, 1, 2].map((l) => { const p = map.lanes[l], q = p[p.length - 1]; return laneT(l, q[0], q[1]); }), GAIN = { 1: 0.25, 2: 0.34, 3: 0.5, core: 0.62 }, WEIGH = [0, 0.95, 1.4, 3.0, 4.8];
  const eta = (S, u, x, z) => hyp(u.x - x, u.z - z) * 1.18 / Math.max(2.4, S.speed(u)); // 走过去大约要几秒
  const laneD = (l, x, z) => { const p = laneP(l, laneT(l, x, z)); return hyp(p.x - x, p.z - z); };
  const laneAt = (h) => { let b = -1, d = 8; for (let l = 0; l < 3; l++) { const e = laneD(l, h.x, h.z); if (e < d) { d = e; b = l; } } return b; };

  // 每个人的性子：敢不敢打、合不合群、贪不贪钱、爱不爱游走、看不看小地图、反应要几秒、隔多久想一次
  AI.persona = function (S, u) {
    const n = (a, b) => a + (b - a) * S.rand(), L = u.lane, d = u.diff;
    return { aggr: n(0.84, 1.2), team: n(0.7, 1.3) * (L === 'sup' ? 1.25 : L === 'jg' ? 1.1 : L === 'top' ? 0.85 : 1), farm: n(0.85, 1.18) * (L === 'adc' ? 1.15 : L === 'sup' ? 0.7 : 1), roam: n(0.7, 1.3) * (L === 'jg' ? 1.2 : L === 'mid' ? 1.08 : L === 'adc' ? 0.6 : 0.9), care: n(0.75, 1.25), lead: S.rand(), lag: [1.7, 1.0, 0.5][d] * n(0.55, 1.7), beat: n(1.5, 3.0), home: n(-0.07, 0.08), loose: n(170, 330), first: S.rand() < 0.5 ? 'indigo' : 'cinnabar' };
  };

  // —— 队伍知道的事 ——
  AI.brain = function (S, team) {
    const B = S.brain[team], T = S.time, foe = 1 - team; if (!B.mem) { B.mem = S.heroes.map(() => ({ t: -99, x: 0, z: 0, hp: 1 })); B.lanes = [{ l: 0 }, { l: 1 }, { l: 2 }]; B.seen = {}; B.thr = []; B.nextCall = 90 + S.rand() * 110; }
    const mine = S.heroes.filter((h) => h.team === team), foes = S.heroes.filter((h) => h.team === foe), up = mine.filter((h) => h.alive);
    for (const h of foes) { const m = B.mem[h.idx]; if (!h.alive) { m.dead = true; m.back = h.respawn; continue; } if (m.dead) { m.dead = false; m.x = map.fountain[foe].x; m.z = 0; m.t = T; } if (h.vis[team]) { m.vx = h.x - m.x; m.vz = h.z - m.z; m.x = h.x; m.z = h.z; m.t = T; m.hp = hpr(h); } }
    B.nd = foes.filter((h) => !h.alive && h.respawn > 5).length; B.adv = up.length - foes.filter((h) => h.alive).length; B.lost = foes.filter((h) => h.alive && T - B.mem[h.idx].t > 6).length;
    // 三条路：兵线推到哪了（0 是自己家，1 是对面家），两边各有多少兵
    const mob = S.units.filter((q) => q.alive && q.kind === 'minion'); for (const L of B.lanes) {
      const l = L.l, a = laneFront(S, team, l), b = laneFront(S, foe, l), at = (o) => { const t = laneT(l, o.x, o.z) / LEN[l]; return team ? 1 - t : t; }; L.F = frontTower(S, team, l); L.E = frontTower(S, foe, l); L.at = a && b ? (at(a) + at(b)) / 2 : a ? at(a) : b ? at(b) : 0.5; const p = laneP(l, (team ? 1 - L.at : L.at) * LEN[l]); L.x = p.x; L.z = p.z; L.wave = !!(a || b);
      L.em = L.mm = L.cover = L.press = 0; for (const q of mob) { const w = q.type === 'super' ? 2.5 : q.type === 'siege' ? 1.6 : 1; if (q.team === team) { if (q.lane === l && hyp(q.x - p.x, q.z - p.z) < 11) L.mm += w; if (dist(q, L.E) < 11) L.cover += w; } else { if (q.lane === l && hyp(q.x - p.x, q.z - p.z) < 11) L.em += w; if (dist(q, L.F) < 11) L.press += w; } }
      L.foes = 0; for (const h of foes) { const m = B.mem[h.idx]; if (h.alive && T - m.t < 7 && hyp(m.x - p.x, m.z - p.z) < 17) L.foes++; }
    }
    // 谁在打我们的塔和家：来了几个人、多少兵、还能撑多久
    B.thr = []; const core = S.towers.find((w) => w.kind === 'core' && w.team === team), open = B.lanes.some((L) => L.F === core), W = new Set(B.lanes.map((L) => L.F)); if (open) W.add(core); else for (const h of foes) if (h.alive && T - B.mem[h.idx].t < 3 && hyp(B.mem[h.idx].x - core.x, B.mem[h.idx].z - core.z) < 16) W.add(core);
    for (const w of W) {
      if (!w || !w.alive) continue; const tier = w.kind === 'core' ? 4 : w.tier, R = tier > 2 ? 19 : 14; let ne = 0, po = 0, nm = 0; for (const h of foes) { const m = B.mem[h.idx], age = T - m.t; if (!h.alive || age > 5) continue; const d = hyp(m.x - w.x, m.z - w.z); if (d < R) { ne++; po += power(h); } else if (d < R + 10 && age < 1.5 && (m.vx || 0) * (w.x - m.x) + (m.vz || 0) * (w.z - m.z) > 0.4 * d) { ne += 0.45; po += power(h) * 0.45; } }
      for (const q of mob) if (q.team === foe && dist(q, w) < 11) nm += q.type === 'super' ? 2.5 : q.type === 'siege' ? 1.6 : 1; const hit = w.cmbT < 3; if (ne < 0.4 && nm < 3 && !hit) continue;
      const k = w.uid, o = B.seen[k], old = o && T - o.last < 6, since = old ? o.since : T, rate = old && T > o.last ? o.rate * 0.6 + 0.4 * Math.max(0, o.hp - w.hp) / (T - o.last) : 0; if (since === T) for (const h of up) if (h.ai.p) h.ai.nx = Math.min(h.ai.nx || 0, T + h.ai.p.lag * (tier > 2 ? 0.6 : 1)); B.seen[k] = { since, last: T, hp: w.hp, rate };
      B.thr.push({ w, tier, ne, nm, po, hit, since, ttf: w.hp / Math.max(70, rate, ne * 230 + nm * 32), val: WEIGH[tier] * clamp(0.3 * ne + 0.065 * nm + (hit ? 0.16 : 0), 0, 1.2) * (1 + 0.45 * (1 - hpr(w))), need: ne < 0.8 ? 1 : clamp(Math.round(ne + (tier > 2 ? 0.6 : 0)), 1, 5) });
    }
    // 窑心已经露出来又受了伤：对面人影不见的时候，留人在家附近看着，不能全跑出去
    if (open && core.alive && hpr(core) < 0.75 && !B.thr.some((t) => t.w === core)) { const gone = B.lost, v = (0.55 + gone * 0.2) * (1.15 - hpr(core)) * 1.5; if (gone) B.thr.push({ w: core, tier: 4, ne: 0, nm: 0, po: 0, hit: false, since: T - 9, ttf: 60, val: 0.55 + v, need: hpr(core) < 0.4 ? 2 : 1, guard: true }); }
    B.worst = B.thr.reduce((a, t) => Math.max(a, t.guard ? 0 : t.tier > 2 ? t.val : t.val * 0.6), 0);
    if (up.length < (B.up === undefined ? 9 : B.up) || B.nd > (B.nd0 || 0)) for (const h of up) if (h.ai.p) h.ai.nx = Math.min(h.ai.nx || 0, T + h.ai.p.lag); B.up = up.length; B.nd0 = B.nd; // 有人倒下，各自重新想一想
    call(S, team, B, up);
  };

  // —— 有人提议一起动手 —— 看准了才喊：对面少人、塔快没了、龙没人看着。喊几个人、打哪里都不固定，被喊的人也不一定来
  function call(S, team, B, up) {
    const T = S.time, C = B.call; if (C) { const g = up.filter((h) => C.who.has(h.idx)).length, over = C.k === 'epic' ? !C.c.unit : B.lanes[C.lane].E !== C.E; if (T > C.until || g < 2 || over || B.worst > 1.9) { B.call = null; B.nextCall = T + (over && g > 1 && B.nd > 0 ? 1 : 14 + S.rand() * 30); } return; }
    if (T < B.nextCall) return; B.nextCall = T + 9 + S.rand() * 16; const free = up.filter((h) => h.ai.p && hpr(h) > 0.55 && !h.recall && !(h.ai.plan && /defend|gank|help|home/.test(h.ai.plan.k))); if (free.length < 2 || B.worst > 1.2) return; const lv = up.reduce((s, h) => s + h.lv, 0) / up.length, opt = [];
    for (const L of B.lanes) { const E = L.E; opt.push({ k: 'push', lane: L.l, E, x: E.x, z: E.z, s: GAIN[E.kind === 'core' ? 'core' : E.tier] * 0.7 + (1 - hpr(E)) * 0.9 + (L.at - 0.5) * 0.8 + (L.cover ? 0.2 : 0) - L.foes * 0.22 }); }
    for (const c of S.camps) if (c.epic && c.unit && c.unit.alive && lv >= (c.type === 'kiln' ? 8.5 : 4.5)) opt.push({ k: 'epic', c, x: c.x, z: c.z, s: (c.type === 'kiln' ? 1.0 : 0.72) + (1 - hpr(c.unit)) * 0.6 });
    for (const o of opt) { let far = 0; for (const h of S.heroes) if (h.team !== team && h.alive) { const m = B.mem[h.idx]; if (T - m.t < 9 && hyp(m.x - o.x, m.z - o.z) > 42) far++; } o.s += B.nd * 0.34 + far * 0.14 + (lv - 7) * 0.05 + (S.team[team].kilnT > 0 ? 0.35 : 0) + (S.rand() - 0.5) * 0.7; } opt.sort((a, b) => b.s - a.s); const o = opt[0]; if (o.s < 0.95 + S.rand() * 0.3) return;
    const big = (o.k === 'push' && o.E.kind === 'core') || B.nd > 2, size = Math.min(free.length, big ? 5 : 2 + (S.rand() < 0.62 ? 1 : 0) + (S.rand() < 0.22 ? 1 : 0)); free.sort((a, b) => eta(S, a, o.x, o.z) - eta(S, b, o.x, o.z) + (b.ai.p.team - a.ai.p.team) * 6); const who = new Set(); for (const h of free) { if (who.size >= size) break; if (S.rand() < 0.35 + 0.5 * h.ai.p.team || big) { who.add(h.idx); h.ai.nx = Math.min(h.ai.nx || 0, T + h.ai.p.lag * 0.8); } } if (who.size < 2) return;
    B.call = Object.assign(o, { who, t0: T, until: T + 26 + S.rand() * 24 });
  }

  // —— 一个英雄接下来做什么 ——
  function decide(S, u) {
    const A = u.ai, P = A.p, team = u.team, B = S.brain[team], T = S.time, hp = hpr(u), jg = u.lane === 'jg', sup = u.lane === 'sup', pals = S.heroes.filter((h) => h.team === team && h !== u && h.alive), old = A.plan, me = power(u), early = clamp(1 - (T - 90) / P.loose, 0, 1), nz = [0.42, 0.24, 0.12][u.diff], out = []; if (!B.lanes) return;
    const add = (k, s, o) => { const same = old && old.k === k && (o.lane === undefined || o.lane === old.lane) && (o.w === undefined || o.w === old.w) && (o.u === undefined || o.u === old.u) && (o.c === undefined || o.c === old.c); out.push({ k, s: s + (S.rand() - 0.5) * 2 * nz + (same ? 0.16 + 0.34 * Math.max(0, 1 - (T - old.t0) / 16) : 0), t0: same ? old.t0 : T, ...o }); };
    const at = pals.map((h) => (h.bot ? (h.ai.plan && /lane|push/.test(h.ai.plan.k) ? h.ai.plan.lane : -1) : h.home ? -1 : laneAt(h))), in_ = B.call && B.call.who.has(u.idx) ? B.call : null, foes = S.heroes.filter((h) => h.team !== team);
    // 补线：有兵吃、兵线压到自己塔下、没人管的路更值得去；越往后越不死守自己那条路
    for (const L of B.lanes) {
      const l = L.l, own = !jg && l === laneOf(u), n = at.filter((k) => k === l).length, duo = l === 2 && early > 0.35 && (sup || u.lane === 'adc'), e = eta(S, u, L.x, L.z); let s = 0.66 + Math.min(7, L.em) * 0.07 * P.farm + (own ? 0.22 + 1.2 * early : -(jg ? 0.55 : 0.95) * early) - (sup ? 0.3 : 0); if (L.press > 2) s += 0.22 + (L.F.kind === 'core' ? 0.6 : L.F.tier * 0.12); if (n) s -= duo && n < 2 ? 0 : 0.5 + 0.3 * (n - 1);
      if (L.at > 0.5) s -= (L.at - 0.5) * 2 * Math.max(0, B.lost - 1) * 0.24 * P.care; s -= Math.max(0, L.foes - n - 1) * 0.3 * P.care + e / 15 + (L.wave || early > 0.2 ? 0 : 0.35); add('lane', s, { lane: l });
    }
    // 打野
    if (T < M.CFG.campFirst && jg) add('camp', 3, { c: S.camps.find((c) => c.side === team && c.type === P.first) });
    else { let b = null, bs = -9; for (const c of S.camps) { if (c.epic || !c.unit || !c.unit.alive) continue; const foreign = c.side !== undefined && c.side !== team; if (foreign && (u.lv < 7 || B.lost > 2)) continue; if (!jg && (early > 0.2 || (pals.some((h) => h.lane === 'jg') && M.MONSTER[c.type].buff))) continue; const s = 0.26 * !!M.MONSTER[c.type].buff - eta(S, u, c.x, c.z) / 13 - (foreign ? 0.45 : 0) - (c.type === 'drift' ? 0.25 : 0) - (pals.some((h) => h.ai.plan && h.ai.plan.k === 'camp' && h.ai.plan.c === c) ? 1 : 0) + (old && old.k === 'camp' && old.c === c ? 0.5 : 0); if (s > bs) { bs = s; b = c; } } if (b) add('camp', bs + (jg ? 1.36 * P.farm : 0.72), { c: b }); }
    // 守塔、守家：来得及就去；去的人够了就不扎堆，换别的事做
    for (const t of B.thr) {
      if (T - t.since < P.lag * (t.tier > 2 ? 0.6 : 1)) continue; const w = t.w, f = map.fountain[team], walk = eta(S, u, w.x, w.z), tp = u.recall || (u.cmbT > 2 && !foes.some((h) => h.alive && h.vis[team] && dist(h, u) < 13)) ? M.CFG.recallTime + 0.6 + hyp(f.x - w.x, f.z - w.z) / 3.9 : 99, e = Math.min(walk, tp); if (t.tier < 4 && e > t.ttf + 4) continue;
      const have = pals.filter((h) => (h.ai.plan && h.ai.plan.k === 'defend' && h.ai.plan.w === w) || dist(h, w) < 13).length, want = t.tier === 4 && t.ne > 1.5 ? 5 : t.need; if (t.guard && (u.home || !(old && old.k === 'defend')) && have >= want) continue; let s = t.val - e / (t.tier > 2 ? 24 : 11); if (t.ne < 0.8 && t.tier < 3) s -= 0.25; if (have >= want) s *= have > want ? 0.18 : 0.42; if (t.tier < 3 && t.po > (me + pals.reduce((a, h) => a + (dist(h, w) < 26 ? power(h) : 0), 0)) * 1.5) s -= 0.7; add('defend', s, { w, thr: t, tp: tp < walk - 3 });
    }
    // 推进：对面少人、塔快没了、身边有人一起，才值得往前压
    for (const L of B.lanes) {
      const l = L.l, E = L.E, tier = E.kind === 'core' ? 'core' : E.tier, n = pals.filter((h, i) => at[i] === l && (dist(h, E) < 26 || (h.ai.plan && h.ai.plan.k === 'push'))).length; let ne = 0; for (const h of foes) { const m = B.mem[h.idx]; if (h.alive && T - m.t < 7 && hyp(m.x - E.x, m.z - E.z) < 21) ne++; } const eff = n + 1 - ne - 0.32 * Math.max(0, B.lost - 1) * P.care, mine_ = in_ && in_.k === 'push' && in_.lane === l;
      let s = 0.42 + GAIN[tier] + (tier === 'core' ? 1.25 : tier === 3 ? 0.35 : 0) * clamp((B.nd * 0.9 + Math.max(0, eff) * 0.3 + Math.min(4, L.cover) * 0.14 - 0.5) / 2, 0, 1) + 0.2 * clamp(eff, -2.5, 3) * (n ? P.team : 0.8) + 0.4 * (1 - hpr(E)) + 0.2 * B.nd + (L.cover ? 0.24 : L.at > 0.6 ? 0 : -0.45) - eta(S, u, L.x, L.z) / 13 - 0.7 * early + (S.team[team].kilnT > 0 ? 0.3 : 0) + (mine_ ? 0.75 * P.team : 0); if (n > 1 && !mine_ && B.nd < 2) s -= (tier === 'core' ? 0.3 : 0.38) * (n - 1.3) * (2 - P.team); if (B.nd > 2 && L.cover > 1) s += 0.35; if (sup && !n) s -= 0.6; if (!L.wave && B.nd < 2) s -= 0.3; add('push', s, { lane: l });
    }
    // 抓人、支援
    for (const h of foes) { const m = B.mem[h.idx]; if (!h.alive || T - m.t > 2.5 || u.lv < (jg ? 3 : 4) || hp < 0.55) continue; const e = eta(S, u, m.x, m.z); if (e > 10 || (AI.towerThreat(S, u, m.x, m.z, 0.8) && !(m.hp < 0.3 && u.lv > 7))) continue; const ow = S.towers.filter((w) => w.alive && w.team === h.team).reduce((a, w) => Math.min(a, dist(w, h)), 99), al = pals.reduce((a, q) => a + (dist(q, h) < 13 ? power(q) : 0), 0), en = foes.reduce((a, q) => a + (q.alive && T - B.mem[q.idx].t < 5 && dist(q, h) < 13 ? power(q) : 0), 0), r = (al + me) / Math.max(0.3, en); if (r < 1.02) continue; const chase = old && old.k === 'gank' && old.u === h ? Math.max(0, T - old.t0 - 7) * 0.09 : 0; add('gank', (0.5 + (1 - m.hp) * 0.85 + clamp((ow - 9) / 20, 0, 1) * 0.6 + Math.min(0.45, (r - 1) * 0.3) + (al ? 0.12 : 0)) * P.roam - chase - e / 11 - (jg ? 0 : 0.35 * early), { u: h }); }
    for (const q of pals) { if (!(T - (q.combatT || -9) < 2.6) || q.home) continue; const e = eta(S, u, q.x, q.z); if (e > 11) continue; let en = 0, ne = 0; for (const h of foes) if (h.alive && T - B.mem[h.idx].t < 4 && dist(h, q) < 12) { en += power(h); ne++; } if (!ne) continue; const al = pals.reduce((a, h) => a + (dist(h, q) < 12 ? power(h) : 0), 0), r = (al + me) / en; add('help', (r > 0.72 ? 0.86 + 0.24 * Math.min(3, ne) : 0.1) * P.team + (q.player ? 0.16 : 0) - (al / en > 1.9 ? 0.5 : 0) - e / 9 - (hp < 0.45 ? 0.5 : 0) - 0.2 * early, { u: q }); }
    // 大野怪
    for (const c of S.camps) { const m = c.epic && c.unit; if (!m || !m.alive) continue; const kiln = c.type === 'kiln', n = pals.filter((h) => (h.ai.plan && h.ai.plan.k === 'epic' && h.ai.plan.c === c) || dist(h, c) < 12).length, mine_ = in_ && in_.c === c, busy = m.hp < m.S.hp * 0.93 && m.vis[team], theirs = foes.filter((h) => h.alive && T - B.mem[h.idx].t < 5 && hyp(B.mem[h.idx].x - c.x, B.mem[h.idx].z - c.z) < 15).length, lv = kiln ? 9 : 5; let s = (kiln ? 0.72 : 0.42) + Math.min(3, n) * 0.26 * P.team + (jg ? 0.2 : 0) + B.nd * 0.2 + (mine_ ? 0.85 : 0) + (busy ? 0.4 : 0) - eta(S, u, c.x, c.z) / 12 - Math.max(0, lv - u.lv) * 0.3 - Math.max(0, theirs - n - 1) * 0.5 - (n + 1 < (kiln ? 3 : 2) && !mine_ ? 0.7 : 0); add('epic', s, { c }); }
    // 回家：血少、没蓝、攒够了一件大装备；兵线正压着塔或者队友在打就再等等
    if (!u.home) { const nb = S.nextBuy(u), rich = nb && nb.ok && nb.price > 550 ? Math.min(0.5, u.gold / 3600) : 0; add('home', Math.max(0, 0.66 + P.home - hp) * 2.6 + Math.max(0, 0.24 - u.mp / u.S.mp) * 1.8 + rich - (pals.some((h) => T - (h.combatT || -9) < 2.5 && dist(h, u) < 22) ? 0.5 : 0), {}); }
    // 辅助跟人：前期跟射手，后来谁需要就跟谁
    if (sup && pals.length) { let b = null, bs = -9; for (const h of pals) { if (h.home || (h.ai.plan && h.ai.plan.k === 'home')) continue; const s = (h.lane === 'adc' ? 0.3 + early : 0) + (h.player ? 0.12 : 0) + h.tgold / 24000 - eta(S, u, h.x, h.z) / 14 + (T - (h.combatT || -9) < 3 ? 0.25 : 0) + (old && old.u === h ? 0.2 : 0); if (s > bs) { bs = s; b = h; } } if (b) add('follow', 1.0 + bs * 0.8, { u: b }); }
    out.sort((a, b) => b.s - a.s); const p = out[0], quick = /defend|gank|help|epic/.test(p.k); A.plan = p; A.nx = T + (quick ? 1.0 : P.beat) * (0.7 + S.rand() * 0.6); if (AI.onPlan && (!old || old.k !== p.k || old.lane !== p.lane)) AI.onPlan(S, u, p, out);
  }

  // —— 照着打算去做 ——
  AI.act = function (S, u, near) {
    const A = u.ai, team = u.team, B = S.brain[team], T = S.time, go = AI.go; if (!A.p) A.p = AI.persona(S, u); if (!B.lanes) return; let p = A.plan; if (!p || !(A.nx > T) || stale(S, B, p)) { decide(S, u); p = A.plan; } if (!p) return;
    switch (p.k) {
      case 'lane': return AI.laneWork(S, u, p.lane, false);
      case 'push': { const C = B.call; if (C && C.k === 'push' && C.lane === p.lane && C.who.has(u.idx) && T - C.t0 < 14 && !near.length) { const L = B.lanes[p.lane], n = S.heroes.filter((h) => h.alive && h.team === team && h !== u && dist(h, u) < 13).length; if (n < Math.min(C.who.size - 1, 2) && dist(u, L.E) < 24) { const q = AI.laneP(p.lane, laneT(p.lane, L.E.x, L.E.z) - (team ? -1 : 1) * 17); if (dist(u, q) > 3.5) { go(S, u, q.x + (u.idx % 3 - 1), q.z + (u.idx % 2) * 1.4, 2); return; } } } return AI.laneWork(S, u, p.lane, true); }
      case 'camp': return AI.hunt(S, u, p.c, near);
      case 'defend': {
        const w = p.w, s = team ? 1 : -1, back = p.thr.tier === 4 ? 4.5 : 3.6, f = map.fountain[team], l = Math.max(1, hyp(f.x - w.x, f.z - w.z)), x = w.x + (f.x - w.x) / l * back, z = w.z + (f.z - w.z) / l * back + (u.idx % 5 - 2) * 1.2, d = dist(u, w); if (p.tp && !u.home && d > 24 && !near.length && u.cmbT > 1.5) { S.startRecall(u); return; } if (d > 13) { go(S, u, x, z, 2); return; }
        const mob = S.foes(team, w.x, w.z, 12, { vis: true, creep: true, nomon: true }); if (mob.length) { mob.sort((a, b) => dist(a, u) - dist(b, u)); const t = AI.lastHit(S, u, u.range + 2) || mob[0], safe = !near.some((h) => dist(h, t) < h.range + 2.5) || u.range > 3; if (safe) { if (!AI.wave(S, u, t)) S.attack(u, t); return; } } go(S, u, x + s * 0.5, z, 1.4); return;
      }
      case 'gank': { const h = p.u; if (dist(u, h) < 8.5 && h.vis[team]) { if (!AI.trySkills(S, u, h, { foes: [h], commit: true, kill: hpr(h) < 0.5, allIn: true })) S.attack(u, h); } else { const m = B.mem[h.idx]; go(S, u, m.x, m.z); } return; }
      case 'help': { const q = p.u; if (dist(u, q) > 5) go(S, u, q.x + (map.fountain[team].x - q.x > 0 ? 1.5 : -1.5), q.z, 3); else AI.farmAt(S, u, u.x, u.z); return; }
      case 'epic': return AI.boss(S, u, p.c, near);
      case 'follow': return AI.support(S, u, p.u);
      case 'home': { const f = map.fountain[team]; if (S.heroes.some((h) => h.alive && h.team !== team && h.vis[team] && dist(h, u) < 14) || AI.towerThreat(S, u, u.x, u.z, 1.5)) { go(S, u, f.x, f.z, 3); return; } if (u.cmbT > 1.6) { u.path = null; S.startRecall(u); } else go(S, u, f.x, f.z, 3); return; }
    }
  };
  // 打算已经落空：塔没了、人跑了、怪死了
  function stale(S, B, p) { switch (p.k) { case 'defend': return !p.w.alive || !B.thr.some((t) => t.w === p.w); case 'gank': return !p.u.alive || S.time - B.mem[p.u.idx].t > 2.6; case 'help': return !p.u.alive || S.time - (p.u.combatT || -9) > 4; case 'epic': return !p.c.unit || !p.c.unit.alive; case 'camp': return S.time > M.CFG.campFirst && (!p.c.unit || !p.c.unit.alive); case 'follow': return !p.u.alive || p.u.home; default: return false; } }
  // 守高地和守家时更敢打：再退就没了
  AI.brave = function (S, u) { const p = u.ai.plan; if (!p || p.k !== 'defend' || dist(u, p.w) > 17) return 0; return [0, 0.05, 0.1, 0.2, 0.28][p.thr.tier]; };
})(typeof window !== 'undefined' ? window : globalThis);
