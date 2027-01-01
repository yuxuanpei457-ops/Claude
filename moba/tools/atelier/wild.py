"""九种野怪。瓷、砂、砚、竹、铜、陶、灯、鲤、窑，各用各的料子。"""
import math, numpy as np
import kit as K, paint as A, pat, props as X, build as B
from build import drum, turn, box, sheet, rod, petal, crystal, ring, stone, relief, bands, bronze, lacquer, gem, Ry, euler, GOLD
from form import Beast, Blob, ell, cap, loft, blade, aim, PI, TAU
from beasts import sph, near, nearS, sym2, robe, terra, gold, iron, edgeblade, brick, drip, B1, B2, B3
from human import ss, nrm
from paint import hx, sample
from raster import noise, cells
from stuff import porcelain, wood
v = lambda *a: np.array(a, float)


# —— 工具 ——
def surf(f, c, d, r=3.0):
    """从 c 朝 d 走到形体表面：返回点和法线"""
    c, d = np.asarray(c, float), nrm(np.asarray(d, float)); t = 0.0
    for _ in range(90): t = max(0.0, t - 0.8 * float(f((c + d * t)[None])[0]))
    p = c + d * t; e = 1e-3; n = np.array([f((p + e * a)[None])[0] - f((p - e * a)[None])[0] for a in np.eye(3)]); return p, nrm(n)

def limb(name, P, R, paint, lo=(8, 8), hi=(56, 100), up=(0, 0, 1), extra=(), k=0.05, ease=0.25, cls=0, flat=None, ends=(True, True), **kw):
    """一节一节的胶囊连成的肢体；extra 是额外的肌肉、关节；ends 两头是否收圆"""
    P = [np.asarray(p, float) for p in P]; b = Blob()
    for i in range(len(P) - 1): b.add(cap(P[i], P[i + 1], R[i], R[i + 1], flat), k)
    for e in extra: b.add(*e)
    P = ([P[0] + nrm(P[0] - P[1]) * R[0] * 1.15] if ends[0] else []) + P + ([P[-1] + nrm(P[-1] - P[-2]) * R[-1] * 1.15] if ends[1] else []); return loft(name, b, P, paint, hi=hi, lo=lo, up=up, ease=ease, cls=cls, **kw)

def knee(y, w=0.05): return lambda V: ss(y - w, y + w, V[:, 1]), lambda V: 1 - ss(y - w, y + w, V[:, 1])

def fur(c, c2, c3, seed=0, s=1.0, h=0.0030, rough=0.7):
    """短毛：顺着身子一绺一绺，有深有浅"""
    def f(g):
        n = g.n3(4.5, seed, 4); a = g.n2(70 * s, 9 * s, seed + 3, 3); q = g.n2(190 * s, 22 * s, seed + 5, 2); g.fill(g.ramp(np.clip(0.20 + 0.75 * n + 0.65 * (a - 0.5) + 0.25 * (q - 0.5), 0, 1), c, c2, c3), rough); g.mul(0.72 + 0.34 * a + 0.22 * q); g.h += h * a + h * 0.4 * q; g.wear = 0.45
    return f

def over(g, m, paint):
    """在遮罩 m 里换另一种料子"""
    c0 = [a.copy() for a in (g.col, g.rough, g.metal, g.emit, g.h)]; paint(g); m = np.clip(m, 0, 1).astype(np.float32); g.col = (c0[0] * (1 - m[:, None]) + g.col * m[:, None]).astype(np.float32); g.rough = c0[1] * (1 - m) + g.rough * m; g.metal = c0[2] * (1 - m) + g.metal * m; g.emit = c0[3] * (1 - m) + g.emit * m; g.h = c0[4] * (1 - m) + g.h * m

def paw(I, bone, x, z, r, L, h, paint, toes=3, claw=0.07, lo=(9, 5), cw=('#4a2416', '#f0d8a8'), dens=1.0, mir=True, name='paw'):
    """脚掌：脚背、几个脚趾、爪尖。z 是脚踝，往前 L 长"""
    sp = r * 0.62; xs = [(i - (toes - 1) / 2) * sp * (2.0 / max(1, toes - 1)) for i in range(toes)]; b = Blob().add(ell((x, h * 0.50, z + L * 0.28), (r, h * 0.62, L * 0.62))).add(ell((x, h * 0.80, z), (r * 0.82, h * 0.75, r * 0.85)), 0.04)
    for d in xs: b.add(ell((x + d, h * 0.42, z + L * 0.72 - abs(d) * 0.35), (r * 0.36, h * 0.46, L * 0.30)), 0.010)
    b.cut(ell((x, -h * 1.02, z), (r * 5, h * 1.02, L * 6)), 0.008); I.put(bone, loft(name, b, [(x, h * 0.45, z - r * 1.1), (x, h * 0.45, z + L * 1.2)], paint, hi=(64, 70), lo=lo, up=(0, 1, 0), ease=0.5, dens=dens), mir=mir)
    for i, d in enumerate(xs): I.put(bone, turn(f'{name}c{i}', [(r * 0.15, 0.0), (r * 0.115, claw * 0.5), (0.001, claw)], lambda g: g.fill(g.ramp(g.v, *cw), 0.25), n=4, r=0.001, dens=0.6), at=(x + d, h * 0.42, z + L * 0.96 - abs(d) * 0.35), R=aim((d * 0.8, -0.35, 1), (0, 1, 0)), mir=mir)

def eyeball(c='#ffc830', c2='#ff7a10', slit=0.22, e=1.0):
    """兽眼：发亮的虹膜，竖瞳。转体的 v 从 0（正前）往后"""
    def f(g):
        a = g.u * TAU; r = g.v; x, y = np.sin(a) * r, np.cos(a) * r; g.fill('#1a0a06', 0.12); m = ss(0.42, 0.38, r); g.mix(m, g.ramp(np.clip(r / 0.40, 0, 1), '#fff0a0', c, c2), rough=0.1, emit=e); p = ss(1.0, 0.8, np.hypot(x / (0.40 * slit), y / 0.33)); g.mix(p, '#140806', rough=0.05); g.emit *= 1 - p; g.mix(ss(0.055, 0.035, np.hypot(x - 0.10, y - 0.13)), '#ffffff', rough=0.05, emit=1.0); g.aok = 0.3
    return f

def eye(I, bone, c, r, d, paint, n=8, mir=True, sy=1.0): I.put(bone, turn('eye', [(a, r * 2 - b) for a, b in sph(r, 1.0, 7)][::1], paint, n=n, r=0.001, dv=r * 0.15, cls=4, dens=1.6), at=np.asarray(c, float) - nrm(np.asarray(d, float)) * r, R=np.diag([1, 1, sy]) @ aim(d, (0, 1, 0)), mir=mir)

def fangs(I, bone, L, paint=None, n=5):
    """L：(位置, 方向, 长, 粗)；左右对称"""
    for i, (p, d, h, r) in enumerate(L): I.put(bone, turn(f'fang{i}', [(r, 0.0), (r * 0.8, h * 0.5), (0.001, h)], paint or (lambda g: (g.fill(g.ramp(g.v, '#d8b888', '#fff8e8'), 0.25))), n=n, r=0.001, cls=3, dens=0.8), at=p, R=aim(d, (0, 0, 1) if abs(nrm(np.asarray(d, float))[2]) < 0.9 else (0, 1, 0)), mir=mir_(p))
mir_ = lambda p: abs(p[0]) > 1e-4

def lock(name, P, r, c, tris=(5, 5), seed=0, flat=0.55, up=(1, 0, 0), dens=1.0, tip=1.0):
    """一绺鬃毛或胡须：中段粗、末端尖，带丝缕"""
    def f(g): s = 0.5 + 0.5 * np.cos(g.u * TAU * 9 + 4 * g.n2(9, 3, seed) + g.v * 4); g.fill(g.ramp(np.clip(0.10 + 0.25 * s + 0.75 * g.v ** 1.2, 0, 1), *c), 0.55); g.mul(0.58 + 0.55 * s); g.h += 0.0045 * s
    return rod(name, P, lambda t: r * (0.55 + 0.75 * np.sin(np.clip(np.asarray(t) * 0.80 + 0.14, 0, 1) * PI)) * (1 - tip * 0.97 * np.asarray(t) ** 3), f, k=tris[0], hk=32, n=tris[1], flat=flat, up=up, cls=0, dens=dens)

def whorl(c, seed=0, turns=1.7, gd=None):
    """螺发：一颗卷毛，涡纹转到顶"""
    def f(g):
        a = g.u * TAU; r = 1 - g.v; s = np.cos(a - r * TAU * turns); g.fill(g.ramp(np.clip(0.35 + 0.35 * s + 0.35 * g.v, 0, 1), *c), 0.42); g.mul(0.50 + 0.62 * ss(-0.75, 0.35, s)); g.h += 0.014 * ss(-0.8, 0.6, s); q = np.cos(a * 3 - r * TAU * turns * 3); g.h += 0.0018 * q; g.mul(0.94 + 0.08 * q)
        if gd: g.mix(ss(0.90, 0.95, g.v), gd, rough=0.3, metal=1.0)
        g.wear = 0.7
    return f


