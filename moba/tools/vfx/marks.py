"""地面图案：每位英雄一个自己的脚下图案，再加裂纹、墨迹、霜花、焦痕、印章这些专用的。全部现画，没有用现成素材。
用法：python marks.py 输出.npy [只画哪几个]    输出 [编号] = [边长, 边长, 3]：覆盖、明暗、显现的先后（0 先 1 后）
"""
import sys, time
from draw import *

S = 2048
X, Y, R, A = grid(S)
AN = (A / TAU) % 1.0
MARK = {}


def mark(k, n=512):
    def f(g): MARK[k] = (g, n); return g
    return f


def lines(m, order, halo=.42, hr=15, deep=1.0, base=.42, fat=4):
    """线稿：线条鼓起来、中间亮，外面带一圈淡淡的光。游戏里画得小，所以先把线整体加粗一点。"""
    m = np.maximum(m, np.clip(fat + 1 - edt(m < .5), 0, 1)); d = edt(m > .5); core = np.clip(d / 9, 0, 1) ** .8; h = G(m, hr); c = np.maximum(m, np.clip(h * 1.5, 0, 1) * halo); s = m * (base + (1 - base) * core) + (1 - m) * h * .30; return c, np.clip(s, 0, 1), order


def rad(): return np.clip(R, 0, 1)
def out(k=.72): return np.clip(k * R + (1 - k) * AN, 0, 1)


@mark(0)
def wheel():
    """陶垣：拉坯的转盘。外圈是窑砖，里面是手指在湿泥上留下的一圈圈指痕，中间一只罐子。"""
    p = Pad(S); r = np.random.default_rng(2); n = 26
    for i in range(n):
        a = i / n * TAU; w = TAU / n; p.sector(.885, .985, a + .012, a + w - .012, 1)
        if i % 2: p.sector(.915, .955, a + w * .25, a + w * .75, cut=True)
    p.ring(.855, .012).ring(.832, .005)
    q = Pad(S); t = np.linspace(0, 1, 2200); W = lambda k: (.006 + .017 * abs(sin(k * 61)) ** 1.5) * (.55 + .45 * sin(k * 3.1))
    sp = [(sin(k * TAU * 5.6) * (.33 + .47 * k), -cos(k * TAU * 5.6) * (.33 + .47 * k)) for k in t]; q.path(ribbon(sp, W)); sp = [(sin(k * TAU * 5.6 + 2.1) * (.33 + .47 * k), -cos(k * TAU * 5.6 + 2.1) * (.33 + .47 * k)) for k in t]; q.path(ribbon(sp, lambda k: .004 + .006 * abs(sin(k * 47 + 1))), .75)
    p.ring(.295, .011).ring(.272, .004)
    J = [(-.055, -.17), (.055, -.17), (.066, -.150), (.045, -.120), (.075, -.085), (.135, -.030), (.150, .035), (.120, .105), (.070, .155), (-.070, .155), (-.120, .105), (-.150, .035), (-.135, -.030), (-.075, -.085), (-.045, -.120), (-.066, -.150)]
    p.path(loop(J, 10)); 
    for y, w in ((-.060, .085), (-.030, .125), (.075, .125)): p.line(-w, y, w, y, .010, cut=True)
    for i in range(9): a = -.105 + i * .02625; p.path([(a, .005), (a + .013, .050), (a + .026, .005)], w=.007, cut=True)
    for i in range(12):  # 火苗朝里
        a = i / 12 * TAU
        with p.turn(a): p.path(curve([(-.030, -.835), (-.012, -.800), (-.020, -.765), (.004, -.725), (.016, -.775), (.030, -.835)], 10))
    m = np.maximum(p.get(), q.get()); return lines(m, out(.55), fat=1.5)


@mark(1)
def chime():
    """铃霜：从下往上看的钟口。莲瓣形的钟沿，一圈钟乳钉，中间长出六角霜枝，枝间是一道道声纹。"""
    p = Pad(S); p.ring(.972, .013)
    for i in range(16):
        a = (i + .5) / 16 * TAU; w = TAU / 32
        P = [(sin(a + w * k) * (.80 + .135 * cos(k * 1.5707) ** .55), -cos(a + w * k) * (.80 + .135 * cos(k * 1.5707) ** .55)) for k in np.linspace(-1, 1, 24)]; p.path(P, w=.012); P = [(sin(a + w * k * .72) * (.80 + .088 * cos(k * 1.5707) ** .6), -cos(a + w * k * .72) * (.80 + .088 * cos(k * 1.5707) ** .6)) for k in np.linspace(-1, 1, 20)]; p.path(P, w=.006, v=.9); p.dot(sin(a) * .835, -cos(a) * .835, .013)
    p.ring(.790, .008).ring(.655, .008)
    for i in range(18):
        a = i / 18 * TAU; x, y = sin(a) * .722, -cos(a) * .722; p.dot(x, y, .034); p.ring(.048, .005, x=x, y=y)
    for i in range(6):
        with p.turn(i / 6 * TAU):
            p.path([(-.010, -.06), (-.006, -.60), (0, -.635), (.006, -.60), (.010, -.06)])
            for y, l in ((-.17, .085), (-.27, .135), (-.38, .150), (-.48, .105), (-.555, .055)):
                for s in (-1, 1):
                    p.path([(0, y + .010), (s * l * .72, y - l * .52), (s * l * .80, y - l * .60), (0, y - .010)])
                    if l > .1: p.line(s * l * .40, y - l * .29, s * l * .40, y - l * .29 - .055, .008); p.line(s * l * .40, y - l * .29, s * (l * .40 + .055), y - l * .29 + .012, .008)
            p.path([(0, -.645), (.018, -.615), (0, -.585), (-.018, -.615)])
    for i in range(6):
        a = (i + .5) / 6 * TAU
        for r, w, k in ((.30, .10, .007), (.37, .17, .007), (.44, .21, .008), (.51, .23, .006), (.57, .24, .005)): p.arc(r, a - w, a + w, k)
    p.path([(sin(i / 6 * TAU + TAU / 12) * .085, -cos(i / 6 * TAU + TAU / 12) * .085) for i in range(6)], w=.010, close=True); p.dot(0, 0, .028); return lines(p.get(), rad())


