// 电脑英雄。队伍大脑每 0.67 秒选一次团队目标，每个英雄按难度间隔做一次个人决策。
(function (G) {
  const M = (G.M = G.M || {});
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
  const laneLen = map.lanes.map((p) => { const L = [0]; for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return L; });
  function laneT(lane, x, z) { const p = map.lanes[lane], L = laneLen[lane]; let bd = 1e9, bt = 0; for (let i = 0; i < p.length - 1; i++) { const ax = p[i][0], az = p[i][1], dx = p[i + 1][0] - ax, dz = p[i + 1][1] - az, l2 = dx * dx + dz * dz; const t = M.clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1), d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (d < bd) { bd = d; bt = L[i] + t * Math.sqrt(l2); } } return bt; }
  function laneP(lane, t) { const p = map.lanes[lane], L = laneLen[lane]; t = M.clamp(t, 0, L[L.length - 1]); for (let i = 0; i < p.length - 1; i++) if (t <= L[i + 1]) { const k = (t - L[i]) / (L[i + 1] - L[i]); return { x: p[i][0] + (p[i + 1][0] - p[i][0]) * k, z: p[i][1] + (p[i + 1][1] - p[i][1]) * k }; } const q = p[p.length - 1]; return { x: q[0], z: q[1] }; }
  AI.laneT = laneT; AI.laneP = laneP;
  function frontTower(S, team, lane) { return S.towers.filter((t) => t.alive && t.team === team && (t.lane === lane || t.kind === 'core')).sort((a, b) => (a.kind === 'core' ? 9 : a.tier) - (b.kind === 'core' ? 9 : b.tier))[0]; }
  AI.frontTower = frontTower;

  AI.brain = function (S, team) {
    const B = S.brain[team], t = S.time, mine = S.heroes.filter((h) => h.team === team), foe = S.heroes.filter((h) => h.team !== team); const ma = mine.filter((h) => h.alive), fa = foe.filter((h) => h.alive); const adv = ma.length - fa.length;
    // 防守
    B.defend = null; for (const w of S.towers) { if (!w.alive || w.team !== team || w.cmbT > 2.5) continue; const n = foe.filter((h) => h.alive && h.vis[team] && dist(h, w) < 11).length; const deep = w.kind === 'core' ? 3 : w.tier === 3 ? 2 : w.tier === 2 ? 1 : 0; if (n + deep >= 2) { if (!B.defend || deep > B.defend.deep) B.defend = { x: w.x, z: w.z, n, deep, w }; } }
    // 大野怪
    B.epic = null; for (const c of S.camps) { if (!c.epic || !c.unit) continue; const near = ma.filter((h) => dist(h, c) < 30).length; const val = c.type === 'kiln' ? 2 : 1; const avg = ma.reduce((s, h) => s + h.lv, 0) / Math.max(1, ma.length); const okLv = c.type === 'kiln' ? avg >= 9 : avg >= 5; const seen = c.unit.hp < c.unit.S.hp * 0.9 && c.unit.vis[team]; if (okLv && ma.length >= 3 && (adv >= 1 || near >= 3 || seen || (B.epicTry || 0) > t)) { if (!B.epic || val > B.epic.val) B.epic = { x: c.x, z: c.z, u: c.unit, val }; } }
    if (B.epic) { const k = B.epic.u.camp; if (k !== B.epicC) { B.epicC = k; B.epicTry = t + 45; } else if ((B.epicTry || 0) < t && B.epic.u.hp > B.epic.u.S.hp * 0.5) { if (t < B.epicTry + 40) B.epic = null; else B.epicTry = t + 45; } }
    // 抱团推进
    const start = 420; if (t > start || adv >= 2) {
      if (!B.push || t > B.pushT || !frontTower(S, 1 - team, B.push.lane)) { const opts = [0, 1, 2].map((lane) => { const w = frontTower(S, 1 - team, lane), f = laneFront(S, team, lane); const prog = f ? (team ? laneLen[lane][laneLen[lane].length - 1] - laneT(lane, f.x, f.z) : laneT(lane, f.x, f.z)) / laneLen[lane][laneLen[lane].length - 1] : 0; return { lane, s: prog * 3 + (w && w.kind === 'core' ? 3 : w ? w.tier * 0.4 : 0) + (w ? 1 - w.hp / w.S.hp : 0) + S.rand() * 1.2 + (lane === 1 ? 0.3 : 0) }; }).sort((a, b) => b.s - a.s); B.push = opts[0]; B.pushT = t + 38; }
    } else B.push = null; B.adv = adv;
  };

  // 目标预判落点；难度越低越歪
  function lead(S, u, t, time) { const k = u.diff === 0 ? 0 : u.diff === 1 ? 0.6 : 0.95; const vx = (t.x - t.px) / S.dt, vz = (t.z - t.pz) / S.dt, e = u.diff === 0 ? 1.5 : u.diff === 1 ? 0.7 : 0.25; const still = S.stunned(t) || S.cc(t, 'root'); const q = still ? 0 : 1; return { x: t.x + vx * time * k * q + (S.rand() - 0.5) * e * q, z: t.z + vz * time * k * q + (S.rand() - 0.5) * e * q, u: t }; }
  function clearLine(S, u, a, w, t) { const L = S.lineFoes(u.team, u.x, u.z, a.x, a.z, w).filter((q) => q !== t && dist(q, u) < dist(t, u)); return !L.length; }

  function towerThreat(S, u, x, z, m) { for (const w of S.towers) if (w.alive && w.team !== u.team && Math.hypot(w.x - x, w.z - z) < w.range + (m === undefined ? 0.8 : m)) return w; return null; }
  function tanked(S, u, w) { let n = 0; for (const m of S.units) if (m.alive && m.team === u.team && m !== u && (m.kind === 'minion' || m.kind === 'hero') && dist(m, w) < w.range + 0.3) n++; return n >= 2 && w.target !== u; }

  function go(S, u, x, z, stopR) { const A = u.ai; if (stopR && Math.hypot(u.x - x, u.z - z) < stopR) { if (u.path) { u.path = null; } return true; } if (u.recall) return false; if (!u.path || Math.hypot((A.gx || 0) - x, (A.gz || 0) - z) > 1.2 || u.target) { A.gx = x; A.gz = z; S.moveTo(u, x, z); } return false; }

  // 对目标尝试释放一个技能，返回是否放了
  function trySkills(S, u, t, o) {
    if (u.casting || S.cc(u, 'silence')) return false; const d = dist(u, t), D = u.D, list = [2, 1, 0]; const foesNear = o.foes, kill = o.kill;
    for (const i of list) {
      if (!S.ready(u, i)) continue; const sk = D.skills[i], a = sk.ai || {}, R = (sk.range || 0) + t.r * 0.5; if (o.creep && (a.ult || a.use === 'shield' || a.use === 'kite')) continue; if (o.creep && a.dash && t.kind !== 'monster') continue;
      if (a.ult && !kill && !o.allIn && foesNear.length < 2) continue; if (u.diff === 0 && S.rand() < 0.55) continue;
      const alt = u.st.alt && u.st.alt[i];
      switch (a.use) {
        case 'poke': case 'ccfirst': case 'line': { if (d > R - 0.4) break; const p = lead(S, u, t, (sk.cast || 0.2) + (sk.aim === 'point' ? 0.5 : d / 20)); if (a.line && !clearLine(S, u, p, sk.width * 0.7, t)) break; return S.cast(u, i, p); }
        case 'melee': if (d < a.r + t.r) return S.cast(u, i, lead(S, u, t, 0.15)); break;
        case 'engage': { if (a.self) { if (d < 4.5 && (kill || hpr(u) < 0.45 || foesNear.length > 1)) return S.cast(u, i, t); break; } if (!(o.commit || kill || o.creep)) break; if (d > (a.ult ? R - 0.3 : R + 1.2) || (d < 1.6 && !alt && !a.ult && !a.line && !o.creep && S.rand() < 0.7)) break; const w = towerThreat(S, u, t.x, t.z, 0); if (w && !o.dive && !o.creep) break; const p = lead(S, u, t, 0.2); if (a.line && !clearLine(S, u, p, 0.5, t)) break; return S.cast(u, i, p); }
        case 'aoe': { if (sk.aim === 'self') { const n = S.foes(u.team, u.x, u.z, a.r, { hero: true, vis: true }).length; if (n >= a.n || (n && kill) || (n && hpr(u) < 0.4)) return S.cast(u, i, t); } else { if (d > R) break; const n = S.foes(u.team, t.x, t.z, a.r, { hero: true, vis: true }).length; if (n >= a.n || kill) return S.cast(u, i, lead(S, u, t, 0.5)); } break; }
        case 'steroid': if (d < u.range + 0.6) return S.cast(u, i, t); break;
        case 'brawl': if (d < 3 && (o.allIn || kill || hpr(u) < 0.6)) return S.cast(u, i, t); break;
        case 'peel': if (d < 4.2) return S.cast(u, i, lead(S, u, t, 0.3)); break;
        case 'snipe': if (d < 14 && (kill || o.allIn || foesNear.length > 1)) return S.cast(u, i, lead(S, u, t, 0.4 + d / 16)); break;
        case 'kite': if (d < 3.4 && t.range < 3) { const p = { x: u.x - (t.x - u.x), z: u.z - (t.z - u.z) }; return S.cast(u, i, p); } if (kill && d > u.range && d < u.range + 3.5) return S.cast(u, i, t); break;
        case 'shield': break;
      }
    } return false;
  }
  function escape(S, u, th) { for (let i = 2; i >= 0; i--) { const sk = u.D.skills[i], a = sk.ai || {}; if (!S.ready(u, i) || !th) continue; if (a.cc && !a.dash && dist(u, th) < (sk.range || a.r || 4) && (!a.ult || hpr(u) < 0.2)) return S.cast(u, i, lead(S, u, th, 0.3)); if (a.use === 'peel') return dist(u, th) < 4 && S.cast(u, i, th); if ((a.dash || a.esc) && !a.ult && sk.aim === 'dir' && !a.line) { const f = map.fountain[u.team]; const p = map.path(u.x, u.z, f.x, f.z)[0]; return S.cast(u, i, p); } } return false; }

  AI.think = function (S, u, dt) {
    const A = u.ai; A.t = (A.t || 0) - dt; if (A.t > 0) { micro(S, u); return; } A.t = [0.38, 0.2, 0.11][u.diff] * (0.8 + S.rand() * 0.4);
    AI.shop(S, u); AI.levels(S, u); if (S.stunned(u)) { if (u.spell === 'purge' && u.cd[3] <= 0 && hpr(u) < 0.7 && u.diff > 0) S.castSpell(u, 3); return; } if (u.casting || u.dash) return; const team = u.team, B = S.brain[team], hp = hpr(u);
    const foes = S.heroes.filter((h) => h.alive && h.team !== team && h.vis[team] && dist(h, u) < 12 && !S.untar(h)); const near = foes.filter((h) => dist(h, u) < 10); const pals = S.heroes.filter((h) => h.alive && h.team === team && h !== u && dist(h, u) < 11);
    const pf = foes.reduce((s, h) => s + power(h), 0), pm = power(u) + pals.reduce((s, h) => s + power(h) * (dist(h, u) < 7 ? 1 : 0.7), 0); let ratio = pf ? pm / pf : 9;
    const w = towerThreat(S, u, u.x, u.z, 0.6); if (w) ratio *= tanked(S, u, w) ? 0.85 : 0.5; const ow = S.towers.find((q) => q.alive && q.team === team && dist(q, u) < q.range); if (ow) ratio *= 1.4; A.foes = foes;
    if (u.D.skills[1].ai.use === 'shield' && S.ready(u, 1) && near.length && [u, ...pals].some((h) => hpr(h) < 0.7 && h.cmbT < 1.5 && dist(h, u) < 7)) { S.cast(u, 1); return; }
    if (u.spell === 'mend' && u.cd[3] <= 0 && near.length && [u, ...pals].some((h) => hpr(h) < 0.35 && dist(h, u) < 7)) S.castSpell(u, 3); if (u.regenCd <= 0 && hp < 0.6 && u.cmbT > 1.2 && !u.home) S.startRegen(u);
    if (u.spell === 'reap' && u.cd[3] <= 0) { const t = near.find((h) => dist(h, u) < 6 && h.hp < (h.S.hp - h.hp) * 0.16 + 60 + h.S.hp * 0.03); if (t) S.castSpell(u, 3); }
    // 躲技能
    if (u.diff > 0 && S.rand() < (u.diff === 2 ? 0.75 : 0.3)) for (const p of S.projs) { if (p.team === team || p.homing) continue; const rx = u.x - p.x, rz = u.z - p.z, al = rx * p.dx + rz * p.dz; if (al < 0 || al > p.speed * 0.55) continue; const off = rx * p.dz - rz * p.dx; if (Math.abs(off) < p.w + u.r + 0.2) { const s = off >= 0 ? 1 : -1; S.moveTo(u, u.x + p.dz * s * 1.8, u.z - p.dx * s * 1.8); A.t = 0.22; A.gx = 1e9; return; } }
    if (u.diff > 0) for (const q of S.warns) if (q.team !== team && q.t > S.time && Math.hypot(q.x - u.x, q.z - u.z) < q.r + u.r) { const dx = u.x - q.x || 0.1, dz = u.z - q.z, l = Math.hypot(dx, dz) || 1; S.moveTo(u, q.x + dx / l * (q.r + 1), q.z + dz / l * (q.r + 1)); A.t = 0.2; A.gx = 1e9; return; }

    if (u.recall) { if (near.length && hp > 0.15) S.interrupt(u); else return; }
    // 回家补状态
    if (u.home && (hp < 0.92 || u.mp < u.S.mp * 0.7)) { A.state = 'heal'; u.path = null; u.target = null; return; }
    const low = u.D.role === 'tank' ? 0.2 : u.range > 3 ? 0.27 : 0.22; const killable = near.filter((h) => h.hp < burst(S, u, h)).sort((a, b) => a.hp - b.hp)[0];
    const bad = hp < low || (ratio < 0.5 && near.length) || (A.state === 'retreat' && hp < low + 0.14 && !u.home) || (w && !tanked(S, u, w) && !(killable && hp > 0.45));
    if (bad && !(killable && dist(killable, u) < u.range + 1.5 && hp > 0.12 && !w)) { A.state = hp < low + 0.14 ? 'retreat' : 'back'; retreat(S, u, near, hp, low, w); return; }
    A.state = 'ok';

    // 打架
    if (!(A.moodT > S.time)) { A.moodT = S.time + 7; A.mood = 0.72 + S.rand() * 0.5; } const commit = ratio > A.mood || (B.defend && ratio > 0.8); if (near.length && (commit || ratio > 0.75 || killable)) {
      const t = killable || pickFoe(S, u, near); const d = dist(u, t), tw = towerThreat(S, u, t.x, t.z, 0.2), dive = !tw || tanked(S, u, tw) || (killable && hp > 0.5 && u.diff > 0); const inR = d < S.atkRange(u) + t.r + 0.4; const chaseR = commit ? 9.5 : inR ? 9 : 6.4;
      if (dive && d < chaseR) { const kill = t.hp < burst(S, u, t) * 1.25; const o = { foes: near, commit, kill, allIn: ratio > 1.15 && hpr(t) < 0.75, dive };
        if (trySkills(S, u, t, o)) return; if (commit || inR || kill) { if (kill && u.diff > 0 && u.cd[4] <= 0 && d > S.atkRange(u) + 1 && d < 7 && t.hp < u.S.ad * 2.2 && !tw) S.castSpell(u, 'blink', { x: t.x, z: t.z }); fightMove(S, u, t); return; } } else if (!dive && d < 8 && trySkills(S, u, t, { foes: near, commit: false, kill: false })) return;
      if (hero_poke(S, u, near)) return; }
    // 玩家发出的信号
    if (B.sig && B.sig.t > S.time && dist(u, B.sig) < 45 && (B.sig.k !== 'atk' || near.length === 0)) { if (B.sig.k === 'back') { const h = map.fountain[team]; if (near.length || dist(u, B.sig) < 14) { go(S, u, u.x + (h.x - u.x) * 0.3, u.z + (h.z - u.z) * 0.3, 1); return; } } else if (dist(u, B.sig) > 5) { go(S, u, B.sig.x + (u.idx % 3 - 1) * 1.6, B.sig.z + (u.idx % 2) * 1.6, 2); return; } }
    // 团队目标
    if (B.defend && dist(u, B.defend) < (B.defend.deep >= 2 ? 90 : 34) && !(u.lane === 'top' && B.defend.deep < 1)) { const en = S.foes(team, B.defend.x, B.defend.z, 10, { vis: true }); if (dist(u, B.defend) > 6) { go(S, u, B.defend.x + (team ? 2 : -2), B.defend.z, 2); return; } if (en.length) { farmAt(S, u, B.defend.x, B.defend.z); return; } }
    if (B.epic && (u.lane !== 'top' || B.epic.val === 2 || B.adv > 1) && dist(u, B.epic) < 60) { const e = B.epic.u; if (dist(u, B.epic) > 7.5) { go(S, u, B.epic.x + (B.epic.x < 0 ? 4 : -4), B.epic.z + (u.idx % 5 % 3 - 1) * 1.4 * (team ? -1 : 1), 1.5); return; } if (e.alive) { const ready = S.heroes.filter((h) => h.alive && h.team === team && dist(h, e) < 12).length; if (ready >= (B.epic.val === 2 ? 4 : 2) || e.target || !e.vis[team]) { if (u.spell === 'smite' && u.cd[3] <= 0 && e.hp < 700 + u.lv * 90) S.castSpell(u, 3); if (!e.vis[team]) { go(S, u, e.x + (e.x < 0 ? 3 : -3), e.z); return; } if (!trySkills(S, u, e, { foes: near, creep: true })) S.attack(u, e); } return; } }
    if (B.push && !(u.lane === 'jg' && S.time < 420 && B.adv < 2)) { laneWork(S, u, B.push.lane, true); return; }
    if (u.lane === 'jg') { jungle(S, u, foes); return; }
    if (u.lane === 'sup') { support(S, u); return; }
    // 蓝红 buff：中路、射手偶尔拿；其余走线
    laneWork(S, u, laneOf(u), false);
  };
  const laneOf = (u) => { const L = { top: 0, mid: 1, adc: 2, sup: 2, jg: 1 }[u.lane]; return L; };
  AI.laneOf = laneOf;
  function burst(S, u, t) { let d = u.S.ad * 1.6; for (let i = 0; i < 3; i++) if (S.ready(u, i)) { const sk = u.D.skills[i]; if (sk.ai.use === 'shield' || sk.ai.use === 'steroid') continue; d += sk.v(u.sk[i]) + (u.D.role === 'mage' || u.D.role === 'support' ? u.S.ap * 0.6 : u.S.bad * 0.8); } const df = u.D.role === 'mage' ? t.S.mr : t.S.arm; return d * 600 / (600 + df * 0.8) - t.shield; }
  function pickFoe(S, u, L) { return L.slice().sort((a, b) => score(a) - score(b))[0]; function score(h) { return dist(h, u) * 0.6 + h.hp / 900 + (S.has(h, 'reviving') ? 50 : 0) + (h.D.role === 'tank' ? 2 : 0); } }
  function hero_poke(S, u, near) { const t = near.find((h) => dist(h, u) < S.atkRange(u) + h.r && !towerThreat(S, u, u.x, u.z, 0.5)); if (t && u.range > 3 && hpr(u) > 0.45) { S.attack(u, t); return true; } return false; }
  // 走砍：远程保持距离，近战贴脸
  function fightMove(S, u, t) { u.ai.ft = t; const d = dist(u, t), R = S.atkRange(u) + t.r; if (u.range > 3 && u.diff > 0 && u.atkCd > 0.22 && !u.wind) { const want = Math.max(3.5, R - 1.2); if (d < want) { const l = d || 1; const s = (S.time / 2.5 + u.idx * 0.7) % 2 < 1 ? 0.5 : -0.5, dx = (u.x - t.x) / l, dz = (u.z - t.z) / l; S.moveTo(u, u.x + (dx - dz * s) * 1.5, u.z + (dz + dx * s) * 1.5); u.ai.kite = t; return; } } S.attack(u, t); }
  function micro(S, u) { const k = u.ai.kite; if (k && u.atkCd <= 0.02) { u.ai.kite = null; if (k.alive && u.ai.state === 'ok' && dist(u, k) < S.atkRange(u) + k.r + 1) S.attack(u, k); } if (u.target && !u.target.alive) u.target = null; }

  function retreat(S, u, near, hp, low, w) {
    const f = map.fountain[u.team], th = near.slice().sort((a, b) => dist(a, u) - dist(b, u))[0]; u.target = null;
    if (hp > low && !w && th && dist(th, u) < u.range && u.atkCd <= 0 && dist(th, u) > th.range + 0.8) { S.attack(u, th); return; }
    if (th && dist(th, u) < 5 && u.diff > 0) { if (escape(S, u, th)) return; if (hp < 0.22 && u.cd[4] <= 0 && dist(th, u) < 4.2 && u.cmbT < 1) { const p = map.path(u.x, u.z, f.x, f.z)[0]; if (S.castSpell(u, 'blink', p)) return; } if (u.spell === 'haste' && u.cd[3] <= 0 && hp < 0.4) S.castSpell(u, 3); }
    const seen = S.heroes.some((h) => h.alive && h.team !== u.team && h.vis[u.team] && dist(h, u) < 13); const own = S.towers.filter((t) => t.alive && t.team === u.team).sort((a, b) => dist(a, u) - dist(b, u))[0];
    if (hp < low + 0.1 && !seen && u.cmbT > 2.2 && !w && dist(u, f) > 22) { if (own && dist(own, u) > 16 && dist(own, u) < 34 && u.cmbT < 5) { go(S, u, own.x + (u.team ? 3 : -3), own.z, 3); return; } S.startRecall(u); return; }
    if (hp >= low + 0.1 && own && !w) { const d = dist(own, f), tx = own.x + (f.x - own.x) / d * 3.5, tz = own.z + (f.z - own.z) / d * 3.5; if (go(S, u, tx, tz, 2.5)) { if (!near.length) laneWork(S, u, laneOf(u), false); } return; } go(S, u, f.x, f.z, 3);
  }

  function lastHit(S, u, r) { // 能补的兵；预估子弹飞行时间内友军的伤害
    let best = null, bh = 1e9; for (const m of S.units) { if (!m.alive || (m.kind !== 'minion') || m.team === u.team || !m.vis[u.team]) continue; const d = dist(m, u); if (d > r + m.r) continue; const dmg = u.S.ad * 600 / (600 + m.S.arm); const inc = S.units.filter((q) => q.alive && q.kind === 'minion' && q.target === m).length * 30 * (u.range > 3 ? d / 17 : 0.25); if (m.hp <= dmg + inc && m.hp < bh) { bh = m.hp; best = m; } } return best;
  }
  function farmAt(S, u, x, z) { const L = S.foes(u.team, x, z, 10, { vis: true, tower: true, nomon: true }).filter((t) => dist(t, u) < S.atkRange(u) + 5); const t = lastHit(S, u, u.range + 2) || L.sort((a, b) => dist(a, u) - dist(b, u))[0]; if (!t) return false; wave(S, u, t); S.attack(u, t); return true; }
  function wave(S, u, t) { if (u.mp < u.S.mp * 0.45 && S.time < 700) return false; const n = S.foes(u.team, t.x, t.z, 2.5, { creep: true, nomon: true }).length; if (n < 3) return false; return trySkills(S, u, t, { foes: [], creep: true }); }

  function laneWork(S, u, lane, push) {
    const team = u.team, dir = team ? -1 : 1, f = laneFront(S, team, lane), ew = frontTower(S, 1 - team, lane), mw = frontTower(S, team, lane); const myT = laneT(lane, u.x, u.z);
    if (!f) { // 没有兵线时守在自己塔下
      const near = S.foes(team, u.x, u.z, 8, { vis: true, nomon: true }).filter((t) => t.kind === 'minion' && !towerThreat(S, u, t.x, t.z, 0)); if (near.length) { const t = lastHit(S, u, u.range + 2) || (near.length < 5 || u.lv > 5 ? near.sort((a, b) => dist(a, u) - dist(b, u))[0] : null); if (t) { if (!wave(S, u, t)) S.attack(u, t); return; } }
      const p = mw.kind === 'core' ? { x: mw.x - dir * -5, z: mw.z } : laneP(lane, laneT(lane, mw.x, mw.z) + dir * (push ? -2 : 1.5)); go(S, u, p.x, p.z, 2.5); return; }
    const ft = laneT(lane, f.x, f.z), back = u.range > 3 ? 3.4 : 1.6; const p = laneP(lane, ft - dir * back); p.z += (u.idx % 5 % 3 - 1) * 1.3 * dir;
    if (dist(u, p) > 13 && Math.abs(myT - ft) > 9) { go(S, u, p.x, p.z, 2); return; }
    // 推塔
    if (ew && dist(f, ew) < ew.range + 0.5) { const n = S.units.filter((m) => m.alive && m.kind === 'minion' && m.team === team && dist(m, ew) < ew.range).length; const lh = lastHit(S, u, u.range + 1.5); if (lh && !push) { S.attack(u, lh); return; } if (n >= 2 && ew.target !== u || (push && n >= 1 && hpr(u) > 0.55 && ew.hp < ew.S.hp * 0.25)) { const cr = S.foes(team, ew.x, ew.z, 7, { creep: true, nomon: true, vis: true }); if (cr.length > 2 && wave(S, u, cr[0])) return; S.attack(u, ew); return; } if (dist(u, ew) < ew.range + 1.2) { const q = laneP(lane, laneT(lane, ew.x, ew.z) - dir * (ew.range + 2.5)); go(S, u, q.x, q.z, 1); return; } }
    const lh = lastHit(S, u, u.range + 2.4); if (lh && (u.diff > 0 || S.rand() < 0.5) && !(towerThreat(S, u, lh.x, lh.z, -1) && !tanked(S, u, towerThreat(S, u, lh.x, lh.z, -1)))) { S.attack(u, lh); return; }
    const L = S.foes(team, f.x, f.z, 8, { vis: true, creep: true, nomon: true }); if (L.length) { const t = L.sort((a, b) => dist(a, u) - dist(b, u))[0]; if (wave(S, u, t)) return; const mineN = S.units.filter((m) => m.alive && m.kind === 'minion' && m.team === team && dist(m, f) < 7).length; if (push || u.lv >= 5 || mineN < L.length || t.hp > t.S.hp * 0.55) { S.attack(u, t); return; } }
    if (u.target && u.target.kind === 'minion' && u.target.alive) return; go(S, u, p.x, p.z, 1.2);
  }

  function campsFor(S, u) { return S.camps.filter((c) => !c.epic && c.unit && c.unit.alive && (c.type === 'drift' ? true : (c.side === u.team || (S.time > 200 && u.lv >= 7)))); }
  function jungle(S, u, foes) {
    const A = u.ai, team = u.team; if (S.time < M.CFG.campFirst) { const c = S.camps.find((c) => c.side === team && c.type === 'cinnabar'); go(S, u, c.x + 1.5, c.z + (team ? 2 : -2), 1.5); return; }
    // 抓人：敌人越线且血量不满
    if (u.lv >= 4 && hpr(u) > 0.6 && (A.gankT || 0) < S.time) { let best = null, bs = 0; for (const h of S.heroes) { if (h.team === team || !h.alive || !h.vis[team] || h.lane === 'jg') continue; const d = dist(h, u); if (d > 34) continue; const tw = towerThreat(S, u, h.x, h.z, 1); if (tw) continue; const over = (team ? -1 : 1) * -h.x; const ally = S.heroes.some((q) => q.team === team && q !== u && q.alive && dist(q, h) < 9); const s = (1 - hpr(h)) * 3 + over / 22 + (ally ? 0.9 : 0) - d / 24 + (h.range > 3 ? 0.4 : 0); if (s > bs) { bs = s; best = h; } } if (best && bs > 0.9) { A.gank = best; A.gankU = S.time + 11; } A.gankT = S.time + 3; }
    if (A.gank) { const g = A.gank; if (!g.alive || S.time > A.gankU || !g.vis[team] || towerThreat(S, u, g.x, g.z, 0)) { A.gank = null; A.gankT = S.time + 12; } else { if (dist(u, g) < 8) { if (!trySkills(S, u, g, { foes: [g], commit: true, kill: hpr(g) < 0.5, allIn: true })) S.attack(u, g); } else go(S, u, g.x, g.z); return; } }
    let c = A.camp; if (!c || !c.unit || !c.unit.alive || c.unit.hp <= 0) { c = campsFor(S, u).map((c) => ({ c, s: dist(u, c) - (M.MONSTER[c.type].buff ? 12 : 0) + (c.type === 'drift' ? 8 : 0) + (c.side !== undefined && c.side !== team ? 26 : 0) })).sort((a, b) => a.s - b.s)[0]; c = A.camp = c && c.s < 60 ? c.c : null; }
    if (!c) { laneWork(S, u, laneOf(u), false); return; } const m = c.unit; if (dist(u, m) > 6.5) { go(S, u, m.x, m.z); return; } if (!m.vis[team]) { go(S, u, m.x, m.z); return; }
    if (u.spell === 'smite' && u.cd[3] <= 0 && m.hp > 500 && M.MONSTER[m.type].big) S.castSpell(u, 3); if (!trySkills(S, u, m, { foes: [], creep: true })) S.attack(u, m);
  }
  function support(S, u) { const team = u.team; const L = S.heroes.filter((h) => h.team === team && h !== u && h.alive && !h.home); let m = L.find((h) => h.lane === 'adc'); if (S.time > 240 && L.length) { const hot = L.filter((h) => h.cmbT < 2 && h.combatT > S.time - 3).sort((a, b) => dist(a, u) - dist(b, u))[0]; if (hot && dist(hot, u) < 40) m = hot; } if (!m) { laneWork(S, u, laneOf(u), false); return; } const dir = team ? -1 : 1; const off = u.D.role === 'tank' ? 1.8 : -1.6; if (dist(u, m) > 5) { go(S, u, m.x + dir * off, m.z + 1, 1.5); return; } const t = S.foes(team, u.x, u.z, S.atkRange(u) + 1, { vis: true, nomon: true }).filter((q) => q.hp > q.S.hp * 0.5 && !towerThreat(S, u, q.x, q.z, 0))[0]; if (t && (t.kind === 'hero' || S.time > 60)) { S.attack(u, t); return; } go(S, u, m.x + dir * off, m.z + 1, 1.5); }
})(typeof window !== 'undefined' ? window : globalThis);
