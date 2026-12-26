"""把渲染好的物件和光效合到背景上，磨成厚涂的样子：先泛光，再用八瓣滤波抹出笔触，最后勾边、提亮、压暗四角。"""
import numpy as np
from scipy import ndimage as nd

_K = {}
def ss(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def lin(c): v = np.array([int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)]); return np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4)
def G(a, s): return nd.gaussian_filter(a, (s, s, 0) if a.ndim == 3 else s, mode='nearest')


def fbm(n, f=4, oct=5, seed=0, ax=1.0, ay=1.0):
    r = np.random.default_rng(seed); s = np.zeros((n, n)); a = 1.0; m = 0
    for o in range(oct):
        k = f * 2 ** o; g = r.random((max(2, int(k * ay)) + 4, max(2, int(k * ax)) + 4)); y = np.linspace(1, g.shape[0] - 3, n); x = np.linspace(1, g.shape[1] - 3, n); s += a * nd.map_coordinates(g, np.meshgrid(y, x, indexing='ij'), order=3); m += a; a *= .55
    s /= m; return np.clip((s - .5) * 1.9 + .5, 0, 1)


def grid(n): y, x = np.mgrid[0:n, 0:n]; return (x + .5) / n * 2 - 1, 1 - (y + .5) / n * 2


def backdrop(n, mid, edge, hot=None, at=(0, .05), seed=1, rays=0.0, r=1.15, k=1.0, ray='#ffffff', tilt=.6):
    """底：中间亮、四周沉，云雾一样的笔触；rays 是从中心射出来的光"""
    x, y = grid(n); d = np.hypot(x - at[0], (y - at[1])) / r; c = fbm(n, 3, 5, seed); q = fbm(n, 5, 4, seed + 7, .5, 1.6); u = nd.map_coordinates(q, [np.clip((np.mgrid[0:n, 0:n][0] + (x * tilt) * n * .3) % n, 0, n - 1), np.mgrid[0:n, 0:n][1]], order=1); v = np.clip(1.12 - d + (c - .5) * .75 + (u - .5) * .35, 0, 1) ** 1.35
    o = lin(edge) * (1 - v[..., None]) + lin(mid) * v[..., None]; o = o * (.55 + .9 * c[..., None])
    if hot: h = np.exp(-(d * 2.1) ** 2) * (.6 + .8 * c); o += lin(hot) * h[..., None] * .9
    if rays: a = np.arctan2(y - at[1], x - at[0]); g = np.random.default_rng(seed); w = sum(g.uniform(.4, 1) * np.exp(-(((a - g.uniform(0, 6.283) + np.pi) % (2 * np.pi) - np.pi) / g.uniform(.035, .09)) ** 2) for _ in range(17)); o += lin(ray) * (w * np.clip(1.5 - d, 0, 1) * ss(d, .05, .5) * rays)[..., None]
    return o * k


def kuwahara(a, r=5, q=7, n=8):
    """抹出块面：每个方向取一瓣，挑最平整的那几瓣，边缘就又整齐又像笔刷扫过"""
    key = (r, n)
    if key not in _K:
        y, x = np.mgrid[-r:r + 1, -r:r + 1]; an = np.arctan2(y, x); d = np.hypot(x, y); g = np.exp(-(d / (r * .55)) ** 2 / 2) * (d <= r + .3); K = []
        for i in range(n): da = np.abs((an - i * 2 * np.pi / n + np.pi) % (2 * np.pi) - np.pi); w = g * np.clip(1.25 - da / (np.pi / n) * .62, 0, 1); w[r, r] = g[r, r]; K.append(w / w.sum())
        _K[key] = K
    from scipy.signal import fftconvolve as fc
    p = np.pad(a, ((r, r), (r, r), (0, 0)), 'reflect'); S = np.zeros_like(a); W = 0
    for k in _K[key]:
        m = np.stack([fc(p[..., c], k, 'valid') for c in range(3)], -1); v = np.stack([fc(p[..., c] ** 2, k, 'valid') for c in range(3)], -1) - m * m; w = 1 / (1 + (255 * np.sqrt(np.maximum(v, 0).sum(-1))) ** q * 1e-7 + 1e-9) ; w = w[..., None]; S += m * w; W = W + w
    return S / W


