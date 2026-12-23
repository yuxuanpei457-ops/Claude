"""纹样：可平铺的灰度图（skia 画），用作刺绣、鎏金、浮雕的遮罩。"""
import math, numpy as np, skia, functools
TAU = 2 * math.pi


class Tile:
    def __init__(self, w=512, h=512, wrap=True): self.W, self.H, self.wrap = w, h, wrap; self.sf = skia.Surface(w, h); self.c = self.sf.getCanvas(); self.c.clear(skia.ColorBLACK)
    def paint(self, a=1.0, w=0): p = skia.Paint(AntiAlias=True, Color=skia.Color(*([int(255 * a)] * 3))); (p.setStyle(skia.Paint.kStroke_Style), p.setStrokeWidth(w * self.W), p.setStrokeCap(skia.Paint.kRound_Cap), p.setStrokeJoin(skia.Paint.kRound_Join)) if w else None; return p
    def draw(self, path, p):
        for i in ((-1, 0, 1) if self.wrap else (0,)):
            for j in ((-1, 0, 1) if self.wrap else (0,)): self.c.save(); self.c.translate(i * self.W, j * self.H); self.c.drawPath(path, p); self.c.restore()
    def line(self, pts, w, a=1.0, close=False, fill=False):
        P = skia.Path(); P.moveTo(pts[0][0] * self.W, pts[0][1] * self.H); [P.lineTo(x * self.W, y * self.H) for x, y in pts[1:]]; (P.close() if close else None); self.draw(P, self.paint(a, 0 if fill else w)); return self
    def taper(self, pts, w0, w1, a=1.0):
        p = np.asarray(pts, float); n = len(p); d = np.gradient(p, axis=0); d /= np.linalg.norm(d, axis=1)[:, None] + 1e-9; m = np.stack([-d[:, 1], d[:, 0]], 1); w = np.linspace(w0, w1, n)[:, None] / 2; q = np.concatenate([p + m * w, (p - m * w)[::-1]]); return self.line(q.tolist(), 0, a, True, True)
    def dot(self, x, y, r, a=1.0, w=0): P = skia.Path(); P.addCircle(x * self.W, y * self.H, r * self.W); self.draw(P, self.paint(a, w)); return self
    def arr(self): return self.sf.toarray(colorType=skia.kRGBA_8888_ColorType)[..., 0].astype(np.float32) / 255


def spiral(cx, cy, r, turns=1.6, a0=0, dirn=1, n=40, r1=0.12): t = np.linspace(0, 1, n); a = a0 + dirn * turns * TAU * t; q = r * (1 - (1 - r1) * t); return np.stack([cx + np.cos(a) * q, cy + np.sin(a) * q], 1)


@functools.lru_cache(None)
def cloud():
    """祥云：如意头加拖尾"""
    t = Tile()
    def one(x, y, s, f):
        for dx, dy, r, d in ((-0.13, 0, 0.085, 1), (0.13, 0, 0.085, -1), (0, -0.07, 0.10, 1)): t.taper(spiral(x + dx * s * f, y + dy * s, r * s, 1.35, math.pi / 2 if d > 0 else math.pi / 2, d * f), 0.026 * s, 0.012 * s)
        u = np.linspace(0, 1, 24); t.taper(np.stack([x + f * s * (0.13 + 0.36 * u), y + s * (0.085 - 0.05 * np.sin(u * 5) * (1 - u * .5))], 1), 0.024 * s, 0.004); t.taper(np.stack([x - f * s * (0.13 + 0.24 * u), y + s * (0.085 + 0.04 * np.sin(u * 4))], 1), 0.022 * s, 0.004)
    one(0.30, 0.27, 1.0, 1); one(0.78, 0.76, 1.0, -1); return t.arr()