@mark(2)
def forge():
    """铁昀：星图压在铁砧上。外圈是刻度，斜着两道星轨，三组星连成线，中间一块锤出坑的方铁。"""
    p = Pad(S); p.ring(.975, .010).ring(.905, .006); r = np.random.default_rng(5)
    for i in range(96): a = i / 96 * TAU; l = .055 if i % 8 == 0 else .032 if i % 4 == 0 else .018; p.line(sin(a) * .905, -cos(a) * .905, sin(a) * (.905 + l), -cos(a) * (.905 + l), .010 if i % 8 == 0 else .005)
    for i in range(12): a = (i + .5) / 12 * TAU; p.path([(sin(a) * .93, -cos(a) * .93), (sin(a + .018) * .948, -cos(a + .018) * .948), (sin(a) * .966, -cos(a) * .966), (sin(a - .018) * .948, -cos(a - .018) * .948)])
    for x, y, q in ((.13, -.09, .755), (-.15, .06, .735)): p.ring(q, .005, x=x, y=y)
    p.ring(.60, .005)
    def star(x, y, k):
        p.path([(x, y - k * 2.3), (x + k * .5, y - k * .5), (x + k * 2.3, y), (x + k * .5, y + k * .5), (x, y + k * 2.3), (x - k * .5, y + k * .5), (x - k * 2.3, y), (x - k * .5, y - k * .5)])
    C = [[(-.62, -.52, 9), (-.47, -.62, 13), (-.36, -.47, 9), (-.20, -.60, 16), (-.05, -.73, 11), (-.24, -.36, 8)], [(.40, -.62, 10), (.55, -.47, 15), (.46, -.27, 9), (.68, -.20, 12), (.80, -.02, 10), (.62, .06, 8)], [(-.72, .20, 12), (-.55, .33, 9), (-.60, .55, 15), (-.38, .62, 10), (-.22, .48, 8), (-.12, .75, 13)], [(.24, .42, 8), (.36, .60, 14), (.56, .50, 9), (.66, .33, 12), (.13, .70, 9)]]
    for c in C:
        for a, b in zip(c, c[1:]):
            d = math.hypot(b[0] - a[0], b[1] - a[1]); k = .045 / d; p.line(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, b[0] - (b[0] - a[0]) * k, b[1] - (b[1] - a[1]) * k, .006, .9)
        for x, y, k in c: star(x, y, k / 640)
    with p.turn(.785):
        p.path([(-.20, -.20), (.20, -.20), (.20, .20), (-.20, .20)]); p.path([(-.178, -.178), (.178, -.178), (.178, .178), (-.178, .178)], w=.010, close=True, cut=True)
        for i in range(26): x, y = r.uniform(-.15, .15, 2); p.dot(x, y, r.uniform(.012, .026), cut=True)
        p.path([(-.235, -.235), (.235, -.235), (.235, .235), (-.235, .235)], w=.009, close=True)
        for i in range(4):
            with p.turn(i * TAU / 4): p.path([(0, -.245), (.026, -.30), (0, -.40), (-.026, -.30)]); p.line(0, -.41, 0, -.50, .007)
    m = p.get(); return lines(m, np.clip(.25 * R + .75 * AN, 0, 1) * (R > .28) + (R <= .28) * R * .3)


@mark(3)
def whirl():
    """醉川：酒面打着旋。外圈是三层水浪，里面五股带泡沫的酒涡，中间一只葫芦。"""
    p = Pad(S); n = 22
    for i in range(n):
        a = (i + .5) / n * TAU; w = TAU / n
        with p.turn(a):
            x = sin(w / 2) * .86
            for k, t in ((1, .012), (.68, .008), (.36, .008)): p.path([(sin(q) * x * k, -.855 - .115 * k * cos(q) ** .8) for q in np.linspace(-1.5707, 1.5707, 24)], w=t)
    p.ring(.848, .009)
    for i in range(5):
        a0 = i / 5 * TAU
        for o, w0, v in ((0, .050, 1), (.42, .014, .85), (.66, .007, .8)):
            P = [(sin(a0 + o + k * 3.0) * (.17 + .62 * k ** .88), -cos(a0 + o + k * 3.0) * (.17 + .62 * k ** .88)) for k in np.linspace(0, 1, 160)]; p.path(ribbon(P, lambda k: w0 * sin(k ** .75 * 3.1415) ** .8 * (1 + .22 * sin(k * 46)) + .0015), v)
        r = np.random.default_rng(i)
        for j in range(15): k = r.uniform(.2, 1); q = a0 + k * 3.0 + r.uniform(.12, .40); d = .17 + .62 * k ** .88; t = r.uniform(.006, .021); p.ring(t, .006, x=sin(q) * d, y=-cos(q) * d) if t > .012 else p.dot(sin(q) * d, -cos(q) * d, t)
    p.dot(0, 0, .17, cut=True); p.ring(.165, .009)
    p.path(loop([(0, -.128), (.018, -.112), (.017, -.092), (.046, -.066), (.040, -.030), (.022, -.012), (.064, .030), (.066, .082), (.030, .116), (-.030, .116), (-.066, .082), (-.064, .030), (-.022, -.012), (-.040, -.030), (-.046, -.066), (-.017, -.092), (-.018, -.112)], 8)); p.path([(-.032, -.014), (.032, -.014)], w=.010, cut=True)
    return lines(p.get(), np.clip(.45 * R + .55 * ((AN * 1.0 + R * .55) % 1), 0, 1), fat=2)


