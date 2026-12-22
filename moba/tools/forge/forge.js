// 界面素材锻造台：用代码画出形状，再按金、铁、玉、釉、火晶等材质打光，生成图标图集、边框和标志。
// 在 forge.html 里运行，由 build.js 驱动，把结果写进 ../../img/。游戏本身不加载这个文件。
(function (G) {
  const F = (G.F = {}), TAU = Math.PI * 2; const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), sm = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t;
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }, ctx = (c) => c.getContext('2d', { willReadFrequently: true });
  const hex = (s) => { if (s.length === 4) s = '#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3]; return [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255); }; const rgba = (c, a) => `rgba(${c.map((v) => Math.round(clamp(v) * 255)).join()},${a})`;
  const toHex = (c) => '#' + c.map((v) => Math.round(clamp(v) * 255).toString(16).padStart(2, '0')).join('');
  const lum = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11; const sat = (c, k, b = 1) => { const l = lum(c); return c.map((v) => clamp((l + (v - l) * k) * b, 0, 1.4)); };

  // —— 噪声 ——
  const P = new Uint8Array(512); { let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); const p = Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) P[i] = p[i & 255]; }
  const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const h = (a, b) => P[P[a & 255] + (b & 255)] / 255; return mix(mix(h(i, j), h(i + 1, j), f), mix(h(i, j + 1), h(i + 1, j + 1), f), g); };
  const fbm = (x, y, n = 5) => { let s = 0, a = 0.5; for (let i = 0; i < n; i++) { s += a * vn(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= 0.5; } return s; };

  // —— 距离场：每个像素到形状边缘的距离，用来做斜面 ——
  function edt(A, w, h) {
    const INF = 1e15, n = Math.max(w, h), f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1), R = new Float64Array(w * h); for (let i = 0; i < w * h; i++) R[i] = A[i] > 127 ? INF : 0;
    const one = (m) => { let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 1; q < m; q++) { let s; for (;;) { const r = v[k]; s = (f[q] - f[r] + q * q - r * r) / (2 * q - 2 * r); if (s <= z[k] && k > 0) k--; else break; } if (s <= z[k]) { v[k] = q; z[k + 1] = INF; } else { k++; v[k] = q; z[k] = s; z[k + 1] = INF; } } k = 0; for (let q = 0; q < m; q++) { while (z[k + 1] < q) k++; const r = v[k]; d[q] = f[r] + (q - r) * (q - r); } };
    for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = R[y * w + x]; one(h); for (let y = 0; y < h; y++) R[y * w + x] = d[y]; } for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) f[x] = R[y * w + x]; one(w); for (let x = 0; x < w; x++) R[y * w + x] = d[x]; }
    const O = new Float32Array(w * h); for (let i = 0; i < w * h; i++) O[i] = Math.min(1e4, Math.sqrt(R[i])) - (A[i] > 127 ? (1 - A[i] / 255) : 0); return O;
  }
  const blur = (H, w, h, r) => { const T = new Float32Array(w * h), k = 1 / (2 * r + 1); for (let y = 0; y < h; y++) { let s = 0; for (let x = -r; x <= r; x++) s += H[y * w + clamp(x, 0, w - 1)]; for (let x = 0; x < w; x++) { T[y * w + x] = s * k; s += H[y * w + Math.min(w - 1, x + r + 1)] - H[y * w + Math.max(0, x - r)]; } } for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y <= r; y++) s += T[clamp(y, 0, h - 1) * w + x]; for (let y = 0; y < h; y++) { H[y * w + x] = s * k; s += T[Math.min(h - 1, y + r + 1) * w + x] - T[Math.max(0, y - r) * w + x]; } } return H; };

  // —— 摄影棚灯光：左上主灯，右侧冷光，下方暖反光 ——
  const KL = [-0.46, 0.74, 0.49], RL = [0.76, 0.3, 0.57], BL = [0.2, -0.85, 0.48], dot = (x, y, z, L) => Math.max(0, x * L[0] + y * L[1] + z * L[2]);
  const env = (x, y, z) => (y > 0 ? mix(0.16, 1.08, sm(0, 0.75, y)) : mix(0.16, 0.44, sm(0, -0.9, y))) + 2.3 * Math.pow(dot(x, y, z, KL), 14) + 0.6 * Math.pow(dot(x, y, z, RL), 10) + 0.35 * Math.pow(dot(x, y, z, BL), 8);
  // 材质：输入法线(y 向上)、位置、边缘深度 t、本色，输出颜色
  const MAT = {
    gold: (n, u, v, t, c) => { const s = refl(n, v), e = env(...s) * 0.98 + 0.10; return [e * 1.06, e * mix(0.60, 0.88, clamp(e * 0.8)), e * mix(0.16, 0.62, clamp(e * 0.62))]; },
    rose: (n, u, v) => { const s = refl(n, v), e = env(...s) + 0.04; return [e * 1.02, e * mix(0.42, 0.74, clamp(e * 0.7)), e * mix(0.22, 0.56, clamp(e * 0.6))]; },
    steel: (n, u, v) => { const s = refl(n, v), e = env(...s) + 0.05; return [e * 0.84, e * 0.92, e * 1.04]; },
    pearl: (n, u, v) => { const s = refl(n, v), e = env(...s), d = dot(...n, KL); const g = 0.80 + 0.34 * (1 - v); return [g * (0.42 + 0.78 * d) + e * 0.26, g * (0.42 + 0.76 * d) + e * 0.26, g * (0.42 + 0.70 * d) + e * 0.27]; },
    iron: (n, u, v) => { const s = refl(n, v), e = env(...s); return [0.012 + e * 0.13, 0.02 + e * 0.17, 0.035 + e * 0.25]; },
    ink: (n, u, v) => { const s = refl(n, v), e = env(...s); return [0.02 + e * 0.12, 0.025 + e * 0.14, 0.04 + e * 0.20]; },
    enamel: (n, u, v, t, c) => { const s = refl(n, v), e = env(...s), d = dot(...n, KL), f = 0.05 + 0.6 * Math.pow(1 - n[2], 3); return c.map((k) => k * (0.34 + 0.78 * d + 0.12 * (1 - v)) + e * f); },
    clay: (n, u, v, t, c) => { const d = dot(...n, KL), g = 0.9 + 0.2 * vn(u * 60, v * 60); return c.map((k) => k * g * (0.30 + 0.95 * d + 0.18 * Math.max(0, n[1]))); },
    wood: (n, u, v, t, c) => { const d = dot(...n, KL), g = 0.72 + 0.5 * vn(u * 14 + v * 14, (u - v) * 90); return c.map((k) => k * g * (0.34 + 0.95 * d)); },
    gem: (n, u, v, t, c) => { const d = dot(...n, KL), i = Math.pow(dot(n[0], n[1], n[2], [0.55, -0.62, 0.56]), 1.6), sp = Math.pow(dot(...n, [-0.25, 0.42, 0.87]), 60), s = refl(n, v), f = 0.55 * Math.pow(1 - n[2], 2.2) * env(...s); return c.map((k) => k * (0.32 + 0.55 * d + 1.15 * i) + k * k * 0.25 + sp * 1.0 + f * 0.8); },
    lum: (n, u, v, t, c) => { const w = sm(0.18, 0.8, t); return c.map((k) => mix(k * 1.12, 1.5, w)); },
  };
  const refl = (n, v) => { const x = 2 * n[2] * n[0], y = 2 * n[2] * n[1] + 0.52 - v * 0.66, z = 2 * n[2] * n[2] - 1, l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };

  // —— 一层：形状 → 斜面高度 → 法线 → 打光 → 盖到画布上 ——
  // o.draw(x) 画白色形状；o.bev 斜面宽；o.prof 斜面形状；o.k 陡度；o.eng 刻纹(画白色)；o.mat 材质；o.c 本色；o.sh 投影；o.glow 光晕
  F.canvas = (w, h, S = 2) => { const c = cv(w * S, h * S); return { cv: c, x: ctx(c), w: w * S, h: h * S, S }; };
  F.layer = (C, o) => {
    const { w, h, S } = C, m = cv(w, h), x = ctx(m); x.scale(S, S); x.fillStyle = x.strokeStyle = '#fff'; x.lineJoin = o.join || 'round'; x.lineCap = o.cap || 'round'; o.draw(x); const im = x.getImageData(0, 0, w, h), D = im.data, A = new Uint8Array(w * h); let x0 = w, x1 = 0, y0 = h, y1 = 0; for (let i = 0; i < w * h; i++) { const a = (A[i] = D[i * 4 + 3]); if (a) { const px = i % w, py = (i / w) | 0; if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py; } } if (x1 < x0) return C;
    const E = edt(A, w, h), bev = (o.bev || 4) * S, H = new Float32Array(w * h), k = o.k === undefined ? 1 : o.k, pf = o.prof || 'round'; for (let i = 0; i < w * h; i++) { const t = clamp(E[i] / bev); H[i] = (pf === 'round' ? Math.sqrt(1 - (1 - t) * (1 - t)) : pf === 'chisel' ? t : pf === 'soft' ? t * t * (3 - 2 * t) : pf === 'step' ? Math.min(1, t * 3) * 0.6 + sm(0.6, 0.9, t) * 0.4 : 0) * bev * k; } blur(H, w, h, o.blur === undefined ? 1 : o.blur);
    if (o.eng) { const q = cv(w, h), y = ctx(q); y.scale(S, S); y.fillStyle = y.strokeStyle = '#fff'; y.lineJoin = y.lineCap = 'round'; o.eng(y); const e = y.getImageData(0, 0, w, h).data, B = new Float32Array(w * h); for (let i = 0; i < w * h; i++) B[i] = e[i * 4 + 3] / 255; blur(B, w, h, 1); const dp = (o.engK === undefined ? -2 : o.engK) * S; for (let i = 0; i < w * h; i++) H[i] += B[i] * dp; }
    const mt = MAT[o.mat || 'gold'], c = o.c ? hex(o.c) : [1, 1, 1], gr = o.grain === undefined ? 0.05 : o.grain, vy0 = o.v0 === undefined ? y0 : o.v0 * S, vy1 = o.v1 === undefined ? y1 : o.v1 * S; for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) { const i = py * w + px, a = A[i]; if (!a) continue; const l = H[py * w + Math.max(0, px - 1)], r = H[py * w + Math.min(w - 1, px + 1)], up = H[Math.max(0, py - 1) * w + px], dn = H[Math.min(h - 1, py + 1) * w + px]; let nx = (l - r) * 0.5, ny = (dn - up) * 0.5; if (gr) { nx += (vn(px * 0.35, py * 0.9) - 0.5) * gr * 2; ny += (vn(px * 0.9 + 40, py * 0.35) - 0.5) * gr * 2; } const q = 1 / Math.hypot(nx, ny, 1), t = clamp(E[i] / bev); let cc = o.cf ? hex(o.cf(px / S, py / S)) : c; if (o.g2) { const g = clamp((py - y0) / Math.max(1, y1 - y0)), e = hex(o.g2); cc = [mix(c[0], e[0], g), mix(c[1], e[1], g), mix(c[2], e[2], g)]; } const R = mt([nx * q, ny * q, q], px / w, clamp((py - vy0) / Math.max(1, vy1 - vy0)), t, cc), b = o.b || 1; for (let j = 0; j < 3; j++) { const e = R[j] * b; D[i * 4 + j] = 255 * clamp(e < 0.7 ? e : 0.7 + (1 - Math.exp(-(e - 0.7) * 1.9)) * 0.31); } } x.putImageData(im, 0, 0);
    const X = C.x; X.save(); if (o.op) X.globalAlpha = o.op; if (o.glow) { X.shadowColor = o.glow[0]; X.shadowBlur = o.glow[1] * S; X.drawImage(m, 0, 0); if (o.glow[2]) X.drawImage(m, 0, 0); } if (o.sh !== 0) { const s = o.sh || [0, 2, 4, 0.6]; X.shadowColor = `rgba(0,3,10,${s[3]})`; X.shadowOffsetX = s[0] * S; X.shadowOffsetY = s[1] * S; X.shadowBlur = s[2] * S; } X.drawImage(m, 0, 0); X.restore(); return C;
  };
  // 普通涂色（渐变、暗角、反光）
  F.paint = (C, fn) => { C.x.save(); C.x.scale(C.S, C.S); fn(C.x); C.x.restore(); return C; };
  F.down = (C, w, h) => { const o = cv(w, h), x = ctx(o); x.imageSmoothingQuality = 'high'; x.drawImage(C.cv, 0, 0, w, h); return o; };

  // —— 图标底：有纵深的能量漩涡 ——
  F.ground = (w, c0, c1, seed) => {
    const o = cv(w, w), x = ctx(o), im = x.createImageData(w, w), D = im.data; const hi = sat(c0, 1.45, 1.35), lo = sat(c1, 1.25, 0.62), deep = sat(c1, 1.1, 0.28);
    for (let py = 0; py < w; py++) for (let px = 0; px < w; px++) { const u = px / w - 0.5, v = py / w - 0.5, a = u + 0.06, b = v + 0.08, r = Math.hypot(a, b), an = Math.atan2(b, a), tw = an + r * 3.2; const cl = fbm(u * 3.4 + seed * 7.3 + 0.9 * fbm(u * 2.2 + seed, v * 2.2, 3), v * 3.4 + seed * 3.1, 5), ray = Math.pow(vn(Math.cos(tw) * 3.2 + seed * 5.1 + 20, Math.sin(tw) * 3.2 + 20 + seed), 2.2) * Math.exp(-r * 2.1), core = Math.exp(-r * r * 9.5); let k = clamp(0.04 + core * 0.72 + (cl - 0.42) * 1.15 * (0.45 + core) + ray * 0.55); const vg = 1 - 0.82 * sm(0.30, 0.74, Math.hypot(u, v)); const i = (py * w + px) * 4; for (let j = 0; j < 3; j++) { let q = k < 0.5 ? mix(deep[j], lo[j] * 1.25, k * 2) : mix(lo[j] * 1.25, hi[j], (k - 0.5) * 2); q *= vg; D[i + j] = 255 * clamp(q); } D[i + 3] = 255; }
    x.putImageData(im, 0, 0); let s = seed * 97 + 13; const R = () => { s = (s * 16807 + 11) % 2147483647; return (s % 10000) / 10000; }; x.globalCompositeOperation = 'lighter'; for (let i = 0; i < 9; i++) { const X = R() * w, Y = R() * w, r = (0.004 + R() * 0.012) * w, g = x.createRadialGradient(X, Y, 0, X, Y, r * 3.4); g.addColorStop(0, rgba(sat(c0, 1.2, 1.7).map((v) => v * 0.6 + 0.4), 0.85)); g.addColorStop(0.25, rgba(hi, 0.4)); g.addColorStop(1, rgba(hi, 0)); x.fillStyle = g; x.fillRect(X - r * 4, Y - r * 4, r * 8, r * 8); } x.globalCompositeOperation = 'source-over'; return o;
  };

  // —— 一枚图标：按 SVG 里的每个零件单独起浮雕 ——
  const MATC = { '#fff6e4': ['pearl', 'lum'], '#ffd25e': ['gold', 'lum'], '#ff8f3d': ['gem', 'lum'], '#ef4a4a': ['gem', 'lum'], '#6fc8ff': ['gem', 'lum'], '#1b2033': ['ink', 'ink'], '#ff8fc4': ['gem', 'lum'], '#c99bff': ['gem', 'lum'], '#8fe39b': ['gem', 'lum'], '#b9c6d8': ['steel', 'steel'], '#8a5a38': ['wood', 'wood'] }; const DEEP = { '#ff8f3d': '#ff6a14', '#ef4a4a': '#e8202c', '#6fc8ff': '#2f9cff', '#ff8fc4': '#ff4f9c', '#c99bff': '#a45cff', '#8fe39b': '#3fcf62' };
  const img = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  F.icon = async (svg, h0, h1, seed, size = 128) => {
    const S = 2, w = size * S, C = { cv: cv(w, w), w, h: w, S: 1 }; C.x = ctx(C.cv); const c0 = hex(h0), c1 = hex(h1); C.x.drawImage(F.ground(w, c0, c1, seed), 0, 0); const doc = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">${svg}</svg>`, 'image/svg+xml').documentElement; const leaves = [...doc.querySelectorAll('path,circle,ellipse,rect')], acc = rgba(sat(c0, 1.6, 1.9), 0.95);
    const sil = cv(w, w), sx = ctx(sil), parts = []; for (const l of leaves) { const st = l.getAttribute('stroke'), isS = !!st && l.getAttribute('fill') === 'none', col = (isS ? st : l.getAttribute('fill')).toLowerCase(); const n = l.cloneNode(true); n.setAttribute(isS ? 'stroke' : 'fill', '#fff'); let g = n.outerHTML; for (let p = l.parentNode; p !== doc; p = p.parentNode) g = `<g transform="${p.getAttribute('transform') || ''}">${g}</g>`; const im = await img('data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${w}" viewBox="-3.2 -3.2 54.4 54.4">${g}</svg>`)); sx.drawImage(im, 0, 0, w, w); parts.push({ im, isS, col, sw: +l.getAttribute('stroke-width') || 0 }); }
    { const X = C.x; X.save(); X.shadowColor = acc; X.shadowBlur = w * 0.15; X.globalAlpha = 0.75; X.drawImage(sil, 0, 0); X.shadowBlur = w * 0.06; X.drawImage(sil, 0, 0); X.restore(); }
    for (const p of parts) { const M = MATC[p.col] || ['clay', 'clay'], mt = M[p.isS && p.sw < 5.2 ? 1 : 0], u = w / 54.4; F.layer(C, { draw: (x) => x.drawImage(p.im, 0, 0, w, w), mat: mt, c: mt === 'lum' && p.col === '#fff6e4' ? toHex(sat(c0, 1.5, 1.9).map((v) => v * 0.7 + 0.3)) : DEEP[p.col] || p.col, bev: p.isS ? p.sw * u * 0.5 : u * (mt === 'gem' ? 5.5 : 2.3), prof: mt === 'pearl' || mt === 'gold' || mt === 'steel' ? (p.isS ? 'round' : 'chisel') : 'round', k: mt === 'pearl' || mt === 'steel' ? 0.85 : 0.9, blur: 2, grain: mt === 'pearl' ? 0.008 : 0.03, glow: mt === 'lum' ? [rgba(hex(DEEP[p.col] || h0).map((v) => v * 1.1), 0.9), u * 2.4] : null, sh: [u * 0.35, u * 0.85, u * 1.5, 0.72] }); }
    // 右下角冷光、上方玻璃反光、边缘压暗
    const X = C.x; X.globalCompositeOperation = 'lighter'; let g = X.createLinearGradient(0, 0, 0, w); g.addColorStop(0, 'rgba(255,255,255,.17)'); g.addColorStop(0.32, 'rgba(255,255,255,.03)'); g.addColorStop(1, 'rgba(255,255,255,0)'); X.fillStyle = g; X.fillRect(0, 0, w, w); g = X.createRadialGradient(w * 1.02, w * 1.02, 0, w * 1.02, w * 1.02, w * 0.5); g.addColorStop(0, rgba(sat(c0, 1.3, 1.1), 0.42)); g.addColorStop(1, rgba(c0, 0)); X.fillStyle = g; X.fillRect(0, 0, w, w); X.globalCompositeOperation = 'source-over'; return F.down(C, size, size);
  };
  F.util = { TAU, clamp, sm, mix, cv, ctx, hex, rgba, fbm, vn, img, sat };
})(window);
