"""绣离：飞针女。紫缎绣衣，一条麻花辫搭在肩前，背着缠满丝线的绣绷，手里是一枚长针。"""
import math, numpy as np
import kit as K, paint as A, pat, wear as W, props as X
from kit import Part, TAU
from human import ss, nrm
from raster import noise
from looks import Look, edged, folds

DEEP, VIO, LIL, MILK, PINK, HOT, GOLD = '#2f1a55', '#6a3aae', '#b48ae6', '#f6ecff', '#f58ac0', '#ff6ac8', '#ecb65a'


def build(quick=False):
    def mark(fc, c, pt):  # 眉心三针小花
        y = fc.c[1] + 0.037; [c.drawPath(fc._taper([(0.0012 * math.sin(a), y + 0.0012 * math.cos(a)), (0.0062 * math.sin(a), y + 0.0062 * math.cos(a))], [0.0004, 0.0013]), pt('#e0509a', 1.0)) for a in np.arange(5) * TAU / 5]
    def glove(g):
        J = me.J
        for sd in 'LR': d = nrm(J['hand' + sd] - J['fore' + sd]); t = (g.P - J['hand' + sd]) @ d; m = (np.linalg.norm(g.P - J['hand' + sd], axis=1) < 0.30) * 1.0; g.mix(m * ss(0.072, 0.069, t), DEEP, rough=0.5); g.mix(m * ss(0.0035, 0.0022, np.abs(t - 0.070)), GOLD, metal=1, rough=0.3)
    me = Look(0, quick, skin='#fce4d8', skinfn=glove, curl=(1.0, 0.8), hum=dict(muscle=0.46, weight=0.34, legs=1.10, shoulder=0.97), face=dict(lift=0.0044), paint=dict(lip='#d0508a', lipk=0.9, shadow='#a050c0', shadowk=0.62, brow='#3c2458', liner='#2a1a3a', blush='#f090b0', blushk=0.26, browa=0.12, mark=mark, wing=1.2), iris=dict(col=('#2a1260', '#8a50e0', '#e0b0ff')), lash='#2a1a3a')
    H, D, J, P = me.H, me.D, me.J, me.P; ny = me.ny; yw = J['spine'][1] - 0.005; hipy = J['hip'][1]
    ed = lambda g: np.minimum((1 - g.v) * g.part.size[1], np.minimum(g.u, 1 - g.u) * g.part.size[0])
    # —— 紫缎斜襟短衣 ——
    def pt(g): A.silk(g, VIO, rough=0.40); g.col = g.ramp(np.clip((ny - g.P[:, 1]) / (ny - yw), 0, 1), '#7a46c0', VIO, '#4a2788'); folds(g, 0.42, 11); g.mix(g.tile(pat.peony(), 0.26, du=0.12) * 0.42, '#d8b4ff', rough=0.3, h=0.0005); A.trim(g, g.A['bd'], 0.013, MILK, lc=GOLD)
    top = me.top('top', yw - 0.05, up=0.004, arm=0.50, off=0.008, paint=pt, tris=950); St = me.surf(top); cy_ = J['chest'][1]
    band = lambda c, lc=GOLD, im='#c060a8': (lambda g: (A.silk(g, c), (lambda d: (g.mix(A.sample(pat.scrollband(), g.mu / 0.10, g.v) * ss(0.006, 0.008, d) * 0.9, im, h=0.0004), g.mix(ss(0.0042, 0.0030, d), lc, metal=1, rough=0.28, h=0.0012)))((0.5 - np.abs(g.v - 0.5)) * g.part.size[1])))
    me.collar(w=0.050, y=0.016, paint=band(MILK), off=0.010); me.lapel(-1, [(ny - 0.030, -0.35), (cy_ + 0.12, 0.05), (cy_ + 0.05, 0.42), (cy_ - 0.02, 0.85), (yw + 0.10, 1.25)], w=0.036, paint=band(MILK), surf=St, off=0.007, name='lapel', tris=190, back=False)
    for y, a in ((cy_ + 0.105, 0.12), (cy_ + 0.035, 0.52), (cy_ - 0.030, 0.92)):  # 盘扣
        q = D.ring(y, [a], surf=St, off=0.016)[0]; n_ = nrm(q - np.array([0, q[1], me.cz])); t = nrm(np.cross([0, 1, 0], n_)); t2 = nrm(t * 0.6 - np.array([0, 0.8, 0])); ms = []
        for k in (1, -1): th = np.linspace(0, TAU, 13)[:-1]; ms.append(K.tube(q + t2 * k * 0.016 + (t2 * np.cos(th)[:, None] * 0.011 + np.cross(t2, n_) * np.sin(th)[:, None] * 0.0065), 0.0022, 5, close=True))
        ms.append(K.tube([q - t2 * 0.008 + n_ * 0.003, q + n_ * 0.005, q + t2 * 0.008 + n_ * 0.003], 0.0042, 6)); P.append(D.bind(Part('frog', *K.merge(ms), (0.06, 0.06), lambda g: A.gold(g, GOLD), tris=130, cls=3)))
    # —— 腿：深紫裹腿、绣花长靴 ——
    def pl(g): A.cloth(g, '#33204f', '#261640', rough=0.6); folds(g, 0.55, 13)
    leg = me.pants('legs', hipy + 0.02, 0.30, off=0.007, bag=0.0, paint=pl, tris=900)
    def pb(g): A.silk(g, '#ece0fa', rough=0.45); g.col = g.ramp(np.clip(g.P[:, 1] / 0.50, 0, 1), LIL, '#e2d0f8', MILK); folds(g, 0.5, 17); f = ss(0.42, 0.10, g.P[:, 1]); g.mix(g.tile(pat.vine(), 0.20) * f * 0.85, '#9a5ac8', h=0.0004); g.mix(ss(0.118, 0.130, g.P[:, 2]) * (g.P[:, 1] < 0.09), VIO, h=0.0010); g.mix(ss(0.0028, 0.0016, np.abs(g.P[:, 2] - 0.122)) * (g.P[:, 1] < 0.09), GOLD, metal=1, h=0.0014)
    me.boots(top=0.50, off=0.012, flare=0.012, sole='#4a3060', paint=pb, toe=0.018, tris=540)
    me.wrap('shin', 'L', -0.05, 0.17, off=0.027, flare=(0.016, 0.0), paint=lambda g: (A.silk(g, VIO, DEEP), g.mix(g.tile(pat.petals(), 0.13) * 0.8, PINK, h=0.0004), g.mix(ss(0.0060, 0.0046, np.minimum(g.v, 1 - g.v) * g.part.size[1]), GOLD, metal=1, rough=0.28, h=0.0014)), tris=210, name='cuffb', mir=True, edge=lambda a: 0.08 * max(0, math.cos(a)) ** 2)
    for t in (0.40, 0.72): me.wrap('shin', 'L', t, t + 0.040, off=0.018, paint=lambda g: (A.silk(g, HOT, '#c04a9a'), g.mix(ss(0.010, 0.008, np.hypot(((g.u + 0.25) % 1 - 0.25) * g.part.size[0], (g.v - 0.5) * g.part.size[1])), GOLD, metal=1, h=0.002)), tris=80, name='strapb', mir=True, nu=24, nv=3)
    # —— 前后两幅长裾，两侧高开衩，下摆满绣 ——
    def pan(g):
        A.silk(g, VIO, rough=0.42); g.col = g.ramp(g.v ** 1.15, '#54309a', '#7a48c4', '#b98cea', '#f2dcfa'); L = g.part.size[1]; y = (1 - g.v) * L; x = (g.u - 0.5) * g.part.size[0]
        g.mix(g.tile(pat.peony(), 0.30, dv=0.2) * ss(0.42, 0.20, y) * ss(0.045, 0.055, ed(g)) * 0.92, '#a03a98', rough=0.4, h=0.0005); g.mix(g.tile(pat.vine(), 0.26) * ss(0.30, 0.45, y) * 0.30, '#d8b4ff', h=0.0003); d = ed(g); g.mix(ss(0.036, 0.034, d), DEEP); g.mix(A.sample(pat.scrollband(), (g.mu + g.mv) / 0.11, np.clip(d / 0.034, 0, 1)) * ss(0.036, 0.034, d) * ss(0.006, 0.008, d), '#ffc8ec', h=0.0005); g.mix(ss(0.0052, 0.0040, d) + ss(0.0030, 0.0018, np.abs(d - 0.0365)), GOLD, metal=1, rough=0.28, h=0.0012)
    s1 = me.skirt('back', yw - 0.005, 0.86, 0.20, th=(1.95, TAU - 1.95), nu=90, nv=70, off=0.018, full=0.09, wav=4, coll=[leg], wind=((0.0, 0.1, -0.6), 16, 1.0), paint=pan, tris=1000)
    s2 = me.skirt('front', yw - 0.002, 0.80, 0.13, th=(-0.80, 0.80), nu=76, nv=66, off=0.022, full=0.06, wav=3, coll=[leg], wind=((0.0, 0.0, 0.5), 6, 1.0), paint=pan, tris=900)
    def ps3(g): A.silk(g, MILK, rough=0.5); g.col = g.ramp(g.v, '#e8d4fa', MILK); folds(g, 0.3, 20); d = ed(g); g.mix(ss(0.0100, 0.0088, np.abs(d - 0.016)), PINK, h=0.0004); g.mix(ss(0.0040, 0.0028, d), GOLD, metal=1, h=0.001)
    s3 = me.skirt('hipw', yw + 0.004, lambda a: 0.17 + 0.035 * np.abs(np.sin(a * 5)), 0.11, th=(0.0, TAU), nu=130, nv=30, off=0.032, full=0.10, wav=12, coll=[s1, s2], paint=ps3, tris=760)
    S0 = me.surf(leg, top, s1, s2, s3)
    # —— 腰封、丝绦、线轴 ——
    def pw(g): A.silk(g, DEEP, rough=0.4); d = (0.5 - np.abs(g.v - 0.5)) * g.part.size[1]; g.mix(g.tile(pat.vine(), 0.105) * ss(0.012, 0.016, d) * 0.95, '#ff9ad4', rough=0.35, h=0.0006); g.mix(ss(0.0075, 0.0060, d), GOLD, metal=1, rough=0.27, h=0.0018)
    me.belt(yw + 0.028, w=0.105, paint=pw, surf=me.surf(top), off=0.015, h=0.007, tris=400); me.belt(yw - 0.026, w=0.024, paint=lambda g: (A.silk(g, PINK, '#ffc0e0'), folds(g, 0.5, 30)), surf=S0, off=0.012, h=0.008, name='sash', tris=220)
    c0 = D.ring(yw + 0.024, [0.0], off=0.036)[0]; P.append(X.flower(c0, (0, 0.1, 1), 0.052, '#fff0fa', '#f070b8', GOLD, n=6, layers=2, bone='spine', cup=0.18, name='waistf'))
    def pt2(g): A.silk(g, PINK, '#ffd0ea'); g.mix(ss(0.0036, 0.0024, np.minimum(g.u, 1 - g.u) * g.part.size[0]), GOLD, metal=0.9, h=0.001); g.mix(ss(0.030, 0.028, (1 - g.v) * g.part.size[1]) * (np.abs(((g.u * 7) % 1) - 0.5) < 0.30), '#c04a9a')
    for a0, L, w_ in ((-0.10, 0.50, 0.030), (0.12, 0.42, 0.030)): me.tab('cord', yw - 0.02, w_, L, S0, a0=a0, paint=pt2, tip=0.0, flare=0.4, off=0.016, tris=110, out=0.08, wave=0.012, nu=6)
    for i, (a, c) in enumerate(((-1.25, '#ff7ac0'), (-1.52, '#70d8e8'), (-1.80, '#ffc850'))):  # 三只线轴
        q = D.ring(yw - 0.030, [a], off=0.062)[0]; V, F, uv = K.lathe([(0.002, 0.036), (0.019, 0.036), (0.019, 0.028), (0.013, 0.024), (0.0165, 0.0), (0.013, -0.024), (0.019, -0.028), (0.019, -0.036), (0.002, -0.036)], 16); o = Part('spool', V + q + [0, -0.052, 0], F, uv, (0.11, 0.12), (lambda c: lambda g: (A.wood(g, '#c89048', '#8a5828'), g.mix((np.abs(g.v - 0.5) < 0.20) * 1.0, c, rough=0.5), setattr(g, 'h', g.h + (np.abs(g.v - 0.5) < 0.20) * 0.0009 * np.sin(g.mv * 1500))))(c), tris=120); o2 = Part('scord', *K.tube([q + [0, 0.012, 0], q + [0, -0.018, 0]], 0.003, 5), (0.02, 0.03), X.pcord(GOLD), tris=20)
        for p_ in (o, o2): p_.vv = np.full(len(p_.V), 0.12); W.skirt_w(p_, D, v0=0.0); P.append(p_)
    # —— 手臂 ——
    me.bare('arms', lambda V: np.minimum(me.aw(V) - 0.34, 0.2), tris=520, dens=0.8)
    def psl(g): A.silk(g, DEEP, '#4a2a86', rough=0.45); folds(g, 0.5, 18); g.mix(g.tile(pat.vine(), 0.15) * 0.45, '#b48ae6', h=0.0003); d = np.minimum(g.v, 1 - g.v) * g.part.size[1]; A.trim(g, d, 0.010, MILK, lc=GOLD)
    def cuff(g): A.silk(g, MILK); g.col = g.ramp(g.v, '#8a58cc', LIL, MILK) if g.part.name[4] == '0' else g.ramp(g.v, '#d8b8f4', MILK); d = (1 - g.v) * g.part.size[1]; g.mix(ss(0.0095, 0.0082, np.abs(d - 0.016)), PINK); g.mix(ss(0.0042, 0.0030, d), GOLD, metal=1, h=0.001); folds(g, 0.4, 20); g.aok = 0.5
    for sd in 'LR':
        me.wrap('arm', sd, 0.58, 1.02, off=0.006, paint=psl, tris=180, name='slv', nv=9); me.wrap('fore', sd, -0.04, 0.98, off=0.0065, paint=psl, tris=280, name='slv2', nv=16)
        for q in (0, 1): me.wrap('fore', sd, 0.62 + 0.10 * q, 1.02 + 0.10 * q, off=0.010, flare=(-0.002, 0.040 - 0.010 * q), paint=cuff, tris=220, name=f'cuff{q}', nu=40, edge=lambda a: 0.07 * math.cos(a * 5) ** 2, nv=8)
        kx = 1 if sd == 'L' else -1; d = nrm(J['hand' + sd] - J['fore' + sd]); o = J['fore' + sd] * 0.72 + J['hand' + sd] * 0.28 + np.array([0, 0.0, 0.0]); ms = []; nn = nrm(np.array([kx * 0.8, 0.45, 0.35]) - d * np.dot([kx * 0.8, 0.45, 0.35], d)); s_ = np.cross(d, nn)
        me.wrap('fore', sd, 0.14, 0.56, off=0.013, paint=lambda g: (A.metal(g, '#c8b8e0', rough=0.28), g.mix(g.tile(pat.scrollband(), 0.10) * ss(0.12, 0.16, np.minimum(g.v, 1 - g.v)), GOLD, metal=1, rough=0.25, h=0.0012), g.mix(ss(0.0060, 0.0048, np.minimum(g.v, 1 - g.v) * g.part.size[1]), GOLD, metal=1, rough=0.25, h=0.002)), cls=3, tris=220, name='brace')
        for i in range(4): b = o + nn * 0.052 + s_ * (i - 1.5) * 0.0125; ms.append(K.tube([b - d * 0.085, b - d * 0.02, b + d * (0.090 - 0.012 * abs(i - 1.5))], lambda t: 0.0030 * (1 - t) + 0.0003, 5)); ms.append(K.tube([b - d * 0.082, b - d * 0.094], 0.0062, 6))
        P.append(Part('needles', *K.merge(ms), (0.16, 0.18), lambda g: (A.metal(g, '#e8ecf8', rough=0.18), g.mix((((g.u * 8).astype(int) % 2) == 1) * 1.0, '#ff6ab8', metal=0.1, rough=0.25)), tris=150, cls=3).rigid('fore' + sd))
    # —— 肩：绢瓣披肩，两层圆瓣 ——
    petal = [(0.034 * math.sin(math.pi * min(1, t ** 0.62)) ** 0.62 * (1 if t < 1 else 0), 0.118 * t) for t in np.linspace(0, 1, 13)]; petal = petal + [(-x, y) for x, y in petal[::-1][1:-1]]
    def pp(g): r = g.A['r']; j = int(g.part.name[4]); x = np.abs(g.u - 0.5) * g.part.size[0]; A.silk(g, VIO); g.col = g.ramp(g.v, *(('#5a34a4', '#8a58cc', '#c8a0f0') if j == 0 else ('#a878e0', '#dcc0f6', '#fbeefe'))); vein = np.abs(np.sin((g.v * 9 - x * 90) * 1.0)); g.mul(0.93 + 0.08 * vein); g.mix(ss(0.86, 0.90, r), PINK if j else '#ffd8f0', h=0.0002); g.mix(ss(0.945, 0.96, r), GOLD, metal=1, rough=0.28, h=0.0010); g.mix(ss(0.0018, 0.0010, x) * (g.v < 0.75), GOLD, metal=0.9, h=0.0006); g.aok = 0.45; g.cav = 0.0
    for sd, kx in (('L', 1), ('R', -1)):
        o = J['arm' + sd] + np.array([kx * -0.022, 0.050, 0.0])
        for j, (dn, sc, u_, N_) in enumerate(((0.95, 1.30, -0.004, 5), (0.42, 1.0, 0.014, 4))):
            for i in range(N_): a = (i / (N_ - 1) - 0.5) * (2.5 - 0.5 * j); d = nrm(np.array([kx * math.cos(a), -dn, math.sin(a) * 0.95])); nz = nrm(np.array([kx * math.cos(a) * dn, 1.0, math.sin(a) * dn * 0.9])); me.plate(f'petl{j}{sd}{i}', [(x * sc, y * sc) for x, y in petal], o + nz * (u_ + 0.004 * (i % 2)) + d * 0.012, z=nz, y=d, bulge=0.010, th=0.0025, two=True, bend=3.0, paint=pp, low=(2, 14), m=5, n=44, cls=0, W_={'clav' + sd: 0.45, 'arm' + sd: 0.55})
        g_ = [X.flower(o + np.array([kx * 0.012, 0.034, 0.0]), (kx * 0.45, 0.88, 0.15), 0.034, '#fff0fa', '#f070b8', GOLD, n=5, layers=2, y=(0, 0, 1), name='shf')]; P += g_; [setattr(p_, 'W', {'clav' + sd: np.full(len(p_.V), 0.45), 'arm' + sd: np.full(len(p_.V), 0.55)}) for p_ in g_]
    # —— 头发：齐刘海、高髻插金针、左肩一条粗辫 ——
    hr = me.hair('#2c1650', '#6a3cac', '#a878e0', coll=[top], fr=0.062, vol=0.012, rough=0.32); base = hr.C + hr.dirv(math.pi, 1.02) * 0.128; P.append(hr.sweep('front', (-1.85, 1.85), base, me.ph, lift=0.017, nu=130, tris=820, freq=30, seed=2)); P.append(hr.sweep('rear', (1.7, TAU - 1.7), base, me.ph, start=lambda a: -0.62, lift=0.007, nu=90, tris=420, freq=24, seed=5))
    me.fringe(n=7, span=0.66, L=0.046, w=0.0195, sweep=-0.05, jag=0.30); me.lock('R', 1.00, 0.40, w=0.0150, wide=0.085, front=0.22, curl=0.05); me.lock('R', 1.16, 0.28, w=0.0110, wide=0.100, front=0.18, curl=0.07); me.lock('L', 1.00, 0.20, w=0.0130, wide=0.085, front=0.22, curl=0.05)
    for i in range(6): a = i / 6 * TAU; th = np.linspace(0, 1, 9); r_ = 0.034 + 0.010 * math.sin(i * 2.1); c = base + np.array([0, 0.040, -0.012]); q = np.stack([np.cos(a + th * 3.6) * r_, 0.030 * np.sin(th * math.pi * 1.0 + 0.4 * i) - 0.012, np.sin(a + th * 3.6) * r_], 1); hr.add(c + q, 0.0190, 0.0120, 'cap', up=lambda p_, c=c: nrm(p_ - c), taper=(0.35, 1, 1, 0.35), col=(i * 0.31) % 1, n=10)
    b0 = hr.on(2.05, -0.30, 0.018); g0 = hr.grow(b0, np.array([0.55, -1.0, 0.25]), 0.14, 10, grav=0.10, keep=0.026, pull=(np.array([0.120, ny - 0.045, 0.03]), 0.35)); g1 = hr.grow(g0[-1], np.array([-0.05, -0.8, 0.9]), 0.52, 26, grav=0.10, keep=0.028, pull=(np.array([0.085, yw + 0.02, 0.40]), 0.10)); bp = np.concatenate([g0, g1[1:]]); [setattr(me, 'x', 0)]; bq = np.asarray(bp)
    for _ in range(4): bq[1:-1] = (bq[:-2] + bq[1:-1] * 2 + bq[2:]) / 4
    Q = me.braid(bq, w=0.036, h=0.024, step=0.031, tag='lockL', taper=0.62, end=0.10); me.lk['L'] = 1; me.hairdone(seg=0.046, tags=None)
    tie = Q[-1]; dT = nrm(Q[-1] - Q[-4]); a = np.linspace(0, TAU, 13)[:-1]; n1 = nrm(np.cross(dT, [1, 0, 0.1])); n2_ = np.cross(dT, n1); rg = Part('tie', *K.tube(tie + (n1 * np.cos(a)[:, None] + n2_ * np.sin(a)[:, None]) * 0.017, 0.0065, 7, close=True), (0.05, 0.12), X.pgold(GOLD), tris=80, cls=3); P += [rg.rigid('lockL2'), X.flower(tie + np.array([0, 0.010, 0.026]), (0.1, 0.1, 1), 0.030, '#fff0fa', '#f070b8', GOLD, n=5, layers=2, bone='lockL2', name='tief')]
    # 金针发簪、珠串、绢花
    c = base + np.array([0, 0.044, -0.012]); ms = []
    for k in (1, -1): d = nrm(np.array([k * 1.0, 0.42, 0.10])); ms.append(K.tube([c - d * 0.105, c + d * 0.135], lambda t: 0.0016 + 0.0022 * t, 6)); th = np.linspace(0, TAU, 11)[:-1]; e_ = nrm(np.cross(d, [0, 0, 1])); ms.append(K.tube(c + d * 0.150 + d * np.cos(th)[:, None] * 0.015 + e_ * np.sin(th)[:, None] * 0.008, 0.0026, 6, close=True)); P.append(X.tassel(c + d * 0.158, 0.105, 0.0065, PINK, cap=GOLD, bone='head', tris=90))
    P.append(Part('pins', *K.merge(ms), (0.10, 0.24), X.pgold(GOLD), tris=190, cls=3).rigid('head')); o = hr.on(-0.95, 0.58, 0.032); P.append(X.flower(o, o - hr.C, 0.046, '#fff0fa', '#e858a8', GOLD, n=6, layers=3, bone='head', name='hf1')); o = hr.on(-1.32, 0.40, 0.026); P.append(X.flower(o, o - hr.C, 0.030, '#f4e4ff', '#a060d8', GOLD, n=5, layers=2, bone='head', name='hf2'))
    # —— 背后的绣绷：木圈金箍、五瓣丝网 ——
    hc = np.array([0.0, J['chest'][1] + 0.12, J['chest'][2] - 0.185]); me.rig.add('hoop', 'chest', hc); tl = nrm(np.array([0, 0.10, -1.0])); R = 0.40; th = np.linspace(0, TAU, 49)[:-1]; ey = nrm(np.array([0, 1, 0]) - tl * tl[1]); ex = np.cross(ey, tl); cir = lambda r, n=48, o_=0.0: hc + (ex * np.cos(np.linspace(0, TAU, n + 1)[:-1])[:, None] + ey * np.sin(np.linspace(0, TAU, n + 1)[:-1])[:, None]) * r + tl * o_
    def phoop(g): A.wood(g, '#a86a3c', '#5c3018', along='v'); k = np.abs(((g.v * 10) % 1) - 0.5); g.mix(ss(0.13, 0.12, k), GOLD, metal=1, rough=0.26, h=0.0022); g.mix(ss(0.030, 0.018, np.abs(k - 0.165)), '#fff0c0', metal=1, h=0.001); q = A.sample(pat.scrollband(), g.v * 20, (g.u * 2) % 1) * (k > 0.20); g.mix(q, GOLD, metal=0.9, rough=0.3, h=0.0008)
    P.append(Part('hoop', *K.tube(cir(R), 0.0190, 9, close=True, up=tuple(tl)), (0.12, TAU * R), phoop, tris=760, cls=3).rigid('hoop')); P.append(Part('hoop2', *K.tube(cir(R * 0.90, 40), 0.0070, 6, close=True, up=tuple(tl)), (0.045, TAU * R * 0.9), lambda g: (A.silk(g, HOT, '#ffa0e0'), g.emit.__setitem__(slice(None), 0.55)), tris=380, cls=4).rigid('hoop')); ms = []; cr = lambda r, a, z_=0.0: hc + (ex * math.cos(a) + ey * math.sin(a)) * r + tl * z_
    for i in range(20): a = i / 20 * TAU; b = a + TAU * 7 / 20; ms.append(K.tube([cr(R * 0.90, a), cr(R * 0.42, (a + b) / 2, 0.012), cr(R * 0.90, b)] if False else [cr(R * 0.90, a), cr(R * 0.90, b)], 0.0017, 4))
    P.append(Part('web', *K.merge(ms), (0.012 * len(ms), 0.75), lambda g: (g.fill('#ff9ad8', 0.4), g.emit.__setitem__(slice(None), 0.65)), tris=260, cls=4).rigid('hoop'))
    lf = [(0.062 * math.sin(math.pi * t ** 0.75) ** 0.8, 0.225 * t) for t in np.linspace(0, 1, 13)]; lf = lf + [(-x, y) for x, y in lf[::-1][1:-1]]
    def pwf(g): r = g.A['r']; x = np.abs(g.u - 0.5) * g.part.size[0]; g.fill(g.ramp(g.v, '#7a3ac8', '#e070d0', '#ffd0f0'), 0.45); st = np.sin((g.v * g.part.size[1] - x * 0.9) * 900); g.mul(0.90 + 0.12 * st); g.h += 0.0005 * st; g.mix(ss(0.90, 0.94, r), GOLD, metal=1, rough=0.28, h=0.0010); g.emit[:] = 0.12 * (r < 0.9); g.aok = 0.0; g.cav = 0.0
    for i in range(5): a = math.pi / 2 + i / 5 * TAU; d = ex * math.cos(a) + ey * math.sin(a); me.plate(f'silk{i}', lf, hc + d * 0.085 + tl * 0.006, z=-tl, y=d, bulge=0.012, th=0.002, two=True, bend=1.0, paint=pwf, low=(2, 22), m=6, n=50, cls=0, bone='hoop')
    for i in range(10): a = math.pi / 2 + (i + 0.5) / 10 * TAU; P.append(X.flower(cr(R, a, -0.018), -tl, 0.024, '#fff0fa', '#f070b8', GOLD, n=5, layers=1, bone='hoop', name='hof')) if i % 2 else None
    for k in (1, -1):
        for j in range(3): a = -math.pi / 2 + k * (0.55 + 0.26 * j); P.append(X.tassel(cr(R + 0.012, a), 0.19 - 0.025 * j, 0.010, (PINK, LIL, PINK)[j], cap=GOLD, bone='hoop', tris=100))
    # —— 长针 ——
    me.weapon('wep', 'R')
    def pn(g): A.metal(g, '#dfe4f4', rough=0.16, brush=0.5); v = g.v; g.mix(ss(0.16, 0.155, v), '#6a3aae', metal=0.3, rough=0.3); s_ = ((g.mv / 0.020 + g.u) % 1); g.h += 0.0010 * (v < 0.155) * np.sin(s_ * math.pi); g.mix((v < 0.155) * ss(0.10, 0.05, np.abs(s_ - 0.5)), GOLD, metal=1, h=0.0006); g.mix(ss(0.012, 0.009, np.abs(v - 0.165)) + ss(0.012, 0.009, np.abs(v - 0.006)), GOLD, metal=1, rough=0.25, h=0.002); sp = np.abs(((g.mv / 0.055 + g.u) % 1) - 0.5); g.mix(ss(0.10, 0.06, sp) * ss(0.20, 0.215, v) * ss(0.62, 0.45, v), '#ff8ad0', metal=0.3, rough=0.25, h=0.0004, emit=0.35)
    me.w('needle', K.tube([[0, y, 0] for y in np.linspace(-0.13, 1.16, 30)], lambda t: np.where(t < 0.165, 0.0150, 0.0185 * (1 - ((t - 0.165) / 0.835)) ** 0.62 + 0.0006), 10, up=(0, 0, 1)), (0.10, 1.29), pn, 330)
    gd = [(0.046 * math.cos(t) * (1 + 0.32 * math.cos(6 * t)), 0.046 * math.sin(t) * (1 + 0.32 * math.cos(6 * t))) for t in np.linspace(0, TAU, 49)[:-1]]; p_ = me.plate('guard', gd, [0, 0, 0], z=(0, 1, 0), y=(0, 0, 1), bulge=0.012, th=0.006, two=True, paint=lambda g: (A.gold(g, GOLD), g.mix(ss(0.70, 0.62, g.A['r']), VIO, metal=0.2, rough=0.2), g.mix(ss(0.05, 0.03, np.abs(g.A['r'] - 0.70)), '#fff0c0', metal=1)), low=(2, 24), m=5, n=48, cls=3, bone='wep'); P.remove(p_); me.held(me.moved(p_, lambda V: V + [0, 0.088, 0]))
    t = np.linspace(0, TAU, 21)[:-1]; me.w('eye', K.tube(np.stack([0 * t, -0.190 + 0.066 * np.cos(t), 0.027 * np.sin(t)], 1), 0.0095, 8, close=True), (0.06, 0.32), lambda g: (A.gold(g, GOLD), g.mix(g.tile(pat.scrollband(), 0.08) * 0.8, '#fff0c0', metal=1, h=0.0006)), 200)
    th = np.linspace(0, 1, 26); me.w('thread', K.tube(np.stack([0.030 * np.sin(th * 5), -0.215 - 0.34 * th + 0.03 * np.sin(th * 9), 0.030 * np.cos(th * 7) + 0.10 * th], 1), 0.0040, 5), (0.025, 0.5), lambda g: (g.fill('#ff8ad8', 0.4), g.emit.__setitem__(slice(None), 0.7)), 130, cls=4)
    me.skirtbones(yw - 0.04, 0.14, 0.13, 0.30); return me.done(y=0.16)
