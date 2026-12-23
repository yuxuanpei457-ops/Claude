"""技能图标：每位英雄四张（被动加三招），再加召唤师技能和几个通用按钮。每个函数摆一个场景，返回背景和后期的参数。"""
from lib import *
from paint import lin

A = {}
def icon(k):
    def f(g): A[k] = g; return g
    return f


# —————————————————— 常用材质 ——————————————————
iron = lambda **k: metal('#5a6274', '#272b36', .38, noise=5, amt=.9, edge='#d4e4ff', bump=.30, **k)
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
_fb = {}
def fireball(k=0, c='#ff6a10', c2='#3a1a10', hot='#ffd070', cool=.30, thin=.10, fq=1.7, A=.42):
    """给图标单独算的火球，疙瘩更细"""
    q = (k, cool, thin, fq, A)
    if q not in _fb: sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'vfx')); import blast; _fb[q] = blast.shoot(256, 2, .80, A, 1.1 + k * 3.7, .45, cool, thin, 2.45, .30, *blast.SUN, fq)
    f = _fb[q]; a = f[..., 0]; g = np.maximum(a, .03); h = np.clip(f[..., 1] / g, 0, 1)[..., None]; l = np.clip(f[..., 2] / g, 0, 1)[..., None]; return rgba(lin(c2) * (.05 + .9 * l) * (1 - h * .8) + lin(c) * (h * .9 + h * h * 1.3) + lin(hot) * h ** 3.5 * 2.2, np.clip(a, 0, 1))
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
    card(flame(5), (-.28, -.16, .62), .44, .06, st=.9); card(flame(3, '#ff8a20', '#ffe890'), (-.08, -.36, .66), .26, -.2, st=1.0); card(flame(4), (-.46, -.34, .64), .28, .3, st=1.0); card(flame(6), (.08, .82, -.2), .46, st=.8)
    card(fireball(2, '#ff6a10', '#4a3430', cool=.62, thin=.2), (.46, .72, -.9), .8, st=.7); lamp((-.25, -.4, 1.5), '#ff7a18', 40); sparks(38, ['#ffd070', '#ff6a10'], (-.1, -.2, .8), 1.25, 3, s=(.007, .022), r0=.2, bias=(1.6, .8))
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
    o = hammerobj(); o.rotation_euler = (.35, .35, -.95); o.location = (.22, -.12, .1); o.scale = (.98, .98, .98); card(fireball(1, cool=.2), (.62, -.62, .55), .46, st=.9); star4((.55, -.45, .95), .75, '#ffd080', 7); lamp((.5, -.5, 1.1), '#ff8a30', 26); bits(9, [iron(), molten()], (.45, -.45, .4), .9, (.04, .09), 3, .25, z=.3); sparks(46, ['#ffe090', '#ff8a20'], (.52, -.48, 0), 1.3, 5, r0=.1)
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
    for i, (d, s, r) in enumerate([(.40, .34, 0), (.72, .52, .3), (1.02, .60, -.2)]): card(fireball(i, cool=.16 + .10 * i, thin=.02 + .10 * i), (-.12 + d * .76, -.02 - d * .66, .35 + i * .1), s, r, st=.9)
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
    B = [(-.42 - .30 * t, .86 - .95 * t + .35 * t * (1 - t), .1, .14 - .05 * t) for t in np.linspace(0, 1, 14)]; g = random.Random(2)
    for i in range(12): B.append((-.72 + g.gauss(0, .16), -.12 + g.gauss(0, .2), .1 + g.gauss(0, .1), g.uniform(.04, .09)))
    blob(B, L, .035, .5); swoosh(arc(.95, 2.7, 5.6, -.4, (0, -.05), .9), lambda t: .16 * (.2 + t), '#d8ff70', '#189a50', 3, streak=8)
    for i in range(9): b = ball(g.uniform(.03, .08), (g.uniform(-.95, .9), g.uniform(-.2, .95), g.uniform(-.2, .5)), surf('#e8ffb0', '#90e060', .03, trans=.7, coat=1, edge='#ffffff', emit='#a0e060', es=.5), 3)
    sparks(18, ['#e8ff90', '#ffe080'], spread=1.15, r0=.5); return dict(mid='#2c7a34', edge='#04140e', hot='#a0e040', rays=.35, ray='#d0ff80')


