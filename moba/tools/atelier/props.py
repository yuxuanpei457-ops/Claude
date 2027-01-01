"""小件：铃铛、流苏、玉佩、簪子、绳结、宝石、飘带。都返回 Part 列表。"""
import math, numpy as np
import kit as K, paint as A, pat
from kit import Part, TAU, lathe, tube, curve, grid, merge
from human import nrm, rot, ss


def place(V, o, y=(0, 1, 0), z=(0, 0, 1), s=1.0):
    """把以 y 为上的小件摆到 o，y 轴朝 y，z 轴大致朝 z"""
    y = nrm(np.asarray(y, float)); z = np.asarray(z, float); z = nrm(z - y * np.dot(z, y)) if abs(np.dot(nrm(z), y)) < 0.999 else nrm(np.cross(y, [1, 0, 0.1])); x = np.cross(y, z); return np.asarray(V, float) * s @ np.stack([x, y, z]) + np.asarray(o, float)

def pgold(c='#e8b450', pt=None, w=0.05, hc='#fff0c0', h=0.0008, **k):
    def f(g):
        A.gold(g, c, **k)
        if pt is not None: g.mix(g.tile(pt, w), hc, h=h)
    return f
def psilver(c='#ccd6e4', pt=None, w=0.05, hc='#ffffff', h=0.0008, **k):
    def f(g):
        A.metal(g, c, rough=0.24, **k)
        if pt is not None: g.mix(g.tile(pt, w), hc, h=h)
    return f
def pgem(c, c2, e=0.35):
    def f(g):
        n = g.n3(60, 3, 3); fr = np.clip(g.N[:, 1] * 0.5 + 0.5, 0, 1); g.fill(g.ramp(np.clip(fr * 0.7 + n * 0.4, 0, 1), c, c2), 0.08); g.emit[:] = e * (0.3 + 0.7 * (1 - fr)); g.aok = 0.4
    return f
def pcord(c, c2=None, pitch=0.008):
    def f(g): a = np.sin((g.v * g.part.size[1] / pitch + g.u) * TAU); g.fill(c, 0.75); g.mul(0.72 + 0.34 * (a * .5 + .5)); g.h += 0.0010 * a
    return f

def bell(o, r=0.018, y=(0, 1, 0), name='bell', paint=None, bone=None, tris=150, dens=1.3):
    """虎头铃：圆肚、腰线、开口"""
    p = [(0.10, 1.18), (0.16, 1.10), (0.20, 1.0), (0.55, 0.90), (0.88, 0.62), (1.0, 0.25), (1.05, 0.12), (1.05, 0.04), (0.98, -0.02), (0.92, -0.35), (0.66, -0.70), (0.30, -0.88), (0.02, -0.92)]; V, F, uv = lathe([(a * r, b * r) for a, b in p], 20)
    def f(g):
        (paint or pgold())(g); sl = (np.abs(((g.u * 2) % 1) - 0.5) < 0.05) & (g.v > 0.62); g.mix(sl * 1.0, '#140c06', rough=0.9, metal=0, h=-0.0015)
    q = Part(name, place(V, o, y), F, uv, (TAU * r, r * 2.6), f, tris=tris, cls=3, dens=dens); return q.rigid(bone) if bone else q

def chime(o, r=0.05, h=0.09, y=(0, 1, 0), name='chime', paint=None, bone=None, tris=360, dens=1.2, lip=1.0):
    """钟形铃：外撇口，厚边，内壁"""
    p = [(0.02, 1.0), (0.30, 0.985), (0.50, 0.94), (0.60, 0.86), (0.64, 0.70), (0.66, 0.50), (0.72, 0.28), (0.84, 0.10), (1.0 * lip, 0.0), (1.02 * lip, -0.03), (0.97 * lip, -0.045), (0.88, 0.02), (0.74, 0.18), (0.62, 0.45), (0.56, 0.78), (0.02, 0.86)]; V, F, uv = lathe([(a * r, b * h) for a, b in p], 32)
    q = Part(name, place(V, o, y), F, uv, (TAU * r * 0.8, h * 2.1), paint or pgold(), tris=tris, cls=3, dens=dens); return q.rigid(bone) if bone else q