@functools.lru_cache(None)
def vine():
    """缠枝：连续波状藤蔓、卷叶和花"""
    t = Tile(); x = np.linspace(0, 1, 90); f = lambda x, o: 0.25 + o + 0.13 * np.sin(x * TAU)
    for o, s in ((0, 1), (0.5, -1)):
        y = 0.25 + o + s * 0.12 * np.sin(x * TAU); t.line(np.stack([x, y], 1).tolist(), 0.016)
        for cx, d in ((0.25, 1), (0.75, -1)): t.taper(spiral(cx, 0.25 + o + s * d * 0.005, 0.085, 1.5, -math.pi / 2 * d * s, d * s), 0.020, 0.010); [t.taper(np.stack([cx + 0.03 * k + np.linspace(0, 0.07 * k, 12), 0.25 + o - s * d * (0.10 + 0.05 * np.sin(np.linspace(0, 2.6, 12)))], 1), 0.034, 0.002) for k in (-1, 1)]
        for cx in (0.0, 0.5): [t.taper(np.stack([cx + np.cos(a) * np.linspace(0.008, 0.050, 8), 0.25 + o + np.sin(a) * np.linspace(0.008, 0.050, 8)], 1), 0.034, 0.012) for a in np.arange(6) / 6 * TAU]
    return t.arr()
@functools.lru_cache(None)
def fret():
    """回纹：横向一个单元"""
    t = Tile(256, 256); p = [(0.0, .84), (.84, .84), (.84, .16), (.16, .16), (.16, .62), (.62, .62), (.62, .38), (.40, .38)]; t.wrap = False
    P = skia.Path(); P.moveTo(p[0][0] * 256, p[0][1] * 256); [P.lineTo(x * 256, y * 256) for x, y in p[1:]]; k = t.paint(1, 0.095); k.setStrokeCap(skia.Paint.kSquare_Cap); k.setStrokeJoin(skia.Paint.kMiter_Join); t.c.drawPath(P, k); q = skia.Path(); q.moveTo(.84 * 256, .84 * 256); q.lineTo(256 * 1.1, .84 * 256); t.c.drawPath(q, k); return t.arr()
@functools.lru_cache(None)
def scrollband():
    """卷草边饰：横向连续"""
    t = Tile(512, 256); x = np.linspace(0, 1, 80)
    P = lambda q: (np.asarray(q) * [1, 1]).tolist(); t.line(P(np.stack([x, 0.5 + 0.22 * np.sin(x * TAU)], 1)), 0.020)
    for cx, d in ((0.25, 1), (0.75, -1)):
        s = spiral(0, 0, 0.115, 1.5, -math.pi / 2 * d, d); s = np.stack([cx + s[:, 0], 0.5 - d * 0.02 + s[:, 1] * 2], 1); t.taper(s, 0.030, 0.014); t.dot(cx, 0.5 - d * 0.02, 0.018)
        for k in (-1, 1): u = np.linspace(0, 1, 10); t.taper(np.stack([cx + k * (0.10 + 0.10 * u), 0.5 - d * (0.18 + 0.20 * u ** 0.6)], 1), 0.045, 0.004)
    return t.arr()
@functools.lru_cache(None)
def brocade():
    """锦地：菱格套花"""
    t = Tile()
    for i in range(3):
        for s in (1, -1): t.line([(-0.1, i * 1.0 - (0.1 if s > 0 else -0.1) - (0 if s > 0 else 0)), (1.1, i * 1.0 + (1.1 - 0.0 if s > 0 else -1.1))], 0.012)
    for cx, cy in ((0.5, 0.0), (0.0, 0.5), (0.5, 1.0), (1.0, 0.5), (0, 0), (0.5, 0.5)):
        for a in np.arange(8) / 8 * TAU: r = np.linspace(0.02, 0.105 if round(a / (TAU / 8)) % 2 == 0 else 0.075, 8); t.taper(np.stack([cx + np.cos(a) * r, cy + np.sin(a) * r], 1), 0.045, 0.010)
        t.dot(cx, cy, 0.022)
    return t.arr()
