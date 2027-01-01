"""四种小兵。陶胎彩釉的俑：蓝釉甲片、描金、红陶脸。只画蓝方，红方在游戏里换色。"""
import math, numpy as np
import kit as K, paint as A, pat, props as X, build as B
from build import drum, turn, box, sheet, rod, ring, stone, relief, bands, bronze, lacquer, gem, Ry, euler, GOLD
from form import Beast, Blob, ell, cap, loft, blade, aim, PI, TAU
from human import ss, nrm
from paint import hx, sample
from raster import noise, cells

B1, B2, B3 = '#0d3480', '#2f79d8', '#86c0fa'  # 深蓝釉、亮蓝釉、釉光
sph = lambda r, sy=1.0, n=9: [(max(0.0015, r * math.sin(a)), r * sy * (1 - math.cos(a))) for a in np.linspace(0, PI, n)]
near = lambda g, c, r: np.linalg.norm((g.L - np.asarray(c, float)) / np.asarray(r, float), axis=1)
sym2 = lambda g: np.stack([np.abs(g.L[:, 0]), g.L[:, 1], g.L[:, 2]], 1)
nearS = lambda g, c, r: np.linalg.norm((sym2(g) - np.asarray(c, float)) / np.asarray(r, float), axis=1)


# —— 画法 ——
def plates(w=0.036, h=0.044, c=B1, c2=B2, seed=0, stud=True, edge=0.0, stag=0.5):
    """釉甲片：一排压一排，边上磨出胎色，铜钉"""
    def f(g):
        j = np.floor(g.mv / h); x = g.mu / w + stag * (j % 2); m = sample(pat.lamellar(), x % 1, (g.mv / h) % 1); r = noise(np.stack([np.floor(x) * 3.1, j * 5.7, np.full(g.n, seed + 0.4)], 1), 1, seed); n = g.n3(11, seed, 4); g.fill(g.ramp(np.clip(0.12 + 0.50 * r + 0.55 * (m - 0.45) + 0.35 * (n - 0.5), 0, 1), c, c2, B3), 0.22); g.mul(0.30 + 0.80 * np.clip(m * 1.4, 0, 1)); g.h += 0.0045 * m; g.rough += 0.18 * (g.n3(50, seed + 2, 3) - 0.4)
        if stud: g.mix(ss(0.0052, 0.0040, np.hypot((x % 1 - 0.5) * w, ((g.mv / h) % 1 - 0.76) * h)), GOLD, rough=0.3, metal=1.0, h=0.0025)
        if edge: W_, L = g.part.size; d = np.minimum(np.minimum(g.mu, W_ - g.mu), np.minimum(g.mv, L - g.mv)); g.mix(ss(edge + 0.002, edge - 0.002, d), hx(GOLD) * (0.8 + 0.4 * n[:, None]), rough=0.3, metal=1.0, h=0.004)
        g.wear = 0.8
    return f

def robe(c=B1, c2='#2a66b8', hem=0.0, pt=None, w=0.12, folds=0, seed=0, hc=GOLD, k=0.35, top=False):
    """布：褶子、暗纹、描金边（在 v 大的一头，top 则在 v 小的一头）"""
    def f(g):
        A.cloth(g, c, c2, t=np.clip(0.25 + 0.6 * g.n3(5, seed, 3), 0, 1), seed=seed)
        if folds: a = np.cos(g.u * TAU * folds + 1.6 * g.n2(4, 4, seed)); g.mul(1 + k * 0.6 * a); g.h += 0.006 * a
        if pt is not None: g.mix(g.tile(pt, w) * 0.75, B3, rough=0.5, h=0.0008)
        if hem: v = g.mv if top else g.part.size[1] - g.mv; g.mix(ss(hem + 0.002, hem - 0.002, v), hx(hc) * (0.82 + 0.36 * g.n3(26, seed, 3)[:, None]), rough=0.34, metal=1.0, h=0.003); g.mix(ss(0.003, 0.001, np.abs(v - hem * 1.45)), hc, rough=0.34, metal=1.0)
    return f

def terra(c='#c8875c', c2='#a4603c', seed=0):
    """红陶：指痕、烧色深浅、砂粒"""
    def f(g):
        n = g.n3(6, seed, 4); n2 = g.n3(34, seed + 4, 3); g.fill(g.ramp(np.clip(0.5 + 1.2 * (n - 0.5) + 0.4 * (n2 - 0.5), 0, 1), c2, c), 0.62); p = cells(g.P, 210, seed); g.mul(0.93 + 0.14 * n2); g.mix((p[:, 0] < 0.14) * 0.5, '#7a4228', h=-0.0004); g.h += 0.0009 * (n2 - 0.5); g.wear = 0.6
    return f

gold = lambda c=GOLD, pt=None, w=0.08, seed=0, h=0.0018: X.pgold(c, pt, w, h=h, seed=seed, dirt=0.4)
iron = lambda c='#aab4c4', seed=0: (lambda g: (A.metal(g, c, seed=seed, rough=0.30, brush=0.12), g.mul(0.9 + 0.2 * g.n3(20, seed, 3))))
def edgeblade(c='#c2ccd9', seed=0, spine=0.45):
    """刀刃：刃口磨亮，近背处有一道血槽和暗纹"""
    def f(g):
        A.metal(g, c, seed=seed, rough=0.26, brush=0.10); x = np.abs(((g.u + 0.0) * 4) % 2 - 1); n = g.n2(18, 160, seed, 3); g.mul(0.82 + 0.30 * n); ed = ss(0.30, 0.0, x); g.mix(ed, '#f4f9ff', rough=0.16, metal=1.0); g.mix(ss(0.90, 0.96, x) * 0.5, '#5a6478', metal=1.0)
    return f


# —— 士兵的脸：额、眉弓、鼻、颧、下颌 ——
def face(o, k=1.0):
    q = lambda *a: np.array(o) + np.array(a) * k; b = Blob().add(ell(q(0, 0.055, -0.012), np.array([0.122, 0.142, 0.130]) * k)).add(ell(q(0, -0.045, 0.030), np.array([0.086, 0.078, 0.080]) * k), 0.045 * k)
    b.add(ell(q(0, 0.036, 0.100), np.array([0.082, 0.017, 0.030]) * k), 0.022 * k).add(cap(q(0, 0.030, 0.112), q(0, -0.026, 0.140), 0.011 * k, 0.022 * k), 0.014 * k).both(ell(q(0.058, -0.030, 0.082), np.array([0.034, 0.028, 0.030]) * k), 0.026 * k).both(ell(q(0.046, 0.006, 0.128), np.array([0.027, 0.019, 0.024]) * k), 0.012 * k, cut=True).add(ell(q(0, -0.092, 0.086), np.array([0.034, 0.024, 0.026]) * k), 0.022 * k).add(ell(q(0, -0.066, 0.112), np.array([0.032, 0.012, 0.014]) * k), 0.010 * k).both(ell(q(0.122, 0.0, -0.004), np.array([0.018, 0.038, 0.026]) * k), 0.010 * k); return b

def pface(o, k=1.0, beard=True, seed=0, eye='#e8fbff', glow=1.0):
    base = terra('#dca074', '#bf7c52', seed); q = lambda *a: np.array(o) + np.array(a) * k
    def f(g):
        base(g); s = sym2(g); d = lambda c, r: np.linalg.norm((s - q(*c)) / (np.array(r) * k), axis=1); g.mix(ss(1.0, 0.2, d((0.056, -0.030, 0.10), (0.040, 0.034, 0.05))) * 0.45, '#c8583c'); g.mix(ss(1.15, 0.7, d((0.046, 0.006, 0.112), (0.036, 0.024, 0.04))) * 0.85, '#3a1c14')
        e = d((0.046, 0.007, 0.112), (0.026, 0.0125, 0.05)); g.mix(ss(1.0, 0.8, e), eye, rough=0.2, emit=glow); br = d((0.050, 0.043, 0.115), (0.043, 0.0105, 0.05)); g.mix(ss(1.0, 0.7, br), '#241410', rough=0.8, h=0.002); g.mix(ss(1.0, 0.7, d((0, -0.066, 0.12), (0.030, 0.0075, 0.03))), '#8a3020')
        if beard: y = (g.L[:, 1] - o[1]) / k; z = (g.L[:, 2] - o[2]) / k; m = np.maximum(ss(1.0, 0.75, d((0.026, -0.050, 0.125), (0.034, 0.010, 0.05))), ss(-0.080, -0.092, y) * ss(0.02, 0.05, z)); h = 0.5 + 0.5 * np.sin(s[:, 0] * 900 + 4 * g.n3(30, 3, 2)); g.mix(m, g.ramp(h, '#1c0f0c', '#4a2c20'), rough=0.8, h=0.0015 + 0.0012 * h)
    return f

