"""路边和营地的摆件。每件的原点在脚下中心，正面朝 +z，尺寸按米。"""
import math, numpy as np
import kit as K, paint as A, pat, props as X, build as B
from build import Item, drum, turn, box, sheet, rod, petal, crystal, ring, stone, relief, bands, bronze, lacquer, gem, Ry, euler, GOLD
from human import ss
from paint import hx, sample
from raster import noise, cells
from structures import N1, N2, NK, ST, SD, PI, TAU_ as TAU

wood = lambda c='#8a5c38', c2='#4e3020', seed=0, along='v', moss=0.0: (lambda g: (A.wood(g, c, c2, seed, along), g.mul(0.86 + 0.28 * g.n3(5, seed + 3, 3)), g.mix(ss(0.5, 0.15, g.ao) * 0.4, '#2c1c12'), g.mix(ss(0.5, 0.68, g.n3(4, seed + 9, 4)) * (0.35 + 0.65 * ss(0.4, 0.9, g.N[:, 1])) * moss, '#5c7430', rough=0.95, h=0.004)))
sph = lambda r, sy=1.0, n=9: [(max(0.004, r * math.sin(a)), r * sy * (1 - math.cos(a))) for a in np.linspace(0, PI, n)]
lp = lambda a, r, y=0.0: (math.sin(a) * r, y, math.cos(a) * r)


def porcelain(img=None, w=0.2, band=(0.25, 0.75), c='#eef2f4', ink='#1d4fa6', lines=(), seed=0, foot=0.06):
    """青花瓷：白釉底，钴蓝花纹有浓淡，几道弦纹"""
    def f(g):
        n = g.n3(7, seed, 4); g.fill(c, 0.13); g.mul(0.93 + 0.10 * n); d = 0.62 + 0.55 * g.n3(26, seed + 2, 3)
        if img is not None: m = g.tile(img, w) * ss(band[0] - 0.004, band[0] + 0.004, g.v) * ss(band[1] + 0.004, band[1] - 0.004, g.v); g.mix(m * np.clip(d, 0, 1), ink)
        for q in lines: g.mix(ss(q[1] + 0.004, q[1] - 0.002, np.abs(g.v - q[0])) * np.clip(d + 0.1, 0, 1), ink)
        (g.mix(ss(foot, foot * 0.5, g.v), '#b89a78', rough=0.8) if foot else None); g.wear = 0.15; g.cav = 0.5
    return f


def jarA(at):
    I = Item('jarA', at); p = [(0.24, 0.0), (0.27, 0.02), (0.36, 0.16), (0.425, 0.34), (0.42, 0.50), (0.345, 0.66), (0.265, 0.735), (0.262, 0.775), (0.305, 0.81), (0.300, 0.84), (0.245, 0.83), (0.225, 0.74), (0.02, 0.62)]
    I.add(turn('j', p, porcelain(pat.vine(), 0.30, (0.20, 0.50), lines=((0.17, 0.006), (0.185, 0.003), (0.525, 0.006), (0.60, 0.012), (0.66, 0.004)), seed=1), n=20, sec=4, r=0.03, dv=0.02), 4); return I

def jarB(at):
    I = Item('jarB', at); p = [(0.15, 0.0), (0.17, 0.02), (0.175, 0.10), (0.26, 0.34), (0.275, 0.52), (0.215, 0.70), (0.105, 0.82), (0.085, 0.92), (0.125, 1.02), (0.150, 1.05), (0.120, 1.045), (0.075, 0.94), (0.01, 0.90)]
    def f(g): A.glaze(g, '#123f8c', '#5fb0ea', t=1 - g.v, seed=3); g.mix(ss(0.50, 0.75, g.v) * ss(0.42, 0.60, g.n3(5, 5, 4)) * 0.8, '#d8f0fa', rough=0.12); m = g.tile(pat.waves(), 0.16) * ss(0.12, 0.13, g.v) * ss(0.27, 0.26, g.v); g.mix(m, '#e8f2f8', h=0.001); [g.mix(ss(0.007, 0.004, np.abs(g.v - q)), GOLD, rough=0.28, metal=1.0, h=0.002) for q in (0.115, 0.28, 0.60, 0.80)]
    I.add(turn('v', p, f, n=18, sec=3, r=0.03, dv=0.02), 3); return I

def jarC(at):
    I = Item('jarC', at); p = [(0.17, 0.0), (0.19, 0.015), (0.265, 0.14), (0.285, 0.26), (0.235, 0.38), (0.165, 0.42), (0.155, 0.45)]
    def f(g): A.clay(g, '#8a5a3a', 5); t = ss(0.42, 0.50, g.v + 0.10 * (g.n3(9, 5, 3) - 0.5)); g.mix(t, g.ramp(g.n3(6, 6, 3), '#2f1d14', '#7a4a26'), rough=0.18); d = np.abs((g.u - 0.5) * 1.5) + np.abs(g.v - 0.50) * 1.15; g.mix(ss(0.235, 0.225, d), '#b02a1c', rough=0.7); g.mix(ss(0.012, 0.008, np.abs(d - 0.200)), GOLD, metal=0.6, rough=0.4); g.mix(ss(0.055, 0.045, np.hypot((g.u - 0.5) * 1.2, g.v - 0.50)), GOLD, metal=0.6, rough=0.4)
    I.add(turn('b', p, f, n=16, sec=2, r=0.03, dv=0.02), 2)
    cl = lambda g: (A.cloth(g, '#a83020', '#d8604a', seed=2), g.mul(0.8 + 0.3 * np.cos(g.u * TAU * 5) * ss(0.4, 0.8, g.v))); I.add(turn('c', [(0.01, 0.545), (0.10, 0.54), (0.165, 0.50), (0.170, 0.455), (0.225, 0.40)], cl, n=16, sec=2, r=0.02, dv=0.015, cls=0), 2)
    I.add(ring('r', 0.172, 0.022, 0.022, lambda g: A.wood(g, '#d8b878', '#9a7a44'), n=12, k=5, sq=False), at=(0, 0.455, 0)); return I

def crate(at):
    I = Item('crate', at); w = wood('#a8764a', '#5e3c24', 3)
    def pl(g): w(g); a = (g.mv / 0.142) % 1; g.h -= 0.008 * ss(0.05, 0.02, np.minimum(a, 1 - a)); g.mul(1 - 0.55 * ss(0.05, 0.02, np.minimum(a, 1 - a))); g.mul(0.88 + 0.24 * noise(np.stack([np.floor(g.mv / 0.142) * 5.1, np.floor(g.mu / 0.6) * 3.3, 0 * g.mu], 1), 1, 5))
    I.add(box('b', 0.56, 0.56, 0.56, pl, r=0.01, faces='XxYZz', seed=1), at=(0, 0.02, 0)); fr = wood('#8a5a34', '#4a2e1c', 7); ir = bronze('#7c838c', green=0, rough=0.45)
    for s in (0, 1, 2, 3): I.add(box(f'p{s}', 0.075, 0.62, 0.075, fr, r=0.012, wear=0.01, faces='XxYZz'), rot=s * PI / 2, at=lp(s * PI / 2 + PI / 4, 0.40))
    I.add(box('t', 0.50, 0.075, 0.05, fr, r=0.010, wear=0.008, faces='XxYyZ'), 4, at=(0, 0.545, 0.29)); I.add(box('l', 0.50, 0.075, 0.05, fr, r=0.010, wear=0.008, faces='XxYyZ'), 4, at=(0, 0.02, 0.29)); I.add(box('d', 0.66, 0.065, 0.035, fr, r=0.010, wear=0.008, faces='XxYyZ'), 4, R=euler(0, 0, 0.72), at=(0.0, 0.27, 0.285))
    I.add(box('i', 0.10, 0.10, 0.10, ir, r=0.016, faces='XxYZz'), 4, rot=PI / 4 * 0, at=(0.283, 0.54, 0.283)); return I

