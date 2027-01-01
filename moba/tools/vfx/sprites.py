"""小图：火花、碎片、花瓣、水珠、剪纸、绣花这些飞在空中的东西，一格一个。
用法：python sprites.py 输出.npy   输出 [64, 128, 128, 3]：覆盖、明暗、溶解噪声
"""
import sys, time
from draw import *

S = 512
X, Y, R, A = grid(S)
GG = np.clip(1 - R, 0, 1)
SP = {}
NAMES = 'GLOW STREAK STAR RING SPIKE CUT HALO FLARE FLAME SMOKE DUST WISP DROP TEAR SPLAT BUBBLE ROCK CHIP SHARD BRICK ICE SNOW IRON SPLINT FLAKE CURL CRANE MOON PETAL PEONY LEAF FEATHER BLOOM FLOWER MOTH LOOP CROSS KNOT RIBBON KITE SEAL LANTERN GOURD PAPER CLOUD BURST BELL COIN DAB DAB2 CLAW XCUT SPARK LINES STAMP GEAR CLOD DROPS EMBER SOOT SHAFT HEX CHEV NOISE'.split()


def sp(name):
    def f(g): SP[NAMES.index(name)] = g; return g
    return f


def full(): return Pad(S)
def glow(k=2.3, j=7): return GG ** k, GG ** j * 1.6
def gem(m, r=16, amb=.28, hi=.55, p=16, deep=1.0, tone=None):
    """实心小东西：斜边受光加高光。"""
    s = amb + .58 * bevel(m, r, soft=1.6, deep=deep) + hi * shine(m, r, p, soft=1.6, deep=deep)
    return m, m * np.clip(s if tone is None else s * tone, 0, 1)
def fine(f=8, seed=0): return fbm(S, f, 5, seed)


@sp('GLOW')
def _(): return glow()
@sp('STREAK')
def _():
    w = .05 + .38 * ss(X, -1, .72); e = ss(X, -1, .4) * ss(-X, -1, -.70); return np.exp(-(Y / w * 1.6) ** 2) * e, np.exp(-(Y / w * 4) ** 2) * e
@sp('STAR')
def _():
    a = np.exp(-np.abs(X) * 22) * np.clip(1 - np.abs(Y), 0, 1) ** 2 + np.exp(-np.abs(Y) * 22) * np.clip(1 - np.abs(X), 0, 1) ** 2; q, w = (X + Y) * .7071, (X - Y) * .7071; b = (np.exp(-np.abs(q) * 34) * np.clip(1 - np.abs(w) * 1.9, 0, 1) ** 2 + np.exp(-np.abs(w) * 34) * np.clip(1 - np.abs(q) * 1.9, 0, 1) ** 2) * .6; return np.clip(a + b + GG ** 4 * .8, 0, 1), np.clip((a + b) * .75 + GG ** 8, 0, 1)
@sp('RING')
def _(): n = fine(5, 2); return np.exp(-((R - .82) / .070) ** 2) * (.65 + .7 * n), np.exp(-((R - .84) / .022) ** 2)
@sp('SPIKE')
def _():
    r = np.random.default_rng(3); q = np.zeros((S, S))
    for i in range(17):
        a = (i + .7 * r.random()) / 17 * TAU; l = .34 + .64 * r.random(); dx, dy = sin(a), -cos(a); u = (X * dx + Y * dy) / l; w = np.abs(-X * dy + Y * dx); k = np.clip(u, 0, 1); q = np.maximum(q, (u > 0) * (u < 1) * ss(.075 * (1 - k) + .005 - w, 0, .03) * (1 - k) ** .5)
    return np.clip(q * 1.2 + GG ** 3.2 * 1.3, 0, 1), np.clip(q ** 2 + GG ** 5 * 1.6, 0, 1)
@sp('CUT')
def _(): w = .10 * np.clip(1 - X * X, 0, 1) + .002; return np.exp(-(Y / w) ** 2) * ss(1 - np.abs(X), 0, .3), np.exp(-(Y / (w * .42)) ** 2) * ss(1 - np.abs(X), 0, .5)
@sp('HALO')
def _(): n = fine(4, 5); r = np.exp(-(np.clip(R - .62, -1, 1) / np.where(R < .62, .34, .13)) ** 2) * ss(1 - R, 0, .12); return r * (.55 + .75 * n), r ** 4 * .8
@sp('FLARE')
def _(): a = np.exp(-np.abs(Y) * 40) * np.clip(1 - np.abs(X), 0, 1) ** 1.4; return np.clip(a + GG ** 5 * .9 + np.exp(-np.abs(Y) * 9) * np.clip(1 - np.abs(X), 0, 1) ** 3 * .35, 0, 1), np.clip(a * .8 + GG ** 10 * 1.5, 0, 1)
@sp('FLAME')
def _():
    y = np.clip((.94 - Y) / 1.86, 0, 1); wb = (fbm(S, 3, 4, 7) - .5) * 1.0 * y; w = .72 * np.clip(np.sin(3.1415 * y ** .52), 0, 1) ** .85; x = np.abs(X + wb); return ss(w - x, 0, .30) * (y > .001), ss(w * .8 - x, 0, .45) * ss(1.0 - y, .05, .85)
