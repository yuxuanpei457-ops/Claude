"""三维流体：爆炸、火苗、尘团。算完从镜头的角度拍成一格一格的动画。

速度场放在格子中心，用谱方法解压力：水平两个方向是周期的，竖直方向上下都是滑动墙，所以气浪碰到地面会贴地散开。
用法：python fluid.py boom|fire|puff 输出.npy
输出是 [帧, 高, 宽, 3]：覆盖、热度、受光，都已经乘过覆盖。
"""
import sys, time
import numpy as np, scipy.fft as F
from numba import njit, prange

N = 104


@njit(parallel=True, fastmath=True, cache=True)
def advect(q, u, v, w, dt, damp):
    n = q.shape[0]
    o = np.empty_like(q)
    for i in prange(n):
        for j in range(n):
            for k in range(n):
                x = i - dt * u[i, j, k]
                y = j - dt * v[i, j, k]
                z = k - dt * w[i, j, k]
                y = min(max(y, 0.0), n - 1.001)
                x = min(max(x, 0.0), n - 1.001)
                z = min(max(z, 0.0), n - 1.001)
                a, b, c = int(x), int(y), int(z)
                fx, fy, fz = x - a, y - b, z - c
                s = 0.0
                lo, hi = 1e9, -1e9
                for d in range(8):
                    da, db, dc = d & 1, (d >> 1) & 1, (d >> 2) & 1
                    p = q[a + da, b + db, c + dc]
                    s += p * (fx if da else 1 - fx) * (fy if db else 1 - fy) * (fz if dc else 1 - fz)
                o[i, j, k] = s * damp
    return o


@njit(parallel=True, fastmath=True, cache=True)
def correct(q, q1, q0, u, v, w, dt):
    """MacCormack 修正：补回被插值抹掉的细节，并限制在邻近格子的范围里。"""
    n = q.shape[0]
    o = np.empty_like(q)
    for i in prange(n):
        for j in range(n):
            for k in range(n):
                x = min(max(i - dt * u[i, j, k], 0.0), n - 1.001)
                y = min(max(j - dt * v[i, j, k], 0.0), n - 1.001)
                z = min(max(k - dt * w[i, j, k], 0.0), n - 1.001)
                a, b, c = int(x), int(y), int(z)
                fx, fy, fz = x - a, y - b, z - c
                lo, hi, s = 1e9, -1e9, 0.0
                for d in range(8):
                    da, db, dc = d & 1, (d >> 1) & 1, (d >> 2) & 1
                    p = q[a + da, b + db, c + dc]
                    e = 0.5 * (p - q0[a + da, b + db, c + dc])
                    s += e * (fx if da else 1 - fx) * (fy if db else 1 - fy) * (fz if dc else 1 - fz)
                    if p < lo:
                        lo = p
                    if p > hi:
                        hi = p
                r = q1[i, j, k] + s
                o[i, j, k] = min(max(r, lo), hi)
    return o


def carry(q, u, v, w, dt, sharp=True):
    a = advect(q, u, v, w, dt, 1.0)
    if not sharp:
        return a
    b = advect(a, u, v, w, -dt, 1.0)
    return correct(q, a, b, u, v, w, dt)


kx = 2 * np.pi * np.fft.fftfreq(N).astype(np.float32)
kz = 2 * np.pi * np.fft.rfftfreq(N).astype(np.float32)
ky = (np.pi * np.arange(N) / N).astype(np.float32)
KX, KY, KZ = kx[:, None, None], ky[None, :, None], kz[None, None, :]
K2 = KX ** 2 + KY ** 2 + KZ ** 2
K2[0, 0, 0] = 1
W = 4


def hat(q, odd=False):
    a = F.dst(q, 2, axis=1, workers=W, norm='ortho') if odd else F.dct(q, 2, axis=1, workers=W, norm='ortho')
    if odd:  # 正弦项从 1 开始，挪一格和余弦项对齐
        b = np.zeros_like(a); b[:, 1:] = a[:, :-1]; a = b
    return F.rfft2(a, axes=(0, 2), workers=W)


def back(h, odd=False):
    a = F.irfft2(h, s=(N, N), axes=(0, 2), workers=W)
    if odd:
        b = np.zeros_like(a); b[:, :-1] = a[:, 1:]; a = b
        return F.idst(a, 2, axis=1, workers=W, norm='ortho').astype(np.float32)
    return F.idct(a, 2, axis=1, workers=W, norm='ortho').astype(np.float32)


