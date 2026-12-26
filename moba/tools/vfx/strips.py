"""长条花纹：刀光、气浪、拖尾、光束、罩子共用。横向首尾相接，竖向 0 是里侧（贴地），1 是外侧（顶上）。
用法：python strips.py 输出.npy   输出 [16, 128, 1024, 3]：覆盖、明暗、溶解噪声
"""
import sys, time
from draw import *

W, H, K = 4096, 512, 4
U, V = np.meshgrid((np.arange(W) + .5) / W, (np.arange(H) + .5) / H)
STRIP = {}


def strip(k):
    def f(g): STRIP[k] = g; return g
    return f


def nz(f, seed, oct=5, ax=(1, 1), e=1.75):
    """长条噪声，横向可以接上。"""
    r = np.random.default_rng(seed); q = np.fft.rfft2(r.standard_normal((H * 2, W))); fy = np.fft.fftfreq(H * 2)[:, None] * H * 2 / 4 * ax[1]; fx = np.fft.rfftfreq(W)[None, :] * W / 8 * ax[0]; ff = np.hypot(fx, fy); h = 0
    for o in range(oct): h = h + q * np.exp(-((ff - f * 2 ** o) / (.5 * f * 2 ** o)) ** 2) / (2 ** o) ** e
    a = np.fft.irfft2(h, s=(H * 2, W))[:H]; return np.clip((a - a.mean()) / a.std() * .2 + .5, 0, 1).astype(np.float32)


class Band(Pad):
    """画长条用的画布：横坐标 0..rep（重复几遍），竖坐标 0..1。"""
    def __init__(self):
        self.a = np.zeros((H, W, 4), np.uint8); self.a[..., 3] = 255; self.s = skia.Surface(self.a, colorType=skia.kRGBA_8888_ColorType); self.c = self.s.getCanvas(); self.c.scale(H, H)


def wrap(f, rep):
    """把一个单元沿横向排 rep 遍，单元宽 8/rep。左右多画一格，接缝处不会断。"""
    p = Band(); w = 8 / rep
    for i in range(-1, rep + 1):
        p.c.save(); p.c.translate(i * w, 0); f(p, w, i % rep); p.c.restore()
    return p.get()


def edge(a, b): return ss(V, a, b)


@strip(0)
def energy():
    a = nz(3.2, 1, 5, (4.2, .30)); b = nz(7, 2, 4, (6, .30)); n = nz(3, 3, 5, (2, 1)); flow = ss(a, .42, .72) * .75 + ss(b, .50, .80) * .6; body = V ** 1.25; c = np.clip(body * (.25 + 1.15 * flow), 0, 1) * edge(0, .10); rim = np.exp(-((V - .925) / .030) ** 2) + .5 * np.exp(-((V - .80 - (a - .5) * .12) / .016) ** 2); c = np.maximum(c, rim) * (1 - edge(.955, .995)); return np.clip(c, 0, 1), np.clip(flow * V * .55 + rim * 1.0, 0, 1), n


@strip(1)
def flame():
    n = nz(2.6, 4, 5, (.55, 1.5)); n2 = nz(6, 5, 4, (.6, 1.6)); h = .50 + .85 * (n - .5) + .30 * (n2 - .5); t = np.zeros((H, W), np.float32); r = np.random.default_rng(3)
    for i in range(46):  # 一根根火舌
        x = r.random() * 8; w = r.uniform(.10, .30); l = r.uniform(.45, .98); y = V; cx = x + .12 * np.sin(V * 5 + i) * V; d = np.abs((U * 8 - cx + 4) % 8 - 4); t = np.maximum(t, ss(1 - d / np.maximum(w * np.clip(1 - y / l, 0, 1) ** .7, 1e-3), 0, .9) * (y < l))
    c = np.clip(np.maximum(ss(h - V, -.05, .22), t) * edge(0, .05), 0, 1); s = np.clip(c * (1.05 - V) * (.5 + .8 * n2) + .3 * t * (1 - V), 0, 1); return c, s, nz(4, 6)