# —— 靛泉灵：盛着活水的青花瓷坛，手脚也是瓶瓶罐罐 ——
def indigo(at):
    I = Beast('indigo', at, dict(root=(0, 0, 0), hip=(0, 0.60, 0, 'root'), spine=(0, 0.72, 0, 'hip'), head=(0, 1.62, 0, 'spine'), armL=(0.60, 1.16, 0, 'spine'), armR=(-0.60, 1.16, 0, 'spine'), foreL=(0.86, 0.90, 0.05, 'armL'), foreR=(-0.86, 0.90, 0.05, 'armR'), legL=(0.27, 0.56, 0, 'hip'), legR=(-0.27, 0.56, 0, 'hip')), 1.05, 2.15, skin=1, gait='golem')
    ink = lambda g, m: g.mix(np.clip(m, 0, 1) * np.clip(0.66 + 0.75 * (g.n3(16, 4, 3) - 0.35), 0, 1), '#143f9e', rough=0.12)
    def crack(g, k=1.0, s=2.2): q = np.abs(g.n3(s, 41, 5) - 0.5); m = ss(0.012, 0.004, q) * ss(0.50, 0.60, g.n3(1.6, 43, 2)) * k; g.mix(m, '#f0c060', rough=0.25, metal=1.0, h=0.004)
    def body(g):
        n = g.n3(5, 1, 4); g.fill('#edf3f8', 0.11); g.mul(0.92 + 0.12 * n); y = g.L[:, 1]; a = np.arctan2(g.L[:, 0], g.L[:, 2]); ink(g, g.tile(pat.vine(), 0.52, dv=0.1) * ss(0.70, 0.71, y) * ss(1.16, 1.15, y)); pl = np.abs(np.sin(a * 6)); e = 0.46 + 0.14 * pl ** 0.6; ink(g, ss(0.016, 0.006, np.abs(y - e - 0.02)) + 0.55 * ss(0.0, 0.05, e - 0.03 - y) * ss(0.02, 0.10, e - y)); [ink(g, ss(w, w * 0.6, np.abs(y - q))) for q, w in ((0.675, 0.010), (0.700, 0.004), (1.175, 0.010), (1.205, 0.004))]; fr = ss(1.21, 1.215, y) * ss(1.335, 1.33, y); ink(g, fr * g.tile(pat.fret(), 0.155))
        # 脸：剔出来的兽面，眼睛是坛里的水光
        ax = np.abs(a) * 0.62; q = lambda cx, cy, rx, ry, sl=0.0: np.hypot((ax - cx) / rx, (y - cy - sl * (ax - cx)) / ry); f0 = ss(1.0, 0.93, np.hypot(a * 0.62 / 0.40, (y - 0.955) / 0.265)) * (g.L[:, 2] > 0); over(g, f0, lambda g: (g.fill('#dfeaf4', 0.14), g.mul(0.9 + 0.15 * n))); ink(g, ss(0.030, 0.018, np.abs(np.hypot(a * 0.62 / 0.40, (y - 0.955) / 0.265) - 0.97)) * (g.L[:, 2] > 0)); F = (g.L[:, 2] > 0) * 1.0
        gm = lambda m, h=0.016: g.mix(m * F, hx(GOLD) * (0.78 + 0.45 * n[:, None]), rough=0.28, metal=1.0, h=h); gm(ss(1.0, 0.85, q(0.185, 1.090, 0.165, 0.036, 0.34)), 0.022); g.mix(ss(1.0, 0.92, q(0.165, 1.000, 0.115, 0.066, 0.22)) * F, '#0a1c4a', rough=0.1, h=-0.02); g.mix(ss(1.0, 0.75, q(0.160, 1.000, 0.082, 0.040, 0.22)) * F, '#9ff0ff', emit=1.0); gm(ss(1.0, 0.85, q(0.0, 0.915, 0.055, 0.075)), 0.024); gm(ss(1.0, 0.85, q(0.055, 0.885, 0.045, 0.030)), 0.022); mq = q(0.0, 0.790, 0.250, 0.070, 0.24); gm(ss(1.0, 0.94, mq), 0.014); g.mix(ss(0.84, 0.76, mq) * F, '#0a1c4a', rough=0.2, h=-0.02); g.mix(ss(0.72, 0.5, mq) * F, '#5fd0ff', emit=0.8); tt = ss(0.84, 0.76, mq) * (np.abs((ax * 17) % 1 - 0.5) < 0.40 - 9 * np.abs(np.abs(y - 0.790 - 0.24 * ax) - 0.045).clip(0, 0.04)) * (np.abs(y - 0.790 - 0.24 * ax) > 0.014); g.mix(tt * F, '#ffffff', rough=0.15, h=0.016); g.emit *= 1 - tt * F
        crack(g, 1 - 0.8 * f0); g.mix(ss(1.405, 1.412, y) + ss(0.338, 0.333, y), hx(GOLD) * (0.8 + 0.4 * n[:, None]), rough=0.28, metal=1.0, h=0.004); g.wear = 0.2; g.cav = 0.7
    I.put('spine', turn('jar', [(0.02, 0.30), (0.30, 0.30), (0.335, 0.33), (0.42, 0.46), (0.60, 0.72), (0.660, 0.94), (0.615, 1.14), (0.480, 1.29), (0.405, 1.345), (0.400, 1.385), (0.468, 1.425), (0.462, 1.450), (0.390, 1.430), (0.360, 1.360)], body, n=20, r=0.03, dv=0.016, hn=6))
    wt = gem('#1f8fe8', '#d8fbff', 0.95, 3); I.put('spine', turn('pool', [(0.40, 1.385), (0.20, 1.405), (0.002, 1.400)], wt, n=14, r=0.01, cls=4))
    for i in range(5):
        a = i * TAU / 5 + 0.35; r = 0.24; q = [lp3(a, r, 1.38), lp3(a + 0.35, r * 1.35, 1.56 + 0.05 * (i % 2)), lp3(a + 0.85, r * 1.9, 1.66 + 0.09 * (i % 2)), lp3(a + 1.25, r * 2.45, 1.52 + 0.06 * (i % 2)), lp3(a + 1.40, r * 2.6, 1.40)]; I.put('spine', rod(f'jet{i}', q, lambda t: 0.052 * (1 - 0.80 * np.asarray(t)) * (0.8 + 0.3 * np.sin(np.asarray(t) * 12)), wt, k=5, n=6, cls=4)); I.put('spine', turn(f'drop{i}', sph(0.036, 1.25, 5), wt, n=5, r=0.001, cls=4, dens=0.6), at=lp3(a + 1.62, r * (2.5 + 0.3 * (i % 2)), 1.30 + 0.12 * (i % 3)))
    # 坛盖像一顶帽子，浮在水上
    def lid(g): n = g.n3(6, 9, 4); y = g.L[:, 1]; g.fill('#edf3f8', 0.11); g.mul(0.92 + 0.12 * n); a = g.u * TAU; pl = np.abs(np.sin(a * 5)); r = np.hypot(g.L[:, 0], g.L[:, 2]); over(g, ss(0.0, 0.02, r - 0.165 - 0.10 * pl ** 0.6), lambda g: (g.fill(g.ramp(np.clip(0.3 + 0.7 * n, 0, 1), '#0f3a92', '#3f86e0', '#8cc4ff'), 0.10))); g.mix(ss(0.012, 0.006, np.abs(r - 0.165 - 0.10 * pl ** 0.6)), GOLD, rough=0.28, metal=1.0, h=0.003); g.mix(ss(0.355, 0.360, r) + ss(0.070, 0.064, r) * ss(1.945, 1.94, y), GOLD, rough=0.28, metal=1.0, h=0.003); g.wear = 0.2
    I.put('head', turn('lid', [(0.10, 1.745), (0.345, 1.735), (0.385, 1.745), (0.380, 1.775), (0.300, 1.825), (0.180, 1.880), (0.075, 1.905), (0.052, 1.935), (0.088, 1.975), (0.084, 2.015), (0.040, 2.055), (0.002, 2.075)], lid, n=16, r=0.012, dv=0.012), R=euler(0.10, 0, 0.08), at=(0.10 - 0.16, 0.02, 0.0))
    # 手臂：细颈瓶做上臂，圆罐做拳头
    def vase(seed, img=pat.cloud, w=0.20):
        def f(g): n = g.n3(7, seed, 4); g.fill(g.ramp(np.clip(0.25 + 0.75 * n, 0, 1), '#0f3a92', '#3078d4', '#86c0ff'), 0.10); g.mix(g.tile(img(), w) * ss(0.22, 0.24, g.v) * ss(0.78, 0.76, g.v), '#eef6ff', rough=0.12, h=0.001); [g.mix(ss(0.018, 0.012, np.abs(g.v - q)), GOLD, rough=0.28, metal=1.0, h=0.004) for q in (0.20, 0.80)]; crack(g, 1.0, 5.0); g.wear = 0.2
        return f
    S, E = v(0.60, 1.16, 0.0), v(0.86, 0.88, 0.05); d = nrm(E - S); L = np.linalg.norm(E - S); I.put('armL', turn('uarm', [(0.02, -0.12), (0.12, -0.08), (0.150, 0.02), (0.120, L * 0.42), (0.082, L * 0.70), (0.100, L * 0.98), (0.02, L * 1.06)], vase(5), n=9, r=0.02, dv=0.012), at=S, R=aim(d), mir=True)
    def fist(g): n = g.n3(6, 7, 4); g.fill('#edf3f8', 0.11); g.mul(0.92 + 0.12 * n); ink(g, g.tile(pat.peony(), 0.36) * ss(0.30, 0.32, g.v) * ss(0.74, 0.72, g.v)); [ink(g, ss(0.012, 0.008, np.abs(g.v - q))) for q in (0.29, 0.75)]; a = g.u * TAU; ink(g, ss(0.02, 0.01, np.abs(g.v - 0.81 - 0.05 * np.abs(np.sin(a * 5)))) + ss(0.80, 0.78, g.v + 0.05 * np.abs(np.sin(a * 5))) * ss(0.755, 0.76, g.v) * 0.7); g.mix(ss(0.115, 0.105, g.v) * ss(0.02, 0.03, g.v), GOLD, rough=0.28, metal=1.0, h=0.005); crack(g, 1.0, 3.5); g.wear = 0.2
    F0 = v(0.86, 0.90, 0.05); d2 = nrm(v(0.05, -1, 0.32)); I.put('foreL', turn('fist', [(0.085, -0.10), (0.135, -0.08), (0.120, 0.02), (0.190, 0.14), (0.252, 0.30), (0.235, 0.46), (0.150, 0.57), (0.01, 0.60)], fist, n=12, r=0.03, dv=0.014), at=F0, R=aim(d2), mir=True); I.put('foreL', ring('cuff', 0.150, 0.055, 0.055, gold(), n=10, k=4, sq=False), at=F0 + d2 * 0.02, R=aim(d2), mir=True)
    # 腿：绣墩
    def seat(g): n = g.n3(6, 11, 4); g.fill(g.ramp(np.clip(0.25 + 0.75 * n, 0, 1), '#0c2f78', '#2a6cc8', '#7ab4f4'), 0.12); a = (g.u * 6) % 1; w = np.hypot((a - 0.5) / 0.34, (g.v - 0.54) / 0.17); g.mix(ss(1.0, 0.94, w), '#eef4f9', rough=0.12, h=0.004); ink(g, ss(0.85, 0.80, w) * g.tile(pat.vine(), 0.18)); g.mix(ss(0.05, 0.03, np.abs(w - 1.0)), GOLD, rough=0.3, metal=1.0, h=0.004); [g.mix(ss(0.022, 0.016, np.hypot((g.u * 18 % 1 - 0.5) * 0.075, g.v - q)), GOLD, rough=0.3, metal=1.0, h=0.007) for q in (0.255, 0.80)]; g.mix(ss(0.18, 0.17, g.v), hx(GOLD) * (0.8 + 0.4 * n[:, None]), rough=0.32, metal=1.0, h=0.003)
    I.put('legL', turn('stool', [(0.150, 0.0), (0.185, 0.012), (0.190, 0.060), (0.225, 0.20), (0.222, 0.34), (0.175, 0.47), (0.12, 0.56), (0.01, 0.58)], seat, n=12, r=0.02, dv=0.012), at=(0.275, 0.0, 0.0), mir=True)
    for i, (x, y, z, h, r, tx, tz) in enumerate(((0.36, 1.20, -0.36, 0.40, 0.085, 0.45, -0.55), (0.12, 1.18, -0.52, 0.56, 0.105, 0.05, -0.55), (0.52, 1.02, -0.30, 0.26, 0.060, 0.8, -0.5))): I.put('spine', crystal(f'cr{i}', h, r, gem('#1c78e0', '#c8f4ff', 0.75, i)), at=(x, y, z), R=aim((tx, 1, tz)), mir=True)
    return I
lp3 = lambda a, r, y: v(math.sin(a) * r, y, math.cos(a) * r)


# —— 丹砂兽：蹲守的瑞狮，一头螺发，背上长着丹砂晶 ——
def cinnabar(at):
    I = Beast('cinnabar', at, dict(root=(0, 0, 0), hip=(0, 0.88, -0.10, 'root'), spine=(0, 0.95, 0.05, 'hip'), head=(0, 1.22, 0.62, 'spine'), jaw=(0, 1.12, 0.84, 'head'), hair=(0, 1.10, -0.72, 'hip'), foL=(0.25, 0.92, 0.42, 'spine'), foR=(-0.25, 0.92, 0.42, 'spine'), fkL=(0.27, 0.50, 0.40, 'foL'), fkR=(-0.27, 0.50, 0.40, 'foR'), baL=(0.22, 0.88, -0.46, 'hip'), baR=(-0.22, 0.88, -0.46, 'hip'), bkL=(0.25, 0.52, -0.36, 'baL'), bkR=(-0.25, 0.52, -0.36, 'baR')), 1.12, 2.1, skin=1, gait='quad')
    C = ('#7a130c', '#cf3a20', '#f08a4c'); fr = fur(*C, seed=3)
    b = Blob().add(ell((0, 0.99, 0.36), (0.345, 0.345, 0.34))).add(ell((0, 0.93, -0.06), (0.275, 0.245, 0.42)), 0.12).add(ell((0, 0.97, -0.46), (0.300, 0.290, 0.29)), 0.12).both(ell((0.235, 0.92, 0.40), (0.150, 0.265, 0.190)), 0.05).both(ell((0.205, 0.88, -0.48), (0.140, 0.250, 0.215)), 0.05).add(cap((0, 1.06, 0.44), (0, 1.24, 0.66), 0.27, 0.24), 0.10)
    def bd(g):
        fr(g); y = g.L[:, 1]; z = g.L[:, 2]; under = ss(-0.45, -0.85, g.N[:, 1]); g.mix(under * 0.85, g.ramp(g.n2(60, 9, 3), '#d8935c', '#ffdca4')); a = np.abs(g.L[:, 0]); m = g.tile(pat.cloud(), 0.44, du=0.13) * ss(0.86, 0.98, y) * ss(0.02, 0.10, a); g.mix(m * 0.95, '#ffd27a', rough=0.45, h=0.004); g.mix(ss(0.045, 0.02, a) * ss(1.0, 1.1, y) * 0.8, '#4a0a08')
    sw = lambda V: ss(-0.45, 0.10, V[:, 2]); I.put(dict(spine=lambda V: sw(V) * (1 - ss(0.50, 0.75, V[:, 2])), hip=lambda V: 1 - sw(V), head=lambda V: ss(0.50, 0.75, V[:, 2])), loft('body', b, [(0, 0.98, -0.82), (0, 0.95, -0.40), (0, 0.95, 0.0), (0, 1.04, 0.36), (0, 1.22, 0.76)], bd, hi=(110, 160), lo=(14, 11), ease=0.4))
    H = v(0, 1.30, 0.84); q = lambda *a: H + v(*a)
    h = Blob().add(ell(H, (0.262, 0.240, 0.240))).add(ell(q(0, -0.045, 0.205), (0.188, 0.118, 0.150)), 0.05).add(ell(q(0, 0.035, 0.340), (0.088, 0.056, 0.050)), 0.018).both(ell(q(0.075, 0.018, 0.335), (0.040, 0.036, 0.040)), 0.012).both(ell(q(0.125, 0.115, 0.185), (0.095, 0.044, 0.070), euler(0, 0, 0.35)), 0.022).both(ell(q(0.180, -0.060, 0.100), (0.095, 0.105, 0.115)), 0.04).both(ell(q(0.120, 0.045, 0.235), (0.060, 0.048, 0.055)), 0.012, cut=True).both(ell(q(0.034, 0.028, 0.395), (0.017, 0.014, 0.020)), 0.006, cut=True).cut(ell(q(0, -0.165, 0.265), (0.138, 0.058, 0.200)), 0.012).both(ell(q(0.095, -0.075, 0.300), (0.070, 0.050, 0.060)), 0.03)
    def hd(g):
        fr(g); L = g.L; s = sym2(g); mz = ss(0.10, 0.20, L[:, 2] - H[2]) * ss(0.055, 0.02, L[:, 1] - H[1] - 0.04); g.mix(mz * 0.9, g.ramp(g.n2(60, 14, 5), '#e0a468', '#ffe8c0'), rough=0.6); ns = near(g, q(0, 0.042, 0.355), (0.100, 0.060, 0.060)); g.mix(ss(1.0, 0.88, ns), '#2a0c0c', rough=0.16); mth = ss(-0.112, -0.128, L[:, 1] - H[1]) * ss(0.05, 0.10, L[:, 2] - H[2]) * (np.abs(L[:, 0]) < 0.125); g.mix(mth, g.ramp(g.n3(14, 2, 3), '#5a0f10', '#a8282a'), rough=0.35); e = np.linalg.norm((s - q(0.120, 0.045, 0.205)) / [0.082, 0.064, 0.09], axis=1); g.mix(ss(1.0, 0.80, e), '#2a0a08', rough=0.4); br = np.linalg.norm((s - q(0.130, 0.128, 0.205)) @ euler(0, 0, 0.35).T / [0.120, 0.034, 0.08], axis=1); g.mix(ss(1.05, 0.85, br), hx('#f0b84c') * (0.7 + 0.5 * g.n2(120, 20, 3)[:, None]), rough=0.4, metal=0.5, h=0.008); [g.mix(ss(0.006, 0.003, np.hypot(s[:, 0] - x, s[:, 1] - H[1] - y)) * (L[:, 2] > H[2] + 0.2), '#3a0c0a', h=-0.002) for x, y in ((0.10, -0.045), (0.125, -0.070), (0.085, -0.078), (0.140, -0.040))]
    I.put('head', loft('head', h, [(0, 1.26, 0.58), (0, 1.30, 0.84), (0, 1.290, 1.24)], hd, hi=(130, 130), lo=(14, 11), ease=0.45, dens=1.15)); eye(I, 'head', q(0.120, 0.048, 0.238), 0.056, (0.40, 0.16, 1), eyeball(), n=8)
    jb = Blob().add(ell(q(0, -0.225, 0.130), (0.140, 0.062, 0.190))).add(ell(q(0, -0.235, 0.270), (0.085, 0.052, 0.060)), 0.03).cut(ell(q(0, -0.165, 0.200), (0.098, 0.048, 0.150)), 0.012); jp = lambda g: (fr(g), g.mix(ss(0.6, 0.9, g.N[:, 1]) * ss(0.13, 0.11, np.abs(g.L[:, 0])), g.ramp(g.n3(14, 2, 3), '#7a1a1a', '#d05048'), rough=0.3), g.mix(ss(0.2, -0.4, g.N[:, 1]), '#f0c088')); I.put('jaw', loft('jaw', jb, [q(0, -0.225, -0.08), q(0, -0.232, 0.34)], jp, hi=(70, 70), lo=(9, 6)))
    fangs(I, 'head', [(q(0.095, -0.118, 0.300), (0.05, -1, 0.05), 0.120, 0.026), (q(0.045, -0.112, 0.335), (0, -1, 0), 0.045, 0.017), (q(0.120, -0.120, 0.210), (0, -1, 0), 0.050, 0.018)]); fangs(I, 'jaw', [(q(0.078, -0.195, 0.275), (0.05, 1, 0.05), 0.085, 0.021), (q(0.030, -0.195, 0.305), (0, 1, 0), 0.035, 0.013)])
    # 螺发：贴着头颈一圈一圈排
    base = Blob().add(ell(q(0, 0, -0.02), (0.275, 0.255, 0.240))).add(cap((0, 1.06, 0.40), (0, 1.24, 0.66), 0.29, 0.26), 0.08); wc = ('#4a0a08', '#c23018', '#ff9a50'); k = 0
    for a, t, r in ((0.0, 0.10, 0.082), (0.62, 0.10, 0.088), (1.22, 0.05, 0.092), (1.80, 0.02, 0.092), (2.36, 0.06, 0.084), (0.30, -0.42, 0.098), (0.92, -0.45, 0.104), (1.52, -0.48, 0.106), (2.10, -0.45, 0.100), (2.68, -0.30, 0.094), (0.0, -0.80, 0.098), (0.60, -0.86, 0.108), (1.22, -0.90, 0.112), (1.84, -0.88, 0.106), (2.44, -0.74, 0.100)):
        p, n = surf(base, q(0, -0.02, -0.06), (math.sin(a), math.cos(a), t)); I.put('head', turn(f'curl{k}', [(r * 0.98, -0.030), (r * 1.02, 0.012), (r * 0.80, r * 0.56), (r * 0.40, r * 0.80), (0.002, r * 0.88)], whorl(wc, k), n=7, r=0.012, dv=0.008, cls=0, dens=0.95), at=p, R=aim(n, (0, 0, 1)), mir=a > 0.01); k += 1
    I.put('head', limb('ear', [q(0.215, 0.135, 0.02), q(0.300, 0.200, -0.02), q(0.375, 0.175, -0.08)], (0.062, 0.058, 0.018), lambda g: (fr(g), g.mix(ss(0.3, 0.8, g.N[:, 2]) * 0.6, '#5a100c')), lo=(6, 4), hi=(36, 40), flat=((0, 0, 1), 0.6), up=(0, 1, 0)), mir=True)
    for i, (p, r) in enumerate((([q(0.0, -0.270, 0.24), q(0, -0.36, 0.27), q(0.0, -0.45, 0.22), q(0, -0.52, 0.26)], 0.050), ([q(0.085, -0.262, 0.17), q(0.10, -0.36, 0.20), q(0.085, -0.45, 0.15), q(0.11, -0.52, 0.18)], 0.046))): I.put('jaw', lock(f'beard{i}', p, r, ('#8a1a10', '#f07028', '#ffd890'), (5, 4), i), mir=i > 0)
    for i in range(4): a = 0.75 + i * 0.52; r = 0.30; I.put('spine', lock(f'mane{i}', [(math.sin(a) * r, 1.06 + math.cos(a) * r, 0.36 - 0.03 * i), (math.sin(a) * (r + 0.13), 1.05 + math.cos(a) * (r + 0.07), 0.20), (math.sin(a) * (r + 0.12), 0.98 + math.cos(a) * (r + 0.05), 0.02), (math.sin(a) * (r + 0.17), 1.02 + math.cos(a) * (r + 0.10), -0.14)], 0.085, ('#6a100a', '#d8421e', '#ffb45c'), (5, 5), 10 + i, up=(math.sin(a), math.cos(a), 0)), mir=True)
    # 项圈和铜铃
    I.put('spine', ring('collar', 0.305, 0.060, 0.055, lambda g: (lacquer('#1c5a8c', '#3fa0d0', None, seed=3)(g), g.mix(ss(0.10, 0.07, np.abs(g.u - 0.5)) * (np.abs((g.v * 24) % 1 - 0.5) < 0.2), GOLD, metal=1.0, rough=0.3, h=0.006)), n=16, k=5, sq=False), at=(0, 1.085, 0.520), R=aim((0, 0.62, 0.78), (0, 0, 1))); I.put('spine', X.bell((0, 0, 0), 0.085, name='bell', paint=X.pgold(pt=pat.scrollband(), w=0.12), tris=110), at=(0, 0.755, 0.735))
    # 脊上的丹砂晶
    for i, (z, h_, r, y) in enumerate(((0.10, 0.34, 0.075, 1.20), (-0.10, 0.50, 0.095, 1.14), (-0.32, 0.44, 0.088, 1.16), (-0.52, 0.30, 0.070, 1.17))): I.put('spine' if z > -0.2 else 'hip', crystal(f'cr{i}', h_, r, gem('#d01c14', '#ffd8a0', 0.8, i)), at=(0.02 * (-1) ** i, y - 0.05, z), R=aim((0.18 * (-1) ** i, 1, -0.42)))
    for i, (x, y, z, h_, r) in enumerate(((0.10, 1.13, 0.0, 0.24, 0.05), (0.12, 1.11, -0.42, 0.22, 0.05))): I.put('spine' if z > -0.2 else 'hip', crystal(f'cs{i}', h_, r, gem('#d01c14', '#ffd8a0', 0.8, i + 5)), at=(x, y - 0.03, z), R=aim((0.62, 1, -0.35)), mir=True)
    # 腿：前腿直，后腿弓，爪子抓地
    def lg(g): fr(g); y = g.L[:, 1]; [g.mix(ss(0.024, 0.020, np.abs(y - q2)), hx(GOLD) * (0.8 + 0.4 * g.n3(20, 5, 3)[:, None]), rough=0.3, metal=1.0, h=0.007) for q2 in (0.185,)]; g.mix(g.tile(pat.flame(), 0.30, dv=0.3) * ss(0.24, 0.28, y) * ss(0.62, 0.55, y), '#ffd27a', rough=0.45, h=0.003)
    def pw(g): fr(g); g.mix(ss(0.10, 0.04, g.L[:, 1]) * 0.75, g.ramp(g.n2(60, 14, 5), '#e0a468', '#ffe8c0')); g.mix(ss(0.018, 0.010, g.L[:, 1]), '#2a0c0a')
    up_, dn = knee(0.50, 0.07); I.put(dict(foL=up_, fkL=dn), limb('fleg', [(0.255, 0.95, 0.40), (0.275, 0.52, 0.40), (0.275, 0.05, 0.43)], (0.150, 0.108, 0.090), lg, lo=(9, 6), extra=[(ell((0.270, 0.52, 0.345), (0.07, 0.09, 0.06)), 0.04)]), mir=True)
    I.put(dict(baL=up_, bkL=dn), limb('bleg', [(0.215, 0.92, -0.48), (0.245, 0.55, -0.36), (0.260, 0.33, -0.56), (0.262, 0.05, -0.49)], (0.170, 0.115, 0.075, 0.080), lg, lo=(9, 8), k=0.04), mir=True)
    paw(I, 'fkL', 0.275, 0.44, 0.130, 0.170, 0.135, pw); paw(I, 'bkL', 0.262, -0.48, 0.122, 0.170, 0.130, pw, name='bpaw')
    # 尾巴：一团火
    I.put(dict(hip=lambda V: 1 - ss(-0.75, -0.88, V[:, 2]), hair=lambda V: ss(-0.75, -0.88, V[:, 2])), limb('tail', [(0, 1.08, -0.68), (0, 1.16, -0.90), (0, 1.36, -1.00), (0, 1.54, -0.96)], (0.070, 0.058, 0.055, 0.060), fr, lo=(6, 5), hi=(36, 70), up=(1, 0, 0)))
    for i, (dx, dz, h_, r) in enumerate(((0, 0.0, 0.52, 0.095), (0.12, -0.06, 0.40, 0.080), (0.07, 0.12, 0.36, 0.070), (0.05, -0.20, 0.34, 0.070))): I.put('hair', lock(f'flame{i}', [(dx * 0.3, 1.48, -0.96 + dz * 0.3), (dx * 1.3, 1.48 + h_ * 0.38, -0.98 + dz * 1.2), (dx * 0.9, 1.48 + h_ * 0.72, -0.94 + dz * 1.1), (dx * 1.6, 1.48 + h_, -1.02 + dz * 1.5)], r, ('#8a160c', '#f0601c', '#ffe090'), (5, 5), 20 + i), mir=dx > 0)
    return I


