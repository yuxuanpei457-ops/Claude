"""建筑和摆件：方料、棱柱、旋转体、瓦顶、花瓣、水晶。一件东西由 Item 收集；绕中轴重复的部分只做一份，sym 记重复几次，游戏里再转着摆满。"""
import math, numpy as np
import kit as K, paint as A, pat
from kit import Part, TAU
from human import nrm, ss
from paint import hx, sample
from raster import noise, cells

GOLD = '#e2ab48'
def Ry(a): c, s = math.cos(a), math.sin(a); return np.array([[c, 0, -s], [0, 1, 0], [s, 0, c]])  # 行向量右乘；a 由 +z 转向 +x
def euler(x=0, y=0, z=0):
    cx, sx, cy, sy, cz, sz = math.cos(x), math.sin(x), math.cos(y), math.sin(y), math.cos(z), math.sin(z); X = np.array([[1, 0, 0], [0, cx, sx], [0, -sx, cx]]); Y = np.array([[cy, 0, -sy], [0, 1, 0], [sy, 0, cy]]); Z = np.array([[cz, sz, 0], [-sz, cz, 0], [0, 0, 1]]); return Z @ X @ Y


def moved(p, f):
    p.V = f(np.asarray(p.V, float)); lo = p.lo
    if lo is not None: p.lo = (lambda t: (lambda q: (f(np.asarray(q[0], float)), q[1], q[2]))(lo(t))) if callable(lo) else (f(np.asarray(lo[0], float)), lo[1], lo[2])
    return p


class Item:
    def __init__(s, name, at=(0, 0)): s.name = name; s.o = np.array([at[0], 0.0, at[1]]); s.P = []
    def add(s, p, sym=1, rot=0.0, at=(0, 0, 0), R=None, sc=1.0):
        """rot 绕自己的 y 轴转，R 任意旋转，at 相对这件东西的位置"""
        M = (np.eye(3) if R is None else R) @ Ry(rot); at = np.asarray(at, float)
        for q in (p if isinstance(p, list) else [p]):
            moved(q, lambda V: (V * sc) @ M + at + s.o); q.W = {f'{s.name}|{sym}': np.ones(len(q.V))}; q.sym = (sym, s.o[0], s.o[2]); q.name = f'{s.name}.{q.name}'; s.P.append(q)
        return p


def outward(V, F, uv, c=None):
    """让面朝外（离中心 c 远的方向）"""
    m = V[F].mean(1); fn = np.cross(V[F[:, 2]] - V[F[:, 0]], V[F[:, 3]] - V[F[:, 1]]) if F.shape[1] == 4 else np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); d = m - (V.mean(0) if c is None else np.asarray(c, float)); return (F, uv) if (fn * d).sum() >= 0 else (F[:, ::-1], uv[:, ::-1])


def rows(prof, r=0.012, dv=0.05, k=3):
    """折线轮廓：拐角磨圆，长段细分。返回高模各行、各行参数、低模各行的参数"""
    P = np.asarray(prof, float); Q = [P[0]]; ix = [0]
    for i in range(1, len(P) - 1):
        a, b, c = P[i - 1], P[i], P[i + 1]; u, v = a - b, c - b; lu, lv = np.linalg.norm(u), np.linalg.norm(v); q = min(r, lu * 0.45, lv * 0.45); p0, p1 = b + u / lu * q, b + v / lv * q
        if q < 0.0006: Q.append(b); ix.append(len(Q) - 1); continue
        for t in np.linspace(0, 1, k + 1): Q.append(p0 * (1 - t) ** 2 + b * 2 * t * (1 - t) + p1 * t * t)
        ix.append(len(Q) - 1 - k // 2 - (k % 2 > 0) + (k % 2 > 0))
    Q.append(P[-1]); ix.append(len(Q) - 1); R = [Q[0]]; m = {0: 0}
    for i in range(1, len(Q)):
        n = max(1, int(math.ceil(np.linalg.norm(Q[i] - Q[i - 1]) / dv)))
        for j in range(1, n + 1): R.append(Q[i - 1] + (Q[i] - Q[i - 1]) * j / n)
        m[i] = len(R) - 1
    R = np.array(R); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(R, axis=0), axis=1))]); return R, L / L[-1], np.array([L[m[i]] / L[-1] for i in ix]), L[-1]