@sp('SMOKE')
def _(): n = fbm(S, 2.6, 5, 9); d = GG + (n - .5) * 1.0; c = ss(d, .06, .62) * ss(1 - R, 0, .22); g = np.roll(n, (18, 22), (0, 1)); return c, c * np.clip(.50 + (n - g) * 2.4 - Y * .22 - X * .10, 0, 1)
@sp('DUST')
def _():
    p = full(); r = np.random.default_rng(4)
    for i in range(70): a = r.uniform(0, TAU); d = r.random() ** .7 * .92; p.dot(sin(a) * d, -cos(a) * d, r.random() ** 2.4 * .050 + .010, r.uniform(.4, 1) * (1 - d * .5))
    m = p.get(); return np.clip(np.maximum(m, G(m, 7) * .8), 0, 1), m
@sp('WISP')
def _():
    p = full()
    for i in range(3):
        for o, w in ((0, .070), (.30, .035), (.55, .018)): a = i / 3 * TAU + o; P = [(sin(a + k * 2.2) * (.18 + .74 * k), -cos(a + k * 2.2) * (.18 + .74 * k)) for k in np.linspace(0, 1, 50)]; p.path(ribbon(P, lambda k: w * sin(k * 3.1415) ** .8 + .002), .9)
    m = G(p.get(), 2.5); return np.clip(np.maximum(m, G(m, 14) * .8), 0, 1), np.clip(m ** 2, 0, 1)
@sp('DROP')
def _(): m = ss(.80 - R, 0, .03); h = np.sqrt(np.clip(1 - (R / .80) ** 2, 0, 1)); sp_ = np.exp(-((X + .26) ** 2 + (Y + .30) ** 2) / .022); r = np.exp(-((X - .20) ** 2 + (Y - .34) ** 2) / .09) * .30; return m, m * np.clip(.16 + .34 * (1 - h) + sp_ + r, 0, 1)
@sp('TEAR')
def _(): p = full(); p.path(loop([(-.92, 0), (-.30, -.10), (.28, -.30), (.68, -.24), (.86, 0), (.68, .24), (.28, .30), (-.30, .10)], 14)); return gem(p.get(), 52, .18, .95, 26, .8)
@sp('SPLAT')
def _():
    p = full(); r = np.random.default_rng(8); e = [.44 + .10 * sin(i * 1.7) + (r.random() ** 2 * .44 if i % 2 == 0 else 0) for i in range(22)]; p.path(loop([(sin(i / 22 * TAU) * e[i], -cos(i / 22 * TAU) * e[i]) for i in range(22)], 8))
    for i in range(16): a = r.uniform(0, TAU); d = r.uniform(.62, .92); p.dot(sin(a) * d, -cos(a) * d, r.random() ** 2 * .070 + .014)
    return gem(p.get(), 46, .16, .9, 22, .7)
@sp('BUBBLE')
def _(): r = np.exp(-((R - .78) / .06) ** 2); return np.clip(r + ss(.80 - R, 0, .02) * .22 + np.exp(-((X + .32) ** 2 + (Y + .36) ** 2) / .015), 0, 1), np.clip(r * .55 + np.exp(-((X + .32) ** 2 + (Y + .36) ** 2) / .012) + np.exp(-((X - .36) ** 2 + (Y - .40) ** 2) / .03) * .4, 0, 1)


