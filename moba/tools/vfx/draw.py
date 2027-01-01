"""画图案的小工具：用 skia 画黑白形状，再按形状算出立体感。坐标都是 -1 到 1，y 向下。"""
import math
import numpy as np, skia
from scipy.ndimage import gaussian_filter as G, distance_transform_edt as edt

TAU = math.pi * 2
sin, cos = math.sin, math.cos


class Pad:
    """一张黑底的画布，画上去的都是白的；cut=True 时是挖掉。"""
    def __init__(self, n=1024):
        self.n = n; self.a = np.zeros((n, n, 4), np.uint8); self.a[..., 3] = 255; self.s = skia.Surface(self.a, colorType=skia.kRGBA_8888_ColorType); self.c = self.s.getCanvas(); self.c.translate(n / 2, n / 2); self.c.scale(n / 2, n / 2)

    def pt(self, v=1.0, w=None, cap=True, cut=False):
        k = 0 if cut else int(255 * v); p = skia.Paint(AntiAlias=True, Color=skia.Color(k, k, k))
        if w is not None:
            p.setStyle(skia.Paint.kStroke_Style); p.setStrokeWidth(w); p.setStrokeCap(skia.Paint.kRound_Cap if cap else skia.Paint.kButt_Cap); p.setStrokeJoin(skia.Paint.kRound_Join)
        return p

    def path(self, P, v=1.0, w=None, cut=False, close=False, cap=True):
        q = skia.Path(); q.moveTo(*P[0])
        for a in P[1:]:
            q.lineTo(*a)
        if close or w is None:
            q.close()
        self.c.drawPath(q, self.pt(v, w, cap, cut)); return self

    def line(self, x0, y0, x1, y1, w=.01, v=1.0, cut=False, cap=True):
        self.c.drawLine(x0, y0, x1, y1, self.pt(v, w, cap, cut)); return self

    def ring(self, r, w=.01, v=1.0, cut=False, x=0, y=0):
        self.c.drawCircle(x, y, r, self.pt(v, w, True, cut)); return self

    def dot(self, x, y, r, v=1.0, cut=False):
        self.c.drawCircle(x, y, r, self.pt(v, None, True, cut)); return self

    def arc(self, r, a0, a1, w=.01, v=1.0, cut=False, cap=True, x=0, y=0):
        """角度从正上方起，顺时针，弧度。"""
        self.c.drawArc(skia.Rect.MakeLTRB(x - r, y - r, x + r, y + r), math.degrees(a0) - 90, math.degrees(a1 - a0), False, self.pt(v, w, cap, cut)); return self

    def sector(self, r0, r1, a0, a1, v=1.0, cut=False):
        n = max(3, int(abs(a1 - a0) * 40)); P = [(sin(a0 + (a1 - a0) * i / n) * r1, -cos(a0 + (a1 - a0) * i / n) * r1) for i in range(n + 1)] + [(sin(a1 - (a1 - a0) * i / n) * r0, -cos(a1 - (a1 - a0) * i / n) * r0) for i in range(n + 1)]
        return self.path(P, v, cut=cut)

    def turn(self, a, x=0, y=0, s=1.0):
        """接下来的图形先放到 (x,y)，转 a，再缩放。用 with 包起来。"""
        return _T(self, a, x, y, s)

    def get(self):
        self.s.flushAndSubmit() if hasattr(self.s, 'flushAndSubmit') else None; return self.a[..., 0].astype(np.float32) / 255


class _T:
    def __init__(self, p, a, x, y, s): self.p, self.q = p, (a, x, y, s)
    def __enter__(self): c = self.p.c; c.save(); a, x, y, s = self.q; c.translate(x, y); c.rotate(math.degrees(a)); c.scale(s, s); return self.p
    def __exit__(self, *e): self.p.c.restore()


def curve(P, n=16):
    """过所有点的平滑曲线。"""
    P = np.asarray(P, float); Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); out = []
    for i in range(1, len(Q) - 2):
        a, b, c, d = Q[i - 1:i + 3]; t = np.linspace(0, 1, n, endpoint=False)[:, None]; out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    return [tuple(q) for q in np.vstack(out + [P[-1:]])]


def loop(P, n=16):
    P = np.asarray(P, float); Q = np.vstack([P[-1:], P, P[:2]]); out = []
    for i in range(1, len(Q) - 2):
        a, b, c, d = Q[i - 1:i + 3]; t = np.linspace(0, 1, n, endpoint=False)[:, None]; out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    return [tuple(q) for q in np.vstack(out)]


