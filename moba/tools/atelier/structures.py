"""防御塔、水晶、泉水台的部件。尺寸按游戏里的一塔（中轴在原点，底座半径 1.95）。"""
import math, numpy as np
import kit as K, paint as A, pat, props as X, build as B
from build import Item, drum, turn, box, sheet, rod, petal, crystal, ring, roof, stone, relief, bands, bronze, lacquer, gem, Ry, euler, GOLD
from human import ss
from paint import hx, sample

N1, N2, NK = '#123f8c', '#3f86d8', '#0f2347'   # 青花蓝：深、亮、暗
ST, SD = '#cfd8df', '#98a5b2'                   # 石料：亮、暗
PI = math.pi


def tower(at=(0, 0)):
    I = Item('tower', at); S1 = stone(ST, SD, joint=(0.62, 0.34), moss=0.8, seed=1); S2 = stone(ST, SD, moss=0.5, seed=2)
    I.add(drum('step', [(2.02, -0.14), (2.02, 0.15), (1.94, 0.21), (1.62, 0.215)], 8, S1, wear=0.022, seed=3), 8)
    # 须弥座：仰覆莲夹一道卷草束腰
    I.add(drum('plinth', [(1.70, 0.20), (1.70, 0.30), (1.60, 0.345), (1.50, 0.37), (1.50, 0.585), (1.60, 0.61), (1.70, 0.655), (1.70, 0.745), (1.62, 0.79), (1.10, 0.80)], 8, bands(relief(S2, pat.scrollband(), 0.42, h=0.010, band=(0.235, 0.395), hh=0.215), (0.455, 0.500)), wear=0.012, seed=4), 8)
    pk = lambda g: (lacquer(N1, N2, None, seed=5)(g), g.mix(ss(0.86, 0.90, np.maximum(np.abs(g.u * 2 - 1), g.v)), GOLD, rough=0.3, metal=1.0, h=0.004), g.mix(ss(0.05, 0.03, np.abs(np.hypot((g.u - 0.5) * 1.1, g.v - 0.55) - 0.20)), GOLD, rough=0.3, metal=1.0, h=0.004)); I.add(petal('lotus', 0.42, 0.40, pk, tilt=0.55, curl=0.30, bow=0.30), 16, rot=PI / 16, at=(1.12 * math.sin(PI / 16), 0.76, 1.12 * math.cos(PI / 16)))
    # 塔身：八面收分，四面开灯窗，四面浮雕祥云
    prof = [(1.22, 0.78), (1.24, 0.90), (1.16, 0.97), (1.05, 1.02), (0.94, 1.95), (0.86, 2.62), (0.84, 2.70), (0.96, 2.76), (0.98, 2.90), (0.90, 2.96), (0.88, 3.16), (0.70, 3.18)]; bd = ((0.045, 0.085), (0.715, 0.745), (0.80, 0.835))
    def cloudface(g): S2(g); m = g.tile(pat.cloud(), 0.44); k = ss(0.20, 0.23, g.v) * ss(0.66, 0.63, g.v) * ss(0.86, 0.80, np.abs(g.u * 2 - 1)); g.mul(1 - 0.30 * k * (1 - m)); g.h += (0.012 * m - 0.006) * k; e = np.minimum(np.abs(g.v - 0.20), np.abs(g.v - 0.665)); g.mix(ss(0.010, 0.006, e) * ss(0.92, 0.88, np.abs(g.u * 2 - 1)), GOLD, metal=1, rough=0.32, h=0.004)
    def winface(g): S2(g); q = np.abs(g.u * 2 - 1); d = np.maximum(q * 0.9, np.abs(g.v - 0.425) * 3.6); g.mix(ss(0.86, 0.80, d), '#3a3428', h=-0.03)
    I.add(drum('faceA', prof, 8, bands(winface, *bd), wear=0.008, seed=6), 4); I.add(drum('faceB', prof, 8, bands(cloudface, *bd), wear=0.008, seed=7), 4, rot=PI / 4)
    fr = [(0, -0.60), (0.20, -0.36), (0.215, 0.30), (0, 0.62), (-0.215, 0.30), (-0.20, -0.36)]; lean = -0.115
    P = np.array([[x, y, 0] for x, y in fr]) @ euler(lean, 0, 0) + [0, 1.72, 0.945]; q = rod('frame', P, 0.036, bronze(GOLD, green=0.15), k=5, hk=10, n=24, close=True); I.add(q, 4)
    I.add(crystal('win', 1.16, 0.20, gem('#1470d0', '#a8ecff', 1.0, 3), n=6), 4, R=np.diag([0.92, 1, 0.55]) @ euler(lean, 0, 0), at=(0, 1.15, 0.955))
    # 角柱：漆金盘云柱，从须弥座斜靠到檐下
    a = PI / 4; col = bands(lacquer(NK, N1, pat.cloud(), 0.30, seed=8, rough=0.24), (0.0, 0.05), (0.30, 0.325), (0.62, 0.645), (0.92, 1.0)); f = lambda r, y: [0, y, r]
    I.add(rod('col', [f(1.44, 0.92), f(1.24, 1.55), f(1.08, 2.25), f(1.04, 3.02)], lambda t: 0.125 - 0.030 * np.asarray(t) + 0.012 * np.cos(np.asarray(t) * TAU_ * 1.0), col, k=8, hk=18, n=6), 4, rot=a)
    I.add(box('cbase', 0.40, 0.20, 0.40, bands(S2, (0.0, 0.02)), r=0.02, faces='XxYZ', wear=0.012, seed=9), 4, rot=a, at=(1.46 * math.sin(a), 0.78, 1.46 * math.cos(a)))
    I.add(turn('cring', [(0.13, 0.0), (0.185, 0.03), (0.185, 0.08), (0.13, 0.12)], bronze(GOLD, green=0.2), n=10, r=0.02), 4, rot=0, at=(1.45 * math.sin(a), 0.97, 1.45 * math.cos(a)))
    # 斗拱
    dg = lacquer(N1, N2, None, seed=10, edge=0.018)
    for i, (r, y, w, h, d) in enumerate([(0.94, 2.98, 0.17, 0.10, 0.26), (1.03, 3.08, 0.26, 0.10, 0.34), (1.14, 3.18, 0.20, 0.09, 0.44)]): I.add(box(f'dg{i}', w, h, d, dg, r=0.012, faces='XxyZ', dens=0.9), 8, at=(0, y, r))
    R, _ = roof('rf', 1.46, 0.96, 3.22, c=N1, c2=N2, seed=11)
    for p, n, rot in R: I.add(p, n, rot)
    return I