def plume(P, r, seed=0, c=B1, c2=B3):
    """盔缨：一大束马鬃"""
    def f(g): s = 0.5 + 0.5 * np.cos(g.u * TAU * 16 + 5 * g.n2(5, 2, seed) + g.v * 5); g.fill(g.ramp(np.clip(0.15 + 0.35 * s + 0.55 * g.v, 0, 1), c, B2, c2), 0.5); g.mul(0.55 + 0.6 * s); g.h += 0.004 * s
    return rod('plume', P, lambda t: r * (0.35 + 1.15 * np.sin(np.clip(np.asarray(t) * 0.92 + 0.06, 0, 1) * PI) ** 0.8), f, k=6, hk=40, n=6, flat=0.72, cls=0, up=(1, 0, 0))


# —— 上身、腿、手臂 ——
def trunk(I, bone='b'):
    b = Blob().add(ell((0, 0.850, -0.006), (0.186, 0.155, 0.136))).add(ell((0, 0.665, 0.008), (0.150, 0.135, 0.126)), 0.07).add(ell((0, 0.965, -0.01), (0.105, 0.07, 0.085)), 0.05).both(ell((0.078, 0.880, 0.090), (0.078, 0.062, 0.052)), 0.035); b.add(ell((0, 0.585, 0.004), (0.176, 0.026, 0.150)), 0.008); pl = plates(0.040, 0.046, seed=1)
    def f(g):
        pl(g); y = g.L[:, 1]; m = ss(0.609, 0.603, y) * ss(0.560, 0.566, y); n = g.n3(20, 2, 3); g.mix(m, hx('#7a3a22') * (0.8 + 0.4 * n[:, None]), rough=0.5, metal=0); g.mix(m * (np.abs((g.u * 14) % 1 - 0.5) < 0.17), GOLD, rough=0.3, metal=1.0, h=0.003); [g.mix(ss(0.0065, 0.0045, np.abs(y - q)), GOLD, rough=0.3, metal=1.0, h=0.004) for q in (0.557, 0.612, 0.955)]
    I.put(bone, loft('torso', b, [(0, 0.50, 0), (0, 0.72, 0), (0, 1.03, 0)], f, hi=(96, 100), lo=(9, 5), up=(0, 0, 1), ease=0.4, cls=3)); mir_ = gold('#eec060', None); disc = lambda g: (mir_(g), g.mix(ss(0.70, 0.62, g.v), '#cfe8f8', rough=0.10, metal=1.0, h=-0.002), g.mix(g.tile(pat.scrollband(), 0.05) * ss(0.70, 0.74, g.v), '#fff0c0', h=0.002)); I.put(bone, turn('mirr', [(0.002, 0.022), (0.040, 0.020), (0.047, 0.026), (0.062, 0.016), (0.064, 0.0)], disc, n=10, r=0.004, dv=0.006, dens=1.1), at=(0, 0.858, 0.134), R=aim((0, 0.16, 1), (0, 1, 0)))

def scarf(I, y=0.990, R=0.112, r=0.040, bone='b', seed=0):
    P = [(math.sin(a) * R, y + 0.012 * math.cos(a), math.cos(a) * (R - 0.012) - 0.004) for a in np.arange(12) / 12 * TAU]; f = robe('#174a9c', '#5fa8f0', seed=seed); g2 = lambda g: (f(g), g.mul(0.72 + 0.4 * (0.5 + 0.5 * np.cos(g.u * TAU * 3 + g.v * 26 + 3 * g.n2(20, 9, 3)))), setattr(g, 'h', g.h + 0.004 * np.cos(g.u * TAU * 3 + g.v * 26 + 3 * g.n2(20, 9, 3)))); I.put(bone, rod('scarf', P, r, g2, k=5, hk=22, n=9, flat=0.86, close=True, up=(0, 1, 0), cls=0))

def skirt(I, y0=0.590, y1=0.335, R0=0.140, R1=0.228, n=6, bone='b', tas=True):
    I.put(bone, turn('under', [(R0, y0), (R0 + 0.45 * (R1 - R0), y0 - 0.42 * (y0 - y1)), (R1 * 0.98, y1 + 0.015), (R1 * 0.95, y1), (R1 * 0.80, y1 + 0.03)], robe('#0c2c66', '#1c4f9c', hem=0.0, folds=3, seed=4), n=12, sec=4, r=0.008, dv=0.012, cls=0), sym=4)
    if not tas: return
    w = TAU / n * 0.47
    def fn(u, v): a = (u - 0.5) * 2 * w; r = R0 + 0.026 + (R1 - R0 + 0.006) * v ** 0.85 + 0.010 * np.cos((u - 0.5) * PI); return np.stack([np.sin(a) * r, y0 - 0.004 - (y0 - y1 - 0.045) * v - 0.018 * np.cos((u - 0.5) * PI) * v, np.cos(a) * r], 1)
    p = sheet('tass', fn, (w * 2 * (R0 + R1) / 2, y0 - y1), plates(0.037, 0.050, seed=6, edge=0.013), hi=(30, 36), lo=(3, 2), cls=3); p.F, p.uv = B.outward(p.V, p.F, p.uv, (0, 0.5, 0)); I.put(bone, p, sym=n)

def leg(I, x=0.098, bone='legL', boot='#6a3c26'):
    b = Blob().add(cap((x, 0.54, 0), (x + 0.004, 0.30, 0.008), 0.088, 0.076)).add(cap((x + 0.004, 0.29, 0.004), (x + 0.002, 0.08, -0.004), 0.066, 0.050), 0.03).add(ell((x + 0.004, 0.225, 0.004), (0.072, 0.020, 0.076)), 0.012).add(ell((x + 0.004, 0.300, 0.062), (0.050, 0.060, 0.036)), 0.012); cl = robe('#10346f', '#2a62ac', folds=5, seed=8, k=0.3); bt = lambda g: (A.leather(g, boot, 3), g.mul(0.9 + 0.25 * g.n3(14, 3, 3)))
    def f(g):
        cl(g); c0, r0, m0, h0 = g.col.copy(), g.rough.copy(), g.metal.copy(), g.h.copy(); bt(g); y = g.L[:, 1]; m = ss(0.222, 0.228, y); g.col = (c0 * m[:, None] + g.col * (1 - m[:, None])).astype(np.float32); g.rough = r0 * m + g.rough * (1 - m); g.h = h0 * m + g.h * (1 - m)
        for q in (0.165, 0.105): g.mix(ss(0.010, 0.008, np.abs(y - q - 0.006 * np.sin(g.u * TAU))), '#d8b27a', rough=0.7, h=0.002)
        g.mix(ss(0.0145, 0.012, np.abs(y - 0.225)), GOLD, rough=0.32, metal=1.0, h=0.003); k = np.linalg.norm((g.L - [x + 0.004, 0.300, 0.085]) / [0.050, 0.062, 0.05], axis=1); g.mix(ss(1.0, 0.95, k), g.ramp(1 - np.clip(k, 0, 1), B1, B2), rough=0.24, metal=0, h=0.004); g.mix(ss(0.12, 0.08, np.abs(k - 0.95)), GOLD, rough=0.3, metal=1.0, h=0.004)
    I.put(bone, loft('leg', b, [(x, 0.58, 0), (x + 0.004, 0.30, 0.004), (x + 0.002, 0.04, -0.004)], f, hi=(56, 90), lo=(7, 6), up=(0, 0, 1), ease=0.2, cls=0), mir=True)
    ft = Blob().add(ell((x + 0.004, 0.040, 0.052), (0.053, 0.044, 0.112))).add(ell((x + 0.002, 0.058, -0.010), (0.053, 0.060, 0.060)), 0.03).add(ell((x + 0.004, 0.052, 0.140), (0.030, 0.030, 0.032)), 0.03).cut(ell((x, -0.10, 0.04), (0.30, 0.105, 0.40)), 0.012)
    def pf(g): bt(g); g.mix(ss(0.020, 0.014, g.L[:, 1]), '#241610', rough=0.9); g.mix(ss(0.012, 0.009, np.abs(g.L[:, 1] - 0.028)), '#c89a5a', rough=0.6, h=0.002); d = np.linalg.norm((g.L - [x + 0.004, 0.07, 0.135]) / [0.030, 0.04, 0.036], axis=1); g.mix(ss(1.0, 0.92, d), GOLD, rough=0.3, metal=1.0, h=0.003)
    I.put(bone, loft('foot', ft, [(x + 0.003, 0.045, -0.09), (x + 0.004, 0.042, 0.20)], pf, hi=(48, 56), lo=(6, 5), up=(0, 1, 0), cls=0), mir=True)

