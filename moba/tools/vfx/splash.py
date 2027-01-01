"""水花：一圈冠状的液体溅起来又落下去。水滴和拉丝用一串小球近似，小球表面平滑地融在一起，再按表面朝向打光。
用法：python splash.py 输出.npy   输出 [帧, 高, 宽, 3]：覆盖、高光、受光（都乘过覆盖）
"""
import sys, time
import numpy as np
from numba import njit, prange


@njit(parallel=True, fastmath=True, cache=True)
def melt(px, py, pz, pr, size, k):
    """每个像素上离镜头最近的表面，球与球之间平滑相连。返回 厚度和、深度。"""
    n = len(px); nt = 8; A = np.zeros((nt, size, size), np.float32); B = np.zeros((nt, size, size), np.float32)
    for t in prange(nt):
        for q in range(t, n, nt):
            r = pr[q]; w = r * 1.5; x0, x1 = max(0, int(px[q] - w)), min(size - 1, int(px[q] + w) + 1); y0, y1 = max(0, int(py[q] - w)), min(size - 1, int(py[q] + w) + 1)
            for y in range(y0, y1 + 1):
                for x in range(x0, x1 + 1):
                    d = ((x - px[q]) ** 2 + (y - py[q]) ** 2) / (w * w)
                    if d < 1:
                        A[t, y, x] += (1 - d) ** 2; z = pz[q] + r * (1 - 1.9 * d); B[t, y, x] += np.exp(k * z)
    a = np.zeros((size, size), np.float32); b = np.zeros((size, size), np.float32)
    for t in range(nt):
        a += A[t]; b += B[t]
    return a, b


def splash(size=256, frames=12, S=3):
    from scipy.ndimage import gaussian_filter as G
    r = np.random.default_rng(17); n = 74; big = size * S; el = 0.80; out = []
    a = np.arange(n) * 2 * np.pi / n * 1.0 + r.normal(0, .05, n); tall = r.random(n); sp = 0.70 + 0.52 * r.random(n); up = 1.55 + 1.95 * tall ** 1.2; r0 = 0.16 + 0.10 * r.random(n); rad = 0.036 + 0.040 * r.random(n) ** 1.6; t0 = 0.05 * r.random(n); g = 5.6; sc = big / 2.36
    for f in range(frames):
        t = 0.045 + (f / (frames - 1)) ** 1.05 * 1.10; P = []
        for i in range(n):  # 每一股：前头一颗大水珠，后面拖着越来越细的丝，后期断成一颗颗
            tt = t - t0[i]
            if tt <= 0:
                continue
            L = 0.13 + 0.16 * tt; m = 60
            for j in range(m):
                q = j / (m - 1); td = tt - q * L
                if td <= 0:
                    break
                y = up[i] * td - 0.5 * g * td * td; d = r0[i] + sp[i] * td * (1 - 0.25 * td)
                if y < 0:
                    continue
                late = np.clip((tt - 0.40 - 0.25 * tall[i]) / 0.25, 0, 1); bead = 0.5 + 0.5 * np.cos(q * 6.283 * (2 + i % 3)); th = rad[i] * (1.12 - 0.86 * q ** 0.5) * (1 - 0.35 * min(1, tt / 1.15) ** 2) * (1 - late * (1 - bead ** 1.5) * (1 if q > 0.10 else 0))
                if th > 0.0045:
                    P.append((np.sin(a[i]) * d, y, np.cos(a[i]) * d, th))
        if t < 0.80:  # 底下一圈翻起来的水帘
            w = 700; aa = np.linspace(0, 2 * np.pi, w, endpoint=False); k0 = np.interp(aa, np.r_[a, a[0] + 2 * np.pi], np.r_[up, up[0]], period=2 * np.pi); lip = 0.16 + 0.66 * (1 - np.exp(-2.4 * t)); hh = 0.40 * np.sin(np.clip(t / 0.80, 0, 1) * np.pi) ** 0.8
            for q in range(w):
                top = hh * (0.35 + 0.65 * (k0[q] - 1.5) / 2)
                for lv in range(14):
                    k = lv / 13; P.append((np.sin(aa[q]) * lip * (0.88 + 0.16 * k ** 1.6), top * k, np.cos(aa[q]) * lip * (0.88 + 0.16 * k ** 1.6), 0.030 * (1 - t / 0.86) * (0.75 + 0.55 * k)))
        P = np.array(P); ce, se = np.cos(el), np.sin(el); sx = P[:, 0]; sy = P[:, 1] * ce - P[:, 2] * se; sz = P[:, 1] * se + P[:, 2] * ce; k = 0.085
        A, B = melt(big / 2 + sx * sc, big * 0.60 - sy * sc, (sz - 1.4) * sc, np.maximum(P[:, 3] * sc, 1.6), big, k); c = np.clip((G(A, 1.2) - 0.34) / 0.22, 0, 1); z = np.log(B + 1e-30) / k; z[A < 1e-3] = z[A >= 1e-3].min(); W = G((A > .02).astype(np.float32), 2.2) + 1e-4; zz = G(np.where(A > .02, z, 0), 2.2) / W
        gy, gx = np.gradient(zz); q = 0.62; nz = 1 / np.sqrt(1 + (gx * q) ** 2 + (gy * q) ** 2); nx, ny = -gx * q * nz, -gy * q * nz; L = np.array([-0.50, -0.62, 0.60]); L /= np.linalg.norm(L); dif = np.clip(nx * L[0] + ny * L[1] + nz * L[2], 0, 1); H = np.array([L[0], L[1], L[2] + 1]); H /= np.linalg.norm(H); spe = np.clip(nx * H[0] + ny * H[1] + nz * H[2], 0, 1) ** 34; bnc = np.clip(-nx * L[0] - ny * L[1], 0, 1) ** 2
        lit = np.clip(0.20 + 0.70 * dif + 0.30 * bnc, 0, 1); I = np.stack([c, np.clip(spe * 1.35 + 0.30 * bnc * (1 - nz), 0, 1) * c, lit * c], -1); out.append(I.reshape(size, S, size, S, 3).mean((1, 3)))
    return np.array(out, np.float32)


if __name__ == '__main__':
    t0 = time.time(); a = splash(); np.save(sys.argv[1], a); print('splash', a.shape, a.max((0, 1, 2)), round(time.time() - t0, 1), '秒')