def stone(seed, n, squash=1.0, r0=.80):
    """有棱有面的碎块。"""
    r = np.random.default_rng(seed); P = [(sin(a) * k, -cos(a) * k * squash) for a, k in sorted((i / n * TAU + r.normal(0, .13), r0 * r.uniform(.78, 1.05)) for i in range(n))]; p = full(); p.path(P); m = p.get(); c = (r.normal(-.10, .05), r.normal(-.14, .05)); s = np.zeros((S, S), np.float32); L = np.array([-.55, -.70])
    for i in range(n):
        a, b = P[i], P[(i + 1) % n]; q = full(); q.path([a, b, c]); nx, ny = b[1] - a[1], a[0] - b[0]; l = math.hypot(nx, ny) + 1e-6; nx, ny = nx / l, ny / l
        if nx * (a[0] + b[0]) + ny * (a[1] + b[1]) < 0: nx, ny = -nx, -ny
        s = np.maximum(s, q.get() * np.clip(.44 + .42 * (nx * L[0] + ny * L[1]) + r.normal(0, .05), .08, 1))
    return m, m * np.clip(s * (.78 + .44 * fine(10, seed)) + .22 * (1 - np.clip(edt(m > .5) / 7, 0, 1)) * (Y < 0), 0, 1)
@sp('ROCK')
def _(): return stone(3, 8, .86)
@sp('CHIP')
def _(): return stone(11, 5, .62, .90)
@sp('BRICK')
def _():
    p = full(); p.path([(-.86, -.30), (-.60, -.52), (.52, -.50), (.88, -.18), (.80, .44), (.28, .52), (.10, .40), (-.30, .54), (-.82, .42)]); m = p.get(); top = ss(-.10 - Y, 0, .03); return m, m * np.clip((.30 + .42 * top) * (.7 + .6 * fine(14, 6)) + .25 * bevel(m, 12) * (Y < 0), 0, 1)
@sp('SHARD')
def _():
    """一片碎瓷：弧面，外釉亮，断口露胎。"""
    p = full(); p.path([(-.82, -.38), (-.36, -.68), (.20, -.74), (.72, -.46), (.86, -.10), (.48, .16), (.30, .62), (-.06, .30), (-.44, .56), (-.62, .10)]); m = p.get(); d = edt(m > .5); lip = 1 - np.clip(d / 20, 0, 1); cur = np.clip(.42 - .55 * (Y + .3 * X), 0, 1); q = full()
    for k in (-.52, -.40): q.path(curve([(-.9, k + .30), (-.2, k), (.4, k), (.95, k + .34)], 10), w=.045)
    return m, m * np.clip(.18 + .55 * cur + .35 * lip * (Y > -.1) - .28 * q.get() + np.exp(-((X + .10) ** 2 / .10 + (Y + .42) ** 2 / .012)) * .8, 0, 1)
@sp('ICE')
def _():
    p = full(); p.path([(0, -.96), (.30, -.42), (.24, .56), (0, .94), (-.26, .50), (-.32, -.36)]); m = p.get(); s = np.zeros((S, S), np.float32)
    for P, v in (([(0, -.96), (.30, -.42), (.24, .56), (0, .94), (.06, -.10)], .42), ([(0, -.96), (.06, -.10), (0, .94), (-.26, .50), (-.32, -.36)], .74), ([(0, -.96), (.06, -.10), (-.13, -.20), (-.32, -.36)], 1.0), ([(.06, -.10), (.24, .56), (0, .94)], .24)): q = full(); q.path(P); g = q.get(); s = np.where(g > .5, v, s)
    e = 1 - np.clip(edt(m > .5) / 9, 0, 1); return m * .92, m * np.clip(G(s, 1) * .85 + e * .5, 0, 1)
@sp('SNOW')
def _():
    p = full()
    for i in range(6):
        with p.turn(i / 6 * TAU):
            p.line(0, 0, 0, -.88, .060)
            for y, l in ((-.36, .22), (-.60, .20)): [p.line(0, y, s * l * .87, y - l * .5, .045) for s in (-1, 1)]
    m = p.get(); return np.maximum(m, G(m, 12) * .7), m
@sp('IRON')
def _(): m, s = stone(21, 7, .74, .84); d = edt(m > .5); hot = 1 - np.clip(d / 44, 0, 1); cr = 1 - ss(cells(S, 30, 5)[0], 2, 10); return m, m * np.clip(s * .30 + np.maximum(hot ** 1.6, cr * .85), 0, 1)
@sp('SPLINT')
def _(): p = full(); p.path([(-.92, .04), (-.60, -.12), (.30, -.16), (.94, -.02), (.62, .07), (.70, .15), (-.40, .17)]); m = p.get(); return m, m * np.clip(.30 + .5 * fbm(S, 5, 4, 3) + .35 * ss(-Y, -.02, .12), 0, 1)
@sp('FLAKE')
def _(): p = full(); p.path([(-.66, -.50), (.46, -.72), (.72, .42), (-.42, .70)]); m = p.get(); f = (X * .7 + Y * .25) > 0; return m, m * np.clip(.42 + .46 * f + .10 * fine(12, 2), 0, 1)
@sp('CURL')
def _():
    """剪下来的一条纸，卷着。"""
    p = full(); P = [(-.88 + 1.76 * k, .42 * sin(k * 7.2) * (1 - k * .35)) for k in np.linspace(0, 1, 80)]; p.path(ribbon(P, lambda k: .155 - .05 * k)); m = p.get(); s = .5 + .5 * np.cos((X + .88) / 1.76 * 7.2); return m, m * np.clip(.25 + .68 * s, 0, 1)
