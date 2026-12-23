// 进化训练：在现有参数周围撒一圈变化，让它们和现在的版本对打，往赢得多的方向挪一步，一代一代往前走。
//   node tools/train/evolve.js skirmish 目录 输出目录 代数 [每代几对 8] [每个试几场 120]     练团战走位和放技能
//   node tools/train/evolve.js game     目录 输出目录 代数 [每代几对 6] [每个试几局 8]       练整局的取舍
// 每代把结果写进 输出目录/weights.json，随时可以停下来用。
const fs = require('fs'), path = require('path'), os = require('os'), { fork } = require('child_process');
const SK = ['go', 'stay', 'leave', 'low', 'vd', 'vk', 'vc', 'vs', 'juke', 'th', 'thm', 'thp', 'thU', 'gap', 'risk', 'fear', 'fearC', 'fearF', 'gain', 'pull', 'dodge', 'side', 'keep'];
if (process.send) { // 干活的进程
  const { load, play } = require('./arena.js'), { setup, fight, local } = require('./skirmish.js'); let A, B, mode;
  process.on('message', (m) => {
    if (m.init) { mode = m.mode; A = load(m.dir); B = load(m.dir); if (m.base) { A.tune(m.base); B.tune(m.base); } if (mode === 'skirmish') { local(A); local(B); } return; }
    A.tune(m.w); if (m.b) B.tune(m.b); let s = 0; for (const k of m.seeds) { if (mode === 'skirmish') { const c = setup(k, { even: true }); s += (fight(c, A, B, 0).diff + fight(c, A, B, 1).diff) / 2 / c.A.length; } else { const r = play(A, B, k >> 1, k & 1, 2, { seed: 5000 + k }); s += r.win * 2 - 1 + 0.5 * Math.tanh((r.lead[1] || 0) / 5000) + 0.25 * Math.tanh((r.lead[0] || 0) / 1500); } } process.send({ id: m.id, s, n: m.seeds.length });
  });
} else {
  const [, , mode, dir, out, gens = 20, pairs = mode === 'game' ? 6 : 8, each = mode === 'game' ? 8 : 120, seed0 = 1] = process.argv; fs.mkdirSync(out, { recursive: true }); const { M, load } = require('./arena.js'), ai = load(dir), P = {}, wf = path.join(out, 'weights.json'), prev = fs.existsSync(wf) ? JSON.parse(fs.readFileSync(wf, 'utf8')) : null; if (prev) ai.tune(prev);
  const names = mode === 'game' ? Object.keys(ai.W.P).map((k) => 'P.' + k).concat(['go', 'stay', 'leave', 'low']) : SK, get = (n) => (n.startsWith('P.') ? ai.W.P[n.slice(2)] : ai.W[n]); let th = names.map(() => 0); const base = names.map(get), rnd = M.rng(+seed0 * 7919 + Date.now() % 1000), g = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(6.2831853 * rnd());
  const make = (t) => { const w = {}; names.forEach((n, i) => { const v = +(base[i] * Math.exp(t[i])).toFixed(4); if (n.startsWith('P.')) (w.P = w.P || {})[n.slice(2)] = v; else w[n] = v; }); return w; };
  const N = Math.max(1, +process.env.CPU || os.cpus().length - 1), W = Array.from({ length: N }, () => { const w = fork(__filename, [], { stdio: 'inherit' }); w.send({ init: 1, mode, dir, base: prev }); return w; }); const sig = mode === 'game' ? 0.16 : 0.18, lr = mode === 'game' ? 0.5 : 0.6; let vel = th.map(() => 0);
  const run = (jobs) => new Promise((done) => { const res = {}; let left = jobs.length, q = jobs.slice(); const next = (w) => { const j = q.shift(); if (j) w.send(j); }; for (const w of W) { w.removeAllListeners('message'); w.on('message', (m) => { const r = (res[m.id] = res[m.id] || { s: 0, n: 0 }); r.s += m.s; r.n += m.n; if (!--left) done(res); else next(w); }); next(w); } });
  (async () => {
    for (let gen = 1; gen <= +gens; gen++) {
      const t0 = Date.now(), eps = Array.from({ length: +pairs }, () => names.map(g)), seeds = Array.from({ length: +each }, (_, i) => gen * 1000 * (mode === 'game' ? 1 : 10) + i + +seed0 * 1e6), chunk = mode === 'game' ? 2 : 30, cur = make(th), jobs = []; eps.forEach((e, k) => { for (const sg of [1, -1]) { const w = make(th.map((v, i) => v + sg * sig * e[i])); for (let i = 0; i < seeds.length; i += chunk) jobs.push({ id: k + (sg > 0 ? '+' : '-'), w, b: cur, seeds: seeds.slice(i, i + chunk) }); } });
      const r = await run(jobs), f = eps.map((e, k) => (r[k + '+'].s / r[k + '+'].n - r[k + '-'].s / r[k + '-'].n)), sd = Math.sqrt(f.reduce((a, v) => a + v * v, 0) / f.length) || 1; const gr = names.map((_, i) => eps.reduce((a, e, k) => a + e[i] * f[k] / sd, 0) / eps.length); vel = vel.map((v, i) => 0.7 * v + 0.3 * gr[i]); th = th.map((v, i) => Math.max(-1.6, Math.min(1.6, v + lr * sig * vel[i] * 1.6)));
      fs.writeFileSync(wf, JSON.stringify(Object.assign({}, prev, make(th), prev && prev.P ? { P: Object.assign({}, prev.P, make(th).P) } : {}), null, 1)); const top = names.map((n, i) => [n, th[i]]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 7).map(([n, v]) => n + ' ×' + Math.exp(v).toFixed(2)).join(' '); console.log(`第 ${gen} 代 ${((Date.now() - t0) / 1000).toFixed(0)} 秒 差异 ${sd.toFixed(3)} 平均 ${(Object.values(r).reduce((a, q) => a + q.s, 0) / Object.values(r).reduce((a, q) => a + q.n, 0)).toFixed(3)}  ${top}`);
    } for (const w of W) w.kill(); console.log('== 完成');
  })();
}