@icon('splash')
def _():
    studio('#fff0d0', '#60f0c0', '#1c4a5a'); g = random.Random(6); B = []
    for i in range(46): t = g.random() ** .8; w = .04 + .34 * t; B.append((-.95 + 1.15 * t + g.gauss(0, w * .3), .72 - 1.0 * t + g.gauss(0, w * .5), g.gauss(0, .08), .07 + .10 * (1 - abs(t - .5))))
    blob(B, liquid('#8cc83a', '#0c4a30', .10), .035, .5)
    for i, (x, y, s, c, c2, r) in enumerate([(.12, -.12, .50, '#18b0d8', '#102848', .4), (.42, -.08, .56, '#ff7a18', '#4a2014', -.3), (.34, -.52, .62, '#ff5a08', '#401a10', .2), (.74, -.40, .55, '#ff4a04', '#401a10', -.6), (.66, -.74, .42, '#ff8a20', '#401a10', .1)]): card(fireball(i, c, c2, '#c0ffff' if i == 0 else '#ffd070', .22 + .05 * i, .06 * i), (x, y, .25 + i * .07), s, r, st=.95)
    for i, (x, y, s, r) in enumerate([(.72, .10, .42, -.7), (.10, -.72, .40, -2.4), (.92, -.10, .36, -1.0)]): card(flame(4 + i, '#ff7a18', '#ffe080'), (x, y, .4), s, r, st=1.0)
    for i in range(12): t = g.random(); ball(g.uniform(.025, .06), (-.8 + 1.5 * t + g.gauss(0, .15), .7 - 1.2 * t + g.gauss(0, .25), .4), liquid('#a8d850', '#186038', .10), 3)
    lamp((.4, -.4, 1.2), '#ff8a30', 22); lamp((-.5, .4, 1.0), '#a0ff60', 8); sparks(36, ['#ffd880', '#80fff0', '#ff8a20'], (.1, -.1, 0), 1.3, 4, bias=(-.6, .6), r0=.3)
    return dict(mid='#1e5a4a', edge='#06100f', hot='#e08030', at=(.3, -.3), rays=.3, ray='#ffc070')


@icon('steps')
def _():
    studio('#fff0c8', '#a8ff60', '#1c5a4a'); st = surf('#e8c070', '#a86a28', .6, noise=14, amt=.9, edge='#fff0c0', bump=.5, tex=lambda M: M.mix(M.ramp(M.math('SINE', M.math('MULTIPLY', M.xyz(M.coord('UV'))[1], 170)), [(.2, 0.), (.8, 1.)]), '#b87830', '#f0cc80')); h = lathe(smooth_path([(.0, .42), (.10, .36), (.36, .14), (.72, -.06), (1.0, -.16), (1.03, -.18), (1.0, -.20), (.7, -.12), (.36, .06), (.0, .30)], 50), st, 80); k = tube([(cos(a) * .36, .155, sin(a) * .36) for a in np.linspace(0, TAU, 40)], .035, silk('#e02c30', '#6a080c'), 10); j = join(h, k); j.rotation_euler = (.62, .1, -.42); j.location = (.40, .40, .25); j.scale = (.58, .58, .58)
    P = smooth_path([(-.98, -.80), (-.35, -.86), (-.62, -.38), (.10, -.42), (-.28, .02), (.38, .06), (.42, .34)], 120); L = liquid('#8cc83a', '#0c4a2a', .10); o = ribbon([(x, y, .02 + .25 * i / 120) for i, (x, y) in enumerate(P)], lambda t: .05 + .15 * t, L, (.2, .5, 1), nv=8, solid=.05, tw=lambda u, v: .09 * sin(v * PI)); swoosh([(x - .04, y - .05, -.12) for x, y in P], lambda t: .10 + .24 * t, '#e8ff80', '#18a050', 2.6, streak=8, tail=-.4)
    g = random.Random(4)
    for i in range(18): q = P[int(g.random() * 119)]; ball(g.uniform(.025, .06), (q[0] + g.gauss(0, .16), q[1] + g.gauss(0, .13), g.uniform(.1, .5)), L, 3)
    for i, t in enumerate((.10, .42, .74)): q = P[int(t * 119)]; c = card(ringfx(5, '#f0ffb0', '#58c040'), (q[0], q[1] - .06, -.05), .30 + .05 * i); c.rotation_euler = (-1.0, 0, 0)
    star4((.10, .72, .6), .3, '#fff0a0', 5); sparks(20, ['#e8ff90', '#ffe080'], (.1, 0, 0), 1.2, 3, r0=.3); return dict(mid='#2c7a34', edge='#04140e', hot='#a8e040', at=(.2, .1), rays=.3, ray='#d0ff80')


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