def basket(at):
    I = Item('basket', at)
    def wv(g): u, v = g.u * 48, g.v * 13; i, j = np.floor(u), np.floor(v); a = (np.abs((u % 1) - 0.5) < 0.42) * 1.0; up = ((i + j) % 2) > 0; s = np.where(up, np.sin((v % 1) * PI), np.sin((u % 1) * PI)); n = noise(np.stack([i * 1.7, j * 2.9, 0 * u], 1), 1, 4); g.fill(g.ramp(np.clip(0.25 + 0.55 * n + 0.2 * s, 0, 1), '#7a5228', '#d8b06a'), 0.72); g.mul(0.45 + 0.6 * s); g.h += 0.008 * s
    I.add(turn('b', [(0.21, 0.0), (0.26, 0.05), (0.31, 0.20), (0.325, 0.32)], wv, n=14, r=0.02, dv=0.02, cls=0)); I.add(ring('r', 0.325, 0.05, 0.05, wood('#c89a5a', '#7a5228', 5), n=14, k=6, sq=False), at=(0, 0.33, 0)); I.add(turn('in', [(0.31, 0.27), (0.02, 0.27)], lambda g: g.fill('#2a1c10', 0.9), n=14, r=0))
    fr = lambda s: (lambda g: (g.fill(g.ramp(g.n3(6, s, 3), '#c84a14', '#f59a34'), 0.30), g.mix(ss(0.80, 0.9, g.v), '#4a6a24', rough=0.7, h=0.004))); rg = np.random.default_rng(3)
    for i in range(8): a = i * 2.4; r = 0.18 * math.sqrt(i / 8) + 0.02; I.add(turn(f'f{i}', sph(0.088, 0.86, 6), fr(i), n=7, r=0.02, dv=0.02, dens=0.8), R=euler(rg.random() - 0.5, 0, rg.random() - 0.5), at=lp(a, r, 0.255 + 0.06 * (1 - i / 8)))
    return I

def slamp(at):
    """石灯笼"""
    I = Item('slamp', at); S = stone(ST, SD, moss=1.0, seed=6, top=0.5); I.add(drum('b', [(0.40, -0.04), (0.40, 0.10), (0.33, 0.16), (0.27, 0.18), (0.22, 0.26), (0.15, 0.30), (0.13, 0.80), (0.18, 0.88), (0.33, 0.98), (0.35, 1.06), (0.28, 1.09), (0.20, 1.09)], 6, S, wear=0.018, seed=2, du=0.035, dv=0.035), 6)
    def win(g): S(g); q = np.maximum(np.abs(g.u * 2 - 1) / 0.62, np.abs(g.v - 0.5) / 0.36); k = ss(1.0, 0.94, q); bar = ss(0.10, 0.06, np.abs(((g.u * 4) % 1) - 0.5)) + ss(0.08, 0.05, np.abs(((g.v * 3) % 1) - 0.5)); g.mix(k, '#5a3a20', h=-0.02, rough=0.7); g.mix(k * (1 - np.clip(bar, 0, 1)), g.ramp(1 - np.clip(q, 0, 1), '#ff9a3a', '#ffe9a8'), emit=1.0, rough=0.5)
    I.add(drum('w', [(0.225, 1.08), (0.225, 1.36)], 6, win, wear=0.0, du=0.02, dv=0.02), 6); I.add(drum('t', [(0.24, 1.35), (0.50, 1.38), (0.52, 1.43), (0.40, 1.50), (0.24, 1.62), (0.12, 1.68), (0.10, 1.72), (0.13, 1.77), (0.10, 1.84), (0.01, 1.92)], 6, S, wear=0.02, seed=4, du=0.03, dv=0.03), 6); return I

def pole(at):
    """挂纸灯笼的木杆"""
    I = Item('pole', at); w = bands(wood('#6a4026', '#3a2214', 8), (0.0, 0.02), (0.44, 0.455), (0.93, 0.95)); I.add(rod('p', [[0, -0.1, 0], [0.01, 1.3, 0], [0, 2.75, 0]], 0.055, w, k=7, n=2)); I.add(rod('a', [[-0.10, 2.50, 0], [0.30, 2.60, 0], [0.66, 2.52, 0], [0.74, 2.60, 0]], lambda t: 0.036 - 0.016 * np.asarray(t), wood('#6a4026', '#3a2214', 9), k=6, n=4)); I.add(rod('br', [[0.0, 2.15, 0], [0.18, 2.36, 0], [0.30, 2.585, 0]], 0.022, wood('#6a4026', '#3a2214', 9), k=5, n=2)); I.add(box('ft', 0.30, 0.20, 0.30, stone(ST, SD, moss=0.8, seed=7), r=0.03, wear=0.02, faces='XxYZz', taper=(0.7, 0.7)), at=(0, -0.02, 0)); I.add(rod('s', [[0.62, 2.53, 0], [0.62, 2.40, 0]], 0.008, bronze(green=0), k=3, hk=5, n=1))
    def pp(g): rb = np.cos(g.v * TAU * 11) * 0.5 + 0.5; q = np.sin(g.v * PI); g.fill(g.ramp(np.clip(q * 1.05, 0, 1), '#e8641e', '#ffc46a', '#fff0b8'), 0.6); g.mul(0.80 + 0.25 * rb); g.h += 0.006 * rb; g.emit[:] = 0.92 * (0.55 + 0.45 * q); m = g.tile(pat.cloud(), 0.30) * ss(0.30, 0.34, g.v) * ss(0.70, 0.66, g.v); g.mix(m, '#b02a14', emit=0.3)
    I.add(turn('l', [(0.09, 1.86), (0.175, 1.92), (0.235, 2.06), (0.235, 2.16), (0.175, 2.30), (0.09, 2.36)], pp, n=14, r=0.03, dv=0.02, cls=0), at=(0.62, 0, 0)); cp = bronze(GOLD, green=0); I.add(turn('c1', [(0.02, 2.42), (0.11, 2.39), (0.11, 2.34)], cp, n=10, r=0.01), at=(0.62, 0, 0)); I.add(turn('c2', [(0.11, 1.88), (0.11, 1.83), (0.02, 1.80)], cp, n=10, r=0.01), at=(0.62, 0, 0)); I.add(X.tassel((0.62, 1.81, 0), 0.30, 0.022, c='#c8321e', tris=80)); return I

def fence(at):
    I = Item('fence', at); rg = np.random.default_rng(4)
    def bam(s): return lambda g: (g.fill(g.ramp(np.clip(g.n3(4, s, 3) * 1.2 - 0.1, 0, 1), '#6d7f3a', '#b9b566', '#d8cc8a'), 0.42), g.mul(0.86 + 0.22 * g.n2(90, 6, s)), [g.mix(ss(0.016, 0.008, np.abs(((g.mv / 0.27 + s * 0.31) % 1) - 0.5) * 0.27), '#4a4a22', h=0.005) for _ in (0,)], g.mix(ss(0.94, 0.99, g.v), '#e8dcae'))
    for i in range(9): x = -0.92 + i * 0.23; h = 0.92 + 0.16 * rg.random(); I.add(rod(f'u{i}', [[x, -0.08, 0], [x + 0.03 * (rg.random() - 0.5), h, 0.02 * (rg.random() - 0.5)]], 0.036 + 0.006 * rg.random(), bam(i), k=6, hk=12, n=1, dens=0.8))
    for j, y in enumerate((0.30, 0.72)): I.add(rod(f'h{j}', [[-1.02, y, 0.052], [1.02, y + 0.02, 0.052]], 0.030, bam(20 + j), k=6, hk=12, n=1, dens=0.8))
    rp = lambda g: (g.fill('#c8a468', 0.85), g.mul(0.6 + 0.5 * (0.5 + 0.5 * np.sin((g.mv / 0.022 + g.u) * TAU))))
    for i in (0, 4, 8): [I.add(ring(f'k{i}{j}', 0.068, 0.05, 0.05, rp, n=8, hn=30, k=4, sq=False, dens=0.7), R=euler(PI / 2, 0, 0.5), at=(-0.92 + i * 0.23, y + 0.01, 0.026)) for j, y in enumerate((0.30, 0.72))]
    return I