@mark(4)
def papercut():
    """裁月：红纸剪的月亮窗花。整张纸，镂空出月牙、花瓣和锯齿边。"""
    p = Pad(S); n = 72; P = []
    for i in range(n * 2): a = i / (n * 2) * TAU; r = .985 if i % 2 else .935; P.append((sin(a) * r, -cos(a) * r))
    p.path(P); p.ring(.895, .012, cut=True)
    for i in range(36): a = (i + .5) / 36 * TAU; p.path([(sin(a - .035) * .872, -cos(a - .035) * .872), (sin(a) * .835, -cos(a) * .835), (sin(a + .035) * .872, -cos(a + .035) * .872)], cut=True)
    for i in range(8):
        with p.turn(i / 8 * TAU):  # 八弯月牙，每弯里托着一颗星
            q = Pad(S); q.c.save(); q.dot(0, -.655, .158); q.dot(0, -.705, .130, cut=True); q.c.restore(); moons = q.get() if i == 0 else moons
            p.path([(0, -.790), (.016, -.732), (.062, -.728), (.026, -.698), (.040, -.650), (0, -.678), (-.040, -.650), (-.026, -.698), (-.062, -.728), (-.016, -.732)], cut=True)
            p.path(loop([(0, -.465), (.050, -.425), (.034, -.345), (0, -.322), (-.034, -.345), (-.050, -.425)], 10), cut=True)
        with p.turn((i + .5) / 8 * TAU):
            p.path(loop([(0, -.820), (.050, -.745), (.066, -.640), (.034, -.540), (0, -.500), (-.034, -.540), (-.066, -.640), (-.050, -.745)], 10), cut=True); p.path(loop([(0, -.765), (.022, -.700), (.030, -.635), (0, -.555), (-.030, -.635), (-.022, -.700)], 10)); p.dot(0, -.640, .012, cut=True)
            for s in (-1, 1): p.path(curve([(s * .070, -.400), (s * .078, -.460), (s * .046, -.505), (s * .040, -.445), (s * .070, -.400)], 8), cut=True)
            p.dot(0, -.400, .020, cut=True)
    p.ring(.305, .014, cut=True); p.dot(0, 0, .262, cut=True); p.dot(0, 0, .215); p.dot(.070, -.060, .165, cut=True)
    for x, y, k in ((.075, -.075, .050), (.150, .010, .022), (.010, -.165, .018)): p.path([(x, y - k), (x + k * .28, y - k * .28), (x + k, y), (x + k * .28, y + k * .28), (x, y + k), (x - k * .28, y + k * .28), (x - k, y), (x - k * .28, y - k * .28)])
    from scipy.ndimage import rotate
    m = p.get()
    for i in range(8): m = m * (1 - rotate(moons, -45 * i, reshape=False, order=1).clip(0, 1))
    fold = 0.5 + 0.5 * np.sign(np.sin(AN * TAU * 8)) * .55; be = bevel(m, 7, soft=1.5); s = m * np.clip(.30 + .30 * be + .22 * fold + .12 * fbm(S, 40, 4, 3), 0, 1); h = G(m, 16); return np.maximum(m, h * .5), s, np.clip(.5 * R + .5 * ((AN * 8) % 1), 0, 1)


def stitch(p, P0, P1, w=.0062, v=1.0):
    """一针：两头细中间鼓。"""
    d = (P1[0] - P0[0], P1[1] - P0[1]); l = math.hypot(*d) + 1e-9; m = (-d[1] / l * w, d[0] / l * w); q = lambda k, s: (P0[0] + d[0] * k + m[0] * s, P0[1] + d[1] * k + m[1] * s); p.path([q(0, 0), q(.18, .8), q(.5, 1), q(.82, .8), q(1, 0), q(.82, -.8), q(.5, -1), q(.18, -.8)], v)


def satin(p, shape, base, tip, half, rows=3, gap=.0125, seed=0):
    """缎面绣：花瓣里一排排顺着花瓣长的针脚，长短错落。shape(k) 返回这个高度上花瓣的半宽。"""
    r = np.random.default_rng(seed); n = int(half * 2 / gap)
    for row in range(rows):
        for i in range(n + 1):
            x = -half + i * gap * (2 * half / (n * gap)); k0, k1 = row / rows, (row + 1) / rows; j = r.uniform(-.07, .07); a, b = k0 + (j if row else 0) + .012, k1 + j * (row < rows - 1) - .012
            while b > a and shape(b) < abs(x): b -= .01
            while a < b and shape(a) < abs(x): a += .01
            if b - a > .05: stitch(p, (x * (.55 + .45 * a), base + (tip - base) * a), (x * (.55 + .45 * b), base + (tip - base) * b), gap * .44, .62 + .38 * ((row + i) % 2) * .6 + .15 * r.random())


@mark(5)
def hoop():
    """绣离：绣绷上的一朵牡丹。花瓣是一针针缎面绣，外面一圈回针和十字绣。"""
    p = Pad(S); p.ring(.952, .050); p.ring(.952, .010, cut=True); p.ring(.918, .006)
    for i in range(64): a = i / 64 * TAU; stitch(p, (sin(a) * .880, -cos(a) * .880), (sin(a + .062) * .880, -cos(a + .062) * .880), .0085)
    for i in range(40):
        a = i / 40 * TAU; x, y = sin(a) * .812, -cos(a) * .812
        for s in (-1, 1): stitch(p, (x + sin(a + s * .785) * -.026, y - cos(a + s * .785) * -.026), (x + sin(a + s * .785) * .026, y - cos(a + s * .785) * .026), .0070)
    petal = lambda w: (lambda k: w * max(0, sin(3.1415 * min(1, max(0, .13 + .80 * k)))) ** .62 * (1 - .22 * max(0, k - .75) / .25))
    for n, b, t, w, o, rows in ((8, .30, .735, .215, .5, 4), (7, .17, .520, .180, .0, 3), (5, .06, .320, .135, .25, 2)):
        for i in range(n):
            with p.turn((i + o) / n * TAU):
                P = [(s * petal(w)(k) * (.55 + .45 * k), -(b + (t - b) * k)) for s, K in ((-1, np.linspace(0, 1, 20)), (1, np.linspace(1, 0, 20))) for k in K]; p.path(P, cut=True); satin(p, petal(w * .93), -b, -t, w * .93, rows, .0135, i); p.path(P, w=.0065, v=.95)
    for i in range(10): a = i / 10 * TAU; stitch(p, (0, 0), (sin(a) * .062, -cos(a) * .062), .006); p.dot(sin(a) * .070, -cos(a) * .070, .011)
    m = p.get(); h = G(m, 14); return np.maximum(m, h * .55), np.clip(m * (.35 + .62 * np.clip(m * 1.2 - .2, 0, 1)) + (1 - m) * h * .3, 0, 1), np.clip(.70 * R + .30 * ((AN * 8) % 1), 0, 1)