def tassel(o, L=0.12, r=0.012, c='#c8324a', cap=None, name='tassel', bone=None, d=(0, -1, 0), tris=130):
    """流苏：包头加穗子"""
    d = nrm(np.asarray(d, float)); P = np.asarray(o, float) + d * np.linspace(0, 1, 9)[:, None] * L; V, F, uv = tube(P, lambda t: r * (0.55 + 0.75 * np.sin(np.minimum(t * 2.2, 1.57)) + 0.25 * t), k=22, up=(0.1, 0.2, 1))
    def f(g):
        A.silk(g, c, rough=0.55); s = 0.5 + 0.5 * np.cos(g.u * TAU * 22 + 2 * g.n2(40, 6)); b = g.v > 0.20; g.mul(np.where(b, 0.55 + 0.6 * s, 1.0)); g.h += 0.0012 * s * b; m = (g.v < 0.20) * 1.0; g.mix(m, cap or '#e8b450', rough=0.28, metal=1); g.mix((np.abs(g.v - 0.20) < 0.02) * 1.0, '#fff0c0', metal=1, h=0.001)
    q = Part(name, V, F, uv, (TAU * r * 1.3, L), f, tris=tris, cls=0); return q.rigid(bone) if bone else q

def pendant(o, r=0.03, y=(0, 1, 0), z=(0, 0, 1), c='#7fd0b8', name='pendant', bone=None, paint=None, hole=0.35, t=0.18, tris=180):
    """玉佩：环形，浮雕云纹"""
    p = [(hole, -t * .5), (hole - .03, 0), (hole, t * .5), (0.5 * (1 + hole), t * .62), (0.97, t * .5), (1.0, 0), (0.97, -t * .5), (0.5 * (1 + hole), -t * .62), (hole, -t * .5)]; V, F, uv = lathe([(a * r, b * r) for a, b in p], 28); V = V[:, [0, 2, 1]] * [1, 1, 1]; F = F[:, ::-1]; uv = uv[:, ::-1]
    def f(g): (paint(g) if paint else A.jade(g, c)); m = pat.scrollband(); g.mix(A.sample(m, g.u * 4, (g.v * 2) % 1) * 0.6, '#ffffff', h=0.0008)
    q = Part(name, place(V, o, y, z), F, uv, (TAU * r * .8, r * 1.8), f, tris=tris, cls=4, dens=1.3); return q.rigid(bone) if bone else q

def gem(o, r=0.014, z=(0, 0, 1), y=(0, 1, 0), c='#2a7ad8', c2='#c0f0ff', name='gem', bone=None, sy=1.3, bez='#e8b450', e=0.4, tris=150, facet=8):
    """包边宝石：切面石头加金属托"""
    n = facet; rows = [(0.02, .62), (0.52, .56), (0.86, .30), (1.0, 0.05)]; V, F, uv = lathe([(a * r, b * r) for a, b in rows], n); a = Part(name, place(V[:, [0, 2, 1]] * [1, sy, 1], o, y, z), F[:, ::-1], uv[:, ::-1], (TAU * r * .7, r * 1.2), pgem(c, c2, e), tris=n * 6, cls=4, hard=True, dens=1.4); rows = [(1.0, 0.06), (1.06, 0.22), (1.18, 0.26), (1.30, 0.16), (1.34, -0.10)]; V, F, uv = lathe([(q * r, b * r) for q, b in rows], 20); b = Part(name + 'b', place(V[:, [0, 2, 1]] * [1, sy, 1], o, y, z), F[:, ::-1], uv[:, ::-1], (TAU * r * 1.15, r * .7), pgold(bez), tris=tris - n * 6 if tris > n * 6 + 60 else 80, cls=3)
    if bone: a.rigid(bone); b.rigid(bone)
    return [a, b]

def ribbon(P, w=0.03, up=(0, 0, 1), name='ribbon', paint=None, n=None, sag=0.0, tris=120, wf=None, bone=None, m=3, curlx=0.0, **k):
    """飘带：沿曲线的薄片，宽度可变"""
    n = n or max(10, int(K.length(P) / 0.02)); Q = curve(P)(np.linspace(0, 1, n + 1)); U = np.array([up(q) for q in Q]) if callable(up) else np.broadcast_to(np.asarray(up, float), Q.shape); T, X, N = K.frames(Q, U); t = np.linspace(0, 1, n + 1); W = np.array([wf(a) for a in t]) * w if wf else np.full(n + 1, w)
    def fn(u, v): i = np.round(v * n).astype(int); s = u - 0.5; return Q[i] + X[i] * (s * W[i])[:, None] + N[i] * ((0.25 - s * s) * curlx * W[i] * 4)[:, None]
    V, F, uv = grid(fn, m, n); p = Part(name, V, F, uv, (float(np.mean(W)), K.length(Q)), paint, tris=tris, **k); p.vv = np.repeat(t, m + 1); return p.rigid(bone) if bone else p