@icon('paperman')
def _():
    studio('#fff0e0', '#ff5a70', '#4a1c3a'); moon((0, .22, -.95), 1.02, .3, 1.0); halo('#ff9a30', (0, .2, -1.2), 1.5, .8)
    H = [(.0, 1.0), (.13, .97), (.19, .86), (.16, .74), (.08, .68), (.10, .60), (.30, .54), (.62, .36), (.60, .26), (.30, .34), (.20, .26), (.17, .05), (.34, -.35), (.46, -.82), (.30, -.84), (.10, -.30)]; P = H + [(-x, y) for x, y in H[::-1][:-1]]; g = random.Random(4)
    for k, (x, y, z, r, s, c) in enumerate([(-.44, -.06, -.2, .42, .86, '#a8102a'), (.44, -.06, -.1, -.42, .86, '#c81830'), (0, -.02, .25, 0, 1.0, '#fff4ea')]):
        holes = [[(q * (.05 * cos(a) + 0) + dx, .05 * sin(a) + dy) for a in np.linspace(0, TAU, 10)[:-1]] for q, dx, dy in ((1, 0, .42), (1, 0, .18), (.8, .09, .30), (.8, -.09, .30))]; o = plate(P, .035, paper(c, '#6a0414' if k < 2 else '#f0c8b8'), .008, holes); o.location = (x, y, z); o.rotation_euler = (.0, .18 * (1 - k), r); o.scale = (s, s, s)
    slash('#ff4a60', '#8a0418', 1.12, (0, -.1, .55), -PI / 2 - .3, 1.0, .24, 2.6, seed=7); slash('#ff7080', '#a00820', 1.0, (.05, -.05, .5), PI - .5, .7, .18, 2.0, seed=9, flip=True)
    for i in range(14): shard(g.uniform(.02, .06), (g.uniform(-1, 1), g.uniform(-1, 1), g.uniform(.2, .7)), RED(), i, .1, 3)
    sparks(16, ['#ff8088', '#ffe0b0'], spread=1.15, seed=6, r0=.5); return dict(mid='#8a1428', edge='#14040c', hot='#ff6040', at=(0, .15), rays=.4, ray='#ffa080')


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