def brushring(r0, w, a0, a1, seed, n=150, dry=.5):
    """干笔一圈：几十根笔毛各自蘸了多少墨，越往后越枯，露出飞白。"""
    r = np.random.default_rng(seed); o = np.zeros((S, S), np.float32); t = ((A - a0) % TAU) / (a1 - a0); d = (R - r0) / w; nz = fbm(S, 5, 5, seed); lane = ((d + 1) / 2 * n); li = np.clip(lane.astype(int), 0, n - 1); ink = np.convolve(r.random(n + 8), np.ones(5) / 5, 'same')[4:n + 4]; ink = (ink - ink.min()) / (ink.max() - ink.min()); end = .78 + .25 * r.random(n); ang = fbm(S, 3, 6, seed + 9, aniso=(1, 1)); al = np.interp((t * 900 + li * 137) % 4096, np.arange(4096), G(r.random(4096), 7, mode='wrap')); al = (al - .5) * 6 + .5
    body = ss(1 - np.abs(d) + (nz - .5) * .30, 0, .10) * (t < 1); press = 1 - .30 * ss(t, .55, 1); body *= ss(press - np.abs(d), -.02, .10); gap = ss(ink[li] * 1.0 + .55 * al - dry * ss(t, .08, .95) * 1.55, -.18, .10); wet = np.exp(-t * 16); o = body * np.clip(gap + wet, 0, 1) * (t < end[li]); return o, t


@mark(6)
def inkring():
    """砚秋：一笔画成的墨圈，起笔饱、收笔枯，四周溅着墨点。"""
    a, t = brushring(.735, .165, 5.55, 5.55 + TAU * .985, 4, 170, .62); r = np.random.default_rng(8); p = Pad(S)
    for i in range(54): q = r.uniform(0, TAU); d = r.normal(.80, .16); k = r.random() ** 3 * .030 + .003; p.dot(sin(q) * d, -cos(q) * d, k)
    for i in range(16):
        q = r.uniform(4.9, 6.1); d = r.uniform(.60, .97); l = r.uniform(.03, .10); P = [(sin(q + k * l) * (d + k * l * .5), -cos(q + k * l) * (d + k * l * .5)) for k in np.linspace(0, 1, 12)]; p.path(ribbon(P, lambda k: .010 * (1 - k) ** 1.5 + .001))
    b, tt = brushring(.44, .055, 2.2, 2.2 + TAU * .80, 12, 60, .75); m = np.clip(np.maximum(np.maximum(a, p.get()), b * .8), 0, 1) * (R < .985); n = fbm(S, 9, 5, 6); s = m * np.clip(.18 + .55 * n + .25 * (1 - np.clip(G(m, 10), 0, 1)), 0, 1); return m, s, np.where(R > .56, t, np.clip(tt, 0, 1) * .9 + .1)


@mark(7)
def carousel():
    """灯夜：走马灯。一圈十二盏灯挂在绳上，中间一朵灯花放出光芒，月亮从缺到圆。"""
    p = Pad(S); p.ring(.965, .010).ring(.935, .004)
    for i in range(12):
        a = i / 12 * TAU
        with p.turn(a):
            p.path(loop([(0, -.900), (.060, -.880), (.088, -.815), (.076, -.745), (.040, -.712), (-.040, -.712), (-.076, -.745), (-.088, -.815), (-.060, -.880)], 8))
            for k in (-.055, 0, .055): p.path(curve([(k * .55, -.892), (k, -.810), (k * .6, -.718)], 10), w=.007, cut=True)
            p.path([(-.036, -.905), (.036, -.905), (.036, -.918), (-.036, -.918)]); p.path([(-.040, -.706), (.040, -.706), (.034, -.692), (-.034, -.692)])
            for k in (-.016, 0, .016): p.line(k, -.688, k * 1.3, -.640, .006)
        P = [(sin(a + k * TAU / 12) * (.925 - .055 * sin(k * 3.1415)), -cos(a + k * TAU / 12) * (.925 - .055 * sin(k * 3.1415))) for k in np.linspace(.22, .78, 16)]; p.path(P, w=.006)
        q = a + TAU / 24; p.dot(sin(q) * .795, -cos(q) * .795, .014)
    p.ring(.612, .007)
    for i in range(8):
        a = i / 8 * TAU; x, y = sin(a) * .540, -cos(a) * .540; f = i / 8
        if i == 4: p.dot(x, y, .040)
        else:
            p.dot(x, y, .040); k = (.080 * (f / .5)) if i < 4 else (.080 * ((1 - f) / .5)); s = 1 if i < 4 else -1; p.dot(x + s * max(k, .012), y, .040, cut=True) if i else p.ring(.036, .006, x=x, y=y)
            if i == 0: p.dot(x, y, .033, cut=True)
    for i in range(24):
        a = (i + .5) / 24 * TAU; r1 = .455 if i % 2 else .395
        with p.turn(a): p.path([(-.006, -.215), (-.017, -r1 + .03), (0, -r1), (.017, -r1 + .03), (.006, -.215)])
    for i in range(6):
        with p.turn(i / 6 * TAU): p.path(curve([(0, -.045), (-.050, -.110), (-.022, -.155), (0, -.200), (.026, -.150), (.050, -.105), (0, -.045)], 10)); p.path(curve([(0, -.080), (-.018, -.115), (0, -.150), (.018, -.115), (0, -.080)], 8), cut=True)
    p.dot(0, 0, .030); return lines(p.get(), np.clip(.35 * (1 - R) + .65 * AN, 0, 1), fat=1)