def project(u, v, w, div):
    """去掉多余的散度，只留下 div 指定的膨胀。"""
    a, b, c, d = hat(u), hat(v, True), hat(w), hat(div)
    g = (1j * KX * a + KY * b + 1j * KZ * c - d) / K2
    g[0, 0, 0] = 0
    return back(a + 1j * KX * g), back(b - KY * g, True), back(c + 1j * KZ * g)


def grad(q, ax):
    return (np.roll(q, -1, ax) - np.roll(q, 1, ax)) * 0.5


def confine(u, v, w, e):
    ox = grad(w, 1) - grad(v, 2); oy = grad(u, 2) - grad(w, 0); oz = grad(v, 0) - grad(u, 1)
    m = np.sqrt(ox ** 2 + oy ** 2 + oz ** 2)
    a, b, c = grad(m, 0), grad(m, 1), grad(m, 2)
    l = np.sqrt(a * a + b * b + c * c) + 1e-5
    a /= l; b /= l; c /= l
    u += e * (b * oz - c * oy); v += e * (c * ox - a * oz); w += e * (a * oy - b * ox)


def noise(seed, f, oct=4):
    """各向同性的平滑噪声，均值 0，幅度约 1。"""
    r = np.random.default_rng(seed); s = np.zeros((N,) * 3, np.float32); a = 1.0
    ff = np.sqrt(np.fft.fftfreq(N)[:, None, None] ** 2 + np.fft.fftfreq(N)[None, :, None] ** 2 + np.fft.rfftfreq(N)[None, None, :] ** 2) * N
    for o in range(oct):
        h = F.rfftn(r.standard_normal((N,) * 3).astype(np.float32), workers=W) * np.exp(-((ff - f) / (0.45 * f)) ** 2)
        q = F.irfftn(h, s=(N,) * 3, workers=W); s += a * (q / q.std()).astype(np.float32); f *= 2; a *= 0.55
    return s / s.std()


@njit(parallel=True, fastmath=True, cache=True)
def shade(den, lx, ly, lz, k, steps):
    """每个格子往太阳方向走一段，看挡了多少光。"""
    n = den.shape[0]; o = np.empty_like(den)
    for i in prange(n):
        for j in range(n):
            for m in range(n):
                if den[i, j, m] < 1e-3:
                    o[i, j, m] = 1.0
                    continue
                s = 0.0; x, y, z = float(i), float(j), float(m); st = 1.6
                for q in range(steps):
                    x += lx * st; y += ly * st; z += lz * st
                    if x < 0 or y < 0 or z < 0 or x > n - 1.01 or y > n - 1.01 or z > n - 1.01:
                        break
                    s += den[int(x + .5), int(y + .5), int(z + .5)] * st; st *= 1.12
                o[i, j, m] = np.exp(-k * s)
    return o


@njit(fastmath=True)
def tri(q, x, y, z, n):
    if x < 0 or y < 0 or z < 0 or x > n - 1.01 or y > n - 1.01 or z > n - 1.01:
        return 0.0
    a, b, c = int(x), int(y), int(z); fx, fy, fz = x - a, y - b, z - c
    p = q[a, b, c] * (1 - fz) + q[a, b, c + 1] * fz; r = q[a, b + 1, c] * (1 - fz) + q[a, b + 1, c + 1] * fz
    s = q[a + 1, b, c] * (1 - fz) + q[a + 1, b, c + 1] * fz; t = q[a + 1, b + 1, c] * (1 - fz) + q[a + 1, b + 1, c + 1] * fz
    return (p * (1 - fy) + r * fy) * (1 - fx) + (s * (1 - fy) + t * fy) * fx


@njit(parallel=True, fastmath=True, cache=True)
def shoot(den, heat, lit, size, cx, cy, cz, span, el, kd):
    """平行投影拍一张。el 是镜头仰角：从上往下看。"""
    n = den.shape[0]; o = np.zeros((size, size, 3), np.float32); se, ce = np.sin(el), np.cos(el)
    for a in prange(size):
        for b in range(size):
            sx = ((b + .5) / size - .5) * span; sy = (.5 - (a + .5) / size) * span
            # 镜头在 +z 上方：右 = x，上 = (0,ce,-se)，视线 = (0,-se,-ce)
            px, py, pz = cx + sx, cy + sy * ce, cz - sy * se
            tr = 1.0; A = H = L = 0.0; T = n * 0.95; st = 0.7; t = -T
            while t < T and tr > 0.004:
                x, y, z = px, py - se * t, pz - ce * t
                d = tri(den, x, y, z, n)
                if d > 2e-3:
                    al = 1 - np.exp(-kd * d * st); h = tri(heat, x, y, z, n); l = tri(lit, x, y, z, n)
                    H += tr * al * h; L += tr * al * l; A += tr * al; tr *= 1 - al
                t += st
            o[a, b, 0] = A; o[a, b, 1] = H; o[a, b, 2] = L
    return o