TAU_ = 2 * PI


def second(at=(0, 0)):
    """三塔的二层：矮身加小顶。原点在一层屋顶收口处"""
    I = Item('second', at); S2 = stone(ST, SD, moss=0.2, seed=12); I.add(drum('b2', [(0.74, -0.16), (0.74, 0.02), (0.64, 0.06), (0.58, 0.34), (0.66, 0.38), (0.68, 0.46), (0.5, 0.48)], 8, bands(relief(S2, pat.scrollband(), 0.30, h=0.008, band=(0.36, 0.60), hh=0.25), (0.22, 0.27), (0.74, 0.86)), wear=0.006), 8)
    dg = lacquer(N1, N2, None, seed=13, edge=0.014); I.add(box('dg', 0.15, 0.09, 0.24, dg, r=0.010, faces='XxyZ'), 8, at=(0, 0.46, 0.60)); R, _ = roof('rs', 1.02, 0.66, 0.54, lift=0.24, top=0.13, cols=9, rws=6, c=N1, c2=N2, seed=14, ext=0.11)
    for p, n, rot in R: I.add(p, n, rot)
    return I


def finial(at=(0, 0)):
    """宝顶：覆盆、莲座，托着晶石"""
    I = Item('finial', at); g = bronze(GOLD, pat.scrollband(), 0.20, green=0.12, h=0.003); I.add(turn('fin', [(0.30, -0.20), (0.36, -0.08), (0.30, 0.02), (0.20, 0.08), (0.17, 0.17), (0.25, 0.23), (0.27, 0.29), (0.20, 0.33), (0.02, 0.34)], g, n=16, sec=4, r=0.02), 4)
    pk = lambda g: (lacquer(N1, N2, None, seed=15)(g), g.mix(ss(0.80, 0.86, np.maximum(np.abs(g.u * 2 - 1), g.v)), GOLD, rough=0.28, metal=1.0, h=0.004)); I.add(petal('fp', 0.24, 0.44, pk, tilt=0.62, curl=0.35, bow=0.35, lo=(4, 5)), 8, at=(0, 0.20, 0.15)); I.add(petal('fq', 0.19, 0.28, pk, tilt=0.95, curl=0.35, bow=0.35, lo=(2, 3)), 8, rot=PI / 8, at=(0.17 * math.sin(PI / 8), 0.19, 0.17 * math.cos(PI / 8))); return I


