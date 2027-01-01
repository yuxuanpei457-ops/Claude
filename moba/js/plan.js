// 电脑英雄的大局：看得到什么、打算做什么、什么时候改主意。
// 这里没有任何到点就触发的动作。每个英雄隔一两秒给眼前的几件事打分（补线、打野、守塔、推进、抓人、支援、打龙、回家、跟人），挑最值得的做；
// 性子、反应快慢、看不看小地图人人不同，只知道自己这边看得见的事。几个人一起动手，是有人看准机会提议、附近的人愿意才会发生，做完就散。
(function (G) {
  const M = (G.M = G.M || {}), AI = M.AI, { map, dist, hyp, clamp } = M, { laneT, laneP, laneFront, frontTower, laneOf, power, hpr } = AI;
  const LEN = [0, 1, 2].map((l) => { const p = map.lanes[l], q = p[p.length - 1]; return laneT(l, q[0], q[1]); }), WEIGH = (k) => AI.W.P['d' + k];
  const eta = (S, u, x, z) => hyp(u.x - x, u.z - z) * 1.18 / Math.max(2.4, S.speed(u)); // 走过去大约要几秒
  const laneD = (l, x, z) => { const p = laneP(l, laneT(l, x, z)); return hyp(p.x - x, p.z - z); };
  const laneAt = (h) => { let b = -1, d = 8; for (let l = 0; l < 3; l++) { const e = laneD(l, h.x, h.z); if (e < d) { d = e; b = l; } } return b; };

  // 每个人的性子：敢不敢打、合不合群、贪不贪钱、爱不爱游走、看不看小地图、反应要几秒、隔多久想一次
  AI.persona = function (S, u) {
    const n = (a, b) => a + (b - a) * S.rand(), L = u.lane, d = u.diff;
    return { aggr: n(0.84, 1.2), team: n(0.7, 1.3) * (L === 'sup' ? 1.25 : L === 'jg' ? 1.1 : L === 'top' ? 0.85 : 1), farm: n(0.85, 1.18) * (L === 'adc' ? 1.15 : L === 'sup' ? 0.7 : 1), roam: n(0.7, 1.3) * (L === 'jg' ? 1.2 : L === 'mid' ? 1.08 : L === 'adc' ? 0.6 : 0.9), care: n(0.75, 1.25), lead: S.rand(), quick: S.rand(), lag: [1.7, 1.0, 0.5][d] * n(0.55, 1.7), beat: n(1.5, 3.0), home: n(-0.07, 0.08), loose: n(170, 330), first: S.rand() < 0.5 ? 'indigo' : 'cinnabar' };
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
      B.thr.push({ w, tier, ne, nm, po, hit, since, ttf: w.hp / Math.max(70, rate, ne * 230 + nm * 32), val: WEIGH(tier) * clamp(0.3 * ne + 0.065 * nm + (hit ? 0.16 : 0), 0, 1.2) * (1 + 0.45 * (1 - hpr(w))), need: ne < 0.8 ? 1 : clamp(Math.round(ne + (tier > 2 ? 0.6 : 0)), 1, 5) });
    }
    // 窑心已经露出来又受了伤：对面人影不见的时候，留人在家附近看着，不能全跑出去
    if (open && core.alive && hpr(core) < 0.75 && !B.thr.some((t) => t.w === core)) { const gone = B.lost, v = (0.55 + gone * 0.2) * (1.15 - hpr(core)) * 1.5; if (gone) B.thr.push({ w: core, tier: 4, ne: 0, nm: 0, po: 0, hit: false, since: T - 9, ttf: 60, val: 0.55 + v, need: hpr(core) < 0.4 ? 2 : 1, guard: true }); }
    B.worst = B.thr.reduce((a, t) => Math.max(a, t.guard ? 0 : t.tier > 2 ? t.val : t.val * 0.6), 0);
    if (up.length < (B.up === undefined ? 9 : B.up) || B.nd > (B.nd0 || 0)) for (const h of up) if (h.ai.p) h.ai.nx = Math.min(h.ai.nx || 0, T + h.ai.p.lag); B.up = up.length; B.nd0 = B.nd; // 有人倒下，各自重新想一想
    call(S, team, B, up);
  };

  // 给每件事打分用的分量。和 fight.js 里的 W 一样由对打训练出来，AI.tune({ P: {…} }) 可以改
  const P_ = (AI.W.P = {
    lane: 0.66, em: 0.07, own: 0.22, stay: 1.2, press: 0.22, crowd: 0.5, deep: 0.24, foes: 0.3, laneT: 15, // 补线：每个小兵、自己的路、前期守线、兵压塔下、人挤、走太深、对面人多、路上时间
    jg: 1.36, buff: 0.26, camp: 0.72, campT: 13, // 打野
    d1: 0.95, d2: 1.4, d3: 3.0, d4: 4.8, dT: 11, dT3: 24, dOdd: 0.9, // 守塔、守家
    push: 0.42, g1: 0.25, g2: 0.34, g3: 0.5, g4: 0.62, pOdd: 0.9, pHp: 0.4, pNd: 0.2, pWave: 0.24, pT: 13, pEarly: 0.7, pMine: 0.75, pCrowd: 0.38, // 推进
    gank: 0.45, gHp: 0.85, gFar: 0.55, gOdd: 1.0, gT: 11, help: 0.8, hNe: 0.22, hOdd: 0.9, hT: 9, // 抓人、支援
    carp: 0.62, kiln: 0.8, eN: 0.26, eJg: 0.3, eNd: 0.2, eMine: 0.85, eT: 12, eOdd: 0.6, eBusy: 0.4, // 大野怪
    home: 2.6, rich: 0.5, follow: 1, coach: 0.8, // 回家、跟人、听教练的
    call: 1.0, cNd: 0.34, cFar: 0.14, cOdd: 0.8, cCarp: 1.0, cKiln: 1.15, cSize: 0.62, cBig: 0.25, cGap: 14, // 有人提议一起动手
  });

  // —— 有人提议一起动手 —— 看准了才喊：对面少人、塔快没了、龙没人看着。喊几个人、打哪里都不固定，被喊的人也不一定来
  function call(S, team, B, up) {
    const T = S.time, C = B.call; if (C) { const g = up.filter((h) => C.who.has(h.idx)).length, over = C.k === 'epic' ? !C.c.unit : B.lanes[C.lane].E !== C.E; if (T > C.until || g < 2 || over || B.worst > 1.9 || (T - C.t0 > 6 && AI.odds(S, team, C.x, C.z, null, C.who) < 0.3)) { B.call = null; B.nextCall = T + (over && g > 1 ? 1 : P_.cGap + S.rand() * 30); } return; }
    if (T < B.nextCall) return; B.nextCall = T + 7 + S.rand() * 13; const free = up.filter((h) => h.ai.p && hpr(h) > 0.5 && !h.recall && !(h.ai.plan && /defend|gank|help|home/.test(h.ai.plan.k))); if (free.length < 2 || B.worst > 1.2) return; const lv = up.reduce((s, h) => s + h.lv, 0) / up.length, opt = [];
    for (const L of B.lanes) { const E = L.E, d = Math.max(1, hyp(E.x - L.x, E.z - L.z)), k = Math.min(1, 10 / d); opt.push({ k: 'push', lane: L.l, E, x: E.x + (L.x - E.x) * k, z: E.z + (L.z - E.z) * k, s: P_['g' + (E.kind === 'core' ? 4 : E.tier)] * 0.7 + (1 - hpr(E)) * 0.9 + (L.at - 0.5) * 0.8 + (L.cover ? 0.2 : 0) - L.foes * 0.12 }); }
    for (const c of S.camps) if (c.epic && c.unit && c.unit.alive && lv >= (c.type === 'kiln' ? 8.5 : 4.5)) opt.push({ k: 'epic', c, x: c.x, z: c.z, s: (c.type === 'kiln' ? P_.cKiln : P_.cCarp) + (1 - hpr(c.unit)) * 0.6 });
    for (const o of opt) { let far = 0; for (const h of S.heroes) if (h.team !== team && h.alive) { const m = B.mem[h.idx]; if (T - m.t < 9 && hyp(m.x - o.x, m.z - o.z) > 42) far++; } free.sort((a, b) => eta(S, a, o.x, o.z) - eta(S, b, o.x, o.z)); o.odd = AI.odds(S, team, o.x, o.z, null, new Set(free.slice(0, 3).map((h) => h.idx))); o.s += B.nd * P_.cNd + far * P_.cFar + (o.odd - 0.5) * P_.cOdd + (lv - 7) * 0.05 + (S.team[team].kilnT > 0 ? 0.35 : 0) + (S.rand() - 0.5) * 0.6; } opt.sort((a, b) => b.s - a.s); const o = opt[0]; if (o.s < P_.call + S.rand() * 0.3) return;
    const big = (o.k === 'push' && o.E.kind === 'core') || B.nd > 2 || (o.k === 'epic' && o.c.type === 'kiln'), size = Math.min(free.length, big ? 5 : 2 + (S.rand() < P_.cSize ? 1 : 0) + (S.rand() < P_.cBig ? 1 : 0)); free.sort((a, b) => eta(S, a, o.x, o.z) - eta(S, b, o.x, o.z) + (b.ai.p.team - a.ai.p.team) * 6); const who = new Set(); for (const h of free) { if (who.size >= size) break; if (S.rand() < 0.4 + 0.5 * h.ai.p.team || big) { who.add(h.idx); h.ai.nx = Math.min(h.ai.nx || 0, T + h.ai.p.lag * 0.8); } } if (who.size < 2) return;
    B.call = Object.assign(o, { who, t0: T, until: T + 26 + S.rand() * 24 });
  }

  // —— 教练的安排（coach.js 送来）—— 当成建议：给对应的打算加分，慢慢淡掉，一分多钟后作废。家里告急、快没命的时候还是先顾眼前
  AI.order = function (S, team, o) {
    const B = S.brain[team], T = S.time, who = {}; if (!B.lanes || !B.lanes[0].E) return; for (const q of o.orders) who[q.idx] = q; B.coach = { t: T, until: T + 80, mood: o.mood, focus: o.focus, avoid: o.avoid, who }; const c = o.call, up = S.heroes.filter((h) => h.team === team && h.alive);
    if (c && !(B.call && T - B.call.t0 < 8)) { const L = c.k === 'push' && B.lanes[c.lane], m = c.k === 'epic' && S.camps.find((q) => q.type === c.type), who = new Set(c.who.filter((i) => up.some((h) => h.idx === i && h.bot))); if (who.size > 1 && (L || (m && m.unit && m.unit.alive))) { if (L) { const E = L.E, d = Math.max(1, hyp(E.x - L.x, E.z - L.z)), k = Math.min(1, 10 / d); B.call = { k: 'push', lane: L.l, E, x: E.x + (L.x - E.x) * k, z: E.z + (L.z - E.z) * k, who, t0: T, until: T + 40 }; } else B.call = { k: 'epic', c: m, x: m.x, z: m.z, who, t0: T, until: T + 40 }; } }
    for (const h of up) if (h.ai.p && (who[h.idx] || (B.call && B.call.t0 === T && B.call.who.has(h.idx)))) h.ai.nx = Math.min(h.ai.nx || 0, T + h.ai.p.lag);
  };
  const coachOf = (AI.coachOf = (S, B) => (B.coach && S.time < B.coach.until ? B.coach : null));
  function advise(S, u, B, out) { const C = coachOf(S, B), q = C && C.who[u.idx]; if (!q) return; const w = P_.coach * (1 - 0.6 * (S.time - C.t) / (C.until - C.t)); for (const p of out) if (p.k === q.k && (q.lane === undefined || (p.k === 'defend' ? p.w.kind === 'core' || p.w.lane === q.lane : p.lane === undefined || p.lane === q.lane)) && (!q.type || !p.c || p.c.type === q.type) && (q.u === undefined || !p.u || p.u.idx === q.u)) p.s += w; }

  // —— 一个英雄接下来做什么 ——
  function decide(S, u) {
    const A = u.ai, P = A.p, team = u.team, B = S.brain[team], T = S.time, hp = hpr(u), jg = u.lane === 'jg', sup = u.lane === 'sup', pals = S.heroes.filter((h) => h.team === team && h !== u && h.alive), old = A.plan, me = power(u), early = clamp(1 - (T - 90) / P.loose, 0, 1), nz = [0.42, 0.22, 0.1][u.diff], out = []; if (!B.lanes) return;
    const add = (k, s, o) => { const same = old && old.k === k && (o.lane === undefined || o.lane === old.lane) && (o.w === undefined || o.w === old.w) && (o.u === undefined || o.u === old.u) && (o.c === undefined || o.c === old.c); out.push({ k, s: s + (S.rand() - 0.5) * 2 * nz + (same ? 0.16 + 0.34 * Math.max(0, 1 - (T - old.t0) / 16) : 0), t0: same ? old.t0 : T, ...o }); };
    const at = pals.map((h) => (h.bot ? (h.ai.plan && /lane|push/.test(h.ai.plan.k) ? h.ai.plan.lane : -1) : h.home ? -1 : laneAt(h))), in_ = B.call && B.call.who.has(u.idx) ? B.call : null, foes = S.heroes.filter((h) => h.team !== team), odd = (x, z) => AI.odds(S, team, x, z, u);
    // 补线：有兵吃、兵线压到自己塔下、没人管的路更值得去；越往后越不死守自己那条路
    for (const L of B.lanes) {
      const l = L.l, own = !jg && l === laneOf(u), n = at.filter((k) => k === l).length, duo = l === 2 && early > 0.35 && (sup || u.lane === 'adc'), e = eta(S, u, L.x, L.z); let s = P_.lane + Math.min(7, L.em) * P_.em * P.farm + (own ? P_.own + P_.stay * early : -(jg ? 0.55 : 0.95) * early) - (sup ? 0.3 : 0); if (L.press > 2) s += P_.press + (L.F.kind === 'core' ? 0.6 : L.F.tier * 0.12); if (n) s -= duo && n < 2 ? 0 : P_.crowd + 0.3 * (n - 1);
      if (L.at > 0.5) s -= (L.at - 0.5) * 2 * Math.max(0, B.lost - 1) * P_.deep * P.care; s -= Math.max(0, L.foes - n - 1) * P_.foes * P.care + e / P_.laneT + (L.wave || early > 0.2 ? 0 : 0.35); add('lane', s, { lane: l });
    }
    // 打野
    if (T < M.CFG.campFirst && jg) add('camp', 3, { c: S.camps.find((c) => c.side === team && c.type === P.first) });
    else { let b = null, bs = -9; for (const c of S.camps) { if (c.epic || !c.unit || !c.unit.alive) continue; const foreign = c.side !== undefined && c.side !== team; if (foreign && (u.lv < 7 || B.lost > 2)) continue; if (!jg && (early > 0.2 || (pals.some((h) => h.lane === 'jg') && M.MONSTER[c.type].buff))) continue; const s = P_.buff * !!M.MONSTER[c.type].buff - eta(S, u, c.x, c.z) / P_.campT - (foreign ? 0.45 : 0) - (c.type === 'drift' ? 0.25 : 0) - (pals.some((h) => h.ai.plan && h.ai.plan.k === 'camp' && h.ai.plan.c === c) ? 1 : 0) + (old && old.k === 'camp' && old.c === c ? 0.5 : 0); if (s > bs) { bs = s; b = c; } } if (b) add('camp', bs + (jg ? P_.jg * P.farm : P_.camp), { c: b }); }
    // 守塔、守家：来得及就去；去的人够了就不扎堆，换别的事做
    for (const t of B.thr) {
      if (T - t.since < P.lag * (t.tier > 2 ? 0.6 : 1)) continue; const w = t.w, f = map.fountain[team], walk = eta(S, u, w.x, w.z), tp = u.recall || (u.cmbT > 2 && !foes.some((h) => h.alive && h.vis[team] && dist(h, u) < 13)) ? M.CFG.recallTime + 0.6 + hyp(f.x - w.x, f.z - w.z) / 3.9 : 99, e = Math.min(walk, tp); if (t.tier < 4 && e > t.ttf + 4) continue;
      const have = pals.filter((h) => (h.ai.plan && h.ai.plan.k === 'defend' && h.ai.plan.w === w) || dist(h, w) < 13).length, want = t.tier === 4 && t.ne > 1.5 ? 5 : t.need; if (t.guard && (u.home || !(old && old.k === 'defend')) && have >= want) continue; let s = t.val - e / (t.tier > 2 ? P_.dT3 : P_.dT); if (t.ne < 0.8 && t.tier < 3) s -= 0.25; if (have >= want) s *= have > want ? 0.18 : 0.42; if (t.tier < 3 && t.ne > 0.8) { const o = odd(w.x, w.z); if (o < 0.5) s -= (0.5 - o) * 2 * P_.dOdd; } add('defend', s, { w, thr: t, tp: tp < walk - 3 });
    }
    // 推进：对面少人、塔快没了、身边有人一起、打起来也不亏，才值得往前压
    for (const L of B.lanes) {
      const l = L.l, E = L.E, tier = E.kind === 'core' ? 4 : E.tier, n = pals.filter((h, i) => at[i] === l && (dist(h, E) < 26 || (h.ai.plan && h.ai.plan.k === 'push'))).length, d = Math.max(1, hyp(E.x - L.x, E.z - L.z)), k = Math.min(1, 9 / d), o = odd(E.x + (L.x - E.x) * k, E.z + (L.z - E.z) * k), care = 0.3 * Math.max(0, B.lost - 1) * P.care * (L.at > 0.55 ? 1 : 0.4), mine_ = in_ && in_.k === 'push' && in_.lane === l;
      let s = P_.push + P_['g' + tier] + (tier === 4 ? 1.25 : tier === 3 ? 0.35 : 0) * clamp((B.nd * 0.9 + Math.max(0, n + 1 - L.foes) * 0.3 + Math.min(4, L.cover) * 0.14 - 0.5) / 2, 0, 1) + (o - 0.5) * P_.pOdd - care * 0.2 * (n ? 1 : 1.6) + P_.pHp * (1 - hpr(E)) + P_.pNd * B.nd + (L.cover ? P_.pWave : L.at > 0.6 ? 0 : -0.45) - eta(S, u, L.x, L.z) / P_.pT - P_.pEarly * early + (S.team[team].kilnT > 0 ? 0.3 : 0) + (mine_ ? P_.pMine * P.team : 0); if (n > 1 && !mine_ && B.nd < 2) s -= (tier === 4 ? 0.8 : 1) * P_.pCrowd * (n - 1.3) * (2 - P.team); if (B.nd > 2 && L.cover > 1) s += 0.35; if (sup && !n) s -= 0.6; if (!L.wave && B.nd < 2) s -= 0.3; add('push', s, { lane: l });
    }
    // 抓人、支援：先估一下加上自己打不打得过
    for (const h of foes) { const m = B.mem[h.idx]; if (!h.alive || T - m.t > 2.5 || u.lv < (jg ? 3 : 4) || hp < 0.5) continue; const e = eta(S, u, m.x, m.z); if (e > 11 || (AI.towerThreat(S, u, m.x, m.z, 0.8) && !(m.hp < 0.3 && u.lv > 7))) continue; const ow = S.towers.filter((w) => w.alive && w.team === h.team).reduce((a, w) => Math.min(a, hyp(w.x - m.x, w.z - m.z)), 99), al = pals.some((q) => hyp(q.x - m.x, q.z - m.z) < 13), o = odd(m.x, m.z); if (o < 0.55) continue; const chase = old && old.k === 'gank' && old.u === h ? Math.max(0, T - old.t0 - 7) * 0.09 : 0; add('gank', (P_.gank + (1 - m.hp) * P_.gHp + clamp((ow - 9) / 20, 0, 1) * P_.gFar + (o - 0.6) * P_.gOdd + (al ? 0.12 : 0)) * P.roam - chase - e / P_.gT - (jg ? 0 : 0.35 * early), { u: h }); }
    for (const q of pals) { if (!(T - (q.combatT || -9) < 2.6) || q.home) continue; const e = eta(S, u, q.x, q.z); if (e > 12) continue; let ne = 0; for (const h of foes) if (h.alive && T - B.mem[h.idx].t < 4 && dist(h, q) < 12) ne++; if (!ne) continue; const o = odd(q.x, q.z), alone = AI.odds(S, team, q.x, q.z, q); add('help', (P_.help + P_.hNe * Math.min(3, ne) + (o - 0.5) * P_.hOdd) * P.team + (q.player ? 0.16 : 0) - (o < 0.3 ? 0.8 : 0) - (alone > 0.88 ? 0.5 : 0) - e / P_.hT - (hp < 0.45 ? 0.5 : 0) - 0.2 * early, { u: q }); }
    // 大野怪：自己人够、对面来了也不怕才开；对面在打就去看看能不能抢
    for (const c of S.camps) { const m = c.epic && c.unit; if (!m || !m.alive) continue; const kiln = c.type === 'kiln', n = pals.filter((h) => (h.ai.plan && h.ai.plan.k === 'epic' && h.ai.plan.c === c) || dist(h, c) < 12).length, mine_ = in_ && in_.c === c, busy = m.vis[team] && m.hp < m.S.hp * 0.93, solo = !kiln && jg && u.lv > 6 && hp > 0.7, lv = kiln ? 9 : 5, o = odd(c.x, c.z); add('epic', (kiln ? P_.kiln : P_.carp) + Math.min(3, n) * P_.eN * P.team + (jg ? P_.eJg : 0) + B.nd * P_.eNd + (mine_ ? P_.eMine : 0) + (busy ? P_.eBusy : 0) + (o - 0.7) * P_.eOdd - eta(S, u, c.x, c.z) / P_.eT - Math.max(0, lv - u.lv) * 0.3 - (n + 1 < (kiln ? 3 : 2) && !mine_ && !solo ? 0.7 : 0), { c }); }
    // 回家：血少、没蓝、攒够了一件大装备；兵线正压着塔或者队友在打就再等等
    if (!u.home) { const nb = S.nextBuy(u), rich = nb && nb.ok && nb.price > 550 ? Math.min(P_.rich, u.gold / 3600) : 0; add('home', Math.max(0, 0.66 + P.home - hp) * P_.home + Math.max(0, 0.24 - u.mp / u.S.mp) * 1.8 + rich - (pals.some((h) => T - (h.combatT || -9) < 2.5 && dist(h, u) < 22) ? 0.5 : 0), {}); }
    // 辅助跟人：前期跟射手，后来谁需要就跟谁
    if (sup && pals.length) { let b = null, bs = -9; for (const h of pals) { if (h.home || (h.ai.plan && h.ai.plan.k === 'home')) continue; const s = (h.lane === 'adc' ? 0.3 + early : 0) + (h.player ? 0.12 : 0) + h.tgold / 24000 - eta(S, u, h.x, h.z) / 14 + (T - (h.combatT || -9) < 3 ? 0.25 : 0) + (old && old.u === h ? 0.2 : 0); if (s > bs) { bs = s; b = h; } } if (b) add('follow', P_.follow + bs * 0.8, { u: b }); }
    advise(S, u, B, out); out.sort((a, b) => b.s - a.s); const p = out[0], quick = /defend|gank|help|epic/.test(p.k); A.plan = p; A.nx = T + (quick ? 1.0 : P.beat) * (0.7 + S.rand() * 0.6); if (AI.onPlan && (!old || old.k !== p.k || old.lane !== p.lane)) AI.onPlan(S, u, p, out);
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
        const mob = S.foes(team, w.x, w.z, 12, { vis: true, creep: true, nomon: true }); if (mob.length) { mob.sort((a, b) => dist(a, u) - dist(b, u)); const t = AI.lastHit(S, u, u.range + 2) || mob[0], safe = !near.some((h) => dist(h, t) < h.range + 2.5) || u.range > 3; if (safe) { if (!AI.wave(S, u, t)) AI.hit(S, u, t); return; } } go(S, u, x + s * 0.5, z, 1.4); return;
      }
      case 'gank': { const h = p.u; if (dist(u, h) < 8.5 && h.vis[team]) { if (!AI.cast(S, u, h, { foes: [h], commit: true, kill: hpr(h) < 0.4, odds: A.odds || 0.6, dps: u.S.ad })) AI.step(S, u, { t: h, foes: A.foes || [h], fear: AI.W.fearC }); } else { const m = B.mem[h.idx]; go(S, u, m.x, m.z); } return; }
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
