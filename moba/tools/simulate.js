// 无画面跑完整对局，用来查错和看平衡：node tools/simulate.js [局数] [难度]
for (const f of ['map', 'data', 'heroes', 'sim', 'ai', 'fight', 'plan']) require(`../js/${f}.js`);
const M = globalThis.M, N = +process.argv[2] || 6, diff = process.argv[3] === undefined ? 1 : +process.argv[3];
const A = ['tieyun', 'caiyue', 'yanqiu', 'yuanfei', 'taoyuan'], B = ['zuichuan', 'xiuli', 'dengye', 'yantang', 'lingshuang'];
const OFF = (+process.argv[5] || 0) * N, agg = {}; const wins = [0, 0]; let tot = 0; const evs = {}, used = {};
for (let g = 0; g < N; g++) {
  const pick = (r, k) => (((g + OFF) >> r) & 1) ^ k ? B[r] : A[r]; // 32 局轮完所有搭配
  const heroes = [0, 1].flatMap((t) => [0, 1, 2, 3, 4].map((r) => ({ id: pick(r, t), team: t, diff })));
  const S = new M.Sim({ seed: 100 + g + OFF, heroes }); const t0 = Date.now();
  while (!S.over && S.time < 2400) { S.step(); for (const e of S.events) { evs[e.ev] = (evs[e.ev] || 0) + 1; if (e.ev === "cast") { const k = e.u.id + e.i; used[k] = (used[k] || 0) + 1; } } S.events.length = 0; for (const u of S.units) if (!(u.x === u.x) || !(u.hp === u.hp)) throw new Error('NaN ' + u.kind + ' ' + (u.id || u.type) + ' t=' + S.time); }
  wins[S.over ? S.over.win : 0]++; tot += S.time;
  console.log(`#${g} ${(S.time / 60).toFixed(1)}min win=${S.over && S.over.win} kills ${S.team[0].kills}:${S.team[1].kills} towers ${S.team[0].towers}:${S.team[1].towers} carp ${S.team[0].carp}:${S.team[1].carp} kiln ${S.team[0].kiln}:${S.team[1].kiln} units ${S.units.length} ${Date.now() - t0}ms`);
  for (const h of S.heroes) { const a = (agg[h.id] = agg[h.id] || { n: 0, w: 0, k: 0, d: 0, a: 0, cs: 0, g: 0, lv: 0, dmg: 0, tk: 0, tw: 0, it: 0 }); a.n++; a.w += S.over && S.over.win === h.team ? 1 : 0; a.k += h.k; a.d += h.d; a.a += h.a; a.cs += h.cs; a.g += h.tgold / S.time * 60; a.lv += h.lv; a.dmg += h.dHero / S.time * 60; a.tk += h.dTaken / S.time * 60; a.tw += h.dTower; a.it += h.items.length; }
}
console.log('wins', wins, 'avg', (tot / N / 60).toFixed(1), 'min');
console.table(Object.fromEntries(Object.entries(agg).map(([k, a]) => [k, { win: (a.w / a.n * 100 | 0) + '%', kda: [a.k, a.d, a.a].map((v) => (v / a.n).toFixed(1)).join('/'), cs: a.cs / a.n | 0, gpm: a.g / a.n | 0, lv: (a.lv / a.n).toFixed(1), dpm: a.dmg / a.n | 0, tpm: a.tk / a.n | 0, tower: a.tw / a.n | 0, items: (a.it / a.n).toFixed(1), casts: [0, 1, 2].map((i) => ((used[k + i] || 0) / a.n) | 0).join('/') }])));
if (process.argv[4]) console.log(evs);
