"""画法：在每个部件的贴图像素上算颜色、粗糙、金属、发光和凹凸。颜色按 sRGB 数值画。"""
import math, numpy as np, skia
from raster import noise, cells
from human import ss

TAU = 2 * math.pi
def hx(s): return np.array([int(s[i:i + 2], 16) / 255 for i in (1, 3, 5)]) if isinstance(s, str) else np.asarray(s, float)
def lerp(a, b, t): return a + (b - a) * t


def sample(img, u, v, wrap=True):
    """双线性取样，v 向上"""
    H, W = img.shape[:2]; x = u * W - 0.5; y = (1 - v) * H - 0.5; x0 = np.floor(x).astype(np.int64); y0 = np.floor(y).astype(np.int64); fx = (x - x0).astype(np.float32); fy = (y - y0).astype(np.float32)
    if wrap: a, b, c, d = x0 % W, (x0 + 1) % W, y0 % H, (y0 + 1) % H
    else: a, b, c, d = np.clip(x0, 0, W - 1), np.clip(x0 + 1, 0, W - 1), np.clip(y0, 0, H - 1), np.clip(y0 + 1, 0, H - 1)
    if img.ndim == 3: fx, fy = fx[:, None], fy[:, None]
    return (img[c, a] * (1 - fx) + img[c, b] * fx) * (1 - fy) + (img[d, a] * (1 - fx) + img[d, b] * fx) * fy


class Canvas:
    """参数空间画布：坐标 0..1，v 向上，stroke 宽度按米。返回灰度遮罩"""
    def __init__(self, size=(1, 1), px=1024):
        self.sz = size; s = px / max(size); self.s = s; self.W, self.H = max(8, int(size[0] * s)), max(8, int(size[1] * s)); self.sf = skia.Surface(self.W, self.H); self.c = self.sf.getCanvas(); self.c.clear(skia.ColorBLACK)
    def p(self, u, v): return u * self.W, (1 - v) * self.H
    def paint(self, a=1.0, w=None, blur=0, cap=True): p = skia.Paint(AntiAlias=True, Color=skia.Color(*([int(255 * a)] * 3))); (p.setStyle(skia.Paint.kStroke_Style), p.setStrokeWidth(w * self.s), p.setStrokeCap(skia.Paint.kRound_Cap if cap else skia.Paint.kButt_Cap), p.setStrokeJoin(skia.Paint.kRound_Join)) if w else None; (p.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, blur * self.s)) if blur else None); return p
    def line(self, pts, w, a=1.0, blur=0, close=False):
        P = skia.Path(); q = [self.p(*x) for x in pts]; P.moveTo(*q[0]); [P.lineTo(*x) for x in q[1:]]; (P.close() if close else None); self.c.drawPath(P, self.paint(a, w, blur)); return self
    def poly(self, pts, a=1.0, blur=0):
        P = skia.Path(); q = [self.p(*x) for x in pts]; P.moveTo(*q[0]); [P.lineTo(*x) for x in q[1:]]; P.close(); self.c.drawPath(P, self.paint(a, None, blur)); return self
    def dot(self, u, v, r, a=1.0, blur=0, w=None): x, y = self.p(u, v); self.c.drawCircle(x, y, r * self.s, self.paint(a, w, blur)); return self
    def arr(self): return self.sf.toarray(colorType=skia.kRGBA_8888_ColorType)[..., 0].astype(np.float32) / 255