def arm(I, S, E, H, bone='armL', mir=True, cuff=B1, r=1.0, hand=True, sleeve=True):
    S, E, H = [np.array(q, float) for q in (S, E, H)]; b = Blob().add(cap(E, H - (H - E) * 0.10, 0.056 * r, 0.043 * r)).add(ell(H, 0.043 * r), 0.018); L = np.linalg.norm(H - E); d = (H - E) / L; w = robe('#1c4c94', '#5a9ce0', folds=4, seed=11, k=0.3); br = plates(0.030, 0.034, seed=12); sk = terra('#dca074', '#bf7c52', 13);
    def f(g):
        w(g); s = (g.L - E) @ d; t = s / L; c0 = [a.copy() for a in (g.col, g.rough, g.metal, g.h)]; br(g); m = ss(0.10, 0.12, t); g.col = c0[0] * (1 - m[:, None]) + g.col * m[:, None]; g.rough = c0[1] * (1 - m) + g.rough * m; g.metal = c0[2] * (1 - m) + g.metal * m; g.h = c0[3] * (1 - m) + g.h * m
        for q in (0.10, 0.80): g.mix(ss(0.045, 0.035, np.abs(t - q)), GOLD, rough=0.3, metal=1.0, h=0.004)
        k = ss(0.84, 0.86, t); q = g.col.copy(); rr, mm = g.rough.copy(), g.metal.copy(); hh = g.h.copy(); sk(g); g.col = q * (1 - k[:, None]) + g.col * k[:, None]; g.rough = rr * (1 - k) + g.rough * k; g.metal = mm * (1 - k); g.h = hh * (1 - k); fg = np.abs(((g.L[:, 1] - H[1]) / (0.020 * r)) % 1 - 0.5); g.mix(k * ss(0.40, 0.5, fg) * ss(0.95, 1.0, t), '#6a3420', h=-0.003)
    e = nrm(E - S); q = [loft('arm', Blob().add(cap(S + (0, 0.01, 0), E, 0.066 * r, 0.056 * r)), [S + (0, 0.04, 0), E + e * 0.07 * r], lambda g: (w(g), g.mix(ss(0.022, 0.018, g.part.size[1] - g.mv), GOLD, rough=0.3, metal=1.0, h=0.003)), hi=(48, 50), lo=(7, 3), up=(1, 0, 0), ease=0.5, cls=0), loft('fore', b, [E - d * 0.07 * r, H + d * 0.06 * r], f, hi=(48, 80), lo=(6, 6), up=(1, 0.3, 0), ease=0.35, cls=0)]; I.put(bone, q, mir=mir); return d

def pauldron(I, S, tilt=0.62, k=1.0, bone='armL', mir=True, seed=3, n=8):
    """三层甲片的披膊"""
    prof = [(0.004, 0.088), (0.052, 0.078), (0.088, 0.046), (0.108, -0.006), (0.124, -0.062), (0.118, -0.064), (0.080, 0.0)]; pl = plates(0.034, 0.040, seed=seed)
    def f(g): pl(g); [g.mix(ss(0.016, 0.012, np.abs(g.v - q)), GOLD, rough=0.3, metal=1.0, h=0.005) for q in (0.40, 0.745)]; g.mix(ss(0.10, 0.09, g.v), GOLD, rough=0.3, metal=1.0, h=0.004)
    I.put(bone, turn('paul', [(a * k, b * k) for a, b in prof], f, n=n, r=0.006 * k, dv=0.01), at=S, R=euler(0, 0, -tilt), mir=mir)

def helm(I, y=1.165, R=0.156, h=0.225, crest=True, bone='b', seed=0, c=B1, c2=B2, guard=True):
    p = [(R * 0.985, y - 0.012), (R * 1.03, y - 0.004), (R * 1.035, y + 0.030), (R * 0.985, y + 0.036), (R * 0.93, y + 0.42 * h), (R * 0.66, y + 0.76 * h), (R * 0.20, y + 0.97 * h), (0.004, y + h)]
    def f(g):
        n = g.n3(12, seed, 4); a = (g.u * 2) % 1; g.fill(g.ramp(np.clip(0.30 + 0.5 * g.v + 0.6 * (n - 0.5), 0, 1), c, c2, B3), 0.20); g.mul(0.88 + 0.24 * g.n3(40, 3, 3)); rb = ss(0.13, 0.09, np.minimum(a, 1 - a)); g.mix(rb * (g.v > 0.17), GOLD, rough=0.3, metal=1.0, h=0.005); m = g.tile(pat.cloud(), 0.13) * (g.v > 0.24) * (1 - rb); g.mix(m * 0.9, '#d9b25c', rough=0.32, metal=0.9, h=0.0016); b = ss(0.185, 0.180, g.v); g.mix(b, hx(GOLD) * (0.82 + 0.36 * n[:, None]), rough=0.3, metal=1.0, h=0.003); g.mix(b * g.tile(pat.fret(), 0.030) * 0.8, '#7a4a18', h=-0.0015); g.wear = 0.9
    I.put(bone, turn('helm', p, f, n=12, sec=3, r=0.008, dv=0.008), sym=3)
    if guard:
        def fn(u, v): a = 0.95 + (TAU - 1.90) * u; r = R * (1.0 + 0.36 * v ** 0.9); return np.stack([np.sin(a) * r, y + 0.006 - 0.150 * v, np.cos(a) * r - 0.006], 1)
        q = sheet('guard', fn, (R * 4.6, 0.160), plates(0.040, 0.040, seed=9, edge=0.012), hi=(70, 26), lo=(8, 2), cls=3); q.F, q.uv = B.outward(q.V, q.F, q.uv, (0, y, 0)); I.put(bone, q)
    if crest: I.put(bone, turn('fin', [(0.034, 0.0), (0.036, 0.010), (0.014, 0.022), (0.022, 0.040), (0.018, 0.060), (0.003, 0.105)], gold(), n=6, r=0.003, dv=0.004), at=(0, y + h - 0.006, 0)); I.put(bone, plume([(0, y + h + 0.045, -0.012), (0, y + h + 0.120, -0.085), (0, y + h + 0.055, -0.200), (0, y + h - 0.125, -0.262), (0, y + h - 0.300, -0.262)], 0.034, seed))

def hilt(I, H, d, bone, L=0.13, z=(0, 0, 1)):
    H, d = np.array(H, float), nrm(np.array(d, float)); I.put(bone, rod('hilt', [H - d * L * 0.62, H + d * L * 0.40], 0.0135, lambda g: (g.fill('#5a1f18', 0.7), g.mul(0.6 + 0.6 * ss(0.10, 0.35, np.abs(((g.u * 3 + g.v * 7) % 1) - 0.5)))), k=5, n=1)); return H + d * L * 0.42

def melee(at):
    """短刀俑"""
    S, E, H = (0.232, 0.935, -0.004), (0.306, 0.765, -0.030), (0.262, 0.715, 0.175); I = Beast('melee', at, dict(b=(0, 0, 0), legL=(0.095, 0.5, 0), legR=(-0.095, 0.5, 0), armL=S, armR=(-S[0], S[1], S[2])), 1.0, 1.75, 1.3)
    trunk(I); skirt(I); scarf(I); leg(I); arm(I, S, E, H); pauldron(I, (0.236, 0.925, -0.004)); hd = (0, 1.150, 0.004); I.put('b', loft('head', face(hd), [(0, 0.99, 0.02), (0, 1.12, 0.012), (0, 1.36, 0)], pface(hd), hi=(120, 110), lo=(10, 7), up=(0, 0, 1), cls=1, dens=1.25)); helm(I, 1.192, 0.153, 0.210)
    tl = robe('#174a9c', '#5fa8f0', hem=0.012, seed=5); I.put('b', X.ribbon([(0.03, 1.0, -0.115), (0.045, 0.92, -0.20), (0.03, 0.78, -0.225), (0.05, 0.64, -0.27)], 0.085, up=(0, 0.2, -1), name='tail', paint=tl, tris=20, m=8))
    # 右手短刀：刀身前宽后窄，刀背有环
    Hr = np.array([-H[0], H[1], H[2] + 0.005]); d = nrm(np.array([-0.10, 0.80, 0.60])); G0 = hilt(I, Hr, d, 'armR', 0.15); up = nrm(np.cross(d, [1, 0, 0])); q = lambda t, o=0.0: G0 + d * t - up * o
    I.put('armR', blade('blade', [q(0.0), q(0.16, -0.006), q(0.32, 0.004), q(0.44, 0.030), q(0.53, 0.070)], lambda t: 0.024 + 0.026 * np.sin(np.clip(np.asarray(t) * 0.95 + 0.02, 0, 1) * PI * 0.72) ** 1.3 * (1 - np.clip((np.asarray(t) - 0.80) / 0.20, 0, 1) ** 1.6 * 0.96) - 0.022 * np.clip((np.asarray(t) - 0.86) / 0.14, 0, 1), edgeblade(), th=0.17, up=(1, 0, 0), n=6, dens=1.2)); I.put('armR', turn('tsuba', [(0.012, 0.012), (0.036, 0.008), (0.040, 0.0), (0.036, -0.008), (0.012, -0.012)], gold(), n=6, r=0.002, dv=0.004), at=G0, R=aim(d)); I.put('armR', ring('pom', 0.021, 0.010, 0.010, gold(), n=6, hn=30, k=3, sq=False), at=Hr - d * 0.118, R=aim((1, 0, 0), d))
    # 左手圆盾：青花盘面、描金边、当中一颗灵石
    N = nrm(np.array([0.34, 0.10, 0.94])); C = np.array(H) + N * 0.030 + np.array([0.02, 0.0, 0.0])
    def sh(g):
        r = np.hypot(g.L @ aim(N, (0, 1, 0))[0] - C @ aim(N, (0, 1, 0))[0], g.L @ aim(N, (0, 1, 0))[2] - C @ aim(N, (0, 1, 0))[2]) / 0.245; a = g.u * TAU; n = g.n3(12, 3, 4); g.fill('#eef3f8', 0.15); g.mul(0.94 + 0.1 * n); ink = lambda m: g.mix(m * np.clip(0.75 + 0.6 * (n - 0.4), 0, 1), '#1a50b4'); pe = np.abs(np.sin(a * 4)); ink(ss(0.03, 0.0, np.abs(r - (0.30 + 0.20 * pe ** 0.6)))); ink(ss(0.0, 0.05, 0.27 + 0.17 * pe ** 0.7 - r) * ss(0.22, 0.26, r) * 0.7); ink(ss(0.52, 0.55, r) * ss(0.88, 0.85, r) * (1 - 0.92 * sample(pat.waves(), a / TAU * 4, r * 1.35))); g.mix(ss(0.86, 0.875, r), hx(GOLD) * (0.85 + 0.3 * n[:, None]), rough=0.3, metal=1.0, h=0.004); g.mix(ss(0.022, 0.012, np.abs(r - 0.525)), GOLD, rough=0.3, metal=1.0, h=0.002); g.mix(ss(0.245, 0.235, r), GOLD, rough=0.3, metal=1.0, h=0.004); g.mix(ss(0.140, 0.125, r), '#58c8ff', rough=0.1, metal=0, emit=0.85, h=0.006)
    I.put('armL', turn('shield', [(0.002, 0.074), (0.052, 0.062), (0.066, 0.040), (0.208, 0.012), (0.244, 0.010), (0.240, -0.006), (0.004, 0.022)], sh, n=12, r=0.006, dv=0.01, dens=1.1), at=C, R=aim(N, (0, 1, 0))); return I


