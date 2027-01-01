"""地面贴图：草地、泥路、河卵石、石板大道。都先算高度，再由高度得到法线和遮蔽。除大道外四边都能无缝相接，大道只在前后方向相接。
用法：python ground.py [grass dirt pebble stone rock road pack]，中间文件在 /tmp/at/land，pack 连同 leaf.py 的叶子图集写出 assets/land.js"""
import math, os, sys, numpy as np
from numba import njit
from scipy.ndimage import gaussian_filter, map_coordinates, distance_transform_edt
from PIL import Image

TAU = 2 * math.pi
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mix = lambda a, b, t: a + (b - a) * (t[..., None] if np.ndim(t) == np.ndim(a) - 1 or (np.ndim(t) >= 1 and np.ndim(a) == 1) else t)
C = lambda *v: np.array(v, np.float32)
blur = lambda a, s: gaussian_filter(a, s, mode='wrap')


def fbm(h, w, lo, hi, beta, rng, sy=1.0):
    """频带内的分形噪声，四边相接，输出按均值 0、方差 1。lo hi：整张图里的起伏次数；sy>1 时沿 y 拉长"""
    fy = np.fft.fftfreq(h) * h * sy; fx = np.fft.rfftfreq(w) * w; f = np.hypot(fy[:, None] * (w / h if sy == 1.0 else 1), fx[None]); a = np.where((f >= lo) & (f <= hi), np.maximum(f, 1e-6) ** -beta, 0); z = np.fft.irfft2(a * np.exp(1j * rng.random(a.shape) * TAU), (h, w)); z -= z.mean(); return (z / (z.std() + 1e-12)).astype(np.float32)


def u01(z): return 0.5 + 0.5 * np.tanh(z * 0.9)


@njit(cache=True)
def stamp(H, K, col, rough, x, y, r, asp, rot, hgt, base, flat, ph, amp, c, grain, gx, k, ro, wrapx):
    """放一颗石子：不规则的扁圆顶。比已有的高才盖上去"""
    h, w = H.shape; R = int(r * 1.35 * max(1.0, asp)) + 2; cs = math.cos(rot); sn = math.sin(rot); ix = int(math.floor(x)); iy = int(math.floor(y))
    for j in range(iy - R, iy + R + 1):
        for i in range(ix - R, ix + R + 1):
            if not wrapx and (i < 0 or i >= w): continue
            dx = i + 0.5 - x; dy = j + 0.5 - y; u = (dx * cs + dy * sn) / asp; v = (-dx * sn + dy * cs) * asp; d = math.sqrt(u * u + v * v); a = math.atan2(v, u); q = 1.0
            for m in range(3): q += amp[m] * math.cos((m + 2) * a + ph[m])
            t = d / (r * q)
            if t >= 1: continue
            jj = j % h; ii = i % w; g = grain[(jj * 2 + gx) % h, (ii * 2 + gx * 3) % w]; z = base + hgt * (1 - t ** flat) ** 0.5 + g * hgt * 0.05
            if z > H[jj, ii]:
                H[jj, ii] = z; K[jj, ii] = k; s = 1 + 0.16 * g + 0.10 * (1 - t) - 0.10 * t * t
                for b in range(3): col[jj, ii, b] = c[b] * s
                rough[jj, ii] = ro


@njit(cache=True)
def blades(H, col, X, Y, A, L, W, B, C0, C1, C2, base, rise, grain):
    """一片一片画草叶：沿弯曲的中线走，根暗梢亮，叶脉两侧一明一暗"""
    h, w = H.shape
    for n in range(len(X)):
        x = X[n]; y = Y[n]; a = A[n]; st = int(L[n] * 1.7) + 2; ds = L[n] / st
        for i in range(st):
            t = i / st; a2 = a + B[n] * t * t; x += math.cos(a2) * ds; y += math.sin(a2) * ds; wd = W[n] * min(1.0, 0.55 + t * 2.2) * (1 - t) ** 0.6 * 1.25; z = base[n] + rise[n] * (t ** 0.7) * (1 - 0.35 * t * t); nx = -math.sin(a2); ny = math.cos(a2); m = int(wd * 2) + 1
            for k in range(-m, m + 1):
                q = k / (m + 0.001); px = x + nx * wd * q; py = y + ny * wd * q; ii = int(math.floor(px)) % w; jj = int(math.floor(py)) % h; zz = z - abs(q) * 0.012
                if zz > H[jj, ii]:
                    H[jj, ii] = zz; e = (1.0 + 0.13 * (1 if q > 0 else -1) * (0.4 + 0.6 * t)) * (1 + 0.05 * grain[jj, ii])
                    for b in range(3):
                        c = C0[n, b] + (C1[n, b] - C0[n, b]) * min(1.0, t * 1.9)
                        if t > 0.5: c = c + (C2[n, b] - c) * (t - 0.5) * 2
                        col[jj, ii, b] = c * e


@njit(cache=True)
def leaflets(H, col, X, Y, R, A, Z, CC, hrt):
    """三叶草和小花：每朵由几片心形或椭圆瓣组成"""
    h, w = H.shape
    for n in range(len(X)):
        r = R[n]; k = int(r * 2.3) + 2; nb = 3 if hrt[n] == 0 else 5
        for j in range(-k, k + 1):
            for i in range(-k, k + 1):
                best = 9.0; bu = 0.0; bv = 0.0
                for m in range(nb):
                    a = A[n] + m * 6.28318 / nb; u = i * math.cos(a) + j * math.sin(a); v = -i * math.sin(a) + j * math.cos(a); uu = (u - r * 0.98) / r; vv = v / (r * (0.80 if nb == 3 else 0.55)); d = math.sqrt(uu * uu + vv * vv) + (0.30 * math.exp(-((uu - 0.95) ** 2 + vv * vv) * 6) if nb == 3 else 0.0)
                    if d < best: best = d; bu = uu; bv = vv
                c0 = math.sqrt(i * i + j * j) / r
                if best < 1 or (nb == 5 and c0 < 0.42):
                    jj = (int(Y[n]) + j) % h; ii = (int(X[n]) + i) % w; z = Z[n] - 0.02 * best * best
                    if z > H[jj, ii]:
                        H[jj, ii] = z; s = 0.80 + 0.26 * bu + (0.0 if nb == 5 else 0.22 * math.exp(-((abs(bv) * 0.55 - bu - 0.10) ** 2) * 60)) - 0.10 * abs(bv)
                        if nb == 5 and c0 < 0.42: col[jj, ii, 0] = 0.92; col[jj, ii, 1] = 0.66; col[jj, ii, 2] = 0.12; H[jj, ii] = z + 0.01
                        else:
                            for b in range(3): col[jj, ii, b] = CC[n, b] * s