def rail(at):
    """石栏一段，长 2 米"""
    I = Item('rail', at); S = stone('#dbe2e6', '#a3aeb8', moss=0.7, seed=9)
    for i, x in enumerate((-0.92, 0.92)): I.add(box(f'p{i}', 0.24, 0.86, 0.24, S, r=0.018, wear=0.014, faces='XxZz', seed=i), at=(x, -0.04, 0)); I.add(turn(f'c{i}', [(0.13, 0.80), (0.155, 0.84), (0.11, 0.88), (0.09, 0.91), (0.135, 0.97), (0.14, 1.03), (0.08, 1.11), (0.01, 1.14)], relief(S, pat.petals(), 0.14, h=0.006), n=10, r=0.02, dv=0.02), at=(x, 0, 0))
    pn = relief(S, pat.vine(), 0.42, h=0.014, dark=0.4); I.add(box('b', 1.62, 0.44, 0.13, pn, r=0.012, wear=0.006, faces='YZz'), at=(0, 0.10, 0)); I.add(box('t', 1.62, 0.13, 0.19, S, r=0.04, wear=0.012, faces='YyZz'), at=(0, 0.60, 0)); I.add(box('f', 1.62, 0.14, 0.26, S, r=0.02, wear=0.014, faces='YZz'), at=(0, -0.04, 0)); [I.add(turn(f'v{i}', [(0.05, 0.53), (0.085, 0.555), (0.05, 0.61)], S, n=8, r=0.01), at=(x, 0, 0)) for i, x in enumerate((-0.52, 0, 0.52))]; return I

def ding(at):
    """三足铜香炉"""
    I = Item('ding', at); g1 = bronze('#b8863c', pat.fret(), 0.16, green=0.75, seed=3, h=0.007); g0 = bronze('#c8963f', green=0.5, seed=4); I.add(turn('b', [(0.06, 0.34), (0.30, 0.38), (0.44, 0.50), (0.47, 0.66), (0.42, 0.78), (0.50, 0.83), (0.50, 0.88), (0.42, 0.88), (0.38, 0.76), (0.02, 0.74)], g1, n=18, sec=3, r=0.02, dv=0.025), 3); I.add(rod('l', [[0, 0.56, 0.40], [0, 0.38, 0.50], [0, 0.18, 0.43], [0, -0.03, 0.50]], lambda t: 0.10 - 0.055 * np.sin(np.asarray(t) * 2.4) + 0.02 * np.asarray(t) ** 6, g0, k=8, n=5), 3, rot=0.5); I.add(rod('h', [[0.46, 0.80, 0.12], [0.56, 1.02, 0.15], [0.57, 1.10, 0], [0.56, 1.02, -0.15], [0.46, 0.80, -0.12]], 0.036, g0, k=6, n=6), 2)
    ash = lambda g: (g.fill(g.ramp(g.n3(20, 3, 4), '#6a625a', '#b8b0a4'), 0.95)); I.add(turn('a', [(0.39, 0.77), (0.18, 0.82), (0.01, 0.84)], ash, n=12, r=0)); [I.add(rod(f's{i}', [lp(i * 2.1, 0.03, 0.80), lp(i * 2.1, 0.09, 1.28)], 0.012, (lambda g: (g.fill('#8a3a24', 0.8), g.mix(ss(0.92, 0.95, g.v), '#ffb050', emit=1.0))), k=4, hk=6, n=1)) for i in range(3)]; return I

def column(at):
    """倒塌的石柱：半截立着，一节躺在旁边"""
    I = Item('column', at); S = stone(ST, SD, moss=1.0, seed=11, top=0.6); rel = bands(relief(S, pat.cloud(), 0.36, h=0.012), (0.23, 0.26, '#a8b2bc')); I.add(drum('b', [(0.55, -0.06), (0.55, 0.16), (0.48, 0.22), (0.30, 0.24)], 8, S, wear=0.03, seed=5), 8); p = turn('s', [(0.42, 0.22), (0.44, 0.30), (0.37, 0.36), (0.36, 1.30), (0.30, 1.32), (0.01, 1.30)], rel, n=12, r=0.02, wear=0.03, seed=6); cut = lambda V: np.stack([V[:, 0], np.where(V[:, 1] > 0.9, 0.9 + (V[:, 1] - 0.9) * np.clip(0.9 + 1.1 * V[:, 0] + 0.5 * np.sin(V[:, 2] * 9), 0.15, 2.0), V[:, 1]), V[:, 2]], 1); B.moved(p, cut); I.add(p)
    q = turn('d', [(0.01, 0.0), (0.34, 0.0), (0.36, 0.03), (0.355, 0.66), (0.33, 0.69), (0.01, 0.66)], rel, n=12, r=0.02, wear=0.035, seed=7); I.add(q, R=euler(PI / 2 - 0.05, 0.9, 0), at=(0.62, 0.32, 0.18)); rg = np.random.default_rng(6); [I.add(box(f'r{i}', 0.2 + 0.12 * rg.random(), 0.15, 0.2, S, r=0.02, wear=0.03, seed=i, dens=0.7), R=euler(rg.random() * .5, rg.random() * 6, rg.random() * .5), at=(-0.5 + 0.9 * rg.random(), 0.0, 0.5 + 0.35 * rg.random())) for i in range(4)]; return I

def rack(at):
    """兵器架"""
    I = Item('rack', at); w = wood('#7a4a2c', '#40261a', 12); red = lacquer('#0f2f6e', '#2f6ab8', None, edge=0.012, seed=3)
    for s in (-1, 1): I.add(rod(f'p{s}', [[s * 0.72, -0.05, 0.0], [s * 0.70, 1.22, 0.0]], 0.05, bands(w, (0.93, 1.0), (0.44, 0.47)), k=7, n=1)); I.add(box(f'f{s}', 0.12, 0.10, 0.66, w, r=0.015, wear=0.01, faces='XxYZz'), at=(s * 0.72, -0.02, 0))
    for i, (y, z) in enumerate(((0.42, 0.05), (1.02, 0.05))): I.add(box(f'b{i}', 1.60, 0.10, 0.09, red, r=0.012, faces='XxYyZz'), at=(0, y, z))
    st = bronze('#b8c4d2', green=0, rough=0.25); tz = 0.13
    for i, x in enumerate((-0.50, -0.20, 0.12)):
        I.add(rod(f's{i}', [[x, 0.02, 0.30], [x, 1.85, -0.02]], 0.022, bands(wood('#8a3a24', '#4a1c12', i), (0.60, 0.63), (0.95, 1.0)), k=6, hk=10, n=1)); o = np.array([x, 1.85, -0.02])
        def bl(u, v, x=x, i=i): q = u * 2 - 1; ww = (0.052 if i != 1 else 0.10) * np.sin(np.clip(v * 0.9 + 0.1, 0, 1) * PI) ** 0.7; c = 0.05 * np.sin(v * 3) * (i == 1); return np.stack([x + q * ww + c, 1.84 + 0.36 * v, -0.02 - 0.175 * 0.36 * v + 0.012 * (1 - np.abs(q))], 1)
        I.add(sheet(f'e{i}', bl, (0.09, 0.36), st, (10, 16), (2, 4), cls=3)); I.add(X.tassel((x, 1.83, -0.005), 0.16, 0.016, c='#c8321e', tris=60))
    def sh(g): r = g.v; lacquer(N1, N2, None, seed=6)(g); g.mix(g.tile(pat.cloud(), 0.18) * ss(0.35, 0.38, r) * ss(0.80, 0.77, r), GOLD, metal=1, rough=0.3, h=0.003); g.mix(ss(0.86, 0.88, r) + ss(0.30, 0.27, r), GOLD, metal=1, rough=0.32, h=0.006)
    I.add(turn('sh', [(0.01, 0.10), (0.10, 0.085), (0.24, 0.05), (0.30, 0.02), (0.31, 0.0)], sh, n=16, r=0.01, dv=0.02), R=euler(PI / 2 - 0.22, 0, 0), at=(0.46, 0.62, 0.20)); return I