@strip(2)
def liquid():
    f = lambda q, s: sum(a * np.sin(q * TAU * k + p) for a, k, p in s); w = .62 + f(U, ((.055, 3, 0), (.045, 7, 1.2), (.030, 13, 2.2), (.018, 22, .6))); n = nz(1.5, 7, 2, (1.7, .75)); w += (n - .5) * .20; m = ss(w - V, 0, .012); r = np.random.default_rng(5); p = Band()
    for i in range(70): x = r.random() * 8; k = r.random() ** 2.2 * .045 + .007; y = r.uniform(.60, .95); [p.dot(x + o, y, k) for o in (-8, 0, 8)]
    m = np.maximum(m, p.get()); d = edt(m > .5); h = np.sqrt(1 - (1 - np.minimum(d / 60, 1)) ** 2) * 46 + G(n, 5) * 300 * m; h = G(h, 6); gy, gx = np.gradient(h); z = 1 / np.sqrt(1 + gx ** 2 + gy ** 2); L = np.array([-.35, .74, .58]); lit = np.clip(-gx * z * L[0] - gy * z * L[1] + z * L[2], 0, 1); HH = L + np.array([0, 0, 1]); HH = HH / np.linalg.norm(HH); sp = np.clip(-gx * z * HH[0] - gy * z * HH[1] + z * HH[2], 0, 1) ** 30; return m, m * np.clip(.18 + .45 * lit + .95 * sp, 0, 1), nz(3, 8)


@strip(3)
def brush():
    """一笔横扫：左边起笔饱满，往右越来越枯，毛边一根根分开。"""
    r = np.random.default_rng(6); n = 130; li = np.clip((V * n).astype(int), 0, n - 1); ink = G(r.random(n + 1), 1.2)[:n]; ink = (ink - ink.min()) / np.ptp(ink); d = np.abs(V - .5) * 2; ed = .86 - .10 * U + (nz(1.2, 9, 4, (1.6, .8)) - .5) * .26; body = ss(ed - d, 0, .05); al = nz(4, 10, 5, (7, .30)); fly = ss(ink[li] * .9 + .95 * al - 1.35 * ss(U, .10, 1.0) ** 1.2, -.12, .10); wet = np.exp(-U * 9); end = .82 + .20 * G(r.random(n + 1), .8)[:n] * 1.0; a = body * np.clip(fly + wet, 0, 1) * ss(end[li] - U, 0, .015); st = .012 + .035 * G(r.random(n + 1), 2)[:n]; a = a * ss(U - st[li], 0, .006); n1 = nz(2.4, 11, 5, (4, .5)); return a, a * np.clip(.14 + .62 * n1 + .16 * (1 - fly), 0, 1), U


@strip(4)
def lace():
    def f(p, w, i):
        c = w / 2; z = 6
        p.path([(0, 0), (0, .86)] + [(w * k / (z * 2), .86 if k % 2 == 0 else .985) for k in range(z * 2 + 1)] + [(w, .86), (w, 0)]); p.line(0, .795, w, .795, .018, cut=True); p.line(0, .060, w, .060, .016, cut=True)
        p.dot(c, .44, .275, cut=True); p.dot(c, .44, .235); p.dot(c + .075, .52, .180, cut=True)
        for a, b, k in ((c + .115, .56, .060), (c + .005, .64, .028), (c + .175, .43, .026)): p.path([(a, b - k), (a + k * .28, b - k * .28), (a + k, b), (a + k * .28, b + k * .28), (a, b + k), (a - k * .28, b + k * .28), (a - k, b), (a - k * .28, b - k * .28)])
        for x in (0, w):
            p.path(loop([(x, .16), (x + .062, .30), (x + .050, .46), (x, .58), (x - .050, .46), (x - .062, .30)], 10), cut=True); p.path(loop([(x, .235), (x + .024, .32), (x, .47), (x - .024, .32)], 10)); p.path([(x - .10, .72), (x, .62), (x + .10, .72), (x, .665)], cut=True)
    m = wrap(f, 10); return m, m * np.clip(.35 + .45 * bevel(m, 8, (-.4, .7, .6), 2) + .22 * nz(9, 12), 0, 1), nz(3, 13)


@strip(5)
def silk():
    o = np.zeros((H, W), np.float32); z = np.full((H, W), -9.0); s = np.zeros((H, W), np.float32); n = 20  # 三股辫
    for i in range(3):
        ph = U * TAU * n + i * TAU / 3; y = .5 + .20 * np.sin(ph); dep = np.cos(ph * 1.0 + .6); d = np.abs(V - y) / .135; m = d < 1; h = np.sqrt(np.clip(1 - d ** 2, 0, 1)); tw = .5 + .5 * np.sin((U * n * 9 + (V - y) * 9 * np.sign(np.cos(ph) + 1e-3) + i) * TAU); v = np.clip(.18 + .60 * h * (.55 + .45 * tw) + .22 * h ** 8, 0, 1); up = m & (dep > z); s[up] = v[up]; z[up] = dep[up]; o[m] = 1
    p = Band()
    for i in range(96):
        x = i * 8 / 96
        for y in (.085, .915): p.path([(x + .012, y - .020), (x + .062, y - .012), (x + .074, y + .020), (x + .022, y + .012)])
    e = p.get(); o = G(np.maximum(o, e), .8); s = np.maximum(s, e * .85); return o, s, nz(3, 14)