def normal(H, m, k):
    """H 米，m 每像素米数，k 夸张倍数。y 向下为正"""
    gx = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) / (2 * m) * k; gy = (np.roll(H, -1, 0) - np.roll(H, 1, 0)) / (2 * m) * k; l = np.sqrt(gx * gx + gy * gy + 1); return -gx / l, -gy / l


def occ(H, m, rs=(0.012, 0.035, 0.09), k=(9.0, 6.0, 3.0)):
    """低处被四周挡住的程度"""
    a = np.zeros_like(H)
    for r, q in zip(rs, k): a += np.maximum(blur(H, r / m) - H, 0) * q / r * 0.02
    return np.exp(-a * 3.2)


def ridge(H, m, r=0.006): return np.clip((H - blur(H, r / m)) / r, -1, 1)


def save(name, out, col, H, m, k, rough, q=(82, 64), alpha=None, metal=None, half=False):
    """颜色一张；法线横、竖两块全尺寸，右边一块四分：高度或透明度、粗糙、遮蔽或金属"""
    nx, ny = normal(H, m, k); z = H - H.min(); lo, hi = np.percentile(z, 0.5), np.percentile(z, 99.7); z = np.clip((z - lo) / (hi - lo), 0, 1); a = occ(H, m); u8 = lambda x: np.clip(np.round(x * 255), 0, 255).astype(np.uint8); hf = lambda x: x.reshape(x.shape[0] // 2, 2, x.shape[1] // 2, 2).mean((1, 3)); cl = np.clip(col, 0, 1); Image.fromarray(u8(cl)).save(f'{out}/{name}_c.webp', quality=q[0], method=6)
    P = [z if alpha is None else alpha, rough, a if metal is None else metal, z]; N = [nx * 0.5 + 0.5, ny * 0.5 + 0.5]
    if half: N = [hf(x) for x in N]; P = [hf(x) for x in P]
    Q = np.concatenate([np.concatenate([hf(P[0]), hf(P[1])], 1), np.concatenate([hf(P[2]), hf(P[3])], 1)], 0); Image.fromarray(u8(np.concatenate(N + [Q], 1))).save(f'{out}/{name}_n.webp', quality=q[1], method=6)
    L = nx * -0.55 + ny * -0.45 + np.sqrt(np.clip(1 - nx * nx - ny * ny, 0, 1)) * 0.70; pv = (cl ** 2.2 * (0.30 * a + 0.95 * np.clip(L, 0, 1) * (0.55 + 0.45 * a))[..., None]) ** (1 / 2.2)
    if alpha is not None: pv = pv * alpha[..., None] + C(0.28, 0.36, 0.16) * (1 - alpha[..., None])
    Image.fromarray(u8(pv)).save(f'{out}/{name}_pv.jpg', quality=90); print(name, [round(os.path.getsize(f'{out}/{name}_{s}.webp') / 1024) for s in 'cn'], 'KB', 'col', np.round(cl.reshape(-1, 3).mean(0), 3))


def grass(out, n=1024, S=3.6, seed=3):
    rg = np.random.default_rng(seed); m = S / n; H = 0.010 * fbm(n, n, 2, 60, 1.6, rg) * 0.4; soil = u01(fbm(n, n, 4, 300, 1.0, rg)); col = mix(C(0.150, 0.150, 0.075), C(0.27, 0.235, 0.13), soil).astype(np.float32); H = (H - H.max()).astype(np.float32); gr = fbm(n, n, 60, 500, 0.4, rg); flow = fbm(n, n, 2, 7, 1.2, rg) * 1.7; lush = u01(fbm(n, n, 2, 9, 1.0, rg)); hue = u01(fbm(n, n, 2, 14, 0.9, rg)); K = 44000
    X, Y = rg.random(K) * n, rg.random(K) * n; ix, iy = X.astype(int) % n, Y.astype(int) % n; l = lush[iy, ix]; keep = rg.random(K) < 0.50 + 0.62 * l; X, Y, ix, iy, l = X[keep], Y[keep], ix[keep], iy[keep], l[keep]; k = len(X); ly = np.sort(rg.random(k)); A = flow[iy, ix] + rg.normal(0, 0.95, k); L = (0.040 + 0.075 * rg.random(k) ** 1.4) * (0.62 + 0.62 * l) / m; W = (0.0036 + 0.0030 * rg.random(k)) / m; B = rg.normal(0, 0.8, k); hh = hue[iy, ix] + rg.normal(0, 0.17, k); hh = np.clip(hh, 0, 1); q = rg.random(k)
    c0 = mix(C(0.115, 0.165, 0.055), C(0.150, 0.190, 0.060), hh); c1 = mix(C(0.225, 0.360, 0.100), C(0.350, 0.440, 0.130), hh); c2 = mix(C(0.375, 0.530, 0.165), C(0.560, 0.615, 0.235), hh); dry = q < 0.045; c1[dry] = C(0.47, 0.42, 0.20); c2[dry] = C(0.68, 0.61, 0.34); s = (0.70 + 0.42 * ly + rg.normal(0, 0.07, k))[:, None]
    blades(H, col, X, Y, A, L, W, B, c0 * s, c1 * s, c2 * s, (0.016 + 0.030 * ly) * (0.7 + 0.5 * l), 0.020 + 0.020 * rg.random(k), gr)
    # 三叶草一丛一丛地长，小花零星几朵
    XX, YY, RR, ZZ, CC, HT = [], [], [], [], [], []
    for _ in range(13):
        cx, cy, r = rg.random() * n, rg.random() * n, (0.10 + 0.16 * rg.random()) / m
        for _ in range(int(16 + 34 * rg.random())): a = rg.random() * TAU; d = r * math.sqrt(rg.random()); XX.append(cx + math.cos(a) * d); YY.append(cy + math.sin(a) * d * 0.8); RR.append((0.0095 + 0.0055 * rg.random()) / m); ZZ.append(0.060 + 0.022 * rg.random()); CC.append(np.array([0.185, 0.385, 0.120]) * (0.85 + 0.45 * rg.random())); HT.append(0)
    for _ in range(9):
        cx, cy = rg.random() * n, rg.random() * n; c = [np.array([0.95, 0.94, 0.88]), np.array([0.95, 0.80, 0.28]), np.array([0.72, 0.66, 0.92])][rg.integers(3)]
        for _ in range(int(2 + 6 * rg.random())): XX.append(cx + rg.normal(0, 0.09) / m); YY.append(cy + rg.normal(0, 0.08) / m); RR.append((0.0085 + 0.004 * rg.random()) / m); ZZ.append(0.095); CC.append(c * (0.9 + 0.1 * rg.random())); HT.append(1)
    leaflets(H, col, np.array(XX), np.array(YY), np.array(RR), rg.random(len(XX)) * TAU, np.array(ZZ), np.array(CC), np.array(HT)); H = blur(H, 0.6); a = occ(H, m, (0.008, 0.02, 0.05), (4.0, 3.5, 2.5)); col = col * (0.36 + 0.64 * a[..., None] ** 1.1) * (0.92 + 0.16 * u01(fbm(n, n, 2, 6, 1, rg)))[..., None]; e = ridge(H, m, 0.004)[..., None]; col = col * (1 + 0.16 * e); save('grass', out, col, H, m, 0.62, np.clip(0.86 - 0.10 * lush, 0, 1), (80, 66), half=True)


def pebbles(rg, H, K, col, rough, m, n_, r0, r1, pal, hgt=0.55, base=0.0, flat=2.6, mask=None, ro=(0.55, 0.8), ampl=0.10, gr=None, k0=0, wrapx=True):
    h, w = H.shape; R = np.sort(r0 * (r1 / r0) ** (rg.random(n_) ** 1.5))
    for i, r in enumerate(R[::-1]):
        x, y = rg.random() * w, rg.random() * h
        if mask is not None and rg.random() > mask[int(y) % h, int(x) % w]: continue
        c = pal[rg.integers(len(pal))] * (0.82 + 0.36 * rg.random()); stamp(H, K, col, rough, x, y, r / m, 1 + 0.28 * rg.random(), rg.random() * TAU, r * hgt * (0.7 + 0.5 * rg.random()), base - r * 0.10 + float(H[int(y) % h, int(x) % w]) * 0.25, flat, rg.random(3) * TAU, rg.random(3) * ampl, c.astype(np.float32), gr, int(rg.integers(1 << 16)), k0 + i + 1, ro[0] + (ro[1] - ro[0]) * rg.random(), wrapx)


def dirt(out, n=1024, S=3.2, seed=5):
    rg = np.random.default_rng(seed); m = S / n; b0 = fbm(n, n, 2, 14, 1.5, rg); b1 = fbm(n, n, 10, 90, 1.1, rg); b2 = fbm(n, n, 80, 500, 0.6, rg); H = (0.010 * b0 + 0.0040 * b1 + 0.0011 * b2).astype(np.float32); t = np.clip(0.5 + 0.22 * b0 + 0.16 * b1 + 0.08 * b2, 0, 1); col = mix(C(0.300, 0.215, 0.135), C(0.545, 0.430, 0.290), t).astype(np.float32); wet = ss(0.4, 1.6, fbm(n, n, 2, 9, 1.2, rg)); col = mix(col, col * C(0.72, 0.70, 0.70), wet * 0.7); rough = np.clip(0.93 - 0.16 * wet, 0, 1).astype(np.float32); K = np.zeros((n, n), np.int32); gr = fbm(n, n, 30, 500, 0.7, rg)
    # 踩实的硬皮裂成小块
    cr = np.abs(fbm(n, n, 6, 26, 0.9, rg)); cr2 = np.abs(fbm(n, n, 8, 34, 0.9, rg)); mk = ss(0.2, 1.2, fbm(n, n, 2, 8, 1, rg)); c = np.maximum(ss(0.05, 0.0, cr), ss(0.045, 0.0, cr2)) * mk; H -= c * 0.0045; col = col * (1 - 0.34 * c[..., None])
    pal = np.array([[0.50, 0.475, 0.43], [0.42, 0.41, 0.395], [0.60, 0.555, 0.47], [0.47, 0.385, 0.30], [0.55, 0.53, 0.50], [0.38, 0.36, 0.35]]); grp = ss(-0.6, 1.3, fbm(n, n, 2, 10, 1, rg)) * 0.95 + 0.05
    pebbles(rg, H, K, col, rough, m, 5200, 0.0045, 0.012, pal * 0.92, 0.50, mask=grp, gr=gr); pebbles(rg, H, K, col, rough, m, 780, 0.012, 0.030, pal, 0.50, mask=grp, gr=gr, k0=6000); pebbles(rg, H, K, col, rough, m, 42, 0.034, 0.072, pal, 0.42, mask=np.clip(grp * 1.4, 0, 1), gr=gr, k0=7000)
    # 零星草芽和枯枝
    k = 1500; s0 = ss(0.5, 1.5, fbm(n, n, 2, 12, 1, rg)); X, Y = rg.random(k * 6) * n, rg.random(k * 6) * n; kp = rg.random(k * 6) < s0[Y.astype(int), X.astype(int)] * 0.8; X, Y = X[kp], Y[kp]; k = len(X); hh = rg.random(k); sh = (0.75 + 0.4 * rg.random(k))[:, None]; blades(H, col, X, Y, rg.random(k) * TAU, (0.022 + 0.045 * rg.random(k)) / m, (0.0028 + 0.002 * rg.random(k)) / m, rg.normal(0, 0.8, k), mix(C(0.16, 0.19, 0.07), C(0.24, 0.22, 0.10), hh) * sh, mix(C(0.29, 0.41, 0.13), C(0.50, 0.46, 0.21), hh) * sh, mix(C(0.43, 0.56, 0.19), C(0.70, 0.63, 0.35), hh) * sh, np.full(k, 0.014), 0.012 + 0.012 * rg.random(k), gr)
    k = 60; blades(H, col, rg.random(k) * n, rg.random(k) * n, rg.random(k) * TAU, (0.05 + 0.09 * rg.random(k)) / m, (0.0022 + 0.0015 * rg.random(k)) / m, rg.normal(0, 0.5, k), np.tile(C(0.20, 0.13, 0.08), (k, 1)), np.tile(C(0.30, 0.20, 0.12), (k, 1)), np.tile(C(0.38, 0.27, 0.17), (k, 1)), np.full(k, 0.016), np.full(k, 0.004), gr)
    a = occ(H, m); col = col * (0.42 + 0.58 * a[..., None]) * (1 + 0.14 * ridge(H, m, 0.005)[..., None]); save('dirt', out, col, H, m, 1.0, rough, (82, 72), half=True)


def pebble(out, n=1024, S=3.0, seed=8):
    rg = np.random.default_rng(seed); m = S / n; H = (0.004 * fbm(n, n, 4, 200, 1.0, rg) - 0.03).astype(np.float32); col = np.zeros((n, n, 3), np.float32) + C(0.30, 0.25, 0.18); rough = np.full((n, n), 0.7, np.float32); K = np.zeros((n, n), np.int32); gr = fbm(n, n, 24, 500, 0.8, rg)
    pal = np.array([[0.47, 0.48, 0.47], [0.36, 0.39, 0.42], [0.60, 0.55, 0.45], [0.73, 0.70, 0.62], [0.50, 0.385, 0.30], [0.42, 0.44, 0.39], [0.55, 0.52, 0.47], [0.31, 0.33, 0.35]])
    pebbles(rg, H, K, col, rough, m, 5200, 0.010, 0.022, pal * 0.86, 0.55, -0.012, 2.4, gr=gr, ro=(0.35, 0.6)); pebbles(rg, H, K, col, rough, m, 1500, 0.024, 0.048, pal, 0.50, -0.004, 2.6, gr=gr, k0=6000, ro=(0.3, 0.55)); pebbles(rg, H, K, col, rough, m, 190, 0.052, 0.100, pal, 0.44, 0.0, 2.8, gr=gr, k0=9000, ro=(0.3, 0.55)); pebbles(rg, H, K, col, rough, m, 16, 0.12, 0.19, pal * 0.95, 0.36, 0.0, 3.2, gr=gr, k0=9900, ro=(0.35, 0.55))
    a = occ(H, m, (0.014, 0.04, 0.1), (9, 7, 4)); col = col * (0.30 + 0.70 * a[..., None]) * (1 + 0.12 * ridge(H, m, 0.007)[..., None]); save('pebble', out, col, H, m, 0.9, rough, (80, 72), half=True)


def road(out, w=1024, h=2048, S=8.4, seed=11):
    """大道：不规则石板，中间踩得发亮，两侧路缘石有的断了、有的没了，泥和草从缺口里长进来。每 16.8 米一块圆形雕花石"""
    rg = np.random.default_rng(seed); m = S / w; LZ = h * m; yy, xx = np.meshgrid((np.arange(h) + 0.5) * m, (np.arange(w) + 0.5) * m - S / 2, indexing='ij'); ax = np.abs(xx); n1 = fbm(h, w, 2, 10, 1.2, rg); n2 = fbm(h, w, 12, 90, 0.9, rg); n3 = fbm(h, w, 90, 500, 0.5, rg); wx = xx + 0.020 * fbm(h, w, 2, 9, 1.2, rg) + 0.0030 * n2; wz = yy + 0.020 * fbm(h, w, 2, 9, 1.2, rg) + 0.0030 * fbm(h, w, 12, 90, 0.9, rg)
    D = np.full((h, w), 9.0, np.float32); I = np.zeros((h, w), np.int32); info = [(0, 0, 0, 0, 0)]; MZ, MR = LZ / 2, 1.72
    def box(cx, cz, hx, hz, rot, r, kind):
        k = len(info); info.append((cx, cz, rg.random(), rg.random(), kind)); R = math.hypot(hx, hz) + 0.05; x0, x1 = max(0, int((cx - R + S / 2) / m)), min(w, int((cx + R + S / 2) / m) + 1); z0, z1 = int((cz - R) / m), int((cz + R) / m) + 1; js = np.arange(z0, z1); jw = js % h; X = wx[jw][:, x0:x1] - cx; Z = wz[jw][:, x0:x1] - cz; Z = Z - np.round(Z / LZ) * LZ; c, s = math.cos(rot), math.sin(rot); u, v = X * c + Z * s, -X * s + Z * c; qx, qz = np.abs(u) - hx + r, np.abs(v) - hz + r; d = np.hypot(np.maximum(qx, 0), np.maximum(qz, 0)) + np.minimum(np.maximum(qx, qz), 0) - r; sub = D[jw][:, x0:x1]; t = d < sub; sub = np.where(t, d, sub); D[jw[:, None], np.arange(x0, x1)[None]] = sub; I[jw[:, None], np.arange(x0, x1)[None]] = np.where(t, k, I[jw][:, x0:x1])
    # 石板：一排一排，宽窄不一，错缝；靠边的有些已经缺了
    zs = [0.0]
    while zs[-1] < LZ - 0.98: zs.append(zs[-1] + 0.56 + 0.44 * rg.random())
    zs = np.array(zs) * LZ / (zs[-1] + 0.80); zs = np.append(zs, LZ)
    for j in range(len(zs) - 1):
        z0, z1 = zs[j], zs[j + 1]; x = -3.42 + 0.0 * rg.random(); cuts = [x]
        while x < 3.42 - 0.62: x += 0.62 + 0.80 * rg.random() ** 1.2; cuts.append(min(x, 3.42))
        if cuts[-1] < 3.42: cuts.append(3.42) if 3.42 - cuts[-1] > 0.35 else cuts.__setitem__(-1, 3.42)
        for a, b in zip(cuts[:-1], cuts[1:]):
            cx, cz = (a + b) / 2, (z0 + z1) / 2; dm = math.hypot(cx, cz - MZ)
            if dm < MR - 0.15: continue
            edge = abs(cx) / 3.4
            if rg.random() < 0.34 * max(0, edge - 0.62) / 0.38: 
                for _ in range(rg.integers(1, 4)): box(cx + rg.normal(0, 0.16), cz + rg.normal(0, 0.12), 0.07 + 0.10 * rg.random(), 0.06 + 0.08 * rg.random(), rg.random() * 3, 0.03, 2)
                continue
            parts = [(cx, cz, (b - a) / 2, (z1 - z0) / 2)]
            if rg.random() < 0.20 and b - a > 0.8: f = 0.35 + 0.3 * rg.random(); parts = [(a + (b - a) * f / 2, cz, (b - a) * f / 2, (z1 - z0) / 2), (a + (b - a) * (1 + f) / 2, cz, (b - a) * (1 - f) / 2, (z1 - z0) / 2)] if rg.random() < 0.5 else [(cx, z0 + (z1 - z0) * f / 2, (b - a) / 2, (z1 - z0) * f / 2), (cx, z0 + (z1 - z0) * (1 + f) / 2, (b - a) / 2, (z1 - z0) * (1 - f) / 2)]
            for px, pz, hx, hz in parts: box(px + rg.normal(0, 0.006), pz + rg.normal(0, 0.006), hx - 0.013 - 0.006 * rg.random(), hz - 0.013 - 0.006 * rg.random(), rg.normal(0, 0.012 + 0.03 * max(0, edge - 0.7)), 0.035 + 0.03 * rg.random(), 1)
    # 路缘石
    for sd in (-1, 1):
        z = rg.random() * 0.5; zz = [z]
        while zz[-1] < z + LZ - 1.1: zz.append(zz[-1] + 0.95 + 0.75 * rg.random())
        zz[-1] = z + LZ if z + LZ - zz[-1] < 0.6 else zz[-1]; zz = zz if zz[-1] == z + LZ else zz + [z + LZ]
        for a, b in zip(zz[:-1], zz[1:]):
            r = rg.random()
            if r < 0.13: continue
            box(sd * (3.66 + rg.normal(0, 0.018)), (a + b) / 2 % LZ, 0.205, (b - a) / 2 - 0.018, rg.normal(0, 0.015 if r > 0.3 else 0.07), 0.045, 3)
    # 圆形雕花石：外圈十六块弧形石，里面是陶轮和火焰纹
    X, Z = wx, wz - MZ; rr = np.hypot(X, Z); an = np.arctan2(X, Z); md = rr < MR; D[md] = 9; k0 = len(info)
    for i in range(16): info.append((math.sin((i + .5) / 16 * TAU) * 1.5, MZ + math.cos((i + .5) / 16 * TAU) * 1.5, rg.random(), rg.random(), 4))
    kd = len(info); info.append((0, MZ, 0.45, 0.6, 5)); f = (an / TAU * 16) % 1; ring = np.maximum(np.maximum(1.31 - rr, rr - 1.70), np.maximum(-f, f - 1) * 0.4); ring = np.maximum(ring, 0.012 - np.minimum(f, 1 - f) / 16 * TAU * rr); D = np.where(md & (ring < D), ring, D); I = np.where(md & (ring < 0.1) & (rr > 1.29), k0 + np.floor((an / TAU * 16) % 16).astype(int) % 16, I); dc = rr - 1.28; t = md & (rr < 1.295); D = np.where(t, dc, D); I = np.where(t, kd, I); D = D.astype(np.float32)
    info = np.array(info, np.float32); kd_ = info[I, 4].astype(int); r1, r2 = info[I, 2], info[I, 3]; cx, cz = info[I, 0], info[I, 1]
    # 磕掉的边角、裂纹、麻点
    chip = ss(0.55, 1.5, fbm(h, w, 14, 60, 0.8, rg)) * 0.030 * (0.5 + 0.9 * ss(1.5, 3.2, ax)); d = D + chip * ss(-0.10, 0, D) + 0.0035 * n2 * 0.6; on = ss(0.004, -0.006, d); bev = 1 - np.clip(1 + d / 0.030, 0, 1) ** 2.2; bev = np.where(d < 0, bev, 0)
    th = r2 * 6.28; cr = np.abs((xx - cx) * np.cos(th) + (yy - cz - np.round((yy - cz) / LZ) * LZ) * np.sin(th) + 0.045 * n1 + 0.012 * n2); crk = ss(0.0065, 0.0015, cr) * (r1 > 0.84) * (kd_ == 1) * ss(-0.0, -0.03, d); pit = ss(1.35, 2.1, fbm(h, w, 60, 240, 0.4, rg))
    tilt = ((r1 - 0.5) * (xx - cx) + (r2 - 0.5) * (yy - cz - np.round((yy - cz) / LZ) * LZ)) * 0.030; H = on * (0.030 * bev + 0.012 + tilt * bev + (r2 - 0.5) * 0.008 + 0.0018 * n1 + 0.0011 * n2 + 0.0005 * n3 - 0.0060 * crk - 0.0022 * pit); H = np.where(kd_ == 3, H + on * 0.022 * bev, H)
    # 雕花
    def petal(k, r0, r1_, wd, ph): a = ((an + ph) / TAU * k) % 1 - 0.5; t = np.clip((rr - r0) / (r1_ - r0), 0, 1); half = wd * np.sin(t ** 0.75 * math.pi) ** 0.8; e = np.abs(a) * TAU / k * rr - half; return np.where((rr > r0) & (rr < r1_), e, 0.05)
    car = np.zeros((h, w), np.float32); inlay = np.zeros((h, w), np.float32)
    for e, z in ((petal(8, 0.42, 1.16, 0.155, 0), 1.0), (petal(8, 0.50, 1.02, 0.080, 0), -0.6), (petal(8, 0.62, 1.20, 0.095, TAU / 16), 0.7)): car += z * ss(0.006, -0.012, e)
    sp = (an / TAU * 3 + np.log(np.maximum(rr, 0.03) / 0.4) * 0.95) % 1; car += ss(0.10, 0.20, np.abs(sp - 0.5)) * (rr < 0.36) * (rr > 0.05); 
    for r0, wd in ((0.395, 0.022), (1.225, 0.026)): e = np.abs(rr - r0) - wd; inlay = np.maximum(inlay, ss(0.004, -0.004, e))
    inlay = np.maximum(inlay, ss(0.004, -0.004, np.abs(petal(8, 0.42, 1.16, 0.155, 0)) - 0.011) * (rr > 0.43) * (rr < 1.15)); kc = kd_ == 5; H = H + kc * on * (0.0085 * np.clip(car, -1, 1.4) - 0.004 * inlay); rk = (kd_ == 4); e = np.abs(np.abs(((an / TAU * 16) % 1) - 0.5) * TAU / 16 * rr - 0.13) + np.abs(rr - 1.505) * 0.9 - 0.10; H = H - rk * on * 0.006 * ss(0.010, -0.004, np.abs(e) - 0.010); curb = kd_ == 3; gv = np.abs(np.abs(ax - 3.66) - 0.115) - 0.012; H = H - curb * on * 0.006 * ss(0.006, -0.004, gv)
    # 石色：浅灰里带暖带冷，中间踩亮、两边长青苔
    pal = np.array([[0.520, 0.510, 0.480], [0.590, 0.565, 0.510], [0.490, 0.496, 0.492], [0.610, 0.575, 0.495], [0.500, 0.475, 0.430], [0.555, 0.550, 0.535]], np.float32); q = r1 * 5.999; i0 = q.astype(int); base = pal[i0]; base = mix(base, pal[(i0 + 2) % 6], (r2 * 0.45).astype(np.float32)); tone = 1 + 0.075 * n1 + 0.060 * n2 + 0.045 * n3 + (r2 - 0.5) * 0.17; col = base * tone[..., None]; col = np.where(curb[..., None], col * C(1.05, 1.03, 0.99), col); col = np.where((kc | rk)[..., None], mix(col, C(0.60, 0.575, 0.52) * tone[..., None], np.full((h, w), 0.72, np.float32)), col)
    stain = ss(0.5, 1.8, fbm(h, w, 3, 24, 1.0, rg)); col = mix(col, col * C(0.78, 0.74, 0.66), stain * 0.65); worn = ss(2.5, 0.4, ax + 0.22 * n1); col = col * (0.93 + 0.13 * worn)[..., None]; lich = ss(1.7, 2.3, fbm(h, w, 20, 110, 0.6, rg)) * ss(0.8, 2.6, ax); col = mix(col, np.broadcast_to(C(0.66, 0.66, 0.52), col.shape), lich * 0.45); col = col * (1 - 0.42 * crk - 0.13 * pit)[..., None]; col = mix(col, np.broadcast_to(C(0.655, 0.500, 0.250), col.shape), inlay * kc * on * (0.80 + 0.10 * n2).clip(0, 1)); car_d = kc * ss(0.0, -0.0022, H - blur(H, 0.02 / m)); col = col * (1 - 0.18 * car_d)[..., None]
    rough = 0.80 - 0.20 * worn + 0.05 * n2 - inlay * kc * 0.34; metal = inlay * kc * on
    # 缝里的泥、砾石和青苔
    g = fbm(h, w, 4, 60, 1.0, rg); sh = 0.003 * g + 0.0012 * n2 + 0.0008 * n3 + 0.004 * ss(2.2, 3.6, ax); sc = mix(C(0.235, 0.190, 0.125), C(0.430, 0.350, 0.240), np.clip(0.45 + 0.2 * g + 0.10 * n2 + 0.22 * ss(2.4, 3.8, ax), 0, 1)); H = np.where(on > 0.5, np.maximum(H, sh), sh * 1.0 + H * 0.3).astype(np.float32); k_ = on[..., None]; col = (sc * (1 - k_) + col * k_).astype(np.float32); rough = np.clip(0.95 * (1 - on) + rough * on, 0.2, 1).astype(np.float32)
    K = np.zeros((h, w), np.int32); free = (1 - on) * (0.18 + 0.82 * ss(2.9, 3.7, ax)); pp = np.array([[0.50, 0.475, 0.43], [0.58, 0.545, 0.47], [0.42, 0.41, 0.395], [0.55, 0.53, 0.50]]); pebbles(rg, H, K, col, rough, m, 26000, 0.007, 0.024, pp, 0.5, 0.0, mask=free, gr=n2.astype(np.float32), wrapx=False)
    moss = ss(-0.028, 0.004, d) * ss(-0.2, 1.2, fbm(h, w, 3, 22, 0.9, rg) + 0.9 * ss(1.2, 3.4, ax) - 0.55); moss = np.maximum(moss * 0.85, (1 - on) * ss(0.2, 1.3, fbm(h, w, 4, 26, 0.9, rg) + 0.7 * ss(1.8, 3.6, ax) - 0.4) * 0.9); mc = mix(C(0.205, 0.265, 0.085), C(0.375, 0.430, 0.150), np.clip(0.5 + 0.25 * n2 + 0.2 * n3, 0, 1)); col = mix(col, mc, moss * 0.82); H = H + moss * (0.0028 + 0.0014 * n3); metal = metal * (1 - moss)
    # 从缝里和路边长出来的草
    cand = 60000; X, Y = rg.random(cand) * w, rg.random(cand) * h; ix, iy = X.astype(int), Y.astype(int); p = (1 - on[iy, ix]) * (0.05 + 0.75 * ss(2.7, 3.9, ax[iy, ix])) * ss(-0.3, 1.0, fbm(h, w, 3, 24, 1, rg)[iy, ix] + 0.4) + ss(3.80, 4.05, ax[iy, ix]) * 0.9; kp = rg.random(cand) < p; X, Y, ix, iy = X[kp], Y[kp], ix[kp], iy[kp]; k = len(X); hh = rg.random(k); sb = (0.78 + 0.40 * rg.random(k))[:, None]; tw = ss(3.2, 4.0, ax[iy, ix]); X = np.clip(X, 6, w - 7); blades(H, col, X, Y, rg.random(k) * TAU, (0.030 + 0.045 * rg.random(k) + 0.035 * tw) / m * 0.8, (0.0042 + 0.003 * rg.random(k)) / m, rg.normal(0, 0.8, k), mix(C(0.12, 0.165, 0.055), C(0.17, 0.19, 0.07), hh) * sb, mix(C(0.24, 0.37, 0.11), C(0.38, 0.44, 0.15), hh) * sb, mix(C(0.40, 0.54, 0.18), C(0.58, 0.60, 0.26), hh) * sb, np.full(k, 0.016), 0.016 + 0.016 * rg.random(k), n2.astype(np.float32))
    a = occ(H, m, (0.02, 0.05, 0.12), (8, 6, 3)); col = col * (0.40 + 0.60 * a[..., None]) * (1 + 0.15 * ridge(H, m, 0.012)[..., None]); al = ss(4.12, 3.80, ax + 0.16 * fbm(h, w, 6, 60, 0.8, rg) + 0.10 * fbm(h, w, 3, 12, 0.8, rg)); al = np.clip(al, 0, 1) * ss(4.2, 4.1, ax); save('road', out, col, H, m, 1.25, np.clip(rough, 0.2, 1), (80, 52), alpha=al, metal=metal)


def stone(out, n=1024, S=6.4, seed=21):
    """基地里的方石地面：石头更整齐，缝更细，四边都能相接"""
    rg = np.random.default_rng(seed); m = S / n; yy, xx = np.meshgrid((np.arange(n) + 0.5) * m, (np.arange(n) + 0.5) * m, indexing='ij'); n1 = fbm(n, n, 2, 8, 1.2, rg); n2 = fbm(n, n, 12, 90, 0.9, rg); n3 = fbm(n, n, 90, 500, 0.5, rg); wx = xx + 0.010 * fbm(n, n, 2, 8, 1.2, rg) + 0.002 * n2; wz = yy + 0.010 * fbm(n, n, 2, 8, 1.2, rg) + 0.002 * fbm(n, n, 12, 90, 0.9, rg); D = np.full((n, n), 9.0, np.float32); I = np.zeros((n, n), np.int32); info = [(0, 0, 0, 0)]; zs = np.linspace(0, S, 9)
    for j in range(8):
        z0, z1 = zs[j], zs[j + 1]; w = 0.62 + 0.72 * rg.random(16); w = w[:np.searchsorted(np.cumsum(w), S - 0.4) + 1]; xs = np.concatenate([[0], np.cumsum(w)]) * S / w.sum() + rg.random() * 0.8
        for a, b in zip(xs[:-1], xs[1:]):
            k = len(info); cx, cz = (a + b) / 2, (z0 + z1) / 2; hx, hz = (b - a) / 2 - 0.010, (z1 - z0) / 2 - 0.010; info.append((cx, cz, rg.random(), rg.random())); X = wx - cx; X -= np.round(X / S) * S; Z = wz - cz; Z -= np.round(Z / S) * S; r = 0.028; qx, qz = np.abs(X) - hx + r, np.abs(Z) - hz + r; d = np.hypot(np.maximum(qx, 0), np.maximum(qz, 0)) + np.minimum(np.maximum(qx, qz), 0) - r; t = d < D; D = np.where(t, d, D); I = np.where(t, k, I)
    info = np.array(info, np.float32); r1, r2 = info[I, 2], info[I, 3]; X = xx - info[I, 0]; X -= np.round(X / S) * S; Z = yy - info[I, 1]; Z -= np.round(Z / S) * S; chip = ss(0.8, 1.7, fbm(n, n, 14, 60, 0.8, rg)) * 0.022; d = D + chip * ss(-0.08, 0, D) + 0.002 * n2; on = ss(0.004, -0.005, d); bev = np.where(d < 0, 1 - np.clip(1 + d / 0.024, 0, 1) ** 2.2, 0); pit = ss(1.4, 2.1, fbm(n, n, 60, 240, 0.4, rg)); gv = np.abs(d + 0.075) - 0.006; gr = ss(0.004, -0.004, gv) * (r1 > 0.62) * on
    H = (on * (0.022 * bev + 0.010 + ((r1 - 0.5) * X + (r2 - 0.5) * Z) * 0.016 * bev + 0.0012 * n1 + 0.0009 * n2 + 0.0004 * n3 - 0.0018 * pit - 0.0045 * gr) + (1 - on) * (0.0016 * n2 + 0.0008 * n3)).astype(np.float32); pal = np.array([[0.545, 0.535, 0.505], [0.600, 0.580, 0.530], [0.505, 0.508, 0.500], [0.620, 0.590, 0.520], [0.575, 0.570, 0.555]], np.float32); q = (r1 * 4.999).astype(int); tone = 1 + 0.06 * n1 + 0.05 * n2 + 0.04 * n3 + (r2 - 0.5) * 0.15; col = pal[q] * tone[..., None]; st = ss(0.6, 1.9, fbm(n, n, 3, 20, 1.0, rg)); col = mix(col, col * C(0.80, 0.77, 0.70), st * 0.6) * (1 - 0.12 * pit - 0.22 * gr)[..., None]; sc = mix(C(0.235, 0.195, 0.135), C(0.40, 0.335, 0.235), np.clip(0.5 + 0.2 * n2, 0, 1)); col = (sc * (1 - on[..., None]) + col * on[..., None]).astype(np.float32); moss = np.maximum(ss(-0.018, 0.004, d) * ss(0.4, 1.6, fbm(n, n, 3, 16, 0.9, rg)), 0); col = mix(col, mix(C(0.205, 0.265, 0.085), C(0.375, 0.430, 0.150), np.clip(0.5 + 0.25 * n2 + 0.2 * n3, 0, 1)), moss * 0.8); H = (H + moss * 0.002).astype(np.float32); rough = np.clip(0.95 * (1 - on) + (0.66 + 0.06 * n2 + 0.10 * st) * on, 0.2, 1).astype(np.float32); a = occ(H, m, (0.02, 0.05, 0.12), (8, 6, 3)); col = col * (0.42 + 0.58 * a[..., None]) * (1 + 0.14 * ridge(H, m, 0.012)[..., None]); save('stone', out, col, H, m, 1.2, rough, (82, 70), half=True)


@njit(cache=True)
def facets(n, gx, gy, J, T, O, cur, sgn, Z, E, I):
    """一层石面：每格一个倾斜的面，sgn=1 取最高（面与面之间是沟），sgn=-1 取最低（面与面之间是棱）。E 为到交界处的高差"""
    for j in range(n):
        for i in range(n):
            u = (i + 0.5) / n * gx; v = (j + 0.5) / n * gy; a = int(math.floor(u)); b = int(math.floor(v)); z1 = -1e9; z2 = -1e9; k1 = 0
            for y in range(b - 2, b + 3):
                for x in range(a - 2, a + 3):
                    k = (y % gy) * gx + x % gx; dx = u - x - J[k, 0]; dy = v - y - J[k, 1]; z = O[k] + T[k, 0] * dx + T[k, 1] * dy - cur * (dx * dx + dy * dy)
                    if z > z1: z2 = z1; z1 = z; k1 = k
                    elif z > z2: z2 = z
            Z[j, i] = z1 * sgn; E[j, i] = z1 - z2; I[j, i] = k1


def rock(out, n=1024, S=3.7, seed=31):
    """崖壁：斧劈出来的竖向石面，大面套小面，裂缝里积土、棱上磨亮，缀地衣"""
    rg = np.random.default_rng(seed); m = S / n; Y, X = np.meshgrid(np.arange(n), np.arange(n), indexing='ij'); wx, wy = fbm(n, n, 2, 10, 1.3, rg) * 14 + fbm(n, n, 10, 60, 1.0, rg) * 3.0, fbm(n, n, 2, 10, 1.3, rg) * 14 + fbm(n, n, 10, 60, 1.0, rg) * 3.0
    def lay(gx, gy, tilt, off, cur, sgn, w=1.0):
        k = gx * gy; J = 0.5 + (rg.random((k, 2)) - 0.5) * 0.9; T = rg.normal(0, tilt, (k, 2)); O = rg.normal(0, off, k); Z, E, I = np.zeros((n, n), np.float32), np.zeros((n, n), np.float32), np.zeros((n, n), np.int32); facets(n, gx, gy, J, T, O, cur, sgn, Z, E, I); q = [(Y + wy * w) % n, (X + wx * w) % n]; f = lambda a, o: map_coordinates(a, q, order=o, mode='grid-wrap'); return f(Z, 1), f(E, 1), f(I, 0), rg.random(k)
    Z1, E1, I1, r1 = lay(4, 3, 0.55, 0.22, 0.9, 1); Z2, E2, I2, r2 = lay(9, 6, 0.75, 0.22, 0.8, -1); Z3, E3, I3, r3 = lay(24, 13, 0.8, 0.25, 0.7, 1, 0.7); Z4, E4, I4, r4 = lay(56, 26, 0.9, 0.3, 0.6, -1, 0.5)
    st = fbm(n, n, 40, 400, 0.8, rg, 5.0); n1 = fbm(n, n, 3, 24, 1.1, rg); n2 = fbm(n, n, 24, 160, 0.9, rg); n3 = fbm(n, n, 160, 512, 0.4, rg); ck = ss(0.045, 0.004, E1) * ss(-0.8, 0.6, n1); ck2 = ss(0.05, 0.006, E2) * ss(0.1, 1.2, fbm(n, n, 3, 16, 1.0, rg)); H = (0.200 * Z1 + 0.150 * Z2 + 0.062 * Z3 + 0.0150 * Z4 + 0.0010 * st + 0.0016 * n2 + 0.0005 * n3 - 0.060 * ck - 0.020 * ck2).astype(np.float32); t = u01((H - blur(H, 70)) / 0.050); a1, a2, a3 = r1[I1.astype(int)], r2[I2.astype(int)], r3[I3.astype(int)]
    col = mix(C(0.300, 0.285, 0.280), C(0.590, 0.560, 0.510), t); col = col * (0.86 + 0.14 * a1 + 0.16 * a2 + 0.10 * a3)[..., None] * (1 + 0.040 * n2 + 0.020 * st + 0.018 * n3)[..., None]; w = u01(1.2 * n1 + 0.5 * n2) * 0.75 + a3 * 0.25; col = mix(col, col * C(1.09, 0.96, 0.80), ss(0.45, 0.9, w) * 0.7); col = mix(col, col * C(0.92, 0.99, 1.08), ss(0.45, 0.1, w) * 0.6)
    li = ss(1.0, 1.7, fbm(n, n, 8, 60, 0.9, rg)) * ss(0.35, 0.7, t); col = mix(col, C(0.60, 0.61, 0.47), li * 0.40); mo = ss(0.55, 0.15, t) * ss(0.2, 1.5, fbm(n, n, 3, 20, 1.0, rg)); col = mix(col, mix(C(0.20, 0.25, 0.09), C(0.36, 0.42, 0.16), u01(n2 + 0.6 * n3)), mo * 0.55); a = occ(H, m, (0.02, 0.07, 0.20), (9, 6, 4)); rd = ridge(H, m, 0.014); nx, ny = normal(H, m, 0.62); col = col * (0.34 + 0.66 * a[..., None]) * (1 + 0.40 * rd[..., None]) * (1 + 0.42 * ny)[..., None] * (1 - 0.45 * np.maximum(ck, ck2 * 0.7))[..., None]; rough = np.clip(0.86 - 0.12 * t + 0.05 * n2 + 0.10 * mo, 0.3, 1).astype(np.float32); save('rock', out, col, H, m, 0.62, rough, (80, 72), half=True)


def pack(out, js):
    """全部贴图写进一个 js，直接双击网页也能用"""
    import base64; b = lambda f: base64.b64encode(open(f, 'rb').read()).decode(); T = ['grass', 'dirt', 'pebble', 'stone', 'rock', 'road', 'leaf']; open(js, 'w').write('M.LAND={' + ','.join(f"{n}:['{b(f'{out}/{n}_c.webp')}','{b(f'{out}/{n}_n.webp')}']" for n in T) + '};\n'); print('land.js', os.path.getsize(js) // 1024, 'KB')


if __name__ == '__main__':
    a = [x for x in sys.argv[1:] if not x.startswith('--')]; out = '/tmp/at/land'; os.makedirs(out, exist_ok=True)
    for n in a or ['grass', 'dirt', 'pebble', 'stone', 'rock', 'road']: pack(out, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../assets/land.js')) if n == 'pack' else globals()[n](out)
