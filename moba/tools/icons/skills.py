"""技能图标：每位英雄四张（被动加三招），再加召唤师技能和几个通用按钮。每个函数摆一个场景，返回背景和后期的参数。"""
from lib import *
from paint import lin

A = {}
def icon(k):
    def f(g): A[k] = g; return g
    return f


# —————————————————— 常用材质 ——————————————————
iron = lambda **k: metal('#5a6274', '#272b36', .38, noise=5, amt=.9, edge='#d4e4ff', bump=.30, **k)
edgem = lambda c='#eaf0ff', c2='#8c9cc0', **k: surf(c, c2, .20, metal=.35, noise=4, amt=.5, edge='#ffffff', ek=1.2, coat=1, bump=.05, dirt=.35, **k)
steel = lambda c='#b4bece', **k: metal(c, '#5e687a', .20, noise=4, amt=.6, edge='#ffffff', bump=.10, **k)
brass = lambda **k: metal('#eaa83a', '#8a4e14', .24, noise=5, amt=.7, edge='#fff2b8', bump=.14, **k)
bronze = lambda **k: metal('#c08a34', '#4e3a1c', .34, noise=4, amt=.85, edge='#ffe6a0', bump=.28, **k)
wood = lambda c='#7a4420', c2='#38190a', **k: surf(c, c2, .55, noise=7, amt=.9, edge='#d8925a', bump=.35, **k)
clay = lambda c='#b8683a', c2='#6e3418', rough=.38, **k: surf(c, c2, rough, noise=3, amt=.95, edge='#ffc894', coat=.45, bump=.45, **k)
paper = lambda c='#fff4e6', c2='#e8cdb4', **k: surf(c, c2, .75, noise=6, amt=.4, edge='#ffffff', dirt=.35, bump=.06, sss=.2, **k)
silk = lambda c, c2, **k: surf(c, c2, .38, noise=3, amt=.8, edge='#ffffff', ek=.35, sheen=.6, bump=.05, coat=.3, **k)
glaze = lambda c='#6fd8bc', c2='#1f8a74', **k: surf(c, c2, .10, noise=2.2, amt=1, edge='#eafff6', coat=1, bump=.05, dirt=.5, **k)
def molten(k=6, c='#ff7a10', c2='#ffe07a', dark='#2a120a', scale=2.4, th=(.46, .60)):
    """烧红的铁：暗壳上裂开亮缝"""
    def t(M): n = M.noise(scale, 8, .7, 1.2); return M.ramp(n, [(th[0], '#1c0c08'), (th[1], dark)])
    M = Mat('molten'); p = M.n('ShaderNodeBsdfPrincipled'); M.l(p.outputs[0], M.out.inputs[0]); n = M.noise(scale, 8, .68, 1.0); h = M.ramp(n, [(th[0] - .10, 1.), (th[1], 0.)]); M.l(M.mix(h, dark, '#5a2010'), p.inputs['Base Color']); p.inputs['Roughness'].default_value = .5; p.inputs['Metallic'].default_value = .4
    M.l(M.mix(M.math('POWER', h, 2.2), c, c2), p.inputs['Emission Color']); M.l(M.math('MULTIPLY', M.math('POWER', h, 1.3), k), p.inputs['Emission Strength']); b = M.n('ShaderNodeBump'); b.inputs['Strength'].default_value = .6; b.inputs['Distance'].default_value = .03; M.l(n, b.inputs['Height']); M.l(b.outputs[0], p.inputs['Normal']); return M.m
def liquid(c, deep, e=.35, **k): return surf(c, deep, .05, noise=1.6, amt=1, edge='#f4ffe0', ek=.7, coat=1, bump=.05, dirt=.85, emit=c, es=e, **k)


# —————————————————— 特效图片当布景 ——————————————————
_np = {}
def arr(k):
    if k not in _np: _np[k] = np.load(f'{VFX}/{k}.npy' if not k == 'marks' else f'{VFX}/marks.npz')
    return _np[k]
def rgba(col, a): return np.concatenate([col, a[..., None]], -1)
def flame(i, c='#ff7a14', c2='#ffd860', dk='#7a1404'):
    f = arr('fire')[i]; a = f[..., 0]; g = np.maximum(a, .03); h = np.clip(f[..., 1] / g, 0, 1)[..., None]; return rgba(lin(dk) * (1 - h) + lin(c) * h * 1.6 + lin(c2) * h ** 3 * 2.4, np.clip(a * 1.1, 0, 1))
def boom(i, c='#ff7a14', c2='#4a3a34', hot='#ffd890'):
    f = arr('boom')[i]; a = f[..., 0]; g = np.maximum(a, .03); h = np.clip(f[..., 1] / g, 0, 1)[..., None]; l = np.clip(f[..., 2] / g, 0, 1)[..., None]; return rgba(lin(c2) * (.1 + 1.1 * l) * (1 - h * .8) + lin(c) * (h * .8 + h * h * 1.2) + lin(hot) * h ** 3 * 1.8, np.clip(a, 0, 1))
def tear(c='#ff8a20', mid='#ffd060', core='#fff8d0', dk='#c02808', bend=.12, seed=1):
    """一朵灯火：水滴形，外红里黄，芯子最亮"""
    n = 256; y, x = np.mgrid[0:n, 0:n]; x, y = x / 127.5 - 1, 1 - y / 127.5; t = np.clip((y + .92) / 1.84, 0, 1); cx = bend * np.sin(t * 3.0 + seed) * t; w = .46 * np.sin(np.clip(t, 0, 1) ** .62 * PI) ** .9 * (1 - .35 * t); d = np.abs(x - cx) / np.maximum(w, .004); a = np.clip((1 - d) / .16, 0, 1) * (np.abs(y) < .92); u = np.clip(1 - d, 0, 1) * np.clip(1.25 - t * 1.05, 0, 1); b = np.clip(1 - np.hypot((x - cx) / .30, (y + .42) / .52), 0, 1); u = np.clip(u * .75 + b * .75, 0, 1)[..., None]; return rgba(lin(dk) * (1 - u) + lin(c) * np.clip(u * 2.2, 0, 1) * 1.1 + lin(mid) * np.clip(u * 2 - .5, 0, 1) * 1.3 + lin(core) * np.clip(u * 3 - 1.7, 0, 1) * 1.6, a * np.clip(.25 + u[..., 0] * 2.2, 0, 1))
def _vn(x, y, seed):
    r = np.random.default_rng(seed).random((256, 256)); xi, yi = np.floor(x).astype(int), np.floor(y).astype(int); fx, fy = x - xi, y - yi; fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy); a = lambda i, j: r[(yi + j) % 256, (xi + i) % 256]; return (a(0, 0) * (1 - fx) + a(1, 0) * fx) * (1 - fy) + (a(0, 1) * (1 - fx) + a(1, 1) * fx) * fy
def fbm(x, y, seed=0, o=4): return sum(_vn(x * 2 ** i + i * 17.3, y * 2 ** i + i * 9.1, seed + i) * .5 ** i for i in range(o)) / sum(.5 ** i for i in range(o))
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def blaze(kind='jet', c='#ff5a08', hot='#ffb02c', core='#fff0b8', dk='#8a1004', seed=1, w=(.16, .75), lick=.75, n=384, cool=0.0):
    """画出来的火：一条条火舌，外圈暗红，往里橙、黄、白。jet 从下往上喷，w 是根部和顶上的半宽；ball 从中间往外卷。cool 越大越只剩橙红"""
    y, x = np.mgrid[0:n, 0:n]; X, Y = x / (n - 1) * 2 - 1, 1 - y / (n - 1) * 2
    if kind == 'ball': r = np.hypot(X, Y); a = np.arctan2(Y, X) + .55 * r + (fbm(X * 2 + 5, Y * 2 + 5, seed + 50, 3) - .5) * r; s = r; cx, cy = np.cos(a), np.sin(a); T, T2, D = fbm(cx * 2.1 + 9, cy * 2.1 + 9 + r * .5, seed, 3), fbm(cx * 5 + 9, cy * 5 + 9 + r * .8, seed + 7, 2), fbm(cx * 4 + 3 + r * 2, cy * 4 + 3 - r * 2, seed + 3, 4); L = .42 + lick * np.clip((T - .32) * 2.2, 0, 1) ** 1.4 + .14 * (T2 - .5)
    else: s = (Y + .94) / 1.94; q = X / np.maximum(w[0] + (w[1] - w[0]) * np.clip(s, 0, 1), .02) + 1.3 * (fbm(X * 1.7 + 4, s * 2.6 + 3, seed + 50, 3) - .5) * ss(.05, .9, s); T, T2, D = fbm(q * 1.9 + 9, s * .7 + 2, seed, 3), fbm(q * 5 + 9, s * 1.2 + 4, seed + 7, 2), fbm(q * 3.2 + 3, s * 2.2 + 3, seed + 3, 4); L = (1 - np.clip(np.abs(q), 0, 1) ** 2.4) * (.40 + lick * np.clip((T - .28) * 2.1, 0, 1) ** 1.3 + .16 * (T2 - .5))
    I = np.where(L > .03, 1 - np.abs(s) / np.maximum(L, .03) - np.clip(-s, 0, 1) * 9, -1); I = I + (D - .5) * .62 * ss(0, .35, I); e = lambda a, b: ss(a, b, I * (1 - cool))[..., None]; col = lin(dk) * .7 + (lin(c) - lin(dk) * .7) * e(.02, .16); col = col + (lin(hot) * 1.4 - col) * e(.36, .60); col = col + (lin(core) * 2.0 - col) * e(.74, .98); return rgba(col, ss(.0, .07, I))
def jet(p, L, ang, st=1.15, w=(.16, .75), **k):
    """从 p 朝 ang 方向喷出一条火，长 L"""
    return card(blaze('jet', w=w, **k), (p[0] + cos(ang) * L * .47, p[1] + sin(ang) * L * .47, p[2]), L / 2, ang - PI / 2, st=st)
def fire(p, s, r=0.0, st=1.15, **k): return card(blaze('ball', **k), p, s, r, st=st)
def splash(i, c, hi='#ffffff', dk=None):
    f = arr('splash')[i]; a = f[..., 0]; g = np.maximum(a, .03); l = np.clip(f[..., 2] / g, 0, 1)[..., None]; s = np.clip(f[..., 1] / g, 0, 1)[..., None]; return rgba(lin(dk or c) * .3 * (1 - l) + lin(c) * (.15 + l) + lin(hi) * s * 1.2, np.clip(a, 0, 1))
def mark(i, c, c2=None, k=1.6):
    m = arr('marks')[str(i)]; a, l = m[..., 0], m[..., 1]; n = m.shape[0]; y, x = np.mgrid[0:n, 0:n]; r = np.clip(np.hypot(x / n * 2 - 1, y / n * 2 - 1), 0, 1)[..., None]; q = lin(c) * (1 - r) + lin(c2 or c) * r; return rgba(q * (.4 + k * l[..., None]), np.clip(a * 1.2, 0, 1))
def ringfx(i, c, c2): f = arr('swirl')[i]; a = f[..., 0]; l = np.clip(f[..., 1] / np.maximum(a, .03), 0, 1)[..., None]; return rgba(lin(c2) * .5 + lin(c) * (.3 + 1.4 * l), np.clip(a, 0, 1))
def halo(c, p=(0, 0, -.6), s=1.0, k=1.0):
    n = 128; y, x = np.mgrid[0:n, 0:n]; r = np.hypot(x / 63.5 - 1, y / 63.5 - 1); a = np.clip(1 - r, 0, 1) ** 1.8; return card(rgba(np.ones((n, n, 3)) * lin(c) * k, a * .9), p, s)
def star4(p, s, c='#ffffff', k=8, r=0):
    """十字星闪"""
    n = 256; y, x = np.mgrid[0:n, 0:n]; x, y = x / 127.5 - 1, y / 127.5 - 1; q = np.exp(-(np.hypot(x, y) / .10) ** 2) + .9 * np.exp(-(np.abs(y) / .018)) * np.clip(1 - np.abs(x), 0, 1) ** 3 + .9 * np.exp(-(np.abs(x) / .018)) * np.clip(1 - np.abs(y), 0, 1) ** 3 + .25 * np.exp(-np.hypot(x, y) / .16); q = np.clip(q, 0, 1.4); return card(rgba(np.ones((n, n, 3)) * lin(c) * k * q[..., None] ** 1.3, np.clip(q, 0, 1)), p, s, r)
def slash(c, c2, r=.9, at=(0, 0, .3), face=0.0, span=1.1, w=.34, k=2.6, sy=1.0, rot=None, hot=None, seed=1, streak=26, flip=False):
    """月牙形的刀光：外沿一道亮线，往里化成一丝一丝。face 朝向，span 半张角"""
    n = 384; y, x = np.mgrid[0:n, 0:n]; x, y = (x / (n - 1) * 2 - 1) * 1.12, -(y / (n - 1) * 2 - 1) * 1.12; q = np.hypot(x, y); a = np.arctan2(y, x); u = np.clip(a / span, -1, 1); u = -u if flip else u; tp = np.clip(1 - np.abs(u) ** 2.2, 0, 1) * (.35 + .65 * np.clip(.5 + u * .6, 0, 1)); W = np.maximum(w * tp, 1e-3); d = (1 - q) / W; g = np.random.default_rng(seed); ns = np.interp(np.clip(q, 0, 1.2) * streak * 3, np.arange(streak * 4), g.random(streak * 4)); n2 = np.interp((a + PI) * 9, np.arange(60), g.random(60))
    al = (d > 0) * np.clip(1 - d, 0, 1) ** 1.3 * np.clip(.28 + 1.0 * ns + .2 * n2 - .45 * d, 0, 1); ed = np.exp(-((1 - q - W * .05) / (.012 + .02 * tp)) ** 2) * (tp > .02) * np.sqrt(tp); al = al * (np.abs(a) < span); ed = ed * (np.abs(a) < span) * .8; hc = lin(hot) if hot else lin(c) * .45 + .5; h = np.clip(1 - d * 1.6, 0, 1)[..., None]
    col = lin(c2) * (1 - h) + lin(c) * h; o = card(rgba(col * (k * (.35 + .9 * al[..., None])) + hc * ed[..., None] * k * 1.1, np.clip(al * .92 + ed, 0, 1)), at, (r * 1.12, r * 1.12 * sy), face, rot); return o


# —————————————————— 陶垣 ——————————————————
@icon('glaze')
def _():
    studio('#fff4e0', '#60ffd8', '#205a60')
    def crack(M):
        v = M.n('ShaderNodeTexVoronoi', feature='DISTANCE_TO_EDGE'); v.inputs['Scale'].default_value = 5.5; M.l(M.coord('Object'), v.inputs['Vector']); e = M.ramp(v.outputs[0], [(.0, 1.), (.035, 0.)]); return M.mix(e, M.mix(M.ramp(M.noise(1.7, 5, .6, .6), [(.3, 0.), (.7, 1.)]), '#7ce8cc', '#1c8c78'), '#3a2410')
    def plate_(s, z, m): P = [(0, -1.02), (.42, -.62), (.66, -.05), (.70, .52), (.36, .62), (0, .80), (-.36, .62), (-.70, .52), (-.66, -.05), (-.42, -.62)]; P = smooth_path([(x * s, y * s) for x, y in P], 60, True); o = grid(lambda u, v: (float(P[int(u * 59.999) % 60][0] * v), float(P[int(u * 59.999) % 60][1] * v), z + .30 * s * (1 - (v * .98) ** 2.4)), 60, 16, m, smooth=True, solid=.05); return o
    m = surf('#fff', '#fff', .08, coat=1, edge='#f0fff8', bump=.05, tex=crack); g = brass(); L = []
    for i, (s, z) in enumerate([(1.0, -.34), (.80, .0), (.56, .34)]):
        L.append(plate_(s, z, m)); P = smooth_path([(x * s * 1.0, y * s * 1.0, z + .02) for x, y in [(0, -1.02), (.42, -.62), (.66, -.05), (.70, .52), (.36, .62), (0, .80), (-.36, .62), (-.70, .52), (-.66, -.05), (-.42, -.62)]], 90, True); L.append(tube(np.vstack([P, P[:1]]), .032 * (1.2 if i == 0 else 1), g, 10))
    L.append(ball(.13, (0, .02, .56), liquid('#ff8a28', '#7a2004', .45), 4, (1, 1.2, .7))); join(*L).rotation_euler = (-.12, .42, -.10); lamp((0, -.1, 1.2), '#ffc070', 14); halo('#30d8b0', (0, 0, -1.0), 1.7, .8); sparks(16, ['#a0ffe8', '#ffd890'], spread=1.15, r0=.7)
    return dict(mid='#1c7a74', edge='#061a24', hot='#38c8a8', rays=.5, ray='#50e0c0')


@icon('mud')
def _():
    studio('#ffe6c4', '#ff9a50', '#5a3a50'); g = random.Random(3); B = [(.30, -.22, .1, .40), (.42, -.42, .15, .26), (.10, -.12, .1, .30), (.50, -.12, .0, .24)]
    for i in range(26): t = g.random(); w = .16 + .34 * t; B.append((.12 - t * 1.05 + g.gauss(0, w * .45), -.05 + t * .92 + g.gauss(0, w * .45), g.uniform(-.2, .2), .20 * (1 - t) ** .8 + .035))
    blob(B, clay('#a85c30', '#54240e', rough=.45), .035, .55); ball(.42, (.30, -.24, .14), clay('#b86c3e', '#5e2c14', rough=.55), 6, (1, 1, 1), .20, 1.7, 4)
    for r, z, w in ((.85, -.3, .30), (1.15, -.5, .20)): swoosh([(-1.15, .98, z), (-.55, .62, z), (-.02, .22, z), (.42, -.30, z)] if r < 1 else [(-1.0, .35, z), (-.5, .12, z), (.0, -.25, z), (.30, -.62, z)], lambda t, w=w: w * (.25 + t * .9), '#ffc890', '#a83c0c', 3, streak=9)
    for i in range(16): t = g.random(); ball(g.uniform(.03, .075), (-.75 + 1.5 * g.random(), .85 - 1.5 * g.random(), g.uniform(.1, .5)), clay(), 3, (1, 1.3, 1))
    bits(9, [glaze(), clay('#e09a5a', '#a85a28')], spread=1.1, r=(.04, .10), r0=.55, seed=8, z=.4); sparks(12, '#ffc070', (.3, -.2, .4), 1.0, 4, bias=(2.4, .5))
    return dict(mid='#8a4420', edge='#1c0a08', hot='#e08030', at=(.25, -.15), rays=.35, ray='#ffb060')