# —— 石砚龟：背着一方砚，墨池里映着夜光，池边是笔架山 ——
def inkstone(at):
    I = Beast('inkstone', at, dict(root=(0, 0, 0), hip=(0, 0.50, 0, 'root'), spine=(0, 0.55, 0, 'hip'), head=(0, 0.60, 0.72, 'spine'), hair=(0, 0.42, -0.86, 'hip'), foL=(0.52, 0.46, 0.50, 'spine'), foR=(-0.52, 0.46, 0.50, 'spine'), baL=(0.52, 0.46, -0.50, 'hip'), baR=(-0.52, 0.46, -0.50, 'hip')), 1.05, 1.75, skin=1, gait='turtle')
    st = stone('#75829c', '#272f42', moss=0.0, seed=5, rough=0.42, dirt=0.0, vein=0.5); rk = stone('#8a96ae', '#353e54', moss=0.7, seed=9, top=0.6)
    def sh(g):
        st(g); y = g.L[:, 1]; a = g.u * TAU; r = np.hypot(g.L[:, 0], g.L[:, 2] / 1.14); t = (g.v - 0.30) / 0.36; row = np.floor(np.clip(t, 0, 0.999) * 3); n = np.array([14, 11, 8])[row.astype(int)]; cu = ((g.u * n + 0.5 * (row % 2)) % 1 - 0.5) * 2; cv = ((np.clip(t, 0, 0.999) * 3) % 1 - 0.5) * 2; d = np.maximum(np.abs(cv), np.abs(cu) * 0.82 + 0.42 * np.abs(cv)); on = (t > 0) * (t < 1); rid = noise(np.stack([np.floor(g.u * n + 0.5 * (row % 2)) * 3.3, row * 7.7, np.full(g.n, 0.5)], 1), 1, 3); g.mul(1 + on * (0.55 * (rid - 0.45) - 0.45 * ss(0.72, 0.98, d))); g.h += on * 0.030 * ss(1.0, 0.45, d); [g.mix(on * ss(0.045, 0.02, np.abs(d - q)) * 0.7, '#c8b070', rough=0.35, metal=0.8, h=0.002) for q in (0.90,)]; [g.mix(on * ss(0.05, 0.02, np.abs(d - q)) * 0.35, '#c4d0e6', h=0.004) for q in (0.55, 0.30)]
        rim = (g.v < 0.295) * (g.v > 0.155); g.mix(rim * 1.0, '#39435c', rough=0.35); g.mix(rim * g.tile(pat.fret(), 0.105), '#d8b868', rough=0.32, metal=0.9, h=0.004); lp_ = (g.v > 0.665) * (g.v < 0.80); g.mix(lp_ * 1.0, g.ramp(g.n3(6, 3, 3), '#222a3c', '#5a6884'), rough=0.22); g.mix(lp_ * g.tile(pat.cloud(), 0.24, dv=0.2), '#d8b868', rough=0.3, metal=0.9, h=0.004)
    I.put('spine', turn('shell', [(0.30, 0.30), (0.66, 0.315), (0.80, 0.375), (0.845, 0.445), (0.80, 0.515), (0.700, 0.640), (0.560, 0.765), (0.440, 0.840), (0.425, 0.880), (0.375, 0.892), (0.335, 0.868), (0.320, 0.815)], lambda g: sh(g), n=20, r=0.018, dv=0.014, hn=6), R=np.diag([1.0, 1.0, 1.14]))
    def ink(g): r = np.hypot(g.L[:, 0], g.L[:, 2] / 1.14) / 0.34; a = np.arctan2(g.L[:, 0], g.L[:, 2]); g.fill('#060a18', 0.05); s = 0.5 + 0.5 * np.cos(a * 2 - r * 9 + 3.0 * g.n3(5, 3, 3)); m = ss(0.55, 0.98, s) * ss(1.0, 0.6, r); g.mix(m, g.ramp(np.clip(1 - r, 0, 1), '#3a58e0', '#a8e0ff'), emit=0.95); g.mix((cells(g.P, 22, 3)[:, 0] < 0.10) * 1.0, '#e8f4ff', emit=1.0); g.aok = 0.2
    I.put('spine', turn('ink', [(0.345, 0.830), (0.18, 0.832), (0.002, 0.830)], ink, n=14, r=0.001, dv=0.012, cls=4, dens=1.1), R=np.diag([1.0, 1.0, 1.14]))
    # 笔架山
    m = Blob()
    for x, z, h_, r in ((0, -0.30, 0.52, 0.150), (0.185, -0.25, 0.34, 0.120), (-0.190, -0.26, 0.40, 0.125), (0.305, -0.17, 0.20, 0.090), (-0.310, -0.17, 0.18, 0.090)): m.add(cap((x, 0.82, z), (x * 1.05, 0.86 + h_, z - 0.03), r, 0.022), 0.035)
    def mt(g): rk(g); y = g.L[:, 1]; r = np.abs(np.sin(g.L[:, 0] * 34 + 3 * g.n3(7, 3, 3))); g.mul(0.78 + 0.35 * r); g.h += 0.016 * r; g.mix(ss(1.06, 1.24, y + 0.10 * (g.n3(9, 5, 3) - 0.5)) * 0.92, '#eef4fc', rough=0.6); g.mix(ss(0.97, 0.90, y) * 0.55, '#3f5a3a', rough=0.9)
    I.put('spine', loft('hill', m, [(-0.42, 0.90, -0.150), (-0.19, 0.93, -0.255), (0, 0.95, -0.300), (0.19, 0.93, -0.255), (0.42, 0.90, -0.150)], mt, hi=(110, 160), lo=(9, 16), up=(0, 1, 0), ease=0.15)); I.put('spine', rod('stick', [(0.40, 0.93, 0.22), (0.62, 0.80, 0.06)], 0.040, lambda g: (g.fill('#14161e', 0.25), g.mix(ss(0.30, 0.31, g.v) * ss(0.72, 0.71, g.v) * g.tile(pat.vine(), 0.10), GOLD, metal=1, rough=0.3)), k=4, hk=16, n=1))
    # 腹甲、头、腿、绿毛尾
    sk = lambda c=('#2f3a2a', '#6f8458', '#b8c890'): (lambda g: (g.fill(g.ramp(np.clip(0.25 + 0.8 * g.n3(7, 3, 4), 0, 1), *c), 0.62), (lambda e: (g.mul(0.66 + 0.45 * ss(0.05, 0.35, e[:, 1] - e[:, 0])), setattr(g, 'h', g.h + 0.007 * ss(0.05, 0.30, e[:, 1] - e[:, 0]))))(cells(g.P, 24, 5)), g.mix(ss(-0.3, -0.8, g.N[:, 1]) * 0.7, '#d8d0a0')))
    s0 = sk(); I.put('spine', turn('belly', [(0.002, 0.235), (0.42, 0.245), (0.66, 0.320)], lambda g: (A.leather(g, '#c8b478', 3, sc=40), g.mul(0.8)), n=14, r=0.01, dens=0.5), R=np.diag([1.0, 1.0, 1.14]))
    hb = Blob().add(cap((0, 0.50, 0.60), (0, 0.64, 0.98), 0.165, 0.135)).add(ell((0, 0.735, 1.120), (0.172, 0.150, 0.190)), 0.08).add(ell((0, 0.700, 1.285), (0.105, 0.082, 0.100)), 0.05).add(ell((0, 0.740, 1.350), (0.050, 0.036, 0.040)), 0.03).both(ell((0.115, 0.815, 1.160), (0.066, 0.050, 0.078)), 0.03).both(ell((0.128, 0.780, 1.205), (0.036, 0.034, 0.038)), 0.01, cut=True).cut(ell((0, 0.660, 1.33), (0.135, 0.010, 0.13)), 0.006)
    def hd(g): s0(g); s = sym2(g); e = np.linalg.norm((s - [0.125, 0.780, 1.200]) / [0.055, 0.050, 0.055], axis=1); g.mix(ss(1.0, 0.8, e), '#12180e', rough=0.4); mm = ss(0.012, 0.004, np.abs(g.L[:, 1] - 0.660)) * ss(1.16, 1.22, g.L[:, 2]); g.mix(mm, '#1a1410'); g.mix(ss(1.0, 0.7, nearS(g, (0.030, 0.755, 1.385), (0.012, 0.010, 0.02))), '#12100c'); bk = ss(1.29, 1.33, g.L[:, 2]) * ss(0.80, 0.74, g.L[:, 1]); g.mix(bk * 0.7, '#4a5034', rough=0.3); w = np.abs(np.sin(g.L[:, 2] * 46 + 2 * g.n3(8, 3, 2))); m_ = ss(1.02, 0.92, g.L[:, 2]); g.mul(1 - 0.35 * m_ * ss(0.4, 0.0, w)); g.h += 0.008 * m_ * w
    hw = lambda V: ss(0.66, 0.92, V[:, 2]); I.put(dict(head=hw, spine=lambda V: 1 - hw(V)), loft('head', hb, [(0, 0.48, 0.50), (0, 0.60, 0.86), (0, 0.725, 1.12), (0, 0.715, 1.42)], hd, hi=(90, 130), lo=(11, 11), ease=0.3, dens=1.1)); eye(I, 'head', (0.128, 0.785, 1.203), 0.037, (0.75, 0.25, 0.6), eyeball('#ffe070', '#c08a20', 0.35), n=7)
    for i, (p, r) in enumerate((([(0.0, 0.625, 1.27), (0, 0.52, 1.31), (0, 0.42, 1.27), (0, 0.34, 1.30)], 0.030), ([(0.055, 0.63, 1.24), (0.075, 0.53, 1.27), (0.065, 0.44, 1.22), (0.09, 0.37, 1.25)], 0.026))): I.put('head', lock(f'beard{i}', p, r, ('#8a9478', '#d8dcc0', '#ffffff'), (4, 4), i), mir=i > 0)
    I.put('head', lock('brow', [(0.10, 0.850, 1.21), (0.18, 0.870, 1.20), (0.27, 0.80, 1.15), (0.32, 0.70, 1.13)], 0.022, ('#a8b090', '#e8ecd8', '#ffffff'), (4, 4), 7, up=(0, 1, 0)), mir=True)
    def lg(g): s0(g); y = g.L[:, 1]; n = g.n3(20, 5, 3); g.mix(ss(0.018, 0.013, np.abs(y - 0.165)), hx('#c89a4c') * (0.8 + 0.4 * n[:, None]), rough=0.3, metal=1.0, h=0.007)
    for nm, x, z in (('foL', 0.60, 0.56), ('baL', 0.58, -0.58)): sg = 1 if z > 0 else -1; I.put(nm, limb('leg' + nm, [(x - 0.15, 0.50, z - 0.12 * sg), (x + 0.02, 0.32, z), (x + 0.03, 0.05, z + 0.01)], (0.180, 0.158, 0.130), lg, lo=(9, 5), hi=(60, 70), up=(0, 0, 1)), mir=True); paw(I, nm, x + 0.03, z + 0.01, 0.165, 0.175, 0.140, s0, claw=0.075, cw=('#6a5a3c', '#f4ecd0'), name='paw' + nm)
    I.put(dict(hip=lambda V: 1 - ss(-0.84, -0.96, V[:, 2]), hair=lambda V: ss(-0.84, -0.96, V[:, 2])), limb('tail', [(0, 0.42, -0.74), (0, 0.38, -0.98), (0, 0.30, -1.16)], (0.080, 0.050, 0.020), s0, lo=(6, 4), hi=(30, 40), up=(0, 1, 0)))
    for i, (x, r) in enumerate(((0.0, 0.050), (0.055, 0.046), (0.105, 0.036))): I.put('hair', lock(f'moss{i}', [(x * 0.4, 0.40, -0.92), (x, 0.40, -1.10), (x * 1.5, 0.27, -1.24 + 0.03 * i), (x * 2.0, 0.15, -1.30 + 0.05 * i)], r, ('#2a4a1c', '#6a9a34', '#c0dc78'), (4, 4), 30 + i, up=(0, 1, 0)), mir=i > 0)
    return I


