"""灯夜：守灯人。夜色长裙一层压一层，披风里子是星空，长杖挑着一盏宫灯，腰间还挂着几盏小的。"""
import math, numpy as np
import kit as K, paint as A, pat, wear as W, props as X
from kit import Part, TAU
from human import ss, nrm
from raster import noise
from looks import Look, edged, folds

NIGHT, VIO, PLUM, LAV, CREAM, AMBER, FIRE, GOLD = '#1b1540', '#4a2f86', '#7a3f96', '#c0a6e6', '#fbf1e2', '#ffb347', '#ff8a2c', '#ecb95a'


def star4(cx, cy, r, n=4, k=0.30): return [(cx + (r if i % 2 == 0 else r * k) * math.sin(i * math.pi / n), cy + (r if i % 2 == 0 else r * k) * math.cos(i * math.pi / n)) for i in range(2 * n)]


def lampion(o, r, h, bone=None, sides=6, name='lamp', tas=True, tris=(110, 60), z=(0, 0, 1)):
    """宫灯：六面灯身发光，金框、飞檐顶、底座、流苏"""
    o = np.asarray(o, float); a0 = math.pi / sides
    def hexl(rows, k=sides):
        V, F, uv = K.lathe(rows, k); return V + o, F, uv
    def glow(g): x = np.abs(((g.u * sides) % 1) - 0.5) * 2; y = np.abs(g.v - 0.5) * 2; q = np.clip(1.15 - 0.55 * np.hypot(x * 0.8, y), 0, 1); g.fill(g.ramp(q, '#e8641c', '#ffb040', '#fff2b8'), 0.4); g.emit[:] = 0.95; e = np.maximum(ss(0.80, 0.86, x), ss(0.84, 0.90, y)); g.mix(e, GOLD, metal=1, rough=0.28, emit=0.0, h=0.0010); c = ss(0.10, 0.06, np.abs(np.hypot(x, y * 1.3) - 0.42)) + ss(0.06, 0.03, np.abs(x)) * (y < 0.42) + ss(0.06, 0.03, np.abs(y)) * (x < 0.42); g.mix(np.clip(c, 0, 1) * (1 - e) * 0.85, '#a8421a', emit=0.25); g.aok = 0.0; g.cav = 0
    P = [Part(name + 'g', *hexl([(r * 0.86, -h * 0.5), (r, -h * 0.18), (r, h * 0.18), (r * 0.86, h * 0.5)]), (TAU * r, h * 1.05), glow, tris=9999, cls=4, hard=True, dens=1.3)]
    gd = lambda g: (A.gold(g, GOLD), g.mix(ss(0.06, 0.03, np.abs(((g.u * sides) % 1) - 0.5)) * 0.6, '#fff0c0', metal=1, h=0.0006)); top = [(0.002, h * 0.86), (r * 0.14, h * 0.84), (r * 0.20, h * 0.74), (r * 0.62, h * 0.66), (r * 1.34, h * 0.55), (r * 1.38, h * 0.50), (r * 0.80, h * 0.49)]; bot = [(r * 0.88, -h * 0.49), (r * 1.10, -h * 0.52), (r * 1.10, -h * 0.57), (r * 0.60, -h * 0.64), (r * 0.18, -h * 0.72), (0.002, -h * 0.74)]
    for rows, nm in ((top, 't'), (bot, 'b')): V, F, uv = hexl(rows); a = np.arctan2(V[:, 0] - o[0], V[:, 2] - o[2]); V[:, 1] += (r * 0.16 * np.cos(a * sides) ** 2 * (np.hypot(V[:, 0] - o[0], V[:, 2] - o[2]) > r * 1.2)) * (nm == 't'); P.append(Part(name + nm, V, F, uv, (TAU * r, r * 1.6), gd, tris=9999, cls=3, hard=True))
    P.append(Part(name + 'h', *K.tube([o + [0, h * 0.84, 0], o + [0, h * 1.10, 0]], r * 0.05, 5), (0.02, h * 0.3), X.pcord(GOLD), tris=20))
    if tas: P.append(X.tassel(o + [0, -h * 0.72, 0], h * 1.05, r * 0.16, '#d8442c', cap=GOLD, tris=90)); P[-1].name = name + 's'
    for p in P: (p.rigid(bone) if bone else None)
    return P