SUN = np.array([-0.50, 0.72, 0.48]); SUN = SUN / np.linalg.norm(SUN)
ii = np.arange(N, dtype=np.float32); X, Y, Z = np.meshgrid(ii, ii, ii, indexing='ij'); C = (N - 1) / 2
EDGE = np.clip(np.minimum.reduce([X, N - 1 - X, Z, N - 1 - Z, N - 1 - Y]) / 9, 0, 1).astype(np.float32)


BALL = np.clip((46 - np.sqrt((X - C) ** 2 + (Z - C) ** 2)) / 6, 0, 1).astype(np.float32)  # 边角上残留的一点密度不要


def boom(size=256, frames=16):
    """贴地的一团火：几股火舌猛地窜出去，翻卷，外皮先冷下来变成烟，裂缝里还透着火光，最后从薄处破开散掉。"""
    from scipy.ndimage import gaussian_filter as G
    u, v, w = (np.zeros((N,) * 3, np.float32) for _ in range(3)); n1, n2 = noise(5, 5), noise(9, 10); hole = noise(33, 7, 3)
    dx, dy, dz = X - C, (Y - 6) * 1.1, Z - C; r = np.sqrt(dx ** 2 + dy ** 2 + dz ** 2) + 1e-3; core = np.clip((9.4 + 2.8 * n1 - r) / 2.6, 0, 1).astype(np.float32)
    # 火舌：挑十来个方向，这些方向上冲得快、烧得旺
    g = np.random.default_rng(11); D = g.standard_normal((13, 3)); D[:, 1] = np.abs(D[:, 1]) * .8 + .1; D /= np.linalg.norm(D, axis=1)[:, None]; jet = np.zeros_like(core)
    for d in D: jet = np.maximum(jet, np.clip(((dx * d[0] + dy * d[1] + dz * d[2]) / r - 0.86) / 0.12, 0, 1) * g.uniform(0.6, 1.25))
    T = core.copy(); fuel = core * (0.62 + 0.40 * n2 + 0.55 * jet).clip(0.1, 2.2); s = core * 0.3; out = []; ang = np.stack([noise(21 + i, 6) for i in range(3)]); steps = 66
    want = (np.linspace(0, 1, frames) ** 1.45 * (steps - 4) + 2).round().astype(int); kick = 1.0 + 2.1 * jet
    u += core * (dx / r * kick + ang[0] * 1.3); v += core * (0.7 + dy / r * kick * .8 + ang[1] * 1.0); w += core * (dz / r * kick + ang[2] * 1.3)
    for it in range(steps + 1):
        burn = np.minimum(fuel, 0.22 * T * (fuel > 0.01)); fuel -= burn; T = np.minimum(T + burn * 1.25, 1.45); s += burn * 0.62
        div = burn * (2.5 if it < 8 else 1.1 if it < 14 else 0.2); v += (0.115 * T - 0.008 * s) * (0.3 if it < 7 else 1.0)
        confine(u, v, w, 0.60 if it < 34 else 0.26); u, v, w = project(u, v, w, div); drag = 0.935 if it > 7 else 0.985
        u, v, w = (carry(q, u, v, w, 1.0, False) * drag * (0.4 + 0.6 * EDGE) for q in (u, v, w))
        T = carry(T, u, v, w, 1.0); s = carry(s, u, v, w, 1.0); fuel = carry(fuel, u, v, w, 1.0); hole = carry(hole, u, v, w, 1.0, False); hot = it / steps
        # 露在外面的先凉
        deep = np.clip(G(s + T * .4, 2.2) / 0.50, 0, 1); T *= 0.972; T -= 0.010 + (0.070 if it > 6 else 0.02) * (1 - deep) ** 1.3 + 0.016 * hot; T = np.maximum(T, 0) * EDGE; s *= (0.994 if it < 30 else 0.966) * EDGE
        for f in np.where(want == it)[0]:
            fade = np.clip((it / steps - 0.42) / 0.58, 0, 1); den = np.maximum(s * 1.05 + T * 0.45 - 0.06 - fade * (0.22 + 0.34 * np.clip(hole + .6 * fade, 0, 2)), 0) * (1 - 0.72 * fade); den = G(den, 0.4) * BALL; lit = 0.16 + 0.84 * shade(den, *SUN, 0.19, 18)
            out.append(shoot(den, np.minimum(T, 1.2) / 1.2, lit, size, C, 25, C, 62, 0.80, 0.36))
        if it >= steps:
            break
    return np.array(out[:frames])