def shroom(I, o, s, rg, tag, cap=('#1b5fb0', '#7cc8f0')):
    """一朵蘑菇"""
    st = lambda g: (g.fill('#e8dcc4', 0.7), g.mul(0.8 + 0.3 * g.n2(200, 8, 3))); ti = [(rg.random() - 0.5) * 0.4, (rg.random() - 0.5) * 0.4]; o = np.asarray(o, float)
    def cp(g): g.fill(g.ramp(g.v, cap[1], cap[0]), 0.35); e = cells(g.m * 20 / s * 0.2, 1.0, 3); g.mix(ss(0.34, 0.28, e[:, 0]) * ss(0.9, 0.8, g.v), '#f4fbff', emit=0.55, h=0.003 * s); g.emit[:] = np.maximum(g.emit, 0.18 * ss(0.5, 1.0, g.v))
    M = euler(ti[0], 0, ti[1]); I.add(rod(tag + 's', [[0, -0.03, 0], [0.01 * s, 0.28 * s, 0]], lambda t: s * (0.055 - 0.02 * np.asarray(t)), st, k=6, hk=10, n=1, dens=0.7), R=M, at=o); I.add(turn(tag + 'c', [(0.004, 0.40 * s), (0.10 * s, 0.385 * s), (0.18 * s, 0.31 * s), (0.195 * s, 0.25 * s), (0.17 * s, 0.245 * s), (0.02, 0.29 * s)], cp, n=10, r=0.02 * s, dv=0.02, cls=4, dens=0.9), R=M, at=o)

def rings(w):
    """锯开的截面：年轮"""
    def f(g): r = np.hypot(g.P[:, 0] - g.part.o[0], g.P[:, 2] - g.part.o[1]) if hasattr(g.part, 'o') else g.v; n = g.n3(5, 2, 3); a = np.sin((r + 0.03 * n) * 210) * 0.5 + 0.5; g.fill(g.ramp(np.clip(0.3 + 0.5 * a + 0.3 * (n - 0.5), 0, 1), '#8a6238', '#e0bc84'), 0.75); g.h += 0.002 * a; g.mix(w(g) if callable(w) else 0, '#5a7030')
    return f

def stump(at):
    I = Item('stump', at); bk = wood('#6e4c30', '#33201a', 21, moss=0.9); n = 72
    def sd(u, v): a = u * TAU; lob = 1 + 0.09 * np.sin(a * 5 + 1) + 0.05 * np.sin(a * 9); root = np.maximum(0, np.cos(a * 5 + 1.2)) ** 2; r = 0.36 * lob + (0.42 * root + 0.10) * np.exp(-v * 5.5); return np.stack([np.sin(a) * r, 0.52 * v - 0.05 + 0.05 * np.sin(a * 3) * v, np.cos(a) * r], 1)
    def bark(g): bk(g); f = np.abs(np.sin(g.u * TAU * 17 + 3 * g.n3(5, 3, 3))); g.h += 0.016 * f; g.mul(0.60 + 0.5 * f)
    p = sheet('b', sd, (2.2, 0.62), bark, (120, 30), (20, 4)); p.F, p.uv = B.outward(p.V, p.F, p.uv, [0, 0.2, 0]); l0 = p.lo; p.lo = lambda t: (lambda q: (q[0], *B.outward(q[0], q[1], q[2], [0, 0.2, 0])))(l0(t)); I.add(p)
    def tp(u, v): a = u * TAU; lob = 1 + 0.09 * np.sin(a * 5 + 1) + 0.05 * np.sin(a * 9); r = 0.375 * lob * (1 - v); return np.stack([np.sin(a) * r, 0.47 + 0.05 * np.sin(a * 3) * (1 - v), np.cos(a) * r], 1)
    def top(g): n = g.n3(5, 2, 3); a = np.sin((g.v + 0.05 * n) * 95) * 0.5 + 0.5; g.fill(g.ramp(np.clip(0.3 + 0.5 * a + 0.3 * (n - 0.5), 0, 1), '#8a6238', '#e4c28c'), 0.75); g.h += 0.003 * a; ck = ss(0.035, 0.01, np.abs(((g.u * 7 + 0.05 * n) % 1) - 0.5)) * ss(0.7, 0.2, g.v); g.mix(ck, '#3a2414', h=-0.01); g.mix(ss(0.10, 0.03, g.v), '#5a3e28')
    p = sheet('t', tp, (1.6, 0.36), top, (120, 14), (20, 1)); p.F, p.uv = B.outward(p.V, p.F, p.uv, [0, -5, 0]); l1 = p.lo; p.lo = lambda t: (lambda q: (q[0], *B.outward(q[0], q[1], q[2], [0, -5, 0])))(l1(t)); I.add(p)
    rg = np.random.default_rng(8); [shroom(I, lp(a, r, 0.0), s, rg, f'm{i}') for i, (a, r, s) in enumerate([(0.9, 0.62, 0.9), (1.3, 0.74, 0.6), (0.5, 0.70, 0.5), (4.6, 0.66, 0.7)])]; shroom(I, (0.16, 0.47, 0.10), 0.55, rg, 'mt'); return I

def log(at):
    I = Item('log', at); bk = wood('#6e4c30', '#33201a', 31, moss=1.0)
    def bark(g): bk(g); f = np.abs(np.sin(g.u * TAU * 13 + 3 * g.n3(5, 3, 3))); g.h += 0.014 * f; g.mul(0.62 + 0.48 * f); g.mix(ss(0.55, 0.85, g.N[:, 1]) * ss(0.40, 0.58, g.n3(3.5, 5, 4)), g.ramp(g.n3(40, 6, 3), '#38501c', '#86a040'), rough=0.95, h=0.012)
    I.add(rod('l', [[-1.15, 0.24, 0.08], [0.0, 0.27, -0.04], [1.10, 0.22, 0.06]], lambda t: 0.27 - 0.05 * np.asarray(t), bark, k=10, hk=40, n=4, cap=False)); I.add(rod('b', [[0.25, 0.40, 0.0], [0.42, 0.66, 0.10], [0.70, 0.86, 0.08]], lambda t: 0.085 - 0.055 * np.asarray(t), bark, k=6, n=2)); cut = lambda g: (g.fill(g.ramp(np.sin(g.v * 70) * 0.5 + 0.5, '#8a6238', '#e4c28c'), 0.75), g.mix(ss(0.85, 0.95, g.v), '#4a3020')); I.add(turn('e1', [(0.004, 0.0), (0.262, 0.0)], cut, n=10, r=0), R=euler(0, 0, PI / 2) , at=(-1.15, 0.24, 0.08)); I.add(turn('e2', [(0.004, 0.0), (0.214, 0.0)], cut, n=10, r=0), R=euler(0, 0, -PI / 2), at=(1.10, 0.22, 0.06))
    rg = np.random.default_rng(9); [shroom(I, (x, y, z), s, rg, f'm{i}') for i, (x, y, z, s) in enumerate([(-0.45, 0.48, 0.05, 0.6), (-0.62, 0.47, -0.02, 0.42), (0.75, 0.0, 0.36, 0.7), (0.58, 0.0, 0.42, 0.45)])]; return I