@mark(8)
def kites():
    """鸢飞：四只燕子风筝绕着风眼飞，飘带拖成弧，外圈是三段卷起来的风。"""
    p = Pad(S)
    for i in range(3):
        a = i / 3 * TAU
        for r, w0, l, o in ((.950, .016, 1.72, 0), (.905, .010, 1.45, .16), (.865, .006, 1.15, .34)):
            P = [(sin(a + o + k * l) * r, -cos(a + o + k * l) * r) for k in np.linspace(0, 1, 80)]; p.path(ribbon(P, lambda k: w0 * sin(k * 3.1415) ** .7 + .001))
        q = a + 1.72; c = (sin(q) * .885, -cos(q) * .885); P = [(c[0] + sin(q + 0 - k * 4.9) * .066 * (1 - k * .82), c[1] - cos(q - k * 4.9) * .066 * (1 - k * .82)) for k in np.linspace(0, 1, 50)]; p.path(ribbon(P, lambda k: .009 * (1 - k) + .003))
    for i in range(4):
        with p.turn(i / 4 * TAU):
            with p.turn(.42, 0, -.565, 1.0):
                B = [(0, -.150), (.030, -.105), (.036, -.060), (.120, -.085), (.225, -.045), (.265, .030), (.180, .010), (.110, .020), (.046, .040), (.040, .085), (.095, .190), (.040, .140), (0, .110)]; B = B + [(-x, y) for x, y in B[-2:0:-1]]; p.path(B)
                for s in (-1, 1):
                    p.path(curve([(s * .060, -.040), (s * .140, -.052), (s * .215, -.010), (s * .130, -.008), (s * .060, .008), (s * .060, -.040)], 8), cut=True); p.dot(s * .015, -.108, .008, cut=True); p.path(curve([(s * .100, -.028), (s * .150, -.030), (s * .180, -.014)], 8), w=.008)
                p.path([(0, -.060), (.018, -.020), (0, .060), (-.018, -.020)], cut=True)
        for s, l in ((0, 1.05), (.115, .82)):
            P = [(sin(i / 4 * TAU - .10 - k * l) * (.515 - .215 * k + s * .75 + .012 * sin(k * 15)), -cos(i / 4 * TAU - .10 - k * l) * (.515 - .215 * k + s * .75 + .012 * sin(k * 15))) for k in np.linspace(0, 1, 90)]; p.path(ribbon(P, lambda k: .016 * (1 - k) ** .7 + .002))
    p.ring(.205, .008)
    for i in range(8):
        with p.turn(i / 8 * TAU): l = .185 if i % 2 == 0 else .120; p.path([(0, -l), (.026, -.040), (0, -.020)]); p.path([(0, -l), (-.026, -.040), (0, -.020)], w=.006, close=True)
    return lines(p.get(), np.clip(.3 * R + .7 * ((AN * 4) % 1), 0, 1))


@mark(9)
def begonia():
    """焰棠：烟花开成一朵海棠。光点排成五片花瓣，三层套着，外面撒一圈火星。"""
    p = Pad(S); pr = lambda a: .55 + .45 * abs(cos(2.5 * a)) ** .62 - .10 * np.exp(-((((a / TAU * 5 + .0) % 1) - 0.0) / .05) ** 2) - .10 * np.exp(-((((a / TAU * 5) % 1) - 1.0) / .05) ** 2)
    for k, n, d in ((.86, 150, .0135), (.70, 120, .0110), (.52, 90, .0100), (.33, 60, .0085)):
        for i in range(n): a = i / n * TAU; r = pr(a) * k; p.dot(sin(a) * r, -cos(a) * r, d * (1.25 if i % 3 == 0 else .75))
    for i in range(60):
        a = (i + .5) / 60 * TAU; r = pr(a); r0, r1 = .14, r * .84
        for j in range(16): q = r0 + (r1 - r0) * j / 15; l = .010 + .012 * j / 15; p.line(sin(a) * q, -cos(a) * q, sin(a) * (q + l), -cos(a) * (q + l), .0030 + .0045 * j / 15, .55 + .45 * j / 15)
    for i in range(40):
        a = i / 40 * TAU + .05; r = .955 + .02 * sin(i * 2.4); k = .013 + .009 * (i % 3 == 0)
        p.path([(sin(a) * (r - k * 2), -cos(a) * (r - k * 2)), (sin(a + k * .5) * r, -cos(a + k * .5) * r), (sin(a) * (r + k * 1.6), -cos(a) * (r + k * 1.6)), (sin(a - k * .5) * r, -cos(a - k * .5) * r)])
    for i in range(5):
        with p.turn((i + .5) / 5 * TAU): p.path(loop([(0, -.030), (.052, -.080), (.040, -.128), (0, -.112), (-.040, -.128), (-.052, -.080)], 8))
    for i in range(15): a = i / 15 * TAU; p.line(sin(a) * .03, -cos(a) * .03, sin(a) * .15, -cos(a) * .15, .005); p.dot(sin(a) * .155, -cos(a) * .155, .0085)
    return lines(p.get(), rad(), .55, 13, fat=1.2)


@mark(10)
def cracks():
    """石板被砸裂：直来直去的裂口从中间炸开，遇到硬处就拐，石块之间高低错开一点。"""
    r = np.random.default_rng(23); p = Pad(S); tip = []
    def grow(x, y, a, w, l, d):
        n = max(2, int(l / .13)); P = [(x, y)]; a0 = a
        for i in range(n):
            a = a0 + r.normal(0, .34); s = l / n * r.uniform(.7, 1.3); x0, y0 = x, y; x += sin(a) * s; y -= cos(a) * s
            for k in (.33, .66): P.append((x0 + (x - x0) * k + r.normal(0, .006), y0 + (y - y0) * k + r.normal(0, .006)))
            P.append((x, y)); k = 1 - (i + 1) / n
            if d < 2 and i < n - 1 and r.random() < (.72 if d == 0 else .35): grow(x, y, a0 + r.choice([-1, 1]) * r.uniform(.55, 1.05), w * k * .62 + .003, l * k * r.uniform(.45, .75) + .06, d + 1)
        p.path(ribbon(P, lambda k: w * (1 - k) ** .7 * (1 + .30 * sin(k * 33 + x * 9)) + .0016)); tip.append((x, y))
    n = 10
    for i in range(n): grow(0, 0, i / n * TAU + r.normal(0, .13), r.uniform(.024, .038), r.uniform(.78, .95) if i % 2 == 0 else r.uniform(.5, .68), 0)
    for q, w in ((.23, .013), (.45, .010)):
        a = 0
        while a < TAU - .2: l = r.uniform(.35, .75); k0 = q * r.uniform(.93, 1.07); k1 = q * r.uniform(.93, 1.07); p.path(ribbon([(sin(a + l * k) * (k0 + (k1 - k0) * k), -cos(a + l * k) * (k0 + (k1 - k0) * k)) for k in (0, .33, .66, 1)], lambda k: w * (1 - .5 * k))); a += l + r.uniform(.0, .45)
    m = p.get() * ss(.985 - R, 0, .03); h = G(m, 20); e, i, d = cells(S, 80, 7, False, 1.0); sh = r.random(400)[i % 400]; slab = ss(.72 - R + (sh - .5) * .3, 0, .4) * (.10 + .16 * sh)
    return np.clip(np.maximum(m, np.maximum(h * .85, slab)), 0, 1), np.clip(m * (.55 + .45 * np.clip(edt(m > .5) / 14, 0, 1)), 0, 1), rad()