@icon('wheel')
def _():
    studio('#ffe8c8', '#ff8a3c', '#4a3444'); w = clay('#c47a48', '#6e3418'); L = [lathe([(.0, .0), (.98, .0), (1.02, -.04), (1.02, -.16), (.92, -.2), (0, -.2)], surf('#6a5648', '#3a2c26', .6, noise=6, amt=.9, edge='#e0b890', bump=.4), 80)]
    P = [(.0, .04), (.36, .02), (.42, .10), (.56, .34), (.60, .56), (.50, .74), (.34, .84), (.33, .92), (.42, 1.0), (.38, 1.02), (.27, .92), (.27, .84), (.42, .72), (.50, .54), (.0, .20)]; L.append(lathe(smooth_path(P, 60), w, 96, lambda a, y: 1 + .022 * sin(y * 34 + a * 1) + .01 * sin(a * 3 + y * 9)))
    for k, (r, y, c) in enumerate([(.74, .12, '#ffb060'), (.86, .42, '#ff9040'), (.70, .78, '#ffc880')]): Q = [(r * cos(a) * (1 + .12 * i / 80), y + .10 * sin(a * .5), r * sin(a) * (1 + .12 * i / 80)) for i, a in enumerate(np.linspace(k * 2.1, k * 2.1 + 4.6, 81))]; o = ribbon(Q, lambda t: .06 * (.1 + t), swoosh_mat(c, '#c8380c', 5, 5), (0, 1, .01) if k == 5 else (lambda t: (0, 0, 1)), nv=5, tw=None); L.append(o)
    g = random.Random(6)
    for i in range(20): a = g.uniform(0, TAU); r = g.uniform(.72, 1.15); L.append(ball(g.uniform(.03, .07), (r * cos(a), g.uniform(.05, .9), r * sin(a)), w, 3, (1.7, .8, 1)))
    join(*L).rotation_euler = (.62, 0, -.10); L[0].parent.location = (0, -.42, 0); m = card(mark(0, '#ffd090', '#ff5a10', 2.6), (0, -.50, 0), 1.55); m.rotation_euler = (.62 - PI / 2, 0, 0); lamp((0, -.3, 1.0), '#ff8a30', 16); sparks(20, ['#ffc070', '#ff7a20'], spread=1.15, r0=.6)
    return dict(mid='#8a3c1c', edge='#1a0808', hot='#ff8a30', at=(0, -.2), rays=.25, ray='#ff9a50')


@icon('kiln')
def _():
    studio('#ffd8b0', '#ff7a30', '#3a2a4a', k=.75)
    def brick(M):
        q = M.n('ShaderNodeTexBrick'); q.inputs['Color1'].default_value = hexc('#b06a48', 1); q.inputs['Color2'].default_value = hexc('#7c402a', 1); q.inputs['Mortar'].default_value = hexc('#4a2618', 1); q.inputs['Scale'].default_value = 1; q.inputs['Mortar Size'].default_value = .0035; q.inputs['Brick Width'].default_value = .044; q.inputs['Row Height'].default_value = .052; q.inputs['Bias'].default_value = -.2; M.l(M.coord('UV'), q.inputs[0]); return M.mix(M.math('MULTIPLY', M.noise(5, 6), .7), q.outputs[0], '#3a1a10', 'MULTIPLY')
    b = surf('#fff', '#fff', .7, tex=brick, edge='#ffb078', bump=.35); P = [(1.0, 0), (1.02, .25), (.96, .55), (.80, .85), (.56, 1.08), (.30, 1.20), (.26, 1.24), (.27, 1.50), (.22, 1.52), (.20, 1.22)]; d = lathe(smooth_path(P, 40), b, 96); L = [d]
    # 窑门：一圈砖拱，里面是火
    for i in range(9): a = PI * i / 8; L.append(put(ball(.10, (cos(a) * .40, .12 + sin(a) * .42, .99), clay('#c87a4a', '#8a4020'), 2, (1, .7, .9), .05), r=(0, 0, a)))
    f = grid(lambda u, v: ((u - .5) * .74, v * (.18 + .38 * math.sqrt(max(0, 1 - (u * 2 - 1) ** 2))), 1.02), 24, 8, glow('#ff9a20', 9, '#ff9a20')); L.append(f); join(*L).rotation_euler = (.16, -.30, 0); d.parent.location = (.06, -.86, -.55); d.parent.scale = (.96, .96, .96)
    jet((-.30, -.62, .64), 1.05, PI / 2 + .10, w=(.42, .30), seed=4); jet((-.12, -.60, .68), .62, PI / 2 - .5, w=(.34, .22), seed=9); jet((-.50, -.60, .66), .60, PI / 2 + .55, w=(.34, .22), seed=12); jet((.06, .50, -.2), .92, PI / 2 - .18, w=(.26, .30), seed=6)
    lamp((-.25, -.4, 1.5), '#ff7a18', 40); sparks(38, ['#ffd070', '#ff6a10'], (-.1, -.2, .8), 1.25, 3, s=(.007, .022), r0=.2, bias=(1.6, .8))
    return dict(mid='#7a2410', edge='#120608', hot='#ff7a20', at=(-.1, -.1), rays=.3, ray='#ff8a30')


# —————————————————— 铃霜 ——————————————————
def bellobj(s=1.0, m=None, band=True):
    m = m or bronze(); P = [(.0, .98), (.22, .97), (.36, .92), (.46, .80), (.52, .55), (.56, .25), (.64, -.10), (.78, -.38), (.92, -.52), (.95, -.58), (.90, -.62), (.74, -.50), (.52, -.14), (.44, .24), (.40, .55), (.0, .80)]; L = [lathe([(a * s, b * s) for a, b in smooth_path(P, 70)], m, 96)]
    if band:
        for y, r in ((.40, .545), (.02, .615), (-.30, .74)): L.append(lathe([(r * s, (y - .025) * s), ((r + .03) * s, (y - .012) * s), ((r + .03) * s, (y + .012) * s), (r * s, (y + .025) * s)], brass(), 80))
        for row, (y, r) in enumerate(((.20, .575), (-.14, .665))):
            for i in range(14): a = i / 14 * TAU; L.append(ball(.045 * s, (r * s * sin(a), y * s, r * s * cos(a)), brass(), 3, (1, 1, .8)))
    P = [(.16 * cos(a) * s, (1.10 + .16 * sin(a)) * s, 0) for a in np.linspace(-.5, PI + .5, 24)]; L.append(tube(P, .05 * s, m, 12)); return L


@icon('note')
def _():
    studio('#fff0d8', '#7ae0ff', '#28507a'); L = bellobj(.62); L.append(ball(.11, (0, -.42, 0), brass(), 4)); L.append(tube([(0, .15, 0), (0, -.42, 0)], .02, iron(), 8)); r = silk('#e0344c', '#7a0c20'); L += [ribbon(smooth_path([(0, .78, 0), (.18, 1.05, .1), (.02, 1.22, 0), (-.16, 1.02, -.1), (0, .78, 0)], 40), .05, r, (0, 0, 1)), ribbon(smooth_path([(0, .78, .05), (-.28, .72, .2), (-.42, .42, .15), (-.62, .30, .1), (-.70, .02, .0)], 40), lambda t: .07 * (1.1 - .4 * t), r, (0, .3, 1))]; join(*L).rotation_euler = (.25, -.2, .42); L[0].parent.location = (.02, -.05, 0)
    for i, q in enumerate((.74, .98, 1.24)):
        for s in (0, PI): slash('#90f4ff', '#1470e0', q, (.05, -.16, -.2 - i * .1), s - .1, .62 - i * .06, .16, 2.4 - i * .4, seed=i + 5)
    star4((-.30, .30, .8), .30, '#fff0c0', 6); sparks(18, ['#a0f8ff', '#ffe0a0'], spread=1.15, r0=.6)
    return dict(mid='#1c5a86', edge='#050c20', hot='#40b8d8', rays=.3, ray='#80e0ff')


@icon('wave')
def _():
    studio('#fff0d8', '#50d0ff', '#20406a'); L = bellobj(.50); L.append(ball(.09, (0, -.34, .02), brass(), 4)); join(*L).rotation_euler = (.5, .25, 1.05); L[0].parent.location = (-.60, .50, 0)
    for i, (q, c, c2) in enumerate([(.62, '#c0fbff', '#18a8ff'), (1.0, '#68dcff', '#1078f0'), (1.42, '#38b4ff', '#0c48c0')]): slash(c, c2, q, (-.62, .56, .25 - i * .1), -PI / 4, .86, .34 - i * .03, 2.4 - i * .3, seed=i + 2)
    g = random.Random(4); ice = surf('#d0f4ff', '#58b8f0', .05, noise=3, amt=.7, coat=1, edge='#ffffff', trans=.3, emit='#60c8ff', es=.6, bump=.05)
    for i in range(18): a = -PI / 4 + g.gauss(0, .5); d = g.uniform(.6, 1.6); shard(g.uniform(.03, .08), (-.62 + cos(a) * d, .55 + sin(a) * d, g.uniform(.1, .6)), ice, i, .4, 4)
    star4((-.42, .30, .7), .34, '#fff0c0', 6); sparks(18, '#a0e8ff', (-.6, .5, .3), 1.9, 2, bias=(-PI / 4, .5), r0=.5)
    return dict(mid='#1a4e8c', edge='#040a1e', hot='#48b8f0', at=(-.35, .3), rays=.35, ray='#70d0ff')


@icon('bell')
def _():
    studio('#ffeccc', '#60c8ff', '#284a78'); L = bellobj(.80); join(*L).rotation_euler = (.16, .3, 0); L[0].parent.location = (0, -.10, 0)
    M = Mat('dome'); fr = M.n('ShaderNodeLayerWeight'); fr.inputs[0].default_value = .32; e = M.n('ShaderNodeEmission'); M.l(M.mix(M.math('POWER', fr.outputs[1], 3), '#1058e0', '#80e4ff'), e.inputs[0]); e.inputs[1].default_value = 1.7; t = M.n('ShaderNodeBsdfTransparent'); x = M.n('ShaderNodeMixShader'); n = M.noise(2.4, 5, .6, 1.2); M.l(M.math('MULTIPLY', M.math('POWER', fr.outputs[1], 3.4), M.math('ADD', M.math('MULTIPLY', n, 1.5), .15), clamp=True), x.inputs[0]); M.l(t.outputs[0], x.inputs[1]); M.l(e.outputs[0], x.inputs[2]); M.l(x.outputs[0], M.out.inputs[0]); o = ball(1.08, (0, -.02, 0), M.m, 5); o.visible_shadow = False
    q = card(mark(1, '#c0f4ff', '#2a90ff', 2.4), (0, -.82, 0), 1.25); q.rotation_euler = (.42 - PI / 2, 0, 0); star4((.36, .52, .9), .34, '#ffffff', 6); star4((-.62, .64, .7), .26, '#a0f0ff', 5); lamp((0, -.9, .9), '#40b8ff', 14); sparks(16, ['#b0f0ff', '#ffe8b0'], spread=1.15, r0=.8)
    return dict(mid='#1c5290', edge='#050a20', hot='#4ab0f0', rays=.6, ray='#80d8ff')


@icon('gong')
def _():
    studio('#ffe8c4', '#70c8ff', '#2c3c78', k=1.1); L = bellobj(.86); join(*L).rotation_euler = (.30, .3, -.16); L[0].parent.location = (.02, .16, -.1); g = random.Random(8); ice = surf('#e0f8ff', '#4aa8f0', .06, noise=3, amt=.8, coat=1, edge='#ffffff', emit='#50b8ff', es=.8, bump=.08)
    q = card(mark(1, '#e0fcff', '#2a80ff', 3.0), (0, -.62, .1), 1.7); q.rotation_euler = (.50 - PI / 2, 0, .2)
    for i in range(15): a = i / 15 * TAU + g.uniform(-.15, .15); r = g.uniform(.82, 1.05); h = g.uniform(.18, .42) * (1.25 if sin(a) < 0 else .8); o = lathe([(0, h), (.05, h * .55), (.075, 0)], ice, 5, smooth=False); o.location = (cos(a) * r, -.62 + sin(a) * r * .42, .1 - sin(a) * r * .8); o.rotation_euler = (.3 - sin(a) * .5, 0, -cos(a) * .75)
    for a in (.25, PI - .25): slash('#a0ecff', '#1c70f0', 1.12, (0, -.10, -.3), a, .75, .20, 2.2, seed=9)
    star4((0, -.42, .9), .8, '#d0f4ff', 8); lamp((0, -.6, 1.1), '#60c8ff', 30); sparks(26, ['#c0f0ff', '#ffffff'], (0, -.45, .5), 1.2, 6, r0=.3, bias=(PI / 2, 1.1))
    return dict(mid='#1e4a96', edge='#050820', hot='#60c0ff', at=(0, -.3), rays=.9, ray='#90dcff')


# —————————————————— 铁昀 ——————————————————
def hammerobj(hot=0.0, m=None, h=None):
    """八角锤：锤头横着，两面有箍，柄往下"""
    m = m or iron(); L = []
    for sx in (1, -1): o = lathe([(.0, .02), (.30, .02), (.33, .08), (.33, .16), (.27, .22), (.27, .40), (.34, .46), (.38, .52), (.38, .66), (.34, .72), (.0, .72)], m, 8, smooth=False, bev=.018); o.rotation_euler = (0, 0, -PI / 2 * sx); L.append(o)
    for x in (-.60, -.13, .13, .60): r = .40 if abs(x) > .3 else .335; o = lathe([(r - .02, -.045), (r + .02, -.035), (r + .02, .035), (r - .02, .045)], brass(), 8, smooth=False, bev=.01); o.rotation_euler = (0, 0, PI / 2); o.location = (x, 0, 0); L.append(o)
    L.append(ball(.15, (0, 0, .30), liquid('#ff6a18', '#7a1404', .9), 4, (1, 1, .55))); L.append(lathe([(.16, .30), (.20, .33), (.20, .36), (.16, .38)], brass(), 24)); L[-1].rotation_euler = (PI / 2, 0, 0); L.append(tube([(0, -.25, 0), (0, -1.9, 0)], .075, h or wood('#7a3a20', '#30140a'), 16))
    for y in (-.42, -.62, -.82): L.append(lathe([(.08, y - .03), (.10, y - .02), (.10, y + .02), (.08, y + .03)], brass(), 24))
    return join(*L)


@icon('heat')
def _():
    studio('#ffd8b0', '#ff7a30', '#4a2430', k=.7); o = hammerobj(m=molten(3.4, '#ff4a06', '#ffc040', '#2a1210', 2.3, (.42, .56))); o.rotation_euler = (.25, -.55, .42); o.location = (.02, -.10, 0); o.scale = (.98, .98, .98)
    for i, (x, y, s, r) in enumerate([(-.42, .42, .60, .2), (.08, .62, .66, -.05), (.50, .60, .56, -.25), (-.05, .30, .45, .1)]): card(flame(3 + i, '#ff6a10', '#ffe070'), (x, y, -.45 + (.95 if i == 3 else 0)), s, r, st=1.1 if i < 3 else .8)
    lamp((0, .2, 1.0), '#ff6a18', 18); sparks(40, ['#ffd070', '#ff7a20'], (0, .1, 0), 1.2, 2, bias=(PI / 2, .9), r0=.2)
    return dict(mid='#8a2408', edge='#140506', hot='#ff6a10', rays=.4, ray='#ff8a40')


@icon('hammer')
def _():
    studio('#ffe8d0', '#ff8a4a', '#40304a'); slash('#ffb040', '#d82404', 1.22, (.02, -.22, -.25), PI * .30, 1.35, .46, 2.6, seed=3, flip=True, hot='#ffd080'); slash('#ff8a20', '#a81404', .92, (.02, -.22, -.35), PI * .34, 1.1, .4, 1.8, seed=8, flip=True)
    o = hammerobj(); o.rotation_euler = (.35, .35, -.95); o.location = (.22, -.12, .1); o.scale = (.98, .98, .98); fire((.60, -.56, .55), .70, .4, seed=8, lick=.62); fire((.60, -.56, -.2), .95, 1.4, seed=2, lick=.7, cool=.3, st=.7); star4((.55, -.45, .95), .75, '#ffd080', 7); lamp((.5, -.5, 1.1), '#ff8a30', 26); bits(9, [iron(), molten()], (.45, -.45, .4), .9, (.04, .09), 3, .25, z=.3); sparks(46, ['#ffe090', '#ff8a20'], (.52, -.48, 0), 1.3, 5, r0=.1)
    return dict(mid='#7a2a10', edge='#140608', hot='#ff8020', at=(.3, -.3), rays=.6, ray='#ffa050')


@icon('bellows')
def _():
    studio('#ffe4c4', '#ff8a4a', '#40304a'); L = []; lea = surf('#8a3a24', '#4a180e', .55, noise=8, amt=.9, edge='#e09a70', bump=.4); W = wood('#8a5228', '#40200e'); P = smooth_path([(-1.0, 0), (-.85, .42), (-.45, .58), (.05, .46), (.45, .16), (.55, 0), (.45, -.16), (.05, -.46), (-.45, -.58), (-.85, -.42)], 60, True)
    for sg in (1, -1): q = plate([(x, y) for x, y in P], .10, W, .025); q.location = (0, 0, .34 * sg); q.rotation_euler = (0, .20 * sg, 0); L.append(q)
    for i in range(5): t = (i - 2) / 2.4; k = .93 - .10 * (i % 2); q = plate([(x * k - .02, y * k) for x, y in P], .13, lea, .05); q.location = (0, 0, .26 * t); q.rotation_euler = (0, .15 * t, 0); L.append(q)
    n = lathe([(.0, 0), (.16, 0), (.15, .1), (.09, .30), (.08, .52), (.11, .56), (.11, .62), (.06, .62)], brass(), 32); n.rotation_euler = (0, 0, -PI / 2); n.location = (.50, 0, 0); L.append(n)
    for sx in (1, -1): h = tube([(-.92, 0, .34 * sx), (-1.45, 0, .55 * sx)], .07, W, 14); L.append(h)
    g = lathe([(.0, .09), (.16, .07), (.20, 0), (.16, -.02)], brass(), 32); g.rotation_euler = (PI / 2, 0, 0); g.location = (-.38, 0, .42); L.append(g)
    j = join(*L); j.rotation_euler = (-.55, .32, -.62); j.location = (-.42, .36, 0); j.scale = (.66, .66, .66)
    jet((.12, -.10, .30), 1.75, -PI / 4 + .02, w=(.10, .80), seed=5, lick=.8); jet((.10, -.08, .20), 1.5, -PI / 4 + .42, w=(.10, .55), seed=11, lick=.8, cool=.25, st=.9); jet((.10, -.08, .20), 1.5, -PI / 4 - .42, w=(.10, .55), seed=17, lick=.8, cool=.25, st=.9)
    swoosh([(.0, -.05, .3), (.4, -.38, .4), (1.1, -1.0, .5)], lambda t: .05 + .22 * t, '#ffd070', '#e83808', 3.2, streak=8, tail=-.8); lamp((.5, -.5, 1.2), '#ff8020', 30); sparks(44, ['#ffd880', '#ff7a18'], (0, -.05, 0), 1.6, 4, bias=(-PI / 4, .38), r0=.2)
    return dict(mid='#7a2c12', edge='#140708', hot='#ff7a20', at=(.35, -.35), rays=.3, ray='#ff9a50')