def fire(size=256, frames=12):
    """一簇火苗：窜起来，拉长，断开，散掉。"""
    u, v, w = (np.zeros((N,) * 3, np.float32) for _ in range(3)); T = np.zeros((N,) * 3, np.float32); out = []; n1 = [noise(140 + i, 11) for i in range(8)]; steps = 74
    want = (np.linspace(0, 1, frames) ** 1.05 * (steps - 12) + 11).round().astype(int); base = np.sqrt((X - C) ** 2 + (Z - C) ** 2)
    for it in range(steps + 1):
        on = 1 if it < 42 else 0
        if on:
            g = n1[it // 5 % 8] * (1 - it % 5 / 5) + n1[(it // 5 + 1) % 8] * (it % 5 / 5); src = np.clip((11.5 + 4.5 * g - base) / 4, 0, 1) * np.clip((8 - Y) / 3, 0, 1); T = np.maximum(T, src * (1.0 + 0.25 * g)); v += src * 0.55; k = n1[(it // 7) % 8]; u += src * 0.50 * k; w += src * 0.50 * np.roll(k, 31, 2)
        v += 0.175 * T; confine(u, v, w, 0.40); u, v, w = project(u, v, w, 0.006 * T * on); u, v, w = (carry(q, u, v, w, 1.0, False) * 0.975 * (0.4 + 0.6 * EDGE) for q in (u, v, w))
        T = carry(T, u, v, w, 1.0); T *= 0.982; T = np.maximum(T - 0.0145, 0) * EDGE
        for f in np.where(want == it)[0]:
            den = np.maximum(T - 0.05, 0) * 1.25 * BALL * np.clip((Y + (X * 7 % 5) * .5 - 1) / 9, 0, 1) ** .8; out.append(shoot(den, np.clip(T * 1.02, 0, 1), np.ones_like(T), size, C, 43, C, 84, 0.36, 0.125))
        if it >= steps:
            break
    return np.array(out[:frames])


def puff(size=256, frames=12):
    """一团尘土：往外翻开，慢慢变薄。"""
    u, v, w = (np.zeros((N,) * 3, np.float32) for _ in range(3)); n1, n2 = noise(63, 6), noise(71, 9); cy = C * .8; r = np.sqrt((X - C) ** 2 + (Y - cy) ** 2 + (Z - C) ** 2) + 1e-3
    s = np.clip((12.5 + 2.2 * n1 - r) / 4, 0, 1).astype(np.float32) * (0.9 + 0.3 * n2).clip(0.3, 1.5); out = []; steps = 60; want = (np.linspace(0, 1, frames) ** 1.25 * (steps - 3) + 2).round().astype(int); ang = [noise(81 + i, 6) for i in range(3)]; b = np.clip(s, 0, 1)
    u += b * ((X - C) / r * 2.4 + ang[0] * 1.1); v += b * ((Y - cy) / r * 2.2 + ang[1] * 1.1); w += b * ((Z - C) / r * 2.4 + ang[2] * 1.1)
    for it in range(steps + 1):
        v += 0.006 * s; confine(u, v, w, 0.34 if it < 26 else 0.15); u, v, w = project(u, v, w, b * (0.30 if it < 7 else 0)); u, v, w = (carry(q, u, v, w, 1.0, False) * 0.950 * (0.4 + 0.6 * EDGE) for q in (u, v, w)); s = carry(s, u, v, w, 1.0); b = carry(b, u, v, w, 1.0, False); s *= 0.992 * EDGE
        for f in np.where(want == it)[0]:
            fade = np.clip((it / steps - 0.28) / 0.72, 0, 1); den = np.maximum(s - 0.03 - 0.24 * fade, 0) * (1 - 0.6 * fade) * BALL; lit = 0.14 + 0.86 * shade(den, *SUN, 0.17, 18); out.append(shoot(den, np.zeros_like(s), lit, size, C, cy - 2, C, 62, 0.80, 0.27))
        if it >= steps:
            break
    return np.array(out[:frames])


if __name__ == '__main__':
    t0 = time.time(); a = {'boom': boom, 'fire': fire, 'puff': puff}[sys.argv[1]](); np.save(sys.argv[2], a.astype(np.float32)); print(sys.argv[1], a.shape, [round(float(q), 3) for q in (a[..., 0].max(), a[..., 1].max(), a[..., 2].max())], round(time.time() - t0, 1), '秒')