@sp('CRANE')
def _():
    p = full(); T = [([(0, .16), (-.96, -.46), (-.34, .16)], .95), ([(0, .16), (.96, -.46), (.34, .16)], .62), ([(-.34, .16), (.34, .16), (0, .62)], .46), ([(-.05, .20), (.05, .20), (.02, -.72), (-.02, -.72)], .82), ([(.02, -.72), (-.02, -.72), (-.17, -.52)], .55), ([(-.06, .42), (.06, .42), (0, .94)], .72)]; s = np.zeros((S, S), np.float32)
    for P, v in T: p.path(P); q = full(); q.path(P); s = np.where(q.get() > .5, v, s)
    m = p.get(); return m, m * G(s, .8)
@sp('MOON')
def _(): p = full(); p.dot(0, 0, .86); p.dot(.34, -.24, .70, cut=True); m = p.get(); return np.maximum(m, G(m, 14) * .55), m * np.clip(.45 + .55 * bevel(m, 14), 0, 1)
@sp('PETAL')
def _(): y = np.clip((.95 - Y) / 1.9, 0, 1); w = .62 * np.clip(np.sin(3.1415 * y ** .75), 0, 1) ** .8; return ss(w - np.abs(X), 0, .05), np.clip(.40 + .45 * y + .10 * np.sin(X * 22 + Y * 4) * (1 - y), 0, 1) * ss(w - np.abs(X), 0, .05)
@sp('PEONY')
def _():
    p = full(); p.path(loop([(0, .92), (.40, .50), (.74, -.10), (.66, -.58), (.30, -.72), (.12, -.60), (0, -.76), (-.16, -.62), (-.36, -.74), (-.70, -.52), (-.72, -.06), (-.38, .52)], 10)); m = p.get(); a = np.arctan2(X, .95 - Y); return m, m * np.clip(.34 + .30 * np.sin(a * 38) ** 2 * (.4 + R) + .34 * np.clip(-Y * .8 + .3, 0, 1), 0, 1)
@sp('LEAF')
def _(): y = np.clip((.95 - Y) / 1.9, 0, 1); w = .38 * np.sin(3.1415 * y); m = ss(w - np.abs(X), 0, .05); return m, m * np.clip(.52 + .28 * y - .32 * ss(.05 - np.abs(X), 0, .05) + .14 * (X > 0), 0, 1)
@sp('FEATHER')
def _():
    y = (.92 - Y) / 1.84; w = .27 * np.clip(np.sin(3.1415 * np.clip(y, 0, 1) ** .8), 0, 1) ** .7; x = X - .16 * np.sin(y * 2.4); m = ss(w - np.abs(x), 0, .03) * (y > .08); bar = .5 + .5 * np.sin((y * 40 - np.abs(x) * 30)); q = ss(.018 - np.abs(x), 0, .012) * (y > 0) * (y < .95); return np.maximum(m * (.72 + .28 * bar), q), np.clip(m * (.45 + .4 * bar) + q * .5, 0, 1)
@sp('BLOOM')
def _():
    p = full(); 
    for i in range(5):
        with p.turn(i / 5 * TAU): p.path(loop([(0, -.04), (.30, -.34), (.36, -.72), (.14, -.90), (0, -.78), (-.14, -.90), (-.36, -.72), (-.30, -.34)], 8))
    m = p.get(); q = full(); q.dot(0, 0, .13)
    for i in range(10): a = i / 10 * TAU; q.dot(sin(a) * .28, -cos(a) * .28, .032); q.line(0, 0, sin(a) * .28, -cos(a) * .28, .014)
    s = q.get(); g = full()
    for i in range(5):
        with g.turn((i + .5) / 5 * TAU): g.line(0, -.12, 0, -.80, .035)
    return m, m * np.clip(.30 + .46 * R - .22 * g.get() + s * .9, 0, 1)