@icon('anvil')
def _():
    studio('#ffe8d0', '#ff8a40', '#3a3050'); L = []; I = iron(); L.append(plate([(-.62, .10), (.50, .10), (1.02, .02), (.52, -.10), (.28, -.16), (.18, -.32), (.24, -.52), (.46, -.62), (.46, -.74), (-.46, -.74), (-.46, -.62), (-.24, -.52), (-.18, -.32), (-.30, -.16), (-.62, -.08)], .46, I, .035)); j = join(*L); j.rotation_euler = (.42, -.42, 0); j.location = (-.02, -.26, 0)
    o = hammerobj(m=molten(3.2, '#ff5008', '#ffc850', '#2a140c', 2.3, (.42, .56))); o.rotation_euler = (.3, .5, .16); o.location = (.02, .60, .05); o.scale = (.72, .72, .72); o.rotation_euler = (.35, -.45, PI + .12)
    star4((0, -.02, .95), .85, '#ffc060', 4); star4((0, -.02, .96), .36, '#ffe8c0', 4, PI / 4); q = card(mark(2, '#ffd070', '#ff4a08', 2.6), (0, -.10, -.7), 1.35); lamp((0, .05, 1.0), '#ff9a38', 14); bits(10, molten(), (0, 0, .3), 1.1, (.03, .08), 5, .4, z=.3); sparks(60, ['#ffe8a0', '#ff8a20'], (0, -.02, 0), 1.35, 9, r0=.12)
    return dict(mid='#8a3410', edge='#140608', hot='#ff8a28', at=(0, 0), rays=.7, ray='#ff9a48')


# —————————————————— 醉川 ——————————————————
def gourdobj(m=None):
    P = [(.0, -.92), (.30, -.90), (.54, -.72), (.62, -.42), (.52, -.12), (.32, .08), (.25, .20), (.30, .34), (.36, .50), (.32, .68), (.18, .80), (.11, .88), (.11, 1.02), (.13, 1.06), (.0, 1.07)]; L = [lathe(smooth_path(P, 60), m or surf('#d8862c', '#8a3c10', .22, noise=2.4, amt=1, edge='#ffe0a0', coat=.8, bump=.12), 64), lathe([(.0, 1.05), (.10, 1.05), (.12, 1.18), (.08, 1.26), (0, 1.27)], wood('#8a3020', '#3a0e08'), 24)]
    r = silk('#e02c30', '#6a080c'); L.append(tube([(cos(a) * .29, .19 + .03 * sin(a * 3), sin(a) * .29) for a in np.linspace(0, TAU, 40)], .05, r, 12, 6, lobes=3)); L.append(tube(smooth_path([(.18, .17, .24), (.42, .05, .42), (.50, -.25, .50), (.66, -.40, .42)], 30), .035, r, 10, 5, lobes=3)); L.append(ball(.07, (.66, -.42, .42), glaze(), 3)); L.append(tube([(.66, -.46, .42), (.70, -.80, .40)], lambda t: .03 + .05 * t, r, 14, lobes=9)); return join(*L)


@icon('gourd')
def _():
    studio('#fff0c8', '#a8ff60', '#1c5a4a'); o = gourdobj(); o.rotation_euler = (.12, .3, .52); o.location = (.10, -.08, 0); o.scale = (.86, .86, .86); L = liquid('#8cc83a', '#0f4a2a', .10)
    Q = smooth_path([(-.46, .84, .1), (-.72, .74, .2), (-.90, .36, .3), (-.72, -.14, .5), (-.20, -.50, .7), (.42, -.56, .7), (.96, -.20, .5)], 90); g = random.Random(2); B = [(x, y, z, .085 * (1 + .30 * sin(i * .55)) * (1 - .45 * i / 90)) for i, (x, y, z) in enumerate(Q[::2])]
    for i in range(22): x, y, z = Q[g.randrange(20, 90)]; B.append((x + g.gauss(0, .10), y + g.gauss(0, .09), z + g.gauss(0, .05), g.uniform(.03, .065)))
    blob(B, L, .03, .5); swoosh([(x * 1.03, y - .06, z - .12) for x, y, z in Q], lambda t: .10 + .16 * t, '#e8ff80', '#189a50', 3, streak=8, tail=-.8)
    for i in range(9): b = ball(g.uniform(.03, .08), (g.uniform(-.95, .9), g.uniform(-.2, .95), g.uniform(-.2, .5)), surf('#e8ffb0', '#90e060', .03, trans=.7, coat=1, edge='#ffffff', emit='#a0e060', es=.5), 3)
    sparks(18, ['#e8ff90', '#ffe080'], spread=1.15, r0=.5); return dict(mid='#2c7a34', edge='#04140e', hot='#a0e040', rays=.35, ray='#d0ff80')


@icon('splash')
def _():
    studio('#fff0d0', '#60f0c0', '#1c4a5a'); g = random.Random(6); B = []
    for i in range(46): t = g.random() ** .8; w = .04 + .34 * t; B.append((-.95 + 1.15 * t + g.gauss(0, w * .3), .72 - 1.0 * t + g.gauss(0, w * .5), g.gauss(0, .08), .07 + .10 * (1 - abs(t - .5))))
    blob(B, liquid('#8cc83a', '#0c4a30', .10), .035, .5)
    jet((.02, .06, .32), 1.55, -PI / 4 - .02, w=(.34, .80), seed=5, lick=.8); jet((-.02, .04, .28), 1.45, -PI / 4 + .55, w=(.24, .5), seed=11, lick=.8, cool=.2); jet((.0, .0, .28), 1.40, -PI / 4 - .58, w=(.24, .5), seed=19, lick=.8, cool=.2); jet((-.10, .12, .40), .78, -PI / 4, w=(.44, .62), seed=7, lick=.7, c='#18a8e8', hot='#8af0ff', core='#ffffff', dk='#082c80')
    for i in range(12): t = g.random(); ball(g.uniform(.025, .06), (-.8 + 1.5 * t + g.gauss(0, .15), .7 - 1.2 * t + g.gauss(0, .25), .4), liquid('#a8d850', '#186038', .10), 3)
    lamp((.4, -.4, 1.2), '#ff8a30', 22); lamp((-.5, .4, 1.0), '#a0ff60', 8); sparks(36, ['#ffd880', '#80fff0', '#ff8a20'], (.1, -.1, 0), 1.3, 4, bias=(-.6, .6), r0=.3)
    return dict(mid='#1e5a4a', edge='#06100f', hot='#e08030', at=(.3, -.3), rays=.3, ray='#ffc070')


def hatobj():
    st = surf('#e8c070', '#a86a28', .6, noise=14, amt=.9, edge='#fff0c0', bump=.5, tex=lambda M: M.mix(M.ramp(M.math('SINE', M.math('MULTIPLY', M.xyz(M.coord('UV'))[1], 170)), [(.2, 0.), (.8, 1.)]), '#b87830', '#f0cc80')); h = lathe(smooth_path([(.0, .42), (.10, .36), (.36, .14), (.72, -.06), (1.0, -.16), (1.03, -.18), (1.0, -.20), (.7, -.12), (.36, .06), (.0, .30)], 50), st, 80); return join(h, tube([(cos(a) * .36, .155, sin(a) * .36) for a in np.linspace(0, TAU, 40)], .035, silk('#e02c30', '#6a080c'), 10))


@icon('steps')
def _():
    studio('#fff0c8', '#a8ff60', '#1c5a4a'); W = liquid('#8cc83a', '#0c4a2a', .10); g = random.Random(4)
    for x, y, z, s, r, a in ((.34, .36, .3, .64, -.42, .62), (-.44, -.02, -.1, .40, .40, .60), (.30, -.62, -.2, .27, -.35, .55)): j = hatobj(); j.rotation_euler = (a, .1, r); j.location = (x, y, z); j.scale = (s, s, s)
    P = smooth_path([(-1.0, -.98), (-.35, -.98), (.42, -.78), (.40, -.42), (-.30, -.36), (-.62, -.12), (-.30, .10), (.30, .06), (.52, .20)], 140)
    for o, w, c, c2, k in ((0, .20, '#f0ff90', '#18a050', 3.2), (.10, .08, '#ffe890', '#58b020', 3), (-.12, .07, '#d0ff80', '#0c8040', 3)): swoosh([(x + o * .4, y - .10 + o, -.35 + .55 * i / 140) for i, (x, y) in enumerate(P)], lambda t, w=w: w * (.35 + .75 * t), c, c2, k, streak=8, tail=-.7)
    for i in range(26): q = P[int(g.random() * 139)]; ball(g.uniform(.025, .065), (q[0] + g.gauss(0, .13), q[1] - .08 + g.gauss(0, .10), g.uniform(.1, .5)), W, 3)
    star4((.10, .72, .7), .34, '#fff0a0', 5); sparks(24, ['#e8ff90', '#ffe080'], (.1, 0, 0), 1.2, 3, r0=.3); return dict(mid='#2c7a34', edge='#04140e', hot='#a8e040', at=(.2, .1), rays=.4, ray='#d0ff80')


@icon('jar')
def _():
    studio('#fff0c8', '#a8ff60', '#1c5a4a'); P = [(.0, -.78), (.34, -.78), (.52, -.60), (.66, -.25), (.66, .06), (.52, .34), (.34, .46), (.32, .54), (.40, .62), (.38, .68), (.28, .66), (.26, .52), (.0, .40)]; L = [lathe(smooth_path(P, 60), surf('#8a3a20', '#40140a', .12, noise=2.5, amt=1, edge='#ffb880', coat=1, bump=.12), 72), lathe([(0, .74), (.34, .70), (.42, .52), (.40, .48), (0, .5)], silk('#e02c30', '#7a0a10'), 40, lambda a, y: 1 + .05 * sin(a * 11))]
    q = plate([(0, .30), (.30, 0), (0, -.30), (-.30, 0)], .02, paper('#ff4030', '#c01818'), .006); q.location = (0, -.10, .665); L.append(q); L.append(tube([(.14 * cos(a), -.10 + .14 * sin(a), .69) for a in np.linspace(0, TAU, 30)], .018, brass(), 8)); L.append(tube([(cos(a) * .37, .53, sin(a) * .37) for a in np.linspace(0, TAU, 40)], .035, brass(), 10)); j = join(*L); j.rotation_euler = (.34, -.18, .06); j.location = (0, .12, .05); j.scale = (.92, .92, .92)
    w = liquid('#8cc83a', '#0c4a2a', .10)
    for k in range(3): Q = [(cos(a) * r, -.52 + sin(a) * r * .42 + .10 * k + .14 * i / 90, -sin(a) * r * .8) for i, a in enumerate(np.linspace(k * 2.1, k * 2.1 + 4.4, 91)) for r in [.78 + .28 * i / 90]]; ribbon(Q, lambda t: .05 + .13 * t, w, (0, .8, 1), nv=8, solid=.05, tw=lambda u, v: .08 * sin(v * PI)); swoosh([(x * 1.04, y - .06, z) for x, y, z in Q], lambda t: .10 + .2 * t, '#f0ffa0', '#18a050', 2.4, streak=7)
    g = random.Random(3)
    for i in range(24): a = g.uniform(0, TAU); r = g.uniform(.8, 1.2); ball(g.uniform(.025, .06), (cos(a) * r, -.45 + sin(a) * r * .45 + g.uniform(0, .4), -sin(a) * r * .6), w, 3)
    c = card(mark(3, '#e0ff90', '#20a050', 2.4), (0, -.62, -.2), 1.6); c.rotation_euler = (.45 - PI / 2, 0, 0); star4((.40, .62, .8), .34, '#fff8c0', 6); sparks(26, ['#e8ff90', '#ffe080'], (0, -.2, 0), 1.25, 3, r0=.5); return dict(mid='#2e8038', edge='#04140e', hot='#a8e040', at=(0, -.2), rays=.6, ray='#d8ff80')


# —————————————————— 裁月 ——————————————————
RED = lambda **k: paper('#e8203a', '#8a0818', **k)
def moon(p=(0, 0, -.6), s=.8, r=0, k=1.4):
    P = [(cos(a), sin(a)) for a in np.linspace(.75, TAU - .75, 60)] + [(.42 + .86 * cos(a), .80 * sin(a)) for a in np.linspace(TAU - 1.02, 1.02, 50)]; o = plate(P, .22, surf('#ffd050', '#e88a18', .5, noise=3, amt=1, edge='#fff6c0', emit='#ff9a20', es=k * .28, bump=.4), .03); o.location = p; o.scale = (s, s, s); o.rotation_euler = (0, 0, r); return o


@icon('fold')
def _():
    studio('#fff0e0', '#ff5a70', '#4a1c3a'); moon((-.12, .10, -.75), .98, .5, 1.1); halo('#ff9a30', (-.1, .1, -1.0), 1.4, .7); W = paper(); R_ = RED()
    j = join(obj('a', [(-.13, .28, 0), (0, -1.05, .02), (0, .30, .17)], [(0, 1, 2)], W, smooth=False, solid=.012), obj('b', [(.13, .28, 0), (0, -1.05, .02), (0, .30, .17)], [(0, 2, 1)], paper('#ffd8d0', '#e09a98'), smooth=False, solid=.012), obj('c', [(-.42, .40, .02), (0, .24, .20), (.42, .40, .02), (0, .46, .06)], [(0, 1, 3), (1, 2, 3)], R_, smooth=False, solid=.014), obj('d', [(-.07, .42, .10), (.07, .42, .10), (.09, .98, .06), (0, 1.06, .12), (-.09, .98, .06), (0, .42, .18)], [(0, 5, 3, 4), (5, 1, 2, 3)], R_, smooth=False, solid=.014)); j.rotation_euler = (.1, -.5, -.72); j.location = (.06, .02, .3)
    slash('#ff5068', '#8a0418', 1.15, (.0, .05, .05), -PI * .72, 1.15, .34, 2.2, seed=4, flip=True); g = random.Random(5)
    for i in range(10): shard(g.uniform(.03, .07), (g.uniform(-1, 1), g.uniform(-1, 1), g.uniform(0, .6)), R_ if i % 3 else W, i, .1, 3)
    star4((-.62, -.62, .8), .4, '#ffd0c8', 6); sparks(16, ['#ff7080', '#ffd080'], (-.4, -.4, 0), 1.2, 5, r0=.2); return dict(mid='#7a1028', edge='#12040c', hot='#e84838', rays=.3, ray='#ff8070')


@icon('scissor')
def _():
    studio('#fff0e0', '#ff5a70', '#4a1c3a'); S_ = steel('#d0d4e0'); L = []
    for k in (1, -1):
        b = plate([(-.055, -.06), (.07, -.10), (.13, .25), (.10, .75), (.0, 1.22), (-.04, .7)], .06, S_, .02); h = tube([(.20 * cos(a) + .02, -.50 + .27 * sin(a), 0) for a in np.linspace(PI / 2 + .25, PI / 2 + TAU - .25, 40)], .062, surf('#c8203a', '#5a0814', .25, coat=.8, edge='#ffb0b0'), 14); n = tube([(0, -.06, 0), (.03, -.24, 0)], .06, S_, 12); q = join(b, h, n); q.scale = (k, 1, 1); q.rotation_euler = (0, 0, -.42 * k); q.location = (0, 0, .05 * k); L.append(q)
    r = lathe([(0, .10), (.09, .08), (.11, .0), (.11, -.12)], brass(), 28); r.rotation_euler = (PI / 2, 0, 0); r.location = (0, 0, .08); L.append(r); j = join(*L); j.rotation_euler = (-.12, .22, -.72); j.location = (-.18, -.12, .15); j.scale = (.92, .92, .92)
    slash('#ff4a60', '#8a0418', 1.30, (-.28, -.24, -.3), PI / 4, .95, .44, 2.4, seed=6, hot='#ffe8e0'); P = [(.95, .30), (1.3, .5), (1.3, -1.2), (.05, -1.2), (.25, -.55), (.55, -.25), (.62, .02)]; q = plate(P, .015, RED(), .004); q.location = (.05, 0, -.45); g = random.Random(2)
    for i in range(12): shard(g.uniform(.03, .08), (g.uniform(-.1, 1), g.uniform(-.2, 1), g.uniform(0, .6)), RED() if i % 3 else paper(), i, .1, 4)
    star4((.44, .62, .8), .5, '#fff0e8', 7); sparks(20, ['#ff8088', '#ffe0b0'], (.4, .5, 0), 1.0, 7, r0=.1); return dict(mid='#8a1428', edge='#14040c', hot='#f04848', at=(.2, .2), rays=.45, ray='#ff9080')


def craneobj():
    """折纸鹤"""
    W, S_ = paper('#ffffff', '#f4e4d8'), paper('#f0b8b0', '#c86a78'); H = RED(); F = lambda P, m: obj('f', P, [tuple(range(len(P)))], m, smooth=False, solid=.012); b = [F([(-.10, .06, 0), (.30, .02, .0), (.06, -.18, .06)], W), F([(-.10, .06, 0), (.30, .02, .0), (.06, -.18, -.06)], S_), F([(-.10, .05, .02), (.28, .02, .03), (.42, .55, .62), (.02, .22, .30)], W), F([(.02, .22, .30), (.42, .55, .62), (-.12, .74, .74)], S_), F([(-.10, .05, -.02), (.28, .02, -.03), (.34, .62, -.55), (.0, .26, -.28)], S_), F([(.0, .26, -.28), (.34, .62, -.55), (-.20, .80, -.66)], W), F([(-.10, .06, .03), (-.02, -.10, 0), (-.62, .36, 0), (-.58, .44, 0)], W), F([(-.58, .44, 0), (-.62, .36, 0), (-.86, .28, 0)], H), F([(.26, .03, .02), (.10, -.12, 0), (.92, .30, 0)], W), F([(.26, .03, -.02), (.10, -.12, 0), (.92, .30, 0)], S_)]; return join(*b)


@icon('crane')
def _():
    studio('#fff0e0', '#ff5a70', '#4a1c3a'); o = craneobj(); o.rotation_euler = (.35, .42, -.12); o.location = (-.06, -.10, .2); o.scale = (1.12, 1.12, 1.12); slash('#ff5068', '#8a0418', 1.15, (.05, -.05, -.35), .25, 1.25, .40, 2.0, seed=2)
    for w, y, z in ((.10, .0, -.1), (.05, -.16, .05), (.05, .18, -.2)): swoosh([(1.25, .55 + y, z), (.85, .22 + y, z), (.45, .02 + y, z), (.1, .0 + y * .4, z)], lambda t, w=w: w * (.4 + t), '#ff8a90', '#b00820', 3, streak=6)
    m = craneobj(); m.rotation_euler = (.2, .9, .25); m.location = (.62, .70, -.7); m.scale = (.36, .36, .36); g = random.Random(4)
    for i in range(10): shard(g.uniform(.02, .06), (g.uniform(-1, 1), g.uniform(-1, 1), g.uniform(0, .6)), RED(), i, .1, 3)
    sparks(16, ['#ff8088', '#ffe0b0'], spread=1.15, seed=6, r0=.5); return dict(mid='#8a1428', edge='#14040c', hot='#f05048', rays=.35, ray='#ff9080')