def orb(at=(0, 0)):
    """塔顶悬着的晶石和金环，中心在原点上方 0.6"""
    I = Item('orb', at); I.add(crystal('oc', 1.18, 0.34, gem('#0c66d8', '#b8f0ff', 1.0, 21), prof=((0.02, 0), (0.60, 0.20), (1.0, 0.42), (0.86, 0.62), (0.02, 1.0))), at=(0, 0.04, 0)); g = bronze(GOLD, pat.fret(), 0.10, green=0.0, h=0.004)
    I.add(ring('or1', 0.60, 0.075, 0.045, g, n=32), R=euler(-0.20, 0, 0.12), at=(0, 0.58, 0)); I.add(ring('or2', 0.76, 0.060, 0.040, g, n=36), R=euler(0.42, 0.4, -0.35), at=(0, 0.58, 0))
    for i in range(4): a = i * PI / 2 + 0.3; I.add(crystal(f'os{i}', 0.34, 0.075, gem('#0c78e8', '#c8f4ff', 1.0, 22) if i % 2 else bronze(GOLD, green=0), prof=((0.02, 0), (1.0, 0.45), (0.02, 1.0)), n=4), at=(math.sin(a) * 0.68, 0.40, math.cos(a) * 0.68))
    return I


def ruin(at=(0, 0)):
    """塔倒之后的残基：半截塔身、碎瓦、断木"""
    I = Item('ruin', at); rg = np.random.default_rng(5); S1 = stone(ST, SD, joint=(0.62, 0.34), moss=1.0, seed=1); S2 = stone(ST, SD, moss=0.8, seed=2, joint=(0.40, 0.24)); I.add(drum('rstep', [(2.02, -0.14), (2.02, 0.15), (1.94, 0.21), (1.10, 0.215)], 8, S1, wear=0.05, seed=3), 8)
    p = drum('rbody', [(1.30, 0.18), (1.26, 0.40), (1.18, 0.48), (1.10, 0.95), (0.86, 0.95), (0.82, 0.40), (0.02, 0.36)], 8, S2, wear=0.05, seed=5); cut = lambda V: np.stack([V[:, 0], np.where(V[:, 1] > 0.5, 0.5 + (V[:, 1] - 0.5) * (0.55 + 0.45 * np.sin(np.arctan2(V[:, 0], V[:, 2]) * 7 + 1)), V[:, 1]), V[:, 2]], 1); B.moved(p, cut); I.add(p, 8)
    for i in range(9):
        a = rg.random() * TAU_; r = 0.5 + 1.15 * rg.random(); s = 0.26 + 0.30 * rg.random(); I.add(box(f'rk{i}', s, s * 0.6, s * 0.8, S2 if i % 3 else lacquer(N1, N2, None, edge=0.03), r=0.02, wear=0.04, seed=i, dens=0.8), R=euler(rg.random() * 0.9 - 0.4, rg.random() * 6, rg.random() * 0.9 - 0.4), at=(math.sin(a) * r, 0.20 + 0.16 * (1.6 - r), math.cos(a) * r))
    wd = lambda g: A.wood(g, '#5a3a26', '#2e1a10'); I.add(rod('rl1', [[-1.1, 0.30, 0.9], [0.9, 0.85, -0.2]], 0.10, wd, k=6, n=1)); I.add(rod('rl2', [[0.2, 0.25, 1.4], [1.0, 0.95, 0.1]], 0.085, bands(lacquer(NK, N1, None), (0.4, 0.46)), k=6, n=1)); return I


