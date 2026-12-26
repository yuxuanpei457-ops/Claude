"""有机形体：用平滑相融的椭球、胶囊拼出肌肉和骨架，再沿一条中线往外量到表面，得到经纬整齐的网格。生灵由 Beast 收集，部件按骨头分。"""
import math, numpy as np
import kit as K, build as B
from kit import Part, TAU
from build import Item, moved
from human import ss, nrm

PI = math.pi
def rotx(a): return B.euler(a, 0, 0)
def aim(y, z=(0, 0, 1)):
    """行向量右乘：本地 y 轴朝 y，z 轴大致朝 z"""
    y = nrm(np.asarray(y, float)); z = np.asarray(z, float); z = nrm(z - y * np.dot(z, y)) if abs(np.dot(nrm(z), y)) < 0.999 else nrm(np.cross(y, [1, 0, 0.1])); return np.stack([np.cross(y, z), y, z])


def ell(c, r, R=None):
    """椭球；R 的三行是它自己的三根轴"""
    c = np.asarray(c, float); r = np.broadcast_to(np.asarray(r, float), (3,))
    def f(P): q = P - c; q = q @ R.T if R is not None else q; a = np.linalg.norm(q / r, axis=1); b = np.linalg.norm(q / r ** 2, axis=1); return a * (a - 1) / np.maximum(b, 1e-9)
    return f
def cap(a, b, ra, rb=None, flat=None):
    """两端粗细不同的胶囊；flat=(方向, 倍数) 沿某个方向压扁"""
    a, b = np.asarray(a, float), np.asarray(b, float); rb = ra if rb is None else rb; d = b - a; L = (d * d).sum(); w = None if flat is None else (nrm(np.asarray(flat[0], float)), flat[1])
    def f(P): q = P - a; h = np.clip(q @ d / L, 0, 1); q = q - h[:, None] * d; q = q if w is None else q + w[0] * ((q @ w[0]) * (1 / w[1] - 1))[:, None]; return np.linalg.norm(q, axis=1) - (ra + (rb - ra) * h)
    return f


class Blob:
    """add 融上去，cut 挖掉，k 是相融的宽度；both 左右各来一份"""
    def __init__(s): s.L = []
    def add(s, f, k=0.03): s.L.append((1, f, k)); return s
    def cut(s, f, k=0.02): s.L.append((-1, f, k)); return s
    def both(s, f, k=0.03, cut=False):
        s.L.append((-1 if cut else 1, lambda P: f(np.stack([np.abs(P[:, 0]), P[:, 1], P[:, 2]], 1)), k)); return s
    def __call__(s, P):
        d = None
        for sg, f, k in s.L:
            e = f(P)
            if d is None: d = e
            elif sg > 0: h = np.clip(0.5 + 0.5 * (d - e) / k, 0, 1); d = d * (1 - h) + e * h - k * h * (1 - h)
            else: h = np.clip(0.5 - 0.5 * (d + e) / k, 0, 1); d = d * (1 - h) - e * h + k * h * (1 - h)
        return d


def ray(f, path, up, ease=0.6, trim=(True, True), off=None):
    """沿中线每一点朝四周量到表面。u 0.5 朝 up，0.75 朝侧向；v 从中线起点到终点"""
    P = np.asarray(path, float); c = K.curve(P) if len(P) > 2 else (lambda t: P[0] + (P[1] - P[0]) * np.asarray(t, float)[:, None]); t = np.linspace(0, 1, 800); i = np.nonzero(f(c(t)) < 0)[0]
    if not len(i): raise ValueError('中线不在形体里')
    t0, t1 = (t[i[0]] if trim[0] else 0.0), (t[i[-1]] if trim[1] else 1.0); q = np.linspace(t0, t1, 240); T, X, N = K.frames(c(q), up)
    def fn(u, v, grow=0.0):
        w = v * (1 - ease) + ease * (0.5 - 0.5 * np.cos(PI * v)); C = c(t0 + (t1 - t0) * w); ip = lambda A: np.stack([np.interp(w, np.linspace(0, 1, 240), A[:, k]) for k in range(3)], 1); a = (u - 0.5) * TAU; D = ip(X) * np.sin(a)[:, None] + ip(N) * np.cos(a)[:, None]; D /= np.linalg.norm(D, axis=1)[:, None] + 1e-9; r = np.zeros(len(u))
        for _ in range(70): r = np.maximum(0, r - 0.85 * f(C + D * r[:, None]))
        if off is not None: r = r + off(u, v)
        return C + D * (r * (1 + grow))[:, None]
    return fn


