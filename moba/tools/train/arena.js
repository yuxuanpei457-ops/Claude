// 两个版本的电脑英雄对打，看谁更强：
//   node tools/train/arena.js 甲目录 乙目录 [局数 32] [从第几组开始 0] [难度 2] [输出.json]
// 目录里放 ai.js、fight.js、plan.js，可以再放一个 weights.json 覆盖部分参数。每组阵容打两局，两边互换红蓝，抵消阵容和先手的影响。
const fs = require('fs'), vm = require('vm'), path = require('path');
const JS = path.join(__dirname, '../../js/');
for (const f of ['map', 'data', 'heroes', 'sim']) require(JS + f + '.js');
const M = globalThis.M, A = ['tieyun', 'caiyue', 'yanqiu', 'yuanfei', 'taoyuan'], B = ['zuichuan', 'xiuli', 'dengye', 'yantang', 'lingshuang'];

// 把一份电脑英雄的代码读成独立的一套，互不影响
function load(dir, w) {
  const keep = M.AI; for (const f of ['ai', 'fight', 'plan']) { const p = path.join(dir, f + '.js'); if (fs.existsSync(p)) vm.runInThisContext(fs.readFileSync(p, 'utf8'), { filename: p }); }
  const ai = M.AI; M.AI = keep; const j = path.join(dir, 'weights.json'); if (ai.tune) { if (fs.existsSync(j)) ai.tune(JSON.parse(fs.readFileSync(j, 'utf8'))); if (w) ai.tune(w); } return ai;
}
// 对局里按队伍分派给各自的版本
M.AI = { think: (S, u, dt) => S.ais[u.team].think(S, u, dt), brain: (S, t) => S.ais[t].brain(S, t), shop: (S, u) => S.ais[u.team].shop(S, u), levels: (S, u) => S.ais[u.team].levels(S, u), onCast: (S, u, i, t) => S.ais[t].onCast && S.ais[t].onCast(S, u, i, t) };

function lineup(g, diff) { const pick = (r, k) => ((g >> r & 1) ^ k ? B[r] : A[r]); return [0, 1].flatMap((t) => [0, 1, 2, 3, 4].map((r) => ({ id: pick(r, t), team: t, diff }))); }
// 打一局。side：甲方在哪边。返回从甲方看的结果
function play(a, b, g, side, diff, o = {}) {
  const S = new M.Sim({ seed: o.seed || 1000 + g, heroes: lineup(g, diff) }); S.ais = side ? [b, a] : [a, b]; const lead = [], sg = side ? -1 : 1; let next = 300; if (o.on) o.on(S);
  while (!S.over && S.time < (o.max || 2400)) { S.step(); if (o.tick) o.tick(S); S.events.length = 0; if (S.time >= next) { lead.push(Math.round(sg * S.heroes.reduce((s, h) => s + (h.team ? -h.tgold : h.tgold), 0))); next += 300; } }
  const T = S.team, me = side, H = S.heroes.map((h) => ({ id: h.id, a: h.team === me ? 1 : 0, k: h.k, d: h.d, as: h.a, cs: h.cs, g: Math.round(h.tgold), dmg: Math.round(h.dHero), tw: Math.round(h.dTower) }));
  return { g, side, min: +(S.time / 60).toFixed(1), win: S.over ? (S.over.win === me ? 1 : 0) : 0.5, lead, kills: [T[me].kills, T[1 - me].kills], towers: [T[me].towers, T[1 - me].towers], epic: [T[me].carp + T[me].kiln, T[1 - me].carp + T[1 - me].kiln], H };
}
// 汇总：胜率、经济差、击杀和推塔
function sum(L) {
  const n = L.length, avg = (f) => L.reduce((s, r) => s + f(r), 0) / n, w = avg((r) => r.win), at = (i) => { const q = L.filter((r) => r.lead[i] !== undefined).map((r) => r.lead[i]); if (!q.length) return '-'; const m = q.reduce((s, v) => s + v, 0) / q.length, sd = Math.sqrt(q.reduce((s, v) => s + (v - m) ** 2, 0) / Math.max(1, q.length - 1)); return `${m >= 0 ? '+' : ''}${m.toFixed(0)}（${(m / (sd / Math.sqrt(q.length) || 1)).toFixed(1)}σ）`; };
  return `${n} 局 甲方胜率 ${(w * 100).toFixed(1)}% ±${(Math.sqrt(w * (1 - w) / n) * 100).toFixed(1)}  经济差 5分 ${at(0)} 10分 ${at(1)} 15分 ${at(2)}  击杀 ${avg((r) => r.kills[0]).toFixed(1)}:${avg((r) => r.kills[1]).toFixed(1)}  推塔 ${avg((r) => r.towers[0]).toFixed(1)}:${avg((r) => r.towers[1]).toFixed(1)}  大野 ${avg((r) => r.epic[0]).toFixed(1)}:${avg((r) => r.epic[1]).toFixed(1)}  平均 ${avg((r) => r.min).toFixed(1)} 分钟`;
}
module.exports = { M, load, play, sum, lineup };
if (require.main === module) {
  const [, , da, db, n = 32, from = 0, diff = 2, out] = process.argv, a = load(da), b = load(db), L = [];
  for (let i = 0; i < +n; i++) { const g = +from + (i >> 1), t = Date.now(), r = play(a, b, g, i & 1, +diff); L.push(r); console.log(`第 ${g} 组 甲方在${r.side ? '红' : '蓝'} ${r.win === 1 ? '胜' : r.win ? '平' : '负'} ${r.min} 分钟 经济差 ${r.lead.join('/')} 击杀 ${r.kills.join(':')} 塔 ${r.towers.join(':')} 用时 ${((Date.now() - t) / 1000).toFixed(1)} 秒`); if (out) fs.writeFileSync(out, JSON.stringify(L)); }
  console.log(sum(L));
}