def core(at=(0, 0)):
    """基地主晶：十二面高台、六根弯角、莲座"""
    I = Item('core', at); S1 = stone(ST, SD, joint=(0.60, 0.30), moss=0.5, seed=31); S2 = stone(ST, SD, moss=0.25, seed=32)
    I.add(drum('c1', [(3.55, -0.14), (3.55, 0.16), (3.46, 0.23), (3.05, 0.235)], 12, S1, wear=0.022, seed=33), 12)
    I.add(drum('c2', [(3.12, 0.22), (3.12, 0.33), (3.00, 0.38), (2.90, 0.40), (2.90, 0.62), (3.00, 0.65), (3.10, 0.70), (3.10, 0.78), (3.00, 0.82), (2.05, 0.83)], 12, bands(relief(S2, pat.scrollband(), 0.44, h=0.011, band=(0.215, 0.365), hh=0.22), (0.44, 0.475)), wear=0.014, seed=34), 12)
    def floor(g): lacquer(N1, N2, None, seed=35, rough=0.16)(g); m = g.tile(pat.waves(), 0.34); g.mix(m * 0.8, '#7ab8f0', h=0.003); k = ss(0.94, 0.965, g.v) + ss(0.06, 0.035, g.v); g.mix(k, GOLD, metal=1, rough=0.3, h=0.004)
    I.add(turn('c3', [(2.62, 0.845), (1.70, 0.850)], floor, n=36, sec=6, r=0), 6)
    I.add(turn('c4', [(1.76, 0.82), (1.76, 0.98), (1.66, 1.06), (1.50, 1.10), (1.46, 1.24), (1.56, 1.32), (1.56, 1.42), (1.42, 1.47), (1.34, 1.47)], bands(relief(S2, pat.scrollband(), 0.40, h=0.010, band=(0.42, 0.58), hh=0.14), (0.04, 0.10), (0.68, 0.80)), n=36, sec=6, r=0.02, wear=0.008), 6)
    pool = lambda g: (gem('#0a3c9c', '#3fb4f2', 0.62, 36)(g), g.mix(g.tile(pat.waves(), 0.5) * 0.45, '#a8e8ff')); I.add(turn('pool', [(1.36, 1.44), (0.02, 1.45)], pool, n=36, sec=6, r=0), 6)
    pk = lambda g: (lacquer(N1, N2, None, seed=37)(g), g.mix(ss(0.86, 0.90, np.maximum(np.abs(g.u * 2 - 1), g.v)), GOLD, rough=0.3, metal=1.0, h=0.006), g.mix(g.tile(pat.vine(), 0.36) * ss(0.84, 0.78, np.maximum(np.abs(g.u * 2 - 1), g.v)), '#8cc4f4', h=0.004)); I.add(petal('cl', 0.92, 1.05, pk, tilt=0.62, curl=0.35, bow=0.25, lo=(6, 7)), 12, at=(0, 0.84, 1.55)); I.add(petal('cm', 0.80, 0.70, pk, tilt=0.95, curl=0.35, bow=0.25, lo=(4, 5)), 12, rot=PI / 12, at=(1.72 * math.sin(PI / 12), 0.83, 1.72 * math.cos(PI / 12)))
    # 弯角：石骨包金，尖上托晶
    hr = bands(relief(stone(ST, SD, moss=0.1, seed=38), pat.cloud(), 0.40, h=0.012), (0.0, 0.07), (0.27, 0.30), (0.52, 0.55), (0.76, 0.785), (0.94, 1.0)); a = PI / 6
    I.add(rod('horn', [[0, 0.72, 2.66], [0, 1.75, 3.02], [0, 3.05, 2.72], [0, 4.05, 2.02], [0, 4.55, 1.42]], lambda t: 0.27 - 0.195 * np.asarray(t) ** 0.85, hr, k=8, hk=22, n=11, flat=0.86, up=(1, 0, 0)), 6, rot=a)
    I.add(box('hb', 0.92, 0.42, 0.78, bands(relief(S2, pat.fret(), 0.30, h=0.008), (0.0, 0.03)), r=0.03, faces='XxYZ', wear=0.012, seed=39, taper=(0.82, 0.82)), 6, rot=a, at=(2.66 * math.sin(a), 0.60, 2.66 * math.cos(a)))
    I.add(crystal('hc', 0.62, 0.15, gem('#0c66d8', '#b8f0ff', 1.0, 40), prof=((0.02, 0), (1.0, 0.4), (0.02, 1.0))), 6, rot=a, R=euler(-0.55, 0, 0), at=(1.40 * math.sin(a), 4.40, 1.40 * math.cos(a)))
    I.add(turn('hr', [(0.10, 0.0), (0.20, 0.04), (0.18, 0.12), (0.10, 0.16)], bronze(GOLD, green=0.1), n=10, r=0.02), 6, rot=0, at=(1.44 * math.sin(a), 4.40, 1.44 * math.cos(a))); return I