# —— 竹节虫：竹竿做身、竹叶做翅，两把刀臂 ——
def cane(c=('#2f6a1c', '#7cb83c', '#d8ee98'), n=6, seed=0, node=0.0, rough=0.22):
    """竹节：节上一圈白粉，节间由深到浅，有细竖纹"""
    def f(g):
        t = (g.v * n + 0.02) % 1; k = g.n3(9, seed, 4); a = 0.5 + 0.5 * np.cos(g.u * TAU * 16 + 3 * k); g.fill(g.ramp(np.clip(0.20 + 0.45 * t + 0.6 * (k - 0.45) + 0.10 * a, 0, 1), *c), rough); g.mul(0.86 + 0.18 * a); d = np.minimum(t, 1 - t); g.mix(ss(0.10, 0.05, d) * 0.9, '#eef4cc', rough=0.6, h=0.006); g.mix(ss(0.030, 0.014, d), '#3a4a1c', h=-0.006); g.mix(ss(0.55, 0.75, g.n3(5, seed + 5, 3)) * 0.35, '#c8a040'); g.wear = 0.5
    return f

def bamboo(at):
    I = Beast('bamboo', at, dict(root=(0, 0, 0), hip=(0, 0.82, 0, 'root'), spine=(0, 0.86, 0.10, 'hip'), head=(0, 1.42, 0.46, 'spine'), hair=(0, 0.98, -0.10, 'spine'), armL=(0.13, 1.26, 0.42, 'spine'), armR=(-0.13, 1.26, 0.42, 'spine'), foreL=(0.36, 1.38, 0.72, 'armL'), foreR=(-0.36, 1.38, 0.72, 'armR'), foL=(0.12, 0.88, 0.16, 'spine'), foR=(-0.12, 0.88, 0.16, 'spine'), baL=(0.12, 0.84, -0.16, 'hip'), baR=(-0.12, 0.84, -0.16, 'hip')), 1.1, 1.85, skin=1, gait='bug')
    bd = cane(n=7, seed=1); b = Blob().add(cap((0, 0.74, -1.02), (0, 0.80, -0.46), 0.050, 0.165)).add(cap((0, 0.80, -0.46), (0, 0.88, -0.02), 0.165, 0.110), 0.05).add(cap((0, 0.88, -0.02), (0, 1.05, 0.28), 0.105, 0.080), 0.03).add(cap((0, 1.05, 0.28), (0, 1.36, 0.42), 0.085, 0.078), 0.03)
    I.put(dict(spine=lambda V: ss(-0.25, 0.10, V[:, 2]), hip=lambda V: 1 - ss(-0.25, 0.10, V[:, 2])), loft('body', b, [(0, 0.73, -1.08), (0, 0.80, -0.46), (0, 0.88, 0.0), (0, 1.06, 0.28), (0, 1.42, 0.44)], bd, hi=(70, 220), lo=(9, 15), ease=0.2, off=lambda u, v: 0.013 * np.exp(-(((v * 7 + 0.02) % 1 - 0.0) / 0.05) ** 2) + 0.013 * np.exp(-(((v * 7 + 0.02) % 1 - 1.0) / 0.05) ** 2)))
    H = v(0, 1.50, 0.50); h = Blob().add(ell(H, (0.150, 0.105, 0.125))).both(ell(H + v(0.115, 0.035, 0.015), (0.085, 0.080, 0.095)), 0.04).add(cap(H + v(0, -0.03, 0.05), H + v(0, -0.150, 0.150), 0.085, 0.040), 0.04).both(ell(H + v(0.040, -0.175, 0.165), (0.022, 0.050, 0.026)), 0.015)
    def hd(g): cane(('#3a7a20', '#8cc844', '#e0f4a0'), 2.0, 3)(g); L = g.L - H; g.mix(ss(0.030, 0.012, np.abs(L[:, 0])) * ss(0.02, 0.06, L[:, 1]) * 0.8, '#e8c848'); g.mix(ss(-0.13, -0.17, L[:, 1]), '#5a3a14'); g.mix(ss(0.010, 0.005, np.abs(np.abs(L[:, 0]) - 0.055 - 0.4 * np.maximum(0, L[:, 1]))) * (L[:, 2] > 0.02), '#2c5a18', h=-0.004)
    I.put('head', loft('head', h, [H + v(0, 0.03, -0.13), H + v(0, 0.0, 0.0), H + v(0, -0.12, 0.13), H + v(0, -0.23, 0.18)], hd, hi=(90, 90), lo=(12, 8), dens=1.2, up=(0, 1, 0.4)))
    ce = gem('#ff5a18', '#ffe070', 0.95, 5)
    def ey(g): ce(g); c = cells(g.P, 62, 2); g.mul(0.62 + 0.55 * ss(0.02, 0.25, c[:, 1] - c[:, 0])); g.h += 0.003 * ss(0.02, 0.25, c[:, 1] - c[:, 0])
    I.put('head', turn('eye', sph(0.082, 1.15, 7), ey, n=9, r=0.002, dv=0.008, cls=4, dens=1.2), at=H + v(0.128, 0.040, 0.022), R=np.diag([1.0, 1.0, 1.15]) @ aim((0.86, 0.36, 0.42), (0, 1, 0)), mir=True)
    I.put('head', rod('feel', [H + v(0.045, 0.09, 0.06), H + v(0.13, 0.32, 0.20), H + v(0.28, 0.46, 0.16), H + v(0.44, 0.42, -0.02)], lambda t: 0.013 * (1 - 0.75 * np.asarray(t)), cane(n=9, seed=4), k=4, n=6, dens=0.7), mir=True)
    # 刀臂：竹节上臂，竹叶形的长刀
    S, E, W = v(0.13, 1.25, 0.42), v(0.36, 1.40, 0.70), v(0.35, 0.98, 0.86); I.put('armL', limb('arm', [S, E], (0.050, 0.062), cane(n=2, seed=6), lo=(6, 3), hi=(40, 60), up=(0, 1, 0)), mir=True)
    def lf(g): x = np.abs(g.u - 0.5) * 2; n = g.n2(260, 8, 3, 3); g.fill(g.ramp(np.clip(0.15 + 0.55 * g.v + 0.4 * (n - 0.5), 0, 1), '#3f7a24', '#a0d458', '#f0fcc8'), 0.24); g.mul(0.82 + 0.3 * n)
    def sc(g): A.metal(g, '#a8d8a0', seed=3, rough=0.22, brush=0.1); x = np.abs(((g.u) * 4) % 2 - 1); n = g.n2(200, 10, 3, 3); g.mix(0.75, g.ramp(np.clip(0.2 + 0.6 * n + 0.3 * g.v, 0, 1), '#2f7a34', '#8cd878'), metal=0.35, rough=0.25); g.mix(ss(0.34, 0.05, x), '#f4ffe8', rough=0.14, metal=0.9); t = np.abs((g.v * 15) % 1 - 0.5); g.mix(ss(0.80, 0.9, x) * (t < 0.25), '#d8e878', h=0.003)
    I.put('foreL', blade('scythe', [E + v(0, 0.05, -0.02), E + v(0.03, -0.12, 0.20), W + v(0.02, 0.04, 0.10), W + v(-0.02, -0.24, 0.06), W + v(-0.06, -0.40, -0.06)], lambda t: 0.040 + 0.062 * np.sin(np.clip(np.asarray(t) * 0.92 + 0.04, 0, 1) * PI) ** 0.8 - 0.038 * np.asarray(t) ** 2.2, sc, th=0.22, up=(1, 0, 0), n=8, dens=1.1), mir=True); I.put('foreL', turn('joint', sph(0.070, 1.0, 6), cane(n=2, seed=8), n=7, r=0.002), at=E - v(0, 0.07, 0), mir=True)
    for i in range(3): t = 0.26 + 0.17 * i; q = E * (1 - t) ** 2 + (E + v(0.03, -0.12, 0.34)) * 2 * t * (1 - t) + W * t * t; I.put('foreL', turn(f'barb{i}', [(0.018, 0.0), (0.001, 0.085)], lambda g: g.fill('#f0f4c0', 0.3), n=3, r=0.001, dens=0.5), at=q - v(0, 0.03, 0.02), R=aim((0, -0.75, -0.65)), mir=True)
    # 四条竹腿
    for nm, x, z, fx, fz in (('foL', 0.10, 0.16, 0.56, 0.52), ('baL', 0.10, -0.18, 0.58, -0.52)): K0, F0 = v(0.42, 1.04, z + (fz - z) * 0.55), v(fx, 0.03, fz); I.put(nm, limb('th' + nm, [(x, 0.84, z), K0], (0.050, 0.036), cane(n=3, seed=9), lo=(5, 3), hi=(30, 60), up=(0, 1, 0)), mir=True); I.put(nm, limb('sh' + nm, [K0, (K0[0] + 0.10, 0.45, K0[2] + (F0[2] - K0[2]) * 0.6), F0], (0.034, 0.028, 0.013), cane(n=4, seed=10), lo=(5, 4), hi=(30, 80), up=(1, 0, 0)), mir=True)
    # 竹叶翅
    def wg(u, w): L = 1.02; x = (u - 0.5) * 2; ww = 0.150 * np.sin(np.clip(w * 0.92 + 0.07, 0, 1) * PI) ** 0.75; return np.stack([0.07 + 0.30 * w + x * ww * 0.86, 1.05 + 0.20 * np.sin(w * 2.5) - 0.12 * w * w + 0.045 * (1 - np.abs(x)), 0.10 - L * w + x * ww * 0.45], 1)
    def wp(g): x = np.abs(g.u - 0.5) * 2; vn = 0.5 + 0.5 * np.cos(g.u * TAU * 11); g.fill(g.ramp(np.clip(0.15 + 0.55 * g.v + 0.25 * vn * 0.6 + 0.3 * (g.n3(6, 3, 3) - 0.5), 0, 1), '#3f8a28', '#9ad850', '#f4ffc0'), 0.36); g.h += 0.002 * vn; g.mix(ss(0.05, 0.02, x), '#f4f8c8', h=0.004); g.mix(ss(0.90, 0.98, x) * 0.7, '#e0c050')
    w1 = sheet('wing', wg, (0.26, 1.06), wp, hi=(30, 60), lo=(2, 6), cls=0); I.put('hair', w1, mir=True); w2 = sheet('wing2', lambda u, w: wg(u, w) * [1.75, 1, 0.86] + [0.02, -0.055, 0.0], (0.24, 0.94), wp, hi=(30, 60), lo=(2, 5), cls=0); I.put('hair', w2, mir=True)
    return I