@functools.lru_cache(None)
def waves():
    """海水纹：一排排同心弧"""
    t = Tile(); n = 4
    for j in range(-1, 9):
        for i in range(-1, n + 1):
            cx = (i + (0.5 if j % 2 else 0)) / n; cy = j / 8 + 0.14; P = skia.Path(); P.addCircle(cx * 512, cy * 512, 0.125 * 512); t.c.drawPath(P, skia.Paint(AntiAlias=True, Color=skia.ColorBLACK)); [t.dot(cx, cy, r, 1, 0.014) for r in (0.118, 0.085, 0.052, 0.020)]
    return t.arr()
@functools.lru_cache(None)
def scales():
    t = Tile(); n = 5
    for j in range(9, -3, -1):
        for i in range(-1, n + 1):
            cx = (i + (0.5 if j % 2 else 0)) / n; cy = j / 8 * 1.0; P = skia.Path(); P.addOval(skia.Rect.MakeXYWH((cx - .1) * 512, (cy - .1) * 512, .2 * 512, .26 * 512)); p = skia.Paint(AntiAlias=True); p.setShader(skia.GradientShader.MakeRadial((cx * 512, (cy - 0.02) * 512), .17 * 512, [skia.ColorWHITE, skia.Color(150, 150, 150), skia.Color(20, 20, 20)], [0, .75, 1])); t.c.drawPath(P, p)
    return t.arr()
@functools.lru_cache(None)
def ice():
    """冰裂纹窗格"""
    rng = np.random.default_rng(4); t = Tile(); from scipy.spatial import Voronoi; p = rng.random((16, 2)); q = np.concatenate([p + [i, j] for i in (-1, 0, 1) for j in (-1, 0, 1)]); v = Voronoi(q)
    for a, b in v.ridge_vertices:
        if a >= 0 and b >= 0: t.wrap = False; t.line([tuple(v.vertices[a]), tuple(v.vertices[b])], 0.020)
    return t.arr()
@functools.lru_cache(None)
def snow():
    """雪花铃纹"""
    t = Tile()
    for cx, cy, r in ((0.27, 0.27, 0.19), (0.77, 0.77, 0.19), (0.77, 0.24, 0.10), (0.25, 0.77, 0.10)):
        for a in np.arange(6) / 6 * TAU:
            d = np.array([math.cos(a), math.sin(a)]); c = np.array([cx, cy]); t.line([tuple(c), tuple(c + d * r)], 0.014)
            for k in (0.45, 0.72):
                for s in (1, -1): e = np.array([math.cos(a + s * 0.95), math.sin(a + s * 0.95)]); t.line([tuple(c + d * r * k), tuple(c + d * r * k + e * r * 0.26)], 0.010)
        t.dot(cx, cy, r * 0.12)
    return t.arr()
@functools.lru_cache(None)
def flame():
    t = Tile()
    for i in range(4):
        for k in (0, 1):
            x = (i + 0.5 * k) / 4; y = 0.5 * k; u = np.linspace(0, 1, 26)
            for s, h in ((1, 0.42), (-1, 0.30)): t.taper(np.stack([x + s * 0.045 * np.sin(u * 4.2) * (1 - u * .4), y + 0.46 - u * h], 1), 0.050, 0.002)
            t.taper(spiral(x, y + 0.40, 0.045, 1.2, 0, 1), 0.018, 0.010)
    return t.arr()