@strip(6)
def wind():
    p = Band(); r = np.random.default_rng(15)
    for i in range(64):
        x = r.random() * 8; y = r.uniform(.06, .95); l = r.uniform(.8, 3.0); w = r.uniform(.004, .022) * (1.6 if y > .75 else 1); a = r.uniform(-.05, .10); v = r.uniform(.4, 1)
        for o in (-8, 0): P = [(x + o + l * k, y + a * k * k * l + .02 * sin(k * 6 + i)) for k in np.linspace(0, 1, 30)]; p.path(ribbon(P, lambda k: w * sin(k ** .7 * 3.1415) ** .9 + .0006), v)
    m = p.get(); h = G(m, 9, mode='wrap'); return np.clip(np.maximum(m, h * .9) * edge(0, .06), 0, 1), np.clip(m * (.35 + .65 * V), 0, 1), nz(3, 16)


@strip(7)
def chimes():
    def f(p, w, i):
        c = w / 2
        for y, t in ((.045, .030), (.110, .010), (.560, .010), (.625, .030), (.955, .034)): p.line(0, y, w, y, t, cap=False)
        for k, t in ((.235, .018), (.165, .012), (.095, .010)): p.path([(c - k * cos(q), .625 + (k * 1.18) * sin(q)) for q in np.linspace(0, 3.1415, 30)], w=t)
        p.dot(c, .665, .022)
        for x in (0, w): p.path([(x, .70), (x + .020, .80), (x, .90), (x - .020, .80)])
        for k in range(4): x = w * (k + .5) / 4; p.dot(x, .335, .048); p.ring(.076, .012, x=x, y=.335)
        for k in range(4): x = w * k / 4; p.line(x, .175, x, .495, .008)
    m = wrap(f, 12); g = np.full_like(m, .30) * (V > .02) * (V < .985); h = G(m, 6); return np.clip(np.maximum(m, g + h * .3), 0, 1), np.clip(m * (.55 + .45 * np.clip(edt(m > .5) / 8, 0, 1)) + g * .28, 0, 1), nz(3, 17)


@strip(8)
def brick():
    rows = 5; r = np.random.default_rng(18); y = V * rows; ro = np.floor(y); x = U * 24 + (ro % 2) * .5; ix = np.floor(x) % 24; fx, fy = x - np.floor(x), y - ro; g = np.minimum(np.minimum(fx, 1 - fx) * 8 / 24 * H, np.minimum(fy, 1 - fy) / rows * H); n = nz(6, 19); g = g - (n - .5) * 9; body = ss(g, 5, 9); sh = r.random((24, rows))[ix.astype(int), ro.astype(int)]; seam = 1 - ss(g, 3, 13); m = np.ones_like(V) * (1 - edge(.985, 1)); return m, np.clip(seam * .95 + body * (.08 + .22 * sh * n), 0, 1), np.clip(sh * .8 + n * .2, 0, 1)


@strip(9)
def lava():
    r = np.random.default_rng(20); from scipy.spatial import cKDTree
    P = np.stack([r.random(150) * W, r.random(150) * H * 1.2 - H * .1], 1); Q = np.vstack([P + [o * W, 0] for o in (-1, 0, 1)]); w = nz(3, 21) * 60 - 30; w2 = nz(3, 22) * 60 - 30; Yp, Xp = np.mgrid[0:H, 0:W]; d, i = cKDTree(Q).query(np.stack([(Xp + w).ravel(), (Yp + w2).ravel()], 1), k=2, workers=4); e = (d[:, 1] - d[:, 0]).reshape(H, W); hot = 1 - ss(e, 4, 30); n = nz(7, 23); return np.clip(edge(0, .02) * (1 - edge(.96, 1)), 0, 1), np.clip(hot + (1 - hot) * .20 * n, 0, 1), n