def kiln(at):
    """小窑：砖砌圆顶，炉口有火，旁边堆着柴和坯"""
    I = Item('kiln', at)
    def br(g): bh, bw = 0.095, 0.21; row = np.floor(g.mv / bh); x = g.mu / bw + 0.5 * (row % 2); d = np.minimum(np.abs((x + 0.5) % 1 - 0.5) * bw, np.abs((g.mv / bh + 0.5) % 1 - 0.5) * bh); t = noise(np.stack([np.floor(x) * 3.1, row * 5.7, 0 * x], 1), 1, 4); n = g.n3(7, 3, 4); g.fill(g.ramp(np.clip(t * 0.8 + 0.3 * n, 0, 1), '#7a3a22', '#b4643c', '#d89a68'), 0.85); g.mix(ss(0.012, 0.004, d), '#b8a488', h=-0.010, rough=0.95); g.mix(ss(0.45, 0.7, n) * ss(0.5, 1.0, g.v) * 0.7, '#2a2220')
    I.add(turn('d', [(0.86, -0.05), (0.86, 0.45), (0.80, 0.75), (0.62, 1.05), (0.34, 1.24), (0.24, 1.28), (0.22, 1.62), (0.27, 1.66), (0.26, 1.72), (0.16, 1.72), (0.15, 1.40)], br, n=20, r=0.05, dv=0.05, wear=0.012)); arch = rod('ar', [[-0.36, -0.02, 0.86], [-0.35, 0.34, 0.86], [0, 0.66, 0.82], [0.35, 0.34, 0.86], [0.36, -0.02, 0.86]], 0.085, br, k=6, n=8); I.add(arch)
    fire = lambda g: (g.fill(g.ramp(np.clip(1.1 - g.v + 0.5 * (g.n3(8, 2, 4) - 0.5), 0, 1), '#3a0c04', '#ff6a14', '#ffd878'), 0.8), g.mix(1.0, emit=0.95)); I.add(sheet('fr', lambda u, v: np.stack([(u - 0.5) * 0.70 * np.sqrt(np.clip(1 - v ** 3, 0.02, 1)), v * 0.62, 0.885 - 0.045 * v + 0 * u], 1), (0.7, 0.62), fire, (20, 20), (6, 4), cls=4)); wd = wood('#8a5c38', '#4e3020', 41); cut = lambda g: (wd(g), g.mix(ss(0.02, 0.004, np.minimum(g.v, 1 - g.v)), '#e0bc84'))
    for i, (x, y, z) in enumerate([(1.02, 0.08, 0.42), (1.20, 0.08, 0.36), (1.38, 0.08, 0.42), (1.11, 0.22, 0.40), (1.29, 0.22, 0.38), (1.20, 0.36, 0.40)]): I.add(rod(f'w{i}', [[x, y, z - 0.34], [x + 0.02, y, z + 0.32]], 0.075, cut, k=6, hk=14, n=1, dens=0.7))
    cl = lambda s: (lambda g: (A.clay(g, ['#c89878', '#b87a58', '#d8b496'][s % 3], s))); pf = [[(0.09, 0), (0.15, 0.08), (0.16, 0.18), (0.10, 0.28), (0.12, 0.31), (0.08, 0.30)], [(0.07, 0), (0.12, 0.10), (0.09, 0.24), (0.05, 0.32), (0.08, 0.36), (0.04, 0.35)], [(0.08, 0), (0.19, 0.09), (0.20, 0.12), (0.17, 0.11), (0.02, 0.05)]]
    for i, (x, z) in enumerate([(-1.05, 0.45), (-1.28, 0.20), (-1.02, 0.80)]): I.add(turn(f'p{i}', pf[i], cl(i), n=12, r=0.02, dv=0.02), at=(x, 0, z))
    return I

def cart(at):
    """装着布卷的板车"""
    I = Item('cart', at); w = wood('#8a5c38', '#4e3020', 51); I.add(box('bed', 1.45, 0.09, 0.80, w, r=0.012, wear=0.008, faces='XxYyZz'), at=(0, 0.46, 0)); [I.add(box(f's{i}', 1.45, 0.16, 0.05, w, r=0.010, wear=0.006, faces='XxYZz'), at=(0, 0.55, z)) for i, z in enumerate((-0.38, 0.38))]; [I.add(rod(f'h{i}', [[0.60, 0.50, z], [1.30, 0.40, z], [1.62, 0.18, z]], 0.032, w, k=6, n=3)) for i, z in enumerate((-0.30, 0.30))]
    ir = bronze('#6e747c', green=0, rough=0.5)
    for i, z in enumerate((-0.48, 0.48)):
        I.add(ring(f'wh{i}', 0.36, 0.09, 0.075, bands(wood('#7a4a2c', '#40261a', 5), (0.0, 0.002)), n=20, hn=80, k=6), R=euler(PI / 2, 0, 0), at=(-0.12, 0.37, z)); I.add(turn(f'hb{i}', [(0.004, -0.09), (0.075, -0.09), (0.09, -0.05), (0.09, 0.05), (0.075, 0.09), (0.004, 0.09)], ir, n=10, r=0.01), R=euler(PI / 2, 0, 0), at=(-0.12, 0.37, z)); [I.add(rod(f'sp{i}{j}', [(-0.12 + math.cos(j * PI / 4) * 0.36, 0.37 + math.sin(j * PI / 4) * 0.36, z), (-0.12 - math.cos(j * PI / 4) * 0.36, 0.37 - math.sin(j * PI / 4) * 0.36, z)], 0.022, w, k=4, hk=8, n=1, dens=0.6)) for j in range(4)]
    cs = [('#1d4f9e', '#4f94d8', pat.cloud()), ('#e8e2d0', '#ffffff', pat.vine()), ('#16356e', '#2f6ab8', pat.waves()), ('#c8a04a', '#f0d080', pat.fret())]
    for i, (x, y, z) in enumerate([(-0.05, 0.665, -0.22), (-0.05, 0.665, 0.03), (-0.05, 0.665, 0.27), (0.0, 0.86, -0.10), (0.0, 0.86, 0.15)]):
        a, b, m = cs[i % 4]
        def cl(g, a=a, b=b, m=m, i=i): A.cloth(g, a, b, seed=i); g.mix(g.tile(m, 0.18) * 0.85, b if i % 4 != 1 else '#2a5fae', h=0.0008); e = np.minimum(g.v, 1 - g.v); g.mix(ss(0.035, 0.03, e) * ss(0.02, 0.025, e), GOLD, metal=0.6, rough=0.4)
        I.add(rod(f'r{i}', [[x - 0.58, y, z], [x + 0.58, y, z]], 0.115, cl, k=9, hk=26, n=1, cls=0))
    return I

def dye(at):
    """染坊的晾布架：几幅蓝印花布垂下来，脚下一口染缸"""
    I = Item('dye', at); w = wood('#7a5434', '#40281a', 61); [I.add(rod(f'p{i}', [[x, -0.08, 0], [x * 1.0, 2.25, 0]], 0.05, w, k=7, n=1)) for i, x in enumerate((-1.35, 1.35))]; [I.add(rod(f'k{i}', [[x, -0.05, 0.42], [x, 1.35, 0.0]], 0.034, w, k=6, n=1)) for i, x in enumerate((-1.35, 1.35))]; I.add(rod('b', [[-1.60, 2.20, 0], [0, 2.16, 0], [1.60, 2.21, 0]], 0.042, w, k=7, n=2)); C_ = [('#0f3a86', '#3f7fd0', pat.petals(), 0.30), ('#eef0ea', '#ffffff', pat.vine(), 0.34), ('#16479c', '#6aa8e8', pat.ice(), 0.34), ('#0c2c68', '#2f62b4', pat.cloud(), 0.36)]
    for i, (x, W_, L) in enumerate([(-0.98, 0.56, 1.72), (-0.34, 0.58, 1.95), (0.32, 0.56, 1.62), (0.95, 0.56, 1.88)]):
        a, b, m, sc = C_[i]
        def fn(u, v, x=x, W_=W_, L=L, i=i): s = v * 2 - 1; t = np.abs(s); wv = 0.055 * np.sin(u * 9 + i * 2 + t * 2.5) * t + 0.10 * np.sin(t * 2 + i) * t; return np.stack([x + (u - 0.5) * W_ * (1 - 0.10 * t * (1 - t)) + 0.02 * np.sin(t * 5 + i), 2.21 - t * L * np.where(s > 0, 1.0, 0.82), np.where(s > 0, 0.05, -0.05) * (1 - np.exp(-t * 14)) + wv * 1.0 + s * 0.10], 1)
        def cl(g, a=a, b=b, m=m, sc=sc, i=i): A.cloth(g, a, b, t=np.abs(g.v * 2 - 1), seed=i); q = g.tile(m, sc); g.mix(q * 0.88, '#f2f6f8' if i != 1 else '#1f56ae', h=0.0004); e = np.minimum(np.minimum(g.v, 1 - g.v) * 3.6, np.minimum(g.u, 1 - g.u) * 0.56); g.mix(ss(0.030, 0.026, e) * ss(0.012, 0.016, e), '#f2f6f8' if i != 1 else '#1f56ae')
        I.add(sheet(f'c{i}', fn, (W_, L * 1.85), cl, (26, 90), (4, 14), cls=0))
    tub = wood('#8a5c38', '#4e3020', 65); ts = lambda g: (tub(g), g.h.__iadd__(-0.010 * ss(0.44, 0.49, np.abs(((g.u * 16) % 1) - 0.5))), g.mix(ss(0.05, 0.04, np.abs(g.v - 0.25)) + ss(0.05, 0.04, np.abs(g.v - 0.72)), '#c8a468', h=0.006)); I.add(turn('t', [(0.34, -0.02), (0.40, 0.40), (0.42, 0.44), (0.37, 0.44), (0.36, 0.34)], ts, n=16, sec=1, r=0.012, dv=0.03), at=(0.35, 0, 0.72)); I.add(turn('q', [(0.365, 0.345), (0.004, 0.345)], lambda g: g.fill(g.ramp(g.n3(6, 3, 3), '#0a2a68', '#2f6cc8'), 0.05), n=16, r=0), at=(0.35, 0, 0.72)); return I