# —— 铜铃鹿：梅花斑，青铜枝角上挂着铃 ——
def deer(at):
    I = Beast('deer', at, dict(root=(0, 0, 0), hip=(0, 1.00, -0.10, 'root'), spine=(0, 1.05, 0.05, 'hip'), head=(0, 1.68, 0.70, 'spine'), hair=(0, 1.12, -0.62, 'hip'), foL=(0.13, 0.95, 0.40, 'spine'), foR=(-0.13, 0.95, 0.40, 'spine'), fkL=(0.14, 0.52, 0.40, 'foL'), fkR=(-0.14, 0.52, 0.40, 'foR'), baL=(0.13, 0.98, -0.42, 'hip'), baR=(-0.13, 0.98, -0.42, 'hip'), bkL=(0.15, 0.56, -0.50, 'baL'), bkR=(-0.15, 0.56, -0.50, 'baR')), 1.05, 2.45, skin=1, gait='quad')
    fr = fur('#7a4418', '#c8853c', '#f0c078', 11)
    b = Blob().add(ell((0, 1.06, 0.30), (0.215, 0.265, 0.27))).add(ell((0, 1.05, -0.08), (0.190, 0.195, 0.36)), 0.10).add(ell((0, 1.09, -0.44), (0.205, 0.225, 0.23)), 0.10).both(ell((0.130, 1.00, 0.36), (0.095, 0.200, 0.140)), 0.04).both(ell((0.130, 0.98, -0.46), (0.095, 0.210, 0.170)), 0.04).add(cap((0, 1.16, 0.42), (0, 1.62, 0.66), 0.165, 0.088), 0.09).add(ell((0, 1.10, 0.52), (0.105, 0.17, 0.09)), 0.05)
    def bd(g):
        fr(g); L = g.L; y = L[:, 1]; under = np.maximum(ss(-0.35, -0.8, g.N[:, 1]), ss(0.075, 0.03, np.abs(L[:, 0])) * ss(0.45, 0.6, L[:, 2])); g.mix(under, g.ramp(g.n2(60, 9, 3), '#e8cc98', '#fff6e0')); c = cells(L * [1, 1.0, 1.0], 8.2, 7); sp = ss(0.28, 0.20, c[:, 0]) * ss(1.0, 1.08, y) * ss(0.56, 0.50, L[:, 2]) * (1 - under); g.mix(sp, '#fff4dc'); g.mix(ss(0.035, 0.015, np.abs(L[:, 0])) * ss(1.1, 1.2, y) * 0.75, '#5a2c0e')
        # 鞍毯：织锦，镶金边，垂到两肋
        a = np.arctan2(np.abs(L[:, 0]), L[:, 1] - 1.05); e = np.minimum((0.30 - np.abs(L[:, 2] + 0.05)) / 0.30, (1.62 - a) / 1.0); m = ss(0.0, 0.02, e) * (L[:, 2] < 0.40); q = robe('#0f5a5c', '#2f9c98', seed=5); over(g, m, lambda g: (q(g), g.mix(g.tile(pat.peony(), 0.26) * 0.9, '#f4d890', rough=0.4, metal=0.5, h=0.002), setattr(g, 'h', g.h + 0.016), g.mix(ss(0.13, 0.115, e), '#a82c20', rough=0.6), g.mix(ss(0.13, 0.115, e) * g.tile(pat.fret(), 0.055), GOLD, rough=0.35, metal=1.0, h=0.002), g.mix(ss(0.022, 0.012, np.abs(e - 0.13)) + ss(0.035, 0.02, e), GOLD, rough=0.3, metal=1.0, h=0.004)))
        nb = (L[:, 1] - 1.30) * 0.50 + (L[:, 2] - 0.52) * -0.86; g.mix(ss(0.034, 0.029, np.abs(nb)) * (L[:, 2] > 0.36) * (y > 1.1), '#a82c20', rough=0.5, h=0.012); g.mix(ss(0.008, 0.004, np.abs(np.abs(nb) - 0.030)) * (L[:, 2] > 0.36) * (y > 1.1), GOLD, rough=0.3, metal=1.0, h=0.014)
    I.put(dict(spine=lambda V: ss(-0.40, 0.05, V[:, 2]) * (1 - ss(1.38, 1.66, V[:, 1])), hip=lambda V: 1 - ss(-0.40, 0.05, V[:, 2]), head=lambda V: ss(1.38, 1.66, V[:, 1])), loft('body', b, [(0, 1.10, -0.68), (0, 1.07, -0.40), (0, 1.06, 0.0), (0, 1.14, 0.30), (0, 1.38, 0.52), (0, 1.72, 0.70)], bd, hi=(110, 190), lo=(12, 13), ease=0.3))
    H = v(0, 1.735, 0.725); h = Blob().add(ell(H, (0.108, 0.112, 0.130))).add(cap(H + v(0, -0.02, 0.08), H + v(0, -0.10, 0.31), 0.078, 0.046), 0.05).add(ell(H + v(0, -0.095, 0.335), (0.050, 0.040, 0.034)), 0.02).both(ell(H + v(0.070, 0.028, 0.080), (0.040, 0.032, 0.046)), 0.02).both(ell(H + v(0.095, 0.010, 0.095), (0.022, 0.024, 0.030)), 0.008, cut=True)
    def hd(g): fr(g); L = g.L - H; g.mix(ss(-0.02, -0.07, L[:, 1] + 0.30 * L[:, 2]) * 0.9, '#fbe8c4'); g.mix(ss(0.028, 0.012, np.abs(L[:, 0])) * ss(-0.02, 0.06, L[:, 1] + 0.3 * L[:, 2]) * 0.6, '#5a2c0e'); g.mix(ss(0.315, 0.335, L[:, 2] - 0.2 * (L[:, 1] + 0.09)), '#26140e', rough=0.2); s = sym2(g) - H; g.mix(ss(1.0, 0.8, np.linalg.norm((s - [0.090, 0.010, 0.095]) / [0.04, 0.036, 0.048], axis=1)), '#2a1408'); g.mix(ss(1.2, 1.0, np.linalg.norm((s - [0.085, 0.045, 0.098]) / [0.045, 0.014, 0.05], axis=1)) * 0.7, '#fff4dc'); d = np.hypot(L[:, 0] / 0.030, (L[:, 1] - 0.062) / 0.045); g.mix(ss(1.0, 0.85, d) * (L[:, 2] > 0.02), '#ffe8a0', emit=0.9, h=0.003)
    I.put('head', loft('head', h, [H + v(0, -0.02, -0.13), H + v(0, 0.0, 0.0), H + v(0, -0.06, 0.18), H + v(0, -0.10, 0.38)], hd, hi=(90, 100), lo=(10, 9), dens=1.25)); eye(I, 'head', H + v(0.103, 0.012, 0.098), 0.029, (0.85, 0.15, 0.5), eyeball('#6ad8c0', '#1c6a5c', 0.8, 0.7), n=6)
    def ear(u, w): x = (u - 0.5) * 2; ww = 0.058 * np.sin(np.clip(w * 0.90 + 0.10, 0, 1) * PI) ** 0.7; return H + np.stack([0.085 + 0.235 * w, 0.055 + 0.075 * w + x * ww * 0.6, -0.03 - 0.06 * w + x * x * 0.03 + 0 * x], 1) + np.stack([0 * w, x * ww * 0.5, -np.abs(x) * ww * 0.4], 1)
    I.put('head', sheet('ear', ear, (0.10, 0.26), lambda g: (fr(g), g.mix(ss(0.9, 0.3, np.abs(g.u - 0.5) * 2) * 0.7, '#f4c8a0')), hi=(20, 30), lo=(2, 3), cls=0), mir=True)
    # 青铜枝角和铃
    bz = bronze('#d8a848', pat.scales(), 0.09, green=0.95, seed=6); tr = [[(0.050, 0.105, -0.03), (0.150, 0.300, -0.13), (0.330, 0.480, -0.10), (0.400, 0.720, 0.03), (0.330, 0.930, 0.08)], [(0.125, 0.250, -0.11), (0.120, 0.400, 0.05), (0.170, 0.520, 0.14)], [(0.300, 0.440, -0.11), (0.470, 0.560, -0.13), (0.600, 0.720, -0.06)], [(0.395, 0.660, 0.0), (0.280, 0.780, -0.08), (0.230, 0.920, -0.10)], [(0.365, 0.540, -0.07), (0.350, 0.640, -0.24), (0.390, 0.790, -0.30)]]
    for i, P in enumerate(tr): I.put('head', rod(f'horn{i}', [H + v(*p) for p in P], (lambda r0: lambda t: r0 * (1 - 0.88 * np.asarray(t) ** 1.2))(0.038 if not i else 0.024), bz, k=5, n=7 if not i else 3, hk=20, dens=1.0), mir=True)
    bl = X.pgold(pt=pat.scrollband(), w=0.09); [(I.put('head', X.chime((0, 0, 0), 0.050, 0.085, name=f'ch{i}', paint=bl, tris=66), at=H + v(x, y - 0.13, z), mir=True), I.put('head', rod(f'cd{i}', [H + v(x, y, z), H + v(x, y - 0.05, z)], 0.005, lambda g: g.fill('#b82c20', 0.6), k=3, n=1), mir=True)) for i, (x, y, z) in enumerate(((0.585, 0.700, -0.065), (0.172, 0.505, 0.138)))]; I.put('spine', X.chime((0, 0, 0), 0.105, 0.165, name='bigbell', paint=bl, tris=110), at=(0, 1.035, 0.660)); I.put('spine', rod('loop', [(0, 1.19, 0.625), (0, 1.235, 0.640)], 0.016, gold(), k=4, n=1))
    # 腿：细长，铜蹄
    def lg(g): fr(g); y = g.L[:, 1]; g.mix(ss(0.62, 0.40, y) * 0.35, '#5a2c0e'); [g.mix(ss(0.016, 0.012, np.abs(y - q2)), GOLD, rough=0.3, metal=1.0, h=0.006) for q2 in (0.225, 0.27)]; g.mix(ss(0.115, 0.105, y), g.ramp(g.n3(16, 4, 3), '#3f7a68', '#c89840'), rough=0.35, metal=1.0, h=0.003); g.mix(ss(0.010, 0.005, np.abs(np.abs(g.L[:, 0]) - 0.145)) * ss(0.10, 0.09, y) * (g.N[:, 2] > 0), '#1c2a24', h=-0.006)
    up_, dn = knee(0.52, 0.06); I.put(dict(foL=up_, fkL=dn), limb('fleg', [(0.130, 1.00, 0.38), (0.142, 0.54, 0.40), (0.145, 0.18, 0.395), (0.146, 0.0, 0.435)], (0.092, 0.050, 0.032, 0.056), lg, lo=(7, 9), k=0.02, ends=(True, False), extra=[(ell((0.142, 0.52, 0.405), (0.050, 0.060, 0.050)), 0.02)]), mir=True); I.put(dict(baL=up_, bkL=dn), limb('bleg', [(0.130, 1.00, -0.44), (0.145, 0.66, -0.38), (0.150, 0.50, -0.56), (0.150, 0.18, -0.50), (0.151, 0.0, -0.455)], (0.120, 0.062, 0.040, 0.032, 0.054), lg, lo=(7, 10), k=0.02, ends=(True, False)), mir=True)
    I.put('hair', lock('tail', [(0, 1.20, -0.62), (0, 1.27, -0.76), (0, 1.18, -0.88), (0, 1.06, -0.90)], 0.062, ('#7a4418', '#f0c890', '#ffffff'), (5, 4), 3)); return I


