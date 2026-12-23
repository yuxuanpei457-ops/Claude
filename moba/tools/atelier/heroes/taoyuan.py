"""陶垣：筑窑人。陶土烧成的巨人，胸口是炉膛，青瓷护甲碎过又用金子补好，身上画着彩陶的旋涡纹。"""
import math, functools, numpy as np
import kit as K, paint as A, pat, wear as W, props as X
from kit import Part, TAU
from human import ss, nrm
from raster import cells, noise
from looks import Look, edged, folds

CLAY, CLAY2, DARK, TEAL, SEA, PALE, GOLD, FIRE, HOT, ROPE = '#b0633a', '#8a4526', '#3c1f14', '#1f7f78', '#4fb3a2', '#b9e6d6', '#e4b04c', '#ff7a1e', '#ffd36a', '#cda667'


@functools.lru_cache(None)
def whorl():
    """彩陶旋涡：同心圆眼，四条弧带甩向邻近的眼"""
    t = pat.Tile(); C = [(0.25, 0.25, 1), (0.75, 0.75, 1), (0.75, 0.25, -1), (0.25, 0.75, -1)]
    for x, y, d in C:
        t.dot(x, y, 0.030); t.dot(x, y, 0.062, w=0.017); t.dot(x, y, 0.096, w=0.012)
        for k in range(2):
            a0 = k * math.pi + (0.4 if d > 0 else 1.2); u = np.linspace(0, 1, 26)
            for r0, w0 in ((0.125, 0.026), (0.160, 0.014)): r = r0 + 0.135 * u ** 1.6; a = a0 + d * u * 2.5; t.taper(np.stack([x + np.cos(a) * r, y + np.sin(a) * r], 1), w0, 0.006)
    return t.arr()


@functools.lru_cache(None)
def zig():
    """折线带：横向连续"""
    t = pat.Tile(256, 128); t.poly([(0, 0.0), (0.5, 0.0), (0.25, 0.46)]); t.poly([(0.5, 0.0), (1.0, 0.0), (0.75, 0.46)]); t.poly([(0.0, 1.0), (0.25, 0.54), (0.5, 1.0)]); t.poly([(0.5, 1.0), (0.75, 0.54), (1.0, 1.0)]); return t.arr()


def crack(g, sc, seed, w=0.07, warp=0.016):
    """泥胎裂纹：返回到裂缝中心的距离场（0..1，1 为裂缝）"""
    q = g.P + warp * (np.stack([g.n3(14, seed + 1, 3), g.n3(14, seed + 2, 3), g.n3(14, seed + 3, 3)], 1) - 0.5); e = cells(q, sc, seed); return ss(w, w * 0.15, e[:, 1] - e[:, 0]), e


def mud(g, c=CLAY, rings=1.0):
    """陶土：颗粒、手拉坯的一圈圈指痕、烧成的深浅"""
    A.clay(g, c); n = g.n3(4.5, 21, 4); g.col = g.col * (0.72 + 0.55 * n)[:, None]; y = g.P[:, 1] + 0.012 * g.n3(9, 5, 2); r = np.sin(y * 210); g.h += 0.0011 * r * rings; g.mul(1 + 0.05 * r * rings); g.wear = 0.8


def fire(g, m, k=1.0):
    """裂缝里透出来的火"""
    g.mix(np.clip(m * 1.0, 0, 1), FIRE, rough=0.5, metal=0, emit=0.95 * k, h=-0.006); g.mix(ss(0.55, 1.0, m), HOT, emit=1.0 * k)


def kintsugi(g, sc=11, seed=3, k=1.0):
    """金缮：青瓷碎过的地方用金线补起来"""
    m, e = crack(g, sc, seed, 0.050, 0.020); s = m * (noise(g.P, 7, seed + 9, 2) > 0.44) * k; g.mix(s, GOLD, rough=0.24, metal=1, h=0.0020); return s


def celadon(g, t=None, sc=11, seed=3, gold=1.0, c=(TEAL, SEA, PALE)):
    n = g.n3(4.5, seed, 4); t = g.v if t is None else t; g.fill(g.ramp(np.clip(1.0 - t * 0.95 + 0.45 * (n - 0.5), 0, 1), *c), 0.10); g.mul(0.86 + 0.26 * g.n3(20, seed + 1, 3)); e = cells(g.P, 46, seed); g.mix(ss(0.05, 0.0, e[:, 1] - e[:, 0]) * 0.34, '#0e3a3c', h=-0.0002); g.wear = 0.4; (kintsugi(g, sc, seed) if gold else None)