def crescent(o, R=0.05, w=0.012, z=(0, 0, 1), y=(0, 1, 0), span=2.15, th=0.5, c='#ecb95a', name='moon', bone=None, tris=260):
    """弯月：中间厚、两头尖的一道弧，开口朝 y"""
    z = nrm(np.asarray(z, float)); y = np.asarray(y, float); y = nrm(y - z * np.dot(y, z)); x = np.cross(y, z); a = np.linspace(-span, span, 29); f = np.sin(np.linspace(0.015, 0.985, 29) * math.pi) ** 0.85; P = np.asarray(o, float) + (x * np.sin(a)[:, None] - y * np.cos(a)[:, None]) * (R - w * f * 0.8)[:, None]
    p = Part(name, *K.tube(P, w * (0.04 + 0.96 * f), 10, up=z, flat=th), (TAU * w * 0.8, 2 * span * R), lambda g: (A.gold(g, c), g.mix(ss(0.040, 0.022, np.abs((g.u * 2) % 1 - 0.5)) * 0.8, '#fff0c0', metal=1, rough=0.24, h=0.0008)), tris=tris, cls=3); return p.rigid(bone) if bone else p


def flower(o, z=(0, 0, 1), r=0.03, c0='#ffe0ec', c1='#f07aa8', heart='#f0c040', n=5, layers=2, y=(0, 1, 0), name='flower', bone=None, cup=0.30, wide=0.78, notch=0.0, tris=None):
    """绢花：一层层花瓣，花心一点金"""
    z = nrm(np.asarray(z, float)); y = np.asarray(y, float); y = nrm(y - z * np.dot(y, z)); x = np.cross(y, z); o = np.asarray(o, float)
    def make(gu, gv):
        ms = []
        for l in range(layers):
            for i in range(n):
                a = (i + 0.5 * l) / n * TAU; d = x * math.sin(a) + y * math.cos(a); s_ = np.cross(d, z); k = 1 - 0.30 * l
                def fn(u, v, d=d, s_=s_, k=k, l=l): q = u * 2 - 1; w = np.sin(np.pi * np.clip(v, 0.02, 0.985) ** 0.62) ** 0.75 * wide * 0.62; h = (cup + 0.42 * l) * v ** 1.4 - 0.30 * v ** 4 + 0.16 * q * q * (0.3 + v); return o + (d * (v * k * (1 - notch * np.exp(-(q / 0.28) ** 2) * v ** 6))[:, None] + s_ * (q * w * k)[:, None] + z * (h * k * 0.8 + 0.05 * l)[:, None]) * r
                V, F, uv = grid(fn, gu, gv); nn = np.cross(V[F[:, 2]] - V[F[:, 0]], V[F[:, 3]] - V[F[:, 1]]) @ z
                if nn.sum() < 0: F, uv = F[:, ::-1], uv[:, ::-1]
                ms.append((V, F, uv))
        rows = [(0.02, .34), (0.12, .32), (0.17, .20), (0.15, 0.05)]; V, F, uv = lathe([(a * r, b * r) for a, b in rows], 7 if gu < 5 else 12); V = place(V, o + z * r * 0.10 * layers, z, y); ms.append((V, F, uv)); return ms
    hi = make(6, 6); V, F, uv = K.merge(hi); m = len(hi); ns = {}
    def f(g):
        i = np.floor(g.u * m); u = (g.u * m) % 1; q = np.abs(u - 0.5) * 2; h = i > m - 1.5; g.fill(g.ramp(np.clip(g.v * 1.05 + 0.12 * (q - 0.5), 0, 1), c1, c0, c0, c1) if False else g.ramp(np.clip(g.v, 0, 1), c1, c0, c1), 0.55); vein = np.abs(np.sin(u * 22 + (u - 0.5) * g.v * 10)); g.mul(0.90 + 0.12 * vein); g.mix((q > 0.86) * 0.5 + (g.v > 0.93) * 0.5, '#ffffff'); g.mix(h * 1.0, heart, metal=0.8, rough=0.35, h=0.0004); g.aok = 0.45; g.cav = 0.2
    lo = make(3, 4); L = K.merge(lo); lq = make(1, 2); L1 = K.merge(lq); p = Part(name, V, F, uv, (r * 0.9 * m, r * 1.1), f, tris=0, cls=0); nt = len(L[1]) * 2; p.tris = nt; p.lo = lambda t: L if t > nt * 0.75 else L1; p.noflip = True
    return p.rigid(bone) if bone else p