@sp('FLOWER')
def _():
    p = full(); s = np.zeros((S, S), np.float32)
    for n, k, o, v in ((7, 1, 0, .42), (7, .70, .5, .62), (5, .42, 0, .85)):
        for i in range(n):
            q = full()
            with q.turn((i + o) / n * TAU): q.path(loop([(0, 0), (.30 * k, -.42 * k), (.28 * k, -.82 * k), (0, -.94 * k), (-.28 * k, -.82 * k), (-.30 * k, -.42 * k)], 8))
            g = q.get(); a = np.arctan2(X, -Y) * 40; s = np.where(g > .5, v + .16 * np.sin(a) - .35 * (1 - np.clip(edt(g > .5) / 9, 0, 1)), s); p.a[..., 0] = np.maximum(p.a[..., 0], (g * 255).astype(np.uint8))
    m = p.a[..., 0] / 255.; return m, m * np.clip(s + np.exp(-(R / .12) ** 2) * .5, 0, 1)
@sp('MOTH')
def _():
    p = full(); s = np.zeros((S, S), np.float32)
    for P, v in (([(.03, -.10), (.30, -.70), (.82, -.84), (.92, -.44), (.60, -.02), (.04, .06)], .8), ([(.04, .02), (.58, .06), (.70, .42), (.44, .80), (.18, .56), (.03, .22)], .55)):
        for k in (-1, 1): q = full(); q.path(loop([(k * a, b) for a, b in P], 8)); g = q.get(); p.a[..., 0] = np.maximum(p.a[..., 0], (g * 255).astype(np.uint8)); s = np.where(g > .5, v * (.72 + .28 * np.sin(np.arctan2(X, Y + .05) * 34)) * (.55 + .45 * np.clip(edt(g > .5) / 16, 0, 1)), s)
    b = full(); b.path(loop([(0, -.40), (.05, -.10), (.04, .42), (0, .56), (-.04, .42), (-.05, -.10)], 8)); [b.path(curve([(0, -.38), (k * .10, -.66), (k * .24, -.80)], 8), w=.024) for k in (-1, 1)]; g = b.get(); m = np.maximum(p.a[..., 0] / 255., g); return m, np.where(g > .4, .95, m * s)
@sp('LOOP')
def _():
    p = full(); P = [(-.92 + 1.84 * k + .34 * sin(k * TAU * 2.0) * (1 - abs(2 * k - 1)), .44 * cos(k * TAU * 2.0) * (.5 + .5 * sin(k * 3.1415))) for k in np.linspace(0, 1, 140)]; p.path(ribbon(P, lambda k: .040 * sin(max(k, .02) * 3.12) ** .5 + .004)); m = p.get(); return np.maximum(m, G(m, 9) * .7), m * np.clip(.45 + .55 * np.clip(edt(m > .5) / 8, 0, 1), 0, 1)
@sp('CROSS')
def _():
    p = full()
    for a in (.785, -.785):
        with p.turn(a): p.path(loop([(0, -.94), (.15, -.72), (.19, 0), (.15, .72), (0, .94), (-.15, .72), (-.19, 0), (-.15, -.72)], 8), cut=True); p.path(loop([(0, -.92), (.12, -.70), (.155, 0), (.12, .70), (0, .92), (-.12, .70), (-.155, 0), (-.12, -.70)], 8)); [p.line(-.14, -.72 + i * .10, .14, -.76 + i * .10, .020, cut=True) for i in range(15)]
    m = p.get(); return np.maximum(m, G(m, 12) * .55), m * .92
@sp('KNOT')
def _():
    p = full(); p.path([(0, -.62), (.56, -.06), (0, .50), (-.56, -.06)]); 
    for i in range(4): p.line(-.42 + i * .14, .08 + i * .14 - .0, .0 + i * .14, -.34 + i * .14, .030, cut=True); p.line(.42 - i * .14, .08 + i * .14, .0 - i * .14, -.34 + i * .14, .030, cut=True)
    for x, y in ((0, -.72), (.66, -.06), (-.66, -.06)): p.ring(.10, .055, x=x, y=y)
    for k in (-.09, -.03, .03, .09): p.line(k * .6, .50, k, .94, .030)
    return gem(p.get(), 9, .40, .4)
@sp('RIBBON')
def _():
    p = full(); P = [(-.92 + 1.84 * k, .30 * sin(k * 6.0 + .6)) for k in np.linspace(0, 1, 80)]; p.path(ribbon(P, lambda k: .17 * (1 - k * .55))); p.path([(.72, -.02), (1.0, .02), (1.0, .4), (.80, .22)], cut=True); m = p.get(); s = .5 + .5 * np.sin((X + .92) / 1.84 * 6.0 + 2.3); return m, m * np.clip(.28 + .62 * s, 0, 1)