def flagcloth(P, w, hgt, name, paint, hi=(26, 40), lo=(2, 5)):
    """旗面：u 从上到下，v 从杆往外飘"""
    f = K.curve(P)
    def fn(u, v): q = f(v); return q + np.stack([0.02 * np.sin(v * 7 + u * 2) * v, -u * hgt * (1 - 0.12 * v), 0 * u], 1)
    return sheet(name, fn, (hgt, w), paint, hi, lo, cls=0)

def ranger(at):
    """弩手俑：斗笠、披肩、蒙面，两手端弩"""
    S, E, H = (0.205, 0.930, -0.004), (0.262, 0.775, 0.050), (0.072, 0.772, 0.235); I = Beast('range', at, dict(b=(0, 0, 0), legL=(0.095, 0.5, 0), legR=(-0.095, 0.5, 0), armR=(0.0, 0.93, 0.0)), 0.96, 1.65, 1.3)
    trunk(I); skirt(I, 0.592, 0.285, 0.140, 0.248, tas=False); leg(I); arm(I, S, E, H, 'armR'); hd = (0, 1.135, 0.010); pf = pface(hd, beard=False, seed=3)
    def masked(g): pf(g); y = g.L[:, 1] - hd[1]; m = ss(-0.022, -0.028, y + 0.25 * np.abs(g.L[:, 0]) - 0.012); n = g.n3(26, 2, 3); g.mix(m, g.ramp(np.clip(0.3 + 0.8 * n, 0, 1), B1, '#3a76c4'), rough=0.8, h=0.004 + 0.003 * np.cos(y * 330 + 3 * n)); g.emit *= 1 - m; g.mix(ss(0.004, 0.002, np.abs(y + 0.25 * np.abs(g.L[:, 0]) + 0.013)), GOLD, metal=1, rough=0.35)
    I.put('b', loft('head', face(hd), [(0, 0.98, 0.026), (0, 1.11, 0.016), (0, 1.33, 0)], masked, hi=(110, 100), lo=(9, 6), up=(0, 0, 1), cls=1, dens=1.2))
    # 前襟：一条绣着卷草的帷裳
    def ap(u, v): a = (u - 0.5) * 0.78; r = 0.166 + 0.098 * v ** 0.9 + 0.006 * np.cos(u * 9); return np.stack([np.sin(a) * r, 0.590 - 0.315 * v - 0.02 * np.cos((u - 0.5) * PI) * v, np.cos(a) * r], 1)
    q = sheet('apron', ap, (0.17, 0.33), lambda g: (lacquer('#e8eef4', '#c9d8ea', pat.vine(), 0.10, gold='#1a50b4', rough=0.6, edge=None)(g), setattr(g, 'metal', g.metal * 0), g.mix(ss(0.013, 0.011, np.minimum(np.minimum(g.mu, 0.17 - g.mu), 0.33 - g.mv)), GOLD, rough=0.32, metal=1.0, h=0.003)), hi=(30, 40), lo=(3, 2), cls=0); q.F, q.uv = B.outward(q.V, q.F, q.uv, (0, 0.5, 0)); I.put('b', q)
    cp = robe('#123f8c', '#2f7ad0', hem=0.017, pt=pat.cloud(), w=0.17, folds=2, seed=15, k=0.45); I.put('b', turn('cape', [(0.080, 1.028), (0.122, 1.012), (0.198, 0.968), (0.252, 0.905), (0.276, 0.845), (0.278, 0.828), (0.252, 0.838)], cp, n=12, sec=2, r=0.012, dv=0.012, cls=0), sym=2); scarf(I, 1.012, 0.104, 0.034, seed=4)
    # 斗笠：蓝漆竹胎，一圈青花边，金色伞骨
    def hat(g):
        n = g.n3(10, 5, 4); a = (g.u * 4) % 1; g.fill(g.ramp(np.clip(0.75 - 0.6 * g.v + 0.6 * (n - 0.5), 0, 1), B1, B2, B3), 0.24); wv = np.sin(g.mu * 520) * np.sin(g.mv * 420); g.mul(0.86 + 0.20 * (wv > 0)); g.h += 0.0010 * wv; m = ss(0.115, 0.120, g.v) * ss(0.330, 0.325, g.v); g.mix(m, '#eef3f8', rough=0.15); g.mix(m * g.tile(pat.vine(), 0.105, dv=0.02), '#1a50b4', rough=0.15); [g.mix(ss(0.012, 0.009, np.abs(g.v - q)), GOLD, rough=0.3, metal=1.0, h=0.003) for q in (0.115, 0.335)]; g.mix(ss(0.100, 0.095, g.v), hx(GOLD) * (0.8 + 0.4 * n[:, None]), rough=0.32, metal=1.0, h=0.002); g.mix(ss(0.055, 0.040, np.minimum(a, 1 - a)) * (g.v > 0.335), GOLD, rough=0.3, metal=1.0, h=0.004)
    I.put('b', turn('hat', [(0.292, 1.176), (0.310, 1.182), (0.306, 1.196), (0.205, 1.262), (0.110, 1.340), (0.040, 1.392), (0.004, 1.402)], hat, n=14, sec=2, r=0.006, dv=0.008, dens=1.1), sym=2); I.put('b', turn('hatin', [(0.10, 1.235), (0.292, 1.177)], lambda g: (g.fill('#2c1c14', 0.9), g.mul(0.7 + 0.6 * (np.sin(g.u * TAU * 40) > 0))), n=14, sec=2, r=0, dens=0.5), sym=2); I.put('b', turn('hfin', [(0.030, 0.0), (0.034, 0.012), (0.014, 0.024), (0.026, 0.050), (0.012, 0.074), (0.002, 0.100)], gem('#2f9cf0', '#d8f6ff', 0.9), n=6, r=0.003, dv=0.005, cls=4), at=(0, 1.396, 0))
    # 箭壶
    R = euler(0.18, 0, 0.42); at_ = (-0.02, 0.70, -0.215); I.put('b', turn('quiver', [(0.004, 0.0), (0.050, 0.004), (0.058, 0.03), (0.062, 0.30), (0.074, 0.315), (0.074, 0.345), (0.056, 0.345), (0.050, 0.30)], lambda g: (A.leather(g, '#6a3a22', 5), g.mix(g.tile(pat.cloud(), 0.10) * ss(0.35, 0.36, g.v) * ss(0.66, 0.65, g.v), GOLD, metal=0.9, rough=0.35, h=0.002), [g.mix(ss(0.02, 0.016, np.abs(g.v - q)), GOLD, rough=0.3, metal=1.0, h=0.004) for q in (0.30, 0.74)]), n=7, r=0.004, dv=0.012, cls=0), at=at_, R=R)
    for i, (x, z, h) in enumerate(((0.018, 0.012, 0.46), (-0.022, 0.006, 0.43), (0.004, -0.022, 0.48))): I.put('b', rod(f'bolt{i}', [(x, 0.25, z), (x * 1.3, h, z * 1.3)], lambda t: 0.006 + 0.017 * ss(0.50, 0.62, np.asarray(t)) * ss(1.02, 0.93, np.asarray(t)), lambda g: (g.fill('#e8eef6', 0.7), g.mul(0.75 + 0.3 * np.cos(g.v * 160 + g.u * 12)), g.mix(ss(0.55, 0.5, g.v), '#a8783c')), k=4, n=4), at=at_, R=R)
    # 弩：木臂镶铜，弓臂反曲，弦，箭头是一颗灵石
    w = lambda g: (A.wood(g, '#8a4e2c', '#4a2616', 3), setattr(g, 'wear', 0.6)); I.put('armR', box('stock', 0.044, 0.058, 0.52, w, r=0.008, du=0.03), at=(0, 0.775, 0.33)); I.put('armR', box('rail', 0.020, 0.012, 0.44, gold(), r=0.003, du=0.03, faces='XxYZ'), at=(0, 0.832, 0.35)); I.put('armR', box('lock', 0.060, 0.052, 0.075, gold(pt=pat.fret(), w=0.03), r=0.008, du=0.02, faces='XxYyZz'), at=(0, 0.788, 0.20))
    br = lambda g: (gold('#d9a03c')(g), g.mix(g.tile(pat.scales(), 0.05) * ss(0.05, 0.1, g.v) * ss(0.95, 0.9, g.v), '#7a4a18', h=-0.002)); I.put('armR', rod('limb', [(0, 0.812, 0.540), (0.075, 0.814, 0.560), (0.185, 0.812, 0.505), (0.262, 0.808, 0.420), (0.300, 0.806, 0.440)], lambda t: 0.021 - 0.012 * np.asarray(t), br, k=5, n=5, flat=1.35, up=(0, 1, 0)), mir=True); I.put('armR', rod('cord', [(0.296, 0.806, 0.436), (0.0, 0.838, 0.245)], 0.0035, lambda g: g.fill('#f0f4ff', 0.6), k=3, n=1), mir=True)
    I.put('armR', turn('tip', [(0.003, -0.05), (0.010, 0.0), (0.030, 0.02), (0.022, 0.055), (0.002, 0.125)], gem('#2f9cf0', '#e4faff', 1.0), n=5, r=0.002, dv=0.005, cls=4), at=(0, 0.846, 0.560), R=aim((0, 0.03, 1), (0, 1, 0))); return I