def dollobj(c, c2, k=0):
    """剪纸小人：两个发髻，宽袖，裙摆剪成云头，身上镂着牡丹和锯齿"""
    cs = lambda x, y, r, a0, a1, n=12: [(x + r * cos(a), y + r * sin(a)) for a in np.linspace(a0, a1, n)]; R_ = [(.0, 1.0), *cs(.17, 1.0, .10, PI * .95, -PI * .35, 10), *cs(0, .78, .215, .42, -1.05, 12), (.07, .56), (.20, .50), (.46, .40), (.74, .34), (.80, .26), (.70, .20), (.76, .10), (.64, .10), (.62, -.02), (.50, .06), (.34, .16), (.21, .16), (.18, .02), (.30, -.30), (.44, -.68)]; H = [q for i in range(3) for q in cs(.37 - i * .148, -.74, .074, .3, -PI - .3, 9)]; P = R_ + H; P = P + [(-x, y) for x, y in P[::-1] if x > .001]; O = lambda x, y, r, q=1, n=9: [(x + r * cos(a), y + r * q * sin(a)) for a in np.linspace(0, TAU, n + 1)[:-1]]
    h = [O(.085, .80, .036, .6), O(-.085, .80, .036, .6), [(-.05, .70), (.0, .675), (.05, .70), (.0, .655)], O(0, .33, .040)] + [O(.085 * cos(a), .33 + .085 * sin(a), .030) for a in np.linspace(0, TAU, 6)[:-1]] + [[(x - .042, -.36), (x + .042, -.36), (x, -.24)] for x in (-.18, -.06, .06, .18)] + [[(x - .05, -.60), (x + .05, -.60), (x, -.46)] for x in (-.27, -.135, 0, .135, .27)] + [[(s * .30, .30), (s * .58, .22), (s * .56, .17), (s * .30, .24)] for s in (1, -1)] + [O(0, -.08, .05, 1.4), O(.10, -.12, .03, 1.4), O(-.10, -.12, .03, 1.4)]; return plate(P, .035, paper(c, c2), .006, h)


@icon('paperman')
def _():
    studio('#fff0e0', '#ff5a70', '#4a1c3a'); moon((0, .16, -.95), 1.05, .3, 1.0); halo('#ff9a30', (0, .2, -1.2), 1.5, .8); g = random.Random(4)
    for x, y, z, r, s, c, c2 in ((-.62, -.24, -.25, .14, .68, '#b8142c', '#5a0412'), (.62, -.24, -.20, -.14, .68, '#b8142c', '#5a0412'), (0, -.20, .25, 0, .90, '#f02838', '#90081a')): o = dollobj(c, c2); o.location = (x, y, z); o.rotation_euler = (.0, .22 * (1 if x < 0 else -1 if x > 0 else .4), r); o.scale = (s, s, s)
    slash('#ffd0a0', '#d01828', 1.12, (0, -.1, .55), -PI / 2 - .3, 1.0, .20, 2.4, seed=7); W = paper()
    for i in range(16): shard(g.uniform(.02, .06), (g.uniform(-1, 1), g.uniform(-1, 1), g.uniform(.2, .7)), RED() if i % 3 else W, i, .1, 3)
    lamp((0, .1, 1.5), '#ffb080', 10); sparks(18, ['#ff8088', '#ffe0b0'], spread=1.15, seed=6, r0=.5); return dict(mid='#8a1428', edge='#14040c', hot='#ff6040', at=(0, .15), rays=.4, ray='#ffa080')


# —————————————————— 绣离 ——————————————————
THR = lambda c='#ff3aa8', c2='#7a0c6a': surf(c, c2, .45, noise=8, amt=.7, edge=None, sheen=.15, bump=.1, spec=.3, emit=c, es=.10)
def needleobj(L=1.9, r=.045, m=None):
    m = m or metal('#ffd880', '#b07820', .12, edge='#ffffff', bump=.03); P = np.array([(0, y, 0) for y in np.linspace(-L / 2, L / 2, 50)]); o = tube(P, lambda t: r * (min(1, t * 2.6) ** .8 if t < .82 else 1 + .45 * sin((t - .82) / .18 * PI)) + .001, m, 16); e = ball(r * .55, (0, L / 2 - .17, 0), surf('#1a0820', '#1a0820', .8, edge=None, bump=0), 3, (.62, 2.6, 2.6)); return join(o, e)


@icon('needle')
def _():
    studio('#fff0e4', '#c080ff', '#3a2070'); n = needleobj(2.0, .075); n.rotation_euler = (.1, .2, -.70); n.location = (-.02, .02, .25); T = THR(); a = .70; ex, ey = sin(a) * .80, cos(a) * .80
    P = smooth_path([(ex - .02, ey + .02, .26), (.95, .30, .4), (.62, -.10, .5), (.05, .10, .46), (-.30, -.10, .12), (.0, -.46, -.05), (.50, -.52, .1), (.60, -.86, .1), (.20, -1.05, .1)], 140); tube(P, .046, T, 18, 13, lobes=3)
    q = card(mark(5, '#ff9ae8', '#7a28ff', 2.0), (-.52, -.60, -.35), .72); star4((-.64, -.72, .6), .62, '#f0b0ff', 5); slash('#d080ff', '#4a10c0', 1.1, (0, 0, -.5), PI * 1.25, .9, .3, 1.8, seed=4); sparks(22, ['#ffb0f0', '#c090ff', '#ffe0a0'], (-.4, -.45, 0), 1.2, 3, r0=.15)
    return dict(mid='#5a2a9a', edge='#0c0420', hot='#c060ff', at=(-.3, -.3), rays=.5, ray='#d090ff')


@icon('needles')
def _():
    studio('#fff0e4', '#c080ff', '#3a2070')
    for i in range(5):
        a = -PI / 4 + (i - 2) * .235; n = needleobj(1.35, .052); n.rotation_euler = (0, .15 * (i - 2), a + PI / 2 + PI); d = .42; n.location = (-.62 + cos(a) * 1.02 + .05, .62 + sin(a) * 1.02 + .02, .3 - .08 * abs(i - 2)); swoosh([(-.75 + cos(a) * .1, .75 + sin(a) * .1, .1), (-.62 + cos(a) * .7, .62 + sin(a) * .7, .15), (-.62 + cos(a) * 1.5, .62 + sin(a) * 1.5, .2)], lambda t: .015 + .075 * t, '#e0a0ff', '#5a14d0', 2.6, streak=5)
        star4((-.62 + cos(a) * 1.68, .62 + sin(a) * 1.68, .6), .20, '#f4d0ff', 4)
    slash('#d080ff', '#4a10c0', 1.35, (-.62, .62, -.3), -PI / 4, .75, .4, 1.7, seed=6); sparks(28, ['#ffb0f0', '#c090ff'], (-.62, .62, 0), 2.0, 4, bias=(-PI / 4, .5), r0=.5)
    return dict(mid='#5a2a9a', edge='#0c0420', hot='#c060ff', at=(-.3, .3), rays=.4, ray='#d090ff')


@icon('thread')
def _():
    studio('#fff0e4', '#ff80d0', '#3a2070'); T = THR('#ff3aa0', '#7a0c60'); P = smooth_path([(-1.15, .10, -.2), (-.80, .62, .0), (-.28, .55, .25), (-.12, .02, .3), (-.42, -.42, .1), (.0, -.78, .15), (.44, -.50, .35), (.34, -.02, .3), (.40, .34, .28)], 200)
    tube(P, .125, T, 30, 7, lobes=4); g = metal('#ffd070', '#a86a18', .2); n = needleobj(1.5, .085); n.rotation_euler = (.0, .2, -.78); n.location = (.72, .66, .28); n.scale = (-1, -1, 1); tube([(p[0] + .16 * cos(i * .22) * .9, p[1] + .16 * sin(i * .22) * .9, p[2] + .02) for i, p in enumerate(P[20:180])], .016, metal('#ffe090', '#c08a30', .2), 8)
    swoosh([(-.9, -.9, -.4), (-.1, -.35, -.3), (.6, .4, -.2), (1.2, 1.1, -.2)], lambda t: .10 + .28 * t, '#ff90d8', '#7a10b0', 2.0, streak=9); star4((.96, .92, .8), .46, '#ffd0f0', 5); g = random.Random(4); mt = silk('#ffb0e0', '#a04ad0')
    sparks(24, ['#ffb0f0', '#ffe0a0'], (.2, .1, 0), 1.25, 6, r0=.3); return dict(mid='#7a2080', edge='#10041c', hot='#ff60c0', at=(.1, .1), rays=.35, ray='#ff90d8')


@icon('web')
def _():
    studio('#fff0e4', '#c080ff', '#3a2070'); w = wood('#c08044', '#6a3416'); L = []
    for r, z, q in ((.98, 0, .075), (.90, .03, .05)): L.append(tube([(cos(a) * r, sin(a) * r, z) for a in np.linspace(0, TAU, 90)], q, w, 14))
    cl = grid(lambda u, v: ((v * .92) * cos(u * TAU), (v * .92) * sin(u * TAU), -.04), 60, 8, surf('#3c1a74', '#1c0a44', .6, noise=30, amt=.4, edge=None, bump=.5, sheen=.5)); L.append(cl); g = random.Random(5)
    def petal(a, r0, r1, w_, c, c2, z, n=15):
        for i in range(n): t = (i + .5) / n * 2 - 1; q0 = np.array([r0 * cos(a + t * .10), r0 * sin(a + t * .10)]); k = 1 - abs(t) ** 2.2 * .42; q1 = np.array([r1 * k * cos(a + t * w_), r1 * k * sin(a + t * w_)]); L.append(tube([(*(q0 * (1 - s) + q1 * s), z + .035 * sin(s * PI)) for s in np.linspace(0, 1, 7)], .017, THR(c, c2) if i % 5 else TH[2], 6))
    TH = [None, None, THR('#ffe0a0', '#d08a30')]
    for k in range(8): petal(k / 8 * TAU + .2, .26, .82, .36, '#f02a90', '#8a0c60', .0)
    for k in range(6): petal(k / 6 * TAU, .10, .50, .42, '#ff86c8', '#d83a98', .05, 13)
    for i in range(16): a = i * 2.4; r = .035 * math.sqrt(i); L.append(ball(.030, (cos(a) * r, sin(a) * r, .13), metal('#ffd870', '#b07820', .2), 3))
    s = lathe([(0, .08), (.09, .08), (.09, -.08), (0, -.08)], brass(), 24); s.location = (0, 1.04, 0); s.rotation_euler = (0, 0, PI / 2); L.append(s); j = join(*L); j.rotation_euler = (-.30, .30, .1); j.location = (0, -.02, 0); j.scale = (.95, .95, .95)
    n = needleobj(1.3, .06); n.rotation_euler = (.3, .3, -.85); n.location = (.44, .30, .75); tube(smooth_path([(.85, .72, .85), (.98, .2, .7), (.62, -.12, .5), (.30, -.30, .3), (.1, -.1, .15)], 60), .022, THR('#ffe0a0', '#d08a30'), 10); star4((.02, -.05, .95), .4, '#ffe0f8', 4)
    lamp((-.4, .5, 1.6), '#ffd0f0', 12); sparks(24, ['#ffb0f0', '#c090ff', '#ffe0a0'], spread=1.2, seed=4, r0=.4); return dict(mid='#5a2a9a', edge='#0c0420', hot='#c060ff', rays=.6, ray='#d090ff')


# —————————————————— 砚秋 ——————————————————
INKM = lambda **k: surf('#101a2c', '#02040a', .06, noise=2, amt=1, edge='#7ab8f0', ek=.7, coat=1, bump=.06, dirt=.2, **k)
def brushobj():
    b = surf('#c89048', '#7a4818', .35, noise=3, amt=.8, coat=.6, edge='#ffe0a8'); L = [lathe([(.0, 1.6), (.03, 1.6), (.06, 1.5), (.065, .30), (.0, .30)], b, 24), lathe([(.07, .34), (.085, .30), (.085, .14), (.07, .10)], brass(), 24)]
    L.append(lathe(smooth_path([(.075, .12), (.12, -.05), (.125, -.20), (.08, -.40), (.02, -.58), (.0, -.62)], 40), surf('#e8dcc8', '#10141c', .5, noise=3, edge=None, bump=.6, bs=26, tex=lambda M: M.ramp(M.math('MULTIPLY_ADD', M.xyz(M.coord('Object'))[1], 1.0, .5), [(.18, '#04060a'), (.40, '#0c1420'), (.60, '#d8c8b0')])), 40)); return join(*L)


@icon('ink')
def _():
    studio('#f4f0ff', '#58c0ff', '#24406a'); I = INKM(); g = random.Random(5); st = surf('#3a4456', '#161c28', .4, noise=4, amt=.9, edge='#a8c4e8', bump=.3); j = join(lathe([(.0, .06), (.70, .06), (.74, .16), (.86, .20), (.92, .14), (.92, -.16), (.84, -.24), (.0, -.24)], st, 72), lathe([(0, .11), (.70, .11), (.73, .12)], I, 60)); j.rotation_euler = (.62, 0, 0); j.location = (0, -.58, 0)
    B = [(0, -.42 + .05 * i, .05, .17 - .012 * i) for i in range(5)]
    for i in range(11): a = i / 11 * TAU; q = .34 + g.uniform(-.03, .06); h = g.uniform(.10, .30); B += [(cos(a) * q * t, -.45 + h * math.sin(t * 2.2) * 1.3, sin(a) * q * t * .8, .10 * (1.1 - .5 * t)) for t in (.45, .7, .95, 1.15)]; B.append((cos(a) * (q + .16), -.36 + h * 1.6, sin(a) * .4, .05))
    B += [(0, .34, .1, .27), (0, .52, .1, .17), (0, .68, .1, .09), (.01, .80, .1, .05)]; blob(B, I, .035, .5); B = [(-.62, .30, .1, .16), (-.62, .42, .1, .09), (.62, .18, .1, .14), (.62, .29, .1, .08)]; blob(B, I, .03, .5)
    slash('#60c8ff', '#0c3a90', 1.0, (0, .1, -.5), PI / 2, 1.5, .3, 1.7, seed=3); star4((-.10, .44, .7), .28, '#c0ecff', 5); sparks(16, ['#80d8ff', '#ffffff'], (0, 0, 0), 1.15, 5, r0=.4)
    return dict(mid='#3a5a88', edge='#060a16', hot='#78b8e8', at=(0, .15), rays=.45, ray='#a0d8ff')


@icon('inkline')
def _():
    studio('#f4f0ff', '#58c0ff', '#24406a'); I = INKM(); P = smooth_path([(-1.05, -.30, -.1), (-.55, -.62, .0), (.05, -.42, .1), (.02, .05, .12), (-.32, .22, .14), (-.10, .55, .2), (.40, .42, .25)], 140); ribbon(P, lambda t: .10 + .17 * sin(min(1, t * 1.25) * PI * .82) ** .8, I, (.1, .3, 1), nv=14, solid=.05, tw=lambda u, v: .10 * sin(v * PI) + .012 * sin(v * 60 + u * 9))
    for k, o in enumerate((.26, -.24)): swoosh([(x + o * .3, y + o, z - .1) for x, y, z in P], lambda t: .02 + .08 * t, '#70d0ff', '#0c3a90', 2.6, streak=4)
    b = brushobj(); b.rotation_euler = (.25, .1, -.72); b.location = (.70, .70, .35); b.scale = (.98, .98, .98); g = random.Random(8); blob([(g.gauss(-.1, .5), g.gauss(-.1, .45), g.uniform(0, .5), g.uniform(.03, .08)) for _ in range(34)], I, .03, .5)
    star4((.32, .30, .8), .36, '#b0e8ff', 5); sparks(18, ['#80d8ff', '#ffffff'], (.2, .2, 0), 1.2, 5, r0=.3); return dict(mid='#3a5a88', edge='#060a16', hot='#78b8e8', rays=.35, ray='#a0d8ff')


@icon('circle')
def _():
    studio('#f4f0ff', '#58c0ff', '#24406a'); I = INKM(); g = random.Random(2); P = [(cos(a) * (.76 + .05 * sin(a * 2)), sin(a) * (.76 + .03 * cos(a * 3)), .1 * sin(a)) for a in np.linspace(2.2, 2.2 + 5.6, 130)]; ribbon(P, lambda t: .20 * (1 - .75 * t ** 1.8) * min(1, t * 9 + .4), I, (0, 0, 1), nv=16, solid=.05, tw=lambda u, v: .08 * sin(v * PI) + .012 * sin(v * 70))
    slash('#60c8ff', '#0c3a90', 1.12, (0, 0, -.3), 2.6, 1.9, .28, 2.0, seed=3); s = join(plate([(-.27, -.27), (.27, -.27), (.27, .27), (-.27, .27)], .12, surf('#f03820', '#9a1408', .4, noise=5, amt=.8, edge='#ffb090', bump=.4, emit='#ff3010', es=.25), .03), *[plate(q, .04, paper('#ffe8d8'), .006) for q in ([(-.19, .13), (.19, .13), (.19, .19), (-.19, .19)], [(-.19, -.19), (.13, -.19), (.13, -.13), (-.19, -.13)], [(-.19, -.19), (-.13, -.19), (-.13, .19), (-.19, .19)], [(.13, -.06), (.19, -.06), (.19, .19), (.13, .19)], [(.07 * cos(a) + .02, .07 * sin(a) + .02) for a in np.linspace(0, TAU, 17)[:-1]])])
    for q in s.children[1:]: q.location = (0, 0, .07)
    s.rotation_euler = (-.2, .3, .16); s.location = (.0, -.0, .35); s.scale = (1.05, 1.05, 1.05); blob([(cos(a) * r, sin(a) * r, g.uniform(-.1, .3), g.uniform(.03, .075)) for _ in range(24) for a, r in [(g.uniform(0, TAU), g.uniform(.72, 1.1))]], I, .03, .5); lamp((.1, .1, 1.1), '#ff5030', 6)
    star4((.30, .30, .8), .30, '#ffd0c0', 4); sparks(16, ['#80d8ff', '#ff7050'], spread=1.2, seed=5, r0=.4); return dict(mid='#3a5a88', edge='#060a16', hot='#88b8e0', rays=.4, ray='#a0d8ff')