@mark(11)
def blot():
    """一大滩泼开的浓墨或泥浆：边缘拉出长短不一的爪子，周围溅着点子。"""
    r = np.random.default_rng(14); n1, n2 = fbm(S, 5, 5, 2), fbm(S, 14, 4, 3); e = np.full(4096, .50); 
    for i in range(38):  # 往外甩出去的尖
        c = r.uniform(0, 1); w = r.uniform(.004, .016); h = r.random() ** 1.6 * .40; x = (np.arange(4096) / 4096 - c + .5) % 1 - .5; e = e + h * np.exp(-np.abs(x / w) ** 1.5)
    e = G(e, 7, mode='wrap'); ed = np.interp(AN * 4096, np.arange(4096), e); d = ed + (n1 - .5) * .20 - R; m = ss(d, 0, .012); p = Pad(S)
    for i in range(90): q = r.uniform(0, TAU); s = r.uniform(.62, .97); k = r.random() ** 2.5 * .034 + .003; l = 1 + r.random() * 1.6; 
    for i in range(90):
        q = r.uniform(0, TAU); s = r.uniform(.60, .97); k = r.random() ** 2.5 * .032 + .003
        with p.turn(q, 0, 0): p.c.drawOval(skia.Rect.MakeLTRB(-k, -s - k * r.uniform(1, 2.6), k, -s + k), p.pt())
    m = np.maximum(m, p.get()) * (R < .985); lit = bevel(m, 34, soft=5, deep=.8); wet = shine(m, 34, 30, soft=5, deep=.8); s = m * np.clip(.16 + .30 * lit + .26 * n2 * n1 + .75 * wet, 0, 1); return m, s, np.clip(R + (n1 - .5) * .35, 0, 1)


# —— 小一号的 ——
def fern(p, x, y, a, l, w, d):
    ex, ey = x + sin(a) * l, y - cos(a) * l; p.path([(x + cos(a) * w, y + sin(a) * w), (ex, ey), (x - cos(a) * w, y - sin(a) * w)])
    if d > 0:
        n = max(2, int(l / .095))
        for i in range(1, n):
            k = i / n; q = l * .52 * (1 - k) ** .8 * (.35 + 1.3 * min(k, .5)) + .020
            for s in (-1, 1): fern(p, x + (ex - x) * k, y + (ey - y) * k, a + s * 1.047, q, w * .66, d - 1)


@mark(12, 256)
def frost():
    p = Pad(S); r = np.random.default_rng(3); n = 10
    for i in range(n): fern(p, 0, 0, i / n * TAU + r.normal(0, .06), .96 if i % 2 == 0 else r.uniform(.55, .74), .022, 2)
    m = p.get(); n1 = fbm(S, 7, 5, 5); f = ss(.86 - R + (n1 - .5) * .5, 0, .5) * (.12 + .32 * n1 ** 2); h = G(m, 12); return np.clip(np.maximum(m, h * .6 + f), 0, 1), np.clip(m * (.62 + .38 * np.clip(edt(m > .5) / 10, 0, 1)) + f * .5, 0, 1), rad()


@mark(13, 256)
def crackle():
    """冰裂纹：釉面上大大小小的开片。"""
    e, i, d = cells(S, 90, 4, False, 1.0); e2, i2, d2 = cells(S, 420, 9, False, 1.0); big = ss(e, 9, 2.5); fine = ss(e2, 4.2, 1.2) * .55; m = np.maximum(big, fine * ss(.95 - R, 0, .2)); r = np.random.default_rng(1); sh = r.random(200)[i % 200]; ed = ss(.97 - R, 0, .16); f = (.18 + .26 * sh) * ed; h = G(m, 8); return np.clip(np.maximum(m * ed, f + h * .3 * ed), 0, 1), np.clip(m * ed * .9 + f * .55 + (1 - np.clip(d / 90, 0, 1)) * .14 * ed, 0, 1), np.clip(R + (sh - .5) * .25, 0, 1)


@mark(14, 256)
def soot():
    r = np.random.default_rng(6); k = G(r.random(4096), 9, mode='wrap'); k = (k - k.min()) / (k.max() - k.min()); k2 = G(r.random(4096), 2.2, mode='wrap'); k2 = (k2 - k2.min()) / (k2.max() - k2.min()); u = AN * 4096; e = .40 + .50 * np.interp(u, np.arange(4096), k) ** 1.3 * .8 + .14 * np.interp(u, np.arange(4096), k2); n = fbm(S, 6, 5, 8); m = ss(e - R + (n - .5) * .20, -.05, .30); s = m * np.clip(.18 + .80 * n * np.clip(1 - R * .9, 0, 1), 0, 1); return m * (R < .985), s, rad()


@mark(15, 256)
def seal():
    """砚秋的印：一方朱印，里面是山、水、月三个图形，不是字。"""
    p = Pad(S); r = np.random.default_rng(4); P = [(-.86, -.80), (-.30, -.86), (.40, -.83), (.85, -.86), (.83, -.10), (.87, .50), (.82, .85), (.10, .82), (-.45, .87), (-.85, .83), (-.82, .20)]; p.path(P); p.path([(k[0] * .86, k[1] * .86) for k in P], w=.030, close=True, cut=True)
    p.path(curve([(-.56, .06), (-.36, -.40), (-.24, -.18), (-.02, -.58), (.22, -.14), (.34, -.34), (.56, .06)], 10), w=.085, cut=True); p.path(curve([(-.20, .06), (-.02, -.24), (.16, .06)], 10), w=.070, cut=True); p.dot(.48, -.52, .120, cut=True); p.dot(.42, -.55, .080)
    for y, q in ((.26, 0), (.44, 1.2), (.62, 2.3)): p.path(curve([(-.58 + i * .1933, y + .055 * sin(i * 1.9 + q)) for i in range(7)], 10), w=.060, cut=True)
    m = p.get(); n = fbm(S, 26, 5, 2); m = m * ss(n, .13, .22); return m, m * np.clip(.35 + .6 * fbm(S, 10, 4, 7), 0, 1), np.clip(Y * .5 + .5, 0, 1)