def quads(nu, nv): i, j = np.meshgrid(np.arange(nu), np.arange(nv)); i, j = i.ravel(), j.ravel(); w = nu + 1; return np.stack([j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i], 1), i, j


def chip(V, F, d, amp, w=0.05, sc=7.0, seed=0):
    """棱边磕碰：离棱 d 以内按噪声往里缩"""
    n = K.normals(V, F); z = noise(V, sc, seed, 3); z2 = noise(V, sc * 4, seed + 3, 2); return V - n * (amp * ss(0.50, 0.72, z) * ss(w, 0.0, d + 0.02 * (z2 - 0.5)) + amp * 0.12 * (z2 - 0.5))[:, None]


def drum(name, prof, n, paint, r=0.014, bev=0.018, du=0.05, dv=0.05, wear=0.0, cls=3, dens=1.0, seed=0, **k):
    """n 棱柱的一个侧面：prof 为 (外接圆半径, 高度)；中线朝 +z"""
    R, vh, vl, L = rows(prof, r, dv); hw = lambda q: q * math.sin(math.pi / n); ap = lambda q: q * math.cos(math.pi / n); wd = 2 * hw(max(p[0] for p in prof)); nu = max(6, int(math.ceil(wd / du))); e = min(0.4, bev / max(wd / 2, 1e-3)); t = np.unique(np.concatenate([[-1, -1 + e / 3, -1 + e * 2 / 3, -1 + e], np.linspace(-1 + e, 1 - e, nu - 5), [1 - e, 1 - e * 2 / 3, 1 - e / 3, 1]])); nu = len(t) - 1; S, J = np.meshgrid(t, np.arange(len(R))); q = R[J, 0]; w = hw(q); ed = (1 - np.abs(S)) * w; z = ap(q) - bev * 0.55 * np.clip(1 - ed / bev, 0, 1) ** 2; V = np.stack([S * w, R[J, 1], z], -1).reshape(-1, 3); F, i, j = quads(nu, len(R) - 1); U = (t + 1) / 2; uv = np.stack([np.stack([U[i], vh[j]], 1), np.stack([U[i + 1], vh[j]], 1), np.stack([U[i + 1], vh[j + 1]], 1), np.stack([U[i], vh[j + 1]], 1)], 1)
    c0 = [0, np.mean([p[1] for p in prof]), 0]; F, uv = outward(V, F, uv, c0); V = chip(V, F, ed.reshape(-1), wear, seed=seed) if wear else V; P = np.asarray(prof, float); VL = np.stack([np.stack([-hw(P[:, 0]), P[:, 1], ap(P[:, 0])], 1), np.stack([hw(P[:, 0]), P[:, 1], ap(P[:, 0])], 1)], 1).reshape(-1, 3); m = len(P) - 1; j = np.arange(m); FL = np.stack([j * 2, j * 2 + 1, j * 2 + 3, j * 2 + 2], 1); UL = np.stack([np.stack([0 * j, vl[j]], 1), np.stack([0 * j + 1, vl[j]], 1), np.stack([0 * j + 1, vl[j + 1]], 1), np.stack([0 * j, vl[j + 1]], 1)], 1); FL, UL = outward(VL, FL, UL, c0)
    p = Part(name, V, F, uv, (wd * 0.94, L), paint, tris=2 * m, cls=cls, dens=dens, hard=True, lo=(VL, FL, UL), keep=True, **k); p.attrs['ed'] = ed.reshape(-1); return p