def heart(at=(0, 0)):
    """主晶簇和两道金环，中心在原点"""
    I = Item('heart', at); G_ = gem('#0c60d0', '#c0f2ff', 1.0, 41); I.add(crystal('m', 3.1, 0.72, G_, prof=((0.02, 0), (0.70, 0.18), (1.0, 0.32), (0.82, 0.72), (0.36, 0.90), (0.02, 1.0))), at=(0, -1.25, 0))
    for i in range(5): a = i / 5 * TAU_ + 0.2; h = 1.7 - 0.12 * (i % 3); I.add(crystal(f'c{i}', h, 0.30 - 0.02 * (i % 2), G_), R=euler(math.cos(a) * 0.40, 0, -math.sin(a) * 0.40) , at=(math.sin(a) * 0.46, -1.18, math.cos(a) * 0.46))
    g = bronze(GOLD, pat.fret(), 0.13, green=0.0, h=0.005); I.add(ring('r1', 1.56, 0.13, 0.07, g, n=48, hn=180), R=euler(-0.32, 0, 0)); I.add(ring('r2', 1.80, 0.10, 0.06, g, n=52, hn=200), R=euler(0.20, 0.5, 0.42))
    for i in range(6): a = i / 6 * TAU_; I.add(crystal(f'b{i}', 0.40, 0.10, gem('#0c78e8', '#d0f6ff', 1.0, 42) if i % 2 else bronze(GOLD, green=0), prof=((0.02, 0), (1.0, 0.5), (0.02, 1.0)), n=4), R=euler(-0.32, 0, 0), at=np.array([math.sin(a) * 1.56, -0.20, math.cos(a) * 1.56]) @ euler(-0.32, 0, 0))
    return I


