"""醉川：酿酒翁。圆肚皮、大斗笠、一把白胡子，敞着绿袍，背上一只大朱漆葫芦，手里拎着酒坛就打。"""
import math, numpy as np
import kit as K, paint as A, pat, wear as W, props as X
from kit import Part, TAU
from human import ss, nrm
from raster import noise
from looks import Look, edged, folds

GREEN, MOSS, DEEP, CREAM, RED, STRAW, GOLD, LAC, LEA, WHITE = '#5f7f3a', '#8fa64e', '#2f4226', '#f0e4c8', '#c23424', '#d8b068', '#e0a848', '#8c2a18', '#5a3a22', '#f6f2ea'

# 「酒」字的笔画（0..1 方格，y 向下）
JIU = [[(0.13, 0.13), (0.23, 0.24)], [(0.06, 0.39), (0.17, 0.49)], [(0.07, 0.90), (0.15, 0.78), (0.25, 0.60)], [(0.34, 0.16), (0.97, 0.15)], [(0.39, 0.37), (0.39, 0.93)], [(0.39, 0.37), (0.92, 0.36), (0.92, 0.93)], [(0.39, 0.90), (0.92, 0.90)], [(0.57, 0.17), (0.56, 0.42), (0.47, 0.58)], [(0.74, 0.17), (0.74, 0.50), (0.85, 0.56)], [(0.40, 0.72), (0.91, 0.72)]]


def jiu(px=256):
    """酒字的贴图"""
    c = A.Canvas((1, 1), px); [c.line([(x * 0.84 + 0.08, 1 - (y * 0.84 + 0.08)) for x, y in s], 0.075) for s in JIU]; return c.arr()


def vessel(rows, n=36): return K.lathe(rows, n)


