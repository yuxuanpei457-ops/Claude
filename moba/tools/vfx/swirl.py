"""气旋：一圈染了色的气浪往外翻，卷出一缕缕丝。二维流体，用在风、寒气、丝线、光晕上。
用法：python swirl.py 输出.npy   输出 [帧, 高, 宽, 3]：覆盖、亮丝、第二种颜色的比例（都乘过覆盖）
"""
import sys, time
import numpy as np, scipy.fft as F
from scipy.ndimage import map_coordinates as mc, gaussian_filter as G

N = 512


def swirl(size=256, frames=12):
    r = np.random.default_rng(7); i = np.arange(N) - N / 2; Y, X = np.meshgrid(i, i, indexing='ij'); R = np.hypot(X, Y) + 1e-3; A = np.arctan2(X, -Y)
    k = 2 * np.pi * np.fft.fftfreq(N); kr = 2 * np.pi * np.fft.rfftfreq(N); KY, KX = k[:, None], kr[None, :]; K2 = KY ** 2 + KX ** 2; K2[0, 0] = 1
    def nz(f, s):
        q = np.random.default_rng(s).standard_normal((N, N)); ff = np.sqrt(np.fft.fftfreq(N)[:, None] ** 2 + np.fft.rfftfreq(N)[None, :] ** 2) * N; h = F.irfft2(F.rfft2(q) * np.exp(-((ff - f) / (.5 * f)) ** 2), s=(N, N)); return h / h.std()
    R0 = 66 * (1 + 0.05 * nz(5, 1)); ring = np.exp(-((R - R0) / 11) ** 2)
    # 初速：往外推，加一圈正反交替的小涡
    wob = np.sin(A * 9 + nz(4, 2) * .8); u = ring * (-Y / R * 4.4 * (0.45 + wob)); v = ring * (X / R * 4.4 * (0.45 + wob)); u += nz(9, 3) * ring * 2.6; v += nz(9, 4) * ring * 2.6
    d1 = np.exp(-((R - R0) / 7) ** 2) * (0.75 + .25 * nz(14, 5)).clip(0, 1.4); d2 = np.exp(-((R - R0 * .8) / 6) ** 2) * (0.7 + .3 * nz(10, 6)).clip(0, 1.4); st = 44; want = (np.linspace(0, 1, frames) ** 1.15 * (st - 2) + 1).round().astype(int); out = []
    for t in range(st + 1):
        # 涡度增强，丝才细
        o = np.gradient(v, axis=1) - np.gradient(u, axis=0); m = G(np.abs(o), 1); gy, gx = np.gradient(m); l = np.hypot(gx, gy) + 1e-5; u += .13 * gy / l * o; v -= .13 * gx / l * o
        U, V = F.rfft2(u), F.rfft2(v); dv = (KX * U + KY * V) / K2; keep = 1.0; u = F.irfft2(U - keep * KX * dv, s=(N, N)); v = F.irfft2(V - keep * KY * dv, s=(N, N))
        yy, xx = np.meshgrid(np.arange(N), np.arange(N), indexing='ij'); xm, ym = xx - .5 * u, yy - .5 * v; um, vm = mc(u, [ym, xm], order=1, mode='wrap'), mc(v, [ym, xm], order=1, mode='wrap'); z = .098 * np.exp(-t / 10.5); bx, by = xx - um - X * z, yy - vm - Y * z  # 整体往外撑开，越来越慢
        u, v = mc(u, [by, bx], order=1, mode='wrap') * .99, mc(v, [by, bx], order=1, mode='wrap') * .99; d1 = mc(d1, [by, bx], order=3, mode='wrap').clip(0, 1.5); d2 = mc(d2, [by, bx], order=3, mode='wrap').clip(0, 1.5)
        for f in np.where(want == t)[0]:
            k_ = t / st; e = 1 - np.clip((R / (N / 2) - .86) / .12, 0, 1); a = np.clip((d1 + d2 - .10 - .22 * k_) * 1.5, 0, 1) * e * (1 - .5 * k_ ** 2); hi = np.clip((d1 + d2) - G(d1 + d2, 3.2), 0, 1) * 3.0; br = np.clip(hi + .30 * (d1 + d2), 0, 1) * a; c2 = (d2 / (d1 + d2 + 1e-3)) * a; I = np.stack([a, br, c2], -1); s = N // size; out.append(I.reshape(size, s, size, s, 3).mean((1, 3)))
    return np.array(out[:frames], np.float32)


if __name__ == '__main__':
    t0 = time.time(); a = swirl(); np.save(sys.argv[1], a); print('swirl', a.shape, a.max((0, 1, 2)), round(time.time() - t0, 1), '秒')