def brick(c='#a4603c', c2='#6e3a26', bw=0.12, bh=0.055, seed=0, hot=0.0):
    """窑砖：砖缝、烧结、裂纹里透火光"""
    base = terra(c, c2, seed)
    def f(g):
        base(g); j = np.floor(g.mv / bh); x = g.mu / bw + 0.5 * (j % 2); d = np.minimum(np.abs((x + 0.5) % 1 - 0.5) * bw, np.abs((g.mv / bh + 0.5) % 1 - 0.5) * bh); n = g.n3(24, seed, 3); r = noise(np.stack([np.floor(x) * 7.3, j * 3.7, np.full(g.n, seed + 0.5)], 1), 1, 3); g.mul(0.72 + 0.56 * r); m = ss(0.007, 0.003, d + 0.003 * (n - 0.5)); g.mix(m, '#3a221a', rough=0.95, h=-0.005)
        if hot: q = np.abs(g.n3(5.5, seed + 7, 4) - 0.5); k = ss(0.020, 0.004, q) * ss(0.45, 0.6, g.n3(2.5, seed + 9, 2) + hot - 0.5); g.mix(ss(0.045, 0.015, q) * ss(0.4, 0.6, g.n3(2.5, seed + 9, 2) + hot - 0.5) * 0.7, '#2a1410'); g.mix(k, '#ffb054', emit=1.0, h=-0.004)
    return f

def drip(base, y, amp=0.05, c=B1, c2=B2, seed=0, n=7):
    """从上往下淌的厚釉，边缘一道一道垂着"""
    def f(g):
        base(g); a = np.arctan2(g.L[:, 0], g.L[:, 2] + 1e-6) if n == 0 else g.u * TAU; e = y - amp * (np.abs(np.sin(a * n / 2.0 + 1.3 * np.sin(a * 2 + seed))) ** 1.6 + 0.6 * np.abs(np.sin(a * n * 0.85 + seed)) ** 3); m = ss(-0.002, 0.004, g.L[:, 1] - e); t = np.clip((g.L[:, 1] - e) / 0.30, 0, 1); k = g.n3(9, seed, 4); g.mix(m, g.ramp(np.clip(0.62 - 0.5 * t + 0.7 * (k - 0.5), 0, 1), c, c2, B3), rough=0.13, metal=0, h=0.008); g.emit *= 1 - m; g.mix(ss(0.016, 0.0, np.abs(g.L[:, 1] - e - 0.012)) * m * 0.5, B3)
    return f

