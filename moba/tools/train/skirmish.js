// 小规模遭遇战：随机人数、英雄、等级、装备、血量，放在一起打一架。用来校准“打不打得过”的估计，也用来比较两版的团战水平。
//   node tools/train/skirmish.js data  目录 场数 种子 输出.json      两边都死战到底，记录每人的数据和胜负
//   node tools/train/skirmish.js duel  甲目录 乙目录 场数 种子       同一阵容互换立场各打一次，看谁换得更赚
const fs = require('fs'), { M, load } = require('./arena.js'), H = Object.keys(M.HEROES);
function setup(seed, o = {}) {
  const r = M.rng(seed), ri = (a, b) => a + Math.floor(r() * (b - a + 1)), na = o.even ? ri(1, 5) : ri(1, 5), nb = o.even ? na : Math.max(1, Math.min(5, na + ri(-1, 1))), lv = ri(3, 15), team = (n) => { const L = H.slice(); const out = []; for (let i = 0; i < n; i++) out.push(L.splice(Math.floor(r() * L.length), 1)[0]); return out; }, A = team(na), B = team(nb);
  const full = (ids, k) => ids.map((id) => ({ id, team: k, diff: o.diff === undefined ? 2 : o.diff })), pad = (ids, k) => { const L = full(ids, k); while (L.length < 5) L.push({ id: H[L.length], team: k, diff: 0 }); return L; };
  const spots = [[0, 0], [-6.8, 14], [6.8, -14], [-20, 0], [20, 0], [0, 28], [0, -28]], sp = spots[ri(0, spots.length - 1)], per = {}; const mk = (n) => Array.from({ length: n }, () => ({ lv: Math.max(1, Math.min(15, lv + ri(-1, 1))), g: 0.85 + r() * 0.35, hp: r() < 0.5 ? 1 : 0.45 + r() * 0.55, ult: r() < 0.7, cd: [r(), r()], dx: r(), dz: r() })); per.A = mk(na); per.B = mk(nb); const gap = 8 + r() * 4, ang = r() * 6.28;
  return { A, B, per, sp, gap, ang, seed, pad };
}
function fight(c, aiA, aiB, swap, o = {}) { // swap：甲方站到另一队去，抵消红蓝和出手先后的影响
  const L0 = swap ? c.B : c.A, L1 = swap ? c.A : c.B, P0 = swap ? c.per.B : c.per.A, P1 = swap ? c.per.A : c.per.B; const S = new M.Sim({ seed: c.seed, heroes: [...c.pad(L0, 0), ...c.pad(L1, 1)] }); S.nextWave = 1e9; for (const k of S.camps) k.next = 1e9; S.ais = [swap ? aiB : aiA, swap ? aiA : aiB]; S.time = 300; S.meet = c.sp;
  S.heroes.forEach((h, i) => { const k = i % 5, P = h.team ? P1 : P0, on = k < (h.team ? L1 : L0).length; if (!on) { h.alive = false; h.respawn = 1e9; h.x = h.px = h.team ? 79 : -79; return; } const p = P[k]; while (h.lv < p.lv) S.giveXp(h, M.CFG.xpNeed[h.lv]); M.AI.levels(S, h); S.gain(h, (h.lv * 520 + h.lv * h.lv * 12) * p.g * (h.lane === 'sup' ? 0.8 : 1)); for (let q = 0; q < 14; q++) { const n = S.nextBuy(h); if (!n || !n.ok || !S.buy(h, n.id)) break; } h.gold = 0; h.hp = h.S.hp * p.hp; h.mp = h.S.mp; h.cd = [p.cd[0] < 0.75 ? 0 : p.cd[0] * 5, p.cd[1] < 0.7 ? 0 : p.cd[1] * 8, p.ult ? 0 : 60, 0, 60]; h.home = false;
    const s = (h.team ? 1 : -1) * (swap ? -1 : 1), x = c.sp[0] + Math.cos(c.ang) * s * c.gap / 2 + (p.dx - 0.5) * 5, z = c.sp[1] + Math.sin(c.ang) * s * c.gap / 2 + (p.dz - 0.5) * 5, q = M.map.resolve({ x, z }, h.r); h.x = h.px = q.x; h.z = h.pz = q.z; }); S.vision(); if (o.start) o.start(S);
  const n0 = S.heroes.filter((h) => h.alive).length, T0 = S.time; let quiet = 0; while (S.time < T0 + 40) { S.step(); S.events.length = 0; const a = S.heroes.filter((h) => h.alive && h.team === 0), b = S.heroes.filter((h) => h.alive && h.team === 1); if (!a.length || !b.length) break; if (o.tick) o.tick(S); if (S.heroes.some((h) => h.alive && S.time - (h.combatT || 0) < 3)) quiet = 0; else if ((quiet += S.dt) > 7) break; }
  const val = (t) => S.heroes.filter((h) => h.team === t && h.k + h.d + h.dTaken + h.dHero > -1).reduce((s, h) => s + h.d + (h.alive ? (1 - h.hp / h.S.hp) * 0.3 : 0), 0); const me = swap ? 1 : 0, dead = (t) => S.heroes.filter((h) => h.team === t).reduce((s, h) => s + h.d, 0); return { diff: val(1 - me) - val(me), dead: [dead(me), dead(1 - me)], t: S.time - T0, S };
}
// 遭遇战里没有兵线和塔要管，大局换成“往打架的地方走”
function local(ai) { ai.act = (S, u) => ai.go(S, u, S.meet[0], S.meet[1], 3); return ai; }
module.exports = { setup, fight, local };
if (require.main === module) {
  const [, , mode, ...a] = process.argv;
  if (mode === 'data') { const ai = local(load(a[0])), n = +a[1], s0 = +a[2] || 1, out = []; if (ai.tune) ai.tune({ go: -9, stay: -9, leave: -9, low: -9 }); for (let i = 0; i < n; i++) { const c = setup(s0 * 100000 + i); let snap; const r = fight(c, ai, ai, 0, { start: (S) => { snap = [0, 1].map((t) => S.heroes.filter((h) => h.alive && h.team === t).map((h) => ai.parts(S, h))); } }); out.push({ snap, y: r.diff, dead: r.dead }); if (i % 500 === 499) { fs.writeFileSync(a[3], JSON.stringify(out)); console.log(i + 1); } } fs.writeFileSync(a[3], JSON.stringify(out)); }
  if (mode === 'duel') { const A = local(load(a[0])), B = local(load(a[1])), n = +a[2], s0 = +a[3] || 1; let w = 0, s = 0, s2 = 0, k = [0, 0]; for (let i = 0; i < n; i++) { const c = setup(s0 * 100000 + i, { even: true }); let d = 0; for (const q of [0, 1]) { const r = fight(c, A, B, q); d += r.diff; k[0] += r.dead[1]; k[1] += r.dead[0]; } w += d > 0 ? 1 : d < 0 ? 0 : 0.5; s += d; s2 += d * d; } const m = s / n, se = Math.sqrt((s2 / n - m * m) / n); console.log(`${n} 组遭遇战 甲方占优 ${(w / n * 100).toFixed(1)}%  每组净赚 ${m.toFixed(3)} ±${se.toFixed(3)}（${(m / se).toFixed(1)}σ）  击杀 ${k[0]}:${k[1]}`); }
}