@strip(10)
def bolt():
    r = np.random.default_rng(24); p = Band()
    def zig(x0, y0, x1, y1, w, d, amp):
        P = [(x0, y0), (x1, y1)]
        for o in range(6): Q = [P[0]]; [Q.extend([((a[0] + b[0]) / 2, min(.96, max(.04, (a[1] + b[1]) / 2 + r.normal(0, amp / 1.9 ** o)))), b]) for a, b in zip(P, P[1:])]; P = Q
        p.path(ribbon(P, lambda k: w * (.6 + .4 * sin(k * 60))))
        if d:
            for j in range(7): q = P[r.integers(4, len(P) - 4)]; zig(q[0], q[1], q[0] + r.uniform(.35, 1.0), min(.97, max(.03, q[1] + r.choice([-1, 1]) * r.uniform(.15, .40))), w * .45, d - 1, amp * .5)
    for o in (0, 4): zig(o, .5, o + 4, .5, .016, 1, .16)
    zig(0, .42, 8, .42, .007, 0, .22); m = p.get(); h = G(m, 14, mode='wrap'); return np.clip(np.maximum(m, h * 1.5), 0, 1), np.clip(m, 0, 1), nz(4, 25)


@strip(11)
def glitter():
    p = Band(); r = np.random.default_rng(26)
    for i in range(1500):
        y = 1 - r.random() ** 1.7 if i % 3 == 0 else r.random() ** 1.4 * .95; x = r.random() * 8; k = r.random() ** 3 * .017 + .0035; [p.dot(x + o, y, k, r.uniform(.45, 1)) for o in ((-8, 0, 8) if x < .1 or x > 7.9 else (0,))]
        if i % 26 == 0: l = k * 5 + .02; p.line(x - l, y, x + l, y, .004); p.line(x, y - l, x, y + l, .004)
    m = p.get(); h = G(m, 7, mode='wrap'); f = nz(3, 27, 4, (.3, 1.5)); c = np.clip(np.maximum(m, h * 1.8 + ss(f, .5, .85) * .30 * (1 - V)), 0, 1); return c * edge(0, .04), np.clip(m + h * .3, 0, 1), f


@strip(12)
def smoke():
    a = nz(1.5, 28, 5, (1, .9), 2.1); b = np.roll(a, (16, -22), (0, 1)); h = .62 + .75 * (a - .5) - V; c = ss(h, -.02, .34) * edge(0, .10); s = np.clip(.46 + (a - b) * 2.3 + V * .20, 0, 1) * c; return c, s, nz(3, 29)


@strip(13)
def scroll():
    def f(p, w, i):
        for y in (.045, .955): p.line(0, y, w, y, .050, .55, cap=False)
        for y in (.105, .895): p.line(0, y, w, y, .010, .8, cap=False)
        for y, s in ((.045, 1), (.955, -1)): c = w / 2; p.path([(c - .10, y), (c, y - .018), (c + .10, y), (c, y + .018)], 1.0)
    b = wrap(f, 24); fib = nz(5, 30, 5, (3, .6)); st = nz(.8, 31, 3); return np.ones_like(V) * ss(V, 0, .01) * ss(1 - V, 0, .01), np.clip(.52 + (fib - .5) * .30 + (st - .5) * .25 + b * .45, 0, 1), U


@strip(14)
def run():
    def f(p, w, i): p.path([(w * .10, .5), (w * .22, .30), (w * .5, .20), (w * .78, .30), (w * .90, .5), (w * .78, .70), (w * .5, .80), (w * .22, .70)]); p.dot(w * .02, .5, .07); [p.line(w * (.26 + k * .10), .30, w * (.20 + k * .10 + .04), .70, .016, cut=True) for k in range(6)]
    m = wrap(f, 16); h = G(m, 10); return np.maximum(m, h * .5), m * np.clip(.35 + .65 * bevel(m, 40, (-.3, .7, .6), 2, .6), 0, 1), U


@strip(15)
def beam():
    y = np.abs(V - .5) * 2; a = nz(4, 32, 5, (5, .35)); core = np.exp(-(y / .16) ** 2); mid = np.exp(-(y / .42) ** 2) * (.35 + 1.0 * ss(a, .40, .75)); c = np.clip(core + mid, 0, 1) * ss(1 - y, 0, .25); return c, np.clip(core * 1.0 + mid * .35 * ss(a, .5, .8), 0, 1), nz(3, 33)


if __name__ == '__main__':
    t0 = time.time(); O = []
    for k in range(16): c, s, n = STRIP[k](); I = np.stack([c, s, n], -1).astype(np.float32).reshape(H // K, K, W // K, K, 3).mean((1, 3)); O.append(np.clip(I, 0, 1)); print(k, STRIP[k].__name__, round(time.time() - t0, 1), flush=True)
    np.save(sys.argv[1], np.array(O))