@icon('scroll')
def _():
    studio('#f4f0ff', '#58c0ff', '#24406a'); g = random.Random(3); pa = surf('#f0e4c8', '#c8b088', .8, noise=6, amt=.6, edge='#fff8e0', bump=.1); wd = wood('#6a3018', '#2a0e06'); L = [grid(lambda u, v: ((u - .5) * 1.76, -.78 + v * .95, -.35 + .05 * sin(u * 9)), 40, 12, pa, solid=.02)]
    for x in (-.90, .90): r = lathe([(.0, .62), (.05, .62), (.07, .56), (.05, .52), (.10, .50), (.10, -.50), (.05, -.52), (.07, -.56), (.05, -.62), (.0, -.62)], pa, 28); r.location = (x, -.32, -.27); L.append(r); [L.append(put(lathe([(0, .10), (.045, .09), (.06, .04), (.04, 0), (.06, -.02), (.06, -.06), (0, -.06)], brass() if k else wd, 20), p=(x, -.32 + y, -.27))) for k, y in ((1, .60), (1, -.60))]
    from mathutils import noise as N
    def mt(cx, cz, w, h, s, c, c2):
        def f(u, v): a = u * TAU; r = v; n_ = N.fractal(Vector((cos(a) * r * 1.8 + s, sin(a) * r * 1.8, s)), 1, 2, 5); rid = 1 - abs(sin(a * 4 + s)) * .35; return (cx + cos(a) * r * w, -.36 + h * max(0, (1 - r) ** .72 * rid + n_ * .14 * (1 - r) * r * 4), cz + sin(a) * r * w * .55)
        return grid(f, 64, 28, surf(c, c2, .7, noise=4, amt=1, edge='#e0f0ff', bump=.6, tex=lambda M: M.mix(M.ramp(M.math('MULTIPLY_ADD', M.xyz(M.coord('Object'))[1], .9, .35), [(.0, 0.), (.75, 1.)]), '#e8eef4', M.mix(M.noise(5, 7, .7, .5), c, c2))))
    L += [mt(-.36, -.10, .55, 1.0, 1.0, '#2c3e58', '#0c1420'), mt(.38, -.05, .58, 1.28, 4.2, '#24344c', '#080e18'), mt(.02, .20, .42, .70, 7.7, '#3c5270', '#101a28')]; j = join(*L); j.rotation_euler = (.12, -.16, 0); j.location = (0, .02, 0)
    for i, (x, y, s) in enumerate([(-.66, -.44, .34), (.66, -.46, .36), (.02, -.62, .36)]): f = arr('puff')[4 + i % 3]; l = np.clip(f[..., 2] / np.maximum(f[..., 0], .03), 0, 1)[..., None]; card(rgba(lin('#d0e4f4') * (.2 + .8 * l), f[..., 0] * .5), (x, y, .45 + i * .05), s, st=.7)
    slash('#60c8ff', '#0c3a90', 1.15, (0, -.05, -.7), PI / 2, 1.3, .28, 1.5, seed=3); sparks(12, ['#80d8ff', '#ffffff'], spread=1.2, seed=5, r0=.4)
    return dict(mid='#4a6a94', edge='#070c18', hot='#a0c8e8', at=(0, .2), rays=.5, ray='#c0e4ff')


# —————————————————— 灯夜 ——————————————————
def lantern(s=1.0, e=1.6, c='#ff9a30', c2='#ffe8a0', cap=None, ribs=14):
    """竹骨纸灯笼，里面点着"""
    M = Mat('paperlamp'); uv = M.xyz(M.coord('UV')); rb = M.math('ABSOLUTE', M.math('SINE', M.math('MULTIPLY', uv[1], ribs * PI))); p = M.n('ShaderNodeBsdfPrincipled'); M.l(p.outputs[0], M.out.inputs[0]); fr = M.n('ShaderNodeLayerWeight'); fr.inputs[0].default_value = .45; h = M.math('SUBTRACT', 1, fr.outputs[1]); col = M.mix(M.math('POWER', h, 2.4), '#e03a10', c2); col = M.mix(M.ramp(rb, [(.0, 0.), (.16, 1.)]), '#6a1c08', col); col = M.mix(M.math('MULTIPLY', M.noise(5, 5), .3), col, c); M.l(col, p.inputs['Base Color']); M.l(col, p.inputs['Emission Color']); M.l(M.math('MULTIPLY', M.math('ADD', M.math('POWER', h, 1.6), .18), e), p.inputs['Emission Strength']); p.inputs['Roughness'].default_value = .6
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
    for i, (x, y, s, r) in enumerate([(-.18, .22, .5, .8), (.62, -.55, .46, -2.2), (.05, -.62, .42, 2.6), (.66, .12, .38, -1.2)]): card(flame(3 + i, '#ff7a18', '#ffe080'), (x, y, .45 if i else -.1), s, r, st=1.0)
    bits(8, [wood('#8a2018', '#30080a'), paper('#ffb060', '#e05a18')], (.3, -.3, .4), .85, (.03, .08), 3, .45, z=.3, flat=.12); sparks(36, ['#ffd880', '#ff8a30', '#c0a0ff'], (.2, -.2, 0), 1.15, 5, r0=.4); return dict(mid='#4a2a8c', edge='#0a0520', hot='#ff8a30', at=(.2, -.1), rays=.5, ray='#ffa050')