def ink(at):
    """文房：大砚台、墨锭、笔架和毛笔"""
    I = Item('ink', at); sl = lambda g: (g.fill(g.ramp(g.n3(6, 3, 4), '#23272e', '#4a505a'), 0.42), g.mul(0.9 + 0.2 * g.n3(60, 4, 3)), setattr(g, 'wear', 1.0)); I.add(box('b', 1.05, 0.20, 0.72, lambda g: (sl(g), g.mix(g.tile(pat.fret(), 0.16) * 0.7 * (g.N[:, 1] < 0.4), '#8a929c', h=0.008)), r=0.035, wear=0.010, faces='XxYZz'), at=(0, -0.02, 0)); I.add(ring('rm', 0.29, 0.07, 0.06, lambda g: (sl(g), g.mix(g.tile(pat.cloud(), 0.12), '#8a929c', h=0.006)), n=24, hn=90, k=6), at=(-0.14, 0.19, 0)); I.add(turn('w', [(0.27, 0.200), (0.004, 0.192)], lambda g: (g.fill('#0a0d14', 0.04), g.mul(0.9 + 0.4 * g.n3(7, 3, 3))), n=20, r=0), at=(-0.14, 0, 0))
    st = lambda g: (g.fill('#14161c', 0.35), g.mix(ss(0.30, 0.27, np.maximum(np.abs(g.u % 0.25 - 0.125) * 3, np.abs(g.v - 0.5))) * g.tile(pat.cloud(), 0.10), GOLD, metal=1, rough=0.3, h=0.003)); I.add(box('s', 0.13, 0.46, 0.09, st, r=0.012, faces='XxYZz'), R=euler(0.0, 0.5, 0.42), at=(0.14, 0.20, -0.14))
    por = porcelain(pat.waves(), 0.22, (0.05, 0.8), seed=5, foot=0.0); I.add(sheet('m', lambda u, v: np.stack([(u - 0.5) * 0.86, (0.16 + 0.30 * np.abs(np.sin(u * PI * 2.5 + 0.35)) ** 0.8) * np.sin(np.clip(v, 0, 1) * PI) ** 0.55 * np.where(np.abs(v - 0.5) < 0.5, 1, 1), (v - 0.5) * 0.24], 1), (0.9, 0.8), por, (60, 30), (14, 6), cls=3), at=(0.02, 0, -0.62)); bm = bands(lacquer('#6a4a2a', '#c8a468', None, seed=2, rough=0.35), (0.0, 0.05), (0.80, 0.86)); I.add(rod('h', [[-0.62, 0.52, -0.56], [0.0, 0.40, -0.60], [0.42, 0.32, -0.62]], 0.034, bm, k=7, n=2)); tip = lambda g: (g.fill(g.ramp(g.v, '#e8e0d0', '#c8bca8', '#1c2028', '#10131a'), 0.6), g.mul(0.8 + 0.3 * g.n2(160, 8, 3))); I.add(rod('tp', [[0.40, 0.322, -0.619], [0.56, 0.29, -0.63], [0.74, 0.235, -0.64]], lambda t: 0.062 * np.sin(np.clip(0.35 + np.asarray(t) * 0.62, 0, 1) * PI) ** 0.8 + 0.003, tip, k=7, n=4)); return I

def sign(at):
    I = Item('sign', at); w = wood('#8a5c38', '#4e3020', 71, moss=0.4); I.add(rod('p', [[0, -0.1, 0], [0.03, 1.75, 0]], 0.055, w, k=7, n=1)); [I.add(box(f'r{i}', 0.22, 0.13, 0.2, stone(ST, SD, moss=0.9, seed=i), r=0.03, wear=0.03, seed=i, faces='XxYZz'), rot=i * 2.0, at=lp(i * 2.1, 0.14, -0.02)) for i in range(3)]
    for i, (y, s, a) in enumerate(((1.36, 1, 0.12), (1.04, -1, -0.10))):
        sh = np.array([[-0.10, -0.12], [0.52, -0.12], [0.70, 0.0], [0.52, 0.12], [-0.10, 0.12]]) * [s, 1]
        def face(u, v, s=s): x = u * 0.82 - 0.12; h = 0.125 * np.where(x > 0.52, np.clip((0.70 - x) / 0.18, 0.02, 1), 1); return np.stack([x * s, (v - 0.5) * 2 * h, 0 * u + 0.075], 1)
        def pb(g, i=i): w(g); g.mix(ss(0.10, 0.06, np.minimum(g.v, 1 - g.v)) * 0.8, '#3a2416'); m = g.tile(pat.cloud(), 0.24, du=0.2) * ss(0.2, 0.25, g.u) * ss(0.62, 0.58, g.u) * ss(0.22, 0.28, g.v) * ss(0.78, 0.72, g.v); g.mix(m, '#f0e4c0' if i else GOLD, h=0.004)
        p = sheet(f'b{i}', face, (0.8, 0.25), pb, (30, 12), (5, 2), cls=3); I.add(p, R=euler(0, a, 0.04 * s), at=(0.03, y, 0)); q = sheet(f'e{i}', lambda u, v, s=s: face(u, 0 * u + 1.0, s) + np.stack([0 * u, 0 * u, -v * 0.05], 1), (0.8, 0.05), w, (30, 3), (5, 1), cls=3); q.F, q.uv = B.outward(q.V, q.F, q.uv, [0, -3, 0]); l0 = q.lo; q.lo = lambda t, l0=l0: (lambda z: (z[0], *B.outward(z[0], z[1], z[2], [0, -3, 0])))(l0(t)); I.add(q, R=euler(0, a, 0.04 * s), at=(0.03, y, 0))
    return I

