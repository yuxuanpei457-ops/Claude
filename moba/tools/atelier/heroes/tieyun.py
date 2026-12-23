"""铁昀：锻星匠。古铜色皮肤、星轨纹身、黑铁肩甲、皮围裙，一柄陨铁大锤。"""
import math, numpy as np
import kit as K, paint as A, pat, wear as W, props as X
from kit import Part, TAU
from human import ss, nrm
from raster import cells, noise
from looks import Look, edged, pat_on, lacquer, folds

IRON, GOLD, HOT, LEA = '#4c525f', '#dca044', '#ff9a34', '#4a2c1c'


def build(quick=False):
    def stub(g):  # 胡茬和星轨纹身
        P = g.P; J = me.J; m = J['mouth']; d = np.hypot((P[:, 0]) / 0.060, (P[:, 1] - m[1] + 0.026) / 0.040); w = ss(1.15, 0.55, d) * ss(m[2] - 0.075, m[2] - 0.035, P[:, 2]) * (1 - ss(1.0, 0.7, np.hypot(P[:, 0] / 0.030, (P[:, 1] - m[1]) / 0.0095))); g.mix(w * (0.22 + 0.30 * (noise(P, 900, 3, 1) > 0.52)), '#2a1c16', rough=0.7)
    def tattoo(g):  # 左胸到肩头的星图：同心弧、星点和连线，微微发光
        P = g.P; J = me.J; c = np.array([0.095, J['chest'][1] + 0.085]); p = P[:, :2] - c; r = np.hypot(p[:, 0], p[:, 1]); a = np.arctan2(p[:, 1], p[:, 0]); fr = (g.N[:, 2] > 0.0) & (P[:, 0] > -0.02); m = np.zeros(g.n)
        for R, w_, dash in ((0.030, 0.0016, 0), (0.052, 0.0013, 18), (0.078, 0.0018, 0), (0.104, 0.0012, 30)): m = np.maximum(m, ss(w_, w_ * 0.4, np.abs(r - R)) * ((np.sin(a * dash) > -0.2) if dash else 1))
        for k in range(8): b = k * TAU / 8 + 0.2; R = (0.052, 0.078, 0.104)[k % 3]; q = np.hypot(p[:, 0] - math.cos(b) * R, p[:, 1] - math.sin(b) * R); m = np.maximum(m, ss(0.0052, 0.0030, q)); m = np.maximum(m, ss(0.0011, 0.0005, np.abs(p[:, 0] * -math.sin(b) + p[:, 1] * math.cos(b))) * (p[:, 0] * math.cos(b) + p[:, 1] * math.sin(b) > 0.030) * (r < R))
        g.mix(m * fr, '#ffb060', rough=0.35, emit=0.55)
    me = Look(1, quick, skin='#c08456', skinfn=stub, curl=(1.0, 1.0), hands=False, hum=dict(muscle=0.98, weight=0.55, height=1.84, head=1.10, hand=1.14, neck=0.96, neckr=1.10, shoulder=1.10, chest=1.05, armr=1.08, waist=0.96, legs=1.03), face=dict(w=0.0180, hu=0.0080, hl=0.0042, jaw=1.0), targets={'head/head-square': 0.35, 'head/head-oval': 0.0, 'chin/chin-triangle': 0.0, 'chin/chin-bones-out': 0.3},
              paint=dict(brow='#1c1210', browt=0.0046, lip='#9a5a44', shadow='#6a3a24', liner='#1a100c', blushk=0.0), iris=dict(col=('#4a2208', '#d07820', '#ffd070')), lash='#1a100c')
    H, D, J, P = me.H, me.D, me.J, me.P; ny = me.ny; yw = J['spine'][1] - 0.012; body = lambda g: (A.skin(g, me.skin, H, warm=0.25), tattoo(g), setattr(g, 'cav', 0.55))
    # —— 上身：赤膊，纹身 ——
    me.bare('torso', lambda V: np.where((V[:, 1] > yw - 0.05) & (sum(H.W[:, H.ix[n]] for n in H.names if n[:4] in ('hand', 'thum') or n[0] == 'f' and n[1:2].isdigit()) < 0.5), 1, -1), tris=3000, dens=1.15, paint=body)
    # —— 手套、护臂 ——
    glove = lambda g: (A.leather(g, '#33211a', rough=0.6), folds(g, 0.35, 26)); P += W.hands(D, glove, dens=1.0, up=0.035)
    def brace(g):
        A.metal(g, IRON, rough=0.40); m = g.tile(pat.fire(), 0.150, du=0.1) * ss(0.16, 0.20, g.v) * ss(0.92, 0.88, g.v); g.mix(m, GOLD, rough=0.28, metal=1, h=0.0014); L = g.part.size[1]
        for q, w_ in ((0.012, 0.011), (L - 0.013, 0.012), (L * 0.13, 0.004)): g.mix(ss(w_, w_ - 0.002, np.abs(g.mv - q)), GOLD, rough=0.26, metal=1, h=0.0016)
        rv = np.hypot(((g.u * 10) % 1 - 0.5) * g.part.size[0] / 10, g.mv - 0.012); g.mix(ss(0.0042, 0.0030, rv), '#fff0c0', metal=1, h=0.0014)
    for sd in 'LR':
        me.wrap('fore', sd, 0.20, 0.93, off=0.010, paint=brace, cls=3, flare=(0.014, 0.006), tris=300, name='brace'); me.wrap('fore', sd, 0.10, 0.24, off=0.006, paint=lambda g: A.leather(g, LEA), tris=110, name='cuff')
        me.wrap('fore', sd, 0.36, 0.76, off=0.017, th=(-0.9, 0.95), paint=edged(lambda g: (A.metal(g, '#5a6170', rough=0.36), g.mix(g.tile(pat.stars(), 0.09), HOT, emit=0.0, metal=1, h=0.0012)), 0.006, GOLD, sides='uv'), cls=3, pro=lambda u, v: 0.016 * np.sin(u * math.pi) * np.sin(v * math.pi) ** 0.5, tris=170, name='guard')
    # —— 裤子、靴子、护胫 ——
    def pp(g): A.cloth(g, '#3a2a2c', '#2a2026'); folds(g, 0.25, 12); g.mix(g.tile(pat.fret(), 0.05) * ss(0.035, 0.030, np.abs(g.P[:, 1] - 0.62)) * 0, GOLD)
    pt = me.pants('pants', yw - 0.01, 0.335, off=0.012, bag=0.036, paint=pp, tris=1500)
    def pb(g): A.leather(g, '#33211a', rough=0.5); folds(g, 0.55, 18); g.mix(ss(0.120, 0.134, g.P[:, 2] - J['footL'][2] - 0.02) * (g.P[:, 1] < 0.09) * 0, IRON); A.trim(g, g.A['bd'], 0.020, '#6a4428', lc=GOLD); q = g.P - J['footL']; g.mix(ss(0.016, 0.014, np.abs(q[:, 2] - 0.045 + (q[:, 1] - 0.02) * 0.9)) * (g.P[:, 1] < 0.13) * (q[:, 2] > 0), '#5c3a24', h=0.0022)
    me.boots(top=0.42, off=0.022, fat=1.22, flare=0.010, sole='#17110e', paint=pb, toe=0.010, tris=560)
    shin = edged(lambda g: (A.metal(g, IRON, rough=0.38), g.mix(ss(0.0022, 0.0012, np.abs(np.abs(g.mu - g.part.size[0] / 2) - 0.012 - 0.030 * g.v * (1 - g.v))), GOLD, rough=0.28, metal=1, h=0.0014), g.mix(g.tile(pat.fire(), 0.17, du=0.18, dv=0.1) * ss(0.40, 0.45, g.v) * 0, GOLD)), 0.011, GOLD, lc='#ffe0a0', metal=1)
    me.wrap('shin', 'L', 0.10, 0.84, off=0.036, th=(-1.30, 1.30), paint=shin, cls=3, pro=lambda u, v: 0.014 * np.sin(u * math.pi) ** 2 + 0.022 * np.exp(-((v - 0.03) / 0.10) ** 2) * np.sin(u * math.pi), tris=340, name='greave', mir=True)
    for t in (0.30, 0.62): me.wrap('shin', 'L', t, t + 0.055, off=0.034, paint=lambda g: (A.leather(g, '#33201a'), g.mix(ss(0.004, 0.003, np.abs(g.v - 0.5) * 0.025) * 0, GOLD)), tris=100, name='strapl', mir=True, nu=24, nv=4)
    me.wrap('shin', 'L', -0.13, 0.07, off=0.046, th=(-1.05, 1.05), paint=edged(lambda g: (A.metal(g, '#626a7a', rough=0.32), g.mix(ss(0.018, 0.015, np.hypot(g.mu - g.part.size[0] / 2, g.mv - g.part.size[1] / 2)), HOT, metal=0.0, emit=0.45, h=0.002)), 0.008, GOLD), cls=3, pro=lambda u, v: 0.024 * np.sin(u * math.pi) * np.sin(v * math.pi), tris=170, name='knee', mir=True)
    # —— 腰：战裙、皮围裙、宽腰带 ——
    def clothp(g): A.cloth(g, '#a83420', '#5e1a18'); g.mix(g.tile(pat.fire(), 0.25) * ss(0.25, 0.55, g.v), '#e8862c', h=0.0005, rough=0.6); d = np.minimum((1 - g.v) * g.part.size[1], np.minimum(g.u, 1 - g.u) * g.part.size[0]); A.trim(g, d, 0.030, '#3a1a18', GOLD, pat.fret(), 0.05, along=g.mu + g.mv, lc='#f4c060'); g.mix((d < 0.006) * 0.8, '#1a0c0a')
    sk = me.skirt('kilt', yw + 0.005, lambda a: 0.50 + 0.10 * np.cos(a + math.pi), 0.20, th=(0.55, TAU - 0.55), nu=120, nv=54, off=0.030, full=0.10, wav=9, coll=[pt], wind=((0.2, 0.0, -0.5), 12, 1.0), paint=clothp, tris=1300)
    S0 = me.surf(pt, sk)
    def apron(g): A.leather(g, '#5c3722', rough=0.62, sc=170); g.mul(1 - 0.35 * ss(0.5, 1.0, g.v)); d = np.minimum((1 - g.v) * g.part.size[1], np.minimum(g.u, 1 - g.u) * g.part.size[0]); A.stitch(g, d, 0.014, g.mu + g.mv, '#d8b070', 0.010, 0.0011); g.mix(ss(0.0055, 0.004, d), '#24140c', h=0.001); c = A.Canvas(g.part.size, 512); cx, cy = 0.5, 0.52; [c.line([(cx, cy), (cx + 0.36 * math.cos(q) * g.part.size[1] / g.part.size[0] * 0.55, cy + 0.20 * math.sin(q))], 0.005) for q in np.arange(8) * TAU / 8]; c.dot(cx, cy, 0.030, w=0.004).dot(cx, cy, 0.050, w=0.003).dot(cx, cy, 0.012); g.mix(g.img(c.arr()), GOLD, rough=0.3, metal=1, h=0.0012); b = cells(g.P, 34, 5); g.mix(ss(0.16, 0.05, b[:, 0]) * (b[:, 2] > 0.86) * 0.8, '#150b08')
    me.tab('apron', yw - 0.005, 0.24, 0.50, S0, paint=apron, tip=0.05, flare=0.30, off=0.016, tris=340, out=0.10)
    def beltp(g): A.leather(g, '#3a2218', rough=0.5); d = np.abs(g.v - 0.5) * g.part.size[1]; w_ = g.part.size[1] / 2; g.mix(ss(w_ - 0.010, w_ - 0.007, d), GOLD, rough=0.28, metal=1, h=0.0018); k = (g.mu / 0.052) % 1 - 0.5; r = np.hypot(k * 0.052, (g.v - 0.5) * g.part.size[1]); g.mix(ss(0.013, 0.011, r), GOLD, rough=0.25, metal=1, h=0.004); g.mix(ss(0.0065, 0.005, r), HOT, rough=0.2, metal=0, emit=0.5, h=0.001)
    bl = me.belt(yw + 0.012, w=0.098, paint=beltp, off=0.020, h=0.010, tris=420)
    c0 = D.ring(yw + 0.012, [0.0], off=0.048)[0]; star = lambda r0, r1, n_: [(math.sin(k * math.pi / n_) * (r0 if k % 2 == 0 else r1), math.cos(k * math.pi / n_) * (r0 if k % 2 == 0 else r1)) for k in range(2 * n_)]
    me.plate('buckle', star(0.078, 0.056, 8), c0, bulge=0.016, th=0.012, bend=1.6, bone='spine', paint=lambda g: (A.metal(g, IRON, rough=0.36), g.mix(ss(0.80, 0.84, g.A['r']), GOLD, rough=0.26, metal=1, h=0.002), g.mix(ss(0.05, 0.02, np.abs(g.A['r'] - 0.62)), GOLD, metal=1, h=0.0015)), tris=230); P += X.gem(c0 + [0, 0, 0.013], 0.028, c='#ff7a1a', c2='#fff0a0', bez=GOLD, bone='spine', sy=1.0, e=0.50, tris=170, name='core')
    # —— 胸前斜挎的皮带 ——
    Sb = me.surf(); sp = [(ny - 0.045, 0.75), (J['chest'][1] + 0.12, 0.42), (J['chest'][1] + 0.02, 0.05), (J['spine'][1] + 0.08, -0.55), (yw + 0.05, -1.15)]; bp = [(yw + 0.05, -1.15 - 0.4), (J['chest'][1] - 0.05, -2.3), (J['chest'][1] + 0.10, -3.2), (ny - 0.03, -4.4), (ny - 0.045, 0.75 - TAU)]
    def strap(g): A.leather(g, '#54301e', rough=0.55); d = (0.5 - np.abs(g.v - 0.5)) * g.part.size[1]; A.stitch(g, d, 0.006, g.mu, '#d8b070', 0.009, 0.0010); g.mix(ss(0.0028, 0.0018, d), '#20120a', h=0.0008); k = (g.mu / 0.075) % 1 - 0.5; r = np.hypot(k * 0.075, (g.v - 0.5) * g.part.size[1]); g.mix(ss(0.0085, 0.0070, r), GOLD, rough=0.26, metal=1, h=0.003)
    for i, q in enumerate((sp, bp)): P.append(D.bind(W.band(Sb, [D.ring(y, [a])[0] for y, a in q], w=0.046, h=0.006, off=0.005, name='strap', paint=strap, tris=190)))
    # —— 肩甲：左肩三层黑铁，右肩皮垫 ——
    def pld(g):
        A.metal(g, '#4a5160', rough=0.36); L = g.part.size[1]; d = (1 - g.v) * L; a = (g.u - 0.5) * g.part.size[0]; lm = g.A['lame'][0] if len(g.A['lame']) else 0
        if lm < 0.5: g.mix(g.tile(pat.fire(), 0.17, du=0.33) * ss(0.030, 0.034, d) * ss(0.10, 0.2, g.v), GOLD, rough=0.27, metal=1, h=0.0018)
        else: k_ = ((g.u * 15) % 1 - 0.5) * g.part.size[0] / 15; g.mix(ss(0.0030, 0.0016, np.abs(k_)) * ss(0.030, 0.034, d), '#23262e', h=-0.0022)
        g.mix(ss(0.016, 0.0145, d), GOLD, rough=0.24, metal=1, h=0.0026); g.mix(ss(0.0028, 0.0016, np.abs(d - 0.024)), GOLD, rough=0.26, metal=1, h=0.0012); k = (g.u * 15 + 0.5) % 1 - 0.5; g.mix(ss(0.0058, 0.0044, np.hypot(k * g.part.size[0] / 15, d - 0.0075)), '#ffeebc', metal=1, h=0.0022)
    ed = lambda a: 0.10 * np.cos(a * 1.5) ** 2 - 0.04; me.pauldron('L', 3, r=(0.158, 0.130, 0.152), up=0.030, out=0.018, tilt=0.38, phi=(1.05, 2.0), drop=0.040, paint=pld, edge=ed, lift=0.10, tris=520)
    P += X.gem(J['armL'] + np.array([0.118, 0.080, 0.092]), 0.032, z=(0.60, 0.38, 0.70), c='#ff7a1a', c2='#fff0a0', bez=GOLD, e=0.50, sy=1.0, tris=170, name='sgem'); [q.rigid('clavL') for q in P[-2:]]
    sp_ = []; o = J['armL']; [sp_.append(K.tube([o + np.array([0.030 + 0.048 * k, 0.140 - 0.020 * k * k, -0.012]), o + np.array([0.040 + 0.066 * k, 0.185 - 0.020 * k * k, -0.016]), o + np.array([0.052 + 0.086 * k, 0.228 - 0.030 * k * k, -0.030])], lambda t: 0.024 * (1 - t) ** 0.75 + 0.0008, 8)) for k in range(3)]; q = Part('spikes', *K.merge(sp_), (0.40, 0.11), lambda g: (A.metal(g, '#6a7080', rough=0.28), g.mix(ss(0.26, 0.18, g.v), GOLD, metal=1, h=0.001)), tris=190, cls=3); P.append(q.rigid('clavL'))
    me.pad('padR', J['armR'] + np.array([-0.030, 0.045, 0.0]), 0.128, off=0.014, sq=(1.0, 0.92, 1.0), paint=lambda g: (A.leather(g, '#4a2c1e', rough=0.5), A.stitch(g, g.A['bd'], 0.016, g.A['ba'], '#d8b070', 0.011, 0.0012), g.mix(ss(0.0085, 0.0070, g.A['bd']), '#7a4c2a', h=0.0012), g.mix(g.tile(pat.fire(), 0.17) * ss(0.030, 0.036, g.A['bd']) * 0.55, '#8a5a34', h=0.0006)), tris=330)
    # 项上：红围脖、护符
    def scarf(g): A.cloth(g, '#b23a22', '#7c2018'); g.h += 0.002 * np.sin(g.mu * 260 + 2.2 * g.n3(20, 3, 2)); g.mix(g.tile(pat.stars(), 0.06) * 0.6, '#f0a040', h=0.0003)
    me.collar(w=0.060, y=0.000, paint=scarf, off=0.020, tris=260, name='scarf', surf=Sb)
    # —— 头发：短发往后梳，脑后束一小髻；红抹额 ——
    hr = me.hair('#1c1414', '#3e2a24', '#5a3c30', fr=0.058, vol=0.010, rough=0.42); top = hr.C + hr.dirv(math.pi, 0.80) * 0.115; P.append(hr.sweep('swp', (-1.75, 1.75), top, me.ph, lift=0.016, nu=130, tris=760, freq=26, groove=0.0030, seed=3)); P.append(hr.sweep('swb', (1.6, TAU - 1.6), top, me.ph, start=lambda a: -0.62, lift=0.006, nu=90, tris=420, freq=22, groove=0.0024, seed=5))
    rg = me.rng
    for i in range(13):
        t0 = -0.95 + 1.9 * i / 12; r = rg.random(); a = hr.on(t0, hr.line(t0) + 0.10, 0.008); b = hr.on(t0 * 1.02, hr.line(t0) + 0.42, 0.030 + 0.012 * r); c = hr.on(t0 * 1.15 + (math.pi if False else 0), 1.05, 0.044 + 0.016 * r); d = c + nrm(np.array([math.sin(t0) * 0.5, 0.42 + 0.25 * r, -1.0])) * (0.055 + 0.03 * r); hr.add([a, b, c, d], 0.0150 + 0.004 * r, 0.0068, 'cap', up=lambda q: nrm(q - hr.C), taper=(0.35, 1, 0.9, 0.03), col=r)
    for k in (1, -1): me.bang(k * 0.20, 0.95, k * 0.42, 0.055, w=0.0105, out=0.9, fwd=0.6, lift=0.034); me.bang(k * 0.8, 0.5, k * 1.18, 0.075, w=0.0115, out=0.2, fwd=0.3, lift=0.012)
    me.tail(top + np.array([0, 0.006, -0.006]), n=8, L=0.17, w=0.016, h=0.007, up=0.7, back=-0.8, spread=0.55, tag='cap', grav=0.10, keep=0.02, seg=9, rag=0.35); hr.add(top + np.stack([np.cos(np.linspace(0, TAU, 16)) * 0.021, np.sin(np.linspace(0, TAU, 16)) * 0.016 + 0.004, np.sin(np.linspace(0, TAU, 16)) * 0.018], 1), 0.009, 0.007, 'cap', taper=(1, 1, 1, 1), n=12); me.hairdone(seg=0.032)
    ha = np.linspace(0, TAU, 33)[:-1]; hq = np.array([hr.on(t, 0.36 - 0.24 * (0.5 - 0.5 * math.cos(t)), 0.012) for t in ha]); hb = W.band(hr.skull, hq, w=0.030, h=0.004, close=True, off=0.013, name='headband', push=False, tris=220, paint=lambda g: (A.cloth(g, '#a62c1c', '#7a1c16'), A.trim(g, (0.5 - np.abs(g.v - 0.5)) * g.part.size[1], 0.005, GOLD, lc='#ffd890'))); P.append(hb.rigid('head'))
    P += X.gem(hr.on(0, 0.36, 0.020), 0.0115, c='#ff7a1a', c2='#fff0a0', bez=GOLD, bone='head', sy=1.0, e=0.9, tris=130, name='hgem')
    for k in (1, -1): o = hr.on(math.pi, 0.12, 0.020); Q = [o, o + [k * 0.02, -0.03, -0.035], o + [k * 0.045, -0.12, -0.055], o + [k * 0.055, -0.24, -0.060]]; r = X.ribbon(Q, 0.026, (0, 0, -1), 'htail', lambda g: A.cloth(g, '#b03020', '#7a1c16'), tris=70, curlx=0.06); P.append(r.rigid('head'))
    # —— 陨铁大锤 ——
    me.weapon('wep', 'R')
    def shaft(g):
        A.wood(g, '#5a3622', '#2c180e'); w_ = (np.abs(g.v - 0.42) < 0.17) * 1.0; s_ = ((g.mv / 0.022 + g.u) % 1); g.mix(w_, '#3a2016', rough=0.7); g.mul(1 - 0.35 * w_ * ss(0.25, 0.0, np.abs(s_ - 0.5) * -1 + 0.5)); g.h += 0.0012 * w_ * np.sin(s_ * math.pi)
        for v0 in (0.02, 0.24, 0.60, 0.80, 0.97): g.mix(ss(0.016, 0.013, np.abs(g.v - v0)), GOLD, rough=0.26, metal=1, h=0.003)
    me.w('shaft', K.tube([[0, y, 0] for y in np.linspace(-0.66, 0.74, 26)], 0.0195, 12, up=(0, 0, 1)), (0.12, 1.40), shaft, 260)
    hy = 0.86; pr = [(0.0, -0.262), (0.118, -0.262), (0.150, -0.244), (0.158, -0.190), (0.150, -0.150), (0.118, -0.132), (0.112, 0.0), (0.118, 0.132), (0.150, 0.150), (0.158, 0.190), (0.150, 0.244), (0.118, 0.262), (0.0, 0.262)]; V, F, uv = K.lathe(pr, 40); a = np.arctan2(V[:, 0], V[:, 2]); q8 = np.cos(math.pi / 8) / np.maximum(np.cos((a + math.pi / 8) % (math.pi / 4) - math.pi / 8), 0.5); k8 = 0.72; V[:, [0, 2]] *= (1 + (q8 - 1) * k8)[:, None]; V = V[:, [0, 2, 1]] * [0.92, 1, 1] + [0, hy, 0]
    def head(g):
        A.metal(g, '#3e4450', rough=0.46); Pp = g.P - me.wo; z_ = -Pp[:, 1]; e = cells(g.P, 24, 7); cr = ss(0.075, 0.0, e[:, 1] - e[:, 0]) * ss(0.45, 0.62, noise(g.P, 9, 4, 3)); d = cells(g.P, 80, 3); g.h -= 0.0012 * ss(0.55, 0, d[:, 0]); g.mul(0.80 + 0.35 * noise(g.P, 30, 8, 4)); band = ss(0.120, 0.114, np.abs(z_)); g.mix(band, '#2e323c', rough=0.4); orn = A.sample(pat.scrollband(), g.mu / 0.16, np.clip((z_ + 0.115) / 0.23 * 2, 0, 2) % 1) * band; g.mix(orn, GOLD, rough=0.27, metal=1, h=0.0022)
        g.mix(cr * (1 - band), '#ff8a24', rough=0.4, metal=0, emit=0.95, h=-0.004); g.mix(ss(0.12, 0.02, e[:, 1] - e[:, 0]) * (1 - band) * ss(0.45, 0.62, noise(g.P, 9, 4, 3)) * 0.5, '#8a2c10', emit=0.25)
        for z0, w_ in ((0.124, 0.008), (0.247, 0.010), (0.160, 0.004)): g.mix(ss(w_, w_ - 0.002, np.abs(np.abs(z_) - z0)), GOLD, rough=0.25, metal=1, emit=0, h=0.0024)
        rr = np.hypot(Pp[:, 0] / 0.92, Pp[:, 2] - hy); fc = ss(0.255, 0.260, np.abs(z_)); g.mix(fc * ss(0.045, 0.040, rr), '#ffb040', metal=0, emit=0.9); g.mix(fc * ss(0.005, 0.003, np.abs(rr - 0.075)), GOLD, metal=1, h=0.002)
    me.w('hammer', (V, F, uv), (0.92, 0.95), head, 900, dens=1.15)
    for k in (1, -1):  # 两侧星核
        s_ = me.plate('starp', star(0.074, 0.040, 8), [0, 0, 0], bulge=0.016, th=0.010, bone='wep', paint=lambda g: A.gold(g, GOLD), tris=170); s_.V = s_.V[:, [2, 1, 0]] * [k, 1, 1] + [k * 0.114, hy, 0]; P.remove(s_); me.held(s_); s_.F, s_.uv = (s_.F[:, ::-1], s_.uv[:, ::-1]) if k > 0 else (s_.F, s_.uv)
        for q in X.gem([k * 0.128, hy, 0], 0.034, z=(k, 0, 0), y=(0, 1, 0), c='#ff7a1a', c2='#fff4b0', bez=GOLD, sy=1.0, e=1.0, tris=180, name='mg'): me.held(q)
    sp_ = [K.tube([[0, hy + 0.10, 0], [0, hy + 0.17, 0], [0, hy + 0.255, 0]], lambda t: 0.036 * (1 - t) ** 0.9 + 0.001, 8)]; me.w('crownsp', K.merge(sp_), (0.2, 0.16), lambda g: (A.metal(g, '#6a7080', rough=0.28), g.mix(ss(0.25, 0.15, g.v), GOLD, metal=1, h=0.001)), 90)
    me.w('collar1', K.lathe([(0.020, 0.66), (0.042, 0.68), (0.046, 0.72), (0.036, 0.75), (0.050, 0.77), (0.050, 0.79)], 20), (0.24, 0.16), X.pgold(GOLD, pat.scrollband(), 0.05), 150); me.w('pommel', K.lathe([(0.001, -0.775), (0.022, -0.765), (0.036, -0.735), (0.032, -0.700), (0.018, -0.68), (0.024, -0.665), (0.019, -0.65)], 18), (0.18, 0.15), X.pgold(GOLD), 130); t = X.tassel([0, -0.765, 0], 0.17, 0.016, '#c03a20', cap=GOLD, d=(0, -1, 0.1), tris=130); me.held(t)
    me.skirtbones(yw - 0.04, 0.42, 0.15, 0.30); return me.done(y=0.10)