@sp('KITE')
def _():
    p = full(); B = [(0, -.72), (.12, -.46), (.13, -.22), (.42, -.40), (.92, -.16), (.98, .10), (.66, .02), (.36, .12), (.15, .12), (.13, .34), (.34, .88), (.10, .60), (0, .46)]; p.path(B + [(-x, y) for x, y in B[-2:0:-1]]); m = p.get(); q = full()
    for s in (-1, 1): q.path(curve([(s * .22, -.18), (s * .54, -.24), (s * .82, -.04), (s * .50, -.02), (s * .24, .04), (s * .22, -.18)], 8)); q.dot(s * .055, -.52, .034)
    q.path([(0, -.34), (.07, -.10), (0, .32), (-.07, -.10)]); return m, m * np.clip(.42 + .30 * bevel(m, 10) + .45 * q.get() * np.where(np.abs(X) > .15, 1, .6), 0, 1)
@sp('SEAL')
def _():
    p = full(); p.path([(-.84, -.80), (.80, -.84), (.86, .82), (-.82, .85)]); p.path([(-.70, -.67), (.68, -.70), (.72, .69), (-.69, .71)], w=.050, close=True, cut=True); p.path(curve([(-.50, .10), (-.22, -.40), (-.02, -.10), (.22, -.48), (.52, .10)], 8), w=.13, cut=True); p.path(curve([(-.54, .34), (-.20, .24), (.16, .40), (.52, .30)], 8), w=.095, cut=True); p.path(curve([(-.54, .58), (-.16, .48), (.20, .62), (.52, .52)], 8), w=.080, cut=True); m = p.get() * ss(fbm(S, 12, 4, 2), .10, .20); return m, m * np.clip(.42 + .55 * fbm(S, 5, 4, 7), 0, 1)
@sp('LANTERN')
def _():
    p = full(); p.path(loop([(0, -.58), (.44, -.48), (.62, 0), (.44, .46), (0, .56), (-.44, .46), (-.62, 0), (-.44, -.48)], 10)); m = p.get(); q = full(); [q.path(curve([(k * .5, -.56), (k, 0), (k * .5, .54)], 10), w=.030) for k in (-.42, -.21, 0, .21, .42)]; t = full(); t.path([(-.24, -.70), (.24, -.70), (.24, -.54), (-.24, -.54)]); t.path([(-.24, .52), (.24, .52), (.20, .64), (-.20, .64)]); t.line(0, -.72, 0, -.94, .030); [t.line(k, .64, k * 1.3, .94, .030) for k in (-.10, 0, .10)]; g = t.get(); c = np.maximum(np.maximum(m, g), np.exp(-(R / .62) ** 2 * 1.0) * .55 * ss(1 - R, 0, .3)); return c, np.clip(np.where(g > .5, .24, m * (.55 + .55 * np.exp(-((X / .42) ** 2 + ((Y - .08) / .40) ** 2)) - .20 * q.get()) + (1 - m) * c * .4), 0, 1)
@sp('GOURD')
def _(): p = full(); p.path(loop([(0, -.80), (.10, -.72), (.09, -.60), (.28, -.42), (.24, -.16), (.13, -.04), (.42, .26), (.42, .62), (.20, .86), (-.20, .86), (-.42, .62), (-.42, .26), (-.13, -.04), (-.24, -.16), (-.28, -.42), (-.09, -.60), (-.10, -.72)], 8)); m = p.get(); q = full(); q.path([(-.18, -.05), (.18, -.05)], w=.075); q.path(curve([(0, -.05), (.30, .10), (.40, .34)], 8), w=.040); g = q.get(); c, s = gem(m, 60, .25, .85, 24, .8); return np.maximum(c, g), np.where(g > .5, .92, s)
@sp('PAPER')
def _():
    """炮仗炸开的红纸屑，卷成半个筒。"""
    p = full(); p.path([(-.70, -.34), (.62, -.50), (.78, .26), (.40, .50), (.20, .34), (-.10, .56), (-.62, .40)]); m = p.get(); return m, m * np.clip(.24 + .66 * np.exp(-((Y - .05 * X + .12) / .24) ** 2) + .10 * fine(12, 4), 0, 1)
@sp('CLOUD')
def _():
    p = full(); p.path(loop([(-.92, .36), (-.80, .02), (-.50, -.02), (-.40, -.36), (-.02, -.50), (.30, -.30), (.46, -.04), (.80, .02), (.92, .34), (.50, .44), (-.50, .46)], 10)); m = p.get(); q = full()
    for x, y, r0, s in ((-.52, .20, .20, 1), (.06, -.04, .27, 1), (.56, .20, .17, -1)): P = [(x + s * sin(k * 7.5) * r0 * (1 - k * .8), y - cos(k * 7.5) * r0 * (1 - k * .8)) for k in np.linspace(0, 1, 60)]; q.path(P, w=.045)
    return m, m * np.clip(.35 + .35 * bevel(m, 30, soft=3) + .55 * q.get(), 0, 1)