def well(at):
    I = Item('well', at); S = stone(ST, SD, joint=(0.36, 0.19), moss=1.0, seed=81); I.add(drum('b', [(0.80, -0.05), (0.80, 0.08), (0.68, 0.10), (0.66, 0.54), (0.74, 0.58), (0.74, 0.68), (0.54, 0.68), (0.52, 0.20)], 8, S, wear=0.025, seed=2, dv=0.04), 8); I.add(turn('w', [(0.52, 0.30), (0.004, 0.30)], lambda g: g.fill('#0c2430', 0.05), n=8, r=0)); w = wood('#7a4a2c', '#40261a', 82)
    for s in (-1, 1): I.add(box(f'p{s}', 0.11, 1.55, 0.11, w, r=0.014, wear=0.01, faces='XxZz'), at=(s * 0.66, 0.30, 0))
    I.add(rod('ax', [[-0.78, 1.32, 0], [0.86, 1.32, 0]], 0.05, w, k=7, n=1)); I.add(rod('hd', [[0.84, 1.32, 0], [0.86, 1.10, 0.08], [0.98, 1.08, 0.09]], 0.022, bronze('#6e747c', green=0), k=5, n=3)); rp = lambda g: (g.fill('#c8a468', 0.85), g.mul(0.55 + 0.55 * (0.5 + 0.5 * np.sin((g.mv / 0.05 + g.u) * TAU)))); I.add(turn('rp', [(0.052, -0.22), (0.085, -0.20), (0.085, 0.20), (0.052, 0.22)], lambda g: (g.fill('#c8a468', 0.85), g.mul(0.5 + 0.6 * np.abs(np.sin(g.v * PI * 11)))), n=10, r=0.01), R=euler(0, 0, PI / 2), at=(0, 1.32, 0)); I.add(rod('r', [[0.0, 1.25, 0.08], [0.0, 0.92, 0.08]], 0.014, rp, k=4, n=1)); bk = bands(wood('#8a5c38', '#4e3020', 83), (0.15, 0.22, '#7c838c'), (0.70, 0.77, '#7c838c')); I.add(turn('bk', [(0.11, 0.66), (0.145, 0.90), (0.13, 0.90), (0.10, 0.70)], bk, n=12, r=0.008), at=(0.0, 0, 0.08))
    R, _ = B.roof('rf', 0.78, 0.42, 1.74, lift=0.12, top=0.03, cols=8, rws=5, c=N1, c2=N2, seed=84, ext=0.07, bell=False)
    for p, n, rot in R: I.add(p, n, rot)
    I.add(turn('tp', [(0.13, 2.13), (0.09, 2.22), (0.11, 2.28), (0.01, 2.40)], bronze(GOLD, green=0.1), n=10, r=0.015)); return I

def flag(at):
    """长旗：木杆、横担、飘带边"""
    I = Item('flag', at); w = bands(wood('#5a3422', '#2e1a12', 91), (0.0, 0.03), (0.50, 0.515), (0.90, 0.92)); I.add(rod('p', [[0, -0.1, 0], [0, 3.85, 0]], 0.055, w, k=7, n=1)); I.add(crystal('t', 0.34, 0.085, bronze(GOLD, green=0), n=6, prof=((0.3, 0), (1.0, 0.25), (0.02, 1.0))), at=(0, 3.84, 0)); I.add(rod('c', [[-0.10, 3.55, 0.06], [0.86, 3.55, 0.06]], 0.026, bronze(GOLD, green=0.1), k=6, n=1)); I.add(drum('b', [(0.36, -0.05), (0.36, 0.12), (0.28, 0.20), (0.16, 0.34), (0.10, 0.36)], 6, stone(ST, SD, moss=0.9, seed=9), wear=0.02), 6)
    def fn(u, v): z = 0.06 + 0.10 * np.sin(v * 6 + u * 2.0) * (0.15 + v) + 0.06 * np.sin(u * 7 + v * 3) * v; return np.stack([0.06 + u * 0.76 + 0.05 * np.sin(v * 5) * v, 3.52 - v * 2.25 - 0.26 * (1 - np.abs(u * 2 - 1)) * ss(0.78, 1, v), z], 1)
    def cl(g): A.silk(g, '#0e2f74', '#3f86d8', t=1 - g.v); W_, L = 0.76, 2.4; d = np.minimum(np.minimum(g.u, 1 - g.u) * W_, np.minimum(g.v, 1 - g.v) * L); g.mix(g.tile(pat.cloud(), 0.30) * 0.35, '#6aaef0'); r = np.hypot((g.u - 0.5) * W_, (g.v - 0.40) * L); g.mix(ss(0.265, 0.258, r) * ss(0.225, 0.232, r), '#f0c860', metal=0.9, rough=0.35, h=0.002); an = np.arctan2((g.u - 0.5) * W_, (g.v - 0.40) * L); pe = np.abs(np.cos(an * 2.5)) ** 0.55 * 0.150 + 0.045; p = ss(pe + 0.004, pe - 0.002, r) * (1 - ss(0.010, 0.005, np.abs(r - pe * 0.62)) * 0.9) * (1 - ss(0.050, 0.046, r) * ss(0.032, 0.036, r)); g.mix(p, '#f0c860', metal=0.9, rough=0.35, h=0.002); A.trim(g, d, 0.060, '#0b1f4a', '#f0c860', pat.scrollband(), 0.10, along=g.mu + g.mv, h=0.002)
    I.add(sheet('f', fn, (0.76, 2.4), cl, (30, 90), (5, 16), cls=0)); [I.add(X.tassel((0.10 + i * 0.68, 3.53, 0.06), 0.26, 0.018, c='#f0c860', tris=60)) for i in (0, 1)]; return I

def pillar(at):
    """基地华表：八角座、盘云柱、顶上托晶"""
    I = Item('pillar', at); S = stone(ST, SD, moss=0.4, seed=101); I.add(drum('b', [(0.66, -0.05), (0.66, 0.16), (0.60, 0.22), (0.52, 0.24), (0.50, 0.46), (0.58, 0.52), (0.58, 0.60), (0.50, 0.64), (0.30, 0.645)], 8, bands(relief(S, pat.scrollband(), 0.20, h=0.008, band=(0.40, 0.62), hh=0.22), (0.66, 0.70)), wear=0.014, seed=2, dv=0.04), 8)
    sh = bands(relief(S, pat.cloud(), 0.42, h=0.016, dark=0.45), (0.0, 0.035), (0.965, 1.0), (0.48, 0.50)); I.add(turn('s', [(0.36, 0.62), (0.34, 1.6), (0.31, 2.62)], sh, n=16, sec=2, r=0, dv=0.04), 2); I.add(turn('c', [(0.33, 2.60), (0.42, 2.68), (0.40, 2.78), (0.30, 2.82), (0.34, 2.90), (0.54, 3.02), (0.56, 3.10), (0.46, 3.12), (0.40, 3.04), (0.02, 3.02)], bands(lacquer(N1, N2, None, seed=5), (0.0, 0.14), (0.60, 0.74)), n=16, sec=4, r=0.02), 4); pk = lambda g: (lacquer(N1, N2, None, seed=15)(g), g.mix(ss(0.80, 0.86, np.maximum(np.abs(g.u * 2 - 1), g.v)), GOLD, rough=0.28, metal=1.0, h=0.004)); I.add(petal('fp', 0.30, 0.34, pk, tilt=0.7, curl=0.35, bow=0.3, lo=(4, 4)), 8, at=(0, 3.02, 0.34)); I.add(crystal('x', 0.86, 0.20, gem('#0c66d8', '#b8f0ff', 1.0, 6)), at=(0, 3.06, 0)); [I.add(crystal(f'y{i}', 0.42, 0.10, gem('#0c66d8', '#b8f0ff', 1.0, 7)), R=euler(math.cos(i * 2.1) * 0.4, 0, -math.sin(i * 2.1) * 0.4), at=lp(i * 2.1, 0.14, 3.04)) for i in range(3)]; return I