class G:
    def __init__(self, part, u, v, P, N, ao, A):
        self.part = part; self.u = u; self.v = v; self.P = P; self.N = N; self.ao = ao; self.A = A; n = len(u); self.n = n; self.mu = u * part.size[0]; self.mv = v * part.size[1]; self.col = np.ones((n, 3), np.float32) * 0.5; self.rough = np.full(n, 0.6, np.float32); self.metal = np.zeros(n, np.float32); self.emit = np.zeros(n, np.float32); self.h = np.zeros(n, np.float32); self.wear = 0.0; self.aok = 1.0; self.cav = 1.0
        self.m = np.stack([self.mu, self.mv], 1)
    def fill(self, c, rough=0.6, metal=0.0):
        c = hx(c); self.col = np.broadcast_to(c, (self.n, 3)).astype(np.float32).copy() if c.ndim == 1 else c.astype(np.float32); self.rough[:] = rough; self.metal[:] = metal; return self
    def mix(self, m, c=None, rough=None, metal=None, emit=None, h=0.0):
        m = np.clip(np.broadcast_to(m, (self.n,)), 0, 1).astype(np.float32)
        if c is not None: self.col += (np.asarray(hx(c) if isinstance(c, str) else c, np.float32) - self.col) * m[:, None]
        if rough is not None: self.rough += (rough - self.rough) * m
        if metal is not None: self.metal += (metal - self.metal) * m
        if emit is not None: self.emit += (emit - self.emit) * m
        if np.any(h): self.h += h * m
        return self
    def mul(self, k): self.col *= np.asarray(k, np.float32)[:, None] if np.ndim(k) == 1 and len(np.shape(k)) == 1 and np.shape(k)[0] == self.n else np.asarray(k, np.float32); return self
    def ramp(self, t, *cs):
        """多段渐变色"""
        C = np.array([hx(c) for c in cs]); t = np.clip(t, 0, 1) * (len(cs) - 1); i = np.minimum(t.astype(int), len(cs) - 2); f = (t - i)[:, None]; f = f * f * (3 - 2 * f); return (C[i] * (1 - f) + C[i + 1] * f).astype(np.float32)
    def n3(self, s, seed=0, o=3): return noise(self.P, s, seed, o)
    def n2(self, su, sv=None, seed=0, o=3): return noise(np.stack([self.mu * su, self.mv * (sv or su)], 1), 1.0, seed, o)
    def tile(self, img, w, h=None, du=0, dv=0, rot=False): a, b = self.mu / w + du, self.mv / (h or w) + dv; return sample(img, *((b, a) if rot else (a, b)))
    def img(self, img, u=None, v=None, wrap=False): return sample(img, self.u if u is None else u, self.v if v is None else v, wrap)


# —— 材质：每个都写颜色、粗糙度和细小起伏 ——
def weave(g, s=0.0016, k=0.00012):
    a = np.sin(g.mu / s * TAU); b = np.sin(g.mv / s * TAU); g.h += k * (np.maximum(a, 0) * (b > 0) + np.maximum(b, 0) * (a > 0))
def cloth(g, c, c2=None, t=None, rough=0.82, seed=0, k=1.0):
    g.fill(c if c2 is None else g.ramp(g.v if t is None else t, c, c2), rough); n = g.n3(9, seed, 4); f = g.n2(700, 60, seed + 3, 2) * 0.5 + g.n2(60, 700, seed + 5, 2) * 0.5; g.mul(0.90 + 0.16 * n + 0.10 * (f - 0.5) * k); g.h += 0.00025 * k * f; weave(g, 0.0022, 0.00016 * k); return g
def silk(g, c, c2=None, t=None, rough=0.42, seed=0):
    g.fill(c if c2 is None else g.ramp(g.v if t is None else t, c, c2), rough); n = g.n3(7, seed, 3); g.mul(0.94 + 0.12 * n); g.rough += 0.10 * (g.n3(26, seed + 2, 2) - 0.5); g.h += 0.00008 * g.n2(900, 90, seed, 1); return g
def brocade(g, img, w, c, k=1.0, metal=0.0, rough=0.4, h=0.0004, hh=None, du=0, dv=0): m = g.tile(img, w, hh, du, dv) * k; g.mix(m, c, rough=rough, metal=metal, h=h); return m
def leather(g, c, seed=0, rough=0.55, sc=260):
    g.fill(c, rough); e = cells(g.P, sc, seed); w = ss(0.05, 0.35, e[:, 1] - e[:, 0]); n = g.n3(12, seed, 4); g.mul(0.70 + 0.42 * n + 0.10 * w); g.h += 0.00035 * w; g.rough += 0.14 * (g.n3(40, seed + 1, 3) - 0.5); return g
def gold(g, c='#e6b04a', seed=0, rough=0.28, dirt=0.5, hammer=0.0):
    g.fill(c, rough, 1.0); n = g.n3(18, seed, 4); g.mul(0.86 + 0.24 * n); g.rough += 0.24 * (g.n3(55, seed + 3, 3) - 0.45); g.wear = max(g.wear, 0.8)
    if hammer: e = cells(g.P, 110, seed); g.h -= hammer * ss(0.6, 0.0, e[:, 0])
    return g
def metal(g, c='#c4ccd8', seed=0, rough=0.32, brush=0.0):
    g.fill(c, rough, 1.0); n = g.n3(15, seed, 4); g.mul(0.80 + 0.32 * n); g.rough += 0.22 * (g.n3(60, seed + 3, 3) - 0.45); g.wear = max(g.wear, 1.0)
    if brush: s = g.n2(30, 1400, seed + 9, 2); g.rough += brush * (s - 0.5); g.h += 0.00006 * s
    return g