def bow(o, s=0.10, z=(0, 0, 1), y=(0, 1, 0), c='#c9202c', c2=None, edge=None, name='bow', bone='head', tilt=0.35, puff=0.30, knot=None, tris=460, droop=0.0, paint=None):
    """蝴蝶结：两片鼓起来的结环，褶子从中间的结往外放射，再扎一个小结"""
    z = nrm(np.asarray(z, float)); y = np.asarray(y, float); y = nrm(y - z * np.dot(y, z)); x = np.cross(y, z); o = np.asarray(o, float); out = []
    prof = lambda v: 0.13 + 0.42 * np.sin(np.clip(v, 0, 1) ** 0.85 * math.pi * 0.72) ** 1.15
    for k in (1, -1):
        dx = nrm(x * k * math.cos(tilt) + y * math.sin(tilt)); dy = nrm(np.cross(z, dx)) * k
        def fn(u, v):  # u 绕截面一圈，v 从结到外缘
            a = u * TAU; ca, sa = np.cos(a), np.sin(a); q = np.sin(np.clip(v, 0, 1) * math.pi / 2); w = prof(q) * np.sqrt(np.clip(1 - np.maximum(0, (v - 0.72) / 0.29) ** 2.4, 0, 1)); fold = 1 + 0.10 * np.cos(ca * 9.0 + 1.0) * (1 - v * 0.55); t = puff * (0.30 + 0.70 * np.sin(np.clip(v, 0, 1) ** 0.8 * math.pi * 0.80)) * np.sqrt(np.clip(1 - np.maximum(0, (v - 0.76) / 0.25) ** 2.6, 0, 1)) * fold; r = 1.0 * q; dip = -0.10 * np.exp(-(ca / 0.45) ** 2) * np.sin(np.clip(v, 0, 1) * math.pi) * (sa > 0)
            return o + (dx * r[:, None] + dy * (ca * w)[:, None] + z * (np.sign(sa) * np.abs(sa) ** 0.80 * t * 0.52 + dip)[:, None] - np.array([0, 1.0, 0]) * (droop * r * r)[:, None]) * s
        V, F, uv = grid(fn, 40, 26, closed=True); fnm = np.cross(V[F[:, 2]] - V[F[:, 0]], V[F[:, 3]] - V[F[:, 1]]); m = V[F].mean(1) - (o + dx * s * 0.5)
        if (fnm * m).sum() < 0: F, uv = F[:, ::-1], uv[:, ::-1]
        def f(g, s_=s):
            a = np.cos(g.u * TAU); (paint(g) if paint else A.silk(g, c, rough=0.46)); rd = np.cos(a * 15 + 1.4 * g.n3(26, 3, 2)); g.h += 0.0016 * rd * (1 - g.v * 0.6); g.mul(0.90 + 0.12 * rd * (1 - 0.5 * g.v)); g.mul(0.74 + 0.30 * np.clip(g.v * 2.2, 0, 1)); (g.mix(np.clip((np.abs(a) - 0.86) / 0.05, 0, 1) * (g.v > 0.1), c2, h=0.0004) if c2 else None); (g.mix(np.clip(1 - np.abs(np.abs(a) - 0.84) / 0.03, 0, 1) * (g.v > 0.1), edge, metal=0.9, rough=0.3, h=0.0006) if edge else None)
        p = Part(name, V, F, uv, (s * 1.7, s * 1.05), f, tris=tris // 2 - 40, cls=0); out.append(p.rigid(bone) if bone else p)
    def fk(u, v): a = u * TAU; q = (v - 0.5) * math.pi; return o + (x * (np.cos(a) * np.cos(q) * 0.17)[:, None] + y * (np.sin(q) * 0.21)[:, None] + z * (np.sin(a) * np.cos(q) * 0.19 + 0.04)[:, None]) * s
    V, F, uv = grid(fk, 18, 12, closed=True); fnm = np.cross(V[F[:, 2]] - V[F[:, 0]], V[F[:, 3]] - V[F[:, 1]])
    if (fnm * (V[F].mean(1) - o)).sum() < 0: F, uv = F[:, ::-1], uv[:, ::-1]
    q = Part(name + 'k', V, F, uv, (s * 1.0, s * 0.5), knot or (lambda g: (A.silk(g, c, rough=0.46), g.mul(0.88 + 0.14 * np.cos(g.u * TAU * 7)))), tris=80, cls=0); out.append(q.rigid(bone) if bone else q); return out