def ribbon(P, w):
    """沿曲线画一条宽度会变的带子。w 是 0..1 上的函数。"""
    P = np.asarray(P, float); d = np.gradient(P, axis=0); l = np.hypot(d[:, 0], d[:, 1])[:, None] + 1e-9; d /= l; m = np.stack([-d[:, 1], d[:, 0]], 1); k = np.array([w(i / (len(P) - 1)) for i in range(len(P))])[:, None]
    return [tuple(q) for q in np.vstack([P + m * k, (P - m * k)[::-1]])]


def grid(n):
    i = (np.arange(n) + .5) / n * 2 - 1; Y, X = np.meshgrid(i, i, indexing='ij'); return X, Y, np.hypot(X, Y), np.arctan2(X, -Y)


def ss(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def fbm(n, f=6, oct=5, seed=0, tile=True, aniso=(1, 1)):
    """可以平铺的分形噪声，0..1。"""
    r = np.random.default_rng(seed); fy = np.fft.fftfreq(n)[:, None] * n * aniso[1]; fx = np.fft.rfftfreq(n)[None, :] * n * aniso[0]; ff = np.hypot(fx, fy); h = 0
    q = np.fft.rfft2(r.standard_normal((n, n)))
    for o in range(oct):
        h = h + q * np.exp(-((ff - f * 2 ** o) / (.5 * f * 2 ** o)) ** 2) / (2 ** o) ** 1.75
    a = np.fft.irfft2(h, s=(n, n)); a = (a - a.mean()) / a.std(); return np.clip(a * .2 + .5, 0, 1).astype(np.float32)


def bevel(m, r, light=(-.5, -.62, .6), soft=1.0, deep=1.0):
    """按形状边缘做出鼓起来的立体感，返回受光 0..1。r 是斜边宽，按像素。"""
    d = edt(m > .5); h = np.minimum(d / r, 1); h = np.sqrt(1 - (1 - h) ** 2) * r * deep; h = G(h, soft); gy, gx = np.gradient(h); nz = 1 / np.sqrt(1 + gx ** 2 + gy ** 2); L = np.array(light) / np.linalg.norm(light)
    return np.clip(-gx * nz * L[0] - gy * nz * L[1] + nz * L[2], 0, 1)


def shine(m, r, p=18, light=(-.5, -.62, .6), soft=1.0, deep=1.0):
    d = edt(m > .5); h = np.minimum(d / r, 1); h = np.sqrt(1 - (1 - h) ** 2) * r * deep; h = G(h, soft); gy, gx = np.gradient(h); nz = 1 / np.sqrt(1 + gx ** 2 + gy ** 2); H = np.array(light) / np.linalg.norm(light) + np.array([0, 0, 1]); H /= np.linalg.norm(H)
    return np.clip(-gx * nz * H[0] - gy * nz * H[1] + nz * H[2], 0, 1) ** p


def small(a, n):
    k = a.shape[0] // n; return a.reshape(n, k, n, k, *a.shape[2:]).mean((1, 3))


def cells(n, count, seed=1, tile=True, jit=1.0):
    """泰森多边形：到边的距离、编号、到中心的距离（像素）。"""
    from scipy.spatial import cKDTree
    r = np.random.default_rng(seed); g = int(round(count ** .5)); P = (np.stack(np.meshgrid(np.arange(g), np.arange(g)), -1).reshape(-1, 2) + .5 + (r.random((g * g, 2)) - .5) * jit) / g * n
    Q = np.vstack([P + [i * n, j * n] for i in (-1, 0, 1) for j in (-1, 0, 1)]) if tile else P; t = cKDTree(Q); Y, X = np.mgrid[0:n, 0:n]; pt = np.stack([X.ravel() + .5, Y.ravel() + .5], 1); d, i = t.query(pt, k=3, workers=4); a, b = Q[i[:, 0]], Q[i[:, 1]]; c = Q[i[:, 2]]
    def e(b): m = (a + b) / 2; v = b - a; return np.abs(((m - pt) * v).sum(1)) / np.maximum(np.hypot(v[:, 0], v[:, 1]), 1e-6)
    return np.minimum(e(b), e(c)).reshape(n, n), (i[:, 0] % len(P)).reshape(n, n), d[:, 0].reshape(n, n)