def peaks(seed, h, c, mist, f=1.7, n=512):
    """水墨山：山脊压得浓，皴法顺着坡往下拖，山脚化进雾里"""
    y, x = np.mgrid[0:n, 0:n]; X, Y = x / (n - 1) * 2 - 1, 1 - y / (n - 1) * 2; rd = lambda q: -1 + h * (.30 + .95 * np.clip(1 - np.abs(((q * f + seed * .37) % 1.0) * 2 - 1) ** 1.15, 0, 1) * (.55 + .65 * _vn(np.floor(q * f + seed * .37) + 7, seed * 1.0 + q * 0, seed + 3)) + .16 * (fbm(q * 5 + 9, q * 0 + seed, seed, 4) - .5) * 2); R_ = rd(X); d = R_ - Y; cun = fbm(X * 13 + Y * 5 * np.sign(np.gradient(R_, axis=1)), Y * 2.6 + 4, seed + 9, 4); ink = np.clip(.95 - d * .95 + (cun - .5) * 1.5 * ss(.02, .2, d), 0, 1) * (1 - ss(.25, 1.25, d) * .8); a = ss(0, .012, d) * (1 - ss(.30, 1.0, d) ** 1.2 * .96); rim = np.exp(-(d / .012) ** 2) * (d > 0); return rgba(lin(mist) * (1 - ink[..., None]) + lin(c) * ink[..., None] + lin('#a8e4ff') * rim[..., None] * .35, a)


@icon('scroll')
def _():
    studio('#f4f0ff', '#58c0ff', '#24406a'); pa = surf('#f0e4c8', '#c8b088', .8, noise=6, amt=.6, edge='#fff8e0', bump=.1); wd = wood('#6a3018', '#2a0e06'); L = [grid(lambda u, v: ((u - .5) * 1.72, -.62 + v * 1.24, .05 * sin(u * 7)), 40, 12, pa, solid=.02)]
    for x in (-.88, .88): r = lathe([(.0, .84), (.05, .84), (.075, .78), (.05, .74), (.11, .70), (.11, -.70), (.05, -.74), (.075, -.78), (.05, -.84), (.0, -.84)], pa, 28); r.location = (x, 0, .06); L.append(r); [L.append(put(lathe([(0, .11), (.05, .10), (.07, .04), (.045, 0), (.07, -.02), (.07, -.07), (0, -.07)], brass(), 20), p=(x, y, .06))) for y in (.80, -.80)]
    j = join(*L); T = (-.10, -.24, .05); j.rotation_euler = T; j.location = (0, .0, -.35); sun = card(rgba(np.ones((8, 8, 3)) * lin('#ff4a28'), np.ones((8, 8))), (.34, .42, -.24), .001); n = 128; y, x = np.mgrid[0:n, 0:n]; r = np.hypot(x / 63.5 - 1, y / 63.5 - 1); card(rgba(np.ones((n, n, 3)) * lin('#f03a20') * (1.2 - .5 * r[..., None]), ss(.98, .90, r)), (.36, .40, -.22), .20, st=1.0)
    for i, (sd, h, z, sx, y, c, m) in enumerate([(3, 1.15, -.14, .78, .16, '#4a6a8a', '#d8e8f0'), (8, 1.02, .04, .84, -.04, '#1c3450', '#c8dcea'), (14, .86, .24, .96, -.22, '#060c18', '#a8c8e0')]): q = card(peaks(sd, h, c, m, 1.2 + .25 * i), (0, y, z), (sx, .66 + .05 * i), st=.95); q.rotation_euler = T
    g = random.Random(3); swoosh([(-1.2, -.66, .4), (-.4, -.50, .45), (.4, -.70, .45), (1.2, -.52, .4)], lambda t: .16, '#e0f6ff', '#3a80b8', 1.3, streak=5, tail=-.9); swoosh([(1.2, -.86, .5), (.3, -.74, .5), (-.5, -.92, .5), (-1.2, -.78, .5)], lambda t: .14, '#e0f6ff', '#3a80b8', 1.3, streak=5, tail=-.9)
    blob([(g.gauss(0, .7), -.72 + g.gauss(0, .12), g.uniform(.4, .7), g.uniform(.02, .055)) for _ in range(16)], INKM(), .03, .5); slash('#60c8ff', '#0c3a90', 1.15, (0, -.05, -.8), PI / 2, 1.3, .28, 1.7, seed=3); sparks(16, ['#80d8ff', '#ffffff'], spread=1.2, seed=5, r0=.5)
    return dict(mid='#3a5a88', edge='#060a16', hot='#90c4ea', at=(0, .1), rays=.5, ray='#c0e4ff')


# —————————————————— 灯夜 ——————————————————
def roof(s, m):
    """夜里的一片瓦顶：两头翘，瓦垄一道道"""
    f = lambda u: .10 * abs(u) ** 5 * 1.6; return join(grid(lambda u, v: ((u * 2 - 1) * s * (1 - .52 * v), s * (f(u * 2 - 1) * (1 - v) + .44 * v ** .8) + .010 * sin(u * 120), .30 * (1 - v)), 180, 10, m, solid=.03), tube([(x * s, s * (.455 + .05 * abs(x / .5) ** 3), .02) for x in np.linspace(-.5, .5, 24)], .035 * s + .01, m, 10))
def lantern(s=1.0, e=1.0, c='#ff6a14', c2='#ffd060', cap=None, ribs=14):
    """竹骨纸灯笼，里面点着"""
    M = Mat('paperlamp'); uv = M.xyz(M.coord('UV')); rb = M.math('ABSOLUTE', M.math('SINE', M.math('MULTIPLY', uv[1], ribs * PI))); p = M.n('ShaderNodeBsdfPrincipled'); M.l(p.outputs[0], M.out.inputs[0]); fr = M.n('ShaderNodeLayerWeight'); fr.inputs[0].default_value = .45; h = M.math('SUBTRACT', 1, fr.outputs[1]); col = M.mix(M.math('POWER', h, 1.2), '#a81c06', M.mix(M.math('POWER', h, 5.0), '#f8590c', c2)); col = M.mix(M.ramp(rb, [(.0, 0.), (.16, 1.)]), '#6a1c08', col); col = M.mix(M.math('MULTIPLY', M.noise(5, 5), .3), col, c); M.l(col, p.inputs['Base Color']); M.l(col, p.inputs['Emission Color']); M.l(M.math('MULTIPLY', M.math('ADD', M.math('POWER', h, 1.6), .18), e), p.inputs['Emission Strength']); p.inputs['Roughness'].default_value = .6
    P = smooth_path([(.22, .62), (.42, .54), (.60, .28), (.64, .0), (.60, -.28), (.42, -.54), (.22, -.62)], 56); b = lathe(P, M.m, 48, lambda a, y: 1 + .012 * cos(y * ribs * 10)); k = cap or wood('#8a2018', '#30080a'); g = brass(); L = [b, lathe([(0, .74), (.20, .74), (.26, .68), (.26, .58), (.2, .56)], k, 32), lathe([(0, -.74), (.20, -.74), (.26, -.68), (.26, -.58), (.2, -.56)], k, 32), lathe([(.265, .66), (.29, .64), (.29, .60), (.265, .58)], g, 32), lathe([(.265, -.66), (.29, -.64), (.29, -.60), (.265, -.58)], g, 32), tube([(cos(a) * .10, .82 + sin(a) * .10, 0) for a in np.linspace(-.6, PI + .6, 20)], .022, g, 8), ball(.05, (0, -.80, 0), g, 3), tube([(0, -.82, 0), (0, -1.28, 0)], lambda t: .035 + .06 * t, silk('#e02c30', '#6a080c'), 16, lobes=9)]; j = join(*L); j.scale = (s, s, s); return j


@icon('lamp')
def _():
    studio('#ffe8d0', '#9a60ff', '#2c1c60', k=.7); b = bronze(); L = [lathe(smooth_path([(.0, -.30), (.34, -.30), (.20, -.20), (.14, .0), (.18, .12), (.56, .22), (.70, .36), (.66, .40), (.50, .30), (.0, .26)], 60), b, 64), lathe([(0, .34), (.58, .345)], liquid('#ffb040', '#7a3008', .5), 40)]; w = tube(smooth_path([(-.1, .34, 0), (.30, .40, .1), (.52, .52, .16)], 20), .045, paper('#f8e8c0'), 10); L.append(w); j = join(*L); j.rotation_euler = (.42, -.25, 0); j.location = (0, -.60, 0); j.scale = (1.08, 1.08, 1.08)
    card(tear(), (.34, .36, .35), (.62, .70), -.08, st=1.5); halo('#ff9a30', (.34, .32, .1), .95, 1.0); lamp((.36, .25, .9), '#ff9a40', 26)
    for i, (x, y, s) in enumerate([(-.62, .58, .30), (-.76, -.02, .24), (-.18, .82, .22)]): card(tear('#9a50ff', '#d8a8ff', '#ffffff', '#4a10c0', seed=i), (x, y + .08, .3), s, 0, st=1.5); halo('#8a40ff', (x, y, .2), s * 1.5, .9); lamp((x, y, .7), '#a070ff', 3)
    slash('#b080ff', '#3a10b0', 1.05, (.1, .05, -.5), PI * .78, 1.0, .22, 1.6, seed=4); sparks(24, ['#ffd080', '#c0a0ff'], (.1, .2, 0), 1.1, 5, r0=.2); return dict(mid='#4a2a8c', edge='#0a0520', hot='#ff9a40', at=(.25, .2), rays=.45, ray='#ffb060')


@icon('lantern')
def _():
    studio('#ffe8d0', '#9a60ff', '#2c1c60', k=.8); j = lantern(.80); j.rotation_euler = (.25, .1, .62); j.location = (.20, -.14, .2); lamp((.1, -.1, 1.4), '#ffa040', 16)
    for w, a, b, c, c2 in ((.22, .0, -.3, '#ffb040', '#e03008'), (.10, .24, -.1, '#c090ff', '#4a14d0'), (.08, -.24, -.1, '#c090ff', '#4a14d0')): swoosh([(-1.2, .90 + a, b), (-.7, .78 + a, b), (-.2, .40 + a * .8, b), (.18, -.10, b)], lambda t, w=w: w * (.25 + t), c, c2, 3, streak=8)
    jet((.02, .06, -.1), 1.9, PI * .78, w=(.40, .5), seed=5, lick=.85); fire((.50, -.56, .45), .62, .4, seed=8, lick=.7); fire((.24, -.16, -.5), 1.25, 1.2, seed=2, lick=.7, cool=.15, st=.9)
    bits(8, [wood('#8a2018', '#30080a'), paper('#ffb060', '#e05a18')], (.3, -.3, .4), .85, (.03, .08), 3, .45, z=.3, flat=.12); sparks(36, ['#ffd880', '#ff8a30', '#c0a0ff'], (.2, -.2, 0), 1.15, 5, r0=.4); return dict(mid='#4a2a8c', edge='#0a0520', hot='#ff8a30', at=(.2, -.1), rays=.5, ray='#ffa050')


@icon('guide')
def _():
    studio('#ffe8d0', '#9a60ff', '#2c1c60', k=.8); w = wood('#5a2a4a', '#200a20'); g = brass(); st = tube(smooth_path([(-.72, -1.25, .1), (-.66, -.4, .1), (-.60, .36, .1), (-.42, .78, .1), (-.06, .90, .1), (.20, .78, .1), (.22, .62, .1), (.10, .58, .1)], 80), lambda t: .062 - .022 * t, w, 14)
    for y in (-.5, .1): r = lathe([(.06, y - .04), (.085, y - .03), (.085, y + .03), (.06, y + .04)], g, 20); r.location = (-.64 + .06 * y, 0, .1)
    j = lantern(.56); j.rotation_euler = (.1, .2, .10); j.location = (.16, -.02, .2); lamp((.16, -.02, 1.2), '#ffa040', 18); halo('#ff9a30', (.16, .0, -.1), 1.1, .9)
    n = 128; y, x = np.mgrid[0:n, 0:n]; t = x / (n - 1); q = np.abs(y / (n - 1) * 2 - 1); a = np.clip(1 - (q / (.18 + .75 * t)) ** 2, 0, 1) * (1 - t) ** 1.1; c = card(rgba(np.ones((n, n, 3)) * lin('#ffc870'), a * .6), (.80, -.42, -.05), (.85, .55), -.55, st=1.3)
    for i, (x, y, z) in enumerate([(.72, .56, .30), (.80, -.02, .22), (-.22, .30, .20), (.62, -.56, .17)]): card(tear('#8a38ff', '#b878ff', '#ead0ff', '#3a08b0', seed=i), (x, y + .04, .5), z, 0, st=1.3); halo('#8a40ff', (x, y, .4), z * 1.7, .9); lamp((x, y, .9), '#a070ff', 3)
    sparks(22, ['#ffe0a0', '#c0a0ff'], (.2, 0, 0), 1.15, 5, r0=.4); return dict(mid='#4a2a8c', edge='#0a0520', hot='#ff9a40', at=(.16, 0), rays=.55, ray='#ffb868')


@icon('lights')
def _():
    studio('#ffe0c0', '#8a50ff', '#2c1c60', k=.45); rf = surf('#2a2450', '#120c28', .5, noise=5, amt=.8, edge='#a890ff', bump=.3); wl = surf('#3a2850', '#1a1030', .7, edge='#a890ff')
    for x, y, s, z in ((-.62, -.80, .62, -.2), (.60, -.86, .70, -.1), (.02, -.98, .56, .2)): P = [(-1, 0), (-.82, .10), (-.42, .34), (0, .44), (.42, .34), (.82, .10), (1, 0), (1.04, .10), (.96, -.08), (-.96, -.08), (-1.04, .10)]; o = roof(s, rf); o.location = (x, y, z); b = plate([(-.7 * s, -.6), (.7 * s, -.6), (.7 * s, 0), (-.7 * s, 0)], .3, wl, .01); b.location = (x, y - .05, z - .05)
    g = random.Random(12); L = [(.0, .10, .50, .55), (-.52, .46, .32, .2), (.56, .52, .34, .25), (.66, -.12, .24, .5), (-.70, -.10, .25, .45), (.10, .80, .22, -.2), (-.20, .74, .15, -.5), (.34, .14, .13, -.6), (-.36, .10, .14, -.6), (.82, .82, .14, -.6), (-.84, .84, .15, -.6)]
    for i, (x, y, s, z) in enumerate(L): j = lantern(s * 1.05, 1.5); j.location = (x, y, z); j.rotation_euler = (.15, i, g.uniform(-.2, .2)); halo('#ff9a30', (x, y, z - .3), s * 1.7, .7)
    for x, y in ((0, -.4), (-.5, -.5), (.5, -.55)): lamp((x, y, .9), '#ff9a40', 5)
    sparks(30, ['#ffe0a0', '#ffb050', '#c0a0ff'], (0, .1, 0), 1.25, 5, r0=.2); return dict(mid='#4c2c98', edge='#0a0520', hot='#a060e0', at=(0, .1), rays=.25, ray='#ffb868')


# —————————————————— 鸢飞 ——————————————————
def feather(L=1.9, w=.40, n=512, seed=3):
    """翎羽：细长带弯，羽丝斜着分开几绺，尖上一点金"""
    y, x = np.mgrid[0:n, 0:n]; t = 1 - y / (n - 1); X = x / (n - 1) * 2 - 1; mid = .26 * np.sin(t * PI * .9) - .10; u = X - mid; sd = np.sign(u); W = .56 * np.clip(np.sin(np.clip((t - .10) / .90, 0, 1) ** .62 * PI), 0, 1) ** .8 * np.where(u < 0, 1.0, .72) + .001; d = np.abs(u) / W; b = t * 9 - d * 1.5 * W - np.where(u < 0, .3, 0); r = np.random.default_rng(seed).random(64); k = np.floor(b).astype(int) % 64; f = b - np.floor(b); gap = (np.abs(f - .5) * 2) ** 6 * (.35 + .65 * r[k]); a = (d + gap * .75 < .98) * (t > .13); wisp = np.sin((t * 95 - d * 16 * W)) * .5 + .5; q = np.clip(d, 0, 1)[..., None]; h = np.clip((t - .55) / .4, 0, 1)[..., None]
    col = (lin('#f4fff0') * (1 - q) ** 1.4 + lin('#28e0a0') * (1 - (1 - q) ** 1.4)) * (1 - h * .75) + (lin('#c8ffd8') * (1 - q) + lin('#0a9a78') * q) * h * .75; col = col * (.62 + .5 * wisp[..., None]) * np.where(u < 0, 1.15, .78)[..., None]; e = np.exp(-(((u + .01) / .16) ** 2 + ((t - .74) / .085) ** 2) * 1.0)[..., None]; e2 = np.exp(-(((u + .01) / .09) ** 2 + ((t - .74) / .048) ** 2) * 1.2)[..., None]; col = col * (1 - e * .95) + lin('#ffb020') * e * 1.1; col = col * (1 - e2) + lin('#0a5a8a') * e2; st = np.exp(-(u / (.020 * (1.25 - t))) ** 2) * (t < .95); col = col * (1 - st[..., None]) + lin('#fff4d0') * 1.3 * st[..., None]; return card(rgba(col, np.clip(a + st, 0, 1).astype(float)), (0, 0, 0), (L / 2, L / 2), st=1.0)


@icon('wind')
def _():
    studio('#fff4e0', '#50ffc0', '#1c5a5a'); f = feather(2.35); f.rotation_euler = (.1, .25, -.72); f.location = (-.06, .10, .3)
    for k, (r, y, a0, w, c) in enumerate([(.95, -.28, 2.6, .13, '#c8ffe8'), (.74, .05, 3.6, .12, '#80ffd0'), (.55, .36, 4.4, .10, '#d8fff0')]): P = [(cos(a) * r * (1 - .10 * i / 90), y + sin(a) * r * .34 + .16 * i / 90, -sin(a) * .55 + .1) for i, a in enumerate(np.linspace(a0, a0 + 5.0, 91))]; swoosh(P, lambda t, w=w: w * (.2 + t), c, '#0c9060', 3.0, streak=7)
    slash('#70ffc8', '#0a7a50', 1.18, (0, 0, -.6), .6, 1.3, .3, 1.7, seed=4); star4((.60, .70, .7), .36, '#e0fff0', 5); sparks(24, ['#a0ffd8', '#ffe0a0'], spread=1.2, seed=5, r0=.4); return dict(mid='#1c8466', edge='#03160f', hot='#50e0a8', rays=.4, ray='#90ffd0')


def arrowobj(c='#28c890', c2='#0a6a48', L=1.9):
    h = plate([(0, .32), (.12, -.02), (.045, .02), (.0, -.05), (-.045, .02), (-.12, -.02)], .07, steel(), .02); h.location = (0, L / 2, 0); r = tube([(0, -L / 2, 0), (0, L / 2, 0)], .030, wood('#c08a50', '#6a3a18'), 12); g = lathe([(.03, L / 2 - .08), (.05, L / 2 - .06), (.05, L / 2 + .02), (.03, L / 2 + .04)], brass(), 16); F = []
    for s in (1, -1): F.append(plate([(s * .02, -L / 2 + .52), (s * .15, -L / 2 + .34), (s * .15, -L / 2 + .02), (s * .02, -L / 2 + .10)][::s], .02, silk(c, c2), .004))
    e = plate([(.02, -L / 2 + .52), (.15, -L / 2 + .34), (.15, -L / 2 + .02), (.02, -L / 2 + .10)], .02, silk('#ff7a48', '#a03010'), .004); e.rotation_euler = (0, -PI / 2, 0); F.append(e); return join(h, r, g, *F)