@icon('guide')
def _():
    studio('#ffe8d0', '#9a60ff', '#2c1c60', k=.8); w = wood('#5a2a4a', '#200a20'); g = brass(); st = tube(smooth_path([(-.72, -1.25, .1), (-.66, -.4, .1), (-.60, .36, .1), (-.42, .78, .1), (-.06, .90, .1), (.20, .78, .1), (.22, .62, .1), (.10, .58, .1)], 80), lambda t: .062 - .022 * t, w, 14)
    for y in (-.5, .1): r = lathe([(.06, y - .04), (.085, y - .03), (.085, y + .03), (.06, y + .04)], g, 20); r.location = (-.64 + .06 * y, 0, .1)
    j = lantern(.56); j.rotation_euler = (.1, .2, .10); j.location = (.16, -.02, .2); lamp((.16, -.02, 1.2), '#ffa040', 18); halo('#ff9a30', (.16, .0, -.1), 1.1, .9)
    n = 128; y, x = np.mgrid[0:n, 0:n]; t = x / (n - 1); q = np.abs(y / (n - 1) * 2 - 1); a = np.clip(1 - (q / (.18 + .75 * t)) ** 2, 0, 1) * (1 - t) ** 1.1; c = card(rgba(np.ones((n, n, 3)) * lin('#ffc870'), a * .6), (.80, -.42, -.05), (.85, .55), -.55, st=1.3)
    m = paper('#fff0c8', '#ffc070', emit='#ffb050', es=.5); F = lambda P: obj('m', P, [tuple(range(len(P)))], m, smooth=False, solid=.01)
    for x, y, s, r in ((.74, .44, .38, .5), (-.36, .18, .26, 1.0)): k = join(F([(0, 0, 0), (.5, .55, .35), (.72, .1, .3), (.35, -.12, .1)]), F([(0, 0, 0), (-.5, .55, .35), (-.72, .1, .3), (-.35, -.12, .1)]), F([(0, 0, 0), (.3, -.10, .1), (.34, -.52, .1), (.05, -.2, 0)]), F([(0, 0, 0), (-.3, -.10, .1), (-.34, -.52, .1), (-.05, -.2, 0)])); k.scale = (s, s, s); k.location = (x, y, .6); k.rotation_euler = (.4, .3, r)
    sparks(22, ['#ffe0a0', '#c0a0ff'], (.2, 0, 0), 1.15, 5, r0=.4); return dict(mid='#4a2a8c', edge='#0a0520', hot='#ff9a40', at=(.16, 0), rays=.55, ray='#ffb868')


@icon('lights')
def _():
    studio('#ffe0c0', '#8a50ff', '#2c1c60', k=.45); rf = surf('#2a2450', '#120c28', .5, noise=5, amt=.8, edge='#a890ff', bump=.3); wl = surf('#3a2850', '#1a1030', .7, edge='#a890ff')
    for x, y, s, z in ((-.62, -.80, .62, -.2), (.60, -.86, .70, -.1), (.02, -.98, .56, .2)): P = [(-1, 0), (-.82, .10), (-.42, .34), (0, .44), (.42, .34), (.82, .10), (1, 0), (1.04, .10), (.96, -.08), (-.96, -.08), (-1.04, .10)]; o = plate([(a * s, b * s) for a, b in P], .4, rf, .02); o.location = (x, y, z); b = plate([(-.7 * s, -.6), (.7 * s, -.6), (.7 * s, 0), (-.7 * s, 0)], .3, wl, .01); b.location = (x, y - .05, z - .05)
    g = random.Random(12); L = [(.0, .10, .50, .55), (-.52, .46, .32, .2), (.56, .52, .34, .25), (.66, -.12, .24, .5), (-.70, -.10, .25, .45), (.10, .80, .22, -.2), (-.20, .74, .15, -.5), (.34, .14, .13, -.6), (-.36, .10, .14, -.6), (.82, .82, .14, -.6), (-.84, .84, .15, -.6)]
    for i, (x, y, s, z) in enumerate(L): j = lantern(s * 1.05, 1.5); j.location = (x, y, z); j.rotation_euler = (.15, i, g.uniform(-.2, .2)); halo('#ff9a30', (x, y, z - .3), s * 1.7, .7)
    for x, y in ((0, -.4), (-.5, -.5), (.5, -.55)): lamp((x, y, .9), '#ff9a40', 5)
    sparks(30, ['#ffe0a0', '#ffb050', '#c0a0ff'], (0, .1, 0), 1.25, 5, r0=.2); return dict(mid='#4c2c98', edge='#0a0520', hot='#a060e0', at=(0, .1), rays=.25, ray='#ffb868')