def build(quick=False):
    def facep(g):  # 泥胎的脸：彩陶脸谱线、额心一点火
        P = g.P; J = me.J; e = me.ey; m = J['mouth']; x = np.abs(P[:, 0]); fr = P[:, 2] > m[2] - 0.05; mud(g, CLAY, 0.5); y = P[:, 1] - e
        g.mix(ss(0.0042, 0.0028, np.abs(y + 0.020 + 0.30 * (x - 0.030) + 0.6 * np.maximum(0, x - 0.04))) * (x > 0.020) * (x < 0.072) * fr, DARK, h=-0.0005); g.mix(ss(0.0036, 0.0024, np.abs(y + 0.032 + 0.34 * (x - 0.030) + 0.6 * np.maximum(0, x - 0.04))) * (x > 0.026) * (x < 0.066) * fr, PALE, h=-0.0005); g.mix(ss(0.0040, 0.0026, x) * (y > 0.012) * (y < 0.060) * fr, PALE, h=-0.0004)
        for y0 in (0.034, 0.046): g.mix(ss(0.0030, 0.0018, np.abs(y - y0 - 0.25 * x)) * (x > 0.008) * (x < 0.044) * fr, DARK, h=-0.0005)
        c, _ = crack(g, 26, 5, 0.09); fire(g, c * ss(0.040, 0.075, x) * (noise(P, 16, 3, 2) > 0.56), 0.8); g.mix(ss(0.030, 0.012, np.linalg.norm((P[:, :2] - np.stack([np.sign(P[:, 0]) * 0.034, np.full(g.n, e)], 1)) / [1.2, 0.8], axis=1)) * fr * 0.55, '#d8501a', emit=0.25)
    me = Look(1, quick, skin='#b0633a', skinfn=facep, curl=(1.0, 1.0), hands=False, hum=dict(muscle=1.0, weight=0.95, height=1.86, head=1.02, hand=1.62, foot=1.30, neck=0.55, neckr=1.45, shoulder=1.30, chest=1.26, waist=1.20, hips=1.12, armr=1.42, legr=1.30, legs=0.86, torso=1.02, arm=1.02, abd=0.66, elbow=0.62), targets={'head/head-square': 1.0, 'head/head-oval': 0.0, 'chin/chin-triangle': 0.0, 'chin/chin-bones-out': 0.8, 'chin/chin-width-max': 0.6, 'nose/nose-point-width-less': 0.0, 'nose/nose-width1-min': 0.0, 'nose/nose-width2-min': 0.0, 'nose/nose-width3-min': 0.0, 'nose/nose-flaring-decr': 0.0, 'nose/nose-scale-horiz-decr': 0.0},
              face=dict(w=0.0200, hu=0.0074, hl=0.0046, lift=0.0050, nosew=1.12, mouthw=1.02, jaw=1.10, smile=-0.0030, lipu=0.8, lipl=0.8), paint=dict(brow='#5a2c18', browt=0.0010, lip='#8a4426', lipk=0.7, shadow='#5a2a18', liner='#2a120a', blushk=0.0, linerk=1.0, browa=0.2), iris=dict(col=('#ff7a10', '#ffc040', '#fff6c0')), lash='#2a120a')
    H, D, J, P = me.H, me.D, me.J, me.P; ny = me.ny; yw = J['spine'][1] - 0.030; cy_ = J['chest'][1]; hipy = J['hip'][1]; cz = me.cz
    P[1 if P[1].name == 'eyes' else 0].paint = P[1 if P[1].name == 'eyes' else 0].paint; [setattr(p, 'paint', (lambda f: lambda g: (f(g), g.emit.__setitem__(slice(None), 0.85)))(p.paint)) for p in P if p.name == 'eyes']
    # —— 泥身：旋涡彩绘，裂缝里透火 ——
    hd = sum(H.W[:, H.ix[n]] for n in H.names if n[:4] in ('hand', 'thum') or n[0] == 'f' and n[1:2].isdigit()); fc = np.array([0, cy_ + 0.030])
    def body(g):
        P_ = g.P; mud(g); r = np.hypot(P_[:, 0] - fc[0], (P_[:, 1] - fc[1]) * 0.95); g.mix(ss(0.36, 0.14, r) * (P_[:, 2] > cz) * 0.55, '#5a2414'); m = g.tile(whorl(), 0.44); lim = me.aw(P_); up = ss(yw - 0.02, yw + 0.06, P_[:, 1]); g.mix(m * up * ss(0.20, 0.26, r) * 0.86, DARK, rough=0.7, h=-0.0004); g.mix(ss(0.35, 0.5, g.tile(whorl(), 0.44, du=0.012, dv=0.012)) * (1 - m) * up * ss(0.20, 0.26, r) * 0.35, '#e8c49a')
        c, e = crack(g, 8.5, 5, 0.085); k = np.clip(ss(0.42, 0.18, r) * (P_[:, 2] > cz) + (noise(P_, 5, 8, 3) > 0.60) * 0.9, 0, 1); fire(g, c * k); g.mix(ss(0.30, 0.02, e[:, 1] - e[:, 0]) * k * 0.35, '#d84a14', emit=0.10); c2, _ = crack(g, 19, 9, 0.05); g.mix(c2 * (1 - k) * 0.6, '#3a1a10', h=-0.0022)
    me.bare('body', lambda V: np.where(hd < 0.5, 1, -1), tris=3400, dens=0.95, paint=body)
    def fist(g): mud(g); c, _ = crack(g, 17, 6, 0.085); fire(g, c * (noise(g.P, 9, 4, 3) > 0.50)); g.mix(ss(0.6, 1.0, g.n3(6, 9, 2)) * 0.3, '#6a3018')
    P += W.hands(D, fist, dens=0.95, tris=640, up=0.05)
    # —— 炉膛：青瓷圈、铜栅，里面一团火 ——
    St = me.surf(); q = D.ring(cy_ + 0.005, [0.0])[0]; fz = max(D.ring(cy_ + 0.03, [a_])[0][2] for a_ in (-0.25, 0.0, 0.25)); o = np.array([0, cy_ + 0.030, fz - 0.006]); tz = np.array([0, 0.16, 1.0]); R = 0.158
    def ring_(rows, n, name, paint, tris, size, cls=3, dens=1.2): V, F, uv = K.lathe(rows, n); P.append(Part(name, X.place(V[:, [0, 1, 2]], o, tz, (0, 1, 0)), F, uv, size, paint, tris=tris, cls=cls, dens=dens).rigid('chest'))
    ring_([(R * 0.80, 0.000), (R * 0.82, 0.050), (R * 0.90, 0.074), (R * 1.04, 0.078), (R * 1.18, 0.058), (R * 1.25, 0.020), (R * 1.24, -0.050)], 44, 'fring', lambda g: (celadon(g, np.abs(g.v - 0.4) * 1.5, 13, 4), g.mix(ss(0.030, 0.022, np.abs(g.v - 0.24)) + ss(0.022, 0.016, np.abs(g.v - 0.80)), GOLD, metal=1, rough=0.26, h=0.002), g.mix(A.sample(zig(), g.u * 22, np.clip((g.v - 0.86) / 0.14, 0, 1)) * (g.v > 0.86), DARK)), 520, (1.2, 0.22))
    ring_([(0.001, 0.020), (R * 0.45, 0.014), (R * 0.84, 0.000)], 28, 'ember', lambda g: (lambda c: (g.fill(g.ramp(np.clip(1.15 - g.v * 0.9 + 0.5 * (g.n3(26, 3, 3) - 0.5), 0, 1), '#a8280a', FIRE, HOT, '#fff4c0'), 0.6), g.emit.__setitem__(slice(None), 1.0), g.mix(c * 0.7, '#5a1206', emit=0.3)))(crack(g, 30, 2, 0.12)[0]), 90, (0.5, 0.16), 0)
    bars = []; yy = nrm(tz); xx = np.array([1.0, 0, 0]); zz = np.cross(xx, yy); L_ = lambda a, r, h: o + (xx * math.sin(a) + zz * math.cos(a)) * r + yy * h
    for i in range(8): a = i / 8 * TAU; bars.append(K.tube([L_(a, R * 0.22, 0.058), L_(a, R * 0.55, 0.062), L_(a, R * 0.88, 0.056)], 0.0082, 7))
    bars.append(K.tube(np.array([L_(a, R * 0.52, 0.063) for a in np.linspace(0, TAU, 33)[:-1]]), 0.0072, 6, close=True)); P.append(Part('grate', *K.merge(bars), (0.5, 0.3), lambda g: (A.metal(g, '#8a5a30', rough=0.36), g.mix(ss(0.35, 0.8, g.n3(30, 4, 3)) * 0.4, '#3a2214')), tris=520, cls=3).rigid('chest')); st = [(math.sin(k * math.pi / 8) * (0.054 if k % 2 == 0 else 0.036), math.cos(k * math.pi / 8) * (0.054 if k % 2 == 0 else 0.036)) for k in range(16)]; me.plate('gstar', st, o + yy * 0.064, z=tz, bulge=0.014, th=0.010, bone='chest', paint=lambda g: (A.gold(g, GOLD), g.mix(ss(0.42, 0.34, g.A['r']), FIRE, metal=0, emit=0.9)), low=(2, 16), curve=False)
    # —— 肩：倒扣的青瓷大瓮，三层，金缮 ——
    def ppd(g):
        lm = g.A['lame'][0] if len(g.A['lame']) else 0; L = g.part.size[1]; d = (1 - g.v) * L; celadon(g, g.v * 0.9, 9, 6 + int(lm)); g.mix(g.tile(whorl(), 0.34, du=0.1 * lm) * ss(0.050, 0.056, d) * 0.0, DARK); m = A.sample(pat.waves(), g.mu / 0.16, np.clip((d - 0.030) / 0.050, 0, 1)) * ss(0.078, 0.076, d) * ss(0.032, 0.034, d); g.mix(m, PALE, h=0.0014); g.mix(ss(0.026, 0.0245, d), GOLD, metal=1, rough=0.25, h=0.003); g.mix(ss(0.0036, 0.0022, np.abs(d - 0.084)), GOLD, metal=1, h=0.0014); k = (g.u * 18 + 0.5) % 1 - 0.5; g.mix(ss(0.0078, 0.0060, np.hypot(k * g.part.size[0] / 18, d - 0.0125)), '#7a4a18', metal=1, h=-0.0020)
    for sd, kx in (('L', 1), ('R', -1)):
        me.pauldron(sd, 3, r=(0.250, 0.205, 0.235), up=0.045, out=0.020, tilt=0.42, phi=(1.12, 1.95), drop=0.058, paint=ppd, lift=0.12, tris=560, shrink=0.075)
        c0 = J['arm' + sd] + np.array([kx * 0.020, 0.045, 0.0]); up_ = nrm(np.array([kx * math.sin(0.42), math.cos(0.42), 0])); V, F, uv = K.lathe([(0.001, 0.128), (0.030, 0.124), (0.052, 0.104), (0.058, 0.078), (0.048, 0.056), (0.044, 0.044), (0.066, 0.030), (0.084, 0.012), (0.086, -0.004)], 24); P.append(Part('knob', X.place(V, c0 + up_ * 0.198, up_), F, uv, (0.40, 0.18), lambda g: (celadon(g, g.v, 16, 8), g.mix(ss(0.050, 0.040, np.abs(g.v - 0.62)), GOLD, metal=1, rough=0.25, h=0.002), g.mix(ss(0.90, 0.92, g.v), GOLD, metal=1)), tris=300, cls=3).rigid('clav' + sd))
        for i in range(6):  # 肩甲顶上的火孔
            a = i / 6 * TAU; ax = nrm(np.cross(up_, [0, 0, 1.0])); az = np.cross(ax, up_); d_ = ax * math.cos(a) + az * math.sin(a); pt_ = c0 + ax * math.cos(a) * 0.250 * math.sin(0.72) + az * math.sin(a) * 0.235 * math.sin(0.72) + up_ * 0.205 * math.cos(0.72); nz = nrm(d_ * 0.62 + up_ * 0.80); V, F, uv = K.lathe([(0.020, 0.0), (0.024, 0.008), (0.019, 0.012), (0.014, 0.004), (0.001, 0.003)], 14); P.append(Part('vent', X.place(V, pt_ + nz * 0.002, nz), F, uv, (0.12, 0.05), lambda g: (A.gold(g, GOLD), g.mix(ss(0.60, 0.64, g.v), FIRE, metal=0, emit=1.0)), tris=70, cls=3).rigid('clav' + sd))
    # —— 臂：陶瓮护臂，绳纹，火口 ——
    def pbr(g):
        L = g.part.size[1]; y = g.mv; mud(g, CLAY2, 0); celadon(g, ss(0.0, 1.0, g.v), 10, 5); q_ = np.minimum(y, L - y); g.mix(ss(0.022, 0.0205, q_), GOLD, metal=1, rough=0.26, h=0.003); b = np.abs(g.v - 0.50) * L; m = ss(0.040, 0.038, b); g.mix(m, CLAY, rough=0.8, h=-0.001); g.mix(m * A.sample(zig(), g.u * 12, np.clip(b / 0.038 * 0.0 + (g.v - 0.50) * L / 0.076 + 0.5, 0, 1)), DARK); g.mix(ss(0.0036, 0.0022, np.abs(b - 0.040)), GOLD, metal=1, h=0.0018)
        r = np.hypot(((g.u * 6 + 0.5) % 1 - 0.5) * g.part.size[0] / 6, (g.v - 0.78) * L); g.mix(ss(0.019, 0.017, r), GOLD, metal=1, h=0.002); g.mix(ss(0.0135, 0.0115, r), FIRE, metal=0, emit=1.0, h=-0.004)
    for sd in 'LR':
        me.wrap('fore', sd, 0.12, 0.92, off=0.016, paint=pbr, flare=(0.030, 0.012), pro=lambda u, v: 0.030 * np.sin(v * math.pi) ** 0.8, tris=520, name='brace', nu=40, nv=16, cls=3, dens=1.05)
        me.wrap('arm', sd, 0.62, 0.86, off=0.010, paint=lambda g: (g.fill(ROPE, 0.85), g.mul(0.60 + 0.5 * np.abs(np.sin((g.mu / 0.040 + g.v * 1.5) * math.pi))), setattr(g, 'h', g.h + 0.006 * np.abs(np.sin((g.mu / 0.040 + g.v * 1.5) * math.pi)))), pro=lambda u, v: 0.012 * np.abs(np.sin(v * math.pi * 3)), tris=190, name='rope', nu=32, nv=9)
    # —— 腰：粗草绳，青瓷牌，彩陶围布 ——
    pt = me.pants('pants', yw - 0.02, 0.44, off=0.014, bag=0.030, paint=lambda g: (A.cloth(g, '#5a3524', '#3a2018', rough=0.9), folds(g, 0.5, 9)), tris=900)
    def pkl(g): A.cloth(g, '#d9b98c', '#c09a68', rough=0.86); folds(g, 0.25, 12); d = np.minimum((1 - g.v) * g.part.size[1], np.minimum(g.u, 1 - g.u) * g.part.size[0]); g.mix(g.tile(whorl(), 0.40, dv=0.1) * ss(0.070, 0.074, d) * 0.92, '#7a3018', rough=0.8); g.mix(ss(0.062, 0.060, d), '#7a3018'); g.mix(A.sample(zig(), (g.mu + g.mv) / 0.055, np.clip((d - 0.012) / 0.040, 0, 1)) * ss(0.053, 0.051, d) * ss(0.011, 0.013, d), '#ecd2a4'); g.mix(ss(0.0050, 0.0036, np.abs(d - 0.062)), GOLD, metal=0.9, h=0.001)
    sk = me.skirt('kilt', yw + 0.010, lambda a: 0.43 + 0.05 * np.cos(a * 2), 0.17, th=(0.34, TAU - 0.34), nu=130, nv=50, off=0.024, full=0.08, wav=9, coll=[pt], paint=pkl, tris=1300)
    S0 = me.surf(pt, sk); me.tab('apron', yw + 0.000, 0.26, 0.60, S0, paint=pkl, tip=0.05, flare=0.22, off=0.016, tris=300, out=0.12)
    def prope(g): g.fill(ROPE, 0.86); a = np.abs(np.sin((g.mu / 0.085 + g.v * 0.9) * math.pi)); g.mul(0.50 + 0.62 * a ** 0.6); g.h += 0.012 * a ** 0.6; g.mul(0.86 + 0.24 * np.sin((g.mu * 0.4 + g.mv) * 900) * 0.5 + 0.1); g.mix((np.abs((g.u * 6) % 1 - 0.5) < 0.055) * 1.0, '#a8321c', rough=0.7, h=0.002)
    Sw = me.surf(); me.belt(yw + 0.034, w=0.090, paint=prope, surf=Sw, off=0.016, h=0.040, tris=520); me.belt(yw - 0.030, w=0.062, paint=prope, surf=Sw, off=0.030, h=0.028, name='rope2', tris=400, tilt=0.03)
    def ptl(g): L = g.part.size[1]; W0 = g.part.size[0]; celadon(g, 1 - g.v, 13, 9); r = g.A['r']; g.mix(ss(0.86, 0.89, r), GOLD, metal=1, rough=0.25, h=0.0022); x = (g.u - 0.5) * W0; y = (g.v - 0.52) * L; q_ = np.hypot(x, y); [g.mix(ss(0.0036, 0.0022, np.abs(q_ - r0)), GOLD, metal=1, h=0.0016) for r0 in (0.030, 0.042)]; g.mix(ss(0.017, 0.015, q_), FIRE, metal=0, emit=0.8, h=0.002)
    shp = [(-0.066, 0.0), (-0.062, 0.062), (-0.034, 0.078), (0.034, 0.078), (0.062, 0.062), (0.066, 0.0), (0.060, -0.080), (0.032, -0.122), (0.0, -0.138), (-0.032, -0.122), (-0.060, -0.080)]
    for i, a in enumerate((-2.55, -1.95, -1.35, -0.74, 0.74, 1.35, 1.95, 2.55)): q = D.ring(yw - 0.130, [a], surf=S0, off=0.030)[0]; d = np.array([math.sin(a), 0.14, math.cos(a)]); p_ = me.plate(f'tas{i}', shp, q, z=d, bulge=0.012, th=0.012, bend=1.2, paint=ptl, low=(3, 14)); p_.vv = np.full(len(p_.V), 0.15); W.skirt_w(p_, D, v0=0.0)
    c0 = D.ring(yw + 0.010, [0.0], off=0.080)[0]
    def pbk(g): celadon(g, g.A['r'], 12, 11, gold=0); r = g.A['r']; g.mix(ss(0.84, 0.88, r), GOLD, metal=1, rough=0.25, h=0.003); g.mix(ss(0.05, 0.03, np.abs(r - 0.60)), GOLD, metal=1, h=0.002)
    me.plate('buckle', [(0.092 * math.sin(a), 0.082 * math.cos(a)) for a in np.linspace(0, TAU, 33)[:-1]], c0, bulge=0.026, th=0.020, bend=1.0, bone='spine', paint=pbk, low=(3, 22)); P += X.gem(c0 + [0, 0, 0.026], 0.034, c=FIRE, c2='#fff0a0', bez=GOLD, bone='spine', sy=1.0, e=0.8, tris=170, name='core')
    # —— 腿：青瓷护胫、大脚 ——
    def pgr(g): L = g.part.size[1]; W0 = g.part.size[0]; celadon(g, g.v, 10, 7); d = np.minimum(np.minimum(g.u, 1 - g.u) * W0, np.minimum(g.v, 1 - g.v) * L); g.mix(ss(0.015, 0.0135, d), GOLD, metal=1, rough=0.25, h=0.003); m = ss(0.026, 0.024, np.abs(g.v - 0.80) * L); g.mix(m * ss(0.015, 0.017, d), CLAY, rough=0.8); g.mix(m * ss(0.015, 0.017, d) * A.sample(zig(), g.mu / 0.05, np.clip((g.v - 0.80) * L / 0.05 + 0.5, 0, 1)), DARK); g.mix(ss(0.0036, 0.0022, np.abs(np.abs(g.v - 0.80) * L - 0.026)) * ss(0.015, 0.017, d), GOLD, metal=1, h=0.0016)
    me.wrap('shin', 'L', 0.06, 0.86, off=0.022, th=(-1.9, 1.9), paint=pgr, cls=3, pro=lambda u, v: 0.022 * np.sin(u * math.pi) + 0.022 * np.exp(-((v - 0.02) / 0.12) ** 2) * np.sin(u * math.pi), flare=(0.02, 0.022), tris=460, name='greave', mir=True)
    me.wrap('shin', 'L', -0.18, 0.05, off=0.046, th=(-1.15, 1.15), paint=lambda g: (celadon(g, np.hypot(g.u - 0.5, g.v - 0.5) * 1.4, 14, 12), (lambda r: (g.mix(ss(0.028, 0.025, r), GOLD, metal=1, h=0.003), g.mix(ss(0.019, 0.016, r), FIRE, metal=0, emit=0.8)))(np.hypot((g.u - 0.5) * g.part.size[0], (g.v - 0.5) * g.part.size[1])), g.mix(ss(0.012, 0.0105, np.minimum(np.minimum(g.u, 1 - g.u) * g.part.size[0], np.minimum(g.v, 1 - g.v) * g.part.size[1])), GOLD, metal=1, rough=0.25, h=0.003)), cls=3, pro=lambda u, v: 0.034 * np.sin(u * math.pi) * np.sin(v * math.pi), tris=230, name='knee', mir=True)
    for t in (0.34, 0.60): me.wrap('shin', 'L', t, t + 0.10, off=0.020, th=(1.75, TAU - 1.75), paint=prope, tris=100, name='tie', mir=True, nu=20, nv=5)
    def pft(g): mud(g, CLAY2); c, _ = crack(g, 14, 6, 0.08); fire(g, c * (noise(g.P, 9, 4, 3) > 0.52) * (g.P[:, 1] > 0.02)); z = g.P[:, 2] - J['footL'][2]; e_ = z - 0.120 - 0.9 * (g.P[:, 0] - J['footL'][0]) ** 2; n_ = ss(0, 0.002, e_) * (g.P[:, 1] < 0.12); col = g.ramp(np.clip(g.n3(5, 3, 3), 0, 1), TEAL, SEA, PALE); g.col = g.col * (1 - n_[:, None]) + col * n_[:, None]; g.rough = np.where(n_ > 0.5, 0.12, g.rough); g.mix(ss(0.0052, 0.0036, np.abs(e_)) * (g.P[:, 1] < 0.12), GOLD, metal=1, h=0.002, emit=0)
    me.boots(top=0.20, off=0.016, fat=1.34, flare=0.010, sole='#2a1710', paint=pft, toe=0.004, tris=560)
    # —— 头：瓮盖做的盔，兽钮；粗眉和卷须是捏出来的泥 ——
    hr = me.hair('#1d5f5c', '#4fb3a2', '#a5dccb', fr=0.050, vol=0.006, rough=0.22, lines=0.35, roots=0, hi=0.1); ph0 = me.ph; hc = hr.C + np.array([0, 0.022, -0.012]); R1 = 0.142
    pr = [(0.001, 0.142), (0.040, 0.136), (0.082, 0.116), (0.114, 0.084), (0.132, 0.044), (0.138, 0.010), (0.150, -0.002), (0.166, -0.012), (0.170, -0.022), (0.162, -0.030), (0.140, -0.030), (0.130, -0.020)]; V, F, uv = K.lathe(pr, 48); V = V * [1.0, 1.0, 1.10]; yy_ = nrm(np.array([0, 1.0, -0.16]))
    def phl(g): celadon(g, g.v, 11, 13); g.mix(ss(0.024, 0.020, np.abs(g.v - 0.655)) + ss(0.030, 0.026, np.abs(g.v - 0.82)), GOLD, metal=1, rough=0.25, h=0.003); g.mix(A.sample(zig(), g.u * 20, np.clip((g.v - 0.50) / 0.10, 0, 1)) * (g.v > 0.50) * (g.v < 0.60) * 0.9, PALE, h=0.0012); g.mix(ss(0.010, 0.006, np.abs(g.v - 0.495)), GOLD, metal=1, h=0.0014)
    P.append(Part('helm', X.place(V, hc, yy_), F, uv, (0.90, 0.42), phl, tris=760, cls=3, dens=1.5).rigid('head')); V, F, uv = K.lathe([(0.001, 0.090), (0.010, 0.086), (0.018, 0.070), (0.034, 0.056), (0.040, 0.036), (0.030, 0.018), (0.024, 0.008), (0.036, 0.0), (0.050, -0.010), (0.052, -0.018)], 22); P.append(Part('hknob', X.place(V, hc + yy_ * 0.140, yy_), F, uv, (0.26, 0.14), lambda g: (A.gold(g, GOLD), g.mix(ss(0.10, 0.06, np.abs(g.v - 0.46)), TEAL, metal=0, rough=0.12), g.mix(ss(0.10, 0.06, g.v), FIRE, metal=0, emit=0.9)), tris=300, cls=3).rigid('head'))
    for k in (1, -1):  # 盔耳：两片外翻的瓷瓦，挂穗
        ear = [(-0.040, 0.050), (0.0, 0.060), (0.040, 0.050), (0.052, -0.020), (0.036, -0.082), (0.0, -0.104), (-0.036, -0.082), (-0.052, -0.020)]; q = hc + np.array([k * 0.146, -0.052, -0.006]); me.plate('hear', ear, q, z=(k, 0.18, 0.12), bulge=0.010, th=0.010, bend=1.0, bone='head', paint=lambda g: (celadon(g, g.v, 15, 14), g.mix(ss(0.85, 0.89, g.A['r']), GOLD, metal=1, rough=0.25, h=0.002), (lambda r: (g.mix(ss(0.016, 0.014, r), GOLD, metal=1, h=0.002), g.mix(ss(0.010, 0.008, r), FIRE, metal=0, emit=0.9)))(np.hypot((g.u - 0.5) * g.part.size[0], (g.v - 0.45) * g.part.size[1]))), low=(2, 18)); P.append(X.tassel(q + np.array([k * 0.014, -0.100, 0.0]), 0.12, 0.011, '#b8361c', cap=GOLD, bone='head', tris=100))
    m = J['mouth']; fz_ = lambda x, y: (lambda h: np.array(h[0]) if h[0] is not None else np.array([x, y, m[2]]))(hr.skull.t.ray_cast((x, y, m[2] + 0.4), (0, 0, -1), 1.0)); upf = lambda q: nrm(q - np.array([0, me.ey - 0.02, J['head'][2] - 0.02]))
    for k in (1, -1):
        e = me.ey + 0.0215; a = fz_(k * 0.010, e - 0.004); b = fz_(k * 0.026, e + 0.003); c = fz_(k * 0.045, e + 0.012); hr.add([a + [0, 0, 0.004], b + [0, 0, 0.010], c + [k * 0.002, 0.002, 0.010], c + [k * 0.022, 0.018, -0.006], c + [k * 0.036, 0.042, -0.022]], 0.0125, 0.0100, 'cap', up=upf, taper=(0.6, 1.0, 1.0, 0.7, 0.05), col=0.5, n=8)
        a = fz_(k * 0.004, m[1] + 0.017); b = fz_(k * 0.024, m[1] + 0.011); c = fz_(k * 0.044, m[1] - 0.012); hr.add([a + [0, 0, 0.004], b + [0, 0, 0.012], c + [k * 0.002, 0, 0.012], c + [k * 0.020, -0.030, 0.014], c + [k * 0.040, -0.044, 0.012], c + [k * 0.048, -0.026, 0.010], c + [k * 0.036, -0.018, 0.012]], 0.0150, 0.0110, 'cap', up=upf, taper=(0.5, 1.0, 1.0, 0.9, 0.7, 0.45, 0.15), col=0.2, n=11)
    for ri, (n, y0, sp, L, w_) in enumerate(((9, m[1] - 0.004, 1.42, 0.085, 0.0215), (7, m[1] - 0.030, 1.05, 0.125, 0.0225), (5, m[1] - 0.046, 0.62, 0.160, 0.0225))):  # 卷须
        for i in range(n): t = (i + 0.5) / n * 2 - 1; a = t * sp; d0 = np.array([math.sin(a), 0, math.cos(a)]); o_ = np.array([0, y0 + 0.030 * abs(t) ** 1.4, J['head'][2] + 0.010]); h = hr.skull.out(o_, d0, 0.3); p0 = (o_ + d0 * 0.08 if h is None else np.asarray(h)) - d0 * 0.004; u = np.linspace(0, 1, 9); s_ = 1 if t > 0.02 else (-1 if t < -0.02 else (1 if ri % 2 else -1)); xh = np.array([math.cos(a), 0, -math.sin(a)]); dn = nrm(np.array([0, -1.0, 0]) + d0 * 0.42); Q = [p0 + d0 * 0.012 * math.sin(min(1, q_ * 3) * 1.57) + dn * L * q_ for q_ in u[:6]]; ec = Q[-1]; Q += [ec + dn * L * 0.13 + xh * s_ * 0.010, ec + dn * L * 0.10 + xh * s_ * 0.030, ec - dn * L * 0.02 + xh * s_ * 0.034, ec - dn * L * 0.04 + xh * s_ * 0.018]; hr.add(Q, w_, 0.0125, 'cap', up=lambda q_: nrm(q_ - np.array([0, q_[1] + 0.02, J['head'][2] - 0.02])), taper=(0.6, 1.0, 1.0, 1.0, 0.9, 0.7, 0.4), col=(i * 0.37 + ri * 0.2) % 1, n=11)
    me.hairdone(seg=0.026)
    # —— 背上的小龙窑：两层砖，烟囱冒火 ——
    bz = D.ring(cy_ + 0.03, [math.pi])[0]; bo = np.array([0, cy_ - 0.02, bz[2] - 0.050]); kv = [(0.001, 0.470), (0.052, 0.470), (0.060, 0.462), (0.078, 0.470), (0.090, 0.458), (0.086, 0.440), (0.070, 0.428), (0.068, 0.330), (0.084, 0.300), (0.132, 0.262), (0.176, 0.200), (0.202, 0.110), (0.210, 0.000), (0.204, -0.100), (0.186, -0.160), (0.150, -0.186), (0.001, -0.190)]; V, F, uv = K.lathe(kv, 40); tl = nrm(np.array([0, 1.0, -0.12]))
    def pkn(g):
        y = (g.P - bo) @ tl; mud(g, CLAY2, 0); bh = 0.040; row = np.floor(y / bh); u_ = g.u * 16 + 0.5 * (row % 2); bx = np.abs((u_ % 1) - 0.5); by = np.abs((y / bh) % 1 - 0.5); id_ = np.sin(row * 12.9 + np.floor(u_) * 78.2) * 43758.5; id_ = id_ - np.floor(id_); g.col = g.col * (0.72 + 0.5 * id_)[:, None]; mo = np.maximum(ss(0.44, 0.47, bx), ss(0.40, 0.44, by)) * (y < 0.28); g.mix(mo, '#2c140c', h=-0.004); fire(g, mo * (noise(g.P, 9, 2, 3) > 0.56) * 0.9)
        ch = ss(0.285, 0.300, y); n = g.n3(5, 3, 4); g.col = np.where(ch[:, None] > 0.5, g.ramp(np.clip(n, 0, 1), TEAL, SEA, PALE), g.col); g.rough = np.where(ch > 0.5, 0.12, g.rough); [g.mix(ss(0.009, 0.0075, np.abs(y - y0)), GOLD, metal=1, rough=0.25, h=0.003) for y0 in (0.292, 0.420, 0.110)]; g.mix(ss(0.050, 0.030, g.v), HOT, metal=0, emit=1.0)
        x = ((g.u + 0.5) % 1 - 0.5) * TAU * 0.208; dr = np.maximum(np.abs(x) / 0.062, np.where(y > 0.0, np.hypot(x / 0.062, y / 0.070), np.maximum(np.abs(x) / 0.062, -y / 0.085))); g.mix(ss(1.32, 1.28, dr), GOLD, metal=1, rough=0.26, h=0.004); g.mix(ss(1.06, 1.02, dr), '#3a140a', metal=0, rough=0.8, h=-0.004); g.mix(ss(1.0, 0.5, dr), FIRE, emit=0.95); g.mix(ss(0.6, 0.1, dr), HOT, emit=1.0)
    P.append(Part('kiln', X.place(V, bo, tl, (0, 0, -1)), F, uv, (1.10, 0.95), pkn, tris=820, cls=0, dens=1.05).rigid('chest'))
    for sd, k in (('L', 1), ('R', -1)):  # 背带
        Q = [(cy_ + 0.02, k * 0.62), (cy_ + 0.13, k * 0.62), (ny - 0.055, k * 0.86), (ny - 0.035, k * 1.75), (ny - 0.075, k * 2.55)]; P.append(D.bind(W.band(St, [D.ring(y, [a])[0] for y, a in Q], w=0.050, h=0.016, off=0.008, name='bstrap', paint=prope, tris=190)))
    # 颈上：粗草绳圈，坠着陶片和兽牙
    ra = np.linspace(0, TAU, 25)[:-1]; nk = D.ring(ny - 0.040 - 0.030 * np.cos(ra) + 0.018 * (1 - np.cos(ra * 2)) * 0.5, ra, off=0.018); P.append(D.bind(Part('neckr', *K.tube(K.curve(nk, None, True)(np.linspace(0, 1, 60, endpoint=False)), 0.0275, 10, close=True), (0.17, K.length(nk)), lambda g: (g.fill(ROPE, 0.86), (lambda a: (g.mul(0.50 + 0.62 * a ** 0.6), setattr(g, 'h', g.h + 0.010 * a ** 0.6)))(np.abs(np.sin((g.mv / 0.060 + g.u) * math.pi))), g.mix((np.abs((g.v * 10) % 1 - 0.5) < 0.09) * 1.0, '#a8321c', rough=0.7, h=0.002)), tris=520)))
    me.skirtbones(yw - 0.06, 0.36, 0.19, 0.36); return me.done(y=0.20)