def wood(g, c='#6a4026', c2='#3c2214', seed=0, along='v'):
    a, b = (g.mu, g.mv) if along == 'v' else (g.mv, g.mu); q = np.stack([a * 90 + 2.0 * noise(np.stack([a * 8, b * 3], 1), 1, seed, 2), b * 4], 1); r = noise(q, 1, seed, 4); r2 = noise(np.stack([a * 420, b * 9], 1), 1, seed + 2, 2); g.fill(g.ramp(r * 0.75 + r2 * 0.25, c2, c), 0.62); g.h += 0.0004 * r2 + 0.0003 * r; g.wear = max(g.wear, 0.4); return g
def glaze(g, c, c2, t=None, seed=0, crack=True, rough=0.14):
    """釉面：深浅流动、开片细纹"""
    n = g.n3(5, seed, 4); t = g.v if t is None else t; g.fill(g.ramp(np.clip(t * 0.7 + n * 0.5 - 0.1, 0, 1), c, c2), rough); d = g.n3(24, seed + 1, 3); g.mul(0.88 + 0.24 * d)
    if crack: e = cells(g.P + 0.004 * np.stack([g.n3(60, 1, 2), g.n3(60, 2, 2), g.n3(60, 3, 2)], 1), 42, seed); m = ss(0.045, 0.0, e[:, 1] - e[:, 0]); g.mix(m * 0.42, '#123038', rough=0.3, h=-0.0002)
    g.wear = max(g.wear, 0.35); return g
def clay(g, c='#b5683f', seed=0):
    n = g.n3(10, seed, 5); g.fill(g.ramp(n, '#7c4128', c, '#d08a5a'), 0.88); p = cells(g.P, 190, seed); g.h -= 0.0008 * ss(0.32, 0.10, p[:, 0]) * (p[:, 2] > 0.55); g.h += 0.0010 * g.n3(70, seed + 1, 4); g.mul(0.9 + 0.2 * g.n3(90, seed + 4, 3)); return g
def jade(g, c='#7fc9a8', c2='#dff3e6', seed=0): n = g.n3(22, seed, 4); g.fill(g.ramp(n, c, c2), 0.16); g.mul(0.9 + 0.2 * g.n3(60, seed, 3)); return g


def trim(g, d, w, c, c2=None, img=None, iw=None, along=None, metal=1.0, rough=0.32, h=0.0009, line=0.0022, lc='#f0c860', seed=0):
    """镶边：d 为到边缘的距离（米），w 为宽度。c 底色，img 沿边连续的花纹，两侧各一条细金线"""
    m = ss(w + 0.0006, w - 0.0006, d); n = g.n3(30, seed, 3); base = hx(c) * (0.85 + 0.3 * n[:, None]); g.mix(m, base, rough=0.5, metal=0.0, h=h * 0.6)
    if img is not None:
        a = g.mu if along is None else along; p = sample(img, a / iw, np.clip(d / w, 0, 1)); g.mix(m * p, hx(c2) * (0.8 + 0.4 * n[:, None]), rough=rough, metal=metal, h=h)
    for q in (line * 0.6, w - line * 0.5): b = ss(line * 0.65, line * 0.40, np.abs(d - q)); g.mix(b, hx(lc) * (0.82 + 0.36 * n[:, None]), rough=0.26, metal=1.0, h=h * 1.6)
    return m
def stitch(g, d, at, along, c='#e8d8b0', p=0.006, w=0.0007): m = ss(w, w * 0.5, np.abs(d - at)) * (np.abs((along / p) % 1 - 0.5) < 0.32); g.mix(m, c, rough=0.7, metal=0, h=0.0005); g.mix(ss(w * 3, w, np.abs(d - at)) * 0.35, '#000000'); return m
def fringe(x, w=0.004): return 0.5 + 0.5 * np.cos(x / w * TAU)


# —— 皮肤 ——
def skin(g, base, H=None, warm=0.35, seed=0, pores=1.0, decal=None, fuv=None, fm=None, tan=None):
    """肤色：大面积冷暖变化、关节泛红、细毛孔；decal 为脸部彩绘"""
    n = g.n3(14, seed, 4); n2 = g.n3(5, seed + 7, 3); b = hx(base); g.fill(b, 0.46); red = b * np.array([1.02, 0.80, 0.74]); w = np.zeros(g.n, np.float32)
    if H is not None:
        J = H.J
        for k, r in (('foreL', .055), ('foreR', .055), ('shinL', .07), ('shinR', .07), ('footL', .05), ('footR', .05), ('clavL', .05), ('clavR', .05)): w += np.exp(-((g.P - J[k]) ** 2).sum(1) / r ** 2) * 0.7
        for s in 'LR':
            for i in '2345': w += np.exp(-((g.P - J[f'f{i}3{s}']) ** 2).sum(1) / .016 ** 2) * 0.8 + np.exp(-((g.P - J[f'f{i}1{s}']) ** 2).sum(1) / .014 ** 2) * 0.45
    g.mix(np.clip(w, 0, 1) * warm * 1.3, red); g.mul(0.955 + 0.06 * n + 0.04 * n2); g.mix((n2 - 0.5) * 0.5, red)
    e = cells(g.P, 900, seed); g.h += 0.00006 * pores * ss(0.1, 0.5, e[:, 0]); g.rough += 0.08 * (g.n3(60, seed, 2) - 0.5)
    if decal is not None: d = sample(decal.astype(np.float32) / 255, fuv[:, 0], fuv[:, 1], False); g.mix(d[:, 3] * fm, d[:, :3]); g.rough -= 0.10 * fm * d[:, 3] * 0.5
    g.aok = 0.55; g.cav = 0.18; return g