# —————————————————— 鸢飞 ——————————————————
def feather(L=1.7, w=.24, c='#e8fff4', c2='#18a878', m=None):
    """羽毛：一根梗，两边斜着的羽丝"""
    n = 256; y, x = np.mgrid[0:n, 0:n]; t = 1 - y / (n - 1); u = x / (n - 1) * 2 - 1; W = np.clip(np.sin(np.clip(t * 1.02, 0, 1) ** .72 * PI), 0, 1) ** .55; d = np.abs(u) / np.maximum(W, .01); rng = np.random.default_rng(3); sl = (t * 60 + np.abs(u) * -16); sp = np.interp(sl % 64, np.arange(65), np.r_[rng.random(64), .5]); a = (d < .92 + .10 * sp) * (t > .12) * (sp + .35 * (1 - d) > .16); st = np.exp(-(u / .035) ** 2) * (t < .96); lt = .55 + .45 * np.sin(sl * 1.2) + .35 * (u < 0); k = np.clip(d * .9 + (1 - t) * .25, 0, 1)[..., None]; col = (lin(c) * (1 - k) + lin(c2) * k) * lt[..., None] * (1 - st[..., None]) + lin('#fff8e0') * 1.4 * st[..., None]; q = card(rgba(col, np.clip(a + st, 0, 1).astype(float)), (0, 0, 0), (w * 1.0, L / 2), emit=False); return q


@icon('wind')
def _():
    studio('#fff4e0', '#50ffc0', '#1c5a5a'); f = feather(1.95, .42); f.rotation_euler = (.1, .25, -.68); f.location = (.04, .04, .3)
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


def kitetex(c1, c2, c3, c4, n=384):
    """沙燕纸鸢的画面：对称，翅膀上一层层羽纹，肚子上一朵团花"""
    y, x = np.mgrid[0:n, 0:n]; x, y = np.abs(x / (n - 1) * 2 - 1), 1 - y / (n - 1) * 2; wing = (y > .02 + .10 * (x - .5) ** 2) * (y < .62 - .20 * x) * (x < 1.0) * (y > .02 + (x - .55) * .28); body = (x < .17 + .10 * np.sin(np.clip((y + .5) / 1.2, 0, 1) * PI)) * (y < .80) * (y > -.60); tail = (y < -.30) * (np.abs(x - (.10 + (-.30 - y) * .62)) < .10 + (-.30 - y) * .10) * (y > -.98); a = (wing | body | tail).astype(float); fe = (np.sin((x * 1.0 + (1 - y) * .35) * 30) > .15) * wing; ft = (np.sin((y * 1.0 - x * .4) * 34) > .2) * tail; d = np.hypot(x, y - .22); fl = (d < .16) * (np.cos(np.arctan2(y - .22, x) * 6) * .05 + .11 > np.abs(d - .02) - .02); eye = np.hypot(x - .10, y - .62) < .045; col = np.ones((n, n, 3)) * lin(c1); col = np.where(wing[..., None], lin(c2) * (.65 + .6 * np.clip(y * 1.4, 0, 1))[..., None], col); col = np.where(fe[..., None], lin(c3), col); col = np.where(tail[..., None], lin(c2), col); col = np.where(ft[..., None], lin(c3), col); col = np.where((body & (y > .42))[..., None], lin(c4), col); col = np.where(fl[..., None] > 0, lin(c4), col); col = np.where(eye[..., None], lin('#fff8e0'), col); col = np.where((np.hypot(x - .10, y - .62) < .022)[..., None], .01, col)
    from scipy import ndimage as nd
    e = nd.gaussian_filter(a, 2.2); rim = (a > 0) & (e < .80); col = np.where(rim[..., None], lin('#2a1408'), col); return rgba(col, a)
def kiteobj(t, tails=None):
    q = card(t, (0, 0, 0), 1.0, emit=False); S_ = q.modifiers.new('s', 'SUBSURF'); S_.subdivision_type = 'SIMPLE'; S_.levels = S_.render_levels = 5
    tx = bpy.data.textures.new('b', 'BLEND'); d = q.modifiers.new('w', 'SIMPLE_DEFORM'); d.deform_method = 'BEND'; d.deform_axis = 'Y'; d.angle = .7; return q