@mark(16, 256)
def stamp():
    """铁昀的锤印：方方正正砸进地里，四边翻起来，边上还红着。"""
    q = np.maximum(np.abs(X), np.abs(Y)); n = fbm(S, 8, 5, 3); e = .60 + (n - .5) * .09; face = ss(e - q, 0, .02); lip = np.exp(-((q - e - .035) / .040) ** 2); p = Pad(S); r = np.random.default_rng(2)
    for s in range(4):
        with p.turn(s * TAU / 4):
            for i in range(8): x = r.uniform(-.58, .58); l = r.uniform(.12, .32); P = [(x + r.normal(0, .025) * k, -.62 - l * k) for k in np.linspace(0, 1, 7)]; p.path(ribbon(P, lambda k: .016 * (1 - k) + .001))
    p.path([(0, -.40), (.10, -.10), (.40, 0), (.10, .10), (0, .40), (-.10, .10), (-.40, 0), (-.10, -.10)]); p.ring(.47, .022); c = p.get(); m = np.clip(face * .80 + lip + c * .9, 0, 1); hot = np.clip(lip * 1.0 + c * .95 + face * .22 * n, 0, 1); return np.maximum(m, G(m, 14) * .5), hot, np.clip(q, 0, 1)


@mark(17, 256)
def cross():
    """一针大十字绣，绣线拧着股。"""
    p = Pad(S)
    for a in (.785, -.785):
        with p.turn(a):
            p.path(loop([(0, -.90), (.115, -.74), (.150, 0), (.115, .74), (0, .90), (-.115, .74), (-.150, 0), (-.115, -.74)], 10), cut=True); p.path(loop([(0, -.88), (.095, -.72), (.128, 0), (.095, .72), (0, .88), (-.095, .72), (-.128, 0), (-.095, -.72)], 10))
            for i in range(26): y = -.80 + i * .064; p.path(curve([(-.13, y + .035), (0, y), (.13, y - .035)], 6), w=.011, cut=True)
    m = p.get(); return np.maximum(m, G(m, 16) * .6), m * np.clip(.35 + .65 * bevel(G(m, 4), 60, soft=5, deep=.7), 0, 1), np.clip((X + Y) * .25 + .5, 0, 1)


@mark(18, 256)
def snip():
    """一小朵剪纸花。"""
    p = Pad(S); n = 8
    for i in range(n):
        with p.turn(i / n * TAU): p.path(loop([(0, -.08), (.20, -.36), (.255, -.68), (.13, -.90), (0, -.80), (-.13, -.90), (-.255, -.68), (-.20, -.36)], 10))
    for i in range(n):
        with p.turn(i / n * TAU):
            p.path(loop([(0, -.40), (.060, -.56), (0, -.72), (-.060, -.56)], 10), cut=True)
            for s in (-1, 1): p.path(curve([(s * .105, -.42), (s * .165, -.60), (s * .120, -.78), (s * .125, -.60), (s * .105, -.42)], 8), cut=True)
        with p.turn((i + .5) / n * TAU): p.path([(0, -.62), (.030, -.40), (0, -.30), (-.030, -.40)], cut=True)
    p.ring(.235, .026, cut=True); p.dot(0, 0, .10, cut=True)
    for i in range(8): a = i / 8 * TAU; p.dot(sin(a) * .165, -cos(a) * .165, .022, cut=True)
    m = p.get(); fold = .5 + .5 * np.sign(np.sin(AN * TAU * 8)); return np.maximum(m, G(m, 14) * .4), m * np.clip(.30 + .30 * fold + .35 * bevel(m, 8, soft=2), 0, 1), rad()


@mark(19, 256)
def puddle():
    """一滩酒：边缘鼓着，里面一圈圈波纹。"""
    n = fbm(S, 4, 5, 12); e = .80 + (n - .5) * .55; m = ss(e - R, 0, .02); r = R / e; rip = .5 + .5 * np.sin(r * 34 + (n - .5) * 9); d = edt(m > .5); rim = np.exp(-((d - 26) / 17) ** 2); sp = shine(m, 60, 40, soft=6, deep=.6); s = m * np.clip(.24 + .22 * rip ** 3 * (1 - r) + .34 * rim + sp * .9 + .14 * n, 0, 1); return m * np.clip(.62 + .38 * rim + .1 * rip, 0, 1), s, rad()


@mark(20, 256)
def gale():
    """三股风拧成的旋。"""
    p = Pad(S); r = np.random.default_rng(9)
    for i in range(3):
        for j in range(9):
            a = i / 3 * TAU + r.uniform(-.38, .38); r0 = r.uniform(.08, .30); r1 = r.uniform(.66, .97); l = r.uniform(1.7, 2.9); P = [(sin(a + k * l) * (r0 + (r1 - r0) * k), -cos(a + k * l) * (r0 + (r1 - r0) * k)) for k in np.linspace(0, 1, 70)]; w0 = r.uniform(.006, .030); p.path(ribbon(P, lambda k: w0 * sin(k ** .8 * 3.1415) ** .9 + .0008), r.uniform(.45, 1))
    m = p.get(); h = G(m, 14); return np.maximum(m * .95, h * .55), np.clip(m * (.4 + .6 * np.clip(edt(m > .4) / 14, 0, 1)), 0, 1), np.clip(((AN * 3) % 1) * .4 + R * .6, 0, 1)


@mark(21, 256)
def bloom5():
    """一朵实心的海棠，花瓣上有脉。"""
    p = Pad(S)
    for i in range(5):
        with p.turn(i / 5 * TAU): p.path(loop([(0, -.06), (.25, -.30), (.40, -.62), (.27, -.90), (.05, -.83), (0, -.78), (-.05, -.83), (-.27, -.90), (-.40, -.62), (-.25, -.30)], 10)); 
    for i in range(5):
        with p.turn(i / 5 * TAU):
            p.path(curve([(.0, -.06), (.02, -.4), (0, -.74)], 8), w=.014, cut=True)
            for s in (-1, 1):
                for k in (.12, .24): p.path(curve([(s * .02, -.16), (s * k * .8, -.45), (s * k, -.72)], 8), w=.010, cut=True)
        with p.turn((i + .5) / 5 * TAU): p.line(0, -.10, 0, -.78, .030, cut=True)
    p.dot(0, 0, .13, cut=True); p.dot(0, 0, .085)
    for i in range(15): a = i / 15 * TAU; p.dot(sin(a) * .20, -cos(a) * .20, .020)
    m = p.get(); return np.maximum(m, G(m, 18) * .5), m * np.clip(.25 + .55 * R + .25 * bevel(m, 10, soft=2), 0, 1), rad()