def build(quick=False):
    JI = jiu()
    def ruddy(g):  # 醉意：鼻头、两颊、肚皮和胸口泛红；额头和眼角的皱纹
        P = g.P; J = me.J; e = me.ey; m = J['mouth']; fz_ = P[:, 2] > m[2] - 0.045
        for i, y0 in enumerate((0.040, 0.049, 0.058)): x = P[:, 0]; yl = e + y0 - 0.10 * x * x / 0.03 + 0.0012 * np.sin(x * 120 + i); g.mix(ss(0.0016, 0.0004, np.abs(P[:, 1] - yl)) * ss(0.040, 0.026, np.abs(x)) * fz_ * 0.55, '#9a5a3e', h=-0.0012)
        for k in (1, -1):
            for a in (-0.35, 0.05, 0.42): q = P[:, :2] - [k * 0.056, e]; t = q[:, 0] * k * math.cos(a) + q[:, 1] * math.sin(a); s_ = -q[:, 0] * k * math.sin(a) + q[:, 1] * math.cos(a); g.mix(ss(0.0013, 0.0003, np.abs(s_)) * ss(0.0, 0.004, t) * ss(0.020, 0.010, t) * (P[:, 2] > m[2] - 0.075) * 0.55, '#9a5a3e', h=-0.0010)
        nz = np.linalg.norm((P - [0, m[1] + 0.036, m[2] + 0.020]) / [0.020, 0.017, 0.030], axis=1); g.mix(ss(1.25, 0.35, nz) * 0.62, '#d8503c')
        for k in (1, -1): d = np.linalg.norm((P - [k * 0.044, e - 0.032, m[2] - 0.010]) / [0.026, 0.017, 0.040], axis=1); g.mix(ss(1.3, 0.2, d) * 0.46, '#dc5a42')
    def pot(H):  # 圆滚滚的肚皮
        V, J = H.V, H.J; t = sum(H.W[:, H.ix[n]] for n in ('hip', 'spine', 'chest')); y0 = J['spine'][1] + 0.075; c = np.array([0, y0, J['spine'][2] + 0.01]); d = V - c; r = np.hypot(d[:, 0], d[:, 2]) + 1e-6; f = np.clip(d[:, 2] / r * 0.62 + 0.42, 0, 1); k = np.exp(-(np.where(d[:, 1] > 0, d[:, 1] / 0.165, d[:, 1] / 0.120)) ** 2) * f * t; V[:, 0] += d[:, 0] / r * 0.060 * k; V[:, 2] += d[:, 2] / r * 0.105 * k; V[:, 1] -= 0.012 * k
    me = Look(1, quick, skin='#eab48c', skinfn=ruddy, mold=pot, curl=(1.0, 0.95), hum=dict(muscle=0.55, weight=1.22, old=0.45, height=1.66, head=1.20, hand=1.16, neck=0.72, neckr=1.02, shoulder=1.04, legs=0.92, torso=1.0, armr=1.06, legr=0.92, abd=0.62, elbow=0.55, waist=1.0),
              targets={'stomach/stomach-pregnant-incr': 1.05, 'head/head-round': 0.6, 'head/head-oval': 0.0, 'chin/chin-triangle': 0.0, 'nose/nose-point-width-less': 0.0, 'nose/nose-width1-min': 0.0, 'nose/nose-width2-min': 0.0, 'nose/nose-width3-min': 0.0, 'nose/nose-scale-horiz-decr': 0.0, 'nose/nose-point-width-more': 0.55, 'cheek/l-cheek-volume-inflate': 0.6, 'cheek/r-cheek-volume-inflate': 0.6, 'mouth/mouth-laugh-lines-in': 0.5},
              face=dict(w=0.0192, hu=0.0086, hl=0.0054, lift=0.0020, nosew=1.02, mouthw=0.96, jaw=1.02, smile=0.0060, nosey=0.10), paint=dict(brow='#e6e0d4', browt=0.0030, lip='#c06a58', shadow='#a85a44', liner='#33201a', blush='#e0604a', blushk=0.30, linerk=0.6), iris=dict(col=('#3a2412', '#a87434', '#f0cf90')), lash='#4a3830')
    H, D, J, P = me.H, me.D, me.J, me.P; ny = me.ny; yw = J['spine'][1] - 0.030; cy_ = J['chest'][1]; cz = me.cz
    ed = lambda g: np.minimum((1 - g.v) * g.part.size[1], np.minimum(g.u, 1 - g.u) * g.part.size[0])
    # —— 圆肚皮、胸口、手臂 ——
    hd = sum(H.W[:, H.ix[n]] for n in H.names if n[:4] in ('hand', 'thum') or n[0] == 'f' and n[1:2].isdigit())
    def belly(g): A.skin(g, me.skin, H, warm=0.35); P_ = g.P; nv = D.ring(yw + 0.115, [0.0])[0]; d = np.linalg.norm((P_ - nv) / [0.013, 0.010, 0.05], axis=1); g.mix(ss(1.1, 0.4, d) * 0.65, '#8a4a34', h=-0.006); g.mix(ss(0.16, 0.02, np.linalg.norm(P_ - nv, axis=1)) * 0.16, '#f0a080')
    me.bare('torso', lambda V: np.where((V[:, 1] > yw - 0.05) & (hd < 0.5), 1, -1), tris=1900, dens=0.95, paint=belly)
    # —— 敞怀绿袍：竹叶暗纹，宽边 ——
    ow = lambda y: 0.052 + 0.110 * ss(ny - 0.03, yw + 0.10, y)
    def pt(g):
        P_ = g.P; A.silk(g, GREEN, rough=0.58); g.col = g.ramp(np.clip((ny - P_[:, 1]) / (ny - yw), 0, 1), MOSS, GREEN, '#4c6a30'); folds(g, 0.7, 8); g.mix(g.tile(pat.bamboo(), 0.24) * 0.55, '#c8d884', rough=0.45, h=0.0004); fr = (P_[:, 2] > cz + 0.03) * 1.0; d = np.where(fr > 0, np.abs(P_[:, 0]) - ow(P_[:, 1]), 9.0); d = np.minimum(d, np.where((P_[:, 1] > ny - 0.05) & (np.abs(P_[:, 0]) < 0.14), g.A['bd'], 9.0)); w_ = 0.044
        g.mix(ss(w_, w_ - 0.0015, d), DEEP, rough=0.45); g.mix(A.sample(pat.scrollband(), (P_[:, 1] + np.abs(P_[:, 0]) * 0.4) / 0.13, np.clip(d / w_, 0, 1)) * ss(w_ - 0.004, w_ - 0.006, d) * ss(0.006, 0.008, d), GOLD, metal=0.85, rough=0.32, h=0.0007); g.mix(ss(0.0050, 0.0038, d) + ss(0.0028, 0.0016, np.abs(d - w_)), GOLD, metal=1, rough=0.28, h=0.0014)
    top = me.top('top', yw - 0.06, up=0.016, arm=0.52, off=0.019, paint=pt, tris=1150, dens=1.15, cut=lambda V: np.where(V[:, 2] > cz, np.abs(V[:, 0]) - ow(V[:, 1]), 0.2)); W.thick(top, 0.005); St = me.surf(top)
    def pc(g): A.silk(g, DEEP, '#1f2e1a', rough=0.5); d = (0.5 - np.abs(g.v - 0.5)) * g.part.size[1]; g.mix(A.sample(pat.scrollband(), g.mu / 0.12, g.v) * ss(0.007, 0.009, d), GOLD, metal=0.85, rough=0.32, h=0.0007); g.mix(ss(0.0046, 0.0034, d), GOLD, metal=1, rough=0.28, h=0.0014)
    ra = np.linspace(0.62, TAU - 0.62, 20); P.append(D.bind(W.band(St, D.ring(ny + 0.012 - 0.030 * np.cos(ra) * (np.cos(ra) > 0), ra, off=0.014), w=0.040, h=0.006, off=0.022, name='collar', paint=pc, tris=230)))
    # —— 腿：深绿灯笼裤，白布绑腿，圆口布鞋 ——
    def pp(g): A.cloth(g, '#4a5a38', '#33402a'); folds(g, 0.4, 11)
    pants = me.pants('pants', yw - 0.02, 0.27, off=0.012, bag=0.052, paint=pp, tris=1300)
    def wrapp(g): A.cloth(g, CREAM, '#d8c8a4', rough=0.85); q = (g.mv / 0.030 + g.u * 1.0) % 1; g.mul(0.72 + 0.32 * ss(0.0, 0.22, q)); g.h += 0.0022 * q; x = np.abs((g.mv / 0.075 + g.u) % 1 - 0.5) + 0; y = np.abs((g.mv / 0.075 - g.u) % 1 - 0.5); g.mix(np.maximum(ss(0.055, 0.035, x), ss(0.055, 0.035, y)), RED, rough=0.6, h=0.0014)
    me.wrap('shin', 'L', 0.36, 0.95, off=0.012, paint=wrapp, tris=240, name='legw', mir=True, nu=32, nv=12)
    def pb(g): A.cloth(g, '#3a2c24', '#2a201a', rough=0.75); z = g.P[:, 2] - J['footL'][2]; y = g.P[:, 1]; g.mix(ss(0.016, 0.0145, g.A['bd']), CREAM, h=0.0010); g.mix(ss(0.0036, 0.0022, np.abs(np.abs(g.P[:, 0] - J['footL'][0]) - 0.004)) * (z > 0.05) * 0.9, '#8a6a40', h=0.0008)
    me.boots(top=0.105, off=0.012, fat=1.10, flare=0.004, sole='#e8dcc0', paint=pb, toe=0.010, tris=420)
    # —— 袍摆：前面敞开，后面长，下摆浪花 ——
    def ps(g):
        A.silk(g, GREEN, rough=0.58); g.col = g.ramp(g.v, '#5a7a36', GREEN, '#3e5a2c', DEEP); d = ed(g); y = (1 - g.v) * g.part.size[1]; g.mix(g.tile(pat.bamboo(), 0.26) * ss(0.06, 0.10, d) * 0.62, '#c8d884', rough=0.45, h=0.0004); g.mix(ss(0.050, 0.048, d), DEEP); g.mix(A.sample(pat.waves(), (g.mu + g.mv) / 0.10, np.clip(d / 0.048, 0, 1)) * ss(0.047, 0.045, d) * ss(0.007, 0.009, d) * 0.85, GOLD, metal=0.75, rough=0.34, h=0.0006); g.mix(ss(0.0052, 0.0040, d) + ss(0.0026, 0.0014, np.abs(d - 0.050)), GOLD, metal=1, rough=0.28, h=0.0013)
    sk = me.skirt('robe', yw + 0.004, lambda a: 0.56 + 0.14 * ss(0.9, 2.6, np.abs((a + math.pi) % TAU - math.pi)), 0.17, th=(0.62, TAU - 0.62), nu=130, nv=60, off=0.026, full=0.10, wav=8, coll=[pants], wind=((0.2, 0.1, -0.5), 14, 1.0), paint=ps, tris=1500)
    # —— 半截大袖，卷边 ——
    def psl(g): A.silk(g, GREEN, rough=0.58); g.col = g.ramp(g.v, MOSS, GREEN, '#4c6a30'); d = (1 - g.v) * g.part.size[1]; g.mix(g.tile(pat.bamboo(), 0.24) * ss(0.05, 0.08, d) * 0.55, '#c8d884', rough=0.45, h=0.0004); g.mix(ss(0.046, 0.0445, d), DEEP); g.mix(A.sample(pat.scrollband(), g.mu / 0.12, np.clip(d / 0.045, 0, 1)) * ss(0.043, 0.041, d) * ss(0.007, 0.009, d), GOLD, metal=0.85, h=0.0006); g.mix(ss(0.0050, 0.0038, d) + ss(0.0026, 0.0014, np.abs(d - 0.046)), GOLD, metal=1, rough=0.28, h=0.0013)
    for sd in 'LR': me.sleeve(sd, lambda t: 0.086 + 0.036 * ss(0.1, 0.62, t), drop=lambda t: 0.10 * ss(0.30, 0.66, t) ** 1.2, t0=-0.10, t1=0.66, full=0.12, paint=psl, tris=950, top=0.012)
    # —— 蓑衣：两层稻草披肩 ——
    S1 = me.surf(top, P[-1], P[-2]); nu, nv = 156, 16; ua = 0.50 + (TAU - 1.0) * np.arange(nu + 1) / nu; dr = np.stack([np.sin(ua), 0 * ua, np.cos(ua)], 1); sn_ = lambda q: np.sin(q * 12.9898) * 43758.5453 % 1
    def pst(g): q = g.mu / 0.0115; w_ = 0.9 * noise(np.stack([g.mu * 30, g.mv * 7], 1), 1.0, 3, 2); s_ = np.abs((q + w_ * 2.2) % 1 - 0.5) * 2; id_ = sn_(np.floor(q + w_ * 2.2)); g.fill(g.ramp(np.clip(0.30 + 0.5 * id_ + 0.28 * g.v, 0, 1), '#7a5a28', '#b48c42', '#d8b868'), 0.8); g.mul(0.60 + 0.52 * ss(1.0, 0.35, s_)); g.h += 0.0030 * ss(1.0, 0.3, s_); g.mul(1 - 0.30 * ss(0.22, 0.0, g.v)); y = g.mv; [g.mix(ss(0.0048, 0.0034, np.abs(y - y0)), '#a8321e', rough=0.7, h=0.0022) for y0 in (0.050,)]; g.aok = 0.8
    for l, (L, lf, y0, sd_) in enumerate(((0.285, 0.016, 0.004, 1.0), (0.185, 0.036, 0.016, 7.0))):
        R_ = W.drape(D.full, D.ring(ny + y0, ua), dr, np.linspace(0, L * 1.12, nv + 1), lambda t: lf + 0.030 * np.sin(min(1, t * 1.4) * 1.57), down=1.1); V = np.zeros_like(R_); zz = np.array([0.80 + 0.20 * sn_(i * 0.37 + sd_) if i % 3 != 1 else 0.98 + 0.10 * sn_(i + sd_) for i in range(nu + 1)]); zz *= 0.72 + 0.28 * ss(0.50, 1.15, np.minimum(ua, TAU - ua))
        for i in range(nu + 1): t = np.linspace(0, zz[i] / 1.12, nv + 1) * nv; V[:, i] = np.stack([np.interp(t, np.arange(nv + 1), R_[:, i, k]) for k in range(3)], 1)
        V = V.reshape(-1, 3); _, F, uv = K.grid(lambda u, v: np.zeros((len(u), 3)), nu, nv); F, uv = F[:, ::-1], uv[:, ::-1]; N_ = D.full.smoothN(V, 24)
        for i, (q, n_) in enumerate(zip(V, N_)):  # 不许陷进袍子和袖子里
            h = S1.t.ray_cast(tuple(q + n_ * 0.16), tuple(-n_), 0.16)
            if h[0] is not None: V[i] = np.array(h[0]) + n_ * (0.007 + 0.010 * l)
        V = W.smooth(V, F, 5, 0.45, pin_border=False); V += W.normals(V, F) * (0.004 * np.sin(np.tile(np.arange(nu + 1), nv + 1) * 2.1 + l) * np.repeat(np.arange(nv + 1) / nv, nu + 1))[:, None]; P.append(D.bind(Part(f'straw{l}', V, F, uv, (1.05, L), pst, tris=900 if l == 0 else 760, dens=1.1)))
    # —— 护腕：皮子外缠红布 ——
    def pg(g): A.leather(g, LEA, rough=0.5); folds(g, 0.3, 20); d = np.minimum(g.v, 1 - g.v) * g.part.size[1]; A.stitch(g, d, 0.013, g.mu, '#e8c88a', 0.009, 0.0011); g.mix(ss(0.0070, 0.0056, d), GOLD, metal=1, rough=0.28, h=0.0018); q = (g.mv / 0.040 + g.u) % 1; g.mix(ss(0.18, 0.16, np.abs(q - 0.5)) * ss(0.020, 0.024, d), RED, rough=0.65, h=0.0016)
    for sd in 'LR': me.wrap('fore', sd, 0.46, 0.96, off=0.010, paint=pg, flare=(0.012, 0.004), tris=240, name='guard')
    # —— 红腰带：系在肚皮下面，侧边打结，挂小葫芦和酒碗 ——
    def pw(g): A.silk(g, RED, '#8c2018', rough=0.55); g.h += 0.0034 * np.sin(g.v * 21 + 1.3 * np.sin(g.u * TAU * 3)); g.mul(0.86 + 0.18 * np.sin(g.v * 21 + 1.3 * np.sin(g.u * TAU * 3))); d = (0.5 - np.abs(g.v - 0.5)) * g.part.size[1]; g.mix(ss(0.0048, 0.0036, d), GOLD, metal=0.9, rough=0.32, h=0.001)
    Sw = me.surf(top); me.belt(yw + 0.006, w=0.100, paint=pw, surf=Sw, off=0.018, h=0.012, tris=420)
    kn = D.ring(yw + 0.004, [0.62], surf=Sw, off=0.036)[0]; kd = nrm(np.array([math.sin(0.62), 0, math.cos(0.62)])); kx = np.array([kd[2], 0, -kd[0]]); pk = lambda g: (A.silk(g, RED, '#8c2018', rough=0.55), setattr(g, 'h', g.h + 0.002 * np.sin(g.u * TAU * 5)))
    for i, (a, l) in enumerate(((0.35, 0.090), (-0.35, 0.090), (2.6, 0.075), (-2.6, 0.075))): e = kx * math.sin(a) + np.array([0, math.cos(a), 0]); Q = [kn - kd * 0.006, kn + e * l * 0.55 + kd * 0.022, kn + e * l + kd * 0.004]; P.append(X.ribbon([kn, kn + kx * (0.04 if a > 0 else -0.04) + np.array([0, 0.032 if abs(a) < 1 else -0.02, 0]) + kd * 0.030, kn + kx * (0.075 if a > 0 else -0.075) + np.array([0, 0.010 if abs(a) < 1 else -0.034, 0]) + kd * 0.012, kn + kd * 0.004], 0.044, lambda q: kd, 'bowr', pk, tris=70, bone='spine', curlx=0.12, m=3))
    P.append(Part('knot', X.place(K.lathe([(0.001, 0.022), (0.018, 0.018), (0.027, 0.0), (0.018, -0.018), (0.001, -0.022)], 14)[0], kn + kd * 0.014, (0, 1, 0)), *K.lathe([(0.001, 0.022), (0.018, 0.018), (0.027, 0.0), (0.018, -0.018), (0.001, -0.022)], 14)[1:], (0.15, 0.06), pk, tris=90).rigid('spine'))
    def ptl(g): A.silk(g, RED, '#8c2018', rough=0.55); g.h += 0.0020 * np.sin(g.u * 20 + 2 * np.sin(g.v * 7)); d = (1 - g.v) * g.part.size[1]; g.mix(ss(0.0050, 0.0036, np.minimum(g.u, 1 - g.u) * g.part.size[0]), GOLD, metal=0.9, h=0.0008); g.mix(ss(0.060, 0.058, d) * ss(0.030, 0.032, d) * A.sample(pat.fret(), g.mu / 0.036, (d - 0.03) / 0.03), GOLD, metal=0.9, h=0.0008); g.mul(1 - 0.35 * ss(0.026, 0.024, d) * (np.abs((g.mu / 0.0055) % 1 - 0.5) < 0.2))
    for x, L in ((0.020, 0.40), (-0.022, 0.32)): Q = [kn + kx * (x * (1 + 2.0 * t)) + np.array([0, -0.012 - L * t, 0]) + kd * (0.012 + 0.045 * math.sin(t * 2.2)) for t in np.linspace(0, 1, 9)]; r = X.ribbon(Q, 0.070, lambda q: kd, 'btail', ptl, tris=130, curlx=0.07, m=4); r.vv = np.clip((yw - r.V[:, 1]) / (yw - 0.04), 0, 1); W.skirt_w(r, D, v0=0.02); P.append(r)
    # 小葫芦、铜钱串
    gr = [(0.001, 0.098), (0.007, 0.096), (0.008, 0.078), (0.014, 0.070), (0.024, 0.054), (0.022, 0.036), (0.013, 0.024), (0.022, 0.010), (0.037, -0.012), (0.036, -0.036), (0.020, -0.052), (0.001, -0.056)]
    def pgo(c, c2, lab=0.0):
        def f(g):
            g.fill(g.ramp(np.clip(g.v * 1.1 + 0.2 * (g.n3(24, 3, 3) - 0.5), 0, 1), c2, c, c), 0.22); g.mul(0.86 + 0.24 * g.n3(40, 7, 3)); g.mix(ss(0.055, 0.050, g.v), GOLD, metal=1, rough=0.28)
        return f
    q = D.ring(yw - 0.02, [-0.70], surf=Sw, off=0.050)[0]; o = [Part('gour', *(lambda m: (m[0] + q + [0, -0.150, 0.010], m[1], m[2]))(K.lathe(gr, 20)), (0.2, 0.18), pgo('#c8863a', '#8a4a1c'), tris=230), Part('gcord', *K.tube([q + [0, 0.018, -0.006], q + [0.004, -0.02, 0.010], q + [0, -0.060, 0.010]], 0.0034, 6), (0.02, 0.1), X.pcord(RED), tris=40), Part('gring', *K.tube(q + np.array([[0.016 * math.sin(a), -0.128, 0.010 + 0.016 * math.cos(a)] for a in np.linspace(0, TAU, 13)[:-1]]), 0.0050, 6, close=True), (0.03, 0.1), X.pcord(RED), tris=80), X.tassel(q + np.array([0.012, -0.130, 0.024]), 0.10, 0.0075, RED, cap=GOLD, tris=90)]
    q2 = D.ring(yw - 0.02, [-1.22], off=0.075)[0]
    for i in range(5): V, F, uv = K.lathe([(0.0055, -0.0018), (0.0055, 0.0018), (0.0190, 0.0022), (0.0205, 0), (0.0190, -0.0022), (0.0055, -0.0018)], 18); o.append(Part('coin', X.place(V, q2 + np.array([0.003 * (-1) ** i, -0.035 - 0.024 * i, 0.004 * i]), (0.35 * (-1) ** i, 0.25, 1.0)), F, uv, (0.12, 0.05), lambda g: (A.gold(g, '#c8923c', rough=0.34), g.mix(ss(0.10, 0.05, np.abs(g.v - 0.72)), '#6a4418', h=-0.001)), tris=90, cls=3))
    o.append(Part('ccord', *K.tube([q2 + [0, 0.018, -0.006], q2 + [0, -0.03, 0.0], q2 + [0, -0.14, 0.016]], 0.0032, 6), (0.02, 0.16), X.pcord(RED), tris=40)); o.append(X.tassel(q2 + np.array([0, -0.142, 0.016]), 0.10, 0.0080, RED, cap=GOLD, tris=90))
    for p in o: p.vv = np.full(len(p.V), 0.14); W.skirt_w(p, D, v0=0.0); P.append(p)
    # —— 斜挎的绳子和背上的朱漆大葫芦 ——
    c0 = np.array([0.02, cy_ + 0.02, D.ring(cy_ + 0.02, [math.pi], surf=St)[0][2] - 0.150]); tl = nrm(np.array([-0.34, 1.0, -0.10])); gv = [(0.001, 0.452), (0.020, 0.450), (0.030, 0.436), (0.030, 0.408), (0.022, 0.396), (0.024, 0.380), (0.040, 0.352), (0.072, 0.326), (0.108, 0.290), (0.124, 0.244), (0.116, 0.196), (0.090, 0.162), (0.078, 0.140), (0.092, 0.112), (0.140, 0.070), (0.178, 0.008), (0.188, -0.060), (0.170, -0.128), (0.124, -0.180), (0.070, -0.204), (0.062, -0.216), (0.001, -0.218)]
    V, F, uv = K.lathe(gv, 44); u0 = 0.5
    def pbg(g):
        y = g.v; g.fill(g.ramp(np.clip(1.15 * y + 0.18 * (g.n3(7, 3, 3) - 0.5), 0, 1), '#b8482a', LAC, '#6e1e12'), 0.16); g.mul(0.84 + 0.28 * g.n3(26, 5, 3)); g.wear = 0.7
        for v0, w_ in ((0.055, 0.012), (0.365, 0.010), (0.420, 0.010), (0.955, 0.016)): g.mix(ss(w_, w_ - 0.004, np.abs(y - v0)), GOLD, metal=1, rough=0.27, h=0.0025)
        g.mix(g.tile(pat.cloud(), 0.30, du=0.1) * ss(0.47, 0.50, y) * ss(0.92, 0.89, y) * 0.55, '#e89a50', metal=0.6, rough=0.28, h=0.0008); g.mix(g.tile(pat.vine(), 0.20) * ss(0.13, 0.16, y) * ss(0.35, 0.33, y) * 0.55, '#e89a50', metal=0.6, h=0.0006)
        x = ((g.u + 0.5) % 1 - 0.5) * TAU * 0.186; yy = (0.655 - y) * g.part.size[1]; s_ = 0.108; m = (np.abs(x) + np.abs(yy) < s_) * 1.0; r_ = np.abs(x) + np.abs(yy); g.mix(m, '#c8301f', rough=0.8, metal=0, h=0.0010); g.mix(m * ss(0.0060, 0.0040, np.abs(r_ - s_ + 0.014)), GOLD, metal=0.9); g.mix(m * A.sample(JI, x / 0.115 + 0.5, yy / 0.115 + 0.5, wrap=False) * (np.abs(x) < 0.055) * (np.abs(yy) < 0.055), '#ffe6a8', rough=0.5, metal=0.4, h=0.0006)
    P.append(Part('gourd', X.place(V, c0, tl, (0, 0, -1)), F, uv, (0.95, 0.88), pbg, tris=760, dens=1.0).rigid('chest'))
    rp = lambda y_, r_, n=26: c0 + np.stack([np.cos(np.linspace(0, TAU, n + 1)[:-1]) * r_, np.full(n, y_), np.sin(np.linspace(0, TAU, n + 1)[:-1]) * r_], 1) @ np.stack([nrm(np.cross(tl, [0, 0, -1.0])), tl, nrm(np.cross(nrm(np.cross(tl, [0, 0, -1.0])), tl))])
    for y_, r_ in ((0.150, 0.086), (0.132, 0.086)): P.append(Part('rope', *K.tube(rp(y_, r_), 0.0100, 7, close=True), (0.06, 0.55), X.pcord('#d8b878', pitch=0.020), tris=190).rigid('chest'))
    P.append(X.tassel(c0 + tl * 0.14 + np.array([-0.085, -0.004, -0.030]), 0.22, 0.015, RED, cap=GOLD, d=(-0.10, -1, -0.12), bone='chest', tris=130))
    ca = [(ny - 0.055, 0.95), (cy_ + 0.07, 0.45), (cy_ - 0.02, -0.10), (yw + 0.155, -0.80), (yw + 0.13, -1.30)]; cb = [(yw + 0.13, -1.30), (cy_ - 0.03, -2.30), (cy_ + 0.08, -3.2), (ny - 0.03, -4.3), (ny - 0.055, 0.95 - TAU)]; Sb = me.surf(top)
    for c_ in (ca, cb): P.append(D.bind(W.band(Sb, [D.ring(y, [a])[0] for y, a in c_], w=0.026, h=0.016, off=0.006, name='strap', paint=lambda g: (g.fill('#d8b878', 0.85), g.mul(0.62 + 0.45 * np.abs(np.sin((g.mu / 0.024 + g.v * 0.8) * math.pi))), setattr(g, 'h', g.h + 0.0035 * np.abs(np.sin((g.mu / 0.024 + g.v * 0.8) * math.pi)))), tris=170)))
    # —— 白发、寿眉、长须 ——
    hr = me.hair('#d2c9b8', '#ece5d6', '#f3eee2', fr=0.066, vol=0.008, rough=0.62, hi=0.12, lines=0.7); ph0 = me.ph; me.ph = lambda g: (ph0(g), setattr(g, 'aok', 0.45)); base = hr.C + hr.dirv(math.pi, 0.35) * 0.115
    P.append(hr.sweep('front', (-1.95, 1.95), base, me.ph, lift=0.010, nu=120, tris=560, freq=26, seed=2)); P.append(hr.sweep('rear', (1.75, TAU - 1.75), base, me.ph, lift=0.008, nu=90, tris=320, freq=22, seed=5))
    for i in range(5): a = i / 5 * TAU; th = np.linspace(0, 1, 9); r_ = 0.024 + 0.005 * math.sin(i * 2.1); c = base + np.array([0, 0.004, -0.024]); hr.add(c + np.stack([np.cos(a + th * 3.4) * r_, np.sin(a + th * 3.4) * r_, 0.022 * np.sin(th * math.pi + 0.4 * i) - 0.012], 1), 0.0155, 0.010, 'cap', up=lambda p_, c=c: nrm(p_ - c), taper=(0.35, 1, 1, 0.35), col=(i * 0.31) % 1, n=9)
    for k in (1, -1):
        for t, L in ((1.30, 0.13), (1.48, 0.17), (1.66, 0.14)): me.strand([(k * t * 0.8, 0.7, 0.012), (k * t, 0.30, 0.016), (k * t, 0.02, 0.016)], L, 0.0135, grav=0.12, d=(k * 0.25, -1, 0.02), keep=0.012, curl=0.10)
    m = J['mouth']; fz = lambda x, y: np.array((lambda h: h if h is not None else (x, y, m[2] + 0.02))((lambda h: np.array(h[0]) if h[0] is not None else None)(hr.skull.t.ray_cast((x, y, m[2] + 0.4), (0, 0, -1), 1.0))))
    rg = np.random.default_rng(5); pulld = np.array([0, ny - 0.30, J['chest'][2] + 0.36])
    for k in (1, -1):  # 八字胡、寿眉
        a = fz(k * 0.004, m[1] + 0.0165) + [0, 0, 0.004]; b = fz(k * 0.022, m[1] + 0.010) + [0, 0, 0.011]; c = fz(k * 0.043, m[1] - 0.010) + [k * 0.004, 0, 0.012]; hr.add([a, b, c, c + [k * 0.020, -0.045, 0.012], c + [k * 0.018, -0.105, 0.020], c + [k * 0.030, -0.150, 0.026]], 0.0150, 0.0085, 'beard', up=lambda q: nrm(q - np.array([0, m[1] + 0.02, m[2] - 0.08])), taper=(0.45, 1.0, 1.0, 0.8, 0.5, 0.03), col=0.2, n=8); hr.add([a + [0, 0.001, 0.002], b + [0, 0.003, 0.004], c + [k * 0.004, 0.006, 0.0], c + [k * 0.034, -0.030, 0.006], c + [k * 0.046, -0.085, 0.012]], 0.0105, 0.0065, 'beard', up=lambda q: nrm(q - np.array([0, m[1] + 0.02, m[2] - 0.08])), taper=(0.4, 1.0, 0.9, 0.5, 0.03), col=0.7, n=7)
        e = me.ey + 0.0225
        for j, (x0, x1, dy, L) in enumerate(((0.014, 0.040, 0.004, 0.070), (0.020, 0.052, 0.000, 0.095), (0.030, 0.058, -0.004, 0.060))): p0 = fz(k * x0, e - 0.004) + [0, 0, 0.003]; p1 = fz(k * (x0 + x1) / 2, e + 0.005 + dy) + [0, 0, 0.008]; p2 = fz(k * x1, e + dy) + [k * 0.002, 0, 0.009]; hr.add([p0, p1, p2, p2 + [k * 0.020, -L * 0.25, 0.006], p2 + [k * 0.030, -L * 0.62, 0.006], p2 + [k * 0.026, -L, 0.008]], 0.0085, 0.0055, 'cap', up=lambda q: nrm(q - np.array([0, me.ey, m[2] - 0.08])), taper=(0.4, 1.0, 1.0, 0.7, 0.45, 0.03), col=j * 0.4, n=8)
    rows = [(9, 0.115, m[1] - 0.006, 1.25, 0.020, 0.150), (9, 0.075, m[1] - 0.030, 1.05, 0.021, 0.215), (7, 0.045, m[1] - 0.046, 0.80, 0.022, 0.290), (5, 0.022, m[1] - 0.050, 0.45, 0.021, 0.350)]
    for ri, (n, _, y, sp, w_, L) in enumerate(rows):
        for i in range(n):
            t = (i + 0.5) / n * 2 - 1; r = rg.random(); a = t * sp; d0 = np.array([math.sin(a), 0, math.cos(a)]); o_ = np.array([0, y + 0.030 * abs(t) ** 1.5, J['head'][2] + 0.012]); h = hr.skull.out(o_, d0, 0.3); p0 = (o_ + d0 * 0.07 if h is None else np.asarray(h)) - d0 * 0.004; g_ = hr.grow(p0, nrm(d0 * 0.75 + np.array([0, -0.75, 0.25])), L * (0.85 + 0.3 * r), 16, grav=0.10, keep=0.012 + 0.006 * ri, curl=0.14, cf=8 + 2 * r, ph=r * 6, pull=(pulld + np.array([t * 0.05, 0, 0]), 0.16)); hr.add(g_, w_ * (0.85 + 0.3 * r), 0.0105, 'beard', up=lambda q: nrm(q - np.array([0, q[1] + 0.02, J['head'][2] - 0.02])), taper=(0.50, 1.0, 0.95, 0.66, 0.03), col=r)
    me.hairdone(seg=0.030, tags={}); hp = P[-1]; b0, b1 = np.array([0, m[1] - 0.045, m[2] - 0.010]), np.array([0, m[1] - 0.200, m[2] + 0.030]); bd = (hp.tag == 'beard') * 1.0; y = hp.V[:, 1]; a0 = ss(b0[1] + 0.02, b0[1] - 0.07, y) * bd; a1 = ss(b1[1] + 0.05, b1[1] - 0.07, y) * bd; hp.W = {'head': 1 - a0, 'lockL': a0 * (1 - a1), 'lockL2': a0 * a1}; me.rig.chain(['lockL', 'lockL2'], 'head', [b0, b1])
    # —— 斗笠：竹篾编的，红绳系着，往后仰一点 ——
    hc = hr.C + np.array([0, 0.082, -0.022]); tilt = -0.24; yy = nrm(np.array([0.03, math.cos(tilt), math.sin(tilt)])); R = 0.325; pr = lambda k=0.0: [(0.004, 0.158 - k), (0.020, 0.153 - k), (0.060, 0.126 - k), (0.115, 0.092 - k), (0.180, 0.052 - k), (0.250, 0.012 - k), (0.300, -0.016 - k), (R, -0.034 - k)]
    V, F, uv = K.lathe(pr(), 60, cap=False); V2, F2, uv2 = K.lathe(pr(0.0075)[::-1], 60, cap=False)
    def phat(g):
        r = np.hypot(*(lambda q: (q[:, 0], q[:, 2]))((g.P - hc) @ np.stack([nrm(np.cross(yy, [0, 0, 1.0])), yy, nrm(np.cross(nrm(np.cross(yy, [0, 0, 1.0])), yy))]).T)); g.fill(STRAW, 0.62); n = 64; a = g.u * n; s1 = np.abs((a + r * 26) % 1 - 0.5); s2 = np.abs((a - r * 26) % 1 - 0.5); wv = np.maximum(ss(0.30, 0.10, s1), ss(0.30, 0.10, s2)); ck = (np.floor(a + r * 26) + np.floor(a - r * 26)) % 2; g.col = g.ramp(np.clip(0.25 + 0.55 * wv + 0.25 * (g.n3(9, 4, 3) - 0.5) + 0.12 * ck, 0, 1), '#8a5f2a', '#c89a50', '#ecd08c'); g.h += 0.0020 * wv * (0.6 + 0.4 * ck); rb = ss(0.10, 0.06, np.abs((g.u * 16) % 1 - 0.5) * r / 0.10); g.mix(rb * 0.75, '#a87a38', h=0.0018)
        for r0, w_, c, mt in ((R - 0.006, 0.0085, '#8c2a18', 0), (R - 0.022, 0.0035, GOLD, 1), (0.205, 0.0060, '#8c2a18', 0), (0.058, 0.0080, '#8c2a18', 0), (0.072, 0.0030, GOLD, 1)): g.mix(ss(w_, w_ - 0.0015, np.abs(r - r0)), c, rough=0.4, metal=mt * 0.9, h=0.0026)
    for nm, (a_, b_, c_) in (('hat', (V, F, uv)), ('hatin', (V2, F2, uv2))): P.append(Part(nm, X.place(a_, hc, yy), b_, c_, (TAU * R * 0.62, 0.42), phat if nm == 'hat' else lambda g: (g.fill('#a87c40', 0.8), g.mul(0.55 + 0.4 * ss(0.3, 0.1, np.abs((g.u * 48) % 1 - 0.5)) + 0.1 * np.sin(g.mv * 500))), tris=560 if nm == 'hat' else 200, dens=1.15 if nm == 'hat' else 0.5).rigid('head'))
    er = np.linspace(0, TAU, 49)[:-1]; P.append(Part('hatr', *K.tube(X.place(np.stack([np.sin(er) * R, 0 * er - 0.038, np.cos(er) * R], 1), hc, yy), 0.0062, 6, close=True), (0.04, TAU * R), X.pcord('#a83020', pitch=0.030), tris=260).rigid('head'))
    P.append(Part('hatk', X.place(K.lathe([(0.001, 0.030), (0.010, 0.027), (0.016, 0.016), (0.011, 0.004), (0.020, -0.002), (0.022, -0.012)], 14)[0], hc + yy * 0.158, yy), *K.lathe([(0.001, 0.030), (0.010, 0.027), (0.016, 0.016), (0.011, 0.004), (0.020, -0.002), (0.022, -0.012)], 14)[1:], (0.10, 0.06), lambda g: A.gold(g, GOLD), tris=110, cls=3).rigid('head'))
    for k in (1, -1): a = hc + np.array([k * 0.135, 0.030, 0.010]); q = [a, np.array([k * 0.100, me.ey - 0.03, J['head'][2] + 0.020]), np.array([k * 0.070, m[1] - 0.045, J['head'][2] + 0.040]), np.array([k * 0.020, m[1] - 0.085, J['head'][2] + 0.060])]; P.append(Part('chin', *K.tube(K.curve(np.array(q))(np.linspace(0, 1, 18)), 0.0042, 6), (0.026, 0.26), X.pcord(RED), tris=90).rigid('head'))
    # —— 酒坛：黑釉红封，麻绳提着，砸出去的就是它 ——
    me.weapon('wep', 'R'); jv = [(0.001, -0.128), (0.078, -0.128), (0.086, -0.120), (0.128, -0.070), (0.150, -0.010), (0.146, 0.046), (0.116, 0.092), (0.074, 0.116), (0.066, 0.126), (0.072, 0.138), (0.080, 0.146), (0.076, 0.152), (0.001, 0.152)]; jc = np.array([0, -0.24, 0.0])
    def pj(g):
        y = g.v; g.fill(g.ramp(np.clip(y * 1.05 + 0.22 * (g.n3(11, 3, 3) - 0.5), 0, 1), '#241612', '#3a2018', '#7a3a1c', '#a86434'), 0.14); dr = ss(0.0, 0.05, y - 0.62 - 0.10 * noise(np.stack([g.u * 14, 0 * g.u, 0 * g.u], 1), 1.0, 3, 2)); g.mix(dr, '#b88a5a', rough=0.85, h=-0.0012); g.mul(0.86 + 0.24 * g.n3(40, 6, 3)); g.mix(ss(0.010, 0.006, np.abs(y - 0.30)) + ss(0.010, 0.006, np.abs(y - 0.33)), '#d89a50', h=0.0010)
        L = g.part.size[1]
        for u0 in (0.25, 0.75): x = ((g.u - u0 + 0.5) % 1 - 0.5) * TAU * 0.148; yy_ = (0.47 - y) * L; r_ = np.abs(x) + np.abs(yy_); mm = (r_ < 0.092) * 1.0; g.mix(mm, '#cc2c20', rough=0.8, metal=0, h=0.0012); g.mix(mm * ss(0.0055, 0.0035, np.abs(r_ - 0.080)), GOLD, metal=0.9); g.mix(mm * A.sample(JI, x / 0.094 + 0.5, yy_ / 0.094 + 0.5, wrap=False) * (np.abs(x) < 0.046) * (np.abs(yy_) < 0.046), '#ffe6a8', rough=0.5, metal=0.4)
    V, F, uv = K.lathe(jv, 40); me.w('jar', (V + jc, F, uv), (0.82, 0.52), pj, 620, cls=4, dens=1.1)
    def plid(g): A.cloth(g, RED, '#8c2018', rough=0.7); g.h += 0.0030 * np.sin(g.u * TAU * 14); g.mul(0.82 + 0.22 * np.sin(g.u * TAU * 14)); g.mix(ss(0.09, 0.06, np.abs(g.v - 0.56)), GOLD, metal=0.8, h=0.002)
    V, F, uv = K.lathe([(0.001, 0.188), (0.040, 0.184), (0.072, 0.168), (0.086, 0.148), (0.080, 0.132), (0.092, 0.108), (0.106, 0.088)], 34); a = np.arctan2(V[:, 0], V[:, 2]); V[:, [0, 2]] *= (1 + 0.035 * np.sin(a * 14) * ss(0.16, 0.09, V[:, 1]))[:, None]; me.w('lid', (V + jc, F, uv), (0.55, 0.20), plid, 330, cls=0)
    for y_, r_ in ((0.128, 0.084), (0.060, 0.141)): me.w('jrope', K.tube(jc + np.array([[math.sin(t) * r_, y_, math.cos(t) * r_] for t in np.linspace(0, TAU, 31)[:-1]]), 0.0072, 6, close=True), (0.045, 0.8), X.pcord('#d8b878', pitch=0.018), 170, cls=0)
    for k in (1, -1): Q = [jc + [k * 0.140, 0.062, 0], jc + [k * 0.128, 0.140, 0], jc + [k * 0.070, 0.210, 0], [0, 0.0, 0]]; me.w('hand_', K.tube(K.curve(np.array(Q, float))(np.linspace(0, 1, 16)), 0.0078, 7), (0.05, 0.28), X.pcord('#d8b878', pitch=0.018), 90, cls=0)
    me.w('grip', K.tube([[-0.034, 0.0, 0], [0, 0.004, 0], [0.034, 0.0, 0]], 0.0125, 8), (0.075, 0.07), X.pcord('#a83020', pitch=0.012), 50, cls=0); me.held(X.tassel(jc + np.array([0.0, 0.055, 0.142]), 0.13, 0.011, RED, cap=GOLD, d=(0, -1, 0.12), tris=110))
    me.slv(); me.skirtbones(yw - 0.06, 0.18, 0.16, 0.36); return me.done(y=0.22)
