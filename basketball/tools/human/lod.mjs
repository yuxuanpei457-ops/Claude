// Lighter versions of the players: for every part of every person three shorter lists of triangles over the same corner points (read by humLighter in human.js).
// 1: nowhere more than 1.6 mm from the full model, 3: 3.5 mm, 2: 6.5 mm (numbered in the order in which they came to be).
// What a triangle may lose is measured in several postures of the game at once, so that elbows, knees and shoulders keep what they need for bending.
//   node lod.mjs <address of the game> <folder of the npm package meshoptimizer (MIT)> <file to write, assets/human/lod_NN.json: a new name each time, see humLoad>
// Run it again whenever a character file has been built anew: a list whose checksum does not fit its model is ignored by the game. KEEP=<the file in use> leaves lists 1 and 2 as they are there and makes only list 3.
// ONLY=<names, with commas> makes the lists of these people alone: assets/human/lod_new_N.json (the players of graft/graft.py) is made with ONLY=jokic,lebron,durant.
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
const require = createRequire(import.meta.url), { chromium } = require('playwright'), [,, url = 'http://localhost:8765/', pkg, out = 'lod.json'] = process.argv;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.on('pageerror', e => console.log('ERR', e.message)); await page.route(/fonts\.(googleapis|gstatic)/, r => r.abort()); await page.addInitScript(() => { window.requestAnimationFrame = () => 1; });
await page.goto(url + 'index.html?auto=1'); await page.waitForFunction(() => peopleReady(), null, { timeout: 90000, polling: 100 });
for (const [file, name] of [['meshopt_simplifier.js', 'MeshoptSimplifier'], ['meshopt_encoder.js', 'MeshoptEncoder']])
  await page.addScriptTag({ type: 'module', content: fs.readFileSync(path.join(pkg, file), 'utf8').replace(/^export .*$/m, '') + `\n${name}.ready.then(()=>window.${name}=${name});` });