def siege(at):
    """窑车：四轮木车上架一座小窑，兽头火口往前喷"""
    I = Beast('siege', at, dict(b=(0, 0, 0), w=(0, 0.33, 0.40), a1=(0, 0.84, -0.10)), 1.08, 2.0, 1.15); wd = lambda c='#8a5a38', c2='#4a2c1a', s=0: (lambda g: (A.wood(g, c, c2, s), g.mul(0.82 + 0.34 * g.n3(6, s, 3)), g.mix(ss(0.5, 0.15, g.ao) * 0.4, '#24140c'), setattr(g, 'wear', 0.7)))
    # 车轮
    def wh(g):
        r = np.hypot(g.L[:, 1] - 0.33, g.L[:, 2] - 0.40) / 0.33; a = np.arctan2(g.L[:, 1] - 0.33, g.L[:, 2] - 0.40); wd('#8a5a38', '#4e2e1c', 4)(g); s = np.abs((a / TAU * 10) % 1 - 0.5) * r * 0.66 * PI / 5; gap = ss(0.024, 0.030, s) * ss(0.27, 0.30, r) * ss(0.75, 0.72, r); g.mix(gap, '#1a0f0a', rough=1.0, h=-0.022); tr = ss(0.90, 0.915, r); g.mix(tr, hx('#7f8896') * (0.75 + 0.5 * g.n3(14, 3, 3)[:, None]), rough=0.45, metal=1.0, h=0.004); g.mix(tr * (np.abs((a / TAU * 20) % 1 - 0.5) < 0.12), '#d8dfe8', h=0.005); hb = ss(0.265, 0.255, r); g.mix(hb, hx(GOLD) * (0.8 + 0.4 * g.n3(20, 2, 3)[:, None]), rough=0.32, metal=1.0, h=0.003); g.mix(ss(0.07, 0.055, np.abs(r - 0.175)) * (np.abs((a / TAU * 8) % 1 - 0.5) < 0.30), '#7a4a18', h=-0.003); g.mix(ss(0.02, 0.012, np.abs(r - 0.74)), GOLD, rough=0.3, metal=1.0, h=0.004)
    I.put('w', turn('wheel', [(0.002, 0.135), (0.050, 0.125), (0.082, 0.085), (0.095, 0.050), (0.245, 0.040), (0.262, 0.060), (0.330, 0.056), (0.330, -0.050), (0.200, -0.052)], wh, n=14, r=0.006, dv=0.010, hn=8, dens=0.9), at=(0.395, 0.33, 0.40), R=aim((1, 0, 0), (0, 1, 0)), mir=True); I.put('w', rod('axle', [(-0.36, 0.33, 0.40), (0.36, 0.33, 0.40)], 0.035, wd(s=6), k=5, n=1, cap=False))
    # 车架、护板
    I.put('b', box('beam', 0.085, 0.115, 1.34, wd('#7a4a2c', '#3e2214', 7), r=0.014, wear=0.006, faces='XxYyZz'), at=(0.235, 0.385, 0), mir=True); I.put('b', box('deck', 0.56, 0.050, 1.16, wd('#9a6a42', '#5a3822', 8), r=0.010, faces='XxYZz'), at=(0, 0.498, 0)); sb = lacquer(B1, B2, pat.cloud(), 0.17, edge=0.018, seed=3)
    def side(g): sb(g); x = (g.mu / 0.118) % 1; g.mix(ss(0.10, 0.08, np.hypot((x - 0.5), (np.minimum(g.mv, g.part.size[1] - g.mv) - 0.0095) / 0.118)) * 1.0, '#fff0c0', rough=0.25, metal=1.0, h=0.004)
    I.put('b', box('side', 0.036, 0.250, 1.10, side, r=0.010, du=0.03, faces='XxYZz', wear=0.004), at=(0.300, 0.535, -0.01), R=euler(0, 0, -0.13), mir=True); I.put('b', box('front', 0.52, 0.20, 0.036, side, r=0.010, du=0.03, faces='XxYZz'), at=(0, 0.535, 0.560), R=euler(0.12, 0, 0))
    for i, z in enumerate((0.30, -0.36)): I.put('b', box(f'strap{i}', 0.100, 0.130, 0.055, bronze('#c8963c', green=0.3), r=0.012, faces='XxYyZz', du=0.03), at=(0.235, 0.378, z), mir=True)
    # 小窑：砖胎，釉从窑顶淌下来
    kb = drip(brick(seed=2, hot=0.42), 0.985, 0.10, seed=1, n=9)
    def kiln(g): kb(g); y = g.L[:, 1]; a = np.abs(np.arctan2(g.L[:, 0], -(g.L[:, 2] + 0.24))); q = np.hypot(a * 0.27 / 0.115, np.maximum(0, y - 0.70) / 0.135); m = ss(1.0, 0.96, q) * ss(0.565, 0.575, y); g.mix(ss(1.30, 1.25, q) * ss(0.56, 0.57, y), '#c89a5a', rough=0.7, h=0.012); g.mix(m, g.ramp(np.clip((y - 0.55) / 0.30, 0, 1), '#fff0b0', '#ff7a1c'), emit=1.0, h=-0.03); br = (np.abs(((a * np.sign(g.L[:, 0]) * 0.27 / 0.055) + 0.5) % 1 - 0.5) < 0.13) + (np.abs((y - 0.66) / 0.012) < 1); g.mix(m * np.clip(br, 0, 1), '#241612', emit=0.0, h=0.03, rough=0.6); [g.mix(ss(0.010, 0.007, np.abs(y - q2)), GOLD, rough=0.3, metal=1.0, h=0.005) for q2 in (0.548, 1.055)]
    I.put('b', turn('kiln', [(0.300, 0.0), (0.318, 0.035), (0.312, 0.180), (0.262, 0.340), (0.170, 0.465), (0.112, 0.515), (0.104, 0.620), (0.132, 0.640), (0.134, 0.680), (0.098, 0.684), (0.080, 0.600)], kiln, n=14, r=0.012, dv=0.012, wear=0.004), at=(0, 0.524, -0.24)); I.put('b', turn('smoke', [(0.084, 0.0), (0.050, 0.022), (0.002, 0.030)], gem('#ff6a18', '#ffe0a0', 1.0), n=7, r=0.002, cls=4), at=(0, 1.165, -0.24))
    # 炮管和兽头
    fb = Blob().add(cap((0, 0.80, -0.12), (0, 0.930, 0.42), 0.128, 0.112)).add(ell((0, 0.965, 0.455), (0.150, 0.128, 0.140)), 0.04).add(cap((0, 0.985, 0.50), (0, 1.005, 0.715), 0.104, 0.070, ((0, 1, 0), 0.62)), 0.05).both(ell((0.088, 1.055, 0.520), (0.050, 0.040, 0.066)), 0.02).both(ell((0.036, 1.050, 0.745), (0.032, 0.026, 0.034)), 0.02).both(ell((0.086, 1.010, 0.600), (0.044, 0.030, 0.090)), 0.03).cut(ell((0, 0.905, 0.72), (0.080, 0.050, 0.22)), 0.02)
    gb = bronze('#c8903c', green=0.35, seed=4); gl = drip(gb, 0.985, 0.045, seed=3, n=6)
    def maw(g): gl(g); d = nearS(g, (0.108, 1.055, 0.556), (0.030, 0.026, 0.036)); g.mix(ss(1.45, 1.35, d), '#2a120c', rough=0.5, metal=0); g.mix(ss(1.0, 0.9, d), '#ffd860', emit=1.0, rough=0.2); g.mix(ss(0.9, 0.5, nearS(g, (0.030, 1.040, 0.775), (0.016, 0.014, 0.02))), '#1a0c08'); t = (g.L[:, 2] - 0.02) * 0.977 + (g.L[:, 1] - 0.83) * 0.21; [g.mix(ss(0.018, 0.015, np.abs(t - q)), hx(GOLD) * (0.8 + 0.4 * g.n3(20, 2, 3)[:, None]), rough=0.28, metal=1.0, h=0.008) for q in (0.055, 0.265)]
    I.put('a1', loft('maw', fb, [(0, 0.78, -0.20), (0, 0.935, 0.42), (0, 1.000, 0.80)], maw, hi=(110, 150), lo=(10, 10), up=(0, 1, 0), ease=0.3, cls=3)); jw = Blob().add(cap((0, 0.862, 0.42), (0, 0.838, 0.680), 0.090, 0.060, ((0, 1, 0), 0.5))).cut(ell((0, 0.905, 0.62), (0.058, 0.045, 0.16)), 0.015).add(ell((0, 0.815, 0.70), (0.035, 0.035, 0.030)), 0.02); I.put('a1', loft('jaw', jw, [(0, 0.850, 0.34), (0, 0.832, 0.76)], gb, hi=(60, 70), lo=(8, 5), up=(0, 1, 0), cls=3))
    I.put('a1', turn('fire', sph(0.078, 1.15, 6), gem('#ff7a1c', '#fff0b8', 1.0), n=8, r=0.002, cls=4), at=(0, 0.868, 0.50), R=aim((0, 0.10, 1), (0, 1, 0)), sc=1.0)
    for i, (x, z, h, u) in enumerate(((0.062, 0.700, 0.060, -1), (0.075, 0.610, 0.045, -1), (0.052, 0.690, 0.042, 1))): I.put('a1', turn(f'fang{i}', [(0.014, 0.0), (0.011, h * 0.5), (0.001, h)], lambda g: g.fill('#fff4dc', 0.3), n=4, r=0.001), at=(x, 0.965 if u < 0 else 0.862, z), R=aim((0, u, 0.15)), mir=True)
    I.put('a1', blade('horn', [(0.070, 1.085, 0.46), (0.130, 1.180, 0.36), (0.150, 1.300, 0.34)], lambda t: 0.034 * (1 - 0.92 * np.asarray(t)), lambda g: (gold('#e8b450')(g), g.mul(0.75 + 0.4 * (np.sin(g.v * 60) > 0))), th=0.9, up=(0, 0, 1), n=3, sec=[[1, 0], [0, 0.9], [-1, 0], [0, -0.9]]), mir=True)
    # 旗
    I.put('b', rod('pole', [(0.20, 0.50, -0.56), (0.20, 1.80, -0.60)], 0.017, lacquer('#7a2c1c', '#4a1810'), k=5, n=1)); I.put('b', turn('spear', [(0.012, 0.0), (0.030, 0.012), (0.012, 0.030), (0.030, 0.070), (0.002, 0.150)], gold(), n=5, r=0.002), at=(0.20, 1.79, -0.60)); fl = robe(B1, B2, seed=21)
    def ban(g): fl(g); W_, L = g.part.size; d = np.minimum(np.minimum(g.mu, W_ - g.mu), L - g.mv); q = np.hypot(g.u - 0.5, (g.v - 0.45) * L / W_); g.mix(ss(0.30, 0.285, q), '#eef4fa', rough=0.6); g.mix(ss(0.30, 0.285, q) * sample(pat.waves(), g.u * 1.6, g.v * 1.6), '#1a50b4'); g.mix(ss(0.022, 0.016, np.abs(q - 0.30)), GOLD, rough=0.35, metal=1.0, h=0.002); g.mix(ss(0.030, 0.027, d), GOLD, rough=0.35, metal=1.0, h=0.002)
    I.put('b', flagcloth([(0.20, 1.74, -0.60), (0.25, 1.74, -0.76), (0.17, 1.73, -0.95), (0.23, 1.70, -1.12)], 0.54, 0.46, 'flag', ban)); return I