@functools.lru_cache(None)
def bamboo():
    t = Tile(); rng = np.random.default_rng(2)
    for x, y, a in ((0.2, 0.3, 0.5), (0.7, 0.2, -0.6), (0.45, 0.7, 0.3), (0.9, 0.75, -0.4), (0.12, 0.85, 0.9)):
        for k in (-0.55, -0.1, 0.35, 0.8): b = a + k + math.pi / 2; u = np.linspace(0, 1, 12); L = 0.17 + 0.05 * rng.random(); w = 0.034 * np.sin(np.clip(u * 1.1, 0, 1) * math.pi) ** 0.8; p = np.stack([x + math.cos(b) * L * u, y + math.sin(b) * L * u], 1); m = np.array([-math.sin(b), math.cos(b)]); t.line(np.concatenate([p + m * w[:, None] / 2, (p - m * w[:, None] / 2)[::-1]]).tolist(), 0, 1, True, True)
    return t.arr()
@functools.lru_cache(None)
def stars():
    rng = np.random.default_rng(9); t = Tile(); p = rng.random((11, 2)) * 0.9 + 0.05
    for i, q in enumerate(p):
        d = np.linalg.norm(p - q, axis=1); j = np.argsort(d)[1:3]; [t.line([tuple(q), tuple(p[k])], 0.006, 0.6) for k in j]
    for i, (x, y) in enumerate(p): r = 0.020 + 0.018 * rng.random(); [t.taper(np.array([[x, y], [x + math.cos(a) * r * 2.4, y + math.sin(a) * r * 2.4]]), r * 0.8, 0.001) for a in np.arange(4) / 4 * TAU]; t.dot(x, y, r * 0.6)
    return t.arr()
@functools.lru_cache(None)
def petals():
    t = Tile(); rng = np.random.default_rng(7)
    for x, y, s in ((0.25, 0.25, 1), (0.75, 0.68, 1), (0.80, 0.18, .55), (0.22, 0.78, .55)):
        o = rng.random() * 6
        for a in np.arange(5) / 5 * TAU + o:
            u = np.linspace(0, 1, 14); w = 0.10 * s * np.sin(np.clip(u, 0, 1) ** 0.8 * math.pi) ** 0.7; p = np.stack([x + math.cos(a) * 0.15 * s * u, y + math.sin(a) * 0.15 * s * u], 1); m = np.array([-math.sin(a), math.cos(a)]); t.line(np.concatenate([p + m * w[:, None] / 2, (p - m * w[:, None] / 2)[::-1]]).tolist(), 0, 0.85, True, True)
        t.dot(x, y, 0.024 * s)
    return t.arr()
@functools.lru_cache(None)
def paper():
    """剪纸：锯齿月牙和团花镂空"""
    t = Tile()
    for cx, cy, R in ((0.5, 0.5, 0.40), (0.0, 0.0, 0.22), (1.0, 0.0, 0.0)):
        if not R: continue
        for r, n in ((R, 24), (R * 0.70, 16), (R * 0.42, 12)):
            t.dot(cx, cy, r, 1, 0.012)
            for a in np.arange(n) / n * TAU: b = a + 0.5 / n * TAU; t.line([(cx + math.cos(a) * r, cy + math.sin(a) * r), (cx + math.cos(b) * r * 0.82, cy + math.sin(b) * r * 0.82), (cx + math.cos(a + TAU / n) * r, cy + math.sin(a + TAU / n) * r)], 0, 1, True, True)
        [t.taper(np.stack([cx + np.cos(a) * np.linspace(0.02, R * 0.32, 8), cy + np.sin(a) * np.linspace(0.02, R * 0.32, 8)], 1), 0.060, 0.010) for a in np.arange(8) / 8 * TAU]
    return t.arr()
@functools.lru_cache(None)
def lamellar():
    """札甲：竖长方甲片，上下叠压，带穿绳孔"""
    t = Tile(256, 256); t.wrap = False; p = skia.Paint(AntiAlias=True); r = skia.Rect.MakeXYWH(14, 10, 228, 236); p.setShader(skia.GradientShader.MakeLinear([(0, 0), (0, 256)], [skia.Color(255, 255, 255), skia.Color(200, 200, 200), skia.Color(120, 120, 120)], [0, .6, 1])); t.c.drawRoundRect(r, 46, 46, p); return t.arr()