@icon('tails')
def _():
    studio('#fff4e0', '#50ffc0', '#1c5a5a')
    for i, (dx, dy, z, s) in enumerate([(-.36, .30, -.05, .92), (.0, .0, .35, 1.08), (.36, -.30, .05, .92)]):
        a = arrowobj(L=1.7); a.rotation_euler = (.15, .3, -.80); a.location = (dx * .95 + .10, dy * .95 + .08, z); a.scale = (s, s, s); c = ('#80ffd0', '#0c9060') if i != 1 else ('#ffd890', '#e05a18'); swoosh([(dx - 1.1, dy - 1.05, z - .1), (dx - .5, dy - .45, z - .1), (dx + .1, dy + .10, z - .1), (dx + .52, dy + .50, z - .1)], lambda t: .05 + .10 * t, c[0], c[1], 3.0, streak=6); star4((dx * .95 + .84 * s, dy * .95 + .80 * s, z + .4), .26, '#f0fff8', 4)
    slash('#70ffc8', '#0a7a50', 1.25, (-.1, -.1, -.5), PI / 4, 1.0, .35, 1.8, seed=4); sparks(24, ['#a0ffd8', '#ffe0a0'], (.2, .2, 0), 1.25, 5, r0=.4); return dict(mid='#1c8466', edge='#03160f', hot='#50e0a8', at=(.15, .15), rays=.4, ray='#90ffd0')