def giant(at):
    """镇窑巨俑：肚子是一口窑，瓦当作肩，金瓜锤和虎面大盾"""
    S = (0.375, 1.130, 0.0); I = Beast('super', at, dict(b=(0, 0, 0), legL=(0.155, 0.56, 0), legR=(-0.155, 0.56, 0), armL=S, armR=(-S[0], S[1], S[2])), 1.42, 2.75, 1.25)
    b = Blob().add(ell((0, 1.040, -0.010), (0.335, 0.225, 0.230))).add(ell((0, 0.765, 0.025), (0.262, 0.215, 0.232)), 0.09).both(ell((0.140, 1.090, 0.135), (0.135, 0.100, 0.085)), 0.05).add(ell((0, 1.225, 0.010), (0.170, 0.100, 0.140)), 0.06).add(ell((0, 0.590, 0.0), (0.270, 0.040, 0.235)), 0.012); pl = plates(0.062, 0.070, seed=31); bk = brick(seed=5, hot=0.5, bw=0.09, bh=0.045)
    def tor(g):
        pl(g); L = g.L; q = np.hypot(L[:, 0] / 0.150, np.maximum(0, L[:, 1] - 0.760) / 0.150); fr = (L[:, 2] > 0) * ss(0.650, 0.658, L[:, 1]); o = ss(1.42, 1.38, q) * fr; c0 = [a.copy() for a in (g.col, g.rough, g.metal, g.h, g.emit)]; bk(g); g.col = c0[0] * (1 - o[:, None]) + g.col * o[:, None]; g.rough = c0[1] * (1 - o) + g.rough * o; g.metal = c0[2] * (1 - o); g.h = c0[3] * (1 - o) + (g.h + 0.012) * o; g.emit = g.emit * o; g.mix(ss(0.05, 0.035, np.abs(q - 1.42)) * fr, GOLD, rough=0.3, metal=1.0, h=0.006); m = ss(1.0, 0.95, q) * fr; g.mix(m, g.ramp(np.clip((L[:, 1] - 0.65) / 0.26, 0, 1), '#fff2b8', '#ff6a14'), emit=1.0, h=-0.035); br = np.clip((np.abs((L[:, 0] / 0.060 + 0.5) % 1 - 0.5) < 0.13) * 1.0 + (np.abs(L[:, 1] - 0.745) < 0.010), 0, 1); g.mix(m * br, '#2a1a14', rough=0.5, metal=0.6, h=0.035); g.emit *= 1 - m * br; y = L[:, 1]; k = ss(0.632, 0.626, y) * ss(0.556, 0.562, y); g.mix(k, hx('#7a3a22') * (0.8 + 0.4 * g.n3(20, 2, 3)[:, None]), rough=0.5, metal=0); g.mix(k * (np.abs((g.u * 14) % 1 - 0.5) < 0.24), GOLD, rough=0.3, metal=1.0, h=0.005)
    I.put('b', loft('torso', b, [(0, 0.50, 0), (0, 0.85, 0.01), (0, 1.32, 0)], tor, hi=(130, 140), lo=(12, 8), up=(0, 0, 1), ease=0.35, cls=3)); skirt(I, 0.600, 0.320, 0.225, 0.335, n=7)
    # 头：金虎盔、獠牙面甲
    hd = (0, 1.360, 0.060); h2 = Blob().add(ell((0, 1.385, 0.020), (0.135, 0.150, 0.145))).add(ell((0, 1.290, 0.085), (0.098, 0.080, 0.090)), 0.04).add(ell((0, 1.395, 0.135), (0.105, 0.024, 0.042)), 0.02).add(ell((0, 1.335, 0.165), (0.036, 0.034, 0.032)), 0.02).both(ell((0.055, 1.300, 0.140), (0.036, 0.034, 0.036)), 0.02).both(ell((0.052, 1.358, 0.150), (0.034, 0.018, 0.030)), 0.01, cut=True).cut(ell((0, 1.268, 0.180), (0.052, 0.016, 0.040)), 0.008)
    def mask(g):
        gold('#e2a840')(g); s = sym2(g); y = g.L[:, 1]; d = lambda c, r: np.linalg.norm((s - np.array(c)) / np.array(r), axis=1); g.mix(ss(1.25, 1.0, d((0.052, 1.358, 0.140), (0.036, 0.020, 0.05))), '#1a0c08', metal=0, rough=0.6); g.mix(ss(1.0, 0.85, d((0.052, 1.357, 0.140), (0.027, 0.0125, 0.05))), '#e8fbff', emit=1.0, metal=0); g.mix(ss(1.0, 0.8, d((0, 1.268, 0.160), (0.056, 0.018, 0.05))), '#3a0f0a', metal=0); tt = (np.abs((s[:, 0] / 0.017) % 1 - 0.5) < 0.36) * (np.abs(y - 1.268) < 0.013) * (g.L[:, 2] > 0.13); g.mix(tt * 1.0, '#fff4dc', metal=0, rough=0.3, h=0.004); st = np.abs(np.sin((y - 1.40) * 46 + s[:, 0] * 22)); g.mix(ss(0.30, 0.15, st) * ss(1.385, 1.405, y) * ss(0.01, 0.05, g.L[:, 2]), '#7a3a12', metal=0.6, h=-0.003); bk_ = ss(0.045, 0.015, g.L[:, 2] - 0.3 * np.maximum(0, 1.40 - y)); g.mix(bk_, g.ramp(g.n3(10, 3, 3), B1, B2), rough=0.22, metal=0)
    I.put('b', loft('head', h2, [(0, 1.20, 0.05), (0, 1.33, 0.050), (0, 1.55, 0.010)], mask, hi=(120, 110), lo=(10, 8), up=(0, 0, 1), cls=3, dens=1.1)); I.put('b', blade('horn', [(0.105, 1.445, 0.015), (0.215, 1.500, 0.000), (0.285, 1.600, 0.030), (0.275, 1.720, 0.060)], lambda t: 0.042 * (1 - 0.93 * np.asarray(t)), lambda g: (gold('#f0c060')(g), g.mul(0.72 + 0.42 * (np.sin(g.v * 70) > 0)), g.mix(ss(0.75, 1.0, g.v), '#fff6dc')), n=5, up=(0, 0, 1), sec=[[1, 0], [0, 0.8], [-1, 0], [0, -0.8]]), mir=True); I.put('b', plume([(0, 1.520, 0.02), (0, 1.640, -0.060), (0, 1.560, -0.230), (0, 1.330, -0.310), (0, 1.080, -0.300)], 0.056, 3))
    # 背上的窑囱
    ch = drip(brick(seed=9, hot=0.45, bw=0.08, bh=0.04), 1.445, 0.06, seed=5, n=7); I.put('b', turn('stack', [(0.105, 0.0), (0.112, 0.05), (0.090, 0.300), (0.112, 0.320), (0.116, 0.365), (0.082, 0.370), (0.070, 0.300)], lambda g: (ch(g), g.mix(ss(0.030, 0.024, np.abs(g.v - 0.62)), GOLD, rough=0.3, metal=1.0, h=0.004)), n=9, r=0.008, dv=0.012), at=(0.175, 1.120, -0.170), R=euler(-0.30, 0, -0.16), mir=True); I.put('b', turn('ember', [(0.074, 0.0), (0.045, 0.020), (0.002, 0.026)], gem('#ff6a18', '#ffe0a0', 1.0), n=6, r=0.002, cls=4), at=(0.231, 1.446, -0.278), R=euler(-0.30, 0, -0.16), mir=True)
    # 腿
    lb = Blob().add(cap((0.155, 0.62, 0), (0.170, 0.34, 0.012), 0.135, 0.118)).add(cap((0.170, 0.32, 0.010), (0.172, 0.10, 0.0), 0.112, 0.098), 0.03).add(ell((0.172, 0.330, 0.085), (0.078, 0.085, 0.052)), 0.015).add(ell((0.172, 0.235, 0.004), (0.122, 0.028, 0.126)), 0.012).add(ell((0.172, 0.075, 0.0), (0.118, 0.024, 0.120)), 0.012); pl2 = plates(0.052, 0.056, seed=33)
    def lg(g): pl2(g); y = g.L[:, 1]; n = g.n3(20, 5, 3); [g.mix(ss(w + 0.003, w, np.abs(y - q)), hx(GOLD) * (0.8 + 0.4 * n[:, None]), rough=0.3, metal=1.0, h=0.004) for q, w in ((0.235, 0.020), (0.075, 0.018))]; k = np.linalg.norm((g.L - [0.172, 0.330, 0.115]) / [0.076, 0.088, 0.07], axis=1); g.mix(ss(1.0, 0.96, k), hx('#d8963a') * (0.8 + 0.4 * n[:, None]), rough=0.3, metal=1.0, h=0.004); g.mix(ss(0.55, 0.50, k), g.ramp(1 - np.clip(k * 2, 0, 1), B1, B3), rough=0.15, metal=0); f = ss(0.056, 0.050, y); g.mix(f, terra('#b8784e', '#8a4c30', 4)(g) or g.col, rough=0.7, metal=0)
    I.put('legL', loft('leg', lb, [(0.155, 0.70, 0), (0.170, 0.34, 0.006), (0.172, 0.045, 0.0)], lg, hi=(70, 110), lo=(8, 7), up=(0, 0, 1), ease=0.1, trim=(True, False), cls=3), mir=True)
    fb = Blob().add(ell((0.176, 0.055, 0.070), (0.108, 0.070, 0.175))).add(ell((0.173, 0.075, -0.010), (0.112, 0.085, 0.118)), 0.04).both(ell((0.176, 0.050, 0.205), (0.075, 0.044, 0.050)), 0.03).cut(ell((0.17, -0.20, 0.05), (0.6, 0.205, 0.7)), 0.010); gd = gold('#d89a3c'); lt = lambda g: (A.leather(g, '#5e3624', 7), g.mul(0.9 + 0.25 * g.n3(14, 3, 3)))
    def ff(g): lt(g); g.mix(ss(0.028, 0.022, g.L[:, 1]), '#241610', rough=0.9); d = np.linalg.norm((g.L - [0.176, 0.085, 0.205]) / [0.085, 0.080, 0.080], axis=1); g.mix(ss(1.0, 0.95, d), hx('#e2a840') * (0.8 + 0.4 * g.n3(20, 5, 3)[:, None]), rough=0.3, metal=1.0, h=0.005); g.mix(ss(0.05, 0.03, np.abs(d - 0.62)), '#7a4a18', metal=0.8, h=-0.003); g.mix(ss(0.014, 0.010, np.abs(g.L[:, 1] - 0.042)), GOLD, rough=0.35, metal=1.0, h=0.003)
    I.put('legL', loft('foot', fb, [(0.175, 0.060, -0.14), (0.176, 0.050, 0.28)], ff, hi=(56, 70), lo=(8, 5), up=(0, 1, 0), cls=0), mir=True)
    # 手臂和瓦肩
    E, H = (0.515, 0.860, -0.020), (0.480, 0.690, 0.190); d = arm(I, S, E, H, r=1.95); rf = B.tiles(B1, B2, cols=5, rws=4, seed=3, moss=0.0)
    def pau(g): rf(g); g.mix(ss(0.115, 0.105, g.v), GOLD, rough=0.3, metal=1.0, h=0.004)
    I.put('armL', turn('paul', [(0.004, 0.155), (0.070, 0.135), (0.135, 0.075), (0.190, 0.010), (0.232, -0.020), (0.262, -0.012), (0.250, -0.036), (0.150, 0.0)], pau, n=9, r=0.008, dv=0.012), at=(0.392, 1.130, 0.0), R=euler(0, 0, -0.50), mir=True); I.put('armL', turn('knob', [(0.030, 0.0), (0.040, 0.016), (0.018, 0.034), (0.034, 0.066), (0.003, 0.130)], gold(), n=6, r=0.003), at=(0.392 + 0.150 * math.sin(0.5), 1.130 + 0.150 * math.cos(0.5), 0.0), R=euler(0, 0, -0.50), mir=True)
    # 金瓜锤
    Hr = np.array([-H[0], H[1], H[2] + 0.02]); dm = nrm(np.array([-0.06, 0.86, 0.50])); sh = lambda g: (lacquer('#8a2c1c', '#54180f')(g), g.mix((np.abs(((g.v * 9 + g.u) % 1) - 0.5) < 0.10) * 1.0, GOLD, metal=1.0, rough=0.3, h=0.003)); I.put('armR', rod('haft', [Hr - dm * 0.30, Hr + dm * 0.46], 0.024, sh, k=6, n=1)); I.put('armR', turn('butt', [(0.003, -0.06), (0.030, -0.03), (0.036, 0.0), (0.024, 0.02)], gold(), n=6, r=0.004), at=Hr - dm * 0.30, R=aim(dm))
    def mel(g): a = (g.u * 6) % 1; n = g.n3(12, 5, 3); gold('#eab44c')(g); g.mul(0.50 + 0.62 * np.sin(a * PI) ** 0.5); g.h += 0.016 * np.sin(a * PI) ** 0.6 * ss(0.05, 0.2, g.v) * ss(0.78, 0.65, g.v); m = ss(0.375, 0.385, g.v) * ss(0.535, 0.525, g.v); g.mix(m, g.ramp(np.clip(0.3 + 0.8 * n, 0, 1), B1, B2, B3), rough=0.16, metal=0, h=0.004); g.mix(ss(0.014, 0.010, np.abs(np.abs(g.v - 0.455) - 0.085)), '#fff0c0', metal=1, rough=0.25, h=0.005)
    I.put('armR', turn('melon', [(0.030, 0.0), (0.060, 0.012), (0.132, 0.060), (0.170, 0.135), (0.170, 0.195), (0.132, 0.270), (0.060, 0.316), (0.034, 0.350), (0.003, 0.430)], mel, n=12, r=0.012, dv=0.010), at=Hr + dm * 0.40, R=aim(dm))
    # 虎面大盾
    N = nrm(np.array([0.42, 0.06, 0.90])); C = np.array(H) + N * 0.085 + np.array([0.02, 0.02, 0]); RR = aim((0, 1, 0), N)
    def sf(u, v): x = (u - 0.5) * 2; y = 0.40 - 0.86 * v; w = 0.235 * (1 - 0.10 * np.abs(v - 0.3)) * np.clip((1.02 - v) / 0.20, 0, 1) ** 0.45; return np.stack([x * w, y + 0.045 * (1 - x * x) * (v < 0.5) * (1 - 2 * v) - 0.03 * (1 - np.abs(x)) * v, 0.060 * (1 - x * x) - 0.02], 1)
    def tiger(g):
        x = (g.u - 0.5) * 2; n = g.n3(10, 7, 4); ax = np.abs(x); y = g.v + 0.10 * (ax - 0.34); g.fill(g.ramp(np.clip(0.25 + 0.9 * (n - 0.3) + 0.25 * (1 - ax), 0, 1), B1, B2, B3), 0.2); g.mix(sample(pat.cloud(), g.u * 2.0, g.v * 3.4) * 0.5, '#cfe4f8', rough=0.25, h=0.002); e = np.minimum(1 - ax, np.minimum(g.v * 3.6, (1 - g.v) * 3.6)); mm = lambda m, h=0.012: g.mix(np.clip(m, 0, 1), hx(GOLD) * (0.72 + 0.52 * n[:, None]), rough=0.28, metal=1.0, h=h); q = lambda cx, cy, rx, ry: np.hypot((ax - cx) / rx, (y - cy) / ry); mm(ss(0.115, 0.10, e))
        for i in range(4): mm(ss(0.020, 0.012, np.abs(q(0.40, 0.44, 0.42 + 0.10 * i, 0.135 + 0.034 * i) - 1) * 0.42) * (y < 0.43 - 0.02 * i) * (ax > 0.12), 0.008)  # 额纹
        mm(ss(1.0, 0.86, q(0.40, 0.352, 0.38, 0.034)), 0.016); mm(ss(1.0, 0.92, q(0.37, 0.415, 0.27, 0.050))); g.mix(ss(0.86, 0.80, q(0.37, 0.415, 0.27, 0.050)), '#081226', metal=0, rough=0.3, h=-0.010); k = q(0.36, 0.417, 0.20, 0.028); g.mix(ss(1.0, 0.85, k), '#a8e4ff', emit=1.0, metal=0); g.mix(ss(0.34, 0.28, np.hypot((ax - 0.34) / 0.22, (y - 0.417) / 0.090)), '#0a1428', emit=0.0, metal=0); g.emit *= 1 - ss(0.34, 0.28, np.hypot((ax - 0.34) / 0.22, (y - 0.417) / 0.090))
        mm(ss(1.0, 0.86, q(0.0, 0.40, 0.085, 0.135)), 0.016); mm(ss(1.0, 0.86, q(0.13, 0.525, 0.15, 0.036)), 0.018); g.mix(ss(1.0, 0.6, q(0.12, 0.535, 0.055, 0.014)), '#1a0c08', metal=0); mq = np.hypot(ax / 0.74, (g.v - 0.655 + 0.10 * ax ** 2) / 0.098); mm(ss(1.0, 0.95, mq), 0.014); g.mix(ss(0.84, 0.78, mq), '#2a0a08', metal=0, rough=0.5, h=-0.016); d = g.v - 0.655 + 0.10 * ax ** 2; t = ss(0.84, 0.78, mq) * (np.abs((ax * 5.0 + 0.5) % 1 - 0.5) < 0.42 - 6.5 * np.clip(0.062 - np.abs(d), 0, 1) * 0.9) * (np.abs(d) > 0.022); g.mix(t, '#fff4dc', metal=0, rough=0.3, h=0.012); fg = ss(1.0, 0.8, np.hypot((ax - 0.44) / 0.060, (d - 0.004) / 0.075)); g.mix(fg * ss(0.84, 0.78, mq), '#fff8e4', metal=0, rough=0.25, h=0.012)
    p = sheet('wall', sf, (0.46, 0.88), tiger, hi=(70, 110), lo=(4, 6), cls=3, dens=1.1); p.F, p.uv = B.outward(p.V, p.F, p.uv, (0, 0, -1)); I.put('armL', p, at=C, R=RR); bk2 = sheet('wallb', lambda u, v: sf(u, v) * [1, 1, 1] - [0, 0, 0.024], (0.46, 0.88), lambda g: (A.wood(g, '#6a3c22', '#3a1e10', 5), g.mul(0.8)), hi=(20, 30), lo=(4, 6), cls=3, dens=0.35); bk2.F, bk2.uv = B.outward(bk2.V, bk2.F, bk2.uv, (0, 0, 1)); I.put('armL', bk2, at=C, R=RR)
    # 披风
    def cf(u, v): x = (u - 0.5) * 2; return np.stack([x * (0.235 + 0.12 * v), 1.170 - 0.90 * v, -0.215 - 0.045 * (1 - x * x) - 0.145 * v ** 1.2 - 0.022 * np.cos(u * 21) * v], 1)
    cl = robe('#123f8c', '#2a6cc0', pt=pat.waves(), w=0.17, seed=17)
    def ck(g): cl(g); W_, L = g.part.size; dd = np.minimum(np.minimum(g.mu, W_ - g.mu), L - g.mv); g.mul(0.85 + 0.25 * np.cos(g.u * 21)); g.mix(ss(0.032, 0.029, dd), hx(GOLD) * (0.8 + 0.4 * g.n3(20, 2, 3)[:, None]), rough=0.35, metal=1.0, h=0.003); g.mix(ss(0.004, 0.002, np.abs(dd - 0.044)), GOLD, rough=0.35, metal=1.0)
    p = sheet('cloak', cf, (0.62, 0.92), ck, hi=(60, 60), lo=(6, 4), cls=0); p.F, p.uv = B.outward(p.V, p.F, p.uv, (0, 0.8, 0.5)); I.put('b', p); return I


def zoo():
    import wild
    L = [melee((0, 0)), ranger((3, 0)), siege((6.5, 0)), giant((10.5, 0))]
    return L + [f((6.0 * i, 9.0)) for i, f in enumerate(wild.KITS)]

KITS = {'beast': zoo}