def stele(at):
    """坑边的立石：六面石柱，每面一列发光的刻文"""
    I = Item('stele', at); S = stone('#a9b4ba', '#6c7880', moss=1.0, seed=131)
    def f(g):
        S(g); q = np.abs(g.u * 2 - 1); k = ss(0.36, 0.38, g.v) * ss(0.80, 0.78, g.v) * ss(0.56, 0.52, q); m = g.tile(pat.fret(), 0.15, 0.15) * k; g.mul(1 - 0.45 * k * (1 - m)); g.h -= 0.008 * k; g.mix(m, g.ramp(g.n3(5, 3, 3), '#38c8f0', '#c0fbff'), emit=0.95, rough=0.4, h=0.004); e = ss(0.030, 0.018, np.abs(np.maximum((q - 0.58) * 0.13, np.abs(g.v - 0.58) * 2.3 - 0.52)) * 1.0); g.mix(e * ss(0.33, 0.35, g.v) * ss(0.83, 0.81, g.v) * 0.0, GOLD)
        for a, b in ((0.300, 0.325), (0.832, 0.858)): g.mix(ss(a - 0.003, a + 0.003, g.v) * ss(b + 0.003, b - 0.003, g.v), GOLD, metal=1, rough=0.35, h=0.006)
    I.add(drum('s', [(0.56, -0.12), (0.56, 0.18), (0.48, 0.25), (0.40, 0.28), (0.38, 0.42), (0.31, 0.45), (0.25, 1.78), (0.30, 1.84), (0.30, 1.94), (0.22, 1.99), (0.02, 2.42)], 6, f, wear=0.016, seed=5, du=0.03, dv=0.035), 6); return I

def lotus(at):
    """荷花：两层花瓣，莲蓬在中间，旁边一枝花苞"""
    I = Item('lotus', at); pp = lambda g: (g.fill(g.ramp(np.clip(g.v * 1.05, 0, 1), '#fff6f4', '#fbd0dc', '#ec7fa6'), 0.5), g.mul(0.92 + 0.12 * np.abs(np.sin(g.u * 26))), g.emit.__iadd__(0.10)); I.add(petal('a', 0.17, 0.26, pp, tilt=0.75, curl=0.5, bow=0.5, lo=(3, 4)), 8, at=(0, 0.03, 0.05)); I.add(petal('b', 0.15, 0.24, pp, tilt=0.35, curl=0.4, bow=0.5, lo=(3, 4)), 6, rot=0.4, at=(0.03 * math.sin(0.4), 0.05, 0.03 * math.cos(0.4))); I.add(petal('c', 0.17, 0.25, pp, tilt=1.15, curl=0.5, bow=0.5, lo=(3, 3)), 8, rot=PI / 8, at=(0.05 * math.sin(PI / 8), 0.015, 0.05 * math.cos(PI / 8))); I.add(turn('s', [(0.02, 0.04), (0.055, 0.11), (0.06, 0.125), (0.004, 0.125)], lambda g: (g.fill('#e8c850', 0.6), g.mix(ss(0.30, 0.22, cells(g.P, 42, 2)[:, 0]) * (g.v > 0.6), '#6a8a30', h=0.003)), n=8, r=0.005))
    I.add(rod('st', [[0.32, -0.25, 0.10], [0.34, 0.10, 0.10], [0.33, 0.30, 0.08]], 0.014, lambda g: g.fill('#5a8a3a', 0.6), k=4, hk=8, n=2)); I.add(turn('bd', [(0.004, 0.28), (0.05, 0.33), (0.055, 0.38), (0.03, 0.46), (0.003, 0.50)], pp, n=7, r=0.02, dv=0.02), at=(0.33, 0, 0.08)); return I

def shrooms(at):
    I = Item('shrooms', at); rg = np.random.default_rng(12); [shroom(I, lp(a, r), s, rg, f's{i}') for i, (a, r, s) in enumerate([(0, 0.03, 1.15), (0.8, 0.24, 0.75), (2.4, 0.22, 0.62), (4.0, 0.26, 0.85), (5.2, 0.30, 0.48), (1.6, 0.38, 0.42)])]; return I

def boat(at):
    """系在岸边的小舟"""
    I = Item('boat', at); w = wood('#8a5c38', '#4e3020', 111)
    def hull(u, v, k=1.0): s = u * 2 - 1; b = np.clip(1 - np.abs(s) ** 2.4, 0.02, 1) ** 0.6; a = (v * 2 - 1) * PI / 2; return np.stack([s * 1.35, 0.30 + 0.26 * np.abs(s) ** 2.6 - 0.34 * b * np.cos(a) * k, 0.42 * b * np.sin(a) * k], 1)
    def pl(g): w(g); a = (g.v * 9) % 1; m = ss(0.07, 0.03, np.minimum(a, 1 - a)); g.mul(1 - 0.5 * m); g.h -= 0.008 * m
    p = sheet('o', lambda u, v: hull(u, v), (2.8, 1.1), pl, (60, 26), (14, 6), cls=3); p.F, p.uv = B.outward(p.V, p.F, p.uv, [0, 0.4, 0]); l0 = p.lo; p.lo = lambda t: (lambda z: (z[0], *B.outward(z[0], z[1], z[2], [0, 0.4, 0])))(l0(t)); I.add(p); q = sheet('i', lambda u, v: hull(u, v, 0.90) + np.array([0, 0.012, 0]), (2.8, 1.0), pl, (60, 26), (14, 6), cls=3, flip=True); q.F, q.uv = B.outward(q.V, q.F, q.uv, [0, 0.4, 0]); q.F, q.uv = q.F[:, ::-1], q.uv[:, ::-1]; l1 = q.lo; q.lo = lambda t: (lambda z: (z[0], z[1][:, ::-1], z[2][:, ::-1]))((lambda z: (z[0], *B.outward(z[0], z[1], z[2], [0, 0.4, 0])))(l1(t))); I.add(q)
    for s in (0, 1): P = hull(np.linspace(0, 1, 15), np.full(15, float(s))); I.add(rod(f'g{s}', P, 0.036, bands(w, (0.0, 0.05), (0.95, 1.0)), k=5, n=10))
    [I.add(box(f't{i}', 0.16, 0.035, 0.76, w, r=0.008, wear=0.006, faces='XxYZz'), at=(x, 0.21, 0)) for i, x in enumerate((-0.42, 0.42))]; I.add(rod('oar', [[-0.9, 0.36, 0.20], [1.05, 0.50, -0.24]], 0.024, w, k=5, n=1)); I.add(sheet('bl', lambda u, v: np.stack([1.02 + v * 0.42, 0.497 + v * 0.032 + 0.0 * u, -0.235 - v * 0.095 + (u - 0.5) * 0.16 * np.sin(np.clip(v * 0.9 + 0.1, 0, 1) * PI) ** 0.5], 1), (0.16, 0.44), w, (8, 14), (2, 3), cls=3)); return I

def curb(at):
    """石堤的边石，长 2 米，下面留一个过水的拱洞"""
    I = Item('curb', at); S = stone('#cfd6da', '#98a4ae', moss=1.0, seed=121, joint=(0.50, 0.30)); I.add(box('a', 1.995, 0.22, 0.44, S, r=0.03, wear=0.03, faces='XxYZz', seed=1), at=(0, -0.06, 0)); I.add(box('b', 1.995, 0.60, 0.34, S, r=0.02, wear=0.025, faces='Zz', seed=2), at=(0, -0.62, 0)); dk = lambda g: g.fill('#0a1418', 0.95)
    arc = lambda u, v: np.stack([(u - 0.5) * 0.62 * np.sqrt(np.clip(1 - v ** 2.2, 0.0, 1)), -0.62 + v * 0.42, 0 * u + 0.176], 1); I.add(sheet('h', arc, (0.6, 0.4), dk, (16, 10), (6, 3), cls=3), 2); I.add(rod('ar', [[-0.33, -0.62, 0.17], [-0.30, -0.36, 0.17], [0, -0.17, 0.17], [0.30, -0.36, 0.17], [0.33, -0.62, 0.17]], 0.045, S, k=5, n=7), 2); return I


KITS = dict(props=lambda: [f(((i % 6 - 2.5) * 4.6, (i // 6 - 2) * 4.6)) for i, f in enumerate([jarA, jarB, jarC, crate, basket, slamp, pole, fence, rail, ding, column, rack, stump, log, kiln, cart, dye, ink, sign, well, flag, pillar, stele, lotus, shrooms, boat, curb])])
