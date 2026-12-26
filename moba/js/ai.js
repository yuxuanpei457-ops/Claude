// 电脑英雄的手上功夫：对线补刀、走位、放技能、躲技能、打和跑的取舍。去哪里、做什么由 plan.js 决定。
(function (G) {
  const M = (G.M = G.M || {});
  const hyp = M.hyp;
  const { map, dist } = M;
  const AI = (M.AI = {});
  const hpr = (u) => u.hp / u.S.hp;
  const power = (h) => (0.35 + 0.65 * hpr(h)) * (1 + h.lv * 0.09 + h.tgold / 9000) * (h.D.role === 'support' ? 0.75 : 1) * (h.cd[2] <= 0 && h.sk[2] ? 1.15 : 1);

  AI.shop = function (S, u) {
    if (u.gold < 220 || (u.ai.shopT || 0) > S.time) return; u.ai.shopT = S.time + 1; for (let i = 0; i < 3; i++) { const n = S.nextBuy(u); if (!n || !n.ok || !S.buy(u, n.id)) break; }
  };
  AI.levels = function (S, u) { while (u.pts > 0) { const o = u.sk[0] === 0 ? [0, 1, 2] : u.sk[1] === 0 ? [2, 1, 0] : [2, 0, 1]; if (!o.some((i) => S.levelUp(u, i))) break; } };

  // 一条路的推进情况：某队小兵最靠前的位置
  function laneFront(S, team, lane) { let best = null, bv = -1e9; for (const m of S.units) if (m.alive && m.kind === 'minion' && m.team === team && m.lane === lane) { const p = laneT(lane, m.x, m.z) * (team ? -1 : 1); if (p > bv) { bv = p; best = m; } } return best; }
  const laneLen = map.lanes.map((p) => { const L = [0]; for (let i = 1; i < p.length; i++) L.push(L[i - 1] + hyp(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return L; });
  function laneT(lane, x, z) { const p = map.lanes[lane], L = laneLen[lane]; let bd = 1e9, bt = 0; for (let i = 0; i < p.length - 1; i++) { const ax = p[i][0], az = p[i][1], dx = p[i + 1][0] - ax, dz = p[i + 1][1] - az, l2 = dx * dx + dz * dz; const t = M.clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1), d = hyp(x - ax - dx * t, z - az - dz * t); if (d < bd) { bd = d; bt = L[i] + t * Math.sqrt(l2); } } return bt; }
  function laneP(lane, t) { const p = map.lanes[lane], L = laneLen[lane]; t = M.clamp(t, 0, L[L.length - 1]); for (let i = 0; i < p.length - 1; i++) if (t <= L[i + 1]) { const k = (t - L[i]) / (L[i + 1] - L[i]); return { x: p[i][0] + (p[i + 1][0] - p[i][0]) * k, z: p[i][1] + (p[i + 1][1] - p[i][1]) * k }; } const q = p[p.length - 1]; return { x: q[0], z: q[1] }; }
  AI.laneT = laneT; AI.laneP = laneP;
  function frontTower(S, team, lane) { return S.towers.filter((t) => t.alive && t.team === team && (t.lane === lane || t.kind === 'core')).sort((a, b) => (a.kind === 'core' ? 9 : a.tier) - (b.kind === 'core' ? 9 : b.tier))[0]; }
  AI.frontTower = frontTower;

  function towerThreat(S, u, x, z, m) { for (const w of S.towers) if (w.alive && w.team !== u.team && hyp(w.x - x, w.z - z) < w.range + (m === undefined ? 0.8 : m)) return w; return null; }
  function tanked(S, u, w) { let n = 0; for (const m of S.units) if (m.alive && m.team === u.team && m !== u && (m.kind === 'minion' || m.kind === 'hero') && dist(m, w) < w.range + 0.3) n++; return n >= 2 && w.target !== u; }

  // 走到 (x,z)。旁边有敌人或者有东西飞过来时，不闷头走直线，一边走一边让开
  function go(S, u, x, z, stopR) {
    const A = u.ai, d = hyp(u.x - x, u.z - z); if (u.recall) return false;
    if (A.hot > S.time && u.diff > 0) { const at = stopR && d < stopR; if (!at && (!(A.gpT > S.time) || hyp(A.gx - x, A.gz - z) > 1.2)) { A.gx = x; A.gz = z; A.gpT = S.time + 0.6; A.gp = map.path(u.x, u.z, x, z); } const L = A.gp; while (!at && L.length > 1 && hyp(L[0].x - u.x, L[0].z - u.z) < 0.8) L.shift(); const p = at ? u : L[0] || { x, z }; AI.step(S, u, { gx: p.x, gz: p.z, foes: A.foes || [], want: 0.13 }); return !!at; }
    if (stopR && d < stopR) { u.path = null; return true; } if (!u.path || hyp((A.gx || 0) - x, (A.gz || 0) - z) > 1.2 || u.target) { A.gx = x; A.gz = z; S.moveTo(u, x, z); } return false;
  }
  // 打小兵、野怪、塔：身边有敌人时边打边留意站位
  function hit(S, u, t) { const A = u.ai; if (A.hot > S.time && u.diff > 0 && t.kind !== 'tower' && t.kind !== 'core') AI.step(S, u, { t, foes: A.foes || [], gain: 0.8 }); else S.attack(u, t); }

  // 清兵、打野放技能：一下能打到的够多、蓝也够，才放
  function farmCast(S, u, t) {
    const mon = t.kind === 'monster', K0 = AI.KIT[u.id]; if (u.casting || u.dash || u.mp < u.S.mp * (mon ? 0.15 : 0.42)) return false;
    for (const i of [0, 1]) {
      const K = K0[i]; if (!S.ready(u, i) || K.f === 'shield' || K.f === 'hop') continue; const d = dist(u, t), R = (K.f === 'cone' || K.f === 'nova' ? K.r : K.R || S.atkRange(u)) + t.r * 0.5; if (d > R || (K.back && !mon)) continue;
      if (mon) { if (K.f === 'buff' ? t.hp > 1500 : true) return S.cast(u, i, { x: t.x, z: t.z, u: t }); continue; } if (K.f === 'dash' || K.to) continue; const C = S.foes(u.team, u.x, u.z, R + 1.5, { creep: true, nomon: true, vis: true }); if (K.f === 'buff') { if (C.length > 3) return S.cast(u, i, t); continue; } if (C.length < 3) continue;
      let best = null, bn = 2; for (const a of C.slice(0, 7)) { const l = dist(u, a) || 1; if (l > R) continue; const dx = (a.x - u.x) / l, dz = (a.z - u.z) / l; let n = 0; for (const q of C) { const x = q.x - u.x, z = q.z - u.z, al = x * dx + z * dz; if (K.f === 'lob' ? hyp(q.x - a.x, q.z - a.z) < K.r + q.r : K.f === 'cone' ? hyp(x, z) < K.r + q.r && al / (hyp(x, z) || 1) > Math.cos(K.h) : al > 0 && al < K.R + 0.5 && Math.abs(x * dz - z * dx) < K.r + q.r) n++; } if (K.one) n = 1; if (n > bn) { bn = n; best = a; } } if (best) return S.cast(u, i, { x: best.x, z: best.z, u: best });
    } return false;
  }
  // 脱身：会让路的技能朝家的方向放，能控人的技能朝追过来的人放
  function escape(S, u, th) {
    if (u.casting || u.dash || !th) return false; const f = map.fountain[u.team], d = dist(u, th), p = map.path(u.x, u.z, f.x, f.z)[0]; for (const i of [1, 0, 2]) {
      if (!S.ready(u, i)) continue; const K = AI.KIT[u.id][i], a = u.D.skills[i].ai || {}; if (K.back) { if (d < 4.5) return S.cast(u, i, th); continue; } if (K.f === 'hop' || (K.f === 'dash' && d < 5)) return S.cast(u, i, p); if (K.ghost && d < 3.6 && hpr(u) < 0.4) return S.cast(u, i, p); if (K.cc && !K.to && K.f !== 'leap' && (i < 2 || hpr(u) < 0.25) && d < (K.f === 'nova' ? K.r - 0.6 : Math.min(K.R, 6)) && (K.f !== 'nova' || (K.d || 0) < 0.6) && a.use !== 'shield') { const q = AI.lead2(S, u, th, (K.d || 0) + (K.v ? d / K.v : 0)); return S.cast(u, i, q); }
    } return false;
  }

  // 练习场的木桩还手：守着自己那块地打，人走远了就回原位、回满血
  AI.spar = function (S, u) {
    const A = u.ai, o = u.spot; A.t = (A.t || 0) - S.dt; if (A.t > 0) { micro(S, u); return; } A.t = 0.2; AI.levels(S, u); if (S.stunned(u) || u.casting || u.dash) return; A.state = 'ok';
    const t = S.heroes.filter((h) => h.alive && h.team !== u.team && dist(h, o) < 10 && !S.untar(h)).sort((a, b) => dist(a, u) - dist(b, u))[0];
    u.joy = null; u.holdAtk = false; if (t) { if (!AI.cast(S, u, t, { foes: [t], commit: true, odds: 0.6, kill: t.hp < AI.burst(S, u, t), dps: u.S.ad, dive: true })) AI.step(S, u, { t, foes: [t], fear: 0.3 }); return; }
    if (dist(u, o) > 0.8) go(S, u, o.x, o.z, 0.6); else u.target = null; if (u.cmbT > 3) u.hp = u.S.hp;
  };

  AI.think = function (S, u, dt) {
    if (S.practice && u.spot) { AI.spar(S, u); return; } const A = u.ai, P = A.p || (A.p = AI.persona(S, u)); A.t = (A.t || 0) - dt; if (A.t > 0) { micro(S, u); return; }
    const W = AI.W, T = S.time, team = u.team, B = S.brain[team], hp = hpr(u); A.t = (A.hot > T ? [0.36, 0.17, 0.1] : [0.42, 0.28, 0.2])[u.diff] * (0.85 + S.rand() * 0.3); AI.shop(S, u); AI.levels(S, u);
    if (S.stunned(u)) { if (u.spell === 'purge' && u.cd[3] <= 0 && u.diff > 0 && AI.held(u) > 0.5 && A.foes && A.foes.length && (hp < 0.75 || A.foes.length > 1)) S.castSpell(u, 3); return; } if (u.casting || u.dash) return; u.joy = null; u.holdAtk = false;
    // 看一眼周围
    const foes = S.heroes.filter((h) => h.alive && h.team !== team && h.vis[team] && dist(h, u) < 13 && !S.untar(h)).sort((a, b) => dist(a, u) - dist(b, u)), near = foes.filter((h) => dist(h, u) < 10), pals = S.heroes.filter((h) => h.alive && h.team === team && h !== u && dist(h, u) < 11), first = near[0]; A.foes = foes;
    if (foes.length || S.projs.some((p) => p.team !== team && !p.homing && hyp(p.x - u.x, p.z - u.z) < 11) || S.warns.some((q) => q.team !== team && q.t > T && hyp(q.x - u.x, q.z - u.z) < q.r + 2)) A.hot = T + 0.8;
    const odd = first ? AI.odds(S, team, (u.x + first.x) / 2, (u.z + first.z) / 2, u) : 1; A.odds = odd; const w = towerThreat(S, u, u.x, u.z, 0.5), safe = w && tanked(S, u, w), all = [u, ...pals].filter((h) => dist(h, u) < 7);
    // 保命和救人的技能
    if (u.D.skills[1].ai.use === 'shield' && S.ready(u, 1) && near.length && (all.some((h) => (hpr(h) < 0.75 && h.cmbT < 1.2) || S.stunned(h)) || (A.m === 'fight' && near.some((h) => all.some((q) => dist(h, q) < 3))))) { S.cast(u, 1); return; }
    if (u.spell === 'mend' && u.cd[3] <= 0 && near.length) { const L = all.filter((h) => h.cmbT < 2); if (L.some((h) => hpr(h) < 0.34) || L.filter((h) => hpr(h) < 0.55).length > 1) S.castSpell(u, 3); } if (u.regenCd <= 0 && hp < 0.6 && u.cmbT > 1.2 && !u.home) S.startRegen(u);
    if (u.spell === 'reap' && u.cd[3] <= 0) { const t = near.find((h) => dist(h, u) < 6 && h.hp + h.shield < (h.S.hp - h.hp) * 0.16 + 60 + (dist(h, u) < S.atkRange(u) + h.r ? u.S.ad * 0.6 : 0)); if (t) S.castSpell(u, 3); }
    if (u.recall) { if (first && dist(first, u) < 9.5 && hp > 0.12) S.interrupt(u); else return; }
    if (u.home && (hp < 0.92 || u.mp < u.S.mp * 0.7) && !(A.plan && A.plan.k === 'defend' && A.plan.thr.tier > 2 && hp > 0.6)) { A.state = 'heal'; A.m = 'calm'; u.path = null; u.target = null; return; }

    // 打、磨、撤：看胜算，也看自己还剩多少血
    const cc = AI.coachOf(S, B), brave = AI.brave(S, u) + (cc ? cc.mood * 0.045 : 0), low = W.low + P.home * 0.5 + (u.D.role === 'tank' ? -0.04 : u.range > 3 ? 0.03 : 0), R = S.atkRange(u); let kill = null; for (const h of near) if (h.hp < AI.burst(S, u, h) && dist(h, u) < R + h.r + 3.2 && !S.has(h, 'reviving') && (!kill || h.hp < kill.hp)) kill = h;
    if (kill) { const tw = towerThreat(S, u, kill.x, kill.z, 0); if ((tw && !tanked(S, u, tw) && (hp < 0.55 || u.diff === 0)) || (hp < 0.3 && odd < 0.45) || (odd < 0.2 && dist(kill, u) > R + kill.r)) kill = null; }
    let m = 'calm'; if (near.length) { const go_ = W.go - brave - (P.aggr - 1) * 0.3; m = A.m === 'fight' ? (odd > W.stay - brave ? 'fight' : 'poke') : odd > go_ ? 'fight' : 'poke'; if (odd < (A.m === 'back' ? W.stay : W.leave) - brave) m = 'back'; if (hp < (A.state === 'retreat' ? low + 0.12 : low) - brave * 0.4) m = 'back'; if (kill) m = 'fight'; } else if (hp < (A.state === 'retreat' ? low + 0.14 : low)) m = 'back';
    if (w && !safe && !(m === 'fight' && (kill || odd > 0.82) && hp > 0.45)) m = 'back'; A.m = m;
    if (m === 'back') { A.state = hp < low + 0.14 ? 'retreat' : 'back'; retreat(S, u, near, hp, low, w); return; } A.state = 'ok';
    if (near.length) {
      const dps = [u, ...pals].reduce((s, h) => s + (dist(h, first) < 9 ? AI.might(S, h, team).p / 6 : 0), 0), fight = m === 'fight', L = fight ? near : near.filter((h) => dist(h, u) < 9.5); const t = kill || (L.length && AI.pick(S, u, L, B));
      if (t) {
        const d = dist(u, t), tw = towerThreat(S, u, t.x, t.z, 0.2), dive = !tw || tanked(S, u, tw) || (kill && hp > 0.55) || odd > 0.85, ctx = { foes: near, commit: fight && dive, kill: kill === t || t.hp < AI.burst(S, u, t) * 1.15, odds: odd, dive, dps };
        if (AI.cast(S, u, t, ctx)) return; const tired = A.ch === t && T - A.chT > 5 && d > R + t.r + 0.6; if (A.ch !== t || d < R + t.r + 0.3) { A.ch = t; A.chT = T; }
        if (fight && dive && !tired && d < R + 7) {
          B.fo = t; B.foT = T; A.ft = t; if (kill === t && u.diff > 0) { const gap = d - R - t.r; if (u.cd[4] <= 0 && gap > 0.8 && gap < 4.2 && !tw && odd > 0.4 && t.hp < u.S.ad * 1.8) S.castSpell(u, 'blink', { x: t.x, z: t.z }); else if (u.spell === 'haste' && u.cd[3] <= 0 && gap > 0.8) S.castSpell(u, 3); }
          const ghost = S.has(u, 'paper'); AI.step(S, u, { t, foes: near, pals, dive: tw && dive, fear: ghost ? 0 : W.fearC * (kill === t ? 0.6 : 1) * (1.5 - odd), gain: ghost ? 2 : 1 }); return;
        }
        // 没到开打的时候：先补刀，够得着又不亏就顺手打一下人
        if (!fight || !dive) { const lh = u.lv < 10 && /lane|follow/.test((A.plan || {}).k) && lastHit(S, u, R + 0.8); if (lh && u.lane !== 'sup') { AI.step(S, u, { t: lh, foes: near, pals, gain: 1.2 }); return; } if (d < R + t.r + 0.4 && !tw && odd > W.stay - 0.04) { AI.step(S, u, { t, foes: near, pals, pull: 0.02 }); return; } }
      }
    }
    // 玩家发出的信号：听到要反应一下，离得远、正忙着的人不一定来
    const sg = B.sig; if (sg && sg.t > S.time && dist(u, sg) < 45 && (sg.k !== 'atk' || near.length === 0)) {
      if (A.sg !== sg) { A.sg = sg; A.sgT = S.time + P.lag * 0.7; A.sgOk = S.rand() < (sg.k === 'back' ? 0.95 : 0.62 + 0.3 * P.team) && !(A.plan && A.plan.k === 'defend' && A.plan.thr.tier > 2); } if (A.sgOk && S.time > A.sgT) { if (sg.k === 'back') { const h = map.fountain[team]; if (near.length || dist(u, sg) < 14) { go(S, u, u.x + (h.x - u.x) * 0.3, u.z + (h.z - u.z) * 0.3, 1); return; } } else if (dist(u, sg) > 5) { go(S, u, sg.x + (u.idx % 3 - 1) * 1.6, sg.z + (u.idx % 2) * 1.6, 2); return; } } }
    AI.act(S, u, near);
  };
  const laneOf = (u) => { const L = { top: 0, mid: 1, adc: 2, sup: 2, jg: 1 }[u.lane]; return L; };
  AI.laneOf = laneOf;
  function micro(S, u) { if (u.target && !u.target.alive) u.target = null; }

  function retreat(S, u, near, hp, low, w) {
    const A = u.ai, f = map.fountain[u.team], th = near[0], d = th ? dist(th, u) : 99; u.target = null;
    if (th && u.diff > 0) { // 追得紧就用技能、瞬步脱身；够得着又安全就回头点一下
      const close = d < th.range + 2.4 || (th.range < 3 && d < 4.6); if (close && u.cmbT < 2.5 && escape(S, u, th)) return; if (hp < 0.24 && u.cd[4] <= 0 && d < th.range + 1.6 && u.cmbT < 1) { const p = map.path(u.x, u.z, f.x, f.z)[0]; if (S.castSpell(u, 'blink', p)) return; } if (u.spell === 'haste' && u.cd[3] <= 0 && hp < 0.4 && d < 7) S.castSpell(u, 3);
      if (!close && !w && hp > low && AI.cast(S, u, th, { foes: near, commit: false, kill: false, odds: A.odds, dps: u.S.ad })) return;
    }
    const seen = S.heroes.some((h) => h.alive && h.team !== u.team && h.vis[u.team] && dist(h, u) < 13); const own = S.towers.filter((t) => t.alive && t.team === u.team).sort((a, b) => dist(a, u) - dist(b, u))[0];
    if (hp < low + 0.1 && !seen && u.cmbT > 2.2 && !w && dist(u, f) > 22) { if (own && dist(own, u) > 16 && dist(own, u) < 34 && u.cmbT < 5) { go(S, u, own.x + (u.team ? 3 : -3), own.z, 3); return; } S.startRecall(u); return; }
    let gx = f.x, gz = f.z; if (hp >= low + 0.1 && own && !w) { const l = dist(own, f) || 1; gx = own.x + (f.x - own.x) / l * 3.5; gz = own.z + (f.z - own.z) / l * 3.5; if (dist(u, { x: gx, z: gz }) < 2.5) { if (!near.length) laneWork(S, u, laneOf(u), false); else { const t = near.find((h) => dist(h, u) < S.atkRange(u) + h.r + 0.5); if (t) AI.step(S, u, { t, foes: near, gx, gz, want: 0.05 }); else go(S, u, gx, gz, 1.5); } return; } }
    if (th && u.diff > 0) { const p = map.path(u.x, u.z, gx, gz)[0], t = u.range > 3 && near.find((h) => dist(h, u) < S.atkRange(u) + h.r); AI.step(S, u, { t: t && u.atkCd < 0.1 && hp > 0.15 && d > th.range + 1.2 ? t : null, foes: near, gx: p.x, gz: p.z, want: 0.24, fear: AI.W.fearF, flee: true, gain: 0.3 }); return; } go(S, u, gx, gz, 3);
  }

  function lastHit(S, u, r) { // 能补的兵；预估子弹飞行时间内友军的伤害
    let best = null, bh = 1e9; for (const m of S.units) { if (!m.alive || (m.kind !== 'minion') || m.team === u.team || !m.vis[u.team]) continue; const d = dist(m, u); if (d > r + m.r) continue; const dmg = S.basicDmg(u, m); const inc = S.units.filter((q) => q.alive && q.kind === 'minion' && q.target === m).length * 30 * (u.range > 3 ? d / 17 : 0.25); if (m.hp <= dmg + inc && m.hp < bh) { bh = m.hp; best = m; } } return best;
  }
  function farmAt(S, u, x, z) { const L = S.foes(u.team, x, z, 10, { vis: true, tower: true, nomon: true }).filter((t) => dist(t, u) < S.atkRange(u) + 5); const t = lastHit(S, u, u.range + 2) || L.sort((a, b) => dist(a, u) - dist(b, u))[0]; if (!t) return false; if (!wave(S, u, t)) hit(S, u, t); return true; }
  function wave(S, u, t) { return (S.time > 90 || u.mp > u.S.mp * 0.7) && farmCast(S, u, t); }

  function laneWork(S, u, lane, push) {
    const team = u.team, dir = team ? -1 : 1, f = laneFront(S, team, lane), ew = frontTower(S, 1 - team, lane), mw = frontTower(S, team, lane); const myT = laneT(lane, u.x, u.z);
    if (!f) { // 没有兵线时守在自己塔下
      const near = S.foes(team, u.x, u.z, 8, { vis: true, nomon: true }).filter((t) => t.kind === 'minion' && !towerThreat(S, u, t.x, t.z, 0)); if (near.length) { const t = lastHit(S, u, u.range + 2) || (near.length < 5 || u.lv > 5 ? near.sort((a, b) => dist(a, u) - dist(b, u))[0] : null); if (t) { if (!wave(S, u, t)) hit(S, u, t); return; } }
      const p = mw.kind === 'core' ? { x: mw.x - dir * -5, z: mw.z } : laneP(lane, laneT(lane, mw.x, mw.z) + dir * (S.time < 60 ? 1.5 : Math.min(push ? 11 : 6, Math.max(1.5, (laneLen[lane][laneLen[lane].length - 1] / 2 - Math.abs(laneT(lane, mw.x, mw.z) - (team ? laneLen[lane][laneLen[lane].length - 1] : 0))))))); go(S, u, p.x, p.z, 2.5); return; } // 往前站一点等下一波兵
    const ft = laneT(lane, f.x, f.z), back = u.range > 3 ? 3.4 : 1.6; const p = laneP(lane, ft - dir * back); p.z += (u.idx % 5 % 3 - 1) * 1.3 * dir;
    if (dist(u, p) > 13 && Math.abs(myT - ft) > 9) { go(S, u, p.x, p.z, 2); return; }
    // 推塔
    if (ew && dist(f, ew) < ew.range + 0.5) { let n = 0; for (const m of S.units) if (m.alive && m.kind === 'minion' && m.team === team && dist(m, ew) < ew.range) n += m.type === 'super' ? 3 : m.type === 'siege' ? 1.5 : 1; const lh = lastHit(S, u, u.range + 1.5), nd = S.brain[team].nd || 0; if (lh && !push) { hit(S, u, lh); return; } if ((n >= 2 || (nd > 1 && n >= 1)) && (ew.target !== u || (push && hpr(u) > (nd > 2 ? 0.4 : 0.62) && (nd > 1 || ew.hp < ew.S.hp * 0.35))) || (push && n >= 1 && hpr(u) > 0.55 && ew.hp < ew.S.hp * 0.25)) { const cr = S.foes(team, ew.x, ew.z, 7, { creep: true, nomon: true, vis: true }); if (cr.length > 2 && wave(S, u, cr[0])) return; S.attack(u, ew); return; } if (dist(u, ew) < ew.range + 1.2) { const q = laneP(lane, laneT(lane, ew.x, ew.z) - dir * (ew.range + 2.5)); go(S, u, q.x, q.z, 1); return; } }
    const lh = lastHit(S, u, u.range + 2.4); if (lh && (u.diff > 0 || S.rand() < 0.5) && !(towerThreat(S, u, lh.x, lh.z, -1) && !tanked(S, u, towerThreat(S, u, lh.x, lh.z, -1)))) { hit(S, u, lh); return; }
    const L = S.foes(team, f.x, f.z, 8, { vis: true, creep: true, nomon: true }); if (L.length) { const t = L.sort((a, b) => dist(a, u) - dist(b, u))[0]; if (wave(S, u, t)) return; const mineN = S.units.filter((m) => m.alive && m.kind === 'minion' && m.team === team && dist(m, f) < 7).length; if (push || u.lv >= 5 || mineN < L.length || t.hp > t.S.hp * 0.55) { hit(S, u, t); return; } }
    if (u.target && u.target.kind === 'minion' && u.target.alive) return; go(S, u, p.x, p.z, 1.2);
  }

  AI.hunt = function (S, u, c, near) {
    const team = u.team, m = c.unit; if (S.time < M.CFG.campFirst) { go(S, u, c.x + 1.5, c.z + (team ? 2 : -2), 1.5); return; } if (!m || !m.alive) { u.ai.nx = 0; return; } if (dist(u, m) > 6.5 || !m.vis[team]) { go(S, u, m.x, m.z); return; }
    if (u.spell === 'smite' && u.cd[3] <= 0 && m.hp > 500 && M.MONSTER[m.type].big) S.castSpell(u, 3); if (!farmCast(S, u, m)) hit(S, u, m);
  };
  // 大野怪：人没到齐先在坑边等，已经开打了就跟上
  AI.boss = function (S, u, c, near) {
    const team = u.team, e = c.unit; if (!e || !e.alive) { u.ai.nx = 0; return; } if (dist(u, c) > 7.5) { go(S, u, c.x + (c.x < 0 ? 4 : -4), c.z + (u.idx % 5 % 3 - 1) * 1.4 * (team ? -1 : 1), 1.5); return; }
    const n = S.heroes.filter((h) => h.alive && h.team === team && dist(h, e) < 12).length, on = e.target && e.target.team === team && e.hp < e.S.hp * 0.97, solo = c.type === 'carp' && u.lane === 'jg' && u.lv > 6 && hpr(u) > 0.6; if (n < (c.type === 'kiln' ? 3 : 2) && !on && !solo) { go(S, u, c.x + (c.x < 0 ? 6 : -6), c.z + (u.idx % 5 % 3 - 1) * 1.6, 1.5); return; }
    if (u.spell === 'smite' && u.cd[3] <= 0 && e.hp < 700 + u.lv * 90) S.castSpell(u, 3); if (!e.vis[team]) { go(S, u, e.x + (e.x < 0 ? 3 : -3), e.z); return; } if (!farmCast(S, u, e)) hit(S, u, e);
  };
  // 辅助跟在队友身边：坦克站前面，软的站后面
  AI.support = function (S, u, m) {
    const team = u.team; const dir = team ? -1 : 1; const off = u.D.role === 'tank' ? 1.8 : -1.6; if (dist(u, m) > 5) { go(S, u, m.x + dir * off, m.z + 1, 1.5); return; } const t = S.foes(team, u.x, u.z, S.atkRange(u) + 1, { vis: true, nomon: true }).filter((q) => q.hp > q.S.hp * 0.5 && !towerThreat(S, u, q.x, q.z, 0))[0]; if (t && (t.kind === 'hero' || S.time > 60)) { hit(S, u, t); return; } go(S, u, m.x + dir * off, m.z + 1, 1.5);
  };
  Object.assign(AI, { laneFront, towerThreat, tanked, go, hit, laneWork, farmAt, farmCast, lastHit, wave, power, hpr });
})(typeof window !== 'undefined' ? window : globalThis);