@icon('kite')
def _():
    studio('#fff4e0', '#50ffc0', '#1c5a5a', k=1.15); q = kiteobj(kitetex('#fff4dc', '#18a878', '#ffe8b0', '#ff6a40')); q.rotation_euler = (-.42, .32, .42); q.location = (.02, .16, .1); q.scale = (.98, .98, .98)
    for k, (dx, c, c2) in enumerate([(-.10, '#ff7a48', '#a02c10'), (.14, '#28d898', '#0a6a48')]): ribbon(smooth_path([(.32 + dx, -.42, .05), (.42 + dx, -.72, .15), (.16 + dx, -.86, .2), (-.12 + dx, -.72, .15), (-.46 + dx, -.88, .1), (-.88 + dx, -.70, 0), (-1.2 + dx, -.98, 0)], 90), lambda t: .075 * (1 - .5 * t), silk(c, c2), (.2, .5, 1), solid=.01)
    for y, x0, w in ((-.30, -1.2, .16), (.62, -1.25, .10), (-.62, -.9, .08)): swoosh([(x0, y - .10, -.4), (-.4, y - .02, -.4), (.3, y + .10, -.4), (1.2, y + .42, -.4)], lambda t, w=w: w * (.3 + t), '#c0ffe4', '#0c9060', 1.8, streak=8)
    for x, y, s in ((-.70, -.40, .40), (.78, -.58, .36)): f = arr('puff')[5]; l = np.clip(f[..., 2] / np.maximum(f[..., 0], .03), 0, 1)[..., None]; card(rgba(lin('#e0fff4') * (.25 + .75 * l), f[..., 0] * .6), (x, y, -.3), s, st=.8)
    sparks(20, ['#a0ffd8', '#ffe0a0'], spread=1.2, seed=5, r0=.5); return dict(mid='#2a94a0', edge='#04202c', hot='#80f0d0', at=(.1, .2), rays=.5, ray='#c0fff0')


@icon('kitebig')
def _():
    studio('#fff0d8', '#ff9a50', '#3a4a5a', k=1.15); q = kiteobj(kitetex('#fff0d0', '#e03a20', '#ffc850', '#7a1408')); q.rotation_euler = (-.35, .30, PI - .80); q.location = (.16, -.12, .25); q.scale = (1.04, 1.04, 1.04)
    for w, a, b, c, c2 in ((.26, .0, -.2, '#ffc050', '#e03a08'), (.12, .34, -.1, '#70ffc8', '#0c9060'), (.12, -.34, -.1, '#70ffc8', '#0c9060')): swoosh([(-1.2 - a * .4, 1.1 + a * .6, b), (-.7 - a * .5, .78 + a * .6, b), (-.25 - a * .5, .36 + a * .6, b), (.30 - a * .4, -.25 + a * .5, b)], lambda t, w=w: w * (.25 + t), c, c2, 3.0, streak=8)
    for i, (x, y, s, r) in enumerate([(-.34, .40, .46, .8), (-.70, .74, .40, .8)]): card(fireball(i, cool=.2 + .1 * i, thin=.1), (x, y, -.2), s, r, st=.8)
    slash('#ffd080', '#d03008', 1.10, (.18, -.14, .55), -PI / 4, .9, .16, 2.0, seed=4); sparks(40, ['#ffe090', '#ff8a30', '#90ffd0'], (.2, -.2, 0), 1.4, 5, bias=(PI * .75, .9), r0=.3); return dict(mid='#7a3a1c', edge='#120a08', hot='#ff9a40', at=(.1, -.05), rays=.6, ray='#ffb868')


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
    card(fireball(0, '#ff7a20', '#5a1a30', cool=.12, thin=.05), (-.36, -.34, .12), .42, st=1.0); card(fireball(1, '#ff4a90', '#5a1a40', cool=.35, thin=.2), (-.80, -.80, 0), .42, st=.8); star4((.92, .90, .6), .4, '#ffe8c0', 5); sparks(50, ['#ffe090', '#ff9a30', '#ff60b0'], (-.2, -.2, 0), 1.3, 5, bias=(-PI * .75, .45), r0=.1)
    return dict(mid='#8a1c6a', edge='#16041a', hot='#ff70a0', at=(.1, .1), rays=.4, ray='#ff90c0')