await page.waitForFunction(() => window.MeshoptSimplifier && window.MeshoptEncoder, null, { timeout: 20000, polling: 100 });
const r = await page.evaluate(({ head, KEEP, MID, ONLY }) => {
  goFull = () => {}; audioInit = () => {}; audioResume = () => {}; let sd = 9; Math.random = () => { sd = (sd * 1103515245 + 12345) & 0x7fffffff; return sd / 0x7fffffff; }; start('full'); game.auto = true;
  // postures out of a minute of play: again and again the one that differs most from those already chosen
  const pool = []; for (let i = 0; i < 120 * 60; i++) { snapPrev(); update(1 / 120); if (i % 2) { interp(1); updateCamera(1 / 60); syncScene(1 / 60); } if (i % 24 === 0) for (const p of game.players) pool.push({ q: p.rig.q66.map(q => q.clone().premultiply(p.rig.q66[0].clone().invert())), m: p.rig.sk.boneMatrices.slice(), h: p.h }); }
  const far = (a, b) => { let s = 0; for (const i of [3, 12, 14, 34, 36, 54, 56, 60, 62]) { const d = Math.abs(a.q[i].dot(b.q[i])); s += 1 - d * d; } return s; }, pick = [pool[0]];
  while (pick.length < 6) { let best = null, bd = -1; for (const c of pool) { let d = 1e9; for (const k of pick) d = Math.min(d, far(c, k)); if (d > bd) { bd = d; best = c; } } pick.push(best); }
  pick.shift(); const out = {}, sum = {}, log = [], H = 2, HEAD = head;   // a person of 2 m, lengths in metres
  const order = I => { const o = Uint32Array.from(I), [map] = MeshoptEncoder.reorderMesh(o, true, false), back = new Uint32Array(o.length ? Math.max(...o) + 1 : 0); for (let i = 0; i < map.length; i++) if (map[i] < back.length) back[map[i]] = i; return Array.from(o, i => back[i]); };   // neighbours one after the other: the chip works out a shared corner once
  for (const key in HUM.ch) { if (ONLY && !ONLY.includes(key)) continue; const C = HUM.ch[key];
    for (const n in C.geo) { if (n === 'strips') continue; const g = C.geo[n], A = g.attributes, N = A.position.count, P = A.position.array; let I = Uint32Array.from(g.index.array); const p0 = Float32Array.from(P, v => v * H), cols = [], W = [], add = (f, k, w) => { cols.push([f, k]); for (let i = 0; i < k; i++) W.push(w); };
      for (const ps of pick) { const v = new Float32Array(N * 3), M = ps.m, J = A.skinIndex.array, V = A.skinWeight.array, full = V instanceof Uint16Array ? 65535 : 255, s = H / ps.h;
        for (let i = 0; i < N; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; let a = 0, b = 0, c = 0; for (let k = 0; k < 4; k++) { const w = V[i * 4 + k] / full, o = J[i * 4 + k] * 16; if (!w) continue; a += w * (M[o] * x + M[o + 4] * y + M[o + 8] * z + M[o + 12]); b += w * (M[o + 1] * x + M[o + 5] * y + M[o + 9] * z + M[o + 13]); c += w * (M[o + 2] * x + M[o + 6] * y + M[o + 10] * z + M[o + 14]); } v[i * 3] = a * s; v[i * 3 + 1] = b * s; v[i * 3 + 2] = c * s; }
        add(i => [v[i * 3], v[i * 3 + 1], v[i * 3 + 2]], 3, .42); }
      const hd = n === 'body' ? Float32Array.from({ length: N }, (_, i) => 1 + (HEAD - 1) * Math.max(0, Math.min(1, (P[i * 3 + 1] - .845) / .02))) : null, q = i => hd ? hd[i] : 1;   // a face must keep its shading: a long triangle from under the jaw to the cheek draws a black wedge on it
      add(i => [A.normal.getX(i) / 127 * q(i), A.normal.getY(i) / 127 * q(i), A.normal.getZ(i) / 127 * q(i)], 3, n === 'hair' ? .004 : .010);
      if (A.uv && n !== 'gear') { const u = A.uv.array, m = u instanceof Uint16Array ? 65535 : 1, f = i => (1 + (q(i) - 1) / (HEAD - 1) * 3) / m; add(i => [u[i * 2] * f(i), u[i * 2 + 1] * f(i)], 2, n === 'star' ? 1 : .5); }
      if (A.aKit) { const a = A.aKit.array; add(i => [0, 1].map(k => a[i * 4 + k] / 65535), 2, 1.2); add(i => [2, 3].map(k => a[i * 4 + k] / 65535), 2, .35); }   // the first two draw the trimmings: they must not run in zigzags
      if (A.aCol) { const a = A.aCol.array; add(i => [0, 1, 2, 3].map(k => a[i * 4 + k] / 255 * q(i)), 4, .03); }
      if (A.aAO) { const a = A.aAO.array; add(i => [a[i] / 255 * q(i)], 1, .008); }
      const K = W.length, at = new Float32Array(N * K), fine = ['star', 'face', 'eyes'].includes(n) ? .7 : 1; for (let i = 0; i < N; i++) { let o = i * K; for (const [f] of cols) for (const x of f(i)) at[o++] = x; }
      let keep = null, strap = null; if (A.aKit) { const a = A.aKit.array, d = (i, k) => a[i * 4 + k] / 65535 * .25; keep = new Uint8Array(N); strap = new Uint8Array(N); for (let i = 0; i < N; i++) { const y = P[i * 3 + 1]; keep[i] = y > .70 && d(i, 0) < .026 || y > .49 && y < .57 && d(i, 1) < .062 ? 1 : 0; strap[i] = y > .785 && d(i, 0) < .026 ? 1 : 0; } }   // shoulder straps and the top of the side stripes: as they are, or their fine lines break
      let held = null; const G = C.geo.gear && C.geo.gear.attributes.position; if (G && ['gear', 'hair', 'body'].includes(n)) { const bd = []; for (let i = 0; i < G.count; i++) if (G.getY(i) > .87) bd.push([G.getX(i), G.getY(i), G.getZ(i)]);   // a headband keeps its shape, and so do the hair and the forehead under it: a long triangle would cut through the cloth
        if (bd.length) { held = new Uint8Array(N); for (let i = 0; i < N; i++) if (P[i * 3 + 1] > .86) { let d = 1, at = 0; for (let k = 0; k < bd.length; k++) { const b = bd[k], e = Math.hypot(b[0] - P[i * 3], b[1] - P[i * 3 + 1], b[2] - P[i * 3 + 2]); if (e < d) { d = e; at = k; } } const row = Math.floor(at / 73), solid = A.aFur && A.aFur.getW(i) > .5;
            held[i] = n === 'gear' || d < .0055 && !solid ? 1 : 0; if (n === 'hair' && d < .0055 && row > 1 && row < 7 && !solid) held[i] = 2; }   // 9 rows of 73 points, the outer two at each edge folded over
          if (bd.length !== 657) throw new Error('headband of ' + key + ': ' + bd.length + ' points'); if (n === 'hair') { const o = []; for (let i = 0; i < I.length; i += 3) if (!(held[I[i]] === 2 && held[I[i + 1]] === 2 && held[I[i + 2]] === 2)) o.push(I[i], I[i + 1], I[i + 2]); I = Uint32Array.from(o); for (let i = 0; i < N; i++) held[i] = held[i] ? 1 : 0; } } }   // hair right under the band is never seen
      sum[key + '_' + n] = C.sum[n]; let last = I, first = null; const had = KEEP && g.lod; for (const [l, err, flags] of [[1, .0016, ['ErrorAbsolute']], n === 'star' ? [2, .0032, ['ErrorAbsolute']] : [2, .0065, ['ErrorAbsolute', 'Prune', 'Permissive']], [3, n === 'star' ? Math.min(MID, .0024) : MID, n === 'star' ? ['ErrorAbsolute'] : ['ErrorAbsolute', 'Prune', 'Permissive']]]) { if (had && l < 3) { const ix = Uint32Array.from(g.lod[l].index.array); if (l === 1) first = ix; out[key + '_' + n + '_' + l] = Array.from(ix); continue; }
        const [ix, e] = MeshoptSimplifier.simplifyWithAttributes(l === 3 ? first : last, p0, 3, at, K, W, held || [null, keep, null, strap][l], 0, err * fine, flags); last = ix; if (l === 1) first = ix; out[key + '_' + n + '_' + l] = order(ix); log.push(`${key} ${n} level ${l}: ${I.length / 3} -> ${ix.length / 3} triangles, ${(e * 1000).toFixed(2)} mm`); } } }
  return { out, sum, log };
}, { head: +(process.env.HEAD || 40), KEEP: !!process.env.KEEP, ONLY: process.env.ONLY ? process.env.ONLY.split(',') : null, MID: +(process.env.MID || .0035) });
await browser.close(); console.log(r.log.join('\n'));
// A list in few bytes (read by humTris in human.js): one for every triangle, more for a corner that has not been used lately. Most triangles share an edge with one of the last fifteen (high half of the byte, 15: none),
// and their third corner is often one of the last fourteen new ones (low half; 14: the one after the last new one, 15: given as the distance from it). Gzipped, the lists take a third of what they do as plain numbers.
const tris = I => { const n = I.length / 3, A = new Uint8Array(n), D = [], E = [], V = []; let last = 0;
  const num = v => { let d = v - last; last = v; d = d < 0 ? -d * 2 - 1 : d * 2; while (d > 127) { D.push(d & 127 | 128); d >>= 7; } D.push(d); }, edge = (a, b) => { E.unshift([a, b]); if (E.length > 15) E.pop(); }, spot = v => { const k = V.indexOf(v); return k >= 0 && k < 14 ? k : v === last + 1 ? 14 : 15; };
  const put = (v, k) => { if (k === 15) num(v); else if (k === 14) last = v; if (k > 13) { V.unshift(v); if (V.length > 14) V.pop(); } };
  for (let t = 0; t < n; t++) { const T = [I[t * 3], I[t * 3 + 1], I[t * 3 + 2]]; let at = 99, r = 0; for (let k = 0; k < 3; k++) { const i = E.findIndex(e => e[0] === T[k] && e[1] === T[(k + 1) % 3]); if (i >= 0 && i < at) { at = i; r = k; } }
    const [a, b, c] = [T[r], T[(r + 1) % 3], T[(r + 2) % 3]]; if (at < 15) { const k = spot(c); A[t] = at << 4 | k; put(c, k); } else { const i = spot(a), h = D.length; A[t] = 15 << 4 | i; D.push(0); put(a, i); const j = spot(b); put(b, j); const k = spot(c); put(c, k); D[h] = j << 4 | k; edge(b, a); }
    edge(c, b); edge(a, c); }
  return Uint8Array.from([...A, ...D]); };