def dais(at=(0, 0)):
    """泉水台：两级圆台，地面刻云纹、嵌一圈发光的线，中间莲花池"""
    I = Item('dais', at); S1 = stone(ST, SD, joint=(0.80, 0.30), moss=0.3, seed=51); S2 = stone(ST, SD, moss=0.10, seed=52, dirt=0.15)
    I.add(turn('d1', [(6.12, -0.12), (6.12, 0.075), (6.03, 0.13), (5.72, 0.137)], S1, n=60, sec=12, r=0.02, wear=0.014, seed=53, dens=0.8), 12)
    def floor(g):
        S2(g); r = 5.74 + (2.60 - 5.74) * g.v; a = (g.u - 0.5) * TAU_ / 12; x = a * r; gl = lambda r0, w: ss(w + 0.006, w - 0.006, np.abs(r - r0)); m = g.tile(pat.cloud(), 0.62) * ss(4.78, 4.70, r) * ss(3.18, 3.26, r); g.mul(1 - 0.16 * ss(4.78, 4.70, r) * ss(3.18, 3.26, r) * (1 - m)); g.h += 0.010 * m
        k = ss(5.60, 5.54, r) * ss(5.18, 5.24, r); f = g.tile(pat.fret(), 0.34, 0.34); g.mix(k, N1, rough=0.25); g.mix(k * f, GOLD, metal=1, rough=0.3, h=0.004); j = np.minimum(np.abs(((a / (TAU_ / 36) + 0.5) % 1) - 0.5) * (TAU_ / 36) * r, np.abs(r - 3.95)); g.mix(ss(0.014, 0.005, j) * ss(4.80, 4.74, r) * ss(3.14, 3.20, r), '#4a5258', h=-0.008, rough=0.9)
        for r0, w in ((5.62, 0.045), (5.16, 0.035), (4.80, 0.030), (3.14, 0.035), (2.72, 0.035)): g.mix(gl(r0, w), hx(GOLD) * (0.85 + 0.3 * g.n3(9, 3, 3)[:, None]), metal=1, rough=0.30, h=0.005)
        p = ss(3.08, 3.04, r) * ss(2.76, 2.80, r); q = np.abs(((a / (TAU_ / 12) + 0.5) * 4 % 1) - 0.5) * 2; v = (3.06 - r) / 0.30; t = ss(0.10, 0.02, np.abs(q - np.sqrt(np.clip(v * 1.05, 0, 1)) * 0.92)); g.mix(p, N2, rough=0.24); g.mix(p * t, '#e8f2fa', rough=0.3, h=0.003)
        g.mix(gl(4.98, 0.055), g.ramp(g.n3(3, 5, 3), '#3aa8f4', '#c8f4ff'), emit=1.0, rough=0.3, h=-0.004)
    I.add(turn('d2', [(5.74, 0.137), (2.60, 0.142)], floor, n=60, sec=12, r=0, dv=0.04, dens=0.85), 12)
    I.add(turn('d3', [(2.64, 0.13), (2.60, 0.26), (2.52, 0.33), (2.42, 0.36), (2.26, 0.36), (2.17, 0.31), (2.14, 0.22)], bands(relief(S2, pat.scrollband(), 0.36, h=0.008, band=(0.05, 0.26), hh=0.15), (0.44, 0.60)), n=48, sec=12, r=0.02, wear=0.006, seed=54), 12)
    pool = lambda g: (gem('#0a3c9c', '#3fb4f2', 0.62, 56)(g), g.mix(g.tile(pat.waves(), 0.55) * 0.45, '#a8e8ff')); I.add(turn('d4', [(2.18, 0.27), (0.02, 0.27)], pool, n=48, sec=12, r=0, dens=0.8), 12)
    pk = lambda g: (lacquer(N1, N2, None, seed=57)(g), g.mix(ss(0.86, 0.90, np.maximum(np.abs(g.u * 2 - 1), g.v)), GOLD, rough=0.3, metal=1.0, h=0.006), g.mix(g.tile(pat.vine(), 0.30) * ss(0.84, 0.78, np.maximum(np.abs(g.u * 2 - 1), g.v)), '#8cc4f4', h=0.004)); I.add(petal('d5', 0.96, 0.62, pk, tilt=0.95, curl=0.40, bow=0.22, lo=(5, 6)), 12, at=(0, 0.15, 2.56)); I.add(petal('d6', 0.70, 0.40, pk, tilt=1.25, curl=0.40, bow=0.22, lo=(4, 4)), 12, rot=PI / 12, at=(2.62 * math.sin(PI / 12), 0.15, 2.62 * math.cos(PI / 12))); return I