@icon('spinner')
def _():
    studio('#fff0d8', '#ff70c0', '#4a2060'); L = [lathe([(0, .10), (.16, .10), (.20, .05), (.20, -.05), (.16, -.10), (0, -.10)], brass(), 40)]
    for i in range(3): a = i / 3 * TAU + .4; k = cracker('#f0284a', '#8a0a28', .62, .14); k.location = (cos(a) * .40, 0, sin(a) * .40); k.rotation_euler = (PI / 2, 0, 0); q = join(k); q.rotation_euler = (0, 0, 0); k.rotation_euler = Euler((PI / 2, 0, 0)).to_matrix().to_euler(); k.rotation_mode = 'QUATERNION'; k.rotation_quaternion = Vector((cos(a), 0, sin(a))).to_track_quat('Y', 'Z'); L.append(q)
    L.append(tube([(cos(a) * .72, 0, sin(a) * .72) for a in np.linspace(0, TAU, 80)], .045, brass(), 12)); j = join(*L); j.rotation_euler = (1.02, .0, .16); j.location = (0, 0, .15)
    for i in range(3): a0 = i / 3 * TAU + .5; P = [((.74 + .55 * t) * cos(a0 - 2.1 * t), (.74 + .55 * t) * sin(a0 - 2.1 * t) * .86, .1) for t in np.linspace(1, 0, 60)]; swoosh(P, lambda t: .20 * (1.15 - t), '#ffd060', '#ff2a60', 3.2, streak=8, tail=-.9); card(fireball(i, '#ff7a20', '#5a1a30', cool=.14, thin=.1), (.80 * cos(a0), .80 * sin(a0) * .86, .35), .24, a0, st=1.0); star4((.76 * cos(a0), .76 * sin(a0) * .86, .6), .34, '#ffe8a0', 4)
    c = card(mark(8, '#ff90c8', '#ffc040', 2.0), (0, -.05, -.5), 1.25); lamp((0, 0, 1.2), '#ffb060', 14); sparks(60, ['#ffe090', '#ff9a30', '#ff60b0'], (0, 0, 0), 1.35, 5, r0=.6); return dict(mid='#8a1c6a', edge='#16041a', hot='#ff8a60', rays=.4, ray='#ffb080')


@icon('fireworks')
def _():
    studio('#ffd8c0', '#8a50ff', '#2c1c60', k=.4)
    for i, (x, y, s, c, c2, z, p) in enumerate([(-.05, .18, .92, '#ff3a90', '#ffd860', 0, 5), (.62, .56, .50, '#ffb030', '#ff5a30', -.3, 6), (-.66, .62, .44, '#38c8ff', '#c090ff', -.3, 5), (.68, -.20, .40, '#a050ff', '#ff90d0', -.2, 5), (-.70, -.16, .36, '#60f080', '#ffe070', -.2, 6)]): card(burst(c, c2, 38 if i == 0 else 28, i + 2, p), (x, y, z), s, i * .3, st=1.15)
    rf = surf('#2a2450', '#120c28', .5, noise=5, amt=.8, edge='#ffa0d8', bump=.3)
    for x, y, s, z in ((-.62, -.84, .62, .2), (.62, -.88, .70, .3), (.0, -.80, .46, .1)): P = [(-1, 0), (-.82, .10), (-.42, .34), (0, .44), (.42, .34), (.82, .10), (1, 0), (1.04, .10), (.96, -.08), (.70, -.08), (.70, -.6), (-.70, -.6), (-.70, -.08), (-.96, -.08), (-1.04, .10)]; o = plate([(a * s, b * s) for a, b in P], .3, rf, .02); o.location = (x, y, z)
    for x, y in ((-.62, -.98), (.62, -.98), (.0, -.92)): o = plate([(-.06, -.06), (.06, -.06), (.06, .06), (-.06, .06)], .04, glow('#ffb040', 3), .01); o.location = (x, y, .55)
    lamp((-.05, .1, .8), '#ff60a0', 10); sparks(60, ['#ffe090', '#ff80c0', '#90e0ff'], (0, .2, 0), 1.35, 5, r0=.2); return dict(mid='#5a1c7a', edge='#0a0420', hot='#d04090', at=(0, .15), rays=.0)