def hair(g, c0, c1, c2=None, seed=0, lines=1.0, rough=0.36, wl=0.0052, hi=0.30):
    """发丝：沿长度方向的细丝，根部深、发梢浅；明暗差压得柔和，远看是一片头发，近看才见丝"""
    u = g.mu / wl; q = np.stack([u, g.mv * 3.0], 1); s = noise(q, 1, seed, 2); s2 = noise(np.stack([u * 2.4, g.mv * 5.0], 1), 1, seed + 5, 2); s3 = noise(np.stack([u * 0.28, g.mv * 2.0], 1), 1, seed + 9, 2); f = np.clip((s * 0.40 + s2 * 0.20 + s3 * 0.40 - 0.5) * 1.5 + 0.5, 0, 1)
    g.fill(g.ramp(np.clip(g.v * 1.0 + (f - 0.5) * 0.30, 0, 1), *([c0, c1] if c2 is None else [c0, c1, c2])), rough); g.mul(0.80 + 0.42 * f * lines + (1 - lines) * 0.21); g.h += 0.0011 * f * lines; band = np.exp(-((g.v - 0.24) / 0.13) ** 2) * hi; g.mul(1 + band * (0.4 + f)); g.rough += 0.12 * (0.5 - f); g.aok = 0.85; g.cav = 0.55; return g


def mountains(g, x, y, H=0.40, c=('#c3ccd8', '#8a96a8', '#4c5668', '#1c222e'), seed=3, period=None, k=1.0, mist='#f4f6f8'):
    """水墨远山：x 横向米数，y 离下摆的高度（米），H 最远一层的高度；近处的山浓、远处的淡，山脚化进雾里"""
    n = len(c)
    for i, col in enumerate(c):
        f = i / max(1, n - 1); s = seed + i * 7; X = np.asarray(x, float) if period is None else np.asarray(x, float) % period; q = np.stack([X * (7 + 5 * f), np.full(len(X), s * 1.7)], 1); r = noise(q, 1, s, 5); r2 = noise(np.stack([X * 38, np.full(len(X), s * 3.1)], 1), 1, s + 2, 3); h = H * (1 - 0.74 * f) * (0.52 + 0.95 * (r - 0.18)) + 0.020 * (r2 - 0.5)
        m = ss(0.0035, -0.0035, y - h); wash = noise(np.stack([X * 16, y * 30, np.full(len(X), s * 1.0)], 1), 1, s + 5, 4); fade = 0.22 + 0.78 * ss(h - (0.20 - 0.07 * f), h - 0.004, y) if f < 0.99 else 0.75 + 0.25 * ss(h - 0.12, h, y); g.mix(m * k, mist if f < 0.99 else hx(col)); g.mix(m * np.clip(fade * (0.72 + 0.5 * wash), 0, 1) * k, col, rough=0.6)
    return g


def splash(g, x, y, seed=5, n=9, W=1.0, H=0.6, c='#1a1f2a', s=0.05, k=1.0):
    """墨点：一滩主墨带飞溅的小点"""
    rng = np.random.default_rng(seed); w = noise(np.stack([x * 30, y * 30, np.full(len(x), 3.0)], 1), 1, seed, 3) - 0.5
    for i in range(n):
        cx, cy, r = rng.random() * W, rng.random() * H, s * (0.25 + 0.9 * rng.random() ** 2); d = np.hypot(x - cx, (y - cy) * 0.8) + w * r * 1.1; g.mix(ss(r, r * 0.86, d) * k, c, rough=0.45)
        for j in range(5): a = rng.random() * TAU; q = r * (1.25 + 1.0 * rng.random()); rr = r * (0.06 + 0.12 * rng.random()); g.mix(ss(rr, rr * 0.7, np.hypot(x - cx - math.cos(a) * q, y - cy - math.sin(a) * q)) * k, c, rough=0.45)
    return g
