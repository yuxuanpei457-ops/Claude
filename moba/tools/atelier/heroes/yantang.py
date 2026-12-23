"""焰棠：烟火匠。海棠色短袄配花瓣裙，双丸子头，斜挂一串鞭炮，背着三支冲天炮，扛一门开着海棠花的手炮。"""
import math, numpy as np
import kit as K, paint as A, pat, wear as W, props as X
from kit import Part, TAU
from human import ss, nrm
from raster import noise
from looks import Look, edged, folds, lacquer

RED, CORAL, PINK, BLUSH, CREAM, TEAL, GOLD, LEA, INK = '#c9283e', '#ee5a78', '#ff9cbc', '#ffd9e4', '#fff4e6', '#1f9c98', '#f0b850', '#5e3524', '#33202c'


def cracker(p, y, r, h, k=6):
    """一枚小鞭炮：沿 y 方向"""
    V, F, uv = K.lathe([(0.0005, h * 0.5 + r * 0.2), (r * 0.8, h * 0.5), (r, h * 0.42), (r, -h * 0.42), (r * 0.8, -h * 0.5), (0.0005, -h * 0.5 - r * 0.2)], k); return X.place(V, p, y), F, uv


def rocket(o, y, r, h, name, c, bone):
    """冲天炮：纸筒、锥头、尾杆"""
    y = nrm(np.asarray(y, float)); V, F, uv = K.lathe([(0.001, h * 0.80), (r * 0.55, h * 0.64), (r * 1.22, h * 0.47), (r * 1.18, h * 0.455), (r, h * 0.45), (r, -h * 0.45), (r * 0.7, -h * 0.47), (0.001, -h * 0.40)], 14)
    def f(g):
        g.fill(c, 0.5); q = ((g.v * 5 + g.u) % 1); g.mix(ss(0.18, 0.16, np.abs(q - 0.5)) * (g.v > 0.44) * (g.v < 0.93), CREAM); hd = ss(0.415, 0.410, g.v); g.mix(hd, GOLD, metal=1, rough=0.28); g.mix(ss(0.015, 0.010, np.abs(g.v - 0.425)) + ss(0.012, 0.008, np.abs(g.v - 0.935)), GOLD, metal=1, h=0.0014); st = X.pat.fire(); g.mix(A.sample(st, (g.u * 2) % 1, (g.v * 1.6) % 1) * hd * 0.0, RED)
    P = [Part(name, X.place(V, o, y), F, uv, (TAU * r, h * 1.35), f, tris=130, cls=0).rigid(bone), Part(name + 'st', *K.tube([np.asarray(o) - y * h * 0.42, np.asarray(o) - y * h * 1.35], r * 0.16, 5), (0.02, h), lambda g: A.wood(g, '#c89a5a', '#8a5c30'), tris=20).rigid(bone)]; return P