@sp('BURST')
def _():
    p = full(); r = np.random.default_rng(6)
    for i in range(34):
        a = i / 34 * TAU + r.normal(0, .03); l = .92 if i % 2 == 0 else .66
        for j in range(9): k = .22 + (l - .22) * j / 8; p.dot(sin(a) * k, -cos(a) * k, .008 + .020 * (j / 8) ** 1.5, .45 + .55 * j / 8)
        p.dot(sin(a) * l, -cos(a) * l, .036)
    m = p.get(); return np.clip(np.maximum(m, G(m, 7) * .9) + GG ** 5 * .8, 0, 1), np.clip(m + GG ** 8, 0, 1)
@sp('BELL')
def _(): p = full(); p.path(loop([(0, -.70), (.22, -.62), (.36, -.30), (.42, .20), (.64, .56), (0, .64), (-.64, .56), (-.42, .20), (-.36, -.30), (-.22, -.62)], 10)); p.ring(.10, .06, x=0, y=-.80); p.dot(0, .74, .12); q = full(); q.path(curve([(-.42, .18), (0, .26), (.42, .18)], 8), w=.045); q.path(curve([(-.36, -.26), (0, -.18), (.36, -.26)], 8), w=.035); c, s = gem(p.get(), 40, .24, .85, 20, .8); return c, np.clip(s - q.get() * .30, 0, 1)
@sp('COIN')
def _(): p = full(); p.dot(0, 0, .84); p.path([(-.22, -.22), (.22, -.22), (.22, .22), (-.22, .22)], cut=True); m = p.get(); return m, m * np.clip(.35 + .5 * bevel(m, 20, soft=2) + .4 * np.exp(-((R - .62) / .03) ** 2), 0, 1)


def dab(seed, bend):
    r = np.random.default_rng(seed); n = 60; y = Y - bend * (X ** 2 - .4); li = np.clip(((y + .5) * n).astype(int), 0, n - 1); ink = G(r.random(n), 1.1); ink = (ink - ink.min()) / np.ptp(ink); st = -.86 + .16 * r.random(n); en = .62 + .34 * r.random(n); al = fbm(S, 5, 4, seed, aniso=(3, .5)); w = .40 * (1 - .45 * ss(X, -.2, 1)) + (fbm(S, 3, 4, seed + 1) - .5) * .20; m = ss(w - np.abs(y), 0, .05) * ss(X - st[li], 0, .03) * ss(en[li] - X, 0, .03) * np.clip(ss(ink[li] + .6 * al - 1.25 * ss(X, -.5, 1), -.25, .05), 0, 1); return m, m * np.clip(.15 + .55 * fbm(S, 5, 4, seed + 2), 0, 1)
@sp('DAB')
def _(): return dab(3, .0)
@sp('DAB2')
def _(): return dab(8, .55)
@sp('CLAW')
def _():
    p = full(); 
    for o, k in ((-.34, .8), (0, 1), (.34, .8)): P = [(o + .34 * (t - .5) + .12 * sin(t * 3), -.86 * k + 1.72 * k * t) for t in np.linspace(0, 1, 40)]; p.path(ribbon(P, lambda t: .075 * sin(t * 3.1415) ** .8 + .003))
    m = p.get(); return np.maximum(m, G(m, 10) * .8), m * np.clip(edt(m > .5) / 14, 0, 1)
@sp('XCUT')
def _():
    p = full(); r = 1
    for a, k in ((.72, 1), (-.86, .86), (.10, .60)):
        with p.turn(a): p.path(ribbon([(0, -.95 * k + 1.9 * k * t) for t in np.linspace(0, 1, 40)], lambda t: .070 * k * (1 - abs(2 * t - 1) ** 2) + .002))
    m = p.get(); return np.clip(np.maximum(m, G(m, 11) * .85) + GG ** 4 * .5, 0, 1), np.clip(m * np.clip(edt(m > .5) / 12, .3, 1) + GG ** 7, 0, 1)
@sp('SPARK')
def _():
    p = full(); r = np.random.default_rng(12)
    for i in range(9):
        a = i / 9 * TAU + r.normal(0, .15); l = r.uniform(.55, .95); P = [(0, 0)]
        for j in range(1, 7): k = j / 6 * l; b = a + r.normal(0, .20); P.append((sin(b) * k, -cos(b) * k))
        p.path(ribbon(P, lambda k: .030 * (1 - k) + .004))
    m = p.get(); return np.clip(np.maximum(m, G(m, 9) * .9) + GG ** 5, 0, 1), np.clip(m + GG ** 9, 0, 1)