def kitetex(c1, c2, c3, c4, eagle=False, n=1024):
    """纸鸢的画面，左右对称：先画一半的轮廓，翅膀上一层层羽纹从里往外变深，翅心一朵团花"""
    from PIL import Image, ImageDraw
    X = lambda P: [((x * .5 + .5) * n, (.5 - y * .5) * n) for x, y in P]; hx = lambda c, k=1.0: tuple(int(min(255, max(0, v * k))) for v in (int(c[i:i + 2], 16) for i in (1, 3, 5))); im = Image.new('RGB', (n, n), hx(c2)); d = ImageDraw.Draw(im); mk = lambda: Image.new('L', (n, n), 0)
    wing = smooth_path([(.0, .46), (.22, .52), (.55, .60), (.86, .50), (.98, .30), (.93, .12), (.78, .10), (.62, .16), (.48, .06), (.34, .10), (.18, -.02), (.0, -.05)] if not eagle else [(.0, .46), (.22, .56), (.55, .66), (.84, .54), (1.0, .18), (.88, .20), (.86, -.02), (.72, .10), (.66, -.12), (.52, .06), (.44, -.10), (.32, .06), (.16, -.04), (.0, -.05)], 160); tail = smooth_path([(.0, -.18), (.12, -.26), (.34, -.58), (.50, -.92), (.40, -.95), (.24, -.78), (.10, -.52), (.0, -.44)] if not eagle else [(.0, -.18), (.14, -.30), (.30, -.62), (.34, -.90), (.24, -.80), (.18, -.96), (.09, -.80), (.0, -.96)], 120); body = smooth_path([(.0, .74), (.10, .72), (.17, .56), (.15, .40), (.20, .18), (.17, -.08), (.09, -.34), (.0, -.42)], 120)
    if eagle: body = smooth_path([(.0, .84), (.05, .78), (.13, .72), (.17, .56), (.15, .40), (.20, .18), (.17, -.08), (.09, -.34), (.0, -.42)], 120)
    mw, mt, mb = mk(), mk(), mk(); [ImageDraw.Draw(m).polygon(X(P), fill=255) for m, P in ((mw, wing), (mt, tail), (mb, body))]
    # 羽纹：鳞片一样的弧，一排压一排
    A_ = Image.new('RGB', (n, n), hx(c2)); q = ImageDraw.Draw(A_)
    for r in range(9, -1, -1):
        for k in range(16): x = .10 + r * .098; y = .74 - k * .092 + (r % 2) * .046 - r * .004; R_ = .088; f = r / 9; t = [hx(c1), hx(c2, 1.25), hx(c2), hx(c1), hx(c2, .8), hx(c3, 1.2)][min(5, int(f * 6))]; b = X([(x - R_, y + R_), (x + R_ * 1.5, y - R_)]); q.ellipse([*b[0], *b[1]], fill=t, outline=hx(c3, .7), width=max(2, n // 220))
    im.paste(A_, (0, 0), mw); B_ = Image.new('RGB', (n, n), hx(c2)); q = ImageDraw.Draw(B_)
    for k in range(12): y = -.12 - k * .085; b = X([(-.1, y + .10), (.62, y - .14)]); q.ellipse([*b[0], *b[1]], fill=hx([c1, c2, c4][k % 3]), outline=hx(c3, .7), width=max(2, n // 220))
    im.paste(B_, (0, 0), mt); C_ = Image.new('RGB', (n, n), hx(c1)); q = ImageDraw.Draw(C_); q.polygon(X([(0, .9), (.3, .9), (.3, .44), (.10, .40), (.0, .46)]), fill=hx(c2 if not eagle else c1))
    for k in range(6): a = k * PI / 3; x, y = .10 * sin(a), .13 + .10 * cos(a); b = X([(x - .062, y + .062), (x + .062, y - .062)]); q.ellipse([*b[0], *b[1]], fill=hx(c4 if not eagle else c2), outline=hx(c3), width=max(2, n // 260))
    b = X([(-.05, .18), (.05, .08)]); q.ellipse([*b[0], *b[1]], fill=hx('#ffd860')); b = X([(.02, .66), (.13, .52)]); q.ellipse([*b[0], *b[1]], fill=(255, 250, 235), outline=hx(c3), width=n // 160); b = X([(.045, .625), (.105, .56)]); q.ellipse([*b[0], *b[1]], fill=(12, 8, 10)); q.line(X([(.01, .70), (.08, .70), (.15, .64)]), fill=hx(c3), width=n // 90)
    for k in range(4): b = X([(-.09, -.06 - k * .075), (.09, -.15 - k * .075)]); q.ellipse([*b[0], *b[1]], fill=hx([c2, c4][k % 2]), outline=hx(c3), width=max(2, n // 260))
    im.paste(C_, (0, 0), mb); a = np.maximum(np.maximum(np.asarray(mw), np.asarray(mt)), np.asarray(mb)) / 255.; o = np.asarray(im) / 255.; from scipy import ndimage as nd
    for m in (mw, mt, mb): m_ = np.asarray(m) / 255.; e = (m_ > .5) & (nd.gaussian_filter(m_, n / 130) < .86); o = np.where(e[..., None], np.array(hx(c3, .55)) / 255., o)
    h = n // 2; o[:, :h] = o[:, h:][:, ::-1]; a[:, :h] = a[:, h:][:, ::-1]; g = nd.gaussian_filter(a, 1.2); return rgba(np.clip(o, 0, 1) ** 2.2, g)
def kiteobj(t, tails=None):
    q = card(t, (0, 0, 0), 1.0, emit=False); S_ = q.modifiers.new('s', 'SUBSURF'); S_.subdivision_type = 'SIMPLE'; S_.levels = S_.render_levels = 5
    tx = bpy.data.textures.new('b', 'BLEND'); d = q.modifiers.new('w', 'SIMPLE_DEFORM'); d.deform_method = 'BEND'; d.deform_axis = 'Y'; d.angle = .7; return q


@icon('kite')
def _():
    studio('#fff4e0', '#50ffc0', '#1c5a5a', k=1.15); q = kiteobj(kitetex('#fff2d8', '#12a070', '#085040', '#ff6a40')); q.rotation_euler = (-.38, .34, .38); q.location = (.02, .14, .15); q.scale = (1.06, 1.06, 1.06)
    for k, (dx, c, c2) in enumerate([(-.10, '#ff7a48', '#a02c10'), (.12, '#ffd060', '#b0701a')]): ribbon(smooth_path([(.38 + dx, -.50, .05), (.44 + dx, -.74, .15), (.16 + dx, -.84, .2), (-.12 + dx, -.72, .15), (-.46 + dx, -.86, .1), (-.88 + dx, -.70, 0), (-1.2 + dx, -.94, 0)], 90), lambda t: .062 * (1 - .5 * t), silk(c, c2), (.2, .5, 1), solid=.01)
    for y, x0, w in ((-.34, -1.2, .16), (.66, -1.25, .10), (-.62, -.9, .08)): swoosh([(x0, y - .10, -.4), (-.4, y - .02, -.4), (.3, y + .10, -.4), (1.2, y + .42, -.4)], lambda t, w=w: w * (.3 + t), '#c0ffe4', '#0c9060', 1.8, streak=8)
    sparks(22, ['#a0ffd8', '#ffe0a0'], spread=1.2, seed=5, r0=.5); return dict(mid='#2a94a0', edge='#04202c', hot='#80f0d0', at=(.1, .2), rays=.5, ray='#c0fff0')


@icon('kitebig')
def _():
    studio('#fff0d8', '#ff9a50', '#3a4a5a', k=1.15); q = kiteobj(kitetex('#ffcf50', '#e02814', '#7a0c08', '#fff0c8', eagle=True)); q.rotation_euler = (-.30, .34, PI - .80); q.location = (.20, -.18, .35); q.scale = (1.0, 1.0, 1.0)
    jet((.10, -.05, -.05), 2.2, PI * .75, w=(.44, .55), seed=5, lick=.8); jet((-.42, -.42, .1), 1.25, PI * .75 - .15, w=(.20, .3), seed=9, cool=.2, lick=.8); jet((.50, .46, .1), 1.25, PI * .75 + .15, w=(.20, .3), seed=15, cool=.2, lick=.8)
    slash('#ffd080', '#d03008', 1.10, (.20, -.16, .55), -PI / 4, .9, .16, 2.0, seed=4); sparks(44, ['#ffe090', '#ff8a30', '#ffd0a0'], (.2, -.2, 0), 1.4, 5, bias=(PI * .75, .9), r0=.3); return dict(mid='#7a3a1c', edge='#120a08', hot='#ff9a40', at=(.1, -.05), rays=.6, ray='#ffb868')


# —————————————————— 焰棠 ——————————————————
def cracker(c='#e8203a', c2='#7a0818', L=1.0, r=.17):
    p = surf(c, c2, .5, noise=5, amt=.7, edge='#ffb0a0', bump=.15); g = brass(); return join(lathe([(0, L / 2), (r * .85, L / 2), (r, L / 2 - .03), (r, -L / 2 + .03), (r * .85, -L / 2), (0, -L / 2)], p, 28), *[lathe([(r, y - .06), (r + .012, y - .05), (r + .012, y + .05), (r, y + .06)], g, 28) for y in (L / 2 - .12, -L / 2 + .12)])


def burst(c, c2, n=34, seed=1, petals=5):
    """一朵海棠形的烟花：一根根拖着尾巴的光"""
    m = 384; o = np.zeros((m, m, 3)); g = np.random.default_rng(seed); y, x = np.mgrid[0:m, 0:m]; x, y = x / (m - 1) * 2 - 1, 1 - y / (m - 1) * 2
    for i in range(n):
        a = i / n * 2 * PI + g.uniform(-.04, .04); L = (.62 + .30 * abs(cos(a * petals / 2))) * g.uniform(.88, 1.04); u = x * cos(a) + y * sin(a); v = -x * sin(a) + y * cos(a) + .06 * u * u * cos(a); t = np.clip(u / L, 0, 1); w = .006 + .012 * t; q = np.exp(-(v / w) ** 2) * (u > .06) * (u < L) * (.15 + .85 * t ** 1.6); hd = np.exp(-(((u - L) ** 2 + v ** 2) / .022 ** 2)); k = t[..., None]; o += (lin(c) * (1 - k) + lin(c2) * k) * (q * 1.5)[..., None] + (lin(c2) * .6 + .5) * (hd * 1.8)[..., None]
    o += lin(c) * np.exp(-(np.hypot(x, y) / .20) ** 2)[..., None] * 1.6 + np.exp(-(np.hypot(x, y) / .07) ** 2)[..., None] * 1.8; return rgba(o, np.clip(o.max(-1), 0, 1))


@icon('powder')
def _():
    studio('#fff0d8', '#ff70c0', '#4a2060'); L = []
    for i, (x, y, z, a, c) in enumerate([(-.34, -.18, .0, .30, '#e8203a'), (.0, -.20, .16, .02, '#f0304a'), (.34, -.18, .0, -.28, '#d81838'), (-.17, -.10, -.22, .14, '#c01430'), (.17, -.10, -.22, -.12, '#c81834')]): k = cracker(c, L=1.05, r=.185); k.location = (x, y, z); k.rotation_euler = (0, 0, a); L.append(k)
    L.append(tube([(cos(a) * .52, -.22 + sin(a) * .06, sin(a) * .34) for a in np.linspace(0, TAU, 50)], .055, silk('#ffd070', '#b06a18'), 12, 10, lobes=3)); f = smooth_path([(.0, .30, .1), (.06, .52, .15), (-.10, .70, .2), (.10, .86, .2), (.42, .82, .25)], 60); L.append(tube(f, .030, silk('#e8d0a0', '#8a6030'), 10, 14, lobes=2)); j = join(*L); j.rotation_euler = (.12, -.22, .10); j.location = (-.06, -.18, .05); j.scale = (1.0, 1.0, 1.0)
    card(burst('#ff9a30', '#ffe890', 26, 3, 7), (.42, .62, .55), .56, st=1.2); star4((.42, .62, .75), .55, '#ffe0a0', 5); lamp((.40, .62, 1.0), '#ffa840', 16); sparks(48, ['#ffe090', '#ff9a30', '#ff60b0'], (.42, .62, 0), .95, 5, r0=.05)
    return dict(mid='#8a1c5a', edge='#16041a', hot='#ff70a0', at=(.2, .2), rays=.45, ray='#ff90c0')


@icon('rocket')
def _():
    studio('#fff0d8', '#ff70c0', '#4a2060'); k = cracker('#f0284a', '#8a0a28', 1.0, .24); c = lathe([(0, .52), (.10, .30), (.30, .0), (.26, -.03), (0, -.02)], brass(), 40); c.location = (0, .50, 0); s = tube([(-.28, .3, 0), (-.28, -1.4, 0)], .035, wood('#c08a50', '#6a3a18'), 10); w = [plate([(.22, -.10), (.46, -.42), (.46, -.66), (.22, -.48)], .03, silk('#ffb838', '#c05a10'), .006)]; e = plate([(-.22, -.10), (-.22, -.48), (-.46, -.66), (-.46, -.42)], .03, silk('#ffb838', '#c05a10'), .006); b = join(k, c, s, *w, e); b.rotation_euler = (.15, .35, -.80); b.location = (.26, .26, .2); b.scale = (.86, .86, .86)
    for w, o, c, c2 in ((.24, 0, '#ffd060', '#ff3a10'), (.10, .22, '#ff80c8', '#b010a0'), (.10, -.22, '#ff80c8', '#b010a0')): swoosh([(-1.2 + o, -1.15 - o, -.1), (-.75 + o, -.72 - o, 0), (-.40 + o * .8, -.36 - o * .8, .05), (-.05 + o * .5, -.04 - o * .5, .1)], lambda t, w=w: w * (1.25 - t * .75), c, c2, 3.4, streak=8, tail=-1.0)
    jet((-.10, -.08, .08), 1.9, -PI * .75, w=(.30, .50), seed=5, lick=.85); jet((-.10, -.08, .02), 1.7, -PI * .75 + .3, w=(.24, .4), seed=12, lick=.8, c='#ff3a90', hot='#ff9ad0', dk='#7a0850', st=.9); jet((-.10, -.08, .02), 1.7, -PI * .75 - .3, w=(.24, .4), seed=21, lick=.8, c='#ff3a90', hot='#ff9ad0', dk='#7a0850', st=.9); star4((.92, .90, .6), .4, '#ffe8c0', 5); sparks(50, ['#ffe090', '#ff9a30', '#ff60b0'], (-.2, -.2, 0), 1.3, 5, bias=(-PI * .75, .45), r0=.1)
    return dict(mid='#8a1c6a', edge='#16041a', hot='#ff70a0', at=(.1, .1), rays=.4, ray='#ff90c0')


@icon('spinner')
def _():
    studio('#fff0d8', '#ff70c0', '#4a2060'); L = [lathe([(0, .10), (.16, .10), (.20, .05), (.20, -.05), (.16, -.10), (0, -.10)], brass(), 40)]
    for i in range(3): a = i / 3 * TAU + .4; k = cracker('#f0284a', '#8a0a28', .62, .14); k.location = (cos(a) * .40, 0, sin(a) * .40); k.rotation_euler = (PI / 2, 0, 0); q = join(k); q.rotation_euler = (0, 0, 0); k.rotation_euler = Euler((PI / 2, 0, 0)).to_matrix().to_euler(); k.rotation_mode = 'QUATERNION'; k.rotation_quaternion = Vector((cos(a), 0, sin(a))).to_track_quat('Y', 'Z'); L.append(q)
    L.append(tube([(cos(a) * .72, 0, sin(a) * .72) for a in np.linspace(0, TAU, 80)], .045, brass(), 12)); j = join(*L); j.rotation_euler = (1.02, .0, .16); j.location = (0, 0, .15)
    for i in range(3): a0 = i / 3 * TAU + .5; P = [((.74 + .55 * t) * cos(a0 - 2.1 * t), (.74 + .55 * t) * sin(a0 - 2.1 * t) * .86, .1) for t in np.linspace(1, 0, 60)]; swoosh(P, lambda t: .20 * (1.15 - t), '#ffd060', '#ff2a60', 3.2, streak=8, tail=-.9); jet((.74 * cos(a0), .74 * sin(a0) * .86, .40), .95, a0 - PI / 2 - .10, w=(.22, .5), seed=4 + i * 5, lick=.85); star4((.76 * cos(a0), .76 * sin(a0) * .86, .6), .34, '#ffe8a0', 4)
    halo('#ff5a70', (0, 0, -.6), 1.3, .9); lamp((0, 0, 1.2), '#ffb060', 14); sparks(60, ['#ffe090', '#ff9a30', '#ff60b0'], (0, 0, 0), 1.35, 5, r0=.6); return dict(mid='#8a1c6a', edge='#16041a', hot='#ff8a60', rays=.4, ray='#ffb080')


@icon('fireworks')
def _():
    studio('#ffd8c0', '#8a50ff', '#2c1c60', k=.4)
    for i, (x, y, s, c, c2, z, p) in enumerate([(-.05, .18, .92, '#ff3a90', '#ffd860', 0, 5), (.62, .56, .50, '#ffb030', '#ff5a30', -.3, 6), (-.66, .62, .44, '#38c8ff', '#c090ff', -.3, 5), (.68, -.20, .40, '#a050ff', '#ff90d0', -.2, 5), (-.70, -.16, .36, '#60f080', '#ffe070', -.2, 6)]): card(burst(c, c2, 38 if i == 0 else 28, i + 2, p), (x, y, z), s, i * .3, st=1.15)
    rf = surf('#2a2450', '#120c28', .5, noise=5, amt=.8, edge='#ffa0d8', bump=.3)
    for x, y, s, z in ((-.62, -.84, .62, .2), (.62, -.88, .70, .3), (.0, -.80, .46, .1)): P = [(-1, 0), (-.82, .10), (-.42, .34), (0, .44), (.42, .34), (.82, .10), (1, 0), (1.04, .10), (.96, -.08), (-.96, -.08), (-1.04, .10)]; o = roof(s, rf); o.location = (x, y, z); b = plate([(-.7 * s, -.6), (.7 * s, -.6), (.7 * s, 0), (-.7 * s, 0)], .3, surf('#3a1c50', '#1a0a30', .7, edge='#ffa0d8'), .01); b.location = (x, y - .05, z - .05)
    for x, y in ((-.62, -.98), (.62, -.98), (.0, -.92)): o = plate([(-.06, -.06), (.06, -.06), (.06, .06), (-.06, .06)], .04, glow('#ffb040', 3), .01); o.location = (x, y, .55)
    lamp((-.05, .1, .8), '#ff60a0', 10); sparks(60, ['#ffe090', '#ff80c0', '#90e0ff'], (0, .2, 0), 1.35, 5, r0=.2); return dict(mid='#5a1c7a', edge='#0a0420', hot='#d04090', at=(0, .15), rays=.0)


# —————————————————— 召唤师技能和通用按钮 ——————————————————
def swordobj(L=1.7, w=.12):
    """一口剑：中脊、血槽、吞口、缠绳的柄"""
    b = grid(lambda u, v: ((lambda t, a: ((w * (1 - .25 * t) * min(1, (1 - t) * 7) ** .8) * cos(a), t * L, .042 * (1 - .4 * t) * min(1, (1 - t) * 7) ** .8 * sin(a) * (1 - .55 * abs(cos(a)) ** 3)))(v, u * TAU)), 40, 40, edgem()); g = plate(smooth_path([(-.34, .05), (-.24, .09), (0, .06), (.24, .09), (.34, .05), (.26, -.06), (.08, -.10), (0, -.14), (-.08, -.10), (-.26, -.06)], 50, True), .12, brass(), .03); h = tube([(0, -.08, 0), (0, -.58, 0)], .055, silk('#c02030', '#5a0810'), 14, 26, lobes=2); q = ball(.09, (0, -.64, 0), brass(), 3); j = ball(.05, (0, -.02, .07), glow('#ff5a28', 3), 3); return join(b, g, h, q, j)


def bolt(P, r=.02, c='#ffffff', c2='#60c0ff', seed=1, k=7):
    """一道电：折线，里白外蓝"""
    g = random.Random(seed); Q = [P[0]]
    for a, b in zip(P[:-1], P[1:]):
        for i in range(1, 5): t = i / 4; Q.append(tuple(a[m] * (1 - t) + b[m] * t + (g.gauss(0, .045) if i < 4 and m < 2 else 0) for m in range(3)))
    n = len(Q) - 1; f = lambda t: r * (1.25 - t); tube(Q, f, glow(c, k), 6).visible_shadow = False; o = tube(Q, lambda t: f(t) * 2.4, glow(c2, k * .3), 6); o.visible_shadow = False; o.location = (0, 0, -.05)


def bootobj(c='#2c6ad8', c2='#122a70'):
    """布靴：翘头、厚底、镶边"""
    m = silk(c, c2); P = [(0, .78, 0, .29), (0, .62, 0, .30), (0, .45, 0, .30), (0, .20, 0, .30), (.02, -.05, 0, .30), (.10, -.25, 0, .30), (.30, -.32, 0, .27), (.50, -.36, 0, .24), (.68, -.34, 0, .20), (.80, -.26, 0, .14), (.88, -.15, 0, .09), (-.08, -.28, 0, .27)]; b = blob(P, m, .04, .5, 1); b.scale = (1, 1, .82)
    S_ = plate(smooth_path([(-.32, -.44), (.0, -.46), (.4, -.50), (.72, -.44), (.92, -.24), (1.0, -.08), (.96, -.30), (.80, -.56), (.4, -.62), (0, -.60), (-.34, -.58)], 60, True), .42, paper('#fff6e4', '#e0c8a0'), .04); g = brass(); t = join(lathe([(.27, .86), (.345, .86), (.36, .95), (.29, .98), (.27, .92), (.0, .90)], g, 40), lathe([(.0, .93), (.28, .93)], surf('#0a1430', '#050a1a', .9, edge=None), 40)); q = [tube([(cos(a) * .285, .42 + .05 * cos(a), sin(a) * .24) for a in np.linspace(0, TAU, 40)], .03, g, 10), tube(smooth_path([(.30, .30, .16), (.36, -.02, .22), (.56, -.16, .18), (.80, -.12, .06)], 30), .022, g, 8)]; return join(b, S_, t, *q)


@icon('blink')
def _():
    studio('#fff4d8', '#ffc040', '#3a2c70')
    for (x, y, z, r, k, c, c2) in ((-.52, -.50, -.3, .52, 1.8, '#b080ff', '#4a18d0'), (.36, .34, .2, .88, 2.6, '#ffe080', '#ff8a10')): q = card(mark(1, c, c2, k), (x, y, z), r); q.rotation_euler = (-.35, .75, .1)
    for w, o, c, c2 in ((.17, 0, '#fff0b0', '#ff9a18'), (.08, .20, '#ffe080', '#d05a10'), (.08, -.20, '#c090ff', '#4a18d0')): swoosh([(-1.05 + o, -1.0 - o, .0), (-.55 + o, -.50 - o, .1), (-.10 + o * .7, -.12 - o * .7, .35), (.42 + o * .3, .38 - o * .3, .5)], lambda t, w=w: w * (.25 + t), c, c2, 4, streak=7)
    slash('#ffe890', '#ff8a10', .72, (.34, .32, .55), PI / 4, 1.2, .30, 2.8, seed=3); star4((.44, .42, .8), 1.05, '#fff0c0', 7); star4((.44, .42, .82), .5, '#ffffff', 6, PI / 4); lamp((.4, .4, 1.1), '#ffd070', 20); sparks(50, ['#fff0b0', '#ffb030', '#c0a0ff'], (.40, .38, 0), 1.2, 5, r0=.1)
    return dict(mid='#5a3a9c', edge='#0c0620', hot='#ffb030', at=(.3, .3), rays=.7, ray='#ffd880')


@icon('haste')
def _():
    studio('#fff4e0', '#60e0ff', '#1c3a7a'); b = bootobj('#20a8e8', '#0c3a90'); b.rotation_euler = (.12, -.35, .34); b.location = (.06, -.20, .15); b.scale = (.98, .98, .98)
    for y, x0, w, z in ((-.62, -1.25, .15, .4), (-.10, -1.25, .12, -.3), (.38, -1.2, .16, -.3), (.80, -.9, .08, -.3)): swoosh([(x0, y - .16, z), (-.5, y - .04, z), (.2, y + .02, z), (1.15, y + .28, z)], lambda t, w=w: w * (.25 + t), '#c0f8ff', '#1080e0', 3, streak=8, tail=-.3)
    for k in range(3): x = -.86 + k * .24; q = plate([(x, .66), (x + .14, .66), (x + .34, .42), (x + .14, .18), (x, .18), (x + .20, .42)], .04, glow(['#1a80e0', '#40c0ff', '#e0fcff'][k], 1.6 + k), .01); q.location = (0, 0, -.2)
    for a, s in ((2.35, 1.0), (2.75, .8), (3.12, .62)): f = card(blaze('jet', '#30b8ff', '#c0f8ff', '#ffffff', '#0c3a90', seed=int(a * 9), w=(.34, .30), lick=.7), (.02 + cos(a) * .55 * s, .42 + sin(a) * .5 * s, -.05), .52 * s, a - PI / 2, st=1.1)
    sparks(30, ['#e0fcff', '#60d0ff'], (-.1, -.1, 0), 1.3, 5, bias=(PI, .6), r0=.4); return dict(mid='#1c5aa8', edge='#04102c', hot='#50c0ff', at=(.1, 0), rays=.45, ray='#a0e8ff')


def leafobj(L=1.0, w=.30, c='#58d838', c2='#0c7a34'):
    f = lambda u, v: ((v - .5) * 2 * w * sin(min(1, u * 1.02) ** .8 * PI) ** .8 + .10 * sin(u * 2), u * L, .16 * abs(v - .5) * 2 * sin(u * PI) + .30 * u * u - .012 * abs(sin((u * 9 - abs(v - .5) * 3) * PI))); m = surf(c, c2, .30, noise=3, amt=.8, edge='#e8ffb0', coat=.6, sss=.15, bump=.12, emit=c, es=.10); return join(grid(f, 60, 24, m, solid=.015), tube([(.10 * sin(u * 2), u * L, .30 * u * u + .02) for u in np.linspace(0, 1, 30)], lambda t: .022 * (1.1 - t), surf('#d8ff90', '#78c040', .4), 8))


@icon('mend')
def _():
    studio('#fff8dc', '#80ff90', '#1c5a4a'); L = []
    for a, s, z in ((.0, 1.12, .1), (.92, .92, .0), (-.92, .92, .0), (1.75, .62, .18), (-1.75, .62, .18)): q = leafobj(1.0); q.rotation_euler = (.25, 0, a); q.location = (0, -.42, z); q.scale = (s, s, s); L.append(q)
    b = ball(.17, (0, -.40, .30), liquid('#a0ffb0', '#10a050', .5), 4); g = glow('#f0ffc0', 4); plate([(-.055, -.17), (.055, -.17), (.055, -.055), (.17, -.055), (.17, .055), (.055, .055), (.055, .17), (-.055, .17), (-.055, .055), (-.17, .055), (-.17, -.055), (-.055, -.055)], .05, g, .015).location = (0, -.38, .56)
    for k in range(2): P = [(cos(a) * (.98 - .1 * i / 90), -.46 + sin(a) * .34 + .55 * i / 90, -sin(a) * .7) for i, a in enumerate(np.linspace(k * PI + .3, k * PI + 4.4, 91))]; swoosh(P, lambda t: .13 * (.2 + t), '#e0ff90', '#18b050', 3, streak=6)
    halo('#a0ff70', (0, -.1, -.6), 1.2, 1.0); lamp((0, -.3, 1.3), '#d0ff90', 10); star4((.0, .72, .8), .42, '#f0ffd0', 5); sparks(34, ['#e0ffa0', '#80ffa0', '#ffffff'], (0, -.1, 0), 1.2, 5, r0=.3); return dict(mid='#1c8048', edge='#03160c', hot='#80f060', at=(0, -.1), rays=.7, ray='#d0ffa0')


@icon('smite')
def _():
    studio('#fff0d8', '#60b0ff', '#2c3a7a'); st = surf('#465068', '#1c2236', .5, noise=4, amt=.9, edge='#a8d0ff', bump=.5, coat=.3); g = brass(); L = [put(plate([(-.52, -.52), (.52, -.52), (.52, .52), (-.52, .52)], .62, st, .06), r=(PI / 2, 0, 0)), put(plate([(-.44, -.44), (.44, -.44), (.44, .44), (-.44, .44)], .12, g, .03), p=(0, .34, 0), r=(PI / 2, 0, 0))]
    # 钮：一只蹲着的小兽
    L.append(blob([(-.16, .46, 0, .20), (.04, .50, 0, .22), (.22, .60, 0, .20), (.30, .76, 0, .16), (.42, .72, 0, .10), (-.30, .52, 0, .11), (-.38, .66, 0, .08), (.18, .42, .14, .10), (.18, .42, -.14, .10), (-.14, .42, .16, .11), (-.14, .42, -.16, .11), (.26, .92, .09, .055), (.26, .92, -.09, .055)], g, .035, .5)); j = join(*L); j.rotation_euler = (.42, -.62, .10); j.location = (0, .16, 0); j.scale = (.86, .86, .86)
    for i, a in enumerate((-2.55, -1.95, -1.2, -.62)): x, y = cos(a), sin(a); bolt([(x * .42, -.36 + y * .10, .5), (x * .75, -.40 + y * .38, .55), (x * 1.18, -.38 + y * .72, .6)], .017, '#ffffff', '#40a0ff', i + 3)
    for x in (-.80, .84): bolt([(x * .9, 1.2, -.2), (x * .72, .7, -.2), (x * .95, .25, -.2), (x * .68, -.3, -.1)], .030, '#fff4c0', '#ffa020', int(x * 9) + 20)
    q = card(mark(2, '#ffc050', '#e04808', 1.5), (0, -.52, -.1), 1.25); q.rotation_euler = (-1.05, 0, 0); lamp((0, -.55, 1.0), '#60b0ff', 22); bits(12, st, (0, -.5, .3), 1.1, (.03, .08), 5, .5, z=.2); sparks(40, ['#ffffff', '#80c8ff', '#ffc040'], (0, -.45, 0), 1.3, 5, r0=.2)
    return dict(mid='#2c4a9c', edge='#060a20', hot='#60a8ff', at=(0, -.2), rays=.7, ray='#a0d0ff')


@icon('reap')
def _():
    studio('#fff0e0', '#ff4a50', '#4a1c3a'); C = smooth_path([(-.16, -.34, 0), (.02, .06, 0), (.30, .42, 0), (.66, .68, 0), (1.06, .80, 0)], 60)
    def f(u, v):
        t = v * 59; i = min(58, int(t)); q = C[i] * (1 - (t - i)) + C[i + 1] * (t - i); d = C[i + 1] - C[i]; d /= np.hypot(d[0], d[1]); nx, ny = d[1], -d[0]; w = .20 * (1 + .25 * sin(v * PI)) * min(1, (1 - v) * 3.2) ** .75; a = u * TAU; s = cos(a); return (q[0] + nx * w * (s * .5 + .1), q[1] + ny * w * (s * .5 + .1), .055 * sin(a) * max(0, .5 - s * .5) ** .6)
    b = grid(f, 40, 60, edgem('#f4f6ff', '#9098b8')); g = plate(smooth_path([(-.42, -.24), (-.20, -.22), (.06, -.46), (.10, -.64), (-.04, -.62), (-.32, -.40)], 40, True), .16, brass(), .04); h = tube(smooth_path([(-.14, -.40, 0), (-.38, -.66, 0), (-.74, -.92, 0)], 30), .085, silk('#5a1420', '#1c0408'), 16, 14, lobes=3); j = join(b, g, h, ball(.11, (-.78, -.95, 0), brass(), 3)); j.rotation_euler = (-.12, .25, .04); j.location = (-.06, .04, .25); j.scale = (1.06, 1.06, 1.06)
    slash('#ff3038', '#7a0410', 1.22, (-.16, -.16, -.1), PI / 4 + .1, 1.25, .50, 2.8, seed=6); slash('#ff7060', '#a00818', .84, (-.02, -.18, .60), PI / 4 - .25, .9, .20, 2.4, seed=9); r = liquid('#e01020', '#50040a', .25); blob([(.98, .52, .2, .07), (.96, .40, .2, .055), (.96, .30, .2, .035), (.60, -.02, .3, .06), (.64, -.12, .3, .045), (.30, -.50, .3, .05), (.82, .10, .1, .04)], r, .025, .5)
    star4((.92, .74, .8), .60, '#fff0e8', 7); sparks(30, ['#ff6060', '#ffd0a0'], (.2, .2, 0), 1.25, 5, r0=.3); return dict(mid='#8a1020', edge='#14030a', hot='#ff4030', at=(.1, .1), rays=.45, ray='#ff8070')


@icon('purge')
def _():
    studio('#fff8e0', '#ffd060', '#3a3a80'); m = iron(); def_ = lambda a, k=.95, r=.075: [(cos(t) * .21, sin(t) * .34 * k, 0) for t in a]
    full = np.linspace(0, TAU, 60); L = []
    for (x, y, z, r, t, op) in ((-.92, .74, .0, .80, 0, 0), (-.60, .44, .0, .85, 1, 0), (.92, -.74, .0, .80, 0, 0), (.60, -.46, .0, .85, 1, 0), (-.26, .20, .1, .62, 0, 1), (.27, -.18, .1, .62, 0, 2)):
        a = full if not op else (np.linspace(.55, TAU - .55, 50) - PI / 2 if op == 1 else np.linspace(.55, TAU - .55, 50) + PI / 2); q = tube(def_(a), .082, m, 16)
        if op: ends = [ball(.082, (cos(k) * .21, sin(k) * .323, 0), molten(5, '#ff8a18', '#ffe890', '#40160a'), 3) for k in (a[0], a[-1])]; q = join(q, *ends)
        q.rotation_euler = (0, 1.25 if t else 0, 0); w = join(q); w.rotation_euler = (0, 0, r); w.location = (x, y, z)
    star4((0, 0, .7), 1.15, '#fff0c0', 7); star4((0, 0, .72), .62, '#ffffff', 6, PI / 4); q = card(mark(1, '#ffe8a0', '#ffa020', 2.0), (0, 0, -.6), 1.1); lamp((0, 0, 1.0), '#ffd880', 22); bits(16, [m, molten()], (0, 0, .3), 1.05, (.03, .09), 5, .28, z=.3); sparks(56, ['#fff0c0', '#ffb840', '#ffffff'], (0, 0, 0), 1.3, 5, r0=.1)
    return dict(mid='#4a4aa0', edge='#080820', hot='#ffd060', rays=1.0, ray='#ffe8a0')


@icon('recall')
def _():
    studio('#fff4d8', '#60d0ff', '#1c3a7a', k=.9); rf = surf('#2a6ab8', '#123060', .4, noise=6, amt=.8, edge='#c0ecff', coat=.5, bump=.2); w = surf('#c83828', '#6a1410', .5, edge='#ffb090'); g = brass(); L = []
    for y, s in ((.16, .92), (-.22, .72)): r = roof(s, rf); r.location = (0, y, 0); L.append(r)
    for x in (-.42, .42, -.16, .16): L.append(tube([(x, -.20, 0), (x, -.78, 0)], .05, w, 14)); L.append(tube([(x * .9, .18, -.05), (x * .9, -.02, -.05)], .045, w, 12))
    L += [put(plate([(-.72, -.06), (.72, -.06), (.72, .06), (-.72, .06)], .7, surf('#b8c4d4', '#6a7890', .6, edge='#ffffff'), .02), p=(0, -.82, 0)), ball(.075, (0, .66, 0), g, 3), tube([(0, .60, 0), (0, .80, 0)], lambda t: .03 * (1 - t) + .008, g, 8)]; L.append(put(plate([(-.15, -.55), (.15, -.55), (.15, -.05), (-.15, -.05)], .02, glow('#ffd060', 4), .004), p=(0, -.22, .0))); j = join(*L); j.rotation_euler = (.16, -.34, 0); j.location = (0, -.02, 0); j.scale = (.90, .90, .90)
    n = 128; y, x = np.mgrid[0:n, 0:n]; t = 1 - y / (n - 1); u = np.abs(x / 63.5 - 1); f = .7 + .3 * np.interp(x, np.arange(n), np.random.default_rng(3).random(n)); card(rgba(np.ones((n, n, 3)) * (lin('#40b8ff') + .15), np.clip(1 - u ** 3, 0, 1) * (1 - t) ** 1.1 * f * .75), (0, .16, -.7), (.98, 1.1), st=1.5)
    for k, (yy, r, c) in enumerate([(-.80, 1.02, '#e0f8ff'), (-.42, 1.08, '#70d0ff'), (.0, 1.02, '#40a8ff')]): swoosh([(cos(a) * r, yy + sin(a) * r * .30 + .22 * i / 90, -sin(a) * r * .9) for i, a in enumerate(np.linspace(k * 2.1 + .5, k * 2.1 + 5.0, 91))], lambda t: .10 * (.2 + t), c, '#0c50c0', 3.4, streak=5)
    q = card(mark(6, '#d0f4ff', '#2080f0', 2.4), (0, -.86, -.05), 1.2); q.rotation_euler = (-1.15, 0, 0); lamp((0, -.7, 1.2), '#50b8ff', 16); sparks(36, ['#e0f8ff', '#60c8ff', '#ffe0a0'], (0, 0, 0), 1.25, 5, r0=.4); return dict(mid='#1c5ab0', edge='#040e28', hot='#60c8ff', at=(0, .1), rays=.5, ray='#b0e8ff')


@icon('regen')
def _():
    studio('#fff8dc', '#80ffb0', '#1c5a4a'); gl = glaze('#e8fff4', '#90d8c0'); P = smooth_path([(.0, -.86), (.34, -.86), (.42, -.76), (.62, -.34), (.56, .02), (.30, .26), (.16, .36), (.15, .58), (.24, .66), (.22, .72), (.12, .70), (.0, .70)], 80); b = lathe(P, gl, 80); g = brass(); L = [b, lathe([(.17, .34), (.20, .36), (.20, .42), (.17, .44)], g, 40), lathe([(.0, .98), (.07, .96), (.13, .86), (.11, .74), (.13, .66), (.0, .66)], surf('#e04028', '#8a1408', .3, coat=.6, edge='#ffc0a0'), 32)]
    h = smooth_path([(.0, -.18), (.13, .02), (.32, .02), (.36, -.18), (.22, -.42), (.0, -.62), (-.22, -.42), (-.36, -.18), (-.32, .02), (-.13, .02)], 80, True); hh = grid(lambda u, v: (lambda p, r: (p[0] * r, (p[1] + .26) * r - .26, 1.0 * math.sqrt(max(.0, .62 ** 2 - (p[0] * r) ** 2 - (((p[1] + .26) * r) * .75) ** 2)) + .02 + .05 * (1 - r * r)))(h[int(u * 79.99)], v), 80, 8, surf('#40f090', '#0a9048', .12, coat=1, edge='#f0fff0', emit='#30f080', es=.8)); L.append(hh); j = join(*L); j.rotation_euler = (.10, -.20, .14); j.location = (.0, .04, .1)
    for k in range(2): swoosh([(cos(a) * (1.0 - .12 * i / 90), -.50 + sin(a) * .34 + .75 * i / 90, -sin(a) * .8) for i, a in enumerate(np.linspace(k * PI + .3, k * PI + 4.6, 91))], lambda t: .14 * (.2 + t), '#d0ffc0', '#10b060', 3, streak=6)
    for x, y, s in ((-.74, .52, .13), (.78, .28, .10), (.62, .78, .08)): q = plate([(-.3, -1), (.3, -1), (.3, -.3), (1, -.3), (1, .3), (.3, .3), (.3, 1), (-.3, 1), (-.3, .3), (-1, .3), (-1, -.3), (-.3, -.3)], .3, glow('#b0ffc0', 3), .08); q.scale = (s, s, s); q.location = (x, y, .3)
    halo('#60ffa0', (0, -.1, -.6), 1.25, 1.0); star4((-.24, .10, 1.0), .28, '#ffffff', 5); sparks(28, ['#d0ffc0', '#80ffb0', '#ffffff'], (0, -.1, 0), 1.2, 5, r0=.5); return dict(mid='#148058', edge='#03160f', hot='#60f0a0', at=(0, -.1), rays=.6, ray='#b0ffd0')


@icon('attack')
def _():
    studio('#fff4e0', '#ff9a50', '#3a3a70'); o = swordobj(1.62, .125); o.rotation_euler = (.16, .55, -.78); o.location = (-.52, -.50, .25); slash('#ffd070', '#e8480a', 1.24, (-.30, -.30, -.15), PI / 4 + .12, 1.35, .46, 2.8, seed=5); slash('#fff0c0', '#ff9a30', .92, (-.24, -.24, .55), PI / 4 - .35, .85, .16, 2.6, seed=9)
    star4((.66, .66, .9), .9, '#fff4d8', 7); star4((.66, .66, .92), .42, '#ffffff', 6, PI / 4); lamp((.6, .6, 1.2), '#ffc070', 14); sparks(40, ['#fff0b0', '#ffa030'], (.5, .5, 0), 1.1, 5, r0=.1); return dict(mid='#7a3a1c', edge='#120810', hot='#ffa040', at=(.15, .15), rays=.6, ray='#ffd090')


@icon('minion')
def _():
    studio('#fff4e0', '#70b0ff', '#2c3a7a'); g = brass(); m = steel('#9ab0d0'); L = [lathe(smooth_path([(.0, .62), (.20, .58), (.44, .38), (.54, .06), (.56, -.10), (.60, -.14), (.60, -.20), (.54, -.20)], 50), m, 64), lathe([(.57, -.08), (.625, -.08), (.625, -.20), (.57, -.20)], g, 64), lathe([(.0, .80), (.05, .78), (.09, .70), (.06, .62), (.10, .58), (.0, .56)], g, 32)]
    f = surf('#ffd8b0', '#e0a070', .6, sss=.2, edge=None, bump=0, emit='#ff9a60', es=.10); lamp((.1, -.5, 2.0), '#ffe0c0', 16); L.append(ball(.49, (0, -.26, .06), f, 4, (1, 1.0, .95))); [L.append(put(ball(.070, (x, -.36, .52), surf('#101018', '#101018', .1, edge=None, coat=1, bump=0), 3, (.9, 1.25, .5)))) for x in (-.17, .17)]; [L.append(tube([(x - .09 * q, -.215, .52), (x + .09 * q, -.265, .525)], .024, surf('#3a1c10', '#3a1c10', .7), 8)) for x, q in ((-.18, 1), (.18, -1))]
    for x in (-1, 1): L.append(grid(lambda u, v: (x * (.50 + .10 * v + .03 * sin(u * 3)), -.12 - .46 * v, (u - .5) * .62 - .02), 10, 10, m, solid=.04))
    L.append(tube(smooth_path([(0, .74, 0), (.02, 1.02, -.05), (-.14, 1.16, -.15), (-.34, 1.02, -.25), (-.44, .74, -.3)], 40), lambda t: .05 + .13 * sin(t * PI) ** .7, silk('#f03030', '#8a0a10'), 18, 9, lobes=5)); L.append(lathe([(.0, -.56), (.30, -.58), (.56, -.70), (.66, -1.0), (.0, -1.0)], surf('#2a5ac8', '#122a70', .5, edge='#a0c8ff'), 48)); j = join(*L); j.rotation_euler = (.12, -.32, .04); j.location = (.04, -.06, .1); j.scale = (.92, .92, .92)
    for k in (1, -1): s_ = join(tube([(0, -1.4, 0), (0, .92, 0)], .035, wood(), 10), plate([(0, .42), (.11, .12), (.05, .0), (-.05, .0), (-.11, .12)], .06, steel(), .018)); s_.children[1].location = (0, .92, 0); s_.rotation_euler = (0, 0, .62 * k); s_.location = (0, -.10, -.6)
    sparks(14, ['#ffe0a0', '#a0d0ff'], spread=1.2, seed=5, r0=.6); return dict(mid='#2c5ab0', edge='#060c24', hot='#80b8ff', rays=.45, ray='#b0d8ff')


@icon('tower')
def _():
    studio('#fff4e0', '#60e0ff', '#1c3a7a'); st = surf('#a8b4c8', '#5a6680', .6, noise=6, amt=.8, edge='#ffffff', bump=.4); g = brass(); rf = surf('#1c8aa0', '#0c3a58', .4, noise=6, amt=.8, edge='#b0fcff', coat=.5, bump=.2); L = [lathe([(.0, -1.1), (.60, -1.1), (.56, -.92), (.44, -.88), (.38, -.30), (.46, -.24), (.46, -.14), (.34, -.12), (.30, .22), (.40, .28), (.40, .36), (.0, .36)], st, 8), lathe([(.47, -.24), (.50, -.22), (.50, -.16), (.47, -.14)], g, 8)]
    for i in range(8): a = i / 8 * TAU + PI / 8; L.append(tube([(cos(a) * .62, -.22, sin(a) * .62), (cos(a) * .36, .02, sin(a) * .36)], .03, rf, 8)); L.append(tube([(cos(a) * .30, .34, sin(a) * .30), (cos(a) * .24, .58, sin(a) * .24)], .035, g, 8))
    L.append(lathe([(.64, -.24), (.36, .02), (.34, -.04), (.60, -.28)], rf, 8)); L.append(lathe(smooth_path([(.0, 1.02), (.05, .92), (.16, .74), (.40, .60), (.50, .60), (.48, .55), (.0, .58)], 40), rf, 8)); L.append(ball(.055, (0, 1.05, 0), g, 3)); j = join(*L); j.rotation_euler = (.20, .30, 0); j.location = (0, -.10, 0)
    o = ball(.20, (0, .36, .12), glow('#c0fcff', 5), 4); halo('#40d8ff', (0, .38, .5), .72, 1.0); star4((0, .38, .8), .85, '#d0fcff', 5); lamp((0, .38, .9), '#50d8ff', 14); swoosh([(.0, .38, .5), (.45, .22, .55), (.85, -.20, .6), (1.15, -.8, .6)], lambda t: .16 * (1.1 - t), '#d0fcff', '#0c90e0', 4, streak=6, tail=-1.0)
    sparks(30, ['#d0fcff', '#60d8ff', '#ffe0a0'], (0, .3, 0), 1.2, 5, r0=.3); return dict(mid='#1c6aa8', edge='#04122c', hot='#60d8ff', at=(0, .3), rays=.6, ray='#b0f0ff')


# —————————————————— 界面按钮 ——————————————————
def coin(p=(0, 0, 0), r=.16, m=None, rot=(0, 0, 0)):
    m = m or brass(); C = [(r * cos(a), r * sin(a)) for a in np.linspace(0, TAU, 49)[:-1]]; h = r * .24; o = plate(C, r * .22, m, r * .05, holes=[[(h, h), (h, -h), (-h, -h), (-h, h)]]); e = tube([(r * .92 * cos(a), r * .92 * sin(a), r * .10) for a in np.linspace(0, TAU, 49)], r * .07, m, 8); return put(join(o, e), p, rot)


def rect(w, h, d, m, p=(0, 0, 0), bev=.03): return put(plate([(-w / 2, 0), (w / 2, 0), (w / 2, h), (-w / 2, h)], d, m, bev), p)
@icon('gear')
def _():
    studio('#fff4e0', '#80b8ff', '#2c3a6a')
    def gear(n, r, m, d): P = [(q * cos(a), q * sin(a)) for i in range(n) for a, q in ((i / n * TAU + x * TAU / n, y * r) for x, y in ((-.27, .74), (-.17, 1), (.17, 1), (.27, .74)))]; return plate(P, d, m, .035, holes=[[(r * .34 * cos(a), r * .34 * sin(a)) for a in np.linspace(TAU, 0, 40)[:-1]]])
    g = brass(); a = join(gear(9, .86, g, .30), tube([(cos(t) * .50, sin(t) * .50, .15) for t in np.linspace(0, TAU, 60)], .035, bronze(), 10), tube([(cos(t) * .31, sin(t) * .31, .14) for t in np.linspace(0, TAU, 60)], .045, steel(), 10), *[put(ball(.05, (0, 0, 0), steel(), 3), (cos(k / 6 * TAU) * .50, sin(k / 6 * TAU) * .50, .17)) for k in range(6)]); put(a, (-.10, -.10, .1), (-.30, .34, .1), .88); put(gear(8, .40, steel(), .20), (.62, .60, -.25), (-.30, .34, .3), .94); lamp((0, 0, 1.2), '#ffe0a0', 6); return dict(mid='#2c4a88', edge='#060a1c', hot='#6090d8', k=.85)


@icon('board')
def _():
    studio('#fff4e0', '#80b8ff', '#2c3a6a'); L = [rect(.50, h, .44, m, (x, -.80, 0), .04) for x, h, m in ((-.54, .74, edgem('#dce8ff', '#7c90c0')), (0, 1.10, edgem('#ffd460', '#e08a18')), (.54, .50, edgem('#ffa468', '#b04a18')))]; S_ = [(q * sin(i * PI / 5), q * cos(i * PI / 5)) for i in range(10) for q in ((.34 if i % 2 == 0 else .15),)]; L.append(put(plate(S_, .16, liquid('#ffb020', '#c04c08', .5), .035), (0, .62, .05))); put(join(*L), (0, -.02, 0), (.24, -.42, 0), .86); star4((.02, .50, .7), .46, '#fff0c0', 5); return dict(mid='#2c4a88', edge='#060a1c', hot='#6090d8', k=.85)


@icon('pAtk')
def _():
    studio('#ffe8d8', '#ff7a60', '#4a2038')
    for k in (1, -1): put(swordobj(1.62, .14), (-.54 * k, -.58, .12 * k), (0, .3, -.74 * k), .98)
    star4((0, .02, .8), .7, '#ffe0b0', 7); sparks(20, ['#ffd080', '#ff6030'], (0, 0, 0), 1.1, 4, r0=.2); return dict(mid='#a02420', edge='#1c0408', hot='#ff6a40', rays=.5, ray='#ffa080')


@icon('pBack')
def _():
    studio('#f0f8ff', '#60c0ff', '#1c3a7a'); A_ = np.linspace(-.75, 2.35, 40); P = [(.80 * cos(a), .80 * sin(a)) for a in A_] + [(1.02 * cos(2.35), 1.02 * sin(2.35)), (.70 * cos(3.05), .70 * sin(3.05) - .06), (.22 * cos(2.35), .22 * sin(2.35))] + [(.44 * cos(a), .44 * sin(a)) for a in A_[::-1]]; put(plate(P, .26, surf('#50b8ff', '#1050c0', .14, coat=1, edge='#e8fcff', emit='#2080ff', es=.25), .06), (.02, -.08, .1), (-.18, .30, 0), .90); star4((-.34, .44, .7), .38, '#e0f8ff', 5); return dict(mid='#1c4a9c', edge='#040c24', hot='#50a8ff', rays=.35, ray='#a0d8ff')


@icon('pHere')
def _():
    studio('#fff8e0', '#70ffb0', '#1c4a4a'); P = smooth_path([(.0, -.86), (.10, -.62), (.34, -.16), (.50, .18), (.48, .48), (.30, .70), (.0, .78)], 60); put(join(lathe(P, surf('#38d880', '#0c7a48', .12, coat=1, edge='#e8fff0', emit='#20c070', es=.2), 64), put(ball(.24, (0, 0, 0), surf('#ffffff', '#e0f4e8', .2, coat=1), 4), (0, .30, .36))), (0, .10, .1), (.10, 0, 0), 1.0)
    for r, k in ((.62, 2.6), (1.0, 1.8)): put(card(mark(4, '#a0ffd0', '#20b070', k), (0, -.74, 0), r), r=(-1.12, 0, 0))
    star4((.18, .62, .8), .34, '#ffffff', 5); return dict(mid='#1c7a50', edge='#041810', hot='#50e098', rays=.35, ray='#a0ffd0')


@icon('shop')
def _():
    studio('#fff0d0', '#ffb860', '#3c3060'); m = surf('#b8622c', '#5a2810', .5, noise=5, amt=.9, edge='#ffcf98', coat=.3, bump=.3); P = smooth_path([(.0, -.72), (.44, -.70), (.70, -.46), (.72, -.12), (.52, .20), (.22, .42), (.20, .50), (.34, .72), (.30, .74), (.14, .52), (.0, .50)], 70); L = [lathe(P, m, 120, lambda a, y: 1 + .035 * sin(a * 9) * np.interp(y, [-.7, 0, .4, .8], [0, .6, 1.6, 2.2])), tube([(cos(a) * .235, .45, sin(a) * .235) for a in np.linspace(0, TAU, 60)], .055, silk('#e02c30', '#6a080c'), 12, 16, lobes=3), coin((0, -.14, .70), .30, None, (-.12, 0, 0))]; put(join(*L), (-.02, .02, 0), (.18, -.22, .06), 1.04); g = random.Random(5)
    for x, y, z, s in ((-.72, -.72, .4, 1.2), (-.34, -.86, .6, 1.1), (.40, -.86, .6, 1.2), (.76, -.68, .4, 1.1), (.70, .56, .2, .9)): coin((x, y, z), .18 * s, None, (g.uniform(-.9, .1), g.uniform(-.6, .6), 0))
    star4((.20, .06, .9), .40, '#fff4c0', 6); sparks(14, '#ffe090', spread=1.1, r0=.6); return dict(mid='#7a4c1c', edge='#140a04', hot='#ffb040', rays=.4, ray='#ffe0a0')


@icon('music')
def _():
    studio('#fff4e0', '#80b8ff', '#2c3a6a'); m = edgem('#ffd24a', '#d8791a'); L = [plate([(-.46, .50), (.62, .78), (.62, 1.04), (-.46, .76)], .26, m, .04), rect(.13, 1.16, .24, m, (-.395, -.52, 0), .04), rect(.13, 1.16, .24, m, (.555, -.24, 0), .04)]
    for x, y in ((-.60, -.55), (.35, -.27)): L.append(put(ball(1, (0, 0, 0), m, 5, (.31, .225, .20)), (x, y, .02), (0, 0, .42)))
    put(join(*L), (.02, -.16, .12), (-.16, .22, .05), .92)
    for q, k in ((.98, 1.0), (1.34, .6)): slash('#9af0ff', '#1470e0', q, (-.10, -.10, -.30), .55, .50, .13, 2.0 * k, seed=3); slash('#9af0ff', '#1470e0', q, (.10, -.10, -.30), PI - .55, .50, .13, 2.0 * k, seed=5, flip=True)
    star4((.60, .66, .7), .34, '#fff8d8', 6); sparks(16, ['#ffe090', '#a0f0ff'], spread=1.15, r0=.6); return dict(mid='#245a9c', edge='#060c22', hot='#58b0ff', rays=.35, ray='#a0d8ff')