def build(quick=False):
    def mark(fc, c, pt): y = fc.c[1] + 0.037; [c.drawPath(fc._taper([(0.0010 * math.sin(a), y + 0.0010 * math.cos(a)), (0.0052 * math.sin(a), y + 0.0052 * math.cos(a))], [0.0003, 0.0022]), pt('#f0486a', 1.0)) for a in np.arange(5) * TAU / 5]; c.drawPath(fc._taper([(0, y + 0.0008), (0, y - 0.0008)], [0.0011, 0.0011]), pt('#ffd070', 1.0))
    me = Look(0, quick, skin='#fde2d2', curl=(1.0, 0.9), hum=dict(muscle=0.44, weight=0.36, height=1.72, legs=1.10, shoulder=0.96), face=dict(w=0.0216, hu=0.0132, hl=0.0064, lift=0.0028, jaw=0.85, chin=0.006, smile=0.0060), paint=dict(lip='#e0506a', shadow='#e0709a', shadowk=0.50, brow='#8a3a5a', liner='#4a2036', blush='#ff8a90', blushk=0.46, browa=0.05, mark=mark, wing=1.1), iris=dict(col=('#8a1a4a', '#ff5a90', '#ffd0a0')), lash='#4a2036')
    H, D, J, P = me.H, me.D, me.J, me.P; ny = me.ny; yw = J['spine'][1] - 0.004; hipy = J['hip'][1]; cy_ = J['chest'][1]; ba = lambda a: np.abs((a + math.pi) % TAU - math.pi)
    ed = lambda g: np.minimum((1 - g.v) * g.part.size[1], np.minimum(g.u, 1 - g.u) * g.part.size[0])
    # —— 海棠短袄：对襟，云纹，立领 ——
    def pt(g):
        A.silk(g, CORAL, rough=0.46); g.col = g.ramp(np.clip((ny - g.P[:, 1]) / (ny - yw), 0, 1), '#f7708c', CORAL, '#d83e5e'); folds(g, 0.40, 11); g.mix(g.tile(pat.cloud(), 0.23, du=0.1) * 0.62, '#ffd890', metal=0.55, rough=0.34, h=0.0005); x = np.abs(g.P[:, 0]); fr = (g.P[:, 2] > me.cz) * 1.0; w_ = 0.020; g.mix(ss(w_, w_ - 0.0014, x) * fr, CREAM); g.mix(ss(0.0030, 0.0018, np.abs(x - w_)) * fr, GOLD, metal=1, rough=0.28, h=0.0013); g.mix(ss(0.0016, 0.0008, x) * fr, '#d8a0a0', h=-0.0008); A.trim(g, g.A['bd'], 0.013, CREAM, lc=GOLD)
    top = me.top('top', yw - 0.05, up=0.004, arm=0.46, off=0.009, paint=pt, tris=1000); St = me.surf(top)
    for i in range(4):  # 盘扣
        y = ny - 0.055 - 0.066 * i; q = D.ring(y, [0.0], surf=St, off=0.012)[0]; ms = []; th = np.linspace(0, TAU, 12)[:-1]
        for k in (1, -1): ms.append(K.tube(q + np.stack([k * (0.018 + 0.010 * np.cos(th)), 0.0065 * np.sin(th), 0 * th - 0.0035 * np.abs(np.cos(th))], 1), 0.0024, 5, close=True))
        ms.append(K.tube([q + [-0.008, 0, 0.002], q + [0, 0, 0.005], q + [0.008, 0, 0.002]], 0.0050, 6)); P.append(D.bind(Part('frog', *K.merge(ms), (0.06, 0.06), lambda g: A.gold(g, GOLD), tris=110, cls=3)))
    def pc(g): A.silk(g, CREAM); d = (0.5 - np.abs(g.v - 0.5)) * g.part.size[1]; g.mix(A.sample(pat.scrollband(), g.mu / 0.10, g.v) * ss(0.008, 0.010, d) * 0.9, CORAL, h=0.0003); g.mix(ss(0.0048, 0.0036, d), GOLD, metal=1, rough=0.27, h=0.0013)
    me.collar(w=0.048, y=0.016, paint=pc, off=0.010)
    # —— 泡泡袖、护臂、手套 ——
    me.bare('arms', lambda V: np.minimum(me.aw(V) - 0.36, 0.2), tris=460, dens=0.8)
    def puff(g): A.silk(g, CORAL, rough=0.46); g.col = g.ramp(g.v, '#f7708c', CORAL, '#e04a6a'); g.h += 0.0030 * np.sin(g.u * TAU * 17 + 1.4 * np.sin(g.v * 5)) * ss(0.0, 0.25, g.v) * ss(1.0, 0.72, g.v); g.mul(0.92 + 0.10 * np.sin(g.u * TAU * 17 + 1.4 * np.sin(g.v * 5))); g.mix(g.tile(pat.cloud(), 0.17) * 0.45, '#ffd890', metal=0.5, h=0.0003)
    def cuffp(g): A.silk(g, CREAM); d = np.minimum(g.v, 1 - g.v) * g.part.size[1]; g.mix(ss(0.0044, 0.0032, d), GOLD, metal=1, h=0.001); g.mix(ss(0.0042, 0.0030, np.hypot(((g.u * 10) % 1 - 0.5) * g.part.size[0] / 10, (g.v - 0.5) * g.part.size[1])), RED)
    def gaunt(g): A.leather(g, LEA, rough=0.48); folds(g, 0.25, 20); d = np.minimum(g.v, 1 - g.v) * g.part.size[1]; A.stitch(g, d, 0.013, g.mu, '#f0d090', 0.009, 0.0011); g.mix(ss(0.0075, 0.0060, d), GOLD, metal=1, rough=0.27, h=0.0018); f = g.tile(pat.fire(), 0.13) * ss(0.018, 0.022, d); g.mix(f, '#f08a40', metal=0.5, rough=0.35, h=0.0008)
    for sd in 'LR':
        me.wrap('arm', sd, -0.10, 0.50, off=0.018, paint=puff, pro=lambda u, v: 0.044 * np.sin(np.clip(v * 1.05, 0, 1) * math.pi) ** 0.8, tris=420, name='puff', nu=44, nv=16, th=(0, TAU)); me.wrap('arm', sd, 0.47, 0.60, off=0.016, paint=cuffp, tris=120, name='pcuff', nv=5); me.wrap('fore', sd, 0.30, 0.98, off=0.0105, paint=gaunt, flare=(0.014, 0.005), tris=280, name='gaunt'); me.wrap('fore', sd, 0.20, 0.36, off=0.012, flare=(0.012, 0), paint=edged(lambda g: A.silk(g, TEAL), 0.006, CREAM, lc=GOLD), tris=110, name='gcuff')
    # —— 腿：深色裹腿、朱漆短靴 ——
    def pl(g): A.cloth(g, '#4a2436', '#331a28', rough=0.6); folds(g, 0.5, 13); k = g.tile(pat.petals(), 0.13); g.mix(k * 0.30, '#c85a7a', h=0.0002)
    leg = me.pants('legs', hipy + 0.02, 0.22, off=0.007, bag=0.0, paint=pl, tris=900)
    def pb(g): A.leather(g, '#b5283c', rough=0.38); folds(g, 0.45, 17); y = g.P[:, 1]; z = g.P[:, 2] - J['footL'][2]; g.mix(g.tile(pat.fire(), 0.15, dv=0.2) * ss(0.12, 0.16, y) * ss(0.33, 0.29, y), GOLD, metal=0.9, rough=0.3, h=0.0008); g.mix(ss(0.100, 0.102, z) * (y < 0.09), CREAM, rough=0.4, h=0.0008); g.mix(ss(0.0030, 0.0018, np.abs(z - 0.100)) * (y < 0.09), GOLD, metal=1, h=0.0014)
    me.boots(top=0.36, off=0.016, flare=0.012, sole='#3a1a22', paint=pb, toe=0.014, tris=560)
    me.wrap('shin', 'L', 0.22, 0.40, off=0.030, flare=(0.014, 0.0), paint=lambda g: (A.silk(g, CREAM), g.mix(ss(0.0060, 0.0046, np.minimum(g.v, 1 - g.v) * g.part.size[1]), GOLD, metal=1, rough=0.28, h=0.0014), g.mix(g.tile(pat.petals(), 0.10) * 0.8, CORAL)), tris=200, name='cuffb', mir=True, edge=lambda a: 0.05 * math.cos(a * 3) ** 2)
    for t in (0.62, 0.80): me.wrap('shin', 'L', t, t + 0.040, off=0.022, paint=lambda g: (A.leather(g, LEA), g.mix(ss(0.011, 0.009, np.maximum(np.abs(((g.u + 0.25) % 1 - 0.25) * g.part.size[0]) * 0.8, np.abs(g.v - 0.5) * g.part.size[1])), GOLD, metal=1, rough=0.28, h=0.0025)), tris=80, name='strapb', mir=True, nu=24, nv=3)
    # —— 花瓣裙：三层，海棠红到粉白 ——
    def ps(c, w=8, rim=GOLD):
        def f(g): A.silk(g, CORAL, rough=0.46); g.col = g.ramp(g.v, *c); d = (1 - g.v) * g.part.size[1]; k = np.abs(((g.u * w) % 1) - 0.5) * 2; g.mul(0.90 + 0.12 * ss(1.0, 0.7, k)); vein = np.abs(np.sin((k * 9 + g.v * 2) * 1.0)); g.mul(0.96 + 0.05 * vein); g.mix(ss(0.022, 0.020, d) * ss(0.012, 0.014, d), CREAM); g.mix(ss(0.0050, 0.0038, d), rim, metal=1, rough=0.28, h=0.0014)
        return f
    s0 = me.skirt('ruf', yw - 0.030, 0.37, 0.24, nu=150, nv=40, off=0.014, full=0.16, wav=15, coll=[leg], paint=lambda g: (A.silk(g, CREAM), folds(g, 0.3, 22), g.mix(ss(0.0120, 0.0106, np.abs((1 - g.v) * g.part.size[1] - 0.019)), CORAL), g.mix(ss(0.0040, 0.0028, (1 - g.v) * g.part.size[1]), GOLD, metal=1, h=0.001)), tris=1050)
    s1 = me.skirt('pet1', yw - 0.010, lambda a: 0.25 + 0.075 * np.abs(np.cos(a * 4)) ** 0.8, 0.22, nu=150, nv=40, off=0.022, full=0.11, wav=8, coll=[s0], paint=ps(('#d83e5e', CORAL, PINK, BLUSH)), tris=1250)
    s2 = me.skirt('pet2', yw + 0.006, lambda a: 0.135 + 0.055 * np.abs(np.sin(a * 4)) ** 0.8, 0.15, nu=150, nv=28, off=0.032, full=0.09, wav=8, coll=[s1], paint=ps((RED, '#e84a68', '#ff86a6')), tris=950)
    S0 = me.surf(top, s0, s1, s2)
    # —— 腰：青色宽腰封、背后大蝴蝶结 ——
    def pw(g): A.silk(g, TEAL, '#137a7a', rough=0.4); d = (0.5 - np.abs(g.v - 0.5)) * g.part.size[1]; g.mix(g.tile(pat.waves(), 0.085) * ss(0.012, 0.014, d) * 0.75, '#8ae0d8', metal=0.3, h=0.0005); g.mix(ss(0.0075, 0.0060, d), GOLD, metal=1, rough=0.27, h=0.0018)
    me.belt(yw + 0.028, w=0.100, paint=pw, surf=me.surf(top), off=0.016, h=0.008, tris=400); c0 = D.ring(yw + 0.026, [0.0], off=0.040)[0]; P.append(X.flower(c0, (0, 0.05, 1), 0.056, '#fff0e8', '#f0506e', GOLD, n=5, layers=2, bone='spine', cup=0.16, name='waistf'))
    b0 = D.ring(yw + 0.030, [math.pi], off=0.045)[0]
    def pbow(g): A.silk(g, TEAL, '#2cc0b8', rough=0.42); g.h += 0.0022 * np.sin(g.u * 26 + 3 * np.sin(g.v * 8)); g.mix(ss(0.0060, 0.0046, np.minimum(g.u, 1 - g.u) * g.part.size[0]), CREAM); g.mix(ss(0.0024, 0.0012, np.abs(np.minimum(g.u, 1 - g.u) * g.part.size[0] - 0.0085)), GOLD, metal=0.9)
    for k in (1, -1):
        lp = [b0, b0 + np.array([k * 0.10, 0.075, -0.050]), b0 + np.array([k * 0.205, 0.050, -0.055]), b0 + np.array([k * 0.190, -0.035, -0.035]), b0 + np.array([k * 0.080, -0.020, -0.020]), b0]; P.append(X.ribbon(lp, 0.092, lambda q: nrm(np.array([0, 0.25, -1.0])), 'bow', pbow, tris=170, bone='spine', curlx=0.10, m=5))
        Q = [b0 + np.array([k * (0.03 + 0.15 * t), 0.015 * math.sin(t * 6) - 0.60 * t, -0.03 - 0.16 * t + 0.02 * math.sin(t * 8)]) for t in np.linspace(0, 1, 11)]; r = X.ribbon(Q, 0.080, (0, 0, -1), 'btail', pbow, tris=170, curlx=0.08, m=4); r.vv = np.clip((yw - r.V[:, 1]) / (yw - 0.04), 0, 1); W.skirt_w(r, D, v0=0.02); P.append(r)
    P.append(X.flower(b0 + np.array([0, 0, -0.024]), (0, 0, -1), 0.042, '#fff0e8', '#f0506e', GOLD, n=5, layers=2, bone='spine', cup=0.20, name='bowf'))
    # —— 斜挂的一串鞭炮 ——
    Sb = me.surf(top); cp = [(ny - 0.055, 0.92), (cy_ + 0.105, 0.52), (cy_ + 0.005, 0.02), (yw + 0.105, -0.62), (yw + 0.075, -1.15)]; cb = [(yw + 0.075, -1.15), (yw + 0.12, -2.0), (cy_ + 0.05, -2.85), (ny - 0.075, -4.0), (ny - 0.048, 1.75 - TAU), (ny - 0.055, 0.92 - TAU)]
    pst = lambda g: (A.leather(g, LEA, rough=0.5), A.stitch(g, (0.5 - np.abs(g.v - 0.5)) * g.part.size[1], 0.005, g.mu, '#f0d090', 0.009, 0.0010))
    for c_ in (cp, cb): P.append(D.bind(W.band(Sb, [D.ring(y, [a])[0] for y, a in c_], w=0.032, h=0.005, off=0.006, name='strap', paint=pst, tris=130)))
    Q = K.curve(np.array([D.ring(y, [a], surf=Sb, off=0.022)[0] for y, a in cp]))(np.linspace(0.02, 0.98, 60)); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]); n = 15; ms = []; T = np.gradient(Q, axis=0)
    for i in range(n): j = int(np.searchsorted(L, L[-1] * (i + 0.5) / n)); j = min(j, 59); t_ = nrm(T[j]); no = nrm(Sb.smoothN(Q[j][None], 12)[0]); up = nrm(np.cross(no, t_)); ms.append(cracker(Q[j] + no * (0.004 + 0.004 * (i % 2)), nrm(up + no * 0.18 * (1 if i % 2 else -1)), 0.0112, 0.064))
    def pcr(g): g.fill('#d8263a', 0.42); u = (g.u * n) % 1; g.mix(ss(0.16, 0.15, g.v) + ss(0.84, 0.85, g.v), GOLD, metal=1, rough=0.3); g.mix((np.abs(g.v - 0.5) < 0.10) * 1.0, '#f8d070', metal=0.7, rough=0.35); g.aok = 0.6
    P.append(D.bind(Part('crackers', *K.merge(ms), (0.066 * n, 0.075), pcr, tris=400, cls=0, hard=False)))
    # —— 背上的冲天炮 ——
    bo = np.array([-0.02, J['chest'][1] + 0.06, J['chest'][2] - 0.165]); V, F, uv = K.lathe([(0.002, -0.20), (0.062, -0.20), (0.068, -0.17), (0.070, 0.06), (0.080, 0.085), (0.080, 0.105), (0.066, 0.105), (0.064, 0.0), (0.002, -0.01)], 22); qd = nrm(np.array([-0.38, 1.0, -0.10])); P.append(Part('tube', X.place(V * [1.25, 1, 0.75], bo, qd), F, uv, (0.44, 0.46), lambda g: (lacquer('#b52038', '#8a1428')(g), g.mix(g.tile(pat.cloud(), 0.17) * (g.v > 0.12) * (g.v < 0.62), GOLD, metal=1, rough=0.3, h=0.0010), [g.mix(ss(0.020, 0.016, np.abs(g.v - q_)), GOLD, metal=1, rough=0.27, h=0.002) for q_ in (0.09, 0.64, 0.75)]), tris=300, cls=3).rigid('chest'))
    for i, (dx, dz, h, c, tl) in enumerate(((-0.046, 0.004, 0.27, '#f0a040', -0.16), (0.004, -0.014, 0.33, TEAL, 0.0), (0.050, 0.006, 0.27, '#e0405a', 0.18))): y_ = nrm(qd + np.array([tl, 0, -0.03 * i])); o = bo + np.cross(qd, [0, 0, 1]) * -dx + np.array([0, 0, dz]) + y_ * (0.150 + h * 0.36); P += rocket(o, y_, 0.0275, h, f'rk{i}', c, 'chest')
    # —— 头发：双丸子、两条长辫尾、齐刘海、护目镜 ——
    hr = me.hair('#a83262', '#ff7eac', '#ffd0e0', coll=[top], fr=0.062, vol=0.012, rough=0.34); bL = hr.C + hr.dirv(1.62, 0.86) * 0.136; bR = bL * [-1, 1, 1]
    for k, b in ((1, bL), (-1, bR)):  # 中分：发际线一圈、头顶中缝一条，都梳向两边的丸子
        P.append(hr.sweep('sw' + str(k), (-0.02 if k > 0 else -math.pi, math.pi if k > 0 else 0.02), b, me.ph, lift=0.016, nu=96, tris=480, freq=26, seed=3 + k, start=lambda t: hr.line(t) if abs((t + math.pi) % TAU - math.pi) < 2.0 else -0.62)); P.append(hr.sweep('md' + str(k), (0.0, 1e-3), b, me.ph, lift=0.016, nu=72, tris=360, freq=18, seed=9 + k, start=lambda t: hr.line(0.0) + (math.pi + 0.62 - hr.line(0.0)) * t * 1e3))
    me.fringe(n=7, span=0.70, L=0.046, w=0.0195, sweep=0.0, jag=0.34, top=1.20)
    for q in 'LR': me.lock(q, 1.02, 0.25, w=0.0150, wide=0.090, front=0.21, curl=0.06)
    rg = me.rng
    for k, b in ((1, bL), (-1, bR)):
        ax = nrm(b - hr.C); c = b + ax * 0.030; u_ = nrm(np.cross(ax, [0, 0, 1])); w_ = np.cross(ax, u_)
        for i in range(8): a = i / 8 * TAU; th = np.linspace(0, 1, 9); r_ = 0.047 * np.sin(th * math.pi * 0.86 + 0.25) + 0.003; z_ = 0.046 * np.cos(th * math.pi * 0.86 + 0.25); q = c + ax * z_[:, None] + (u_ * np.cos(a + th * 1.5 * k)[:, None] + w_ * np.sin(a + th * 1.5 * k)[:, None]) * r_[:, None]; hr.add(q, 0.0225, 0.0110, 'cap', up=lambda p_, c=c: nrm(p_ - c), taper=(0.40, 0.95, 1, 0.95, 0.45), col=(i * 0.31) % 1, n=8)
        th = np.linspace(0, 1, 18); an = th * TAU * 1.5 * k; q = c + ax * (0.0425 + 0.0065 * th)[:, None] + (u_ * np.cos(an)[:, None] + w_ * np.sin(an)[:, None]) * (0.0185 * (1 - th) + 0.0015)[:, None]; hr.add(q, 0.0125, 0.0085, 'cap', up=lambda p_, ax=ax: np.broadcast_to(ax, np.shape(p_)), taper=(0.55, 1, 1, 0.95, 0.6), col=0.5, n=18)  # 丸子顶上再盘一小圈
        for i in range(4): r = rg.random(); a = i / 4 * TAU; g = hr.grow(b + ax * 0.020 + np.array([0, -0.030, -0.018]) + np.array([math.cos(a), 0, math.sin(a)]) * 0.012, nrm(np.array([k * 0.75, -0.35, -0.35])), 0.60 + 0.16 * r, 22, grav=0.13, keep=0.040, curl=0.15, cf=9 + 2 * r, ph=r * 6); hr.add(g, 0.0215 + 0.005 * r, 0.0095, 'pig' + ('L' if k > 0 else 'R'), taper=(0.55, 1, 1.0, 0.78, 0.03), col=r)
        P.append(X.flower(b + ax * 0.012 + np.array([k * 0.020, -0.012, 0.050]), nrm(np.array([k * 0.55, 0.10, 0.85])), 0.042, '#ffffff', '#ffc4a8', GOLD, n=5, layers=2, bone='head', name='hf')); a = np.linspace(0, TAU, 17)[:-1]; P.append(Part('bring', *K.tube(b + ax * 0.004 + (u_ * np.cos(a)[:, None] + w_ * np.sin(a)[:, None]) * 0.038, 0.0078, 7, close=True), (0.05, 0.25), lambda g: (A.silk(g, TEAL, '#2cc0b8'), g.mix((np.abs(((g.v * 8) % 1) - 0.5) < 0.16) * 1.0, GOLD, metal=1)), tris=150).rigid('head'))
        for j in (0, 1): s0_ = b + ax * 0.008 + np.array([0, -0.030, -0.010]); Q = [s0_ + np.array([k * (0.05 + (0.10 + 0.05 * j) * t + 0.02 * math.sin(t * 7 + j)), -0.52 * t * (1 - 0.18 * j), -0.02 - (0.06 + 0.05 * j) * t]) for t in np.linspace(0, 1, 9)]; r = X.ribbon(Q, 0.028, (0, 0, -1), 'hrib', lambda g: (A.silk(g, TEAL, '#5ad8d0'), g.mix(ss(0.0034, 0.0024, np.minimum(g.u, 1 - g.u) * g.part.size[0]), CREAM)), tris=100, curlx=0.06); t = ss(0.05, 0.6, r.vv); r.W = {'head': 1 - t, 'pig' + ('L' if k > 0 else 'R'): t}; P.append(r)
    for q, k, b in (('L', 1, bL), ('R', -1, bR)): me.rig.add('pig' + q, 'head', b + np.array([k * 0.02, -0.04, -0.02])); me.rig.add('pig' + q + '2', 'pig' + q, b + np.array([k * 0.13, -0.30, -0.06]))
    # 发辫沿长度分到两节骨骼
    al = list(hr.cl); me.hairdone(seg=0.044, tags={'pigL': 'pigL', 'pigR': 'pigR'}); hp = P[-1] if P[-1].name == 'hair' else next(p_ for p_ in P[::-1] if p_.name == 'hair')
    for q, k, b in (('L', 1, bL), ('R', -1, bR)): m = hp.tag == 'pig' + q; yb = b[1]; a0 = ss(yb - 0.02, yb - 0.10, hp.V[:, 1]) * m; a1 = ss(yb - 0.20, yb - 0.38, hp.V[:, 1]) * m; hp.W['pig' + q] = a0 * (1 - a1); hp.W['pig' + q + '2'] = a0 * a1; hp.W['head'] = np.where(m, 1 - a0, hp.W['head'])
    gy = 0.60; ha = np.linspace(0, TAU, 33)[:-1]; hq = np.array([hr.on(t, gy - 0.72 * (0.5 - 0.5 * math.cos(t)), 0.018) for t in ha]); P.append(W.band(hr.skull, hq, w=0.020, h=0.004, close=True, off=0.019, name='gstrap', push=False, tris=170, paint=lambda g: A.leather(g, LEA)).rigid('head'))
    for k in (1, -1):  # 推到头顶的护目镜
        o = hr.on(k * 0.27, gy + 0.03, 0.036); z = nrm(o - hr.C + np.array([0, 0.01, 0.03])); V, F, uv = K.lathe([(0.026, -0.010), (0.034, -0.006), (0.036, 0.006), (0.033, 0.015), (0.027, 0.017), (0.025, 0.012)], 20); P.append(Part('gog', X.place(V, o, z), F, uv, (0.20, 0.05), lambda g: (A.gold(g, '#d89a4a'), g.mix(ss(0.05, 0.03, np.abs(((g.u * 8) % 1) - 0.5)) * (np.abs(g.v - 0.45) < 0.12), INK)), tris=170, cls=3).rigid('head')); V, F, uv = K.lathe([(0.001, 0.0185), (0.012, 0.0170), (0.022, 0.0135), (0.0262, 0.010)], 16); P.append(Part('lens', X.place(V, o, z), F, uv, (0.12, 0.03), lambda g: (g.fill(g.ramp(np.clip(g.N[:, 1] * 0.5 + 0.5, 0, 1), '#0f6a78', '#4ae0d8', '#e8fff8'), 0.06), g.emit.__setitem__(slice(None), 0.25)), tris=60, cls=4).rigid('head'))
    # —— 海棠手炮 ——
    me.weapon('wep', 'R'); cz = -0.078; ax_ = lambda V: V + np.array([0, 0, cz])
    def pbar(g):
        lacquer('#c4243c', '#a01830')(g); y = g.P[:, 2] - me.wo[2]; band = np.maximum.reduce([ss(w, w - 0.003, np.abs(y - c)) for c, w in ((-0.075, 0.014), (0.12, 0.010), (0.34, 0.010), (0.52, 0.016))]); m = A.sample(pat.fire(), (g.u * 3) % 1, (y / 0.20) % 1) * (y > -0.05) * (y < 0.50); g.mix(m, GOLD, metal=1, rough=0.28, h=0.0012); g.mix(band, GOLD, metal=1, rough=0.25, h=0.003); inn = (g.N[:, 2] * 0 + 1) * (g.v > 0.86); g.mix(inn, '#2a1018', metal=0.4, rough=0.5); g.mix(ss(0.93, 0.97, g.v), '#ff9a40', metal=0, emit=0.9)
    V, F, uv = K.lathe([(0.002, -0.215), (0.040, -0.212), (0.066, -0.190), (0.078, -0.150), (0.076, -0.105), (0.060, -0.078), (0.056, -0.05), (0.056, 0.10), (0.060, 0.12), (0.056, 0.14), (0.055, 0.32), (0.060, 0.34), (0.056, 0.36), (0.058, 0.50), (0.070, 0.535), (0.078, 0.555), (0.076, 0.567), (0.062, 0.562), (0.052, 0.50), (0.050, 0.36), (0.002, 0.34)], 28); me.w('barrel', (ax_(V), F, uv), (0.36, 1.20), pbar, 640, dens=1.2)
    pt5 = [(0.056 * math.sin(math.pi * t ** 0.66) ** 0.62, 0.125 * t) for t in np.linspace(0, 1, 13)]; pt5 = pt5 + [(-x, y) for x, y in pt5[::-1][1:-1]]
    def ppt(g): r = g.A['r']; x = np.abs(g.u - 0.5) * g.part.size[0]; bk = g.A['bk'] > 0.5; g.fill(g.ramp(g.v, '#ffb04a', '#ff7a94', '#ffd0dc'), 0.3); g.metal[:] = 0.15; vein = np.abs(np.sin((x * 200 - g.v * 2.0))); g.mul(0.92 + 0.10 * vein); g.mix(bk * 1.0, '#d8304e', metal=0.3, rough=0.24); g.mix(ss(0.85, 0.90, r), GOLD, metal=1, rough=0.26, h=0.0014); g.mix(ss(0.0026, 0.0014, x) * bk * (g.v < 0.85), GOLD, metal=1, h=0.001); g.emit[:] = 0.22 * (~bk) * (r < 0.85) * (1 - g.v); g.aok = 0.2; g.cav = 0.0
    for l, (n_, tl, sc, y0) in enumerate(((5, 0.72, 1.10, 0.520), (5, 0.36, 0.86, 0.548))):
        for i in range(n_): a = (i + 0.5 * l) / n_ * TAU + 0.3; rd = np.array([math.cos(a), 0, math.sin(a)]); y_ = nrm(np.array([0, 1.0, 0]) * (1 - tl * 0.55) + rd * tl); nz = nrm(np.array([0, 1.0, 0]) * tl - rd * (1 - tl * 0.55)); p_ = me.plate(f'mp{l}{i}', [(x * sc, y * sc) for x, y in pt5], np.array([0, y0, cz]) + rd * 0.062, z=nz, y=y_, bulge=0.010, th=0.004, two=True, bend=-4.0, paint=ppt, low=(2, 16), m=5, n=48, cls=0, bone='wep'); P.remove(p_); me.held(p_)
    me.w('grip', K.tube([[0, -0.012, 0.062], [0, 0.0, 0.0], [0, 0.012, -0.030]], lambda t: 0.0200 - 0.003 * np.sin(t * math.pi), 9, up=(1, 0, 0), flat=0.8), (0.12, 0.10), lambda g: (A.leather(g, LEA), A.stitch(g, np.abs(g.v - 0.5) * 0.1, 0.030, g.mu, '#f0d090', 0.008, 0.001)), 90, cls=0); me.w('guardw', K.tube([[0, 0.060, -0.030], [0, 0.066, 0.012], [0, 0.044, 0.046], [0, 0.010, 0.050]], 0.0052, 6), (0.03, 0.12), lambda g: A.gold(g, GOLD), 70)
    for k in (1, -1): [me.held(p_) for p_ in X.gem([k * 0.077, -0.140, cz], 0.024, z=(k, 0, 0), y=(0, 1, 0), c='#ff7a2a', c2='#fff0a0', bez=GOLD, sy=1.0, e=0.8, tris=150, name='cg')]
    sg = [K.tube([[0, y, cz - 0.060], [0, y, cz - 0.074]], 0.006, 6) for y in (0.02, 0.40)] + [K.tube([[0, 0.0, cz - 0.076], [0, 0.42, cz - 0.076]], 0.0055, 6)]; me.w('rail', K.merge(sg), (0.10, 0.42), lambda g: A.gold(g, GOLD), 90)
    fz = [[0, -0.21, cz], [0, -0.245, cz - 0.010], [0.012, -0.275, cz - 0.040], [0.004, -0.300, cz - 0.075], [-0.010, -0.315, cz - 0.105]]; me.w('fuse', K.tube(K.resample(np.array(fz), 14), 0.0052, 6), (0.03, 0.15), X.pcord('#e8d8b8', pitch=0.012), 90, cls=0); me.w('spark', (lambda m: (m[0] + np.array(fz[-1]) + [0, -0.004, -0.008], m[1], m[2]))(K.lathe([(0.0005, 0.024), (0.008, 0.008), (0.012, 0.0), (0.008, -0.008), (0.0005, -0.018)], 6)), (0.07, 0.05), lambda g: (g.fill('#ffe08a', 0.3), g.emit.__setitem__(slice(None), 1.0)), 40, cls=4)
    me.held(X.tassel(np.array([0, -0.10, cz + 0.082]), 0.13, 0.010, TEAL, cap=GOLD, d=(0, 0, 1)))
    me.skirtbones(yw - 0.04, 0.42, 0.13, 0.30); return me.done(y=0.18)