@sp('LINES')
def _():
    p = full(); r = np.random.default_rng(13)
    for i in range(44): a = i / 44 * TAU + r.normal(0, .04); d0 = r.uniform(.42, .62); d1 = r.uniform(.76, .98); w = r.uniform(.006, .020); p.path([(sin(a) * d0, -cos(a) * d0), (sin(a + w) * d1, -cos(a + w) * d1), (sin(a - w) * d1, -cos(a - w) * d1)], r.uniform(.5, 1))
    m = p.get(); return np.maximum(m, G(m, 6) * .6), m
@sp('STAMP')
def _(): q = np.maximum(np.abs(X), np.abs(Y)); n = fbm(S, 5, 4, 3); lip = np.exp(-((q - .70 - (n - .5) * .08) / .065) ** 2); p = full(); p.path([(0, -.50), (.12, -.12), (.50, 0), (.12, .12), (0, .50), (-.12, .12), (-.50, 0), (-.12, -.12)]); s = p.get(); f = ss(.70 - q, 0, .03) * .35; return np.clip(lip + s + f + G(s + lip, 14) * .4, 0, 1), np.clip(lip * .9 + s, 0, 1)
@sp('GEAR')
def _(): e = .74 + .12 * np.sign(np.cos(A * 12)); m = ss(e - R, 0, .02) * ss(R - .30, 0, .02); return m, m * np.clip(.3 + .6 * bevel(m, 14), 0, 1)
@sp('CLOD')
def _():
    n = fbm(S, 3, 4, 14); m = ss(.72 + (n - .5) * .55 - R, 0, .03); return gem(m, 60, .16, .8, 20, .8, .75 + .5 * fbm(S, 9, 4, 3))
@sp('DROPS')
def _():
    p = full(); [p.dot(x, y, k) for x, y, k in ((-.50, -.40, .24), (.30, -.56, .15), (.46, .20, .28), (-.16, .22, .13), (-.52, .56, .17), (.12, .70, .10), (.74, -.30, .08), (-.80, .10, .07))]; return gem(p.get(), 40, .16, 1.0, 26, .9)
@sp('EMBER')
def _(): n = fbm(S, 5, 4, 15); m = ss(.46 + (n - .5) * .5 - R, 0, .12); return np.clip(m + GG ** 3 * .7, 0, 1), np.clip(m * (.5 + n), 0, 1)
@sp('SOOT')
def _(): n = fbm(S, 5, 5, 16); m = ss(GG + (n - .5) * 1.3 - .30, 0, .10); return m, m * .3
@sp('SHAFT')
def _(): y = (1 - Y) / 2; w = .20 + .55 * (1 - y); return np.clip(1 - np.abs(X) / w, 0, 1) ** 1.2 * ss(y, 0, .12) * ss(1 - y, 0, .5), np.exp(-(X / .10) ** 2) * ss(y, 0, .1) * ss(1 - y, 0, .6)
@sp('HEX')
def _(): q = np.maximum(np.abs(X) * .866 + np.abs(Y) * .5, np.abs(Y)); e = np.exp(-((q - .74) / .05) ** 2); return np.clip(e + ss(.76 - q, 0, .02) * .30, 0, 1), np.clip(e + ss(.76 - q, 0, .02) * .15, 0, 1)
@sp('CHEV')
def _():
    p = full(); [p.path([(-.9 + o, -.62 * k), (-.28 + o, 0), (-.9 + o, .62 * k), (-.62 + o, .62 * k), (.10 + o, 0), (-.62 + o, -.62 * k)], v) for o, k, v in ((.0, .8, .45), (.42, .9, .7), (.84, 1, 1))]; m = p.get(); return np.maximum(m, G(m, 10) * .6), m
@sp('NOISE')
def _(): n = fbm(S, 5, 5, 17); return ss(1 - R, 0, .4) * n, n * .5


if __name__ == '__main__':
    t0 = time.time(); O = []; er = fbm(S, 6, 5, 99); keep = ss(1 - np.maximum(np.abs(X), np.abs(Y)), 0, .05)
    for k in range(64): c, s = SP[k](); O.append(small(np.stack([np.clip(c, 0, 1) * keep, np.clip(s, 0, 1) * keep, er], -1).astype(np.float32), 128))
    np.save(sys.argv[1], np.array(O)); print('sprites', len(O), round(time.time() - t0, 1), '秒')