// the container of pack.py
if (process.env.KEEP) { const old = zlib.gunzipSync(Buffer.from(JSON.parse(fs.readFileSync(process.env.KEEP, 'utf8')).gz, 'base64')), n = old.readUInt32LE(0), h = JSON.parse(old.subarray(4, 4 + n).toString()); for (const k in r.sum) if (h.meta.sum[k] !== r.sum[k]) throw new Error(k + ' is not the model that file was made for'); for (const k in h.a) { const a = h.a[k], p = old.byteOffset + 4 + n + a.o; if (a.z || !/_[12]$/.test(k)) continue; r.out[k] = Array.from(new Uint16Array(old.buffer.slice(p, p + a.c * 2))); } }
const h = { meta: { levels: 3, sum: r.sum }, a: {} }, d = []; let o = 0, tri = 0;
for (const k in r.out) { const b = Buffer.from(tris(r.out[k])); h.a[k] = { t: 'Uint16', n: 1, o, c: r.out[k].length, z: 5, b: b.length }; d.push(b); o += b.length; tri += r.out[k].length / 3; }
let j = Buffer.from(JSON.stringify(h)); j = Buffer.concat([j, Buffer.alloc((4 - j.length % 4) % 4, 32)]); const len = Buffer.alloc(4); len.writeUInt32LE(j.length);
fs.writeFileSync(out, '{"gz":"' + zlib.gzipSync(Buffer.concat([len, j, ...d]), { level: 9 }).toString('base64') + '"}\n'); console.log(tri, 'triangles in all,', fs.statSync(out).size, 'bytes');
