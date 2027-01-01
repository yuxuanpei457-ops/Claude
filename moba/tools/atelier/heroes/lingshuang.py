"""铃霜：霜雪与铃铛。白发、冰蓝大袖、雪花云肩、铃杖。"""
import math, numpy as np
import kit as K, paint as A, pat, wear as W, props as X
from kit import Part, TAU
from human import ss, nrm
from looks import Look

ICE, DEEP, WHITE, SILV = '#a9cdf0', '#2f5f9e', '#dde5f0', '#ccd8ea'


def build(quick=False):
    fr = 20 if quick else 48
    def mark(fc, c, pt):  # 额间雪花
        for k in range(6):
            a = k / 6 * TAU + math.pi / 2; d = np.array([math.cos(a), math.sin(a)]); o = np.array([0, 0.0465]); c.drawPath(fc._taper([o, o + d * 0.0075], [0.0006, 0.0003]), pt('#5fb4ff', 0.95, 0.0001)); [c.drawPath(fc._taper([o + d * 0.0045, o + d * 0.0045 + np.array([math.cos(a + s), math.sin(a + s)]) * 0.0028], [0.0004, 0.0002]), pt('#5fb4ff', 0.95)) for s in (0.9, -0.9)]
    me = Look('lingshuang', quick, mark=mark)
    H, f, D, J, P = me.H, me.f, me.D, me.J, me.P; yw = J['chest'][1] - 0.055; ey = me.ey
    # —— 中衣上身：交领 ——
    hw = lambda y: np.interp(y, [yw + 0.17, J['clavL'][1] + 0.02, J['neck'][1] + 0.03], [0.0, 0.045, 0.062]); arm = D.limb
    from scipy.spatial import cKDTree
    aw = lambda V: W.B and (arm[D.used][D.tree.query(V, k=3)[1]]).mean(1)
    def fb(V): fz = V[:, 2] > D.axis(1.4)[2] - 0.0; neck = np.where(fz, np.minimum(np.maximum(np.abs(V[:, 0]) - hw(V[:, 1]), yw + 0.17 - V[:, 1]), J['neck'][1] + 0.030 - V[:, 1]), J['neck'][1] + 0.012 - V[:, 1]); return np.minimum(np.minimum(neck, V[:, 1] - (yw - 0.07)), (0.55 - aw(V)) * 0.12)
    def pb(g): A.silk(g, WHITE, rough=0.5); A.brocade(g, pat.snow(), 0.09, '#d8e6f8', k=0.7, h=0.0002)
    bod = W.shell(D, 'bodice', fb, off=0.009, sm=14, sub=1, paint=pb, tris=900); W.slack(D, bod, yw, 1.0); P.append(bod); sB = K.Surf(np.concatenate([D.V + D.N * 0.002, bod.V]), np.concatenate([D.F, np.concatenate([bod.F, bod.F[:, 2:]], 1) + len(D.V)]))
    inn = W.shell(D, 'inner', lambda V: np.minimum(np.minimum(V[:, 2] - D.axis(1.4)[2] - 0.01, J['neck'][1] - 0.055 - V[:, 1]), np.minimum(V[:, 1] - yw, 0.075 - np.abs(V[:, 0]))), off=0.004, sm=4, sub=0, paint=lambda g: (A.silk(g, '#c4d8f0'), A.trim(g, g.A['bd'], 0.012, '#7fa8da', lc='#e8f0fa')), tris=110); P.append(inn)
    def pc(g): A.trim(g, (0.5 - np.abs(g.v - 0.5)) * g.part.size[1], g.part.size[1] * 0.5 + 0.001, DEEP, SILV, pat.scrollband(), 0.09, metal=0.9, lc='#dfe8f6'); g.rough[:] = np.minimum(g.rough, 0.5)
    ny = J['neck'][1]; col = lambda s, e: [D.ring(ny + 0.020, [math.pi])[0], D.ring(ny + 0.012, [s * 2.2])[0], D.ring(ny - 0.010, [s * 1.35])[0], D.ring(J['clavL'][1] + 0.005, [s * 0.55])[0]] + [D.ring(y, [a])[0] for y, a in e]
    for s, e, nm, of in ((-1, [(yw + 0.18, 0.03), (yw + 0.09, 0.32), (yw - 0.02, 0.66)], 'lapR', 0.005), (1, [(yw + 0.18, -0.03), (yw + 0.09, -0.32), (yw - 0.02, -0.66)], 'lapL', 0.009)): P.append(D.bind(W.band(sB, col(s, e), w=0.036, h=0.0035, off=of, name=nm, paint=pc, tris=150)))
    # —— 裙：高腰、三层渐变 ——
    def ps(g):
        A.silk(g, WHITE); g.col = g.ramp(g.v ** 1.25, '#f4f8fd', '#cfe2f6', '#86b2e2', '#3c6db0'); g.mul(0.95 + 0.1 * g.n3(8, 2)[:, None]); m = g.tile(pat.snow(), 0.20) * ss(0.35, 0.9, g.v); g.mix(m * 0.85, '#ffffff', rough=0.3, h=0.0003); A.trim(g, (1 - g.v) * g.part.size[1], 0.055, '#24487e', SILV, pat.cloud(), 0.085, metal=0.9, lc='#e6eefa')
    sk = W.skirt(D, 'skirt', yw + 0.012, yw - 0.035, lambda a: 0.23 + 0.03 * np.cos(a * 2), nu=150, nv=84, off=0.014, full=0.10, frames=fr, wav=9, wind=((0.3, 0.1, 0.2), 14, 1.0), paint=ps, tris=2300, dens=0.9); W.skirt_w(sk, D); P.append(sk)
    def po(g): A.silk(g, '#dfeaf8'); g.col = g.ramp(g.v, '#e9f1fb', '#a7c8ee'); m = g.tile(pat.vine(), 0.13); g.mix(m * 0.55, '#ffffff', h=0.0003, rough=0.3); d = np.minimum((1 - g.v) * g.part.size[1], np.minimum(g.u, 1 - g.u) * g.part.size[0]); A.trim(g, d, 0.036, '#33609f', SILV, pat.scrollband(), 0.08, metal=0.9, along=g.mu + g.mv, lc='#e6eefa')
    pk = K.Surf(np.concatenate([D.V, sk.V]), np.concatenate([D.F, sk.F + len(D.V)])); 
    ov = W.skirt(D, 'over', yw + 0.016, lambda a: (yw - 0.16) * (0.60 + 0.34 * ss(0.6, 2.4, np.abs((a + math.pi) % TAU - math.pi))), lambda a: 0.20 + 0.10 * ss(1.2, 3.0, np.abs((a + math.pi) % TAU - math.pi)), th=(0.42, TAU - 0.42), nu=130, nv=64, off=0.022, full=0.08, frames=fr, wav=7, coll=[sk], wind=((0.2, 0.1, -0.5), 20, 1.0), paint=po, tris=1700); W.skirt_w(ov, D); P.append(ov)
    # —— 腰封、玉带、绦带 ——
    def pw(g): A.silk(g, '#2d5a98', '#3f76bd'); A.brocade(g, pat.brocade(), 0.05, '#9cc4f0', k=0.8, metal=0.3); A.trim(g, (0.5 - np.abs(g.v - 0.5)) * g.part.size[1], 0.011, '#dfe8f6', SILV, None, metal=1, lc='#e8effa')
    ra = np.linspace(0, TAU, 25)[:-1]; P.append(D.bind(W.band(K.Surf(np.concatenate([D.V, bod.V]), np.concatenate([D.F, np.concatenate([bod.F, bod.F[:, 2:]], 1) + len(D.V)])), D.ring(yw + 0.022, ra, off=0.014), w=0.092, h=0.006, close=True, off=0.014, name='sash', paint=pw, tris=420, dens=1.2)))
    c0 = D.ring(yw + 0.022, [0.0], off=0.034)[0]; P += X.gem(c0, 0.020, c='#2a7ad8', c2='#c8f4ff', bez='#dfe8f6', bone='spine', name='wgem')
    # 前襟垂绶：长条锦带
    def pf(g): A.silk(g, '#3768ac', '#27508c'); m = g.tile(pat.snow(), 0.075); g.mix(m, '#e4effc', metal=0.4, rough=0.3, h=0.0005); d = np.minimum(np.minimum(g.u, 1 - g.u) * g.part.size[0], (1 - g.v) * g.part.size[1]); A.trim(g, d, 0.012, '#e4ecf8', None, None, lc='#dfe8f6')
    def tab(u, v): a = (u - 0.5) * 0.40 * (1 + 0.15 * v); q = D.ring(yw - 0.02 - v * 0.0, a, off=0.04); y = yw - 0.02 - v * 0.60 - 0.035 * (1 - np.abs(u * 2 - 1)) * ss(0.8, 1, v); r = 0.0 + 0.150 * v; return np.stack([q[:, 0] * (1 + 0.4 * v), y, q[:, 2] + r], 1)
    tb = W.sheet(tab, 14, 50, (0.085, 0.62), 'tab', flip=True, paint=pf, tris=260); S0 = K.Surf(np.concatenate([D.V, sk.V, ov.V]), np.concatenate([D.F, sk.F + len(D.V), ov.F + len(D.V) + len(sk.V)])); V = tb.V.copy()
    for i, q in enumerate(V): h = S0.t.ray_cast((q[0], q[1], 1.2), (0, 0, -1), 2.0); V[i, 2] = (h[0][2] if h[0] is not None else q[2]) + 0.012
    tb.V = W.smooth(V, tb.F, 6, 0.5, pin_border=False); W.skirt_w(tb, D); P.append(tb)
    for s in (1, -1):  # 宫绦玉佩
        a = s * 0.52; q = D.ring(yw - 0.025, [a], off=0.055)[0]; L = [q + np.array([s * 0.004 * i, -0.045 * i, 0.011 * i]) for i in range(6)]; r = X.ribbon(L, 0.006, name='cord', paint=X.pcord('#e8f0fb'), m=1, tris=20); cp = Part('cord', *K.tube(K.resample(L, 14), 0.0035, 6), (0.022, 0.23), X.pcord('#e8f0fb'), tris=70)
        for o in [cp, X.pendant(L[3], 0.024, y=(0, 0, 1), z=(0, 1, 0), c='#9fd8ea'), X.bell(L[5] + np.array([0, -0.020, 0.004]), 0.015, paint=X.psilver()), X.tassel(L[5] + np.array([0, -0.036, 0.006]), 0.14, 0.010, '#8fbcee', cap=SILV)]: o.vv = (yw - o.V[:, 1]) / (yw - 0.04); W.skirt_w(o, D, v0=0.0); P.append(o)
    # —— 大袖 ——
    def pl(g): A.silk(g, WHITE); g.col = g.ramp(g.v ** 1.5, '#f2f7fd', '#d3e4f7', '#8fb9e8'); m = g.tile(pat.vine(), 0.14) * ss(0.25, 0.8, g.v); g.mix(m * 0.75, '#ffffff', h=0.0003, rough=0.3); A.trim(g, (1 - g.v) * g.part.size[1], 0.045, '#2f5f9e', SILV, pat.scrollband(), 0.09, metal=0.9, lc='#e8effa')
    for s in 'LR': sl = W.sleeve(D, s, 'sleeve' + s, -0.02, 1.02, r=lambda t: 0.050 + 0.042 * ss(0.2, 1.0, t), drop=lambda t: 0.30 * ss(0.40, 1.0, t) ** 1.3, full=0.10, frames=fr, wind=((0.0, 0.1, -0.3), 8, 1.0), paint=pl, tris=1150); P.append(sl)
    # —— 云肩：八瓣，银边，尖端坠铃 ——
    def py(g):
        A.silk(g, '#3c6fb4'); g.col = g.ramp(g.v, '#4f86cc', '#2c5796'); m = g.tile(pat.snow(), 0.10); g.mix(m * 0.9, '#e6f0fc', metal=0.4, rough=0.3, h=0.0005); d = (1 - g.v) * g.part.size[1]; A.trim(g, d, 0.026, '#e8eff9', '#7fa6d8', pat.scrollband(), 0.05, metal=0.0, lc='#d6e0ee'); A.trim(g, g.v * g.part.size[1], 0.010, '#dfe8f6', lc='#d6e0ee')
    n = 8; nu = 128; nv = 22; ua = np.arange(nu) / nu * TAU; pet = np.abs(np.cos(ua * n / 2)) ** 0.7; S1 = D.full
    dr = np.stack([np.sin(ua), 0 * ua, np.cos(ua)], 1); R = W.drape(S1, D.ring(ny + 0.004, ua), dr, np.linspace(0, 0.205, nv + 1), lambda t: 0.014 + 0.016 * np.sin(min(1, t * 1.4) * 1.57), down=0.9); V = np.zeros_like(R)
    for i in range(nu): t = np.linspace(0, 0.72 + 0.28 * pet[i], nv + 1) * nv; V[:, i] = np.stack([np.interp(t, np.arange(nv + 1), R[:, i, k]) for k in range(3)], 1)
    V = V.reshape(-1, 3); _, F, uv = K.grid(lambda u, v: np.zeros((len(u), 3)), nu, nv, closed=True); F, uv = F[:, ::-1], uv[:, ::-1]; V = W.smooth(V, F, 6, 0.5); V[:, 1] += 0.0; yp = D.bind(Part('yunjian', V, F, uv, (1.0, 0.18), py, tris=1000, dens=1.2)); P.append(yp)
    for k in range(n):
        i = (int(round(k / n * nu)) % nu) + nu * nv; q = V[i]; d = dr[i % nu]; b = X.bell(q + np.array([0, -0.018, 0]) + d * 0.006, 0.0125, paint=X.psilver(), tris=90); b.W = {a: np.full(len(b.V), w[i]) for a, w in yp.W.items()}; P.append(b)
    cb = W.band(D.trunk, D.ring(ny + 0.018, ra, off=0.012), w=0.050, h=0.004, close=True, off=0.012, name='collar', paint=pc, tris=240); P.append(D.bind(cb))
    # —— 头发 ——
    hr = me.hair('#9fb0cc', '#d2dcec', '#aac0e0', coll=[bod, yp, ov], rough=0.40); bun = hr.C + hr.dirv(math.pi, 1.02) * 0.118; ph = me.ph
    P.append(hr.sweep('top', (-1.95, 1.95), bun, ph, lift=lambda a: 0.020 * (1 - abs(a * 2 - 1) * 0.7), seed=4, nu=130, tris=820, freq=32))
    me.over(bun, n=12, w=0.020, lift=0.012)
    for k in (1, -1):  # 中分刘海扫过额角，胸前两缕长鬓
        me.parted(k, w=0.021, L=0.17, h=0.0095)
        q = 'L' if k > 0 else 'R'; me.lock(q, 0.98, 0.50, w=0.0165, h=0.0095, curl=0.06); me.lock(q, 1.24, 0.60, w=0.0145, wide=0.105, front=0.20, curl=0.06)
    # 后披发：一大片打底，外面压几缕
    fl = [hr.curtain('fall', 2.75, lambda x: 0.98 - 0.22 * x * x, narrow=0.20, width=0.115, pk=0.16, paint=ph, start=lambda x: 0.72 - 0.35 * x * x, seed=2, tris=900, off=0.012, keep=0.016), hr.curtain('fall2', 2.1, lambda x: 0.84 - 0.16 * x * x, narrow=0.20, width=0.10, pk=0.16, paint=ph, start=lambda x: 0.95 - 0.2 * x * x, seed=5, tris=700, off=0.026, keep=0.034, wave=0.014, rag=0.24)]; P += fl
    for i in range(6): x = (i + 0.5) / 6 * 2 - 1; th = math.pi + x * 0.85; r = me.rng.random(); p0 = hr.on(th, 0.78, 0.014); p1 = hr.on(th, 0.12, 0.038); p2 = hr.on(th, -0.32, 0.042); g_ = hr.grow(p2, nrm(np.array([-math.sin(th) * 0.10, -1, -0.10])), 0.62 + 0.24 * r, 24, grav=0.06, keep=0.045, curl=0.05, cf=6 + 2 * r, ph=r * 6, pull=(np.array([x * 0.09, J['hip'][1] - 0.1, hr.C[2] - 0.24]), 0.08)); hr.add(np.concatenate([[p0, p1], g_]), 0.021 + 0.007 * r, 0.009, 'back', taper=(0.10, 0.80, 1, 0.8, 0.03), col=r)
    # 发髻：双环
    for s in (1, -1):
        for r_, w in ((0.052, 0.013), (0.040, 0.010)): a = np.linspace(-0.4, TAU - 0.6, 18); Q = bun + np.stack([s * (0.026 + np.sin(a * 0.5) * 0.030 + r_ * 0.55 * (1 - np.cos(a)) * 0.6), 0.012 + r_ * np.sin(a) * 1.0 + 0.030, 0.0 + r_ * 0.35 * np.cos(a)], 1); hr.add(Q, w, 0.010, 'cap', up=lambda q: nrm(q - bun + np.array([0, 0.0, 0.03])), taper=(0.7, 1, 1, 0.7), col=0.5, n=13, k=7)
    a = np.linspace(0, TAU, 16); hr.add(bun + np.stack([np.cos(a) * 0.026, np.sin(a) * 0.012 + 0.010, np.sin(a) * 0.026], 1), 0.011, 0.010, 'cap', taper=(1, 1, 1, 1), col=0.4, n=12)
    me.hairdone(extra=fl)
    # —— 头饰：银冠、步摇 ——
    cr = []
    for k in range(6): a = math.pi / 2 + k / 6 * TAU; o = bun + np.array([0, 0.060, 0.034]); d = np.array([math.cos(a), math.sin(a), 0]); cr.append(K.tube([o, o + d * 0.024, o + d * 0.046], lambda t: 0.0036 * (1 - 0.8 * t), 6)); [cr.append(K.tube([o + d * 0.024, o + d * 0.024 + np.array([math.cos(a + s), math.sin(a + s), 0]) * 0.016], lambda t: 0.0024 * (1 - 0.7 * t), 5)) for s in (0.95, -0.95)]
    P.append(Part('crown', *K.merge(cr), (0.02 * len(cr), 0.05), X.psilver('#dbe6f5'), tris=420, cls=3).rigid('head')); P += X.gem(bun + np.array([0, 0.060, 0.038]), 0.0095, c='#2a7ad8', c2='#d8f8ff', bez='#e4ecf8', bone='head', name='cgem', sy=1.0, tris=120)
    bd = K.lathe([(0.030, -0.006), (0.034, -0.004), (0.034, 0.004), (0.030, 0.006)], 24); P.append(Part('bunring', X.place(bd[0], bun + np.array([0, 0.006, 0]), (0, 0.9, -0.3)), bd[1], bd[2], (0.2, 0.02), X.psilver('#dbe6f5'), tris=90, cls=3).rigid('head'))
    for s in (1, -1):
        q = hr.on(s * 1.25, 0.62, 0.020); e = bun + np.array([s * 0.02, 0.02, 0.01]); P.append(Part('pin', *K.tube([e, (q + e) / 2 + np.array([s * 0.01, 0.012, 0]), q], lambda t: 0.0030 + 0.0022 * (t > 0.9), 7), (0.02, 0.12), X.psilver('#dbe6f5'), tris=70, cls=3).rigid('head')); lkb = 'lock' + ('L' if s > 0 else 'R')
        for j in range(3): o = q + np.array([s * 0.004, -0.010 - 0.0 * j, 0.012 * (j - 1)]); P.append(Part('dr', *K.tube([o, o + np.array([0, -0.045 - 0.012 * (j == 1), 0])], 0.0014, 5), (0.01, 0.05), X.psilver('#e8f0fa'), tris=24, cls=3).rigid('head')); P.append(X.bell(o + np.array([0, -0.058 - 0.012 * (j == 1), 0]), 0.0075, paint=X.psilver('#e8f0fa'), bone='head', tris=70))
    # 背后飘带
    b0 = D.ring(yw + 0.02, [math.pi], off=0.05)[0]
    def pr(g): A.silk(g, '#cfe0f6', '#5a8fd2'); g.mix(g.tile(pat.snow(), 0.07) * ss(0.4, 0.9, g.v) * 0.8, '#ffffff', h=0.0003); d = np.minimum(np.minimum(g.u, 1 - g.u) * g.part.size[0], (1 - g.v) * g.part.size[1]); A.trim(g, d, 0.006, '#3a6cb0', lc='#dfe8f6')
    for s in (1, -1):
        Q = [b0 + np.array([s * (0.02 + 0.05 * t + 0.03 * math.sin(t * 5)), -0.92 * t, -0.03 - 0.26 * t + 0.02 * math.sin(t * 7 + s)]) for t in np.linspace(0, 1, 9)]; r = X.ribbon(Q, 0.060, (0, 0, -1), 'tail', pr, tris=200, curlx=0.05); W.skirt_w(r, D, v0=0.0); P.append(r)
    P += X.bow(b0 + np.array([0, 0.010, -0.012]), 0.165, z=(0, 0.12, -1), c='#4a80c4', c2='#e4ecf6', tilt=0.18, puff=0.34, droop=0.10, bone='spine', tris=460)
    P.append(Part('knot', *K.tube([b0 + np.array([-0.02, 0, 0]), b0 + np.array([0, 0, -0.012]), b0 + np.array([0.02, 0, 0])], 0.022, 10), (0.1, 0.05), pr, tris=80).rigid('spine'))
    # —— 鞋 ——
    def psh(g): A.silk(g, '#e6eefa', rough=0.5); g.mix(g.tile(pat.cloud(), 0.08), '#5f90d0', h=0.0004); A.trim(g, g.A['bd'], 0.010, '#33609f', lc='#dfe8f6')
    b, sh, so = W.boot(D, 'L', top=0.10, off=0.009, name='shoe', toe=0.022, paint=psh, tris=260); so.paint = lambda g: A.cloth(g, '#e2e6ee'); b.mir = sh.mir = so.mir = True; P += [b, sh, so]
    # —— 铃杖 ——
    rig = me.rig; rig.weapon('wep', 'R', (-3.0, 1.0, 0)); O = np.array([-3.0, 1.0, 0.0]); wp = []; z = lambda V: np.asarray(V)[:, [0, 2, 1]] * [1, -1, 1]  # y 轴 -> z 轴
    def add(name, m, size, paint, tris, cls=3, **k): V, F, uv = m; q = Part(name, z(V) + O, F, uv, size, paint, tris=tris, cls=cls, **k).rigid('wep'); P.append(q); return q
    def psf(g): A.metal(g, '#a9bfe0', rough=0.3); sp = (g.u * 1 + g.v * 9) % 1; g.mix(ss(0.10, 0.06, np.abs(sp - 0.5)), '#f2f7ff', h=0.0008); g.mix((g.n2(20, 20, 5) > 0.62) * 0.4, '#5f8fd0')
    add('staff', K.tube([[0, y, 0] for y in np.linspace(-0.92, 0.70, 24)], 0.0135, 10, up=(0, 0, 1)), (0.085, 1.62), psf, 220)
    for y, r in ((-0.93, 0.020), (-0.50, 0.021), (0.16, 0.022), (0.62, 0.026)): add('ring', K.lathe([(0.012, y - 0.022), (r, y - 0.014), (r * 1.12, y), (r, y + 0.014), (0.012, y + 0.022)], 16), (0.14, 0.05), X.psilver('#e2ebf8'), 90)
    add('spike', K.lathe([(0.012, -0.94), (0.016, -0.98), (0.001, -1.10)], 10), (0.08, 0.16), X.psilver('#dfe8f6'), 50)
    # 杖首：雪花大环、中央悬钟
    a = np.linspace(-math.pi / 2, 1.5 * math.pi, 61)[:-1]; R = 0.185; cy_ = 0.90; Q = np.stack([np.cos(a) * R, cy_ + np.sin(a) * R, 0 * a], 1)
    def prg(g): A.metal(g, '#cfdcf0', rough=0.24); g.mix(A.sample(pat.scrollband(), g.v * 14, (g.u * 2) % 1) * 0.8, '#6fa0dc', h=-0.0008); g.mix((np.abs(((g.u * 4) % 1) - 0.5) < 0.05) * 1.0, '#ffffff', h=0.0006)
    add('hoop', K.tube(Q, lambda t: 0.0125 + 0.008 * np.sin(t * math.pi) ** 2, 10, up=(0, 0, 1), flat=1.5, close=True), (0.10, 1.1), prg, 560)
    add('socket', K.lathe([(0.014, 0.640), (0.027, 0.652), (0.019, 0.668), (0.026, 0.684), (0.038, 0.706), (0.036, 0.722), (0.022, 0.734), (0.001, 0.738)], 18), (0.18, 0.11), X.pgold('#e6c070', pat.vine(), 0.05), 150)
    for k in (1, -1): add('arm', K.tube([[k * 0.012, 0.660, 0], [k * 0.052, 0.664, 0], [k * 0.078, 0.692, 0], [k * 0.070, 0.728, 0]], lambda t: 0.0085 - 0.0035 * t, 8, up=(0, 0, 1)), (0.05, 0.13), X.psilver('#e2ebf8'), 60)
    sp = []
    for k in range(6):
        an = math.pi / 2 + k / 6 * TAU
        if k == 3: continue
        d = np.array([math.cos(an), math.sin(an), 0]); o = np.array([0, cy_, 0]) + d * (R + 0.008); L = 0.125 if k == 0 else 0.085; sp.append(K.tube([o, o + d * L * 0.4, o + d * L], lambda t: 0.017 * (1 - t) ** 0.8 + 0.0006, 6, up=(0, 0, 1), flat=0.5)); [sp.append(K.tube([o + d * L * 0.15, o + d * L * 0.30 + np.array([math.cos(an + s), math.sin(an + s), 0]) * L * 0.40], lambda t: 0.0085 * (1 - t) + 0.0005, 5, up=(0, 0, 1), flat=0.5)) for s in (0.85, -0.85)]
    def pic(g): n_ = g.n3(40, 2); g.fill(g.ramp(np.clip(n_ + 0.3 * g.v, 0, 1), '#4f9ae8', '#a8dcff', '#f0fbff'), 0.10); g.emit[:] = 0.38 * (0.4 + 0.6 * g.v); g.aok = 0.4
    add('ice', K.merge(sp), (0.05 * len(sp), 0.12), pic, 520, cls=4, hard=True)
    P.append(X.chime(O + np.array([0, 0.0, 0.0]) + np.array([0, 0.0, 0.0]), 0.052, 0.10, name='bigbell', paint=X.pgold('#e6c070', pat.vine(), 0.05), tris=420)); bb = P[-1]; bb.V = z(bb.V - O + np.array([0, 0.845, 0])) + O; bb.rigid('wep'); add('bellpin', K.tube([[0, cy_ + R - 0.01, 0], [0, 0.94, 0]], 0.004, 6), (0.02, 0.15), X.psilver(), 40); add('clap', K.lathe([(0.001, 0.80), (0.012, 0.808), (0.014, 0.82), (0.008, 0.835), (0.001, 0.84)], 10), (0.05, 0.05), X.psilver(), 50)
    for s in (1, -1): b = X.bell(np.array([s * R * 0.94, cy_ - 0.055, 0]), 0.019, paint=X.pgold('#e6c070')); b.V = z(b.V) + O; b.rigid('wep'); P.append(b)
    for k in (1, -1):  # 杖上两条结带，末端坠流苏
        Q = [np.array([k * (0.014 + 0.030 * math.sin(t * 2.6)), 0.655 - 0.24 * t, 0.016 * math.sin(t * 5)]) for t in np.linspace(0, 1, 8)]; add('wcord', K.tube(Q, 0.0042, 6), (0.026, 0.25), X.pcord('#e4edf9', pitch=0.012), 56, cls=0); t = X.tassel(Q[-1], 0.15, 0.013, '#5f93d4', cap='#dfe8f6', d=(0, -1, 0), tris=110); t.V = z(t.V) + O; t.rigid('wep'); P.append(t)
    # —— 骨架 ——
    me.skirtbones(yw - 0.05); me.slv(); return me.done(y=0.13)
