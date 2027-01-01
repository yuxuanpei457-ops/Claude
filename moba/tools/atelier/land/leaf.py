"""叶子图集：每格是一小枝，先画细枝，再一片片叠叶子，按高低算出叶间的暗影。4 列 3 行，每格 320 像素。
用法：python leaf.py，输出 /tmp/at/land/leaf_c.webp（颜色）和 leaf_n.webp（透明度）"""
import math, os, sys, numpy as np
from numba import njit
from scipy.ndimage import gaussian_filter, distance_transform_edt
from PIL import Image

TAU = 2 * math.pi; N = 320; K = 3; S = N * K  # 先画三倍大再缩小
hx = lambda s: np.array([int(s[i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32)


@njit(cache=True)
def leaf(H, A, col, x, y, a, L, W, z, kind, c0, c1, tilt, bend, sh):
    """一片叶子：(x, y) 叶柄处，朝 a 长 L；kind 0 卵形 1 枫 2 银杏 3 五瓣花 4 竹叶 5 针叶束 6 羽片"""
    h, w = H.shape; R = int(L * 1.15 + W) + 3; ca = math.cos(a); sa = math.sin(a)
    for j in range(max(0, int(y) - R), min(h, int(y) + R)):
        for i in range(max(0, int(x) - R), min(w, int(x) + R)):
            dx = i + 0.5 - x; dy = j + 0.5 - y; t = (dx * ca + dy * sa) / L; v = -dx * sa + dy * ca; v -= bend * L * t * t; q = v / W; ins = False; vein = 0.0; tip = t; side = 1.0 if q > 0 else -1.0
            if kind == 0 or kind == 4 or kind == 6:
                if t <= 0 or t >= 1: continue
                hw = (math.sin(math.pi * t ** 0.72) ** 0.8) if kind != 4 else (math.sin(math.pi * t ** 0.55) ** 1.1)
                if abs(q) >= hw: continue
                ins = True; e = abs(q) / hw; vein = math.exp(-(q * 9) ** 2) * 0.5 + (0.16 * math.sin((t * 7 - abs(q) * 2.2) * 6.28) if kind == 0 else 0.0); lit = side * tilt * (0.6 + 0.4 * e) + 0.10 * (1 - e)
            elif kind == 1:
                r = math.sqrt(t * t + (v / L) ** 2); th = math.atan2(v / L, t - 0.10); r = math.sqrt((t - 0.10) ** 2 + (v / L) ** 2); m = 0.0; d1 = 9.0
                for k in range(7):
                    q0 = (k - 3) * 0.72; ln = (0.92, 0.80, 0.56, 0.30)[abs(k - 3)]; d = abs(th - q0)
                    if d < d1: d1 = d
                    g = ln * math.exp(-(d / 0.27) ** 2) * (1 + 0.05 * math.sin(r * 60)); m = max(m, g)
                m = max(m, 0.20)
                if r >= m: continue
                ins = True; e = r / m; vein = math.exp(-(d1 * r * 26) ** 2) * 0.55; lit = 0.16 * math.sin(th * 4.3) * tilt * 3 + 0.12 * (1 - e)
            elif kind == 2:
                th = math.atan2(v / L, t); r = math.sqrt(t * t + (v / L) ** 2); m = (0.94 - 0.20 * math.exp(-(th * 9) ** 2) + 0.025 * math.sin(th * 23)) * (1.0 if abs(th) < 0.92 else math.exp(-((abs(th) - 0.92) * 7) ** 2))
                if r >= m or (r < 0.30 and abs(v / L) > 0.045): continue
                ins = True; e = r / m; vein = 0.16 * math.sin(th * 46); lit = th * tilt * 0.8 + 0.16 * (1 - e)
            elif kind == 3:
                r = math.sqrt(dx * dx + dy * dy) / L; th = math.atan2(dy, dx) - a; f = (th / 6.28318 * 5) % 1 - 0.5; m = (1 - (abs(f) * 2) ** 2.6) ** 0.5 * (1 - 0.16 * math.exp(-(f * 16) ** 2))
                if r >= m: continue
                ins = True; e = r / m; vein = 0.12 * math.sin(f * 40) * r - (0.75 if r < 0.13 else 0.25 * math.exp(-((r - 0.24) * 14) ** 2)); lit = 0.18 * math.cos(th + a + 2.2) * tilt * 2; tip = r
            else:
                if t <= 0 or t >= 1: continue
                f = v / L; u = f / (0.10 + 0.62 * t); nn = 9.0; p = (u * 0.5 + 0.5) * nn
                if abs(u) > 1 or abs(p - math.floor(p) - 0.5) > 0.24 * (1.25 - t): continue
                ins = True; e = 0.5; vein = 0.0; lit = (math.floor(p) % 2 - 0.5) * 0.22
            if ins:
                zz = z + 0.020 * tip + lit * 0.03
                if zz > H[j, i]:
                    H[j, i] = zz; A[j, i] = 1.0; g = (0.86 + lit * 1.15 + 0.30 * vein + 0.16 * tip) * sh
                    for b in range(3): col[j, i, b] = (c0[b] + (c1[b] - c0[b]) * min(1.0, max(0.0, tip * 0.75 + 0.25 + lit * 0.5))) * g


@njit(cache=True)
def twig(H, A, col, x0, y0, x1, y1, r0, r1, z, c):
    h, w = H.shape; n = int(math.hypot(x1 - x0, y1 - y0)) + 1
    for k in range(n + 1):
        t = k / n; x = x0 + (x1 - x0) * t; y = y0 + (y1 - y0) * t; r = r0 + (r1 - r0) * t; R = int(r) + 1
        for j in range(int(y) - R, int(y) + R + 1):
            for i in range(int(x) - R, int(x) + R + 1):
                if 0 <= j < h and 0 <= i < w and math.hypot(i - x, j - y) <= r and z > H[j, i]:
                    H[j, i] = z; A[j, i] = 1.0; s = 0.75 + 0.35 * (1 - (i - x) / (r + 0.5)) * 0.5
                    for b in range(3): col[j, i, b] = c[b] * s


class Cell:
    def __init__(s, seed, bg): s.H = np.full((S, S), -1.0, np.float32); s.A = np.zeros((S, S), np.float32); s.col = np.tile(hx(bg), (S, S, 1)); s.rg = np.random.default_rng(seed)
    def pal(s, P, t): t = min(max(t, 0), 0.9999) * (len(P) - 1); i = int(t); return hx(P[i]) + (hx(P[i + 1]) - hx(P[i])) * np.float32(t - i)
    def leaf(s, x, y, a, L, W, z, kind, P, t, tilt=0.16, bend=0.0, sh=1.0):
        c = s.pal(P, t); leaf(s.H, s.A, s.col, x * S, y * S, a, L * S, W * S, z, kind, (c * 0.72).astype(np.float32), c.astype(np.float32), tilt * (0.5 + s.rg.random()), bend, sh)
    def twig(s, x0, y0, x1, y1, r0, r1, z, c='#4a3424'): twig(s.H, s.A, s.col, x0 * S, y0 * S, x1 * S, y1 * S, r0 * S, r1 * S, z, hx(c))
    def spray(s, kind, P, L, W, n=9, m=8, span=0.86, wide=0.44, droop=0.0, tw='#4a3424', gap=1.0, back=0.30):
        """一枝：主枝从下往上，两侧分枝上交错长叶，越靠枝头越亮；back 是压在后面的暗叶"""
        g = s.rg; bx, by = 0.5, 0.97
        for i in range(int(n * m * back)): a = g.random() * TAU; r = math.sqrt(g.random()) * 0.33; s.leaf(0.5 + math.cos(a) * r * wide / 0.44, 0.52 + math.sin(a) * r, a + g.normal(0, 0.7), L * (0.8 + 0.3 * g.random()), W, 0.02 + 0.10 * g.random(), kind, P, 0.02 + 0.22 * g.random(), sh=0.72)
        px, py = bx, by; pts = [(bx, by)]
        for i in range(n): t = (i + 1) / n; q = (0.5 + 0.05 * math.sin(t * 5 + g.random()), by - span * t); s.twig(*pts[-1], *q, 0.0085 * (1.15 - t), 0.0085 * (1.05 - t), 0.16); pts.append(q)
        for i in range(n):
            t = (i + 0.5) / n; x0 = pts[i][0]; y0 = pts[i][1]
            for sd in (-1, 1):
                ln = wide * (0.35 + 0.75 * math.sin(math.pi * min(1, 0.18 + t * 0.86))) * (0.75 + 0.45 * g.random()); a = -math.pi / 2 + sd * (1.15 - 0.55 * t + g.normal(0, 0.12)); x1, y1 = x0 + math.cos(a) * ln, y0 + math.sin(a) * ln + droop * ln; x1 = min(max(x1, L * 0.9), 1 - L * 0.9); y1 = min(max(y1, L * 0.9), 1 - L * 0.4); z = 0.18 + 0.30 * t + 0.10 * g.random(); s.twig(x0, y0, x1, y1, 0.0055, 0.002, z - 0.03, tw)
                for k in range(m):
                    f = (k + 0.6) / m; x, y = x0 + (x1 - x0) * f, y0 + (y1 - y0) * f; b = a + (1 if k % 2 else -1) * (0.75 - 0.35 * f) + g.normal(0, 0.25)
                    if g.random() < gap: s.leaf(x, y, b, L * (0.72 + 0.45 * g.random()), W * (0.85 + 0.3 * g.random()), z + 0.10 * f + 0.05 * g.random(), kind, P, 0.18 + 0.42 * f * (0.6 + 0.4 * t) + 0.38 * g.random() ** 1.4, bend=g.normal(0, 0.10))
        s.leaf(pts[-1][0], pts[-1][1], -math.pi / 2 + g.normal(0, 0.2), L, W, 0.7, kind, P, 0.85); return s
    def done(s, ao=1.0):
        H = np.where(s.A > 0, s.H, 0.0); d = np.zeros((S, S), np.float32)
        for r, k in ((4, 2.0), (12, 2.4), (34, 1.8)): d += np.maximum(gaussian_filter(H, r) - H, 0) * k
        sd = np.maximum(gaussian_filter(np.roll(np.roll(H, 9, 0), 6, 1), 3) - H - 0.02, 0) * 2.4; c = s.col * np.exp(-(d + sd) * ao * 1.25)[..., None]; e = np.clip((H - gaussian_filter(H, 5)) * 6, 0, 0.35); c = c * (1 + e)[..., None]
        a = s.A.reshape(N, K, N, K).mean((1, 3)); w = s.A[..., None]; cs = (c * w).reshape(N, K, N, K, 3).sum((1, 3)); ws = w.reshape(N, K, N, K, 1).sum((1, 3)); c = np.where(ws > 0, cs / np.maximum(ws, 1e-6), 0); ix = distance_transform_edt(ws[..., 0] == 0, return_distances=False, return_indices=True); c = c[ix[0], ix[1]]; far = c.reshape(-1, 3)[a.ravel() > 0.5].mean(0) * 0.8; f = np.clip(distance_transform_edt(ws[..., 0] == 0) / 14, 0, 1)[..., None]; c = c * (1 - f) + far * f
        m = np.ones((N, N)); m[:3] = m[-3:] = 0; m[:, :3] = m[:, -3:] = 0; return np.clip(c, 0, 1), np.clip(a * 1.15 - 0.05, 0, 1) * m


def cells():
    o = []
    o.append(Cell(1, '#3f7a3a').spray(0, ['#173c1e', '#2f6a2a', '#5a9636', '#a3cc58'], 0.105, 0.030, 8, 7).done())
    # 松针：一簇簇放射的针叶
    c = Cell(2, '#2f6a4a'); g = c.rg; P = ['#0e3328', '#1f5a40', '#3f8a58', '#9acb86']; c.twig(0.5, 0.98, 0.5, 0.45, 0.012, 0.006, 0.1)
    for i in range(46): a = g.random() * TAU; r = math.sqrt(g.random()) * 0.31; x, y = 0.5 + math.cos(a) * r, 0.50 + math.sin(a) * r; f = i / 46; (c.twig(0.5, 0.55, x, y, 0.005, 0.002, 0.12) if i % 4 == 0 else None); [c.leaf(x, y, a + g.normal(0, 0.4) + (k - 1) * 0.95, 0.125 * (0.8 + 0.4 * g.random()), 0.05, 0.1 + 0.62 * f + 0.04 * g.random(), 5, P, 0.15 + 0.75 * f * (0.5 + 0.5 * g.random())) for k in range(3)]
    o.append(c.done(0.8))
    o.append(Cell(3, '#c04a24').spray(1, ['#6e140c', '#b83214', '#e8641e', '#ffb048'], 0.125, 0.06, 7, 5, droop=0.10, tw='#3a2018').done(0.9))
    # 樱花：花团加少量嫩叶
    c = Cell(4, '#eeb0c4'); g = c.rg; P = ['#c8688c', '#ec9ab8', '#fbd0de', '#fff4f6']
    for k in range(7): a = -math.pi / 2 + (k - 3) * 0.36; x1, y1 = 0.5 + math.cos(a) * 0.40, 0.95 + math.sin(a) * 0.78; c.twig(0.5, 0.97, x1, y1, 0.008, 0.003, 0.1, '#4a2c30')
    for i in range(190): a = g.random() * TAU; r = math.sqrt(g.random()) * (0.40 - 0.05 * math.sin(a * 5)); f = i / 190; c.leaf(0.5 + math.cos(a) * r, 0.48 + math.sin(a) * r * 0.95, g.random() * TAU, 0.034 * (0.8 + 0.5 * g.random()), 0.03, 0.12 + 0.6 * f + 0.05 * g.random(), 3, P, 0.05 + 0.80 * f * (0.45 + 0.55 * g.random()) + 0.1)
    for i in range(10): a = g.random() * TAU; c.leaf(0.5 + math.cos(a) * 0.30, 0.48 + math.sin(a) * 0.30, a, 0.07, 0.016, 0.35 + 0.3 * g.random(), 0, ['#6a8a3a', '#a8c860'], g.random())
    o.append(c.done(0.75))
    # 竹叶：三五片一簇往下垂
    c = Cell(5, '#5d9a45'); g = c.rg; P = ['#1d4c24', '#3f7f30', '#76b246', '#cfe88a']
    for i in range(15):
        a0 = g.random() * TAU; r = 0.26 * math.sqrt(g.random()); x, y = 0.5 + math.cos(a0) * r, 0.42 + math.sin(a0) * r; f = i / 15; c.twig(0.5, 0.5, x, y, 0.004, 0.002, 0.1, '#6a8a3a')
        for k in range(5): c.leaf(x, y, a0 * 0.35 + math.pi * 0.32 + (k - 2) * 0.42 + g.normal(0, 0.12), 0.24 * (0.75 + 0.4 * g.random()), 0.021, 0.12 + 0.55 * f + 0.04 * k, 4, P, 0.1 + 0.6 * f + 0.25 * g.random(), bend=g.normal(0.05, 0.08))
    o.append(c.done())
    o.append(Cell(6, '#d8a03a').spray(2, ['#7a4410', '#c07c1c', '#ecb438', '#ffe98a'], 0.100, 0.08, 8, 5, tw='#4a3420').done(0.9))
    # 蕨叶
    c = Cell(7, '#4a8a3e'); g = c.rg; P = ['#16401f', '#2f6c2c', '#68a444', '#c0e080']
    for i, t in enumerate(np.linspace(-1.12, 1.12, 9)[[0, 8, 1, 7, 2, 6, 3, 5, 4]]):
        L = 0.84 - abs(t) * 0.16; x, y = 0.5, 0.95; n = 22; z = 0.1 + 0.07 * i
        for k in range(n):
            f = k / n; a = -math.pi / 2 + t * (0.55 + 0.55 * f); x2, y2 = x + math.cos(a) * L / n, y + math.sin(a) * L / n; c.twig(x, y, x2, y2, 0.004 * (1.2 - f), 0.004 * (1.1 - f), z + 0.05, '#5a7a30'); x, y = x2, y2
            for sd in (-1, 1): c.leaf(x, y, a + sd * (1.15 - 0.3 * f), 0.135 * (math.sin(math.pi * (0.12 + 0.86 * f)) ** 0.8) * (1 - 0.25 * f) + 0.01, 0.013 * (1.1 - 0.5 * f), z + 0.02 * f, 6, P, 0.2 + 0.55 * f + 0.05 * sd + 0.12 * g.random())
    o.append(c.done(0.7))
    # 树皮：竖向裂纹，左右相接
    from ground import fbm, ss, mix, C, occ, normal
    g = np.random.default_rng(8); f1 = fbm(N, N, 6, 60, 0.8, g, 4.0); f2 = fbm(N, N, 30, 160, 0.6, g, 2.0); r = 1 - np.abs(np.tanh(f1 * 1.1)); H = -(r ** 5) * 0.02 + 0.003 * f2; col = mix(C(0.27, 0.19, 0.14), C(0.52, 0.41, 0.31), np.clip(0.5 + 0.35 * f2 - 0.9 * r ** 4 + 0.35, 0, 1)); mo = ss(0.7, 1.6, fbm(N, N, 2, 12, 1, g)); col = mix(col, C(0.30, 0.36, 0.16), mo * 0.45); nx, ny = normal(H.astype(np.float32), 0.004, 1.0); o.append((np.clip(col * (1 - 0.45 * nx)[..., None], 0, 1), np.ones((N, N))))
    # 垂柳：一缕缕挂下来
    c = Cell(9, '#8aa84a'); g = c.rg; P = ['#2c5420', '#5a8a30', '#96bc48', '#dcec90']
    for i in range(15):
        x = 0.10 + 0.80 * ((i * 0.618) % 1); L = 0.62 + 0.34 * g.random(); y = 0.02; w = g.normal(0, 0.03); z = 0.1 + 0.05 * i; px = x
        for k in range(30):
            f = k / 30; nx_ = x + w * math.sin(f * 4 + i); y2 = 0.02 + L * f; c.twig(px, y, nx_, y2, 0.0028, 0.0024, z, '#7a8a3a'); px, y = nx_, y2; c.leaf(px, y, math.pi / 2 + (0.55 if k % 2 else -0.55) + g.normal(0, 0.12), 0.085 * (1 - 0.35 * f), 0.0095, z + 0.01, 4, P, 0.15 + 0.5 * f + 0.3 * g.random())
    o.append(c.done(0.7))
    # 荷叶：俯视的圆叶，放射叶脉
    y, x = np.mgrid[0:S, 0:S] / S - 0.5; r = np.hypot(x, y); th = np.arctan2(y, x); e = 0.455 * (1 + 0.03 * np.sin(th * 5 + 1) + 0.015 * np.sin(th * 13)); t = r / e; notch = np.abs(th - 1.2) < 0.10 * np.clip((t - 0.10) * 1.2, 0, 1); vn = np.exp(-(np.abs(((th / TAU * 17) % 1) - 0.5) * r * 46) ** 2); wv = 0.5 + 0.5 * np.sin(th * 5 + 1 + t * 2); col = hx('#2c6a3a') * (1 - t[..., None] * 0.6) + hx('#7ab45a') * (t[..., None] * 0.6); col = col * (0.82 + 0.30 * wv * t)[..., None] + vn[..., None] * hx('#c8e0a0') * 0.28; col = col * (1 - 0.35 * np.exp(-((t - 1) * 16) ** 2))[..., None] + hx('#d8c070') * 0.25 * np.exp(-((t - 0.985) * 50) ** 2)[..., None]; col += hx('#e0f0b0') * 0.35 * np.exp(-(r * 34) ** 2)[..., None]; a = ((t < 1) & ~notch).astype(np.float32); c = Cell(10, '#5a9a4a'); c.col = col.astype(np.float32); c.A = a; c.H = a * 0.3; o.append(c.done(0.2))
    # 芦苇：细长的叶和穗
    c = Cell(11, '#a89050'); g = c.rg; P = ['#3a4a1c', '#6a7a30', '#a8a850', '#e0d090']
    for i in range(20):
        x = 0.5 + g.normal(0, 0.10); a = -math.pi / 2 + (x - 0.5) * 2.2 + g.normal(0, 0.16); L = 0.62 + 0.32 * g.random(); c.leaf(x, 0.985, a, L, 0.0115, 0.1 + 0.4 * g.random(), 4, P, 0.1 + 0.7 * g.random(), bend=g.normal(0, 0.16))
    for i in range(7):
        x = 0.5 + (i - 3) * 0.055; a = -math.pi / 2 + (x - 0.5) * 1.5; L = 0.62 + 0.14 * g.random(); x1, y1 = x + math.cos(a) * L, 0.98 + math.sin(a) * L; c.twig(x, 0.98, x1, y1, 0.0045, 0.003, 0.55, '#8a7a3a')
        for k in range(26): f = k / 26; c.leaf(x1 + math.cos(a) * 0.20 * f, y1 + math.sin(a) * 0.20 * f, a + (0.5 if k % 2 else -0.5) * (1 - 0.5 * f), 0.060 * (1.1 - 0.6 * f), 0.010, 0.6 + 0.01 * k, 4, ['#7a5024', '#b8884a', '#ecd8a8'], 0.2 + 0.7 * g.random())
    o.append(c.done(0.6))
    # 花丛：小花配细叶
    c = Cell(12, '#6a9a40'); g = c.rg; P = ['#1c4420', '#3f7a2c', '#7cb048', '#c8e088']
    for i in range(60): x = 0.5 + g.normal(0, 0.12); c.leaf(x, 0.97, -math.pi / 2 + (x - 0.5) * 2.6 + g.normal(0, 0.3), 0.30 + 0.34 * g.random(), 0.011, 0.1 + 0.3 * g.random(), 4, P, g.random() * 0.8, bend=g.normal(0, 0.2))
    for i in range(30): a = -math.pi / 2 + g.normal(0, 0.62); L = 0.42 + 0.36 * g.random(); x, y = 0.5 + math.cos(a) * L * 0.9, 0.95 + math.sin(a) * L; c.twig(0.5 + (x - 0.5) * 0.3, 0.95, x, y, 0.003, 0.002, 0.42, '#4f7a34'); c.leaf(x, y, g.random() * TAU, 0.040 + 0.016 * g.random(), 0.03, 0.6 + 0.2 * g.random(), 3, [['#c8d8f0', '#ffffff'], ['#f0c040', '#fff0a0'], ['#8a78d8', '#d0c8ff']][i % 3], g.random())
    o.append(c.done(0.6)); return o


if __name__ == '__main__':
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); out = '/tmp/at/land'; os.makedirs(out, exist_ok=True); L = cells(); u8 = lambda a: np.clip(np.round(a * 255), 0, 255).astype(np.uint8); c = np.concatenate([np.concatenate([q[0] for q in L[r * 4:r * 4 + 4]], 1) for r in range(3)]); a = np.concatenate([np.concatenate([q[1] for q in L[r * 4:r * 4 + 4]], 1) for r in range(3)]); Image.fromarray(u8(c)).save(out + '/leaf_c.webp', quality=82, method=6); Image.fromarray(u8(a)).save(out + '/leaf_n.webp', quality=76, method=6); Image.fromarray(u8(c * a[..., None] + np.array([0.20, 0.22, 0.26]) * (1 - a[..., None]))).save(out + '/leaf_pv.jpg', quality=90); print('leaf', [os.path.getsize(f'{out}/leaf_{k}.webp') // 1024 for k in 'cn'], 'KB', c.shape)