def build(quick=False):
    def mark(fc, c, pt): y = fc.c[1] + 0.037; c.drawPath(fc._taper([(0, y - 0.0055), (0.0010, y + 0.0005), (0, y + 0.0085)], [0.0006, 0.0028, 0.0002]), pt('#ffb040', 1.0)); c.drawPath(fc._taper([(0, y - 0.0040), (0, y + 0.0030)], [0.0006, 0.0012]), pt('#fff0b0', 1.0))
    me = Look(0, quick, skin='#f9ddc8', curl=(1.0, 0.4), hum=dict(muscle=0.40, weight=0.37, height=1.74, legs=1.08), face=dict(lift=0.0030, hu=0.0128, hl=0.0062), paint=dict(lip='#cf5a5c', shadow='#a05a9a', shadowk=0.45, brow='#5a3826', liner='#33211e', blush='#f2946c', blushk=0.34, browa=0.08, mark=mark), iris=dict(col=('#7a3208', '#f09a28', '#ffe48a')), lash='#33211e')
    H, D, J, P = me.H, me.D, me.J, me.P; ny = me.ny; yw = J['spine'][1] - 0.004; cy_ = J['chest'][1]; ba = lambda a: np.abs((a + math.pi) % TAU - math.pi)
    # —— 上身：米白高领衬衣，外罩夜紫绣金胸衣 ——
    def pt(g):
        A.silk(g, CREAM, '#f2e2d0', rough=0.55); x = np.abs(g.P[:, 0]); g.h += 0.0010 * np.sin(g.P[:, 0] * 420) * (g.P[:, 2] > me.cz); g.mul(0.95 + 0.06 * np.sin(g.P[:, 0] * 420)); y1 = cy_ + 0.095 + 0.035 * np.cos(np.clip(x / 0.085, 0, 1) * math.pi) * -1 * (g.P[:, 2] > me.cz) + 0.02; m = ss(0.0, -0.002, g.P[:, 1] - y1); n = g.n2(700, 700, 3); g.mix(m, VIO, rough=0.42); vv = np.clip((y1 - g.P[:, 1]) / (y1 - yw), 0, 1); g.col = np.where(m[:, None] > 0.5, g.ramp(vv, '#5a3a9c', VIO, '#33206a'), g.col); g.mix(m * g.tile(pat.lantern(), 0.19) * 0.95, GOLD, metal=0.85, rough=0.32, h=0.0005); g.mix(ss(0.0060, 0.0046, np.abs(g.P[:, 1] - y1)), GOLD, metal=1, rough=0.27, h=0.0016)
        for k in (0.0, 0.052): g.mix(ss(0.0026, 0.0014, np.abs(x - k - 0.012 * vv)) * m * (g.P[:, 2] > me.cz), GOLD, metal=0.9, rough=0.3, h=0.0010)
        A.trim(g, g.A['bd'], 0.010, NIGHT, lc=GOLD)
    top = me.top('top', yw - 0.05, up=0.004, arm=0.55, off=0.009, paint=pt, tris=1000); St = me.surf(top)
    def pc(g): A.silk(g, NIGHT, '#2c2260'); d = (0.5 - np.abs(g.v - 0.5)) * g.part.size[1]; g.mix(A.sample(pat.scrollband(), g.mu / 0.10, g.v) * ss(0.008, 0.010, d), GOLD, metal=0.9, h=0.0006); g.mix(ss(0.0050, 0.0038, d), GOLD, metal=1, rough=0.27, h=0.0013)
    me.collar(w=0.050, y=0.018, paint=pc, off=0.010)
    # —— 裙：三层，夜色到暮紫，最外一圈金灯笼 ——
    ed = lambda g: np.minimum((1 - g.v) * g.part.size[1], np.minimum(g.u, 1 - g.u) * g.part.size[0])
    def sk_(c, k=1.0, w=0.26, y0=0.05, y1=0.30):
        def f(g): A.silk(g, VIO, rough=0.44); g.col = g.ramp(g.v ** 1.1, *c); d = (1 - g.v) * g.part.size[1]; g.mix(g.tile(pat.lantern(), w, dv=0.1) * ss(y1, y0 + 0.10, d) * ss(y0, y0 + 0.006, d) * k, AMBER, metal=0.55, rough=0.32, h=0.0005, emit=0.10); g.mix(ss(0.040, 0.0385, d), NIGHT); g.mix(A.sample(pat.scrollband(), g.mu / 0.12, np.clip(d / 0.039, 0, 1)) * ss(0.037, 0.035, d) * ss(0.007, 0.009, d), GOLD, metal=0.9, rough=0.3, h=0.0007); g.mix(ss(0.0058, 0.0044, d) + ss(0.0028, 0.0016, np.abs(d - 0.040)), GOLD, metal=1, rough=0.27, h=0.0014)
        return f
    s1 = me.skirt('tier1', yw + 0.004, yw - 0.035, lambda a: 0.27 + 0.02 * np.cos(a * 2), nu=150, nv=84, off=0.014, full=0.12, wav=11, wind=((0.3, 0.1, 0.2), 12, 1.0), paint=sk_(('#2a1c5e', '#4a2f86', '#7a3f96', '#b0589a')), tris=2100, dens=0.9)
    s2 = me.skirt('tier2', yw + 0.008, lambda a: 0.56 + 0.06 * np.cos(a * 7) * 0.5, 0.23, nu=140, nv=58, off=0.022, full=0.12, wav=9, coll=[s1], wind=((0.2, 0.1, 0.1), 10, 1.0), paint=sk_(('#33226e', '#5a3a9c', '#8a5ab8', '#b88ad6'), 0.95, 0.24, 0.05, 0.24), tris=1500)
    s3 = me.skirt('tier3', yw + 0.012, lambda a: 0.27 + 0.045 * np.abs(np.sin(a * 4)), 0.17, nu=140, nv=34, off=0.032, full=0.10, wav=8, coll=[s2], paint=sk_(('#241a54', '#33226e', '#4a2f86'), 0.95, 0.17, 0.045, 0.24), tris=950)
    S0 = me.surf(top, s1, s2, s3)
    # —— 腰：金月牙扣，挂四盏小灯 ——
    def pw(g): A.silk(g, NIGHT, '#33206a', rough=0.38); d = (0.5 - np.abs(g.v - 0.5)) * g.part.size[1]; k = (g.mu / 0.048) % 1 - 0.5; g.mix(ss(0.0022, 0.0012, np.abs(np.abs(k * 0.048) - np.abs(g.v - 0.5) * g.part.size[1] * 0.45)) * ss(0.010, 0.012, d), GOLD, metal=1, h=0.001); g.mix(ss(0.0085, 0.0068, d), GOLD, metal=1, rough=0.26, h=0.002)
    me.belt(yw + 0.030, w=0.100, paint=pw, surf=me.surf(top), off=0.016, h=0.008, tris=400)
    c0 = D.ring(yw + 0.030, [0.0], off=0.040)[0]; t = np.linspace(-2.25, 2.25, 19); mo = [(0.050 * math.sin(a), -0.050 * math.cos(a)) for a in t] + [(0.040 * math.sin(a) * 1.02, 0.018 - 0.040 * math.cos(a)) for a in t[::-1][1:-1]]; me.plate('moon', mo, c0, bulge=0.008, th=0.009, bend=2.0, bone='spine', paint=lambda g: A.gold(g, GOLD), tris=170, curve=False); P += X.gem(c0 + [0, 0.012, 0.008], 0.017, c=FIRE, c2='#fff0a0', bez=GOLD, bone='spine', name='wgem', tris=140, sy=1.0, e=0.6)
    for i, a in enumerate((-1.15, -0.62, 0.62, 1.15)):
        q = D.ring(yw - 0.030, [a], off=0.074)[0]; ln = 0.075 + 0.035 * (i in (1, 2)); L = lampion(q + [0.0, -ln - 0.035, 0.014 * math.cos(a)], 0.024, 0.052, name=f'ml{i}', tris=(60, 30)); L.append(Part('mlc', *K.tube([q + [0, 0.010, -0.012], q + [0, -ln * 0.5, 0.008], q + [0, -ln, 0.012]], 0.0026, 5), (0.018, 0.1), X.pcord(GOLD), tris=24))
        for o in L: o.vv = np.full(len(o.V), 0.16); W.skirt_w(o, D, v0=0.0); P.append(o)
    # —— 喇叭袖 ——
    def psl(g): A.silk(g, VIO, rough=0.44); g.col = g.ramp(g.v ** 1.2, '#5a3a9c', '#6a3f9c', '#b0589a', '#f09a5a'); d = (1 - g.v) * g.part.size[1]; g.mix(g.tile(pat.stars(), 0.17) * ss(0.2, 0.6, g.v) * 0.8, '#ffe0a0', metal=0.4, h=0.0004); g.mix(ss(0.032, 0.0305, d), NIGHT); g.mix(A.sample(pat.scrollband(), g.mu / 0.10, np.clip(d / 0.031, 0, 1)) * ss(0.029, 0.027, d) * ss(0.006, 0.008, d), GOLD, metal=0.9, h=0.0006); g.mix(ss(0.0050, 0.0038, d) + ss(0.0026, 0.0014, np.abs(d - 0.032)), GOLD, metal=1, rough=0.27, h=0.0013)
    for sd in 'LR': me.sleeve(sd, lambda t: 0.050 + 0.050 * ss(0.35, 1.0, t), drop=lambda t: 0.17 * ss(0.45, 1.0, t) ** 1.3, full=0.10, wind=((0.0, 0.1, -0.3), 8, 1.0), paint=psl, tris=1050)
    # —— 披风：里外都是夜空，下摆灯火 ——
    def pcp(g):
        d = (1 - g.v) * g.part.size[1]; x = g.mu; g.fill(g.ramp(g.v, '#171238', '#231a52', '#3d2a7a', '#7a4590', '#e07a4c'), 0.55); n = g.n3(7, 4, 4); g.mul(0.80 + 0.42 * n); g.mix(ss(0.50, 0.72, g.n3(4.0, 9, 4)) * 0.35 * ss(1.0, 0.4, g.v), '#5a4ab0'); rng = np.random.default_rng(8); W0, L0 = g.part.size
        for i in range(60): cx, cy, r = rng.random() * W0, (rng.random() ** 0.8) * L0 * 0.80, 0.0022 + 0.0060 * rng.random() ** 3; dx, dy = np.abs(x - cx), np.abs(g.mv - cy); q = (dx / (r * 2.6)) ** 0.55 + (dy / (r * 2.6)) ** 0.55; g.mix(ss(1.05, 0.65, q), '#fff4d0', emit=0.55)
        for i in range(17): cx = (i + 0.5) / 17 * W0 + (rng.random() - 0.5) * 0.03; cy = 0.06 + 0.22 * rng.random() ** 1.4; r = 0.0085 + 0.0075 * rng.random(); q = np.hypot((x - cx) / r, (d - cy) / (r * 1.25)); g.mix(ss(2.6, 0.9, q) * 0.45, '#ff9a40'); g.mix(ss(1.05, 0.85, q), '#ffd070', emit=0.75); g.mix(ss(0.25, 0.12, np.abs(np.abs(d - cy) / (r * 1.25) - 1.05)) * (np.abs(x - cx) < r * 0.5), '#a8421a')
        e = ed(g); g.mix(ss(0.022, 0.0205, e), NIGHT, emit=0); g.mix(A.sample(pat.scrollband(), (g.mu + g.mv) / 0.09, np.clip(e / 0.021, 0, 1)) * ss(0.020, 0.018, e) * ss(0.005, 0.007, e), GOLD, metal=0.9, h=0.0006, emit=0); g.mix(ss(0.0046, 0.0034, e) + ss(0.0024, 0.0014, np.abs(e - 0.0215)), GOLD, metal=1, rough=0.27, h=0.0012, emit=0)
    cp = W.skirt(D, 'cape', ny - 0.030, lambda a: 1.16 - 0.10 * np.cos((a - math.pi) * 1.2) * 0, lambda a: 0.24 + 0.06 * np.cos(a - math.pi), th=(1.72, TAU - 1.72), nu=110, nv=84, off=0.032, full=0.10, frames=me.fr, wav=6, coll=[top, s1, s2, s3], wind=((0.0, 0.1, -0.7), 18, 1.0), paint=pcp, tris=1500, dens=1.0); v = cp.vv if hasattr(cp, 'vv') else (ny - 0.03 - cp.V[:, 1]) / 1.16; a0 = ss(0.06, 0.34, v); a1 = ss(0.42, 0.72, v); cp.W = {'chest': 1 - a0, 'cape': a0 * (1 - a1), 'cape2': a0 * a1}; P.append(cp); me.rig.chain(['cape', 'cape2'], 'chest', [np.array([0, ny - 0.06, J['chest'][2] - 0.13]), np.array([0, ny - 0.56, J['chest'][2] - 0.22])])
    # —— 云肩：短披肩，八瓣金边，瓣尖坠小铃 ——
    def py(g): A.silk(g, NIGHT, '#33206a', rough=0.4); g.col = g.ramp(g.v, '#2a1f5e', '#4a2f86', '#7a3f96'); d = (1 - g.v) * g.part.size[1]; g.mix(g.tile(pat.stars(), 0.155) * ss(0.030, 0.034, d) * 0.95, '#ffe09a', metal=0.6, rough=0.3, h=0.0005); g.mix(ss(0.0235, 0.0220, d) * ss(0.0150, 0.0165, d), GOLD, metal=0.9, h=0.0008); g.mix(ss(0.0070, 0.0056, d), GOLD, metal=1, rough=0.26, h=0.0018); g.mix(ss(0.0100, 0.0084, g.v * g.part.size[1]), GOLD, metal=1, h=0.0012)
    n = 8; nu = 128; nv = 22; ua = np.arange(nu) / nu * TAU; pet = np.abs(np.cos(ua * n / 2)) ** 0.7; dr = np.stack([np.sin(ua), 0 * ua, np.cos(ua)], 1); R = W.drape(D.full, D.ring(ny + 0.004, ua), dr, np.linspace(0, 0.225, nv + 1), lambda t: 0.020 + 0.020 * np.sin(min(1, t * 1.4) * 1.57), down=0.9); V = np.zeros_like(R)
    for i in range(nu): t = np.linspace(0, 0.70 + 0.30 * pet[i], nv + 1) * nv; V[:, i] = np.stack([np.interp(t, np.arange(nv + 1), R[:, i, k]) for k in range(3)], 1)
    V = V.reshape(-1, 3); _, F, uv = K.grid(lambda u, v: np.zeros((len(u), 3)), nu, nv, closed=True); F, uv = F[:, ::-1], uv[:, ::-1]; V = W.smooth(V, F, 6, 0.5); yp = D.bind(Part('yunjian', V, F, uv, (1.0, 0.20), py, tris=1000, dens=1.2)); P.append(yp)
    for k in range(n): i = (int(round(k / n * nu)) % nu) + nu * nv; q = V[i]; d = dr[i % nu]; b = X.bell(q + np.array([0, -0.017, 0]) + d * 0.006, 0.0125, tris=90); b.W = {a: np.full(len(b.V), w[i]) for a, w in yp.W.items()}; P.append(b)
    q = D.ring(ny - 0.050, [0.0], off=0.058)[0]; g_ = X.gem(q, 0.022, z=(0, 0.35, 0.9), c=FIRE, c2='#fff0a0', bez=GOLD, sy=1.0, tris=150, name='bg', e=0.7); st = me.plate('brooch', star4(0, 0, 0.056, 8, 0.62), q - [0, 0, 0.006], z=(0, 0.35, 0.9), bulge=0.006, th=0.006, paint=lambda g: A.gold(g, GOLD), tris=120, curve=False); [D.bind(p_) for p_ in g_]; P += g_
    # —— 头发：蓬松的栗色长发，侧编一缕，月牙金梳 ——
    hr = me.hair('#3a1f16', '#7a4a2c', '#b47c4a', coll=[top, yp, cp], fr=0.062, vol=0.013, rough=0.36); base = hr.C + hr.dirv(math.pi, 1.00) * 0.122; P.append(hr.sweep('front', (-1.95, 1.95), base, me.ph, lift=0.020, nu=130, tris=820, freq=28, seed=2))
    me.strand([(-0.42, 1.10, 0.012), (-0.10, 0.92, 0.024), (0.30, 0.66, 0.031), (0.62, 0.44, 0.031), (0.88, 0.18, 0.026)], 0.075, 0.0195, grav=0.14, d=(0.25, -1, 0.10), keep=0.011); me.strand([(-0.40, 1.02, 0.014), (-0.18, 0.84, 0.028), (0.08, 0.62, 0.034), (0.30, 0.44, 0.034), (0.46, 0.28, 0.031)], 0.050, 0.0165, grav=0.18, d=(0.55, -1, 0.25), keep=0.012); me.strand([(-0.44, 1.00, 0.014), (-0.36, 0.80, 0.027), (-0.22, 0.60, 0.032), (-0.08, 0.44, 0.033)], 0.040, 0.0130, grav=0.18, d=(0.35, -1, 0.35), keep=0.012); me.strand([(-0.46, 1.10, 0.012), (-0.66, 0.86, 0.022), (-0.86, 0.58, 0.027), (-1.02, 0.28, 0.025)], 0.10, 0.0185, grav=0.14, d=(-0.15, -1, 0.10), keep=0.011)
    for q, L in (('L', 0.42), ('R', 0.42)): me.lock(q, 1.04, L, w=0.0185, wide=0.105, front=0.22, curl=0.13, cf=9); me.lock(q, 1.26, L * 0.9, w=0.0160, wide=0.120, front=0.17, curl=0.15, cf=8)
    fl = [hr.curtain('fall', 2.85, lambda x: 0.72 - 0.16 * x * x, narrow=0.10, width=0.150, pk=0.12, paint=me.ph, start=lambda x: 0.72 - 0.35 * x * x, seed=2, tris=950, off=0.014, keep=0.050, wave=0.026, vol=0.016), hr.curtain('fall2', 2.2, lambda x: 0.60 - 0.14 * x * x, narrow=0.10, width=0.130, pk=0.12, paint=me.ph, start=lambda x: 0.95 - 0.2 * x * x, seed=5, tris=700, off=0.030, keep=0.070, wave=0.030, rag=0.24, vol=0.016)]; P += fl
    for i in range(7): x = (i + 0.5) / 7 * 2 - 1; th = math.pi + x * 1.05; r = me.rng.random(); p0 = hr.on(th, 0.55, 0.030); p1 = hr.on(th, 0.05, 0.042); p2 = hr.on(th, -0.32, 0.046); g_ = hr.grow(p2, nrm(np.array([-math.sin(th) * 0.02, -1, -0.10])), 0.40 + 0.22 * r, 22, grav=0.06, keep=0.078, curl=0.16, cf=9 + 2 * r, ph=r * 6, pull=(np.array([x * 0.14, J['hip'][1] - 0.1, hr.C[2] - 0.26]), 0.06)); hr.add(np.concatenate([[p0, p1], g_]), 0.023 + 0.007 * r, 0.010, 'back', taper=(0.3, 0.9, 1, 0.8, 0.03), col=r)
    for i in range(5): a = i / 5 * TAU; th = np.linspace(0, 1, 9); r_ = 0.028 + 0.006 * math.sin(i * 2.1); c = base + np.array([0, 0.026, -0.010]); hr.add(c + np.stack([np.cos(a + th * 3.4) * r_, 0.024 * np.sin(th * math.pi + 0.4 * i) - 0.006, np.sin(a + th * 3.4) * r_], 1), 0.0170, 0.011, 'cap', up=lambda p_, c=c: nrm(p_ - c), taper=(0.35, 1, 1, 0.35), col=(i * 0.31) % 1, n=9)
    me.hairdone(extra=fl, seg=0.044)
    c = base + np.array([0, 0.050, -0.030]); t = np.linspace(-2.05, 2.05, 21); mo = [(0.088 * math.sin(a), -0.088 * math.cos(a)) for a in t] + [(0.070 * math.sin(a) * 1.03, 0.034 - 0.070 * math.cos(a)) for a in t[::-1][1:-1]]; me.plate('comb', mo, c + [0, 0.020, 0], z=(0, 0.12, 1), bulge=0.007, th=0.004, two=True, bend=0.0, bone='head', paint=lambda g: (A.gold(g, GOLD), g.mix(g.tile(pat.scrollband(), 0.05) * (g.A['r'] < 0.85) * 0.8, '#fff0c0', metal=1, h=0.0006)), tris=230, curve=False); P += X.gem(c + [0, -0.030, 0.012], 0.015, c=FIRE, c2='#fff0a0', bez=GOLD, bone='head', sy=1.0, tris=130, name='hg', e=0.7)
    for k in (1, -1): P.append(X.tassel(c + [k * 0.076, 0.050, 0.0], 0.10, 0.0065, '#d8442c', cap=GOLD, bone='head', tris=90))
    # —— 挑灯长杖 ——
    me.weapon('wep', 'R')
    def psh(g):
        A.wood(g, '#4a2a3a', '#22121c'); w_ = (np.abs(g.v - 0.38) < 0.10) * 1.0; s_ = (g.mv / 0.018 + g.u) % 1; g.mix(w_, NIGHT, rough=0.6); g.h += 0.0012 * w_ * np.sin(s_ * math.pi); q = ((g.mv / 0.22 + g.u) % 1); g.mix(ss(0.045, 0.030, np.abs(q - 0.5)) * (1 - w_) * (g.v > 0.52), GOLD, metal=1, h=0.0012)
        for v0, w0 in ((0.008, 0.010), (0.27, 0.006), (0.49, 0.006), (0.80, 0.008)): g.mix(ss(w0, w0 - 0.003, np.abs(g.v - v0)), GOLD, rough=0.26, metal=1, h=0.0028)
    me.w('shaft', K.tube([[0, y, 0] for y in np.linspace(-0.78, 0.80, 26)], 0.0180, 11, up=(0, 0, 1)), (0.113, 1.58), psh, 260)
    a = np.linspace(math.pi, -0.55, 20); cr = np.stack([0 * a, 0.80 + 0.075 * 0 + np.maximum(0, np.sin(a)) * 0.21 + np.minimum(0, np.sin(a)) * 0.10 + 0.08, 0.135 + 0.135 * np.cos(a)], 1); cr = np.concatenate([[[0, 0.79, 0]], cr]); me.w('crook', K.tube(K.curve(cr)(np.linspace(0, 1, 44)), lambda t: 0.0185 * (1 - 0.55 * t) + 0.002, 9, up=(1, 0, 0)), (0.10, 0.95), lambda g: (A.gold(g, GOLD), g.mix(A.sample(pat.scrollband(), g.mv / 0.12, (g.u * 2) % 1) * 0.85, '#fff0c0', metal=1, h=0.0008), g.mix(ss(0.012, 0.009, np.abs(((g.mv / 0.12) % 1) - 0.5) * 0.12), NIGHT, metal=0.4)), 420)
    hx_, hz_ = cr[-1][1], cr[-1][2]; me.w('finial', (lambda m: (m[0] + [0, 0.80 + 0.09, -0.012], m[1], m[2]))(K.lathe([(0.002, 0.075), (0.012, 0.060), (0.020, 0.040), (0.012, 0.022), (0.026, 0.0), (0.012, -0.022), (0.002, -0.030)], 12)), (0.12, 0.13), lambda g: (g.fill(g.ramp(g.v, '#fff2b0', '#ffb040', '#e06a20'), 0.2), g.emit.__setitem__(slice(None), 0.6)), 120, cls=4)
    hp = np.array([0, hx_, hz_]); me.rig.add('lamp', 'wep', np.array([hp[0], -hp[2], hp[1]]) + me.wo); [me.held(p_, 'lamp') for p_ in lampion(hp + [0, -0.235, 0], 0.088, 0.185, name='big')]
    V, F, uv = K.lathe([(0.002, -0.90), (0.010, -0.86), (0.020, -0.80), (0.0245, -0.775), (0.018, -0.765)], 10); me.w('spike', (V, F, uv), (0.12, 0.14), lambda g: A.gold(g, GOLD), 70)
    me.slv(); me.skirtbones(yw - 0.04, 0.08, 0.13, 0.36); return me.done(y=0.14)
