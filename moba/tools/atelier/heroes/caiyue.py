"""裁月：剪纸客。黑衣朱甲，衣摆是一层层剪出花边的红纸，双手各握半把剪刀。"""
import math, numpy as np
import kit as K, paint as A, pat, wear as W, props as X
from kit import Part, TAU
from human import ss, nrm
from raster import noise
from looks import Look, edged, folds

INK, INK2, RED, DEEP, HOT, PAPER, GOLD = '#211a22', '#3a2c36', '#c9202c', '#6e0f1c', '#ff5040', '#fdf0e0', '#eab455'


def build(quick=False):
    def mark(fc, c, pt):  # 眉心剪一枚小月
        y = fc.c[1] + 0.037; q = [(0.0060 * math.cos(t), y + 0.0060 * math.sin(t)) for t in np.linspace(math.pi * 1.12, math.pi * 1.88, 9)]; c.drawPath(fc._taper(q, [0.0002, 0.0011, 0.0016, 0.0011, 0.0002]), pt('#d8202e', 1.0)); [c.drawPath(fc._taper([(k * 0.0255, fc.c[1] - 0.0165), (k * 0.0300, fc.c[1] - 0.0190)], [0.0009, 0.0002]), pt('#d8202e', 0.9)) for k in (1, -1)]
    def glove(g):
        J = me.J
        for sd in 'LR': d = nrm(J['hand' + sd] - J['fore' + sd]); t = (g.P - J['hand' + sd]) @ d; m = (np.linalg.norm(g.P - J['hand' + sd], axis=1) < 0.30) * (t > -0.09); g.mix(m * ss(0.098, 0.094, t), INK, rough=0.5); g.mix(m * ss(0.004, 0.0025, np.abs(t - 0.095)), RED, rough=0.4)
    me = Look(0, quick, skin='#fbe2d4', skinfn=glove, curl=(1.0, 1.0), hum=dict(muscle=0.50, weight=0.33, legs=1.11, shoulder=0.98), face=dict(lift=0.0050, hu=0.0116, browy=0) if False else dict(lift=0.0050, hu=0.0116), paint=dict(lip='#c8202e', lipk=0.95, shadow='#c8283a', shadowk=0.70, brow='#241820', liner='#1c1016', blush='#f07a7a', blushk=0.18, browa=0.16, mark=mark, wing=1.35), iris=dict(col=('#4a0a14', '#d02a34', '#ff9a80')), lash='#1c1016')
    H, D, J, P = me.H, me.D, me.J, me.P; ny = me.ny; yw = J['spine'][1] - 0.005; hipy = J['hip'][1]
    ed = lambda g: np.minimum((1 - g.v) * g.part.size[1], np.minimum(g.u, 1 - g.u) * g.part.size[0])
    def lace(g, d, c=PAPER, w=0.060, h=0.0004):  # 剪纸花边：外沿一线、一排镂空的月牙和小孔
        x = (g.mu + g.mv) if False else g.mu; k = (x / w) % 1 - 0.5; g.mix(ss(0.0045, 0.0032, np.abs(d - 0.0060)), c, h=h); r = np.hypot(k * w, d - 0.030); g.mix(ss(0.0175, 0.0163, r) * ss(0.0115, 0.0128, np.hypot(k * w, d - 0.0245)) * (d > 0.012), c, h=h); g.mix(ss(0.0050, 0.0038, np.hypot(k * w, d - 0.0225)) * 1.0, c, h=h); k2 = ((x / w) + 0.5) % 1 - 0.5; g.mix(ss(0.0042, 0.0030, np.hypot(k2 * w, d - 0.0175)), c, h=h); g.mix(ss(0.0085, 0.0070, np.abs(k2 * w) + np.abs(d - 0.044) * 0.55) , c, h=h)
    def rosette(g, x, y, r, c, k=1.0):  # 团花：外圈、八瓣、花心，都是镂空的线
        q = np.hypot(x, y); th = np.arctan2(x, y); pe = r * (0.60 + 0.24 * np.abs(np.cos(th * 4))); w = r * 0.055 + 0.0006; ln = lambda d, w_=w: ss(w_, w_ * 0.55, np.abs(d)); m = np.maximum.reduce([ln(q - r), ln(q - r * 0.88, w * 0.55), ln(q - pe), ss(1, 0.8, np.hypot((q - r * 0.42) / (r * 0.20), np.sin(th * 4) * q / (r * 0.30) / 1.0)) * (np.cos(th * 8) > -0.2), ss(r * 0.15, r * 0.12, q)]); g.mix(m * k, c, rough=0.55, metal=0, h=0.0004)
    # —— 贴身：黑缎无袖短衣，前襟嵌朱红剪纸片 ——
    def pt(g):
        A.silk(g, INK, INK2, rough=0.46); folds(g, 0.40, 11); fr = g.P[:, 2] > me.cz; w_ = 0.046 + 0.052 * ss(yw, ny - 0.05, g.P[:, 1]); x = g.P[:, 0]; ax = np.abs(x); m = ss(w_, w_ - 0.0015, ax) * fr; g.mix(m, RED, rough=0.42)
        for cy, r in ((J['chest'][1] + 0.120, 0.050), (J['chest'][1] + 0.020, 0.034), (J['chest'][1] - 0.056, 0.025)): rosette(g, x, g.P[:, 1] - cy, r, PAPER, m)
        g.mix(ss(0.0050, 0.0036, np.abs(ax - w_)) * fr, GOLD, metal=1, rough=0.28, h=0.0014); g.mix(ss(0.0022, 0.0012, np.abs(ax - w_ + 0.0095)) * fr, PAPER, h=0.0003); A.trim(g, g.A['bd'], 0.012, RED, lc=GOLD)
    top = me.top('top', yw - 0.05, up=0.004, arm=0.40, off=0.008, paint=pt, tris=950)
    def pl(g): A.cloth(g, '#241c26', '#181219', rough=0.62); folds(g, 0.55, 13); a = np.abs(np.abs(me.ang(g.P)) - 1.55); g.mix(ss(0.0055, 0.0040, a * 0.09) * (g.P[:, 1] > J['legL'][1] - 0.02) * 0, RED)
    leg = me.pants('legs', hipy + 0.02, 0.30, off=0.007, bag=0.0, paint=pl, tris=900)
    # —— 过膝长靴：朱红靴筒、黑色靴头、系带 ——
    def pb(g):
        A.leather(g, '#8a1420', rough=0.42); g.mul(0.86 + 0.25 * ss(0.05, 0.50, g.P[:, 1])); folds(g, 0.5, 17); toe = ss(0.125, 0.137, g.P[:, 2]) * (g.P[:, 1] < 0.09); g.mix(toe, INK, rough=0.35, h=0.0010); f = g.P[:, 2] > J['footL'][2]; x = g.P[:, 0] - (J['footL'][0] + 0.006); y = g.P[:, 1]; lz = np.abs(((y + np.abs(x) * 0.55) / 0.034) % 1 - 0.5) * 0.034; g.mix(ss(0.0042, 0.0028, lz) * (np.abs(x) < 0.021) * f * (y > 0.10) * (y < 0.42), PAPER, h=0.0014); g.mix(ss(0.0032, 0.0022, np.abs(np.abs(x) - 0.022)) * f * (y > 0.095) * (y < 0.43), GOLD, metal=1, h=0.0014)
    me.boots(top=0.60, off=0.012, flare=0.010, sole='#1a1216', paint=pb, toe=0.014, tris=560)
    zg = lambda n, h: (lambda a: h * (2 * abs(((a / TAU * n) % 1) - 0.5)))
    me.wrap('leg', 'L', 0.66, 0.90, off=0.028, flare=(0.004, 0.010), paint=lambda g: (A.silk(g, RED, DEEP), lace(g, (1 - g.v) * g.part.size[1], w=g.part.size[0] / 6), g.mix(ss(0.005, 0.004, g.v * g.part.size[1]), GOLD, metal=1, h=0.001)), edge=lambda a: 0.10 * abs(((a / TAU * 6) % 1) - 0.5) * 2, tris=230, name='cuffb', mir=True, nu=48)
    # —— 衣摆：两层红纸，后长前短，下沿剪成尖角 ——
    ba = lambda a: np.abs((a + math.pi) % TAU - math.pi); tri = lambda a, n: 2 * np.abs(((a * n / TAU) % 1) - 0.5)
    def ps1(g): A.silk(g, RED, rough=0.5); g.col = g.ramp(g.v ** 1.2, '#8e1522', '#c41e2b', '#e0303a'); m = g.tile(pat.paper(), 0.30); g.mix(m * ss(0.24, 0.42, g.v) * ss(0.070, 0.078, ed(g)) * 0.92, PAPER, rough=0.6, h=0.0003); lace(g, ed(g))
    s1 = me.skirt('tail1', yw - 0.005, lambda a: 0.34 + 0.46 * ss(1.0, 2.8, ba(a)) + 0.045 * tri(a, 14), lambda a: 0.14 + 0.15 * ss(1.0, 3.0, ba(a)), th=(0.95, TAU - 0.95), nu=126, nv=64, off=0.016, full=0.09, wav=7, coll=[leg], wind=((0.1, 0.1, -0.6), 24, 1.0), paint=ps1, tris=1500)
    def ps2(g): A.silk(g, INK, '#4a1a26', rough=0.45); g.mix(g.tile(pat.paper(), 0.22) * ss(0.060, 0.066, ed(g)) * 0.85, '#d8323a', rough=0.5, h=0.0004); lace(g, ed(g), '#ff5a4a', 0.052)
    s2 = me.skirt('tail2', yw + 0.004, lambda a: 0.17 + 0.17 * ss(0.8, 2.6, ba(a)) + 0.036 * tri(a, 18), lambda a: 0.12 + 0.07 * ss(0.8, 2.6, ba(a)), th=(0.48, TAU - 0.48), nu=126, nv=40, off=0.028, full=0.09, wav=8, coll=[s1], wind=((0.1, 0.1, -0.5), 14, 1.0), paint=ps2, tris=1000)
    S0 = me.surf(leg, top, s1, s2)
    def ptab(g):  # 前襟一条白纸，剪出团花和鱼尾
        g.fill(PAPER, 0.62); W0, L0 = g.part.size; x = (g.u - 0.5) * W0; y = g.v * L0; A.sample(pat.peony(), 0, 0) if False else None
        for cy, r in ((0.095, 0.036), (0.200, 0.043), (0.315, 0.036)): q = np.hypot(x, y - cy); th = np.arctan2(x, y - cy); g.mix(ss(r, r - 0.0014, q) * ss(r * 0.86, r * 0.86 + 0.0014, q), RED); pe = r * 0.76 * (0.62 + 0.38 * np.abs(np.cos(th * 4))); g.mix(ss(pe, pe - 0.0014, q), RED); g.mix(ss(0.0016, 0.0008, np.abs(q - pe * 0.62)), PAPER); g.mix(ss(r * 0.20, r * 0.20 - 0.0014, q), PAPER); g.mix(ss(r * 0.10, r * 0.10 - 0.001, q), RED)
        d = np.minimum((1 - g.v) * L0, np.minimum(g.u, 1 - g.u) * W0); g.mix(ss(0.0085, 0.0072, d), RED); g.mix(ss(0.0026, 0.0016, np.abs(d - 0.0125)), RED); g.mix(ss(0.0026, 0.0016, np.abs(d - 0.0015)), GOLD, metal=1, h=0.0012)
    me.tab('front', yw - 0.01, 0.125, 0.43, S0, paint=ptab, tip=0.055, flare=0.22, off=0.014, tris=230, out=0.09)
    # —— 腰：黑漆皮腰封、朱绳、团花扣 ——
    def pw(g): A.leather(g, '#2a1c22', rough=0.34); d = (0.5 - np.abs(g.v - 0.5)) * g.part.size[1]; g.mix(ss(0.0065, 0.0050, d), GOLD, metal=1, rough=0.27, h=0.0016); m = g.tile(pat.scrollband(), 0.115, g.part.size[1] * 0.80, dv=0.12) * ss(0.012, 0.015, d); g.mix(m, '#e03a3e', rough=0.35, h=0.0009)
    me.belt(yw + 0.030, w=0.110, paint=pw, surf=me.surf(top), off=0.015, h=0.007, tris=400); me.belt(yw - 0.030, w=0.026, paint=lambda g: (A.silk(g, RED, '#e8443e'), folds(g, 0.5, 30), g.mix(ss(0.0042, 0.0030, np.abs(g.v - 0.5) * g.part.size[1]), GOLD, metal=1, h=0.001)), surf=me.surf(top, s2), off=0.020, h=0.007, name='sash', tris=220, tilt=-0.03)
    c0 = D.ring(yw + 0.026, [0.0], off=0.038)[0]; fl = [((0.050 + 0.009 * math.cos(8 * t)) * math.sin(t), (0.050 + 0.009 * math.cos(8 * t)) * math.cos(t)) for t in np.linspace(0, TAU, 49)[:-1]]
    def pfl(g): r = g.A['r']; A.gold(g, GOLD); x, y = (g.u - 0.5) * g.part.size[0], (g.v - 0.5) * g.part.size[1]; th = np.arctan2(x, y); q = np.hypot(x, y); pe = 0.040 * (0.72 + 0.28 * np.abs(np.cos(th * 4))); g.mix(ss(pe, pe - 0.0012, q), RED, metal=0.1, rough=0.2, h=-0.0008); g.mix(ss(0.0016, 0.0009, np.abs(q - pe * 0.66)) + ss(0.0014, 0.0008, np.abs(np.sin(th * 4)) * q) * (q > 0.017) * (q < pe * 0.95), GOLD, metal=1, rough=0.25)
    me.plate('medal', fl, c0, bulge=0.010, th=0.009, bend=2.0, bone='spine', paint=pfl, tris=230, curve=False); P += X.gem(c0 + [0, 0, 0.010], 0.0135, c='#e02030', c2='#ffc0a0', bez=GOLD, bone='spine', name='wgem', tris=130, sy=1.0)
    for a, k in ((0.62, 0), (0.86, 1)): q = D.ring(yw - 0.032, [a], off=0.052)[0]; o = X.tassel(q + [0.004, -0.012 - 0.02 * k, 0.006], 0.17 - 0.03 * k, 0.010, (RED, PAPER)[k], cap=GOLD); o.vv = (yw - o.V[:, 1]) / (yw - 0.04); W.skirt_w(o, D, v0=0.0); P.append(o)
    # —— 手臂：长手套、朱漆护腕 ——
    me.bare('arms', lambda V: np.minimum(me.aw(V) - 0.30, 0.2), tris=520, dens=0.8, paint=lambda g: (me.pskin(g),))
    def psl(g): A.silk(g, INK, INK2, rough=0.45); folds(g, 0.5, 18); d = np.minimum(g.v, 1 - g.v) * g.part.size[1]; A.trim(g, d, 0.009, RED, lc=GOLD)
    def pbr(g):
        n = g.n3(14, 3, 4); g.fill(g.ramp(g.v, '#d42a34', '#a01522'), 0.2); g.mul(0.85 + 0.28 * n); g.metal[:] = 0.2; L = g.part.size[1]; m = g.tile(pat.paper(), 0.125) * ss(0.14, 0.17, g.v) * ss(0.88, 0.85, g.v); g.mix(m, '#ffd890', metal=0.9, rough=0.28, h=0.0012); [g.mix(ss(w_, w_ - 0.0015, np.abs(g.mv - q_)), GOLD, metal=1, rough=0.25, h=0.002) for q_, w_ in ((0.008, 0.007), (L - 0.008, 0.007), (L * 0.13, 0.0022), (L * 0.89, 0.0022))]
    for sd in 'LR':
        me.wrap('arm', sd, 0.62, 1.02, off=0.006, paint=psl, tris=190, name='slv', nv=10); me.wrap('fore', sd, -0.04, 0.35, off=0.0065, paint=psl, tris=170, name='slv2', nv=8); me.wrap('fore', sd, 0.24, 0.96, off=0.010, paint=pbr, cls=3, flare=(0.016, 0.004), tris=300, name='brace', edge=lambda a: 0.0)
        kx = 1 if sd == 'L' else -1; d = nrm(J['hand' + sd] - J['fore' + sd]); o = J['fore' + sd] * 0.70 + J['hand' + sd] * 0.30 + np.array([kx * 0.050, 0.012, 0.0])
        for i in range(3): nz = nrm(np.array([kx, 0.35, 0.0]) - d * np.dot([kx, 0.35, 0.0], d)); y_ = nrm(-d * 0.9 + nz * (0.45 + 0.10 * i)); me.plate('fin', [(0, -0.01), (0.020, 0.010), (0.014, 0.060), (0.0, 0.110 - 0.012 * i), (-0.014, 0.060), (-0.020, 0.010)], o + d * (0.030 * i), z=nrm(np.cross(np.cross(y_, nz), y_)), y=y_, bulge=0.005, th=0.003, two=True, bend=0, paint=lambda g: (g.fill(RED, 0.35), g.mix(ss(0.0030, 0.0018, np.abs(g.u - 0.5) * g.part.size[0]), GOLD, metal=1), g.mix(ss(0.84, 0.88, g.A['r']), PAPER)), tris=46, m=3, n=24, cls=0, curve=False, bone='fore' + sd)
    # —— 肩甲：折纸，朱红外层、白纸衬里 ——
    def pfold(g):
        r = g.A['r']; x = (g.u - 0.5) * g.part.size[0]; y = g.v * g.part.size[1]; b = (g.A['bk'] > 0.5) * 1.0; g.fill('#d3222d', 0.30); g.mul(np.where(x > 0, 1.12, 0.78)); g.metal[:] = 0.12; g.mix(ss(0.0030, 0.0018, np.abs(np.abs(x) - (0.44 - 0.0) * 0.052 * ss(0.0, 0.05, y) * ss(g.part.size[1], g.part.size[1] * 0.55, y))) * (1 - b), PAPER, rough=0.5, h=0.0004); g.mix(ss(0.0026, 0.0014, np.abs(x)), '#ff9a80', h=0.0012); g.mix(ss(0.86, 0.90, r), PAPER, rough=0.5, metal=0); g.mix(ss(0.955, 0.965, r), GOLD, metal=1, rough=0.26, h=0.0010); g.mix(b * ss(0.86, 0.82, r), '#7a121e', rough=0.6, metal=0); g.aok = 0.45; g.cav = 0.0
    fold = lambda L, w: [(0, -0.03), (w * 0.60, 0.0), (w, L * 0.42), (w * 0.60, L * 0.74), (0, L), (-w * 0.60, L * 0.74), (-w, L * 0.42), (-w * 0.60, 0.0)]
    for sd, kx, sc in (('L', 1, 1.10), ('R', -1, 0.90)):
        o = J['arm' + sd] + np.array([kx * -0.022, 0.058, 0.0])
        for j, (dn, L, w_, up_) in enumerate(((0.95, 0.205, 0.074, -0.012), (0.55, 0.165, 0.070, 0.010), (0.12, 0.120, 0.060, 0.030))):  # 从下往上三层
            for i in ((-1, 1) if j == 0 else (0,) if j == 2 else (-1, 0, 1)):
                a = i * (0.62 if j == 0 else 1.0); d = nrm(np.array([kx * math.cos(a), -dn, math.sin(a) * 0.95])); nz = nrm(np.array([kx * math.cos(a) * dn, 1.0, math.sin(a) * dn * 0.9])); me.plate(f'pf{sd}{i + 1}{j}', fold(L * sc * (1 if i == 0 else 0.92), w_ * sc), o + nz * up_ + np.array([0, 0, 0.012 * i]), z=nz, y=d, bulge=0.022, th=0.0025, two=True, dome=1.0, bend=0.0, paint=pfold, low=(2, 16), m=6, n=48, cls=0, curve=False, W_={'clav' + sd: 0.45, 'arm' + sd: 0.55})
        g_ = X.gem(o + np.array([kx * 0.030, 0.062, 0.0]), 0.018 * sc, z=(kx * 0.45, 0.88, 0.1), y=(0, 0, 1), c='#e02030', c2='#ffc0a0', bez=GOLD, sy=1.0, tris=120, name='sg'); P += g_; [setattr(p_, 'W', {'clav' + sd: np.full(len(p_.V), 0.45), 'arm' + sd: np.full(len(p_.V), 0.55)}) for p_ in g_]
    # —— 红围脖，后面两条长带 ——
    def scarf(g): A.cloth(g, '#d0242e', '#8e1420'); g.h += 0.0022 * np.sin(g.mu * 230 + 2.4 * g.n3(18, 3, 2)); g.mix(g.tile(pat.petals(), 0.12) * 0.45, '#ff8a70', h=0.0002)
    Sb = me.surf(top); me.collar(w=0.085, y=0.012, paint=scarf, off=0.022, tris=300, name='scarf', surf=Sb); me.collar(w=0.050, y=-0.020, paint=scarf, off=0.036, tris=240, name='scarf2', surf=Sb)
    # —— 头发：齐刘海、高马尾，发梢染红 ——
    hr = me.hair('#120d13', '#2a1c26', '#a3202e', coll=[top], fr=0.062, vol=0.011, rough=0.30); base = hr.C + hr.dirv(math.pi, 0.95) * 0.126; dk = lambda g: A.hair(g, '#120d13', '#2e2028', rough=0.30); P.append(hr.sweep('front', (-1.85, 1.85), base, dk, lift=0.017, nu=130, tris=820, freq=30, seed=2)); P.append(hr.sweep('rear', (1.7, TAU - 1.7), base, dk, start=lambda a: -0.60, lift=0.006, nu=90, tris=420, freq=24, seed=5))
    me.ph = dk
    me.fringe(n=8, span=0.66, L=0.050, w=0.0170, sweep=0.10, jag=0.5); me.lock('L', 0.96, 0.36, w=0.0150, wide=0.085, front=0.22, curl=0.03); me.lock('R', 0.96, 0.36, w=0.0150, wide=0.085, front=0.22, curl=0.03); me.lock('L', 1.12, 0.26, w=0.0110, wide=0.100, front=0.18, curl=0.05); me.lock('R', 1.12, 0.26, w=0.0110, wide=0.100, front=0.18, curl=0.05)
    me.tail(base + np.array([0, 0.012, -0.012]), n=10, L=1.02, w=0.0250, h=0.011, up=0.55, back=-1.0, spread=0.26, rad=0.017, grav=0.12, keep=0.05, curl=0.05, cf=5, rag=0.30, seg=24); hb = [base + np.array([0, 0.02, -0.05]), base + np.array([0, -0.22, -0.19]), base + np.array([0, -0.50, -0.22])]; me.hairdone(hb=hb, seg=0.046, back=lambda g: (dk(g), g.mix(ss(0.40, 0.95, g.v + 0.10 * (g.n2(260, 3, 3) - 0.5)) * 0.92, '#c02632')))
    a = np.linspace(0, TAU, 20); P.append(Part('hring', *K.tube(base + np.stack([np.cos(a) * 0.024, np.sin(a) * 0.022 + 0.008, np.sin(a) * 0.010 - 0.010], 1)[:-1], 0.0105, 8, close=True), (0.06, 0.15), X.pgold(GOLD, pat.scrollband(), 0.04), tris=120, cls=3).rigid('head'))
    def prb(g): A.silk(g, RED, '#f04a44'); d = np.minimum(g.u, 1 - g.u) * g.part.size[0]; g.mix(ss(0.0042, 0.0030, d), PAPER); g.mix(ss(0.0016, 0.0008, np.abs(d - 0.0085)), GOLD, metal=0.8, h=0.0005)
    for k in (1, -1):
        b0 = base + np.array([k * 0.014, 0.012, -0.016]); lp = [b0, b0 + np.array([k * 0.075, 0.075, -0.010]), b0 + np.array([k * 0.140, 0.050, -0.020]), b0 + np.array([k * 0.080, -0.012, -0.018]), b0]; P.append(X.ribbon(lp, 0.046, (0, 0, -1), 'bow', prb, tris=110, bone='head', curlx=0.05))
        Q = [b0 + np.array([k * (0.05 + 0.13 * t + 0.03 * math.sin(t * 6)), 0.03 * math.sin(t * 3) - 0.66 * t, -0.03 - 0.12 * t]) for t in np.linspace(0, 1, 11)]; r = X.ribbon(Q, 0.044, (0, 0, -1), 'hrib', prb, tris=150, curlx=0.05); y = r.V[:, 1]; t = ss(base[1] - 0.02, base[1] - 0.25, y); r.W = {'head': 1 - t, 'hair': t * (1 - ss(0.5, 1, t)), 'hair2': t * ss(0.5, 1, t)}; P.append(r)
    # 发侧一朵剪纸团花
    o = hr.on(1.02, 0.52, 0.030); nz = nrm(o - hr.C); pf = [((0.042 + 0.010 * math.cos(6 * t)) * math.sin(t), (0.042 + 0.010 * math.cos(6 * t)) * math.cos(t)) for t in np.linspace(0, TAU, 37)[:-1]]
    def pfw(g): r = g.A['r']; x, y = (g.u - 0.5) * g.part.size[0], (g.v - 0.5) * g.part.size[1]; th = np.arctan2(x, y); q = np.hypot(x, y); g.fill('#e02a34', 0.4); g.mix(ss(0.0015, 0.0008, np.abs(np.sin(th * 3)) * q) * (q > 0.012), '#8e1420'); g.mix(ss(0.90, 0.94, r) + ss(0.0016, 0.0008, np.abs(q - 0.026 - 0.006 * np.cos(6 * th))), PAPER)
    me.plate('hflower', pf, o, z=nz, bulge=0.012, th=0.004, paint=pfw, tris=190, cls=0, curve=False, bone='head'); P += X.gem(o + nz * 0.013, 0.012, z=nz, c='#ffb040', c2='#fff4c0', bez=GOLD, bone='head', sy=1.0, tris=120, name='hg'); P += [X.tassel(o + np.array([0.004 + 0.012 * j, -0.030, 0.004]), 0.13 - 0.03 * j, 0.0065, RED, cap=GOLD, bone='head', tris=90) for j in range(2)]
    # —— 半把剪刀 ×2 ——
    for bone, sd in (('wep', 'R'), ('off', 'L')):
        me.weapon(bone, sd); bl = [(0.012, 0.07), (0.032, 0.17), (0.041, 0.34), (0.034, 0.54), (0.012, 0.72), (-0.026, 0.88), (-0.031, 0.72), (-0.036, 0.52), (-0.040, 0.32), (-0.032, 0.16), (-0.014, 0.07)]
        def pbl(g):
            A.metal(g, '#d2d8e4', rough=0.22, brush=0.6); x = (g.u - 0.5) * g.part.size[0]; y = g.v * g.part.size[1]; r = g.A['r']; e = ss(0.70, 0.92, r) * (x < 0.004); g.mix(e, '#f8fbff', rough=0.12, metal=1); sp = np.interp(y, [0.0, 0.10, 0.27, 0.47, 0.65, 0.81], [0.012, 0.010, 0.018, 0.012, -0.008, -0.045]) - 0.0; m = ss(0.0165, 0.0150, np.abs(x - sp + 0.002)) * (y < 0.66) * (y > 0.02); g.mix(m, '#c01c28', metal=0.25, rough=0.22, h=-0.0006); g.mix(A.sample(pat.scrollband(), y / 0.13, (x - sp + 0.0185) / 0.033) * m, '#ffd890', metal=0.95, rough=0.28, h=0.0006); g.mix(ss(0.0021, 0.0012, np.abs(np.abs(x - sp + 0.002) - 0.0170)) * (y < 0.67) * (y > 0.015), GOLD, metal=1, h=0.0008)
        b_ = me.plate('blade' + sd, bl, [0, 0, 0], z=(1, 0, 0), y=(0, 1, 0), bulge=0.0085, th=0.0, two=True, dome=1.4, paint=pbl, tris=300, m=6, n=64, cls=3, bone=bone); P.remove(b_); me.held(b_); [me.held(q) for q in X.gem([0.012, 0.115, 0], 0.021, z=(1, 0, 0), y=(0, 1, 0), c='#e02030', c2='#ffc0a0', bez=GOLD, sy=1.0, tris=130, name='piv') + X.gem([-0.012, 0.115, 0], 0.021, z=(-1, 0, 0), y=(0, 1, 0), c='#e02030', c2='#ffc0a0', bez=GOLD, sy=1.0, tris=130, name='piv')]
        def cord(g): k = ((g.mv / 0.016 + g.u) % 1); A.silk(g, '#b01a26', DEEP); g.h += 0.0016 * np.sin(k * math.pi); g.mul(0.75 + 0.35 * np.sin(k * math.pi)); g.mix((g.v < 0.05) + (g.v > 0.95), GOLD, metal=1, rough=0.26)
        me.w('grip', K.tube([[0, y, 0.004 * math.sin(y * 20)] for y in np.linspace(-0.075, 0.095, 9)], lambda t: 0.0150 + 0.004 * np.exp(-((t - 0.95) / 0.07) ** 2) + 0.004 * np.exp(-((t - 0.05) / 0.07) ** 2), 10), (0.09, 0.17), cord, 130, cls=0); t = np.linspace(0, TAU, 27)[:-1]; me.w('ring', K.tube(np.stack([0 * t, -0.150 + 0.074 * np.cos(t), 0.010 + 0.052 * np.sin(t)], 1), lambda q: 0.0118 + 0.003 * np.cos(q * TAU) , 9, close=True), (0.07, 0.42), lambda g: (A.metal(g, '#c8ced8', rough=0.25), g.mix((np.abs(((g.v * 6) % 1) - 0.5) < 0.30) * 1.0, '#c01c28', metal=0.2, rough=0.25), g.mix(ss(0.05, 0.03, np.abs(np.abs(((g.v * 6) % 1) - 0.5) - 0.30)), GOLD, metal=1, h=0.001)), 230)
        q = X.tassel([0, 0, 0], 0.20, 0.011, RED, cap=GOLD, tris=130); q.V = q.V + [0, -0.232, 0.0]; me.held(q)
    me.skirtbones(yw - 0.04, 0.20, 0.13, 0.30); return me.done(y=0.12)