@mark(22, 256)
def boil():
    """泥浆：大大小小的泡，一圈圈往外推。"""
    e, i, d = cells(S, 64, 8, True, 1.0); r = np.random.default_rng(3); k = r.random(64)[i % 64]; z = S / 8 * (.16 + .28 * k); b = np.sqrt(np.clip(1 - (d / z) ** 2, 0, 1)); h = b * z * .75 + 60 * (fbm(S, 3, 2, 4) - .5) * 2; h = G(h, 7); gy, gx = np.gradient(h); nz = 1 / np.sqrt(1 + gx ** 2 + gy ** 2); L = np.array([-.5, -.62, .6]); L /= np.linalg.norm(L); lit = np.clip(-gx * nz * L[0] - gy * nz * L[1] + nz * L[2], 0, 1); H = L + np.array([0, 0, 1]); H /= np.linalg.norm(H); sp = np.clip(-gx * nz * H[0] - gy * nz * H[1] + nz * H[2], 0, 1) ** 40; n = fbm(S, 4, 5, 6); m = ss(.86 + (n - .5) * .35 - R, 0, .06); return m, m * np.clip(.10 + .50 * lit + .8 * sp, 0, 1), rad()


@mark(23, 256)
def slashes():
    """千刀：十几道白线朝各个方向交错劈过。"""
    p = Pad(S); r = np.random.default_rng(12); o = np.ones((S, S), np.float32)
    for i in range(17):
        a = i / 17 * TAU / 2 + r.normal(0, .10); q = r.uniform(-.34, .34); l = math.sqrt(max(.05, .96 - q * q)) * r.uniform(.72, 1); w = r.uniform(.010, .030) * (1.5 if i % 4 == 0 else 1); c = (cos(a) * q, sin(a) * q); P = [(c[0] + sin(a) * l * k, c[1] - cos(a) * l * k) for k in np.linspace(-1, 1, 40)]; t = Pad(256); t.path(ribbon(P, lambda k: w * 2 + .02)); mm = np.kron(t.get(), np.ones((8, 8), np.float32)) > .3; o[mm] = i / 17; p.path(ribbon(P, lambda k: w * (1 - abs(2 * k - 1) ** 2.2) + .0008))
    m = p.get(); return np.clip(np.maximum(m, G(m, 12) * .8), 0, 1), np.clip(m * (.5 + .5 * np.clip(edt(m > .5) / 12, 0, 1)), 0, 1), o


@mark(24, 256)
def cloud():
    """升级、复活、召唤师技能用的公用图案：祥云托着光芒。"""
    p = Pad(S); p.ring(.965, .020).ring(.915, .008)
    for i in range(8):
        with p.turn(i / 8 * TAU):
            for s in (-1, 1): P = [(s * (.088 - .078 * (1 - k * .72) * cos(k * 6.6 + 3.1415) * 1.0), -.775 - .078 * (1 - k * .72) * sin(k * 6.6 + 3.1415)) for k in np.linspace(0, 1, 70)]; p.path(ribbon(P, lambda k: .024 * (1 - k * .5)))
            p.path(curve([(-.215, -.735), (-.150, -.690), (0, -.665), (.150, -.690), (.215, -.735)], 10), w=.020)
            p.path([(0, -.915), (.026, -.860), (0, -.790), (-.026, -.860)])
        with p.turn((i + .5) / 8 * TAU): p.path([(0, -.62), (.030, -.40), (0, -.26), (-.030, -.40)]); p.dot(0, -.800, .022)
    p.ring(.235, .012)
    for i in range(16): a = i / 16 * TAU; p.line(sin(a) * .27, -cos(a) * .27, sin(a) * (.50 if i % 2 == 0 else .36), -cos(a) * (.50 if i % 2 == 0 else .36), .012)
    for i in range(4):
        with p.turn(i / 4 * TAU): p.path([(0, -.20), (.045, -.045), (0, 0), (-.045, -.045)])
    return lines(p.get(), np.clip(1 - R, 0, 1), .45, 18)


@mark(25, 256)
def lattice():
    """灯影：灯笼的竹骨把光切成一格一格投在地上。"""
    n = 16; a = np.abs(((AN * n) % 1) - .5) * 2; m = ss(.985 - R, 0, .30) * (1 - .55 * ss(a, .90, .97)); 
    for r in (.30, .52, .74): m = m * (1 - .55 * np.exp(-((R - r) / .012) ** 2))
    n1 = fbm(S, 4, 4, 5); s = m * np.clip(np.clip(1 - R, 0, 1) ** 1.2 * 1.05 + .10 + .16 * n1, 0, 1); return m * np.clip(.35 + .75 * (1 - R), 0, 1) * (R < .99), s, rad()


@mark(26, 256)
def moon():
    """一弯剪出来的月亮，边上带锯齿光芒。"""
    p = Pad(S); p.dot(0, 0, .88); p.dot(.300, -.240, .700, cut=True)
    for i in range(7): a = 2.55 + i * .50; d = .715 + .02 * sin(i * 2); k = .062 if i % 2 else .042; x, y = sin(a) * d, -cos(a) * d; p.path([(x, y - k), (x + k * .34, y), (x, y + k), (x - k * .34, y)], cut=True)
    m = p.get(); return np.maximum(m, G(m, 22) * .6), m * np.clip(.40 + .5 * bevel(m, 14, soft=3) + .2 * fbm(S, 12, 4, 2), 0, 1), np.clip(((A - .9 + 3.1415) / TAU) % 1, 0, 1)


@mark(27, 256)
def ripple():
    """声纹：疏密相间的同心圆，断口处像刻在铜上。"""
    m = np.zeros((S, S), np.float32)
    for r, w, k in ((.96, .020, 1), (.88, .008, .8), (.80, .014, .95), (.70, .006, .7), (.62, .011, .85), (.50, .005, .6), (.42, .009, .75), (.28, .006, .6)): m = np.maximum(m, k * ss(w + .003 - np.abs(R - r), 0, .004) * (1 - .8 * (np.abs(((AN * 12 + r * 3) % 1) - .5) > .46)))
    h = G(m, 16); return np.maximum(m, h * .75), np.clip(m * .95, 0, 1), rad()


if __name__ == '__main__':
    t0 = time.time(); only = [int(q) for q in sys.argv[2:]]; O = {}
    for k in sorted(MARK):
        if only and k not in only: continue
        g, n = MARK[k]; c, s, o = g(); I = np.stack([c, s, o * (1 if True else 0)], -1).astype(np.float32); O[str(k)] = np.clip(small(I, n), 0, 1); print(k, g.__name__, round(time.time() - t0, 1), flush=True)
    np.savez_compressed(sys.argv[1], **O)