def tone(x): x = np.maximum(x, 0); m = x.max(-1, keepdims=True); t = lambda v: v * (2.51 * v + .03) / (v * (2.43 * v + .59) + .14); a = t(x); h = x / np.maximum(m, 1e-4) * t(m); s = (m - x.min(-1, keepdims=True)) / np.maximum(m, 1e-4); return np.clip(a + (h - a) * .55 * s * ss(m, .6, 2.6), 0, 1)


def streaks(n, L):
    """把火星画成两头尖的亮条，中间白、外面带颜色"""
    o = np.zeros((n, n, 3)); h = n / 2
    for x, y, a, l, w, c, k in L:
        px, py, l, w = (x + 1) * h, (1 - y) * h, l * h, max(w * h, .8); R = int(l * 1.6 + 6 * w + 2); x0, x1, y0, y1 = int(max(0, px - R)), int(min(n, px + R + 1)), int(max(0, py - R)), int(min(n, py + R + 1))
        if x0 >= x1 or y0 >= y1: continue
        Y, X = np.mgrid[y0:y1, x0:x1]; dx, dy = X + .5 - px, -(Y + .5 - py); u = (dx * np.cos(a) + dy * np.sin(a)) / l; v = (-dx * np.sin(a) + dy * np.cos(a)) / w; t = np.clip(1 - np.abs(u), 0, 1); core = np.exp(-(v / np.maximum(t, .05)) ** 2) * (np.abs(u) < 1) * t ** .5; q = lin(c); o[y0:y1, x0:x1] += (q * core[..., None] + q.max() * core[..., None] ** 3 * .6 + q * (np.exp(-(u * 1.3) ** 2 * 1.4 - (v / 4.5) ** 2) * .22)[..., None]) * k
    return o


def finish(F, bg, out=192, bloom=.55, brush=4, line=.55, front=None, sat=1.12, gamma=1.0, vig=.55, gain=.88):
    """F：渲染出来的 [高, 宽, 4]（颜色已乘透明度）；front：最上面直接加的光"""
    n = F.shape[0]; a = np.clip(F[..., 3:], 0, 1); x, y = grid(n)
    # 物件背后先压一圈暗，轮廓跳出来
    sh = np.clip(G(a[..., 0], n * .035) * 1.25 - a[..., 0], 0, 1)[..., None]; bg = bg * (1 - .72 * sh); im = F[..., :3] + bg * (1 - a)
    im = im * gain; hot = np.maximum(im - .75, 0); hot = np.minimum(hot, 9); im = im + bloom * (G(hot, n * .008) * .50 + G(hot, n * .025) * .42 + G(hot, n * .07) * .34)
    t = tone(im * 1.05) ** (1 / 2.2)
    if brush: k = kuwahara(t, brush); t = k * .80 + t * .20
    # 勾边：物件边缘压一道深色，受光一侧提一道亮
    e = np.clip(a[..., 0], 0, 1); gx, gy = nd.sobel(G(e, n * .004), 1), nd.sobel(G(e, n * .004), 0); m = np.clip(np.hypot(gx, gy), 0, 1); lit = np.clip((gx * -.5 + gy * -.0 + gy * .8) * .5, 0, 1); t = t * (1 - line * (ss(m, .25, 1.4) * (1 - e * .4))[..., None] * .8)
    if front is not None: f = front + bloom * (G(front, n * .012) * .6 + G(front, n * .04) * .5); t = (1 - (1 - t ** 2.2) * (1 - tone(f))) ** (1 / 2.2)
    # 局部对比
    b = G(t, n * .012); t = np.clip(t + (t - b) * .75, 0, 1); b = G(t, n * .06); t = np.clip(t + (t - b) * .22, 0, 1)
    l = (t * [.3, .59, .11]).sum(-1, keepdims=True); t = l + (t - l) * sat; d = np.maximum(np.abs(x), np.abs(y)); r = np.hypot(x, y); v = 1 - vig * ss(r * .72 + d * .28, .62, 1.18); t = np.clip(t, 0, 1) ** gamma * v[..., None]
    h = n // out
    if h > 1 and n % out == 0: t = (t ** 2.2).reshape(out, h, out, h, 3).mean((1, 3)) ** (1 / 2.2); b = G(t, .8); t = np.clip(t + (t - b) * .5, 0, 1)
    return (np.clip(t, 0, 1) * 255 + .5).astype(np.uint8)