def loft(name, f, path, paint, hi=(72, 90), lo=(10, 8), up=(0, 1, 0), ease=0.6, cls=0, dens=1.0, trim=(True, True), off=None, hard=False, size=None, lod2=0.62, **k):
    """从形体 f 上沿 path 揭下来的一层皮"""
    fn = ray(f, path, up, ease, trim, off)
    def mk(a, b, g=0.0):
        V, F, uv = K.grid(lambda u, v: fn(u, v, g), a, b, closed=True)
        for r in (0, b):  # 收成一点的端头并点
            q = np.arange(a) + r * a
            if np.linalg.norm(V[q] - V[q].mean(0), axis=1).max() < 2e-3: F = np.where((F >= q[0]) & (F <= q[-1]), q[0], F)
        return (V, *B.outward(V, F, uv))
    V, F, uv = mk(*hi); G = fn(*[x.ravel() for x in np.meshgrid(np.arange(hi[0] + 1) / hi[0], np.arange(hi[1] + 1) / hi[1])]).reshape(hi[1] + 1, hi[0] + 1, 3); cu = np.linalg.norm(np.diff(G, axis=1), axis=2).sum(1); cv = np.linalg.norm(np.diff(G, axis=0), axis=2).sum(0); sz = size or (float(np.percentile(cu, 72)), float(cv.mean())); g = lambda n: 0.55 * (1 / math.cos(PI / n) - 1); a = mk(*lo, g(lo[0])); l2 = (max(5, round(lo[0] * lod2)), max(3, round(lo[1] * lod2))); b = mk(*l2, g(l2[0])); nt = lo[0] * lo[1] * 2
    return Part(name, V, F, uv, sz, paint, tris=nt, cls=cls, dens=dens, hard=hard, lo=lambda t: a if t > nt * 0.75 else b, keep=True, **k)


def blade(name, P, w, paint, th=0.2, up=(1, 0, 0), n=6, dens=1.0, cls=3, sec=None):
    """刃：菱形截面沿曲线扫过去，w(t) 是半宽，th 是厚度比"""
    f = K.curve(P) if len(P) > 2 else (lambda t: np.asarray(P[0], float) + (np.asarray(P[1], float) - np.asarray(P[0], float)) * np.asarray(t)[:, None]); L = K.length(f(np.linspace(0, 1, 60))); sh = np.array(sec or [[1, 0], [0.25, th], [-1, 0], [0.25, -th]], float); mk = lambda m: K.tube(f(np.linspace(0, 1, m + 1)), w(np.linspace(0, 1, m + 1)), up=up, shape=sh, cap=True); hi, a, b = mk(48), mk(n), mk(max(2, n // 2)); nt = len(a[1]) * 2; W = float(np.max(w(np.linspace(0, 1, 40)))); return Part(name, *hi, (W * 4.2, L), paint, tris=nt, cls=cls, dens=dens, hard=True, lo=lambda t: a if t > nt * 0.75 else b, keep=True)


class Beast(Item):
    """rig：骨头名 -> (父, x, y, z)，位置是它在站姿里的绝对坐标；sc 游戏里的放大倍数，y 名牌高度，dens 贴图疏密"""
    def __init__(s, name, at, rig, sc=1.0, y=1.7, dens=1.0, **k): super().__init__(name, at); s.rig = rig; s.dens = dens; s.meta = dict(s=sc, y=y, **k)
    def put(s, bone, p, at=(0, 0, 0), R=None, rot=0.0, sc=1.0, mir=False, sym=1):
        """bone 一根骨头，或 {骨头: 权重函数(本地坐标)}；mir 左边做好右边照搬；sym 绕中轴重复"""
        M_ = (np.eye(3) if R is None else R) @ B.Ry(rot); at = np.asarray(at, float)
        for q in (p if isinstance(p, (list, tuple)) else [p]):
            moved(q, lambda V: (V * sc) @ M_ + at); q.W = {f'{s.name}.{bone}|{sym}': np.ones(len(q.V))} if isinstance(bone, str) else {f'{s.name}.{b}|1': np.clip(w(q.V), 0, 1) for b, w in bone.items()}; moved(q, lambda V: V + s.o); q.sym = (sym, s.o[0], s.o[2]); q.mir = mir or None; q.dens *= s.dens; q.name = f'{s.name}.{q.name}'
            if abs(at[0]) + abs(at[2]) > 1e-6 or R is not None: q.radial = False
            q.paint = (lambda pt: (lambda g: (setattr(g, 'L', g.P - s.o), pt(g))))(q.paint); s.P.append(q)
        return p