def turn(name, prof, paint, n=24, sec=1, hn=4, r=0.010, dv=0.03, wear=0.0, cls=3, dens=1.0, lod=None, seed=0, **k):
    """旋转体的 1/sec：n 为整圈低模边数。sec>1 时转着重复"""
    R, vh, vl, L = rows(prof, r, dv); c = n // sec; nu = c * hn; a1 = TAU / sec; full = sec == 1; A_, J = np.meshgrid(np.linspace(-a1 / 2, a1 / 2, nu + 1), np.arange(len(R))); q = R[J, 0]; V = np.stack([np.sin(A_) * q, R[J, 1], np.cos(A_) * q], -1).reshape(-1, 3); F, i, j = quads(nu, len(R) - 1); uv = np.stack([np.stack([i / nu, vh[j]], 1), np.stack([(i + 1) / nu, vh[j]], 1), np.stack([(i + 1) / nu, vh[j + 1]], 1), np.stack([i / nu, vh[j + 1]], 1)], 1); mr = max(p[0] for p in prof); P = np.asarray(prof, float)
    y = V[:, 1]; jj = np.repeat(np.arange(len(R)), nu + 1)  # 按轮廓方向判断里外
    d = np.gradient(R, axis=0); nr = np.stack([d[:, 1], -d[:, 0]], 1); fn = np.cross(V[F[:, 2]] - V[F[:, 0]], V[F[:, 3]] - V[F[:, 1]]); m = V[F].mean(1); jm = j; rad = m[:, [0, 2]] / (np.linalg.norm(m[:, [0, 2]], axis=1)[:, None] + 1e-9); s = (fn[:, 0] * rad[:, 0] + fn[:, 2] * rad[:, 1]) * nr[jm, 0] + fn[:, 1] * nr[jm, 1]; flip = s.sum() < 0
    if flip: F, uv = F[:, ::-1], uv[:, ::-1]
    if wear: V = chip(V, F, np.zeros(len(V)), wear, seed=seed)
    def low(cc):
        AL, JL = np.meshgrid(np.linspace(-a1 / 2, a1 / 2, cc + 1), np.arange(len(P))); ql = P[JL, 0]; VL = np.stack([np.sin(AL) * ql, P[JL, 1], np.cos(AL) * ql], -1).reshape(-1, 3); FL, i, j = quads(cc, len(P) - 1); UL = np.stack([np.stack([i / cc, vl[j]], 1), np.stack([(i + 1) / cc, vl[j]], 1), np.stack([(i + 1) / cc, vl[j + 1]], 1), np.stack([i / cc, vl[j + 1]], 1)], 1); return (VL, FL[:, ::-1], UL[:, ::-1]) if flip else (VL, FL, UL)
    nt = c * (len(P) - 1) * 2; p = Part(name, V, F, uv, (mr * a1 * 0.92, L), paint, tris=nt, cls=cls, dens=dens, hard=True, lo=lambda t: low(c if t > nt * 0.75 else max(3, c // 2)), keep=True, **k); p.radial = True; return p


def box(name, w, h, d, paint, r=0.012, du=0.06, wear=0.0, cls=3, dens=1.0, faces='XxYyZz', seed=0, taper=(1, 1), **k):
    """方料：w×h×d，底面在 y=0；faces 去掉看不见的面（X +x，x −x，Y 顶，y 底，Z 前，z 后）；taper 顶面收分"""
    H = np.array([w, h, d]) / 2; Vs, Fs, Us, VL, FL, UL = [], [], [], [], [], []; b = 0; ox = 0.0; ax = {'X': (2, 1, 0, 1), 'x': (2, 1, 0, -1), 'Y': (0, 2, 1, 1), 'y': (0, 2, 1, -1), 'Z': (0, 1, 2, 1), 'z': (0, 1, 2, -1)}; hm = 0.0
    def line(a): e = min(r, a * 0.45); m = max(2, int(math.ceil((a - e) * 2 / du))); return np.concatenate([[-a, -a + e * 0.35, -a + e * 0.7], np.linspace(-a + e, a - e, m + 1), [a - e * 0.7, a - e * 0.35, a]])
    tp = lambda V: V * np.stack([1 + (taper[0] - 1) * (V[:, 1] / h + 0.5), np.ones(len(V)), 1 + (taper[1] - 1) * (V[:, 1] / h + 0.5)], 1) + [0, h / 2, 0]
    for f in faces:
        a, c, n, s = ax[f]; x, y = line(H[a]), line(H[c]); X, Y = np.meshgrid(x, y); q = np.zeros(X.shape + (3,)); q[..., a] = X; q[..., c] = Y; q[..., n] = H[n] * s; q = q.reshape(-1, 3); e = np.minimum(r, H * 0.45); i_ = np.clip(q, -H + e, H - e); g = q - i_; g /= np.linalg.norm(g / e, axis=1)[:, None] + 1e-9; Vs.append(i_ + g); F, i, j = quads(len(x) - 1, len(y) - 1); u = (x + H[a]) + ox; v = y + H[c]; uv = np.stack([np.stack([u[i], v[j]], 1), np.stack([u[i + 1], v[j]], 1), np.stack([u[i + 1], v[j + 1]], 1), np.stack([u[i], v[j + 1]], 1)], 1); F, uv = outward(Vs[-1], F, uv, [0, 0, 0]); Fs.append(F + b); Us.append(uv); b += len(q)
        qc = np.zeros((4, 3)); qc[:, a] = np.array([-1, 1, 1, -1]) * H[a]; qc[:, c] = np.array([-1, -1, 1, 1]) * H[c]; qc[:, n] = H[n] * s; uc = np.array([[ox, 0], [ox + 2 * H[a], 0], [ox + 2 * H[a], 2 * H[c]], [ox, 2 * H[c]]])[None]; Fc, uc = outward(qc, np.array([[0, 1, 2, 3]]), uc, [0, 0, 0]); VL.append(qc); FL.append(Fc + len(VL) * 4 - 4); UL.append(uc); ox += 2 * H[a] + 0.02; hm = max(hm, 2 * H[c])
    V, F, uv, VL, FL, UL = [np.concatenate(x) for x in (Vs, Fs, Us, VL, FL, UL)]; sz = np.array([ox, hm]); _, a, inv = np.unique(np.round(V * 1e5).astype(np.int64), axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1); ed = np.sort(H - np.abs(V), axis=1)[:, 1]; V = V[a]; ed = ed[a]; F = inv[F]; V = chip(V, F, ed, wear, seed=seed) if wear else V; _, a, inv = np.unique(np.round(VL * 1e5).astype(np.int64), axis=0, return_index=True, return_inverse=True); FL = inv.reshape(-1)[FL]; p = Part(name, tp(V), F, uv / sz, tuple(sz), paint, tris=2 * len(FL), cls=cls, dens=dens, hard=True, lo=(tp(VL[a]), FL, UL / sz), keep=True, **k); p.attrs['ed'] = ed; return p


def sheet(name, fn, size, paint, hi=(40, 40), lo=(6, 6), cls=0, dens=1.0, flip=False, hard=False, lod=True, **k):
    """参数曲面：fn(u, v)->N×3"""
    V, F, uv = K.grid(fn, *hi, flip=flip); a = K.grid(fn, *lo, flip=flip); b = K.grid(fn, max(1, lo[0] // 2), max(1, lo[1] // 2), flip=flip); nt = lo[0] * lo[1] * 2; return Part(name, V, F, uv, size, paint, tris=nt, cls=cls, dens=dens, hard=hard, lo=(lambda t: a if t > nt * 0.75 or not lod else b), keep=True, **k)


def rod(name, P, r, paint, k=8, hk=16, n=None, flat=1.0, cap=True, cls=3, dens=1.0, up=None, close=False, shape=None, lon=None, **kw):
    """弯管：P 控制点。r 数值或 r(t)"""
    f = K.curve(P, close=close) if len(P) > 2 else (lambda t: np.asarray(P[0], float) + (np.asarray(P[1], float) - np.asarray(P[0], float)) * np.asarray(t)[:, None]); L = K.length(f(np.linspace(0, 1, 60))); n = n or max(2, int(L / 0.18)); hn = max(n * 3, int(L / 0.03)); t = lambda m: np.linspace(0, 1, m + (0 if close else 1), endpoint=not close); rr = r if callable(r) else (lambda q: np.full(len(np.atleast_1d(q)), float(r))); a = K.tube(f(t(hn)), rr(t(hn)), hk, up=up, close=close, flat=flat, cap=cap); lo = K.tube(f(t(n)), rr(t(n)), k, up=up, close=close, flat=flat, cap=cap); lo2 = K.tube(f(t(max(1, n // 2))), rr(t(max(1, n // 2))), max(3, k // 2 + 1), up=up, close=close, flat=flat, cap=cap); nt = 2 * n * k; p = Part(name, *a, (float(np.mean(rr(t(hn)))) * TAU * 0.9, L), paint, tris=nt, cls=cls, dens=dens, lo=lambda q: lo if q > nt * 0.75 else lo2, keep=True, **kw); return p


# —— 画法 ——
def stone(c='#a7b3bf', c2='#7f8b98', moss=0.5, joint=None, seed=0, rough=0.78, dirt=0.5, vein=0.25, top=0.0):
    """石料：大面深浅、麻点、水渍，低处和缝里长青苔；joint=(宽, 高) 砌缝"""
    def f(g):
        n = g.n3(3.2, seed, 4); n2 = g.n3(16, seed + 5, 4); n3 = g.n3(85, seed + 9, 3); g.fill(g.ramp(np.clip(0.5 + (n - 0.5) * 1.5 + (n2 - 0.5) * 0.7, 0, 1), c2, c), rough); g.mul(0.90 + 0.20 * n3); p = cells(g.P, 95, seed); g.h -= 0.0016 * ss(0.30, 0.10, p[:, 0]) * (p[:, 2] > 0.6); g.h += 0.0016 * (n2 - 0.5) + 0.0009 * (n3 - 0.5); g.rough += 0.14 * (n2 - 0.5)
        if vein: v = np.abs(g.n3(2.1, seed + 21, 5) - 0.5); g.mix(ss(0.022, 0.0, v) * vein, '#e8eef4')
        if joint:
            bw, bh = joint; W_, L = g.part.size; row = np.floor(g.mv / bh); x = g.mu / bw + 0.5 * (row % 2); d = np.minimum(np.abs((x + 0.5) % 1 - 0.5) * bw, np.abs((g.mv / bh + 0.5) % 1 - 0.5) * bh) + 0.004 * (n2 - 0.5); m = ss(0.010, 0.002, d); id_ = noise(np.stack([np.floor(x) * 7.31, row * 3.77, np.full(g.n, seed + 0.5)], 1), 1.0, 3); g.mul(0.88 + 0.24 * id_); g.mix(m, '#3a3e40', rough=0.95, h=-0.007)
        y = g.P[:, 1]; w = ss(0.55, 0.0, y + 0.35 * (n - 0.5)); g.mix(w * dirt * (0.35 + 0.5 * n2), '#4c4a40', rough=0.9); mo = np.clip(ss(0.55, 0.20, g.ao) * 0.9 + ss(0.45, 0.0, y) * 0.5 + top * ss(0.5, 0.9, g.N[:, 1]), 0, 1) * ss(0.42, 0.62, g.n3(5, seed + 31, 4)) * moss; g.mix(mo, g.ramp(n3, '#2f3f1a', '#6d8436'), rough=0.95, h=0.0030); g.wear = 0.8; g.aok = 1.05
    return f

def relief(base, img, w, h=0.0045, dark=0.35, band=None, gold=None, rot=False, hh=None):
    """石雕：把花纹浮雕压在 base 上；band=(v0, v1) 只在这一段；gold 描金"""
    def f(g):
        base(g); m = g.tile(img, w, hh, rot=rot)
        if band: k = ss(band[0] - 0.004, band[0] + 0.004, g.v) * ss(band[1] + 0.004, band[1] - 0.004, g.v); m = m * k; g.mul(1 - dark * 0.6 * k * (1 - m))
        else: g.mul(1 - dark * 0.6 * (1 - m))
        g.h += h * m; (g.mix(m * 0.9, gold, rough=0.32, metal=1.0) if gold else None)
    return f

def bands(base, *bs, c=GOLD):
    """base 外加几道金箍，bs 为 (v0, v1)"""
    def f(g):
        base(g); n = g.n3(20, 3, 3)
        for b in bs: k = ss(b[0] - 0.003, b[0] + 0.003, g.v) * ss(b[1] + 0.003, b[1] - 0.003, g.v); g.mix(k, hx(b[2] if len(b) > 2 else c) * (0.82 + 0.36 * n[:, None]), rough=0.30, metal=1.0, h=0.004)
    return f

def bronze(c='#c8903c', pt=None, w=0.12, green=0.5, rough=0.36, seed=0, h=0.004):
    """铜：凹处生绿锈，凸处磨亮"""
    def f(g):
        A.metal(g, c, seed=seed, rough=rough)
        if pt is not None: m = g.tile(pt, w); g.mul(0.62 + 0.5 * m); g.h += h * m
        n = g.n3(9, seed + 3, 4); k = np.clip(ss(0.62, 0.25, g.ao) + 0.35, 0, 1) * ss(0.48, 0.68, n) * green; g.mix(k, g.ramp(g.n3(40, seed, 3), '#2f6a5c', '#6fae94'), rough=0.85, metal=0.15); g.wear = 1.0
    return f

def lacquer(c, c2, pt=None, w=0.16, gold='#e8b650', rough=0.26, seed=0, edge=None):
    """彩漆：深浅渐变，描金花纹；edge 镶金边宽度"""
    def f(g):
        n = g.n3(8, seed, 4); g.fill(g.ramp(np.clip(g.v + (n - 0.5) * 0.4, 0, 1), c, c2), rough); g.mul(0.88 + 0.24 * g.n3(40, seed + 2, 3))
        if pt is not None: m = g.tile(pt, w); g.mix(m, gold, rough=0.3, metal=0.95, h=0.0022)
        if edge: W_, L = g.part.size; d = np.minimum(np.minimum(g.mu, W_ - g.mu), np.minimum(g.mv, L - g.mv)); g.mix(ss(edge + 0.002, edge - 0.002, d), hx(gold) * (0.85 + 0.3 * n[:, None]), rough=0.3, metal=1.0, h=0.004)
        g.wear = 0.7
    return f

def gem(c='#1f8fe0', c2='#bff0ff', e=0.8, seed=0):
    """发光的晶石：里面有云絮和亮芯"""
    def f(g): n = g.n3(3.5, seed, 4); fr = np.clip(g.N[:, 1] * 0.35 + 0.5, 0, 1); t = np.clip(0.15 + 0.75 * fr * n * 1.5 + 0.25 * g.v, 0, 1); g.fill(g.ramp(t, c, c2), 0.10); v = np.abs(g.n3(5, seed + 5, 3) - 0.5); g.mix(ss(0.03, 0.0, v) * 0.6, c2); g.emit[:] = np.clip(e * (0.45 + 0.6 * t), 0, 1); g.aok = 0.15; g.cav = 0.3; g.wear = 0.2
    return f

def tiles(c='#123f8c', c2='#4a90e0', cols=12, rws=9, seed=0, moss=0.25, rim='#d9e8f4'):
    """琉璃瓦：每片深浅不同，釉面反光，接缝积灰"""
    def f(g):
        i, j = np.floor(g.u * cols * 2), np.floor(g.v * rws); r = noise(np.stack([i * 3.7, j * 5.1, np.full(g.n, seed + 0.3)], 1), 1, seed); n = g.n3(6, seed, 4); fv = (g.v * rws) % 1; g.fill(g.ramp(np.clip(0.18 + 0.55 * r + 0.35 * (n - 0.5) + 0.25 * fv, 0, 1), c, c2), 0.24); g.mul(0.82 + 0.30 * g.n3(50, seed + 1, 3)); g.rough += 0.25 * (g.n3(22, seed + 6, 3) - 0.4); bx = np.abs((g.u * cols) % 1 - 0.5); g.mul(1 - 0.42 * ss(0.24, 0.31, bx) * ss(0.40, 0.33, bx)); g.mul(1 - 0.45 * ss(0.10, 0.0, fv)); g.mix(ss(0.86, 0.97, fv) * 0.60, '#a8d2f6'); bd = ss(0.835, 0.845, g.v) * ss(0.955, 0.945, g.v); g.mix(bd * ss(0.32, 0.26, bx) * 0.85, rim, rough=0.2); g.mix(bd * ss(0.17, 0.13, bx), GOLD, rough=0.3, metal=1.0, h=0.004); k = ss(0.5, 0.2, g.ao) * ss(0.5, 0.7, g.n3(4, seed + 8, 4)) * moss; g.mix(k, '#4a5a2a', rough=0.95); g.wear = 0.5
    return f


# —— 常用构件 ——
def petal(name, w, h, paint, tilt=0.5, curl=0.35, t=0.03, lo=(4, 5), bow=0.25):
    """莲瓣：立在 +z 前方，往外倾"""
    def fn(u, v, back=0.0):
        q = u * 2 - 1; ww = w * np.sin(np.clip(v * 0.86 + 0.13, 0, 1) * math.pi) ** 0.62 * 0.5; z = np.sin(v * (1 + curl) * 1.35) * tilt * h - bow * w * q * q * (1 - 0.4 * v); return np.stack([q * ww, h * v, z - back], 1)
    return sheet(name, fn, (w, h * 1.1), paint, (22, 26), lo, cls=3)

def crystal(name, h, r, paint, n=6, prof=((0.02, 0.0), (0.72, 0.16), (1.0, 0.34), (0.80, 0.74), (0.02, 1.0)), rough=0.0):
    """六棱晶体，底在 y=0"""
    V, F, uv = K.lathe([(a * r, b * h) for a, b in prof], n); return Part(name, V, F, uv, (TAU * r, h * 1.15), paint, tris=len(F) * 2, cls=4, hard=True, lo=(V, F, uv), keep=True, dens=1.0)

def ring(name, R, w, t, paint, n=40, hn=120, k=6, sq=True, dens=1.0):
    """圆环：截面 w 宽 t 厚"""
    sh = np.array([[1, 0.55], [0.55, 1], [-0.55, 1], [-1, 0.55], [-1, -0.55], [-0.55, -1], [0.55, -1], [1, -0.55]]) * [w / 2, t / 2] if sq else None
    def mk(m, kk): a = np.arange(m) / m * TAU; P = np.stack([np.sin(a) * R, 0 * a, np.cos(a) * R], 1); return K.tube(P, 1.0 if sq else t / 2, kk, up=(0, 1, 0), close=True, shape=sh)
    a, b, c = mk(hn, 14), mk(n, k), mk(n // 2, max(4, k - 2)); nt = len(b[1]) * 2; return Part(name, *a, ((w + t) * 2 if sq else t * math.pi, TAU * R), paint, tris=nt, cls=3, lo=lambda q: b if q > nt * 0.75 else c, keep=True, dens=dens)

def roof(name, half, h, y, lift=0.34, top=0.16, cols=12, rws=9, c='#123f8c', c2='#4a90e0', seed=0, ext=0.16, bell=True, dens=1.0):
    """四角攒尖顶的一面（中线朝 +z）和一条垂脊（朝 45 度角）；half 檐口半宽"""
    def surf(u, v, tile=1.0):
        q = u * 2 - 1; w = top + (half - top) * v ** 0.92; c_ = np.abs(q) ** 3.2 * v ** 2.2; X = q * (w + ext * c_); Z = w + ext * c_; Y = y + h * (1 - v) ** 1.55 + lift * c_ - 0.02 * v
        if tile:
            a = (u * cols) % 1; bar = np.sqrt(np.clip(1 - ((a - 0.5) / 0.27) ** 2, 0, 1)); st = (v * rws) % 1; n_ = np.stack([0 * u, 0 * u + 0.80, 0 * u + 0.6], 1); hh = (0.050 * bar + 0.016 * (1 - bar) * np.cos((a - 0.5) * TAU) * -1 + 0.022 * st) * (0.55 + 0.45 * v) * tile * half / 1.55; return np.stack([X, Y, Z], 1) + n_ * hh[:, None]
        return np.stack([X, Y, Z], 1)
    pt = tiles(c, c2, cols, rws, seed); V, F, uv = K.grid(lambda u, v: surf(u, v), cols * 12, rws * 10, flip=False); F, uv = outward(V, F, uv, [0, y - 2.0, 0]); mk = lambda a, b: (lambda q: (q[0], *outward(q[0], q[1], q[2], [0, y - 2.0, 0])))(K.grid(lambda u, v: surf(u, v, 0) + np.array([0, 0.028, 0.018]), a, b)); lo, lo2 = mk(10, 6), mk(6, 4); nt = 120; A1 = Part(name, V, F, uv, (half * 1.5, h * 1.9), pt, tris=nt, cls=3, lo=lambda t: lo if t > nt * 0.75 else lo2, keep=True, dens=dens); out = [(A1, 4, 0.0)]
    # 檐口：瓦当一排，下面是金色滴水线
    def eave(u, v): e = surf(u, np.ones_like(u), 0); d = np.stack([0 * u, -0.10 * v * half / 1.55 + 0.045 * (1 - v), 0.035 * np.cos(v * 2.4)], 1); return e + d
    def pe(g):
        x = (g.u * cols) % 1 - 0.5; W_ = g.part.size[0] / cols; r = np.hypot(x * W_, (g.v - 0.42) * g.part.size[1]) / (W_ * 0.36); A.gold(g, '#d9a03c', seed=seed); g.mix(ss(1.0, 0.92, r), c2, rough=0.25, metal=0.0, h=0.010); g.mix(ss(0.62, 0.52, r), '#f0c060', rough=0.28, metal=1.0, h=0.006); g.mix(ss(0.30, 0.22, r), c, rough=0.25, metal=0, h=-0.002); g.mix(ss(0.80, 0.9, g.v), '#8a5a20', metal=0.8)
    e = sheet(name + 'e', eave, (half * 2, 0.17 * half / 1.55 + 0.02), pe, (cols * 10, 8), (10, 1), cls=3, dens=dens); e.F, e.uv = outward(e.V, e.F, e.uv, [0, y, 0]); lo0 = e.lo; e.lo = lambda t: (lambda q: (q[0], *outward(q[0], q[1], q[2], [0, y, 0])))(lo0(t)); out.append((e, 4, 0.0))
    # 檐底：望板和椽子
    def under(u, v): q = u * 2 - 1; a = surf(u, np.ones_like(u), 0) + np.array([0, -0.10 * half / 1.55, 0]); w = top + (half - top) * 0.45; b = np.stack([q * w, 0 * u + y + 0.06, 0 * u + w], 1); return a + (b - a) * v[:, None]
    def pu(g): A.wood(g, '#7a3a24', '#4a2014', along='v'); x = (g.u * cols * 1.5) % 1; m = ss(0.30, 0.22, np.abs(x - 0.5)); g.mul(0.55 + 0.6 * m); g.h += 0.02 * m; g.mix(m * ss(0.10, 0.04, g.v), '#e2ab48', metal=1, rough=0.35)
    b = sheet(name + 'u', under, (half * 2, half * 0.8), pu, (cols * 8, 10), (8, 1), cls=3, dens=dens * 0.6); b.F, b.uv = outward(b.V, b.F, b.uv, [0, y + 2.5, 0]); lo1 = b.lo; b.lo = lambda t: (lambda q: (q[0], *outward(q[0], q[1], q[2], [0, y + 2.5, 0])))(lo1(t)); out.append((b, 4, 0.0))
    # 垂脊：从宝顶沿角梁而下，末端翘起
    s = math.sqrt(2); vs = np.linspace(0.02, 1, 9); R = np.array([surf(np.array([1.0]), np.array([v]), 0)[0] for v in vs]); P = np.stack([0 * vs, R[:, 1] + 0.055 * half / 1.55, R[:, 0] * s], 1); P = np.concatenate([P, [P[-1] + np.array([0, 0.13, 0.11]) * half / 1.55, P[-1] + np.array([0, 0.30, 0.13]) * half / 1.55]]); k = half / 1.55
    pr = bands(lacquer(c, c2, None, seed=seed + 3, rough=0.24), *[(x, x + 0.018) for x in np.linspace(0.06, 0.88, 9)], (0.90, 1.0)); out.append((rod(name + 'r', P, lambda t: k * (0.075 + 0.02 * np.sin(np.asarray(t) * 60) * 0.25) * (1 - 0.72 * np.clip((np.asarray(t) - 0.86) / 0.14, 0, 1) ** 1.3), pr, k=6, hk=14, n=9, up=(0, 1, 0), dens=dens), 4, math.pi / 4))
    if bell:
        import props as X
        q = P[-3] + np.array([0, -0.26, -0.02]) * k; ch = X.chime(q, r=0.085 * k, h=0.17 * k, paint=bronze('#dca545', green=0.25), tris=140, dens=1.0); out.append((ch, 4, math.pi / 4)); out.append((rod(name + 'h', [P[-3] + np.array([0, -0.02, -0.02]) * k, q + np.array([0, 0.17, 0]) * k], 0.010 * k, bronze(green=0), k=3, hk=6, n=1), 4, math.pi / 4))
    return out, surf