# —— 陶哨蛐：上了釉的陶蟋蟀，翅膀薄得透光 ——
def cricket(at):
    I = Beast('cricket', at, dict(root=(0, 0, 0), hip=(0, 0.50, -0.10, 'root'), spine=(0, 0.55, 0.05, 'hip'), head=(0, 0.66, 0.50, 'spine'), hair=(0, 0.80, 0.18, 'spine'), foL=(0.22, 0.46, 0.34, 'spine'), foR=(-0.22, 0.46, 0.34, 'spine'), armL=(0.24, 0.46, 0.08, 'spine'), armR=(-0.24, 0.46, 0.08, 'spine'), baL=(0.26, 0.52, -0.14, 'hip'), baR=(-0.26, 0.52, -0.14, 'hip')), 1.12, 1.55, skin=1, gait='bug')
    gz = lambda seed, c=('#3a1408', '#a84a20', '#f0a058'): (lambda g: (g.fill(g.ramp(np.clip(0.25 + 0.80 * g.n3(5, seed, 4), 0, 1), *c), 0.16), g.mul(0.90 + 0.18 * g.n3(38, seed + 1, 3)), setattr(g, 'wear', 0.6)))
    b1 = gz(1); bb = Blob().add(cap((0, 0.50, -0.84), (0, 0.54, -0.36), 0.095, 0.245)).add(cap((0, 0.54, -0.36), (0, 0.60, 0.12), 0.245, 0.255), 0.05).add(ell((0, 0.66, 0.26), (0.285, 0.255, 0.215)), 0.04)
    def bd(g):
        b1(g); z = g.L[:, 2]; y = g.L[:, 1]; t = (z * 6.4) % 1; ab = ss(0.06, 0.02, z); g.mul(1 - ab * 0.55 * ss(0.16, 0.0, np.minimum(t, 1 - t))); g.h += ab * 0.020 * np.sin(t * PI) ** 0.6; m = ss(0.04, 0.0, 0.52 + 0.05 * np.sin(z * 21) - y); c = ('#0f5a58', '#2fb0a0', '#b8fff0'); over(g, m * ab, lambda g: gz(4, c)(g)); th = ss(0.05, 0.08, z); g.mix(th * g.tile(pat.cloud(), 0.26) * ss(0.55, 0.62, y), '#ffe0a0', rough=0.25, h=0.004); g.mix(ss(0.022, 0.015, np.abs(z - 0.065)) + ss(0.020, 0.014, np.abs(z - 0.440)), GOLD, rough=0.3, metal=1.0, h=0.006); h = np.linalg.norm((sym2(g) - [0.265, 0.70, 0.255]) / 0.040, axis=1); g.mix(ss(1.6, 1.4, h), GOLD, rough=0.3, metal=1.0, h=0.004); g.mix(ss(1.0, 0.9, h), '#120604', h=-0.012); g.mix(ss(-0.4, -0.8, g.N[:, 1]) * 0.8, '#e0b47c')
    I.put(dict(spine=lambda V: ss(-0.20, 0.10, V[:, 2]), hip=lambda V: 1 - ss(-0.20, 0.10, V[:, 2])), loft('body', bb, [(0, 0.49, -0.92), (0, 0.54, -0.36), (0, 0.60, 0.10), (0, 0.67, 0.48)], bd, hi=(100, 170), lo=(12, 11), ease=0.35))
    H = v(0, 0.70, 0.55); h = Blob().add(ell(H, (0.215, 0.215, 0.170))).add(ell(H + v(0, -0.15, 0.09), (0.120, 0.100, 0.085)), 0.04).both(ell(H + v(0.060, -0.235, 0.120), (0.034, 0.062, 0.034)), 0.015)
    def hd(g): gz(3)(g); L = g.L - H; a = np.abs(L[:, 0]); g.mix(ss(0.018, 0.010, np.abs(np.hypot(a, L[:, 1] - 0.02) - 0.13)) * (L[:, 1] > 0.03) * (L[:, 2] > 0), '#ffd890', h=0.004); g.mix(ss(0.020, 0.012, np.abs(a - 0.04 - 0.3 * np.maximum(0, -L[:, 1]))) * (L[:, 1] < 0.0) * (L[:, 1] > -0.14) * (L[:, 2] > 0.03), '#2a0e06', h=-0.006); g.mix(ss(-0.21, -0.26, L[:, 1]), '#2a0e06')
    I.put('head', loft('head', h, [H + v(0, 0.02, -0.16), H + v(0, 0.0, 0.0), H + v(0, -0.13, 0.13), H + v(0, -0.27, 0.15)], hd, hi=(90, 90), lo=(12, 8), dens=1.2, up=(0, 1, 0.5))); ce = gem('#18a088', '#c8fff0', 0.95, 5)
    def ey(g): ce(g); c = cells(g.P, 62, 2); g.mul(0.62 + 0.55 * ss(0.02, 0.25, c[:, 1] - c[:, 0]))
    I.put('head', turn('eye', sph(0.072, 1.15, 7), ey, n=8, r=0.002, dv=0.008, cls=4, dens=1.2), at=H + v(0.150, 0.045, 0.080), R=aim((0.72, 0.35, 0.60), (0, 1, 0)), mir=True); I.put('head', rod('feel', [H + v(0.06, 0.13, 0.13), H + v(0.16, 0.42, 0.34), H + v(0.34, 0.62, 0.30), H + v(0.58, 0.58, 0.02), H + v(0.74, 0.44, -0.34)], lambda t: 0.013 * (1 - 0.8 * np.asarray(t)), gz(6), k=4, n=8, dens=0.6), mir=True)
    # 翅：叠在背上，叶脉透光
    def wg(u, w): x = u; r = 0.30 * np.sin(np.clip(w * 0.80 + 0.20, 0, 1) * PI) ** 0.5; return np.stack([0.012 + x * r * (1 + 0.10 * w), 0.885 - 0.060 * w - 0.16 * x ** 2.2 - 0.05 * w * w, 0.20 - 1.18 * w + 0.03 * np.sin(x * 3)], 1)
    def wp(g): c = cells(np.stack([g.mu * 1.6, g.mv, 0 * g.mu], 1), 15, 3); e = ss(0.10, 0.02, c[:, 1] - c[:, 0]); g.fill(g.ramp(np.clip(0.25 + 0.5 * g.v + 0.4 * (g.n3(5, 3, 3) - 0.5), 0, 1), '#1c8478', '#6ae0c8', '#e8fff4'), 0.25); g.mix(e, '#0f4a44', h=0.003); g.mix(ss(0.05, 0.02, g.u) + ss(0.94, 0.98, g.u), GOLD, metal=1.0, rough=0.3, h=0.004); g.emit += 0.10 * (1 - e)
    I.put('hair', sheet('wing', wg, (0.30, 1.2), wp, hi=(40, 70), lo=(4, 6), cls=0), mir=True)
    # 后腿粗壮高过背，前腿细
    J, F0 = v(0.52, 0.98, -0.56), v(0.56, 0.035, -0.82)
    def th(g): gz(5)(g); w = np.abs(np.sin(g.v * 26 + g.u * 6)); g.mix(ss(0.35, 0.15, w) * ss(0.12, 0.2, g.v) * ss(0.7, 0.55, g.v), '#5a200c', h=-0.005); g.mix(ss(0.95, 0.98, g.v), '#5a200c')
    I.put('baL', limb('thigh', [(0.24, 0.50, -0.12), (0.36, 0.72, -0.30), J], (0.105, 0.125, 0.050), th, lo=(8, 5), hi=(50, 80), up=(1, 0, 0), k=0.06), mir=True); I.put('baL', limb('shin', [J, (0.55, 0.45, -0.70), F0], (0.050, 0.034, 0.024), gz(6), lo=(5, 4), hi=(30, 80), up=(1, 0, 0)), mir=True); [I.put('baL', turn(f'spur{i}', [(0.014, 0.0), (0.001, 0.075)], lambda g: g.fill('#f0c890', 0.3), n=3, r=0.001, dens=0.5), at=J + (F0 - J) * t - v(0, 0, 0.03), R=aim((0.1, -0.35, -1)), mir=True) for i, t in enumerate((0.22, 0.38, 0.54, 0.70))]; I.put('baL', limb('toe', [F0 + v(0, 0.0, -0.05), F0 + v(0.02, -0.010, 0.16)], (0.028, 0.012), gz(7), lo=(5, 2), hi=(24, 30), up=(0, 1, 0)), mir=True)
    for nm, x, z, fx, fz in (('foL', 0.20, 0.34, 0.60, 0.72), ('armL', 0.22, 0.08, 0.68, 0.20)): K0 = v(0.50, 0.62, z + (fz - z) * 0.55); I.put(nm, limb('th' + nm, [(x, 0.46, z), K0], (0.055, 0.036), gz(8), lo=(5, 3), hi=(30, 40), up=(0, 1, 0)), mir=True); I.put(nm, limb('sh' + nm, [K0, (fx - 0.02, 0.26, K0[2] + (fz - K0[2]) * 0.7), (fx, 0.02, fz)], (0.034, 0.026, 0.013), gz(9), lo=(5, 3), hi=(30, 60), up=(1, 0, 0)), mir=True)
    I.put('hip', rod('cerci', [(0.05, 0.50, -0.88), (0.14, 0.56, -1.06), (0.22, 0.52, -1.26)], lambda t: 0.018 * (1 - 0.85 * np.asarray(t)), gz(6), k=4, n=3), mir=True); return I


# —— 河灯精：一盏莲花灯，灯笼成了脑袋 ——
def drift(at):
    I = Beast('drift', at, dict(root=(0, 0, 0), hip=(0, 0.42, 0, 'root'), spine=(0, 0.48, 0, 'hip'), head=(0, 0.92, 0, 'spine'), hair=(0, 0.40, 0, 'hip')), 1.15, 1.75, skin=1, gait='float')
    def pt(c, seed, glow=0.0):
        def f(g): x = np.abs(g.u - 0.5) * 2; vn = 0.5 + 0.5 * np.cos(g.u * TAU * 13 + 2 * g.n2(4, 4, seed)); n = g.n3(6, seed, 3); g.fill(g.ramp(np.clip(1 - g.v * 1.05 + 0.3 * (n - 0.5) + 0.06 * vn, 0, 1), *c), 0.45); g.mul(0.88 + 0.14 * vn); g.h += 0.0016 * vn; g.mix(ss(0.92, 0.99, np.maximum(x, g.v)) * 0.8, '#fff0c8', rough=0.35); g.emit[:] = glow * ss(0.75, 0.0, g.v)
        return f
    for L, (n, w, h_, tl, y, r, c, gl) in enumerate(((8, 0.34, 0.60, 1.75, 0.36, 0.10, ('#fff4f6', '#ffa4c4', '#ee5c94'), 0.35), (8, 0.29, 0.50, 0.98, 0.42, 0.09, ('#fff8e4', '#ffc0d2', '#f06a9c'), 0.55), (6, 0.23, 0.38, 0.52, 0.47, 0.07, ('#fffbe0', '#ffd8c8', '#ff86a8'), 0.75))):
        for i in range(n):
            a = (i + 0.5 * L) / n * TAU; p = petal(f'p{L}{i}', w, h_, pt(c, L * 7 + i % 3, gl), tilt=0.52, curl=0.55, lo=(3, 4), bow=0.32); I.put('spine', p, at=(math.sin(a) * r, y, math.cos(a) * r), R=euler(tl * 0.62, 0, 0) @ Ry(a))
    lf = lambda g: (g.fill(g.ramp(np.clip(0.3 + 0.7 * g.n3(5, 3, 4) + 0.2 * np.hypot(g.L[:, 0], g.L[:, 2]), 0, 1), '#1c5a34', '#4ca858', '#b8e888'), 0.38), (lambda a: (g.mul(0.8 + 0.3 * ss(0.03, 0.12, np.abs(np.sin(a * 5.5)))), setattr(g, 'h', g.h + 0.006 * ss(0.12, 0.02, np.abs(np.sin(a * 5.5))))))(np.arctan2(g.L[:, 0], g.L[:, 2])))
    I.put('hip', turn('pad', [(0.002, 0.245), (0.30, 0.240), (0.52, 0.265), (0.600, 0.320), (0.585, 0.325), (0.30, 0.270)], lf, n=14, r=0.02, dv=0.016, cls=0, dens=0.8))
    # 灯笼：竹骨绷纸，里头点着火；眉眼是剪纸
    Y = 0.92
    def lamp(g):
        a = np.arctan2(g.L[:, 0], g.L[:, 2]); y = g.L[:, 1] - Y; rb = np.abs(((a / TAU) * 12 + 0.5) % 1 - 0.5); n = g.n3(7, 3, 4); t = np.exp(-(y / 0.20) ** 2); g.fill(g.ramp(np.clip(0.15 + 0.85 * t + 0.35 * (n - 0.5), 0, 1), '#d83a10', '#ff9a30', '#ffeca0'), 0.55); g.emit[:] = 0.55 + 0.45 * t; k = ss(0.055, 0.030, rb); g.mix(k * 0.75, '#b8461c', h=0.004); g.emit *= 1 - 0.45 * k; F = g.L[:, 2] > 0; x = np.abs(g.L[:, 0]); q = lambda cx, cy, rx, ry, s=0.0: np.hypot((x - cx) / rx, (y - cy - s * (x - cx)) / ry); dk = lambda m: (g.mix(m * F, '#3a0a10', rough=0.7, h=0.003), setattr(g, 'emit', g.emit * (1 - np.clip(m * F, 0, 1)))); dk(ss(1.0, 0.92, q(0.105, 0.040, 0.052, 0.066, 0.25))); g.mix(ss(1.0, 0.8, q(0.090, 0.060, 0.016, 0.018)) * F, '#ffffff', emit=1.0); dk(ss(1.0, 0.85, q(0.115, 0.145, 0.070, 0.016, 0.42))); dk(ss(1.0, 0.92, np.hypot(x / 0.085, (y + 0.105 - 0.9 * x * x * 6) / 0.030)) * (y < -0.06)); g.mix(ss(1.0, 0.4, q(0.185, -0.035, 0.045, 0.030)) * F * 0.7, '#ff4a5a')
    I.put('head', turn('lamp', [(0.110, Y - 0.250), (0.205, Y - 0.215), (0.285, Y - 0.105), (0.305, Y + 0.010), (0.280, Y + 0.115), (0.200, Y + 0.215), (0.110, Y + 0.250)], lamp, n=14, r=0.05, dv=0.012, cls=4, dens=1.25)); cp = lambda g: (lacquer('#8a1c14', '#c8402c', seed=3)(g), [g.mix(ss(0.10, 0.07, np.abs(g.v - q)), GOLD, rough=0.3, metal=1.0, h=0.004) for q in (0.12, 0.88)])
    I.put('head', turn('cap', [(0.150, Y + 0.232), (0.160, Y + 0.250), (0.145, Y + 0.300), (0.075, Y + 0.330), (0.030, Y + 0.345), (0.024, Y + 0.390), (0.002, Y + 0.400)], cp, n=9, r=0.006)); I.put('head', turn('base', [(0.002, Y - 0.330), (0.080, Y - 0.325), (0.145, Y - 0.295), (0.155, Y - 0.250), (0.120, Y - 0.238)], cp, n=9, r=0.006)); I.put('head', rod('hook', [(0, Y + 0.38, 0), (0, Y + 0.52, -0.02), (0, Y + 0.62, 0.07), (0, Y + 0.58, 0.17)], 0.016, gold(), k=4, n=5)); I.put('head', turn('flame', [(0.004, 0.0), (0.042, 0.035), (0.036, 0.085), (0.002, 0.180)], gem('#ff6a18', '#fff0a0', 1.0), n=6, r=0.004, cls=4), at=(0, Y + 0.42, 0.17)); [I.put('head', X.tassel((0.150, Y - 0.235, 0.0), 0.22, 0.026, '#d83a24', name='tas', tris=46), mir=True)]
    for i in range(6): a = (i + 0.5) / 6 * TAU; I.put('hair', lock(f'root{i}', [lp3(a, 0.16, 0.33), lp3(a + 0.2, 0.30, 0.22), lp3(a + 0.1, 0.42, 0.12), lp3(a + 0.45, 0.52, 0.07)], 0.030, ('#2a6a3c', '#6ac070', '#d8f0a0'), (4, 4), i, up=(0, 1, 0), dens=0.7))
    return I