def pavilion(at=(0, 0)):
    """基地殿宇：石台、回廊柱、亮着灯的格子窗、重檐顶"""
    I = Item('pavilion', at); r2 = math.sqrt(2); S1 = stone(ST, SD, joint=(0.70, 0.26), moss=0.6, seed=61); S2 = stone(ST, SD, moss=0.3, seed=62)
    I.add(drum('v1', [(2.72 * r2, -0.14), (2.72 * r2, 0.40), (2.64 * r2, 0.50), (1.5 * r2, 0.505)], 4, bands(S1, (0.315, 0.345)), wear=0.018, seed=63, dens=0.8), 4)
    for i in range(3): I.add(box(f's{i}', 1.70 + 0.10 * i, 0.17, 0.32, S2, r=0.02, wear=0.02, seed=i, faces='XxYZ', dens=0.8), 4, at=(0, 0.33 - 0.165 * i, 2.86 + 0.26 * i))
    col = bands(lacquer(NK, N1, pat.cloud(), 0.40, seed=64, rough=0.22), (0.0, 0.03), (0.14, 0.16), (0.82, 0.84), (0.95, 1.0)); cc = lambda nm, x, z, sym, rot=0.0: (I.add(rod(nm, [[0, 0.62, 0], [0, 3.22, 0]], lambda t: 0.165 - 0.02 * np.asarray(t), col, k=8, hk=20, n=1), sym, rot=rot, at=(x, 0, z)), I.add(turn(nm + 'b', [(0.17, 0.50), (0.27, 0.52), (0.29, 0.60), (0.23, 0.68), (0.17, 0.70)], S2, n=10, r=0.02), sym, rot=rot, at=(x, 0, z)))
    cc('v2', 2.02, 2.02, 4); cc('v3', 0.72, 2.02, 4); cc('v4', -0.72, 2.02, 4)
    def wall(g):
        W_, L = g.part.size; x, y = (g.u - 0.5) * 3.2, g.v * 2.6; lacquer(NK, N1, None, seed=65)(g); A_ = np.abs(x); bay = np.where(A_ < 0.60, 0, 1); cx = np.where(bay == 0, x, A_ - 1.06); hw = np.where(bay == 0, 0.50, 0.34); inx = hw - np.abs(cx); iy = np.minimum(y - 0.62, 2.28 - y); d = np.minimum(inx, iy); win = ss(-0.004, 0.004, d); la = np.minimum(np.abs(((cx / 0.17 + 0.5) % 1) - 0.5) * 0.17, np.abs(((y / 0.17 + 0.5) % 1) - 0.5) * 0.17); dg = np.abs(((cx + y) / 0.34 % 1) - 0.5) * 0.34; dg2 = np.abs(((cx - y) / 0.34 % 1) - 0.5) * 0.34; bar = np.maximum(ss(0.020, 0.014, la), np.maximum(ss(0.016, 0.010, dg), ss(0.016, 0.010, dg2)) * 0.0); gl = g.ramp(np.clip(1.05 - np.hypot(cx / 0.9, (y - 1.4) / 1.3) + 0.3 * (g.n3(3, 6, 3) - 0.5), 0, 1), '#e8741e', '#ffc870', '#fff0c0'); g.mix(win, gl, rough=0.6, emit=0.95, h=-0.03); g.mix(win * bar, '#5a2c18', emit=0.0, rough=0.5, h=0.022); g.emit[:] = g.emit * (1 - win * bar); fr = ss(0.055, 0.045, np.abs(d + 0.05)); g.mix(fr, GOLD, metal=1, rough=0.3, h=0.006); lo = ss(0.50, 0.46, y) * ss(0.04, 0.08, y); g.mix(lo * g.tile(pat.fret(), 0.24, 0.24), GOLD, metal=1, rough=0.32, h=0.004); up = ss(2.36, 2.40, y); g.mix(up * g.tile(pat.vine(), 0.30), GOLD, metal=1, rough=0.32, h=0.004)
    I.add(sheet('v5', lambda u, v: np.stack([(u - 0.5) * 3.2, 0.50 + 2.6 * v, 0 * u + 1.60], 1), (3.2, 2.6), wall, (60, 50), (1, 1), cls=3), 4)
    bm = lacquer(N1, N2, pat.scrollband(), 0.26, seed=66, edge=0.022); I.add(box('v6', 4.30, 0.30, 0.20, bm, r=0.012, faces='yZz'), 4, at=(0, 2.86, 2.02)); dg = lacquer(N1, N2, None, seed=67, edge=0.020)
    for i, x in enumerate((-1.62, -0.81, 0.0, 0.81, 1.62)): I.add(box(f'g{i}', 0.24, 0.12, 0.44, dg, r=0.012, faces='XxyZ', dens=0.7), 4, at=(x, 3.14, 2.14)); I.add(box(f'h{i}', 0.40, 0.11, 0.30, dg, r=0.012, faces='XxyZ', dens=0.7), 4, at=(x, 3.25, 2.24))
    R, _ = roof('v7', 2.95, 1.30, 3.36, lift=0.52, top=1.30, cols=20, rws=9, c=N1, c2=N2, seed=68, ext=0.26, dens=0.85)
    for p, n, rot in R: I.add(p, n, rot)
    def attic(g): W_, L = g.part.size; x, y = (g.u - 0.5) * 2.5, g.v * 0.80; lacquer(NK, N1, None, seed=69)(g); cx = ((x / 0.50 + 0.5) % 1 - 0.5) * 0.50; d = np.minimum(0.185 - np.abs(cx), np.minimum(y - 0.16, 0.66 - y)); w = ss(-0.004, 0.004, d) * ss(1.16, 1.14, np.abs(x)); la = np.minimum(np.abs(((cx / 0.12 + 0.5) % 1) - 0.5) * 0.12, np.abs(((y / 0.12) % 1) - 0.5) * 0.12); b = ss(0.014, 0.009, la); g.mix(w, g.ramp(g.n3(3, 7, 3), '#ff9a3a', '#ffe2a0'), emit=0.95, h=-0.02); g.mix(w * b, '#5a2c18', h=0.016); g.emit[:] = g.emit * (1 - w * b); g.mix(ss(0.030, 0.022, np.abs(d + 0.026)) * ss(1.2, 1.18, np.abs(x)), GOLD, metal=1, rough=0.3, h=0.004); g.mix(ss(0.05, 0.04, np.minimum(y, 0.80 - y)), GOLD, metal=1, rough=0.32, h=0.006)
    I.add(sheet('v8', lambda u, v: np.stack([(u - 0.5) * 2.5, 4.56 + 0.80 * v, 0 * u + 1.25], 1), (2.5, 0.80), attic, (50, 20), (1, 1), cls=3), 4)
    for i, x in enumerate((-0.90, 0.0, 0.90)): I.add(box(f'j{i}', 0.24, 0.14, 0.42, dg, r=0.012, faces='XxyZ', dens=0.7), 4, at=(x, 5.26, 1.38))
    R, _ = roof('v9', 1.92, 1.30, 5.42, lift=0.44, top=0.20, cols=13, rws=9, c=N1, c2=N2, seed=70, ext=0.20, dens=0.95)
    for p, n, rot in R: I.add(p, n, rot)
    I.add(turn('va', [(0.34, 6.62), (0.42, 6.74), (0.30, 6.86), (0.20, 6.92), (0.32, 7.06), (0.36, 7.20), (0.22, 7.36), (0.12, 7.42), (0.18, 7.52), (0.16, 7.62), (0.02, 7.98)], bronze(GOLD, pat.scrollband(), 0.22, green=0.08, h=0.004), n=16, sec=4, r=0.02), 4); return I


KITS = dict(tower=lambda: [tower((-6, 0)), second((0, 0)), finial((3, 0)), orb((3, 4)), ruin((-6, 6)), core((6.5, 0)), heart((6.5, 9.0)), dais((-7, -14)), pavilion((7, -13))])
