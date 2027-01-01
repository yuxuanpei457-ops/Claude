"""爆炸的十六格动画：一团被噪声顶出疙瘩的火球，边胀边翻，外皮先凉成烟，凹缝里最后才灭。

不解流体，直接在三维噪声里走光线，所以裂缝和疙瘩能细到一两个像素。
用法：python blast.py 输出.npy      形状 [16, 256, 256, 3]：覆盖、热度、受光，都已经乘过覆盖。
"""
import sys, time
import numpy as np
from numba import njit, prange

SUN = np.array([-0.50, 0.72, 0.48]); SUN = SUN / np.linalg.norm(SUN)


@njit(fastmath=True, inline='always')
def h3(x, y, z):
    n = (x * 374761393 + y * 668265263 + z * 1440662683) & 0xffffffff; n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff
    return ((n ^ (n >> 16)) & 0xffff) / 65535.0


@njit(fastmath=True, inline='always')
def vn(x, y, z):
    a = int(np.floor(x)); b = int(np.floor(y)); c = int(np.floor(z)); u = x - a; v = y - b; w = z - c; u = u * u * u * (u * (u * 6 - 15) + 10); v = v * v * v * (v * (v * 6 - 15) + 10); w = w * w * w * (w * (w * 6 - 15) + 10)
    p = (h3(a, b, c) * (1 - u) + h3(a + 1, b, c) * u) * (1 - v) + (h3(a, b + 1, c) * (1 - u) + h3(a + 1, b + 1, c) * u) * v
    q = (h3(a, b, c + 1) * (1 - u) + h3(a + 1, b, c + 1) * u) * (1 - v) + (h3(a, b + 1, c + 1) * (1 - u) + h3(a + 1, b + 1, c + 1) * u) * v
    return p * (1 - w) + q * w


@njit(fastmath=True, inline='always')
def lump(x, y, z, t, oc):
    """疙瘩：每一层都取绝对值翻上来，凹处是尖缝，凸处是圆包。"""
    s = 0.0; a = 0.5; n = 0.0
    for i in range(oc):
        q = abs(vn(x, y, z) * 2 - 1); s += a * (1 - (1 - q) ** 2.2); n += a; a *= 0.55; x, y, z = 1.93 * (.8 * y + .6 * z) + 3.1, 1.93 * (-.8 * x + .36 * y - .48 * z) - t * (.45 + .25 * i) + 1.7, 1.93 * (-.6 * x - .48 * y + .64 * z) + 5.3  # 每层转个方向，看不出格子
    return s / n


@njit(fastmath=True, inline='always')
def field(x, y, z, R, A, t, cy, oc, fq=1.0):
    """正的在火球里面。返回（深度，疙瘩高低）"""
    dx, dy, dz = x, (y - cy) * 1.06, z; r = np.sqrt(dx * dx + dy * dy + dz * dz) + 1e-4; ix, iy, iz = dx / r, dy / r, dz / r
    j = vn(ix * 2.3 + 9.1, iy * 2.3 + 4.4, iz * 2.3 + 2.2); j = max(0.0, j - 0.50) * 2.0; k = 2.5 * fq / (0.35 + 0.65 * R)
    gx, gy, gz = dx * k, dy * k - t * 1.5, dz * k; b = lump(.80 * gx + .48 * gy + .36 * gz + 7.3, -.60 * gx + .64 * gy + .48 * gz + 2.1, -.60 * gy + .80 * gz + 4.9, t, oc)
    return R * (1 + 0.42 * j) - r + A * (b - 0.52), b


@njit(parallel=True, fastmath=True, cache=True)
def shoot(n, ss, R, A, t, cy, cool, thin, span, el, sx0, sy0, sz0, fq=1.0):
    o = np.zeros((n, n, 3), np.float32); se, ce = np.sin(el), np.cos(el)
    for a in prange(n):
        for b in range(n):
            for s in range(ss * ss):
                X = ((b + (s % ss + .5) / ss) / n - .5) * span; Y = (.5 - (a + (s // ss + .5) / ss) / n) * span + 0.62; px, py, pz = X, Y * ce + .02, -Y * se
                tr = 1.0; C = H = L = 0.0; q = -1.9
                while q < 1.9 and tr > 0.01:
                    x, y, z = px, py - se * q, pz - ce * q; lim = R * 1.45 + A * .6
                    if y < -0.04 or x * x + z * z + (y - cy) ** 2 > lim * lim: q += 0.05; continue
                    d, m = field(x, y, z, R, A, t, cy, 5, fq)
                    if d <= 0: q += max(0.014, min(0.09, -d * 0.55)); continue
                    gx, gy, gz = .80 * x + .48 * y + .36 * z, -.60 * x + .64 * y + .48 * z - t * .5, -.60 * y + .80 * z; hole = vn(gx * 3.4 + 1.3, gy * 3.4, gz * 3.4 + 8.8) * .50 + vn(gy * 6.9, gz * 6.9, gx * 6.9) * .32 + vn(gz * 15, gx * 15, gy * 15) * .18; e = min(1.0, d / 0.055) * min(1.0, max(0.0, (hole - thin * 1.18 + 0.18) / 0.18)) * min(1.0, (y + .04) / .10)
                    al = 1 - np.exp(-e * (26.0 * (1 - .72 * thin)) * 0.020)
                    if al > 0.002:
                        # 凹下去的缝里还热着，鼓出来的包先凉
                        heat = 1.10 - cool * 1.25 + (0.50 - m) * (0.65 + 1.5 * cool) + min(0.35, d * 1.6) * (1 - cool); heat = min(1.0, max(0.0, heat)) * max(0.0, 1 - max(0.0, cool - .72) * 3.6)
                        f1, _ = field(x + sx0 * .07, y + sy0 * .07, z + sz0 * .07, R, A, t, cy, 3, fq); f0, _ = field(x, y, z, R, A, t, cy, 3, fq); f2, _ = field(x + sx0 * .22, y + sy0 * .22, z + sz0 * .22, R, A, t, cy, 2, fq)
                        li = min(1.0, max(0.0, 0.46 + (f0 - f1) * 6.0)) * (0.55 + 0.45 * min(1.0, max(0.0, 1 - f2 * 2.4))) * (0.45 + 0.75 * m); C += tr * al; H += tr * al * heat; L += tr * al * min(1.0, 0.10 + 0.98 * li); tr *= 1 - al
                    q += 0.020
                o[a, b, 0] += C / (ss * ss); o[a, b, 1] += H / (ss * ss); o[a, b, 2] += L / (ss * ss)
    return o


def boom(size=256, frames=16, ss=2):
    out = []
    for i in range(frames):
        k = i / (frames - 1); g = 1 - np.exp(-k * 7.5 - .55); R = 0.30 + 0.60 * g + 0.10 * k; A = 0.10 + 0.42 * g + 0.16 * k; cool = np.clip((k - .06) / .62, 0, 1) ** .85; thin = np.clip((k - .36) / .64, 0, 1) ** 1.15
        out.append(shoot(size, ss, R * .86, A, 0.35 + k * 1.25, 0.30 + 0.34 * k, cool, thin, 2.55, 0.42, *SUN))
    return np.array(out)


if __name__ == '__main__':
    t0 = time.time(); a = boom(ss=int(sys.argv[2]) if len(sys.argv) > 2 else 2); np.save(sys.argv[1], a.astype(np.float32)); print(a.shape, [round(float(q), 3) for q in a.max((0, 1, 2))], round(time.time() - t0, 1), '秒')