# —— 织澜：锦鲤跃龙门，跃到一半 ——
def carp(at):
    I = Beast('carp', at, dict(root=(0, 0, 0), hip=(0, 1.60, 0, 'root'), spine=(0, 1.62, 0.10, 'hip'), head=(0, 1.92, 0.85, 'spine'), jaw=(0, 1.72, 1.10, 'head'), wsk=(0, 1.85, 1.70, 'head'), dor=(0, 2.20, 0.20, 'spine'), armL=(0.58, 1.55, 0.50, 'spine'), armR=(-0.58, 1.55, 0.50, 'spine'), t1=(0, 1.58, -0.70, 'hip'), t2=(0, 1.76, -1.45, 't1'), t3=(0, 2.08, -2.05, 't2')), 1.32, 4.1, 0.82, skin=1, gait='fish')
    sc = pat.scales()
    def koi(g, big=0.150, amt=1.0):
        L = g.L; n = g.n3(1.15, 4, 3) + 0.10 * (g.n3(5, 5, 2) - 0.5); m = g.tile(sc, big * 5, big * 5 * 0.72); under = ss(-0.25, -0.70, g.N[:, 1]); red = ss(0.475, 0.500, n) * (1 - under); blk = ss(0.610, 0.628, g.n3(1.7, 9, 3)) * (1 - under) * (1 - 0.8 * red); w = g.ramp(np.clip(0.55 + 0.6 * (m - 0.5) + 0.3 * (g.n3(9, 3, 3) - 0.5), 0, 1), '#d8b888', '#fff4e0', '#ffffff'); g.fill(w, 0.22); g.mix(red, g.ramp(np.clip(0.1 + 0.9 * m, 0, 1), '#8a1408', '#e8361a', '#ff8a4c'), rough=0.2); g.mix(blk, g.ramp(np.clip(m, 0, 1), '#080c18', '#2c3a58'), rough=0.18); g.mul(0.42 + 0.66 * np.clip(m * 1.25, 0, 1) * amt + 0.66 * (1 - amt)); g.h += 0.016 * m * amt; e = ss(0.28, 0.16, m) * ss(0.03, 0.12, m) * amt; g.mix(e * 0.85, GOLD, rough=0.28, metal=1.0); g.wear = 0.7
    b = Blob().add(cap((0, 1.93, 1.00), (0, 1.66, 0.30), 0.50, 0.66)).add(cap((0, 1.66, 0.30), (0, 1.56, -0.45), 0.66, 0.60), 0.10).add(cap((0, 1.56, -0.45), (0, 1.62, -1.15), 0.60, 0.41), 0.10).add(cap((0, 1.62, -1.15), (0, 1.86, -1.75), 0.41, 0.24), 0.10).add(cap((0, 1.86, -1.75), (0, 2.16, -2.20), 0.24, 0.155), 0.08); fl = lambda P: b(P * [1.18, 1, 1]) * 0.9
    def bd(g): koi(g); L = g.L; z = L[:, 2]; g.mix(ss(0.055, 0.03, np.abs(L[:, 0])) * ss(0.2, 0.5, g.N[:, 1]) * 0.8, '#ffd070', metal=0.8, rough=0.3, h=0.008)
    zz = lambda V: V[:, 2]; seg = lambda a, b_: (lambda V: ss(a, b_, zz(V))); s0, s1, s2, s3, s4 = seg(-2.10, -1.80), seg(-1.55, -1.15), seg(-0.85, -0.45), seg(-0.15, 0.20), seg(0.65, 1.0)
    I.put(dict(t3=lambda V: 1 - s0(V), t2=lambda V: s0(V) * (1 - s1(V)), t1=lambda V: s1(V) * (1 - s2(V)), hip=lambda V: s2(V) * (1 - s3(V)), spine=lambda V: s3(V) * (1 - s4(V)), head=lambda V: s4(V)), loft('body', fl, [(0, 2.24, -2.36), (0, 1.87, -1.76), (0, 1.62, -1.15), (0, 1.56, -0.45), (0, 1.67, 0.30), (0, 1.95, 1.10)], bd, hi=(150, 260), lo=(16, 17), ease=0.2, dens=1.0))
    # 头：额宽、吻长、眉骨带金、开口
    H = v(0, 2.06, 1.16); q = lambda *a: H + v(*a)
    h = Blob().add(ell(H, (0.50, 0.45, 0.50))).add(cap(q(0, -0.03, 0.30), q(0, -0.09, 0.78), 0.33, 0.235, ((0, 1, 0), 0.72)), 0.12).add(ell(q(0, 0.00, 0.900), (0.185, 0.105, 0.120)), 0.05).both(ell(q(0.105, 0.035, 0.920), (0.080, 0.070, 0.085)), 0.03).both(ell(q(0.255, 0.205, 0.330), (0.170, 0.085, 0.230), euler(0, 0.22, 0.30)), 0.045).both(ell(q(0.400, -0.060, 0.100), (0.170, 0.260, 0.250)), 0.07).both(ell(q(0.300, 0.060, 0.400), (0.120, 0.098, 0.125)), 0.02, cut=True).both(ell(q(0.105, 0.030, 1.010), (0.032, 0.026, 0.050)), 0.012, cut=True).cut(ell(q(0, -0.290, 0.620), (0.225, 0.120, 0.460)), 0.02).both(cap(q(0.235, -0.165, 0.250), q(0.180, -0.165, 0.860), 0.060, 0.050), 0.03)
    def hd(g):
        koi(g, 0.105, 0.55); L = g.L; s = sym2(g); y, z = L[:, 1] - H[1], L[:, 2] - H[2]; n = g.n3(18, 5, 3); g.mix(ss(0.36, 0.60, z) * ss(-0.18, -0.08, y) * 0.85, g.ramp(np.clip(0.2 + 0.9 * n, 0, 1), '#a81c0c', '#f0521c', '#ffa050'), rough=0.22); lip = ss(0.055, 0.035, np.abs(y + 0.170)) * ss(0.12, 0.2, z); g.mix(lip, hx('#ffcf86') * (0.75 + 0.45 * n[:, None]), rough=0.3); mth = ss(-0.200, -0.225, y) * ss(0.12, 0.20, z) * (np.abs(L[:, 0]) < 0.235); g.mix(mth, g.ramp(g.n3(9, 2, 3), '#4a0c10', '#b83038'), rough=0.3); br = np.linalg.norm((s - q(0.262, 0.235, 0.345)) @ euler(0, 0.22, 0.30).T / [0.195, 0.066, 0.265], axis=1); g.mix(ss(1.05, 0.9, br), hx('#f0b84c') * (0.68 + 0.55 * g.n2(60, 10, 3)[:, None]), rough=0.3, metal=1.0, h=0.018); e = np.linalg.norm((s - q(0.300, 0.060, 0.330)) / [0.150, 0.120, 0.18], axis=1); g.mix(ss(1.0, 0.85, e), '#240806', rough=0.35); g.mix(ss(1.0, 0.7, nearS(g, q(0.105, 0.030, 1.02), (0.034, 0.028, 0.06))), '#200806'); gl = np.hypot((s[:, 2] - H[2] + 0.13) / 0.24, (s[:, 1] - H[1] + 0.03) / 0.36); [g.mix(ss(0.06, 0.03, np.abs(gl - q3)) * (z < -0.02), GOLD, rough=0.3, metal=1.0, h=0.014) for q3 in (1.0, 0.72)]
    I.put('head', loft('head', h, [q(0, -0.12, -0.52), q(0, 0, 0), q(0, 0.0, 0.40), q(0, -0.03, 1.06)], hd, hi=(170, 170), lo=(16, 13), ease=0.4, dens=1.1)); eye(I, 'head', q(0.330, 0.075, 0.415), 0.108, (0.72, 0.20, 0.66), eyeball('#ffd23a', '#ff8a10', 0.24), n=10)
    jb = Blob().add(cap(q(0, -0.440, 0.10), q(0, -0.455, 0.700), 0.235, 0.165, ((0, 1, 0), 0.55))).cut(ell(q(0, -0.330, 0.420), (0.165, 0.085, 0.420)), 0.02).add(ell(q(0, -0.470, 0.820), (0.090, 0.070, 0.070)), 0.04)
    def jp(g): koi(g, 0.1, 0.3); n = g.n3(18, 5, 3); g.mix(ss(0.3, -0.3, g.N[:, 1]), '#fff0d4'); g.mix(ss(0.55, 0.85, g.N[:, 1]) * ss(0.20, 0.16, np.abs(g.L[:, 0])), g.ramp(g.n3(9, 2, 3), '#7a141c', '#e05058'), rough=0.25); g.mix(ss(0.05, 0.03, np.abs(g.L[:, 1] - H[1] + 0.375)), hx('#ffcf86') * (0.75 + 0.45 * n[:, None]), rough=0.3)
    I.put('jaw', loft('jaw', jb, [q(0, -0.44, -0.10), q(0, -0.455, 0.92)], jp, hi=(90, 100), lo=(10, 7), ease=0.35))
    fangs(I, 'head', [(q(0.165, -0.190, 0.860), (0.12, -1, 0.05), 0.235, 0.042), (q(0.200, -0.190, 0.680), (0.05, -1, 0), 0.130, 0.034), (q(0.215, -0.190, 0.500), (0, -1, 0), 0.100, 0.032), (q(0.060, -0.185, 0.950), (0, -1, 0.1), 0.085, 0.026)]); fangs(I, 'jaw', [(q(0.125, -0.390, 0.780), (0.1, 1, 0.05), 0.180, 0.034), (q(0.160, -0.380, 0.600), (0, 1, 0), 0.095, 0.028), (q(0.170, -0.380, 0.430), (0, 1, 0), 0.080, 0.026)])
    # 角、额珠、须、腮鬃
    hn = lambda g: (gold('#e8b048')(g), g.mul(0.62 + 0.48 * (0.5 + 0.5 * np.sin(g.v * 95 + 2 * np.sin(g.u * TAU)))), g.mix(ss(0.55, 1.0, g.v), '#fff4cc')); HN = [[(0.215, 0.340, 0.060), (0.330, 0.640, -0.140), (0.470, 0.860, -0.420), (0.440, 1.180, -0.620), (0.520, 1.400, -0.620)], [(0.400, 0.740, -0.250), (0.620, 0.900, -0.230), (0.700, 1.120, -0.300)], [(0.465, 0.980, -0.500), (0.300, 1.120, -0.660), (0.280, 1.320, -0.700)]]
    for i, P in enumerate(HN): I.put('head', rod(f'horn{i}', [q(*p) for p in P], (lambda r0: lambda t: r0 * (1 - 0.90 * np.asarray(t) ** 1.3))(0.088 if not i else 0.052), hn, k=6 if not i else 5, n=8 if not i else 3, hk=24), mir=True)
    I.put('head', turn('pearl', sph(0.105, 1.0, 9), gem('#38b0f0', '#f0ffff', 1.0, 3), n=10, r=0.002, dv=0.012, cls=4), at=q(0, 0.410, 0.210), R=aim((0, 0.8, 0.6), (0, 1, 0))); I.put('head', turn('crest', [(0.100, 0.0), (0.150, 0.02), (0.160, 0.055), (0.115, 0.075), (0.098, 0.050)], X.pgold(pt=pat.flame(), w=0.12), n=10, r=0.008), at=q(0, 0.395, 0.195), R=aim((0, 0.8, 0.6), (0, 1, 0)))
    I.put(dict(head=lambda V: 1 - ss(0.35, 0.75, np.abs(V[:, 0])), wsk=lambda V: ss(0.35, 0.75, np.abs(V[:, 0]))), rod('whisk', [q(0.200, -0.090, 0.860), q(0.480, -0.260, 1.060), q(0.860, -0.100, 0.960), q(1.080, 0.240, 0.620), q(1.360, 0.260, 0.300), q(1.560, 0.560, 0.020)], lambda t: 0.046 * (1 - 0.86 * np.asarray(t)), hn, k=5, n=13, hk=16), mir=True)
    for i in range(6): a = 0.25 + i * 0.44; r = 0.46; P = [q(math.sin(a) * r * 0.95, math.cos(a) * r * 0.92, -0.10 - 0.02 * i), q(math.sin(a) * (r + 0.26), math.cos(a) * (r + 0.20), -0.36), q(math.sin(a) * (r + 0.24), math.cos(a) * (r + 0.16) - 0.05, -0.70), q(math.sin(a) * (r + 0.40), math.cos(a) * (r + 0.34) - 0.03, -1.02)]; I.put('head', lock(f'mane{i}', P, 0.130, ('#8a160a', '#f0521a', '#ffd47a'), (6, 6), i, up=(math.sin(a), math.cos(a), 0)), mir=True)
    # 鳍：红底金筋，边缘透光
    def fin(c=('#a01808', '#f0481c', '#ffb050', '#fff0c0'), ribs=15, seed=0):
        def f(g): n = g.n3(4, seed, 3); r_ = 0.5 + 0.5 * np.cos(g.u * TAU * ribs); g.fill(g.ramp(np.clip(g.v * 0.95 + 0.25 * (n - 0.5), 0, 1), *c), 0.36); g.mul(0.66 + 0.42 * r_); g.mix(ss(0.86, 0.96, r_) * ss(1.0, 0.7, g.v) * 0.85, GOLD, rough=0.3, metal=0.9, h=0.012); g.h += 0.005 * r_; g.emit[:] = 0.30 * ss(0.35, 1.0, g.v); g.mix(ss(0.96, 0.99, g.v), '#fff4d0')
        return f
    def dz(u, w): z = 0.70 - 2.05 * u; yb = np.interp(z, [-1.35, -1.15, -0.45, 0.30, 0.75], [2.02, 2.02, 2.13, 2.31, 2.36]); hh = (0.30 + 0.62 * np.sin(np.clip(u * 0.80 + 0.13, 0, 1) * PI) ** 0.8) * (1 + 0.17 * np.cos(u * 14 * PI)); return np.stack([0.05 * np.sin(u * 9 + w * 3) * w, yb + w * hh * 0.90 - 0.06, z - w * hh * 0.62], 1)
    I.put('dor', sheet('dorsal', dz, (2.1, 0.85), fin(ribs=21, seed=1), hi=(150, 40), lo=(14, 2), cls=0))
    def pec(u, w): a = -0.45 + 1.55 * u; r = 1.55 * w * (1 - 0.30 * np.abs(u - 0.32)) * (1 + 0.07 * np.cos(u * 8 * TAU) * w ** 2); return np.stack([0.54 + np.cos(a) * r * 0.86, 1.52 + 0.16 * np.sin(w * 2.6) - 0.42 * w * w + 0.07 * np.sin(u * 19) * w, 0.52 - np.sin(a) * r], 1)
    I.put('armL', sheet('pec', pec, (1.7, 1.55), fin(ribs=16, seed=2), hi=(110, 60), lo=(8, 4), cls=0), mir=True); pl = lambda u, w: np.stack([0.34 + 0.48 * w + 0.03 * np.sin(u * 14) * w, 1.08 - 0.52 * w * (1 - 0.4 * u), -0.42 - 0.40 * u - 0.55 * w], 1); I.put('t1', sheet('pelv', pl, (0.5, 0.8), fin(ribs=7, seed=3), hi=(40, 40), lo=(3, 2), cls=0), mir=True)
    for i, sg in enumerate((1, -1)):
        def tail(u, w, sg=sg): a = 0.10 + 1.08 * u; r = w * (1.85 - 0.62 * u) * (1 + 0.06 * np.cos(u * 6 * TAU) * w ** 2); dy, dz_ = math.sin(0.60), -math.cos(0.60); s_ = np.sin(a) * sg; c_ = np.cos(a); return np.stack([0.24 * np.sin(u * 5 + w * 3 + i) * w, 2.14 + r * (c_ * dy + s_ * 0.82), -2.16 + r * (c_ * dz_ + s_ * 0.56)], 1)
        I.put('t3', sheet(f'tail{i}', tail, (1.5, 1.8), fin(ribs=12, seed=4 + i), hi=(90, 70), lo=(6, 5), cls=0))
    return I


# —— 炉荒：荒弃多年的龙窑自己站了起来 ——
def kiln(at):
    I = Beast('kiln', at, dict(root=(0, 0, 0), hip=(0, 0.95, 0, 'root'), spine=(0, 1.15, 0, 'hip'), head=(0, 2.42, 0.34, 'spine'), hair=(0, 3.20, 0.30, 'head'), armL=(1.02, 2.10, 0, 'spine'), armR=(-1.02, 2.10, 0, 'spine'), foreL=(1.36, 1.50, 0.06, 'armL'), foreR=(-1.36, 1.50, 0.06, 'armR'), legL=(0.48, 0.92, 0, 'hip'), legR=(-0.48, 0.92, 0, 'hip')), 1.28, 4.3, 0.80, skin=1, gait='golem')
    G1, G2 = '#1c5a58', '#58b8a4'; fire = lambda s=0: gem('#ff5a10', '#fff0a8', 1.0, s)
    def wall(seed, hot=0.55, bw=0.21, bh=0.105, moss=0.5, y0=None):
        br = brick('#a86a48', '#5e3626', bw, bh, seed, hot)
        def f(g):
            br(g); n = g.n3(3.0, seed + 5, 4); g.mul(0.80 + 0.45 * n); g.mix(ss(0.56, 0.72, g.n3(2.2, seed + 15, 4)) * 0.8, '#241814', rough=0.9); m = ss(0.35, 0.85, g.N[:, 1]) * ss(0.45, 0.60, g.n3(4, seed + 25, 4)) * moss; g.mix(m, g.ramp(g.n3(30, 3, 2), '#33481c', '#7e9a3c'), rough=0.95, h=0.012); g.emit *= 1 - m
        return f
    w1 = drip(wall(1), 2.06, 0.26, c=G1, c2=G2, seed=2, n=11)
    def body(g):
        w1(g); y = g.L[:, 1]; a = np.abs(np.arctan2(g.L[:, 0], g.L[:, 2])); q = np.hypot(a * 1.02 / 0.50, np.maximum(0, y - 1.30) / 0.52); F = ss(0.80, 0.82, y); m = ss(1.0, 0.985, q) * F; g.mix(m, g.ramp(np.clip((y - 0.8) / 1.0, 0, 1), '#fff2b0', '#ff8a20', '#c02c08'), emit=1.0, h=-0.10); g.mix(ss(1.30, 1.10, q) * (1 - m) * F * 0.8, '#1c100c'); n = g.n3(20, 3, 3)
        for q2, w in ((2.262, 0.030), (0.765, 0.034)): g.mix(ss(w + 0.006, w, np.abs(y - q2)), hx('#b88a40') * (0.65 + 0.6 * n[:, None]), rough=0.42, metal=1.0, h=0.018); g.emit *= 1 - ss(w + 0.006, w, np.abs(y - q2))
    I.put('spine', turn('kiln', [(0.02, 0.62), (0.55, 0.63), (0.80, 0.70), (0.985, 0.98), (1.075, 1.40), (1.055, 1.78), (0.900, 2.10), (0.640, 2.32), (0.36, 2.42), (0.02, 2.44)], body, n=22, r=0.06, dv=0.022, hn=8, wear=0.035, seed=3), R=np.diag([1.0, 1.0, 0.92]))
    # 火门：砖券、铁栅
    vb = brick('#b87a54', '#6e4030', 0.5, 0.150, 5, 0.3); ar = [(0.56 * math.sin(a), 1.30 + 0.58 * math.cos(a), 0) for a in np.linspace(-PI / 2, PI / 2, 9)]; ar = [(-0.56, 0.80, 0)] + ar + [(0.56, 0.80, 0)]; bow = lambda P: [(x, y, 0.985 * math.sqrt(max(0.05, 1 - (x / 1.10) ** 2)) - 0.05 + 0.02 - 0.22 * abs(y - 1.40) ** 2) for x, y, _ in P]
    I.put('spine', rod('arch', bow(ar), 0.125, lambda g: (vb(g), g.mul(0.92)), k=6, hk=24, n=16, flat=1.0, up=(0, 0, 1))); ir = bronze('#6a6e78', green=0.0, rough=0.5, seed=7)
    for i, x in enumerate((0.13, 0.38)): t = 0.52 * math.sqrt(1 - (x / 0.55) ** 2); I.put('spine', rod(f'bar{i}', bow([(x, 0.80, 0), (x, 1.15, 0), (x, 1.30 + t, 0)]), 0.034, ir, k=5, hk=10, n=3, up=(1, 0, 0)), mir=True)
    for i, y in enumerate((1.02, 1.34)): I.put('spine', rod(f'cross{i}', bow([(-0.52, y, 0), (0, y, 0), (0.52, y, 0)]), 0.036, ir, k=5, hk=10, n=4, up=(0, 1, 0)))
    # 头：小窑屋，瓦檐压眉，獠牙嘴里有火
    H = v(0, 2.72, 0.42); hb = Blob().add(ell(H, (0.42, 0.40, 0.38))).add(ell(H + v(0, -0.22, 0.10), (0.36, 0.22, 0.34)), 0.08).both(ell(H + v(0.17, 0.10, 0.30), (0.19, 0.070, 0.12), euler(0, 0.3, 0.32)), 0.04).add(ell(H + v(0, -0.05, 0.39), (0.075, 0.09, 0.07)), 0.03).both(ell(H + v(0.165, 0.005, 0.355), (0.105, 0.062, 0.09), euler(0, 0.3, 0.32)), 0.02, cut=True).cut(ell(H + v(0, -0.235, 0.41), (0.250, 0.080, 0.16)), 0.02).both(ell(H + v(0.33, -0.16, 0.14), (0.10, 0.15, 0.16)), 0.05); w2 = wall(9, 0.5, 0.14, 0.075, 0.2)
    def hd(g):
        w2(g); s = sym2(g); y = g.L[:, 1] - H[1]; e = np.linalg.norm((s - H - v(0.165, 0.005, 0.30)) @ euler(0, 0.3, 0.32).T / [0.122, 0.062, 0.16], axis=1); g.mix(ss(1.35, 1.1, e), '#1c100c'); g.emit *= 1 - ss(1.35, 1.1, e); g.mix(ss(1.0, 0.85, e), '#ffd860', emit=1.0); m = np.hypot(g.L[:, 0] / 0.255, (y + 0.235 - 0.7 * g.L[:, 0] ** 2) / 0.085); mo = ss(1.0, 0.92, m) * (g.L[:, 2] > H[2] + 0.18); g.mix(mo, g.ramp(np.clip(1 - m, 0, 1), '#ff6a14', '#ffe890'), emit=1.0)
    I.put('head', loft('head', hb, [H + v(0, -0.44, 0.02), H + v(0, -0.18, 0.05), H + v(0, 0.12, 0.0), H + v(0, 0.42, -0.02)], hd, hi=(140, 130), lo=(14, 11), up=(0, 0, 1), dens=1.1, cls=3)); tk = lambda g: g.fill(g.ramp(g.v, '#8a7058', '#f0e2c4'), 0.5)
    for i, (x, y, d, h_, r) in enumerate(((0.055, -0.180, -1, 0.10, 0.034), (0.150, -0.170, -1, 0.17, 0.044), (0.215, -0.235, 1, 0.14, 0.040), (0.100, -0.300, 1, 0.10, 0.034))): I.put('head', turn(f'tooth{i}', [(r, 0.0), (r * 0.85, h_ * 0.45), (0.002, h_)], tk, n=4, r=0.004, dens=0.7), at=H + v(x, y, 0.395 - 0.35 * x), R=aim((0, d, 0.1)), mir=True)
    def eav(cols, rws, seed): t = B.tiles(G1, G2, cols=cols, rws=rws, seed=seed, moss=0.55, rim='#e8f0d8'); return lambda g: (t(g), g.mix(ss(0.045, 0.035, g.v), GOLD, rough=0.3, metal=1.0, h=0.01))
    I.put('head', turn('eave', [(0.055, 0.445), (0.165, 0.345), (0.310, 0.190), (0.470, 0.080), (0.600, 0.040), (0.665, 0.065), (0.650, 0.010), (0.420, 0.010)], eav(17, 5, 3), n=14, r=0.012, dv=0.018, hn=8), at=H + v(0, 0.250, -0.05), R=euler(0.04, 0, 0))
    ch = wall(13, 0.6, 0.13, 0.07, 0.3); I.put('hair', turn('stack', [(0.150, -0.10), (0.165, 0.0), (0.130, 0.30), (0.165, 0.33), (0.170, 0.40), (0.115, 0.405), (0.100, 0.30)], lambda g: (ch(g), g.mix(ss(0.05, 0.035, np.abs(g.v - 0.60)), GOLD, rough=0.35, metal=1.0, h=0.008)), n=9, r=0.01, dv=0.014), at=H + v(0, 0.60, 0.02)); I.put('hair', turn('blaze', [(0.105, 0.0), (0.135, 0.10), (0.090, 0.28), (0.002, 0.52)], fire(3), n=7, r=0.01, cls=4), at=H + v(0, 0.97, 0.02))
    # 肩：残破的瓦檐
    S, E = v(1.02, 2.10, 0.0), v(1.36, 1.50, 0.06); I.put('armL', limb('upper', [S, E], (0.36, 0.27), wall(17, 0.5, 0.17, 0.09, 0.2), lo=(9, 4), hi=(70, 80), up=(0, 0, 1), cls=3), mir=True); I.put('armL', turn('paul', [(0.030, 0.460), (0.160, 0.380), (0.330, 0.200), (0.530, 0.060), (0.680, 0.010), (0.770, 0.050), (0.750, -0.015), (0.420, 0.0)], eav(17, 5, 7), n=13, r=0.012, dv=0.018, hn=8), at=(1.13, 2.17, 0.0), R=euler(0, 0, -0.36), mir=True); I.put('armL', turn('knob', [(0.075, 0.0), (0.100, 0.03), (0.050, 0.075), (0.085, 0.150), (0.006, 0.300)], gold(), n=7, r=0.006), at=v(1.13, 2.17, 0) + 0.44 * v(math.sin(0.36), math.cos(0.36), 0), R=euler(0, 0, -0.36), mir=True)
    # 前臂是两只倒扣的大匣钵，拳头是焦砖
    d = nrm(v(0.10, -1, 0.34)); fb = wall(21, 0.62, 0.17, 0.09, 0.1)
    def fo(g): fb(g); n = g.n3(20, 3, 3); [(g.mix(ss(0.030, 0.022, np.abs(g.v - q)), hx('#b88a40') * (0.65 + 0.6 * n[:, None]), rough=0.42, metal=1.0, h=0.014), setattr(g, 'emit', g.emit * (1 - ss(0.030, 0.022, np.abs(g.v - q))))) for q in (0.20, 0.66)]; g.mix(ss(0.012, 0.008, np.abs(g.v - 0.43)), '#ffc060', emit=1.0, h=-0.01)
    I.put('foreL', turn('fore', [(0.10, -0.24), (0.270, -0.16), (0.330, 0.02), (0.355, 0.26), (0.430, 0.50), (0.440, 0.60), (0.360, 0.68), (0.02, 0.70)], fo, n=12, r=0.02, dv=0.018, wear=0.02), at=E, R=aim(d), mir=True); C = E + d * 0.86; fs = Blob().add(ell(C, (0.32, 0.26, 0.33)))
    for i in range(4): fs.add(ell(C + v(-0.02, -0.165 + 0.02 * abs(i - 1.5), 0.27 - 0.18 * i), (0.20, 0.135, 0.098)), 0.018)
    fs.add(ell(C + v(-0.26, 0.0, 0.14), (0.115, 0.155, 0.110)), 0.02); fw = stone('#8a6a58', '#33211c', moss=0.0, seed=8, rough=0.8, dirt=0.0); I.put('foreL', loft('fist', fs, [C + v(0, 0.40, 0), C, C - v(0, 0.40, 0)], lambda g: (fw(g), (lambda q: (g.mix(ss(0.050, 0.02, q) * 0.8, '#1c0c08'), g.mix(ss(0.020, 0.006, q), '#ffb050', emit=1.0, h=-0.012)))(np.abs(g.n3(3.2, 77, 4) - 0.5))), hi=(90, 80), lo=(10, 7), up=(0, 0, 1), cls=3), mir=True)
    # 腿：砖墩、石脚
    I.put('legL', limb('leg', [(0.46, 0.98, 0), (0.50, 0.55, 0.02), (0.52, 0.12, 0.02)], (0.36, 0.33, 0.35), wall(25, 0.45, 0.17, 0.09, 0.2), lo=(10, 5), hi=(80, 80), cls=3), mir=True); ft = Blob().add(ell((0.53, 0.12, 0.12), (0.36, 0.17, 0.46)))
    for dx in (-0.21, 0.0, 0.21): ft.add(ell((0.53 + dx, 0.095, 0.50 - abs(dx) * 0.4), (0.115, 0.115, 0.14)), 0.015)
    ft.cut(ell((0.5, -1.0, 0), (4, 1.0, 4)), 0.01); I.put('legL', loft('foot', ft, [(0.53, 0.10, -0.42), (0.53, 0.10, 0.75)], stone('#9a8270', '#4a352c', moss=0.6, seed=12, rough=0.8), hi=(80, 80), lo=(10, 6), up=(0, 1, 0), cls=3), mir=True); I.put('legL', ring('shackle', 0.375, 0.085, 0.085, bronze('#b88a40', pat.fret(), 0.09, green=0.5, seed=5), n=14, k=5, sq=False), at=(0.51, 0.34, 0.02), mir=True)
    # 背上：断囱、烧结的窑变晶
    for i, (x, y, z, h_, r, tx, tz) in enumerate(((0.42, 2.02, -0.62, 0.72, 0.185, 0.30, -0.40), (-0.12, 2.24, -0.62, 0.95, 0.205, -0.06, -0.42))): I.put('spine', turn(f'chim{i}', [(r * 1.05, -0.15), (r, 0.0), (r * 0.82, h_ * 0.78), (r * 1.02, h_ * 0.83), (r * 1.02, h_), (r * 0.70, h_ + 0.005), (r * 0.6, h_ * 0.8)], drip(wall(31 + i, 0.6, 0.14, 0.075, 0.4), y + h_ * 0.86, 0.10, c=G1, c2=G2, seed=4 + i, n=7), n=9, r=0.01, dv=0.016, wear=0.015), at=(x, y, z), R=aim((tx, 1, tz))); I.put('spine', turn(f'glow{i}', [(r * 0.66, 0.0), (r * 0.4, 0.03), (0.002, 0.04)], fire(i), n=6, r=0.002, cls=4), at=v(x, y, z) + nrm(v(tx, 1, tz)) * h_ * 0.93, R=aim((tx, 1, tz)))
    for i, (x, y, z, h_, r, tx, tz) in enumerate(((-0.52, 2.02, -0.52, 0.58, 0.120, -0.50, -0.45), (-0.74, 1.80, -0.42, 0.38, 0.085, -0.90, -0.35), (0.74, 1.72, -0.56, 0.44, 0.095, 0.75, -0.65), (0.10, 1.70, -0.94, 0.50, 0.110, 0.10, -1.4), (-0.36, 1.46, -0.92, 0.34, 0.080, -0.35, -1.6))): I.put('spine', crystal(f'slag{i}', h_, r, gem('#e8480c', '#ffe08a', 0.85, i)), at=(x, y, z), R=aim((tx, 1, tz)))
    return I


KITS = [indigo, cinnabar, inkstone, bamboo, deer, cricket, drift, carp, kiln]
