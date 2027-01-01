"""装备图标：和技能图标同一个摄影棚、同一套笔触。底色按类别分（攻击暖红、法术蓝紫、防御青绿、鞋子天蓝、打野草绿），越贵的装备光越亮。"""
from lib import *
from paint import lin
from skills import (iron, steel, edgem, brass, bronze, wood, clay, paper, silk, glaze, molten, liquid, flame, splash, mark, ringfx, halo, star4, slash, jet, fire, blaze, rgba, fbm, ss, bolt, bootobj, brushobj, hammerobj, leafobj, swordobj, needleobj, peaks, roof, coin)

A = {}
def icon(k):
    def f(g): A[k] = g; return g
    return f


SET = {'atk': (('#ffe8cc', '#ff8a50', '#4a2438'), dict(mid='#8a3020', edge='#16060a', hot='#ff8a38', ray='#ffb070')), 'mag': (('#f4eeff', '#8a88ff', '#2a2c78'), dict(mid='#3c3498', edge='#080722', hot='#8a7aff', ray='#a8a0ff')),
       'def': (('#fff2d8', '#70e0d0', '#2c4450'), dict(mid='#26686a', edge='#041416', hot='#50c8b0', ray='#a0f0e0')), 'mov': (('#fff4e0', '#60d0ff', '#1c3a7a'), dict(mid='#1c5aa8', edge='#04102c', hot='#50b8ff', ray='#a0e0ff')), 'jg': (('#fff6d8', '#a0ff70', '#2a4a2c'), dict(mid='#3a7a30', edge='#07160a', hot='#a0e060', ray='#d0ff90'))}
def base(cat, tier, seed=1, hot=None, k=1.0, **o):
    """布光和底色。tier 0 是小件，1 是半成品，2 是大件：大件背后有光芒和火星"""
    a, b = SET[cat]; studio(*a, k=k); b = dict(b); b.update(k=(.60, .84, 1.08)[tier], rays=(0, .16, .55)[tier])
    if hot: b['hot'] = hot
    if tier: halo(b['hot'], (0, 0, -1.1), 1.35 + .2 * tier, .45 * tier)
    if tier == 2: sparks(22, [b['ray'], b['hot']], spread=1.2, r0=.72, seed=seed)
    b.update(o); return b


def at(o, p=(0, 0, 0), r=(0, 0, 0), s=1.0): o.location = p; o.rotation_euler = r; o.scale = (s, s, s); return o


# —————————————————— 常用的件 ——————————————————
def weave(c, c2, k=60, rough=.8):
    """粗布：经纬线一上一下"""
    def t(M): uv = M.xyz(M.coord('UV')); a = M.math('SINE', M.math('MULTIPLY', uv[0], k * 6.283)); b = M.math('SINE', M.math('MULTIPLY', uv[1], k * 3.2)); return M.mix(M.ramp(M.math('MULTIPLY_ADD', M.math('MULTIPLY', a, b), .5, .5), [(.2, 0.), (.8, 1.)]), M.mix(M.noise(3, 5), c, c2), M.mix(M.noise(3, 5), c2, c, 'MULTIPLY'))
    return surf(c, c2, rough, noise=5, tex=t, edge='#fff4d8', ek=.6, sheen=.4, bump=.4, bs=30)


def cracks(c, c2, line, scale=4.0, w=.035, glowk=0.0, seed=0.0, **k):
    """开片：釉面上一道道裂纹，可以填金，也可以发光"""
    k = {'rough': .10, 'coat': 1, 'edge': '#ffffff', 'bump': .06, **k}
    def lines(M): v = M.n('ShaderNodeTexVoronoi', feature='DISTANCE_TO_EDGE'); v.inputs['Scale'].default_value = scale; m = M.n('ShaderNodeVectorMath'); M.l(M.coord('Object'), m.inputs[0]); m.inputs[1].default_value = (seed, seed * .7, seed * .3); nd = M.n('ShaderNodeVectorMath'); M.l(m.outputs[0], nd.inputs[0]); q = M.n('ShaderNodeTexNoise'); q.inputs['Scale'].default_value = 3; M.l(M.coord('Object'), q.inputs[0]); sc = M.n('ShaderNodeVectorMath', operation='SCALE'); sc.inputs[3].default_value = .16; M.l(q.outputs[1], sc.inputs[0]); M.l(sc.outputs[0], nd.inputs[1]); M.l(nd.outputs[0], v.inputs['Vector']); return M.ramp(v.outputs[0], [(.0, 1.), (w * .55, 1.), (w, 0.)])
    m = surf(c, c2, tex=lambda M: M.mix(lines(M), M.mix(M.ramp(M.noise(1.8, 5, .6, .6), [(.3, 0.), (.7, 1.)]), c, c2), line), **k)
    if glowk:
        t = m.node_tree; p = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED'); M = Mat.__new__(Mat); M.m, M.t = m, t; M.l(M.mix(0., line, line), p.inputs['Emission Color']); M.l(M.math('MULTIPLY', lines(M), glowk), p.inputs['Emission Strength'])
    return m


def rope(P, r=.04, c='#d8a860', c2='#7a4c1c', n=60, turns=14, closed=False): Q = smooth_path(P, n, closed); Q = np.vstack([Q, Q[:1]]) if closed else Q; return tube(Q, r, surf(c, c2, .7, noise=10, amt=.8, edge=c, ek=.8, bump=.3), 14, turns, lobes=3)
def tassel(p, c='#e02c30', c2='#6a080c', s=1.0, a=0.0): x, y, z = p; e = (x + sin(a) * .5 * s, y - cos(a) * .5 * s, z); return join(ball(.055 * s, p, brass(), 3), tube(smooth_path([p, ((x + e[0]) / 2 + .02, (y + e[1]) / 2, z), e], 24), lambda t: (.03 + .06 * t) * s, silk(c, c2), 18, lobes=9))
def blade(S, E, m=None, th=.06, n=60):
    """刀身：S 刀背、E 刃口，两条线之间刀背厚、刃口薄"""
    S, E = smooth_path(S, n), smooth_path(E, n)
    def f(u, v):
        i = min(n, int(round(v * n))); a = abs(u * 2 - 1); q = 1 - a; t = th * (1 - q ** 1.6) * min(1, (1 - v) * 9 + .02) ** .5; p = S[i] * (1 - q) + E[i] * q; return (p[0], p[1], (t if u < .5 else -t) if a < .999 else 0)
    return grid(f, 24, n, m or edgem())
def grip(p, q, r=.06, c='#c02030', c2='#5a0810', cap=True, turns=26):
    P = np.linspace(p, q, 24); L = [tube(P, r, silk(c, c2), 14, turns, lobes=2)]
    if cap: L.append(ball(r * 1.6, tuple(q), brass(), 3))
    return join(*L)


H_, ARM, NECK = .74, .50, .30
def body(a, v, w=.68, d=.40, h0=-.80, flare=.06, neck=NECK):
    """衣身上的一点：a 绕身一圈（PI/2 是正前），v 从下摆到上沿。上沿在脖子和袖笼处低下去"""
    c = abs(cos(a)); fr = sin(a) > 0
    if c < .44: top = H_ - (neck if fr else neck * .35) * math.sqrt(max(0, 1 - (c / .44) ** 2))
    elif c < .74: top = H_ - .10 * (c - .44) / .30
    else: top = H_ - .10 - ARM * math.sin(min(1, (c - .74) / .26) * PI / 2) ** .8
    return bodyat(a, h0 + (top - h0) * v, w, d, h0, flare)
def bodyat(a, y, w=.68, d=.40, h0=-.80, flare=.06, neck=NECK):
    q = (y - h0) / (H_ - h0); W = w * np.interp(q, [0, .20, .42, .68, .84, 1], [1.0 + flare, .93, .87, 1.0, .98, .88]); D = d * np.interp(q, [0, .20, .42, .68, .86, 1], [1.02, .92, .88, 1.0, .72, .16]); return (W * cos(a), y, D * sin(a))
def vest(m, trim=None, r=.030, lining=None, **k):
    """无袖的衣甲：一整圈衣身，领口、袖笼、下摆滚边"""
    L = [grid(lambda u, v: body(u * TAU, v, **k), 120, 40, m, solid=.035)]; trim = trim or brass(); A_ = np.linspace(0, TAU, 160); L.append(tube([body(a, 1.0, **k) for a in A_], r, trim, 10)); L.append(tube([body(a, .0, **k) for a in A_], r, trim, 10)); return L
def belt(m, y=-.20, h=.09, buckle=True, **k):
    L = [grid(lambda a, b: (lambda p: (p[0] * 1.05, p[1] + (b - .5) * h, p[2] * 1.08))(bodyat(a * TAU, y, **k)), 90, 4, m, solid=.03)]
    if buckle: p = bodyat(PI / 2, y, **k); L.append(at(ball(.095, (0, 0, 0), brass(), 4, (1.25, 1, .45)), (0, y, p[2] * 1.12))); L.append(ball(.045, (0, y, p[2] * 1.12 + .05), liquid('#ff5030', '#7a1008', .5), 3))
    return L
def sleeve(m, trim, s=1, r0=.25, r1=.34, end=(1.02, -.34), drop=.0):
    P = smooth_path([(.50 * s, .44, 0), (.74 * s, .28, .02), (end[0] * s, end[1], .06)], 30); o = tube(P, lambda t: r0 + (r1 - r0) * t ** 1.5, m, 40, flat=.62, solid=.03); q = P[-1]; T = P[-1] - P[-2]; T /= np.linalg.norm(T); a = math.atan2(T[1], T[0]); c = tube([(q[0] - sin(a) * cos(b) * r1, q[1] + cos(a) * cos(b) * r1, q[2] + sin(b) * r1 * .62) for b in np.linspace(0, TAU, 60)], .028, trim, 10); return [o, c]
def pauldron(m, s=1, p=(.49, .48, .02), k=1.0, n=3):
    L = []
    for i in range(n): o = grid(lambda u, v, i=i: (cos((u - .5) * PI * .94) * .0 + (.30 + .055 * i) * k * sin(v * 1.35) * cos((u - .5) * 2.6), (.24 * cos(v * 1.35) - .13 * i) * k, (.34 + .02 * i) * k * sin((u - .5) * 2.6) * sin(v * 1.2 + .15)), 30, 14, m, solid=.035, bev=.008); L.append(o)
    j = join(*L); j.location = (p[0] * s, p[1], p[2]); j.rotation_euler = (.12, 0, 0 if s > 0 else 0); j.scale = (s, 1, 1); return j
def spool(silk_, end=None, r=.40, h=.62, k=9.0, tail=True, c=None):
    """线轴：两头木盘，中间一圈圈丝"""
    e = end or wood('#8a4a20', '#3c1a0a'); L = [lathe([(.0, h + .20), (.44, h + .20), (.54, h + .15), (.54, h + .05), (.44, h), (.0, h)], e, 48, bev=.01), lathe([(.0, -h), (.44, -h), (.54, -h - .05), (.54, -h - .15), (.44, -h - .20), (0, -h - .20)], e, 48, bev=.01), lathe([(.0, h + .42), (.09, h + .42), (.10, h + .20), (.0, h + .20)], brass(), 24), lathe([(.0, -h - .20), (.10, -h - .20), (.09, -h - .42), (.0, -h - .42)], brass(), 24)]
    n = 26
    for i in range(n): t = i / (n - 1); y = -h + .03 + t * (2 * h - .06); q = r * (1 + .10 * sin(t * PI)) + .012 * sin(i * 2.7); m = silk_[i % len(silk_)] if isinstance(silk_, list) else silk_; L.append(tube([(cos(a) * q, y + .018 * sin(a), sin(a) * q) for a in np.linspace(0, TAU, 60)], h / n * 1.12, m, 10))
    return L


# —————————————————— 小件 ——————————————————
@icon('blade')
def _():
    b = base('atk', 0, k=1.15); m = iron(); hot = Mat('hot'); p = hot.n('ShaderNodeBsdfPrincipled'); hot.l(p.outputs[0], hot.out.inputs[0]); y = hot.xyz(hot.coord('Object'))[1]; q = hot.math('ADD', hot.math('MULTIPLY_ADD', y, .62, .42), hot.math('MULTIPLY', hot.math('SUBTRACT', hot.noise(4, 6), .5), .55), clamp=True); hot.l(hot.mix(hot.noise(5, 6), '#5c6478', '#2a2e3a'), p.inputs['Base Color']); p.inputs['Metallic'].default_value = .9; p.inputs['Roughness'].default_value = .42; hot.l(hot.ramp(q, [(.40, '#200402'), (.66, '#ff3a08'), (.95, '#ffb040')]), p.inputs['Emission Color']); hot.l(hot.math('MULTIPLY', hot.ramp(q, [(.42, 0.), (.95, 1.)]), 3.2), p.inputs['Emission Strength']); u = hot.n('ShaderNodeBump'); u.inputs['Strength'].default_value = .5; u.inputs['Distance'].default_value = .03; hot.l(hot.noise(9, 7), u.inputs['Height']); hot.l(u.outputs[0], p.inputs['Normal'])
    o = plate(smooth_path([(-.20, -.62), (-.22, .20), (-.20, .72), (-.10, .98), (.06, 1.06), (.17, .80), (.22, .20), (.20, -.62)], 60, True), .16, hot.m, .06); t = plate([(-.10, -1.10), (-.10, -.56), (.10, -.56), (.10, -1.10)], .10, m, .03); at(join(o, t), (.0, -.02, 0), (.15, .45, -.72), 1.02); lamp((.6, .5, .8), '#ff7a20', 14); sparks(18, ['#ffc060', '#ff6a10'], (.45, .42, .3), .85, 3, r0=.15); return b


@icon('awl')
def _():
    b = base('atk', 0); L = [lathe(smooth_path([(.0, 1.16), (.018, 1.10), (.05, .70), (.085, .20), (.10, -.10), (.0, -.10)], 40), metal('#e88a48', '#8a3c14', .2, edge='#ffe0b0'), 6, smooth=False, bev=.006), lathe([(.10, -.02), (.17, -.04), (.17, -.14), (.12, -.18), (.0, -.18)], brass(), 32), lathe(smooth_path([(.11, -.16), (.17, -.30), (.20, -.52), (.19, -.76), (.12, -.92), (.0, -.95)], 40), wood('#a05a28', '#4a200c'), 40)]
    for y in (-.34, -.66): L.append(lathe([(.19, y - .02), (.215, y), (.19, y + .02)], brass(), 32))
    at(join(*L), (.0, .0, 0), (.1, .3, -.76), 1.0); star4((.72, .74, .6), .34, '#ffe8c0', 6); return b


@icon('glove')
def _():
    b = base('atk', 0); le = surf('#b0662c', '#56280f', .5, noise=6, amt=.9, edge='#ffcf98', coat=.25, bump=.4); g = brass(); dk = surf('#7a2418', '#34100a', .5, noise=5, edge='#ffb090', coat=.3, bump=.3); B = [(0, -.10, 0, .34), (-.14, .06, 0, .26), (.14, .06, 0, .26), (0, -.32, 0, .30), (-.10, -.46, 0, .26), (.10, -.46, 0, .26)]
    for x, a, l in ((-.30, .20, .52), (-.10, .06, .64), (.11, -.07, .60), (.31, -.22, .46)): B += [(x - sin(a) * t * l, .16 + cos(a) * t * l, .02 + .10 * t * t, .135 - .02 * t) for t in np.linspace(0, 1, 9)]
    B += [(.30 + .34 * t, -.22 + .40 * t, .08, .145 - .02 * t) for t in np.linspace(0, 1, 7)]; L = [blob(B, le, .035, .55)]; L[0].scale = (1.02, 1.02, .80)
    L.append(lathe([(.30, -.62), (.40, -.60), (.46, -.92), (.42, -.94), (.30, -.70)], dk, 48)); L += [tube([(cos(a) * r, y, sin(a) * r) for a in np.linspace(0, TAU, 50)], .030, g, 10) for y, r in ((-.60, .385), (-.92, .445))]; L[1].scale = (1, 1, .72); L[2].scale = L[3].scale = (1, 1, .72)
    for x, a, l in ((-.30, .20, .52), (-.10, .06, .64), (.11, -.07, .60), (.31, -.22, .46)): t = .42; L.append(at(ball(.042, (0, 0, 0), g, 3, (1, 1, .7)), (x - sin(a) * t * l * 1.02, .18 + cos(a) * t * l, .16)))
    L.append(at(plate(smooth_path([(-.20, -.10), (0, -.02), (.20, -.10), (.16, -.36), (0, -.44), (-.16, -.36)], 40, True), .06, dk, .02), (0, .06, .285))); L.append(at(ball(.07, (0, 0, 0), liquid('#ff6a30', '#7a1c08', .4), 3, (1, 1, .6)), (0, -.16, .33)))
    at(join(*L), (-.06, -.02, 0), (.10, -.34, -.14), 1.10); return b


@icon('redyarn')
def _():
    b = base('atk', 0, k=1.1); m = surf('#e01c34', '#7a0614', .5, noise=5, amt=.7, edge='#ff6a70', ek=.5, sheen=.3, bump=.2); L = [ball(.60, (0, 0, 0), surf('#9a0c20', '#40040a', .6, edge=None), 4)]; g = random.Random(4)
    for i in range(26):
        n = Vector((g.gauss(0, 1), g.gauss(0, 1), g.gauss(0, 1))).normalized(); u = n.orthogonal().normalized(); v = n.cross(u); o = g.uniform(-.34, .34); q = math.sqrt(max(.01, .625 ** 2 - o * o)); L.append(tube([tuple(n * o + (u * cos(a) + v * sin(a)) * q) for a in np.linspace(0, TAU, 60)], .046, m, 10, 8, lobes=3))
    join(*L).location = (-.10, .10, 0); tube(smooth_path([(-.50, -.38, .2), (-.20, -.66, .3), (.28, -.62, .35), (.50, -.36, .3), (.84, -.44, .2), (.96, -.80, .1)], 60), .048, m, 12, 14, lobes=3); return b


def inkstick(m, w=.34, h=1.5, d=.22): return plate(smooth_path([(-w, -h / 2 + .06), (-w, h / 2 - .06), (-w + .06, h / 2), (w - .06, h / 2), (w, h / 2 - .06), (w, -h / 2 + .06), (w - .06, -h / 2), (-w + .06, -h / 2)], 80, True), d, m, .05)
def smoke(c, c2, seed=1, n=256):
    """一团烟：边上散开，受光的一侧亮"""
    y, x = np.mgrid[0:n, 0:n]; X, Y = x / (n - 1) * 2 - 1, 1 - y / (n - 1) * 2; wx, wy = fbm(X * 2 + 5, Y * 2 + 5, seed, 4) - .5, fbm(X * 2 + 9, Y * 2 + 3, seed + 5, 4) - .5; f = lambda a, b: fbm(a * 2.2 + wx * 1.6 + 7, b * 2.2 + wy * 1.6 + 7, seed + 9, 5); q = f(X, Y); l = np.clip(.5 + (q - f(X - .10, Y + .12)) * 3.4, 0, 1)[..., None]; r = np.hypot(X, Y); a = np.clip((q * 1.5 - .25) - r ** 2 * .95, 0, 1) ** .9 * np.clip(1.6 - r * 1.6, 0, 1); return rgba(lin(c2) * (1 - l) + lin(c) * l * 1.5, np.clip(a * 1.7, 0, 1))
@icon('soot')
def _():
    b = base('mag', 0, k=1.3); m = surf('#343c54', '#12151f', .28, noise=4, amt=1, edge='#a8b8e0', coat=.8, bump=.25); g = metal('#ffd060', '#c07a18', .2, edge='#fff4c0', emit='#ff9a20', es=.12); L = [inkstick(m)]
    for w, y in ((.13, .42), (.18, .20), (.10, .0), (.20, -.20), (.14, -.42)): L.append(at(plate([(-w, -.022), (-w, .022), (w, .022), (w, -.022)], .03, g, .008), (0, y, .115)))
    L.append(at(plate([(-.022, -.52), (-.022, .52), (.022, .52), (.022, -.52)], .03, g, .008), (0, 0, .115))); F = [(-.26, -.66), (-.26, .66), (.26, .66), (.26, -.66)]
    for (x0, y0), (x1, y1) in zip(F, F[1:] + F[:1]): L.append(tube([(x0, y0, .115), (x1, y1, .115)], .014, g, 8))
    at(join(*L), (.12, -.12, .1), (.10, .36, -.40), .98)
    for i, (x, y, s, r) in enumerate(((-.52, .36, .62, .4), (-.16, .76, .58, 1.7), (.46, .72, .46, 3.0), (-.80, -.10, .36, .9))): card(smoke('#8a98d0', '#1c2244', i + 2), (x, y, -.4 + i * .05), s, r, st=.9)
    card(smoke('#7a88c0', '#1c2244', 9), (-.34, -.78, .5), .42, 1.0, st=.7); return b


@icon('bead')
def _():
    b = base('mag', 0); w = wood('#3c7a5c', '#143c2c', coat=.8); L = []; n = 15
    for i in range(n): a = i / n * TAU + PI / 2; L.append(ball(.145 if i else .20, (cos(a) * .62, sin(a) * .56 + .16, .06 * sin(a * 2)), glaze('#78ffc8', '#18a078', emit='#40e0a0', es=.4) if i == 0 else w, 4)); L[-1].location.y += 0
    L[0].location = (0, -.42, .10); L[0].scale = (1.3, 1.3, 1.3)
    for i in range(1, n): a = i / n * TAU - PI / 2; L[i].location = (cos(a) * .60, sin(a) * .56 + .16, .06 * sin(a * 2))
    L.append(tube([(cos(a) * .60, sin(a) * .56 + .16, 0) for a in np.linspace(0, TAU, 60)], .03, brass(), 8)); L.append(tassel((0, -.66, .1), '#38c890', '#0c5a40', .85)); at(join(*L), (0, .04, 0), (-.18, .22, .16), 1.06); return b


def shardobj(P, m, body_, d=.16, bulge=.18, w=.62):
    """一块碎瓷片：正面有釉，断口露胎"""
    a = plate(P, d, body_, .02); q = [(x * .985, y * .985) for x, y in P]; f = plate(q, .05, m, .015); f.location = (0, 0, d / 2 + .012); return join(a, f)
@icon('glaze')
def _():
    b = base('mag', 0, k=1.15); P = [(-.62, .30), (-.30, .82), (.22, .70), (.70, .34), (.46, -.18), (.60, -.60), (.02, -.82), (-.30, -.34)]; o = shardobj(P, cracks('#48a8ff', '#0c3cb0', '#c8f0ff', 3.6, .026), clay('#e0c8a8', '#8a6a4c'), .24); at(o, (-.02, .0, .1), (-.18, .42, .10), 1.02)
    for x, y, s, i in ((-.78, -.52, .20, 1), (.80, .72, .15, 2), (.84, -.30, .11, 5)): shard(s, (x, y, .1), cracks('#48a8ff', '#0c3cb0', '#c8f0ff', 6), i, .4, 5)
    star4((-.26, .56, .6), .34, '#e0f4ff', 6); return b


@icon('hemp')
def _():
    b = base('def', 0); m = weave('#d8b070', '#8a6430', 46); L = vest(m, surf('#8a5a28', '#4a2c10', .7, edge='#e8c088')); L += belt(surf('#7a3c1c', '#3a180a', .6, edge='#e0a070', bump=.3), -.30, .12, False); q = bodyat(PI / 2, -.30); L += [rope([(-.10, q[1] + .02, q[2] * 1.2), (.08, q[1] - .02, q[2] * 1.25), (.02, q[1] - .30, q[2] * 1.2)], .035), rope([(.08, q[1] + .02, q[2] * 1.2), (-.06, q[1] - .02, q[2] * 1.25), (-.10, q[1] - .26, q[2] * 1.2)], .035)]
    for v in (.55, .72): p = body(PI / 2, v); L.append(rope([(-.12, p[1] + .05, p[2] + .03), (0, p[1], p[2] + .05), (.12, p[1] - .05, p[2] + .03)], .022)); L.append(rope([(.12, p[1] + .05, p[2] + .03), (0, p[1], p[2] + .06), (-.12, p[1] - .05, p[2] + .03)], .022))
    at(join(*L), (0, .0, 0), (.10, -.42, .04), 1.04); return b


@icon('kudzu')
def _():
    b = base('def', 0); m = weave('#a8d070', '#4a7a34', 60, .6); t = silk('#f4f0d0', '#b8b080'); L = vest(m, t, .034, d=.32, neck=.42, flare=.16) + sleeve(m, t, 1) + sleeve(m, t, -1); L += belt(silk('#e8e0b0', '#a89858'), -.20, .13, False, d=.32, flare=.16); L.append(ribbon(smooth_path([(-.30, .66, .22), (-.05, .28, .40), (.18, -.10, .36)], 30), .05, t, (0, 0, 1))); at(join(*L), (0, .05, 0), (.08, -.30, .03), .86); q = leafobj(1.0, .28); at(q, (.62, -.72, .5), (.2, .1, .6), .42); return b


@icon('shard')
def _():
    b = base('def', 0); m = surf('#d8582c', '#7a2410', .30, noise=2.6, amt=.9, edge='#ffc8a0', coat=.5, bump=.2, tex=lambda M: M.mix(M.ramp(M.math('SINE', M.math('MULTIPLY', M.xyz(M.coord('Object'))[1], 13)), [(.80, 0.), (.86, 1.)]), M.mix(M.ramp(M.noise(2.6, 6), [(.32, 0.), (.7, 1.)]), '#dc5c30', '#84260e'), '#2c1410')); P = [(-.72, .46), (-.20, .74), (.34, .78), (.72, .44), (.44, .08), (.58, -.40), (.08, -.84), (-.18, -.40), (-.58, -.20)]; at(shardobj(P, m, clay('#b8683a', '#5c2a14'), .30), (.0, .02, .1), (.16, -.42, -.06), 1.06)
    for x, y, s, i in ((-.70, -.66, .20, 3), (.78, -.70, .16, 4), (-.86, .10, .10, 7)): shard(s, (x, y, .15), m, i, .45, 5)
    return b


@icon('sandal')
def _():
    b = base('mov', 0); st = surf('#e8bc68', '#8a5a24', .7, noise=9, amt=.8, edge='#ffe4a0', ek=.6, bump=.15); S_ = smooth_path([(-.30, -.92), (.02, -1.02), (.30, -.86), (.30, -.40), (.36, .10), (.44, .58), (.24, .96), (-.12, .98), (-.36, .66), (-.32, .14), (-.36, -.40)], 360, True); L = [plate(S_, .16, st, .05)]
    for i in range(17): y = -.86 + i * .108; w = np.interp(y, [-.95, -.6, 0, .55, .95], [.20, .29, .31, .37, .16]); L.append(tube([(x, y + .02 * cos(x * 9), .09 + .015 * (i % 2)) for x in np.linspace(-w, w, 60)], .050, st, 14, 3 + 2 * w * 5, lobes=3))
    L.append(tube(np.vstack([[(x, y, .06) for x, y in S_], [(S_[0][0], S_[0][1], .06)]]), .058, st, 14, 34, lobes=3)); r = '#d8443c', '#7a1410'
    for s in (1, -1): L.append(rope([(0, .56, .12), (.16 * s, .34, .40), (.30 * s, -.05, .30), (.34 * s, -.34, .08)], .055, *r)); L.append(rope([(.33 * s, -.30, .10), (.26 * s, -.62, .36), (0, -.74, .44)], .045, *r))
    L.append(ball(.07, (0, .56, .16), silk(*r), 3)); at(join(*L), (0, .02, 0), (-.55, .36, -.42), .98); return b


@icon('bellseed')
def _():
    b = base('jg', 0); g = brass(); L = [ball(.52, (0, 0, 0), g, 5), lathe([(.515, -.05), (.56, -.035), (.56, .035), (.515, .05)], g, 64), tube([(cos(a) * .15, .60 + sin(a) * .15, 0) for a in np.linspace(-.7, PI + .7, 24)], .045, g, 10)]; dk = surf('#140a04', '#080402', .9, edge=None); L.append(at(ball(.10, (0, 0, 0), dk, 3, (1, 1, .4)), (-.24, -.24, .40))); L.append(at(ball(.10, (0, 0, 0), dk, 3, (1, 1, .4)), (.24, -.24, .40))); L.append(at(ball(1, (0, 0, 0), dk, 3, (.24, .028, .06)), (0, -.27, .455)))
    for i in range(10): a = i / 10 * TAU; L.append(ball(.045, (cos(a) * .47, .18, sin(a) * .47), g, 3))
    r = rope([(-.5, .98, -.1), (-.2, .80, .05), (.0, .72, .1), (.24, .84, .05), (.62, .96, -.1)], .055, '#58b848', '#1c5a20'); L.append(r); j = at(join(*L), (0, -.14, 0), (.24, .20, .12), 1.12); q = at(leafobj(1.0, .30), (.36, .52, .35), (.3, .1, -1.0), .52); q = at(leafobj(1.0, .30), (-.30, .52, .30), (.3, .1, 1.1), .42); return b


# —————————————————— 半成品 ——————————————————
def damask(c='#eef4ff', c2='#a4b2d0'):
    """百炼钢：一层层折叠出来的水波纹"""
    def t(M): n = M.noise(1.6, 4, .5, .4); x = M.xyz(M.coord('Object')); s = M.math('SINE', M.math('ADD', M.math('MULTIPLY', n, 90), M.math('MULTIPLY', x[1], 9))); return M.mix(M.ramp(s, [(.35, 0.), (.65, 1.)]), c, c2)
    return surf(c, c2, .26, metal=.35, tex=t, edge='#ffffff', ek=1.1, coat=1, bump=.05, dirt=.3)
def daoobj(m=None, L=1.55, w=.30, c='#c02030', c2='#5a0810', guard=True):
    """阔刀：刀背直，刀头宽，尖上挑"""
    k = L / 1.55; b_ = blade([(-.10, .0), (-.11, .5 * k), (-.12, 1.0 * k), (-.06, 1.34 * k), (.12, 1.56 * k)], [(w * .62, .0), (w * .74, .5 * k), (w * 1.05, .95 * k), (w * 1.0, 1.26 * k), (.12, 1.565 * k)], m or damask(), .06); q = [b_, grip((0.02, -.06, 0), (.02, -.56, 0), .062, c, c2)]
    if guard: q.append(plate(smooth_path([(-.26, -.02), (-.20, .06), (0, .05), (.20, .06), (.28, -.02), (.20, -.09), (-.18, -.09)], 40, True), .16, brass(), .04))
    return join(*q)
@icon('steel')
def _():
    b = base('atk', 1); at(daoobj(w=.36), (-.46, -.56, .1), (.08, .38, -.72), 1.0); star4((.44, .72, .7), .42, '#fff0dc', 6); sparks(16, '#ffc080', spread=1.1, r0=.6); return b


def crossbow(c='#8a4a20', c2='#3c1a0a', lim=None, n=1):
    """弩：弩臂朝上弯，弦拉满，机括是铜的"""
    lim = lim or wood('#c08040', '#5a2c10', coat=.6); g = brass(); L = [plate(smooth_path([(-.09, .62), (.09, .62), (.10, -.20), (.12, -.52), (.20, -.90), (.10, -1.02), (-.06, -.98), (-.10, -.52), (-.10, -.10)], 60, True), .16, wood(c, c2, coat=.5), .04)]; B = smooth_path([(-1.02, .10, 0), (-.86, .36, 0), (-.46, .60, 0), (0, .66, .02), (.46, .60, 0), (.86, .36, 0), (1.02, .10, 0)], 70); L.append(tube(B, lambda t: .078 * (1 - .72 * abs(t * 2 - 1) ** 1.6), lim, 14, flat=.8))
    for s in (1, -1): L.append(tube([(1.0 * s, .12, 0), (.0, -.30, .09)], .012, glow('#fff0d8', 1.3), 6)); L.append(lathe([(.09, -.035), (.11, 0), (.09, .035)], g, 20)); L[-1].rotation_euler = (0, 0, PI / 2 + .35 * s); L[-1].location = (.40 * s, .615, 0)
    L += [at(ball(.12, (0, 0, 0), g, 4, (1.2, 1.3, .7)), (0, -.34, .08)), plate([(-.05, -.42), (.05, -.42), (.07, -.62), (.0, -.70), (-.03, -.60)], .06, g, .015), lathe([(.10, -.03), (.13, 0), (.10, .03)], g, 24)]; L[-2].location = (0, 0, .11); L[-1].location = (0, .60, 0); L[-1].rotation_euler = (PI / 2, 0, 0)
    for i in range(n): x = (i - (n - 1) / 2) * .13; h = plate([(x, 1.06), (x + .075, .80), (x, .84), (x - .075, .80)], .05, steel(), .012); h.location = (0, 0, .11); L += [h, tube([(x, -.30, .11), (x, .86, .11)], .020, wood('#e0b070', '#8a5a28'), 10)]
    return join(*L)
@icon('spring')
def _(): b = base('atk', 1); at(crossbow(), (.02, -.02, 0), (-.20, .42, -.62), .92); return b


@icon('needlebox')
def _():
    b = base('atk', 1); la = surf('#a01c2c', '#4a0810', .12, noise=2, amt=.8, coat=1, edge='#ffb0a0', bump=.04); g = brass(); L = []; box = lambda w, h, d, m, p: at(plate([(-w, -h), (-w, h), (w, h), (w, -h)], d, m, .03), p); L += [box(.62, .30, .62, la, (0, -.40, 0)), box(.54, .02, .54, surf('#e8c070', '#a07028', .6, edge=None), (0, -.09, 0)), box(.64, .035, .64, g, (0, -.12, 0)), box(.64, .035, .64, g, (0, -.68, 0)), at(ball(.09, (0, 0, 0), g, 4, (1, 1, .5)), (0, -.36, .33))]; lid = at(join(box(.62, .30, .10, la, (0, .30, 0)), box(.50, .20, .11, silk('#f0c060', '#a87020'), (0, .30, .01))), (0, -.10, -.30), (-.35, 0, 0)); L.append(lid)
    for i in range(7): a = (i - 3) * .20; n = needleobj(1.15, .046, edgem('#ffe9a8', '#e0a030')); L.append(at(n, (sin(a) * .62, -.08 + cos(a) * .52, .06 * (i % 2)), (0, 0, PI - a)))
    at(join(*L), (0, -.02, 0), (.38, -.40, .02), 1.02)
    for x, y, s in ((-.42, .70, .30), (.34, .82, .36), (.62, .42, .22)): star4((x, y, .7), s, '#fff0c0', 6)
    return b


@icon('dyesilk')
def _():
    b = base('atk', 1); th = lambda c, c2: surf(c, c2, .4, noise=4, amt=.6, edge=c, ek=.6, sheen=.3, coat=.3, bump=.05); L = spool([th('#ff2448', '#960420'), th('#ff4a30', '#a81408'), th('#e0125c', '#700634')]); j = at(join(*L), (-.14, .08, 0), (.32, .0, -.42), .80); r = silk('#ff4a64', '#9a0c34'); ribbon(smooth_path([(-.10, -.26, .42), (.22, -.52, .55), (.56, -.36, .4), (.72, -.02, .2), (1.02, .08, .0)], 60), lambda t: .05 + .13 * t, r, lambda t: (.2, .5 * cos(t * 6), 1)); ribbon(smooth_path([(-.30, -.36, .40), (-.08, -.78, .5), (.40, -.86, .4), (.92, -.62, .1)], 60), lambda t: .04 + .10 * t, silk('#ff8a50', '#b02c18'), lambda t: (.1, .6 * sin(t * 6), 1)); return b


@icon('hilt')
def _():
    b = base('atk', 1, hot='#ffb050'); g = bronze(); L = [plate(smooth_path([(-.62, .20), (-.50, .36), (-.20, .24), (0, .30), (.20, .24), (.50, .36), (.62, .20), (.40, .08), (.12, .04), (0, -.02), (-.12, .04), (-.40, .08)], 70, True), .24, brass(), .05), tube([(0, .05, 0), (0, -.86, 0)], .115, wood('#6a3a1c', '#2c140a'), 20), ball(.19, (0, -.94, 0), brass(), 4), ball(.10, (0, .18, .14), liquid('#40e080', '#0c5a30', .9), 4, (1.2, 1, .6)), blade([(-.17, .24), (-.17, .60), (-.16, .92), (-.13, 1.20)], [(.17, .24), (.17, .60), (.16, .92), (.13, 1.20)], edgem(), .06)]
    V = [(.125 * cos(t * 21), .0 - t * .82, .125 * sin(t * 21)) for t in np.linspace(0, 1, 120)]; L.append(tube(V, .036, surf('#5ab838', '#1c5a1c', .5, edge='#d0ff90', bump=.2), 10))
    for t, s in ((.10, 1), (.34, -1), (.58, 1), (.84, -1)): q = at(leafobj(1.0, .34), (.12 * s, -.82 * t, .12), (.5, .5 * s, -1.2 * s), .32); L.append(q)
    at(join(*L), (-.06, -.04, 0), (.12, .35, -.66), .95); return b


@icon('inkcake')
def _():
    b = base('mag', 1, k=1.25); m = surf('#1c2030', '#080a12', .22, noise=4, amt=1, edge='#90a0d0', coat=.9, bump=.12); g = metal('#ffd060', '#c07a18', .2, edge='#fff4c0', emit='#ff9a20', es=.12); L = [lathe([(.0, .13), (.66, .13), (.74, .08), (.74, -.08), (.66, -.13), (.0, -.13)], m, 80, bev=.01), lathe([(.60, .125), (.62, .155), (.65, .155), (.67, .125)], g, 80)]; L[0].rotation_euler = L[1].rotation_euler = (PI / 2, 0, 0)
    for s in (0, PI): P = [(r * cos(a + s), r * sin(a + s), .15) for r, a in zip(np.linspace(.06, .50, 60), np.linspace(0, 4.4, 60))]; L.append(tube(P, lambda t: .012 + .035 * sin(t * PI), g, 10))
    for i in range(12): a = i / 12 * TAU; L.append(ball(.028, (.565 * cos(a), .565 * sin(a), .14), g, 2))
    L.append(ball(.07, (0, 0, .15), liquid('#8a7aff', '#2a1c8c', 1.2), 3)); at(join(*L), (0, .06, .1), (-.24, .42, -.12), 1.16); st = wood('#7a3c1c', '#30140a', coat=.8); at(join(plate(smooth_path([(-.62, -.10), (-.42, .10), (-.20, -.02), (0, .02), (.20, -.02), (.42, .10), (.62, -.10), (.50, -.22), (-.50, -.22)], 60, True), .34, st, .05)), (0, -.76, 0), (.12, .32, 0), 1.05); return b


@icon('brushpot')
def _():
    b = base('mag', 1); sp = surf('#c8b068', '#7a6a2c', .28, noise=2, coat=.7, edge='#fff4c0', bump=.08, tex=lambda M: M.mix(M.ramp(M.noise(5.5, 3, .5, 1.6), [(.56, 0.), (.63, 1.)]), M.mix(M.noise(2, 4), '#e0cc80', '#a89040'), '#6a2c1c')); L = [lathe([(.0, -.72), (.44, -.72), (.46, -.66), (.43, -.10), (.46, .02), (.46, .06), (.43, .14), (.44, .30), (.40, .32), (.38, .28), (.38, -.3), (.0, -.3)], sp, 60), lathe([(.445, -.70), (.485, -.68), (.485, -.62), (.445, -.60)], brass(), 60), lathe([(.43, .24), (.465, .26), (.465, .32), (.42, .34)], brass(), 60)]
    for i, (x, z, a, s, c) in enumerate(((-.20, .05, .26, .80, 0), (.05, -.08, .02, .92, 0), (.22, .08, -.26, .78, 0), (.0, .20, -.08, .66, 0))): q = brushobj(); L.append(at(q, (x * .7 - sin(a) * .50, .74 + cos(a) * .10, z), (PI, 0, a + 0), s))
    at(join(*L), (0, -.24, 0), (.22, .1, .06), .84); sparks(12, '#a8b0ff', spread=1.1, r0=.7); return b


@icon('celadon')
def _():
    b = base('mag', 1, hot='#60e0d8'); m = cracks('#c0f4e4', '#58b8a4', '#4a7a6c', 4.2, .016, rough=.06); L = [lathe(smooth_path([(.0, -.34), (.20, -.34), (.24, -.46), (.30, -.46), (.28, -.30), (.50, -.12), (.74, .22), (.86, .50), (.84, .52), (.68, .22), (.40, -.06), (.0, -.16)], 70), m, 90), lathe([(.0, .22), (.66, .22)], liquid('#70ffd0', '#0c7a6a', 1.1), 60), lathe([(.83, .50), (.87, .53), (.85, .56), (.82, .53)], brass(), 80)]; st = wood('#6a3018', '#2a1008', coat=.8); L += [lathe([(.0, -.46), (.42, -.46), (.50, -.52), (.42, -.60), (.0, -.60)], st, 60)]
    at(join(*L), (0, -.10, 0), (.46, 0, -.06), .98); lamp((0, .35, .6), '#60ffd8', 8)
    for x, y, s, r in ((-.12, .62, .30, .1), (.18, .74, .24, -.2)): swoosh([(x, y - .30, .2), (x - .10, y - .08, .2), (x + .06, y + .14, .2), (x - .02, y + .34, .2)], lambda t: .05 * sin(t * PI) + .01, '#d0fff4', '#40a898', 1.4, streak=5)
    star4((-.50, .22, .8), .32, '#f0fff8', 6); return b


def quiltm(c, c2, k=9, kv=9):
    def h(M): uv = M.xyz(M.coord('UV')); a = M.math('ADD', M.math('MULTIPLY', uv[0], k * 2), M.math('MULTIPLY', uv[1], kv)); q = M.math('SUBTRACT', M.math('MULTIPLY', uv[0], k * 2), M.math('MULTIPLY', uv[1], kv)); f = lambda x: M.math('ABSOLUTE', M.math('SINE', M.math('MULTIPLY', x, PI / 1))); return M.math('POWER', M.math('MINIMUM', f(a), f(q)), .5)
    m = surf(c, c2, .5, noise=4, sheen=.4, edge='#fff4d8', ek=.5, bump=.1, tex=lambda M: M.mix(M.ramp(h(M), [(.05, 0.), (.42, 1.)]), '#2a1c18', M.mix(M.noise(3, 5), c, c2))); t = m.node_tree; p = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED'); M = Mat.__new__(Mat); M.m, M.t = m, t; b = M.n('ShaderNodeBump'); b.inputs['Strength'].default_value = 1; b.inputs['Distance'].default_value = .07; M.l(h(M), b.inputs['Height']); M.l(b.outputs[0], p.inputs['Normal']); return m
@icon('quilt')
def _():
    b = base('def', 1); m = quiltm('#c8a058', '#8a5c28'); L = vest(m, silk('#7a2c1c', '#3a100a'), .045); L += belt(surf('#6a2c18', '#2c1008', .5, coat=.4, edge='#ffc090', bump=.3), -.26, .13); g = brass()
    for v in np.linspace(.12, .9, 7):
        for a in np.linspace(.35, PI - .35, 7): p = body(a + (.18 if int(v * 9) % 2 else 0), v); L.append(ball(.024, (p[0] * 1.03, p[1], p[2] * 1.07), g, 2))
    L += [pauldron(m, 1), pauldron(m, -1)]; at(join(*L), (0, .02, 0), (.10, -.36, .03), .92); return b


@icon('gauze')
def _():
    b = base('def', 1, hot='#ffb060'); s1, s2 = silk('#c8783c', '#5a2410'), silk('#e8b060', '#8a4c1c'); L = [tube([(-.62, .52, 0), (.52, .52, 0)], .24, s1, 40), tube([(-.76, .52, 0), (.66, .52, 0)], .07, wood(), 16)]
    for x in (-.625, .525): L.append(at(join(*[tube([(0, cos(a) * r, sin(a) * r) for a in np.linspace(0, TAU, 40)], .012, s2, 6) for r in (.08, .13, .18, .22)]), (x, .52, 0)))
    f = lambda u, v: ((u - .5) * 1.12 + .16 * v * v + .05 * sin(v * 7), .50 - 1.34 * v + .05 * sin(u * 6 + v * 3), .24 + .10 * sin(u * 9 + v * 4) * v + .34 * v * sin(v * 2.4)); m = surf('#c8783c', '#5a2410', .3, coat=.8, sheen=.7, edge='#ffe0a8', bump=.03, tex=lambda M: M.mix(M.ramp(M.math('SINE', M.math('MULTIPLY', M.xyz(M.coord('UV'))[0], 50)), [(.72, 0.), (.80, 1.)]), M.mix(M.ramp(M.noise(3, 5, .6, .8), [(.35, 0.), (.65, 1.)]), '#d0803c', '#6a2c14'), '#ffd890')); L.append(grid(f, 60, 60, m, solid=.012)); L.append(tube([f(u, 1.0) for u in np.linspace(0, 1, 40)], .022, brass(), 8)); at(join(*L), (.02, .08, 0), (.12, -.28, .10), 1.04); star4((-.24, -.16, .8), .28, '#ffe8c0', 5); return b


@icon('urn')
def _():
    b = base('def', 1); m = clay('#c0743c', '#5e2c12', rough=.42); P = [(.0, -.82), (.38, -.82), (.44, -.76), (.66, -.40), (.80, .02), (.76, .36), (.56, .58), (.42, .64), (.42, .72), (.56, .80), (.56, .88), (.44, .90), (.36, .80), (.34, .6), (.0, .5)]; L = [lathe(smooth_path(P, 80), m, 96)]
    for y, r in ((.30, .795), (-.36, .70)): L.append(rope([(cos(a) * r, y, sin(a) * r) for a in np.linspace(0, TAU, 40)[:-1]], .045, '#e0a058', '#7a4418', 720, 44, True))
    Z = [(cos(a) * .80, -.14 + .30 * abs((k / 12) % 2 - 1), sin(a) * .80) for k, a in enumerate(np.linspace(0, TAU, 12 * 32 + 1))]; L.append(tube([(x * (1.02 - .10 * abs(y - .05)), y, z * (1.02 - .10 * abs(y - .05))) for x, y, z in Z], .030, surf('#ffc070', '#b86a30', .5, edge='#fff0c0'), 10))
    for s in (1, -1): L.append(tube(smooth_path([(.60 * s, .56, 0), (.92 * s, .50, 0), (.98 * s, .26, 0), (.78 * s, .12, 0)], 30), .075, m, 14))
    at(join(*L), (0, -.03, 0), (.26, .2, 0), .92); return b


# —————————————————— 鞋 ——————————————————
BT = ((-.20, .06, 0), (.12, -.40, .20), .84)
def boot(c, c2, p=BT[0], r=BT[1], s=BT[2]): return at(bootobj(c, c2), p, r, s)
@icon('b_arm')
def _():
    b = base('mov', 1); boot('#a8b4cc', '#4c5a78'); st = edgem('#e4ecfa', '#8c98b4'); g = brass(); L = []
    for i in range(4): L.append(plate(smooth_path([(-.36, -.60 - i * .07), (.0, -.62 - i * .07), (.4, -.66 - i * .07), (.74, -.60 - i * .06), (.96, -.36 - i * .05), (1.0, -.30 - i * .05), (.80, -.66 - i * .07), (.4, -.73 - i * .07), (0, -.69 - i * .07), (-.36, -.66 - i * .07)], 60, True), .48, paper('#fff0d8', '#c8a878') if i % 2 else silk('#c83a30', '#6a1410'), .02))
    for i, (x, y, a) in enumerate(((.18, -.06, -.5), (.38, -.18, -.35), (.60, -.22, -.15))): q = grid(lambda u, v: (cos(u * PI) * .02 + v * .22, .18 * sin(u * PI) * (1 - .1 * v) + .0, cos(u * PI) * .30), 24, 4, st, solid=.03); L.append(at(q, (x, y - .10, 0), (0, 0, a)))
    for y in (.16, .36, .56): L.append(lathe([(.315, y - .06), (.345, y - .05), (.345, y + .05), (.315, y + .06)], st, 40)); L[-1].scale = (1, 1, .86)
    at(join(*L), *BT); return b


def cloud(p, s, c, r=.045, flip=1): x, y, z = p; P = [(x + flip * s * q[0], y + s * q[1], z) for q in ((-1.0, 0), (-.4, -.02), (.2, .0), (.62, .18), (.60, .52), (.28, .62), (.08, .42), (.22, .26), (.36, .34))]; return tube(smooth_path(P, 60), lambda t: r * (.4 + .9 * sin(min(1, t * 1.15) * PI * .5)), c, 12)
@icon('b_mr')
def _():
    b = base('mov', 1, hot='#a078ff', mid='#4a3ca8', ray='#c8b0ff'); boot('#8a58e8', '#381888'); g = metal('#ffe090', '#c08a30', .18, emit='#ffb040', es=.15); at(join(cloud((.06, .18, .32), .30, g, .03), cloud((.48, -.26, .30), .22, g, .024)), *BT); w = glow('#c8b8ff', 1.1)
    for x, y, z, s, f in ((-.42, -.84, .3, .52, 1), (.62, -.80, .4, .44, -1), (-.80, -.30, -.2, .34, 1)): cloud((x, y, z), s, surf('#f0e8ff', '#a898e8', .4, edge='#ffffff', emit='#a890ff', es=.35, bump=0), .085, f)
    return b


def wing(c, c2, n=6, s=1.0):
    """一扇翅膀：羽片一层压一层"""
    L = []
    for i in range(n): a = 2.55 - i * .26; l = (.98 - i * .10); q = blade([(0, 0), (l * .4, .10), (l * .8, .10), (l, .0)], [(0, -.05), (l * .4, -.10), (l * .8, -.08), (l, .0)], silk(c, c2, emit=c, es=.10), .03, 30); L.append(at(q, (.02 * i, -.03 * i, .03 * i), (.25, .0, a)))
    j = join(*L); j.scale = (s, s, s); return j
@icon('b_as')
def _():
    b = base('mov', 1, hot='#40e8d0', mid='#147a8c', ray='#90ffe8'); boot('#18b8a8', '#0a4a5a', p=(-.02, .0, 0)); at(wing('#c8fff4', '#28b8b0', 6), (-.20, .20, .40), (.0, -.2, .10), .84)
    for y, x0, w in ((-.50, -1.2, .10), (-.78, -1.1, .07)): swoosh([(x0, y - .10, .2), (-.5, y, .2), (.3, y + .04, .2)], lambda t, w=w: w * (.3 + t), '#c0fff4', '#18a8b0', 2.4, streak=7)
    return b


@icon('b_mp')
def _():
    b = base('mov', 1, k=1.2, hot='#5a90ff', mid='#24408c'); boot('#2c3c64', '#0a1024'); I = surf('#141e34', '#04060c', .05, noise=2, amt=1, coat=1, edge='#80b8ff', bump=.03); card(splash(4, '#2c4c90', '#a0c8ff'), (.10, -.80, -.2), .95, 0, st=.9)
    for x, y, r in ((-.72, -.62, .10), (-.86, .10, .07), (.86, -.60, .09), (.74, .50, .06), (-.60, .66, .08), (.30, -.90, .07)): at(ball(r, (0, 0, 0), I, 4, (1, 1.3, 1)), (x, y, .4))
    g = brass(); at(join(cloud((.10, .20, .32), .26, metal('#a8d0ff', '#4a78c8', .2, emit='#60a0ff', es=.3), .028)), *BT); return b


@icon('b_cd')
def _():
    b = base('mov', 1, hot='#ffc850', mid='#4a5a88'); boot('#e8a830', '#8a4c10'); g = brass(); q = join(lathe([(.0, .05), (.26, .05), (.32, .02), (.32, -.03), (.26, -.05), (.0, -.05)], g, 48), lathe([(.0, .06), (.10, .06), (.12, .05)], bronze(), 32), tube([(cos(a) * .25, .055, sin(a) * .25) for a in np.linspace(0, TAU, 40)], .014, bronze(), 8)); at(q, (.56, .50, .5), (PI / 2 - .25, .2, -.2), 1.0); rope([(.38, .82, .3), (.56, .98, .3), (.76, .82, .3)], .03, '#d83a34', '#6a1010')
    for i, r in enumerate((.46, .62)): slash('#ffe8a0', '#e08a18', r, (.58, .50, .2 - i * .1), 1.9, .7, .10, 1.7, seed=i + 3); slash('#ffe8a0', '#e08a18', r, (.58, .50, .2 - i * .1), -.9, .6, .10, 1.7, seed=i + 5)
    return b


# —————————————————— 攻击大件 ——————————————————
@icon('thunder')
def _():
    b = base('atk', 2, 3, hot='#50a0ff', mid='#283c98', edge='#060824', ray='#90c8ff'); at(swordobj(1.62, .15), (-.44, -.50, .1), (.06, .34, -.72), .98)
    for P, s, r in (([(-.10, 1.0, .3), (.12, .55, .35), (-.06, .30, .4), (.26, -.12, .4)], 3, .022), ([(.95, .30, .2), (.55, .20, .3), (.62, -.10, .35), (.20, -.30, .4)], 5, .018), ([(-.98, .52, -.2), (-.60, .40, 0), (-.52, .02, .1), (-.26, -.10, .2)], 8, .016), ([(.92, 1.0, .0), (.72, .72, .3), (.40, .62, .4)], 11, .02)): bolt(P, r, '#ffffff', '#58a8ff', s, 6)
    star4((.62, .74, .8), .62, '#e0f0ff', 7); lamp((.3, .3, 1.0), '#80c0ff', 18); return b


@icon('awlking')
def _():
    b = base('atk', 2, 4, hot='#ffb040'); g = bronze(); L = [lathe([(.0, 1.02), (.06, .86), (.30, .02), (.34, -.04), (.0, -.04)], g, 64)]; P = [(lambda q: (cos(a) * q, y, sin(a) * q))(max(.02, (1.0 - y) * .315) + .015) for a, y in zip(np.linspace(0, 6.2 * TAU, 260), np.linspace(-.02, .96, 260))]; L.append(tube(P, lambda t: .055 * (1.05 - .85 * t), metal('#ffd070', '#b86a18', .16, edge='#fff8d0'), 10)); L += [lathe([(.34, -.02), (.42, -.06), (.42, -.18), (.30, -.24), (.0, -.24)], brass(), 48, bev=.01), tube([(0, -.22, 0), (0, -.86, 0)], .11, silk('#c02430', '#5a0a10'), 18, 24, lobes=2), lathe([(.0, -.82), (.17, -.84), (.20, -.92), (.14, -1.02), (.0, -1.05)], brass(), 32)]
    for i in range(8): a = i / 8 * TAU; L.append(ball(.045, (cos(a) * .41, -.12, sin(a) * .41), liquid('#ff5a30', '#8a1408', .7), 3))
    at(join(*L), (-.06, -.04, .1), (.10, .3, -.74), .98); slash('#ffe0a0', '#ff7a18', .62, (.46, .50, .2), PI / 4, 1.0, .22, 2.4, seed=4); slash('#ffd080', '#d8480c', .90, (.40, .44, -.1), PI / 4, .9, .16, 1.8, seed=7); star4((.66, .68, .9), .58, '#fff0c8', 7); sparks(26, ['#ffe090', '#ff8a20'], (.62, .64, 0), 1.1, 5, r0=.1); return b


@icon('rainbow')
def _():
    b = base('atk', 2, 5, hot='#ff70a0', mid='#5a2c88', edge='#100620', ray='#ffc0e0'); C = ['#ff4a50', '#ff9a30', '#ffe050', '#50e070', '#40b8ff', '#a060ff']; n = 384; y, x = np.mgrid[0:n, 0:n]; X, Y = x / (n - 1) * 2 - 1, 1 - y / (n - 1) * 2; r = np.hypot(X, Y + .55); t = np.clip((1.36 - r) / .50, 0, .9999); i = (t * 6).astype(int); f = t * 6 - i; pal = np.array([lin(c) for c in C]); col = pal[i] * (1 - ss(.55, 1, f)[..., None]) + pal[np.minimum(i + 1, 5)] * ss(.55, 1, f)[..., None]; g = fbm(np.arctan2(Y + .55, X) * 3, r * 22, 3, 3); al = ((r < 1.36) & (r > .86)) * (.55 + .6 * g) * ss(-.75, -.1, Y) * np.clip((1.36 - r) / .02, 0, 1) * np.clip((r - .86) / .02, 0, 1); card(rgba(col * (1.0 + 1.0 * g[..., None]), np.clip(al, 0, 1)), (0, .04, -.45), 1.12)
    at(join(*spool([silk(c, c, emit=c, es=.12) for c in C], metal('#ffd070', '#b06a18', .2), .42, .54)), (0, -.14, .15), (.30, .1, -.34), .86)
    for k, c in enumerate(C[:3]): swoosh([(-.96, -.72 + k * .10, .2), (-.40, -.92 + k * .10, .5), (.24, -.74 + k * .09, .6), (.46, -.30 + k * .08, .5)], lambda t: .05 * (.3 + t), c, c, 2.6, streak=4)
    star4((.34, .40, .8), .46, '#ffffff', 6); return b


@icon('gale')
def _():
    b = base('atk', 2, 6, hot='#60f0b0', mid='#1c7058', edge='#04140e', ray='#a0ffd8'); at(crossbow('#2c6a58', '#0c2c28', metal('#ffd878', '#a86a18', .2), 3), (.02, -.02, .1), (-.18, .40, -.66), .90)
    for y0, r, w, z in ((-.2, 1.02, .22, -.3), (.1, .76, .16, .35)): slash('#c0ffe8', '#18a878', r, (-.05, y0 * .4, z), PI * .92, .9, w, 2.0, seed=int(r * 9)); slash('#c0ffe8', '#18a878', r, (.05, -y0 * .4, z), -.25, .8, w, 2.0, seed=int(r * 7))
    for o in (-.18, 0, .18): swoosh([(-.6 + o, -.62 - o, .1), (.0 + o, -.02 - o, .3), (.62 + o * .8, .62 - o * .8, .45)], lambda t: .02 + .05 * t, '#e0fff0', '#30d098', 3, streak=4)
    star4((.70, .66, .8), .46, '#e8fff4', 6); return b


@icon('dusk')
def _():
    b = base('atk', 2, 7, hot='#ff9a50', mid='#6a2c78', edge='#100618', ray='#ffb890'); n = 256; y, x = np.mgrid[0:n, 0:n]; r = np.hypot(x / 127.5 - 1, y / 127.5 - 1); Y = 1 - y / 127.5; card(rgba(lin('#ff5a4a') * (1 - ss(-.8, .7, Y))[..., None] * 1.3 + lin('#ffd070') * ss(-.8, .7, Y)[..., None] * 1.6, np.clip((1 - r) / .02, 0, 1) * .95), (0, .10, -.7), .78); g = metal('#ffc060', '#9a5014', .2); L = []
    for s in (1, -1): m = edgem('#f0e8ff', '#a490cc'); q = join(blade([(-.02, .0), (-.05, .5), (.0, 1.12)], [(.20, -.04), (.17, .5), (.01, 1.13)], m, .05), tube(smooth_path([(.09, .02, 0), (.02, -.22, 0), (.10, -.40, 0), (.34, -.52, 0), (.42, -.78, 0), (.22, -.96, 0), (.0, -.82, 0), (-.02, -.54, 0), (.04, -.34, 0)], 60), .058, g, 14)); q.scale = (s, 1, 1); q.rotation_euler = (0, 0, .30 * s); q.location = (-.10 * s * 0, 0, .06 * s); L.append(q)
    L.append(at(ball(.11, (0, 0, 0), g, 4, (1, 1, .7)), (0, .0, .10))); at(join(*L), (0, -.04, .2), (.05, .22, -.28), .92); slash('#ffc0a0', '#a02880', 1.0, (0, .1, -.2), .6, .9, .20, 2.0, seed=4); star4((-.10, .84, .8), .36, '#ffe8d0', 6); star4((.52, .70, .8), .34, '#ffe8d0', 6); return b


@icon('quench')
def _():
    b = base('atk', 2, 8, hot='#ff7020'); o = hammerobj(m=molten(3.4, '#ff4a06', '#ffc040', '#2a1210', 2.3, (.42, .56))); at(o, (.12, .18, .1), (.30, .45, -.52), .82)
    for x, y, s, r, i in ((-.66, .36, .52, .3, 2), (.72, -.30, .46, 2.0, 5), (-.36, .80, .40, 1.2, 8)): card(splash(i, '#90c8e8', '#ffffff', '#486a88'), (x, y, .3), s, r, st=.8)
    card(splash(6, '#40a8f0', '#e0f8ff', '#0c3a78'), (.0, -.84, .4), .85, 0, st=1.0); lamp((0, .3, 1.2), '#ff8a30', 20); sparks(34, ['#ffe090', '#ff7a18'], (.1, .2, 0), 1.2, 5, r0=.3); return b


@icon('frostaxe')
def _():
    b = base('atk', 2, 9, hot='#58c8ff', mid='#1c5a9c', edge='#040c20', ray='#b0ecff'); ic = surf('#c8f4ff', '#48a8f0', .07, noise=3, amt=.8, coat=1, edge='#ffffff', emit='#40a8ff', es=.35, bump=.10); L = [tube([(0, .86, 0), (0, -1.04, 0)], .068, wood('#5a3a30', '#24140e'), 16)]
    L.append(blade([(.05, .74), (.05, .56), (.05, .38), (.05, .14)], [(.52, 1.02), (.76, .66), (.78, .30), (.50, -.16)], ic, .11)); L.append(blade([(-.05, .60), (-.05, .52), (-.05, .40), (-.05, .28)], [(-.46, .66), (-.50, .54), (-.50, .40), (-.44, .26)], edgem('#c8e4ff', '#6a94c8'), .10)); L += [lathe([(.075, y - .05), (.11, y - .04), (.11, y + .04), (.075, y + .05)], brass(), 24) for y in (.80, .10, -.92)]; L.append(plate(smooth_path([(-.13, .72), (.13, .76), (.13, .14), (-.13, .22)], 40, True), .20, steel('#c8d8f0'), .04)); L.append(ball(.075, (0, .46, .12), liquid('#80e8ff', '#1048a0', 1.2), 3)); L.append(tube([(0, -.40, 0), (0, -.82, 0)], .085, silk('#2c5a9c', '#0c2048'), 14, 18, lobes=2))
    at(join(*L), (-.20, -.10, .1), (.08, .30, -.50), .86); g = random.Random(5)
    for i in range(12): a = g.uniform(-.6, 1.5); d = g.uniform(.55, 1.0); shard(g.uniform(.04, .10), (.22 + cos(a) * d * .8, .22 + sin(a) * d * .8, g.uniform(.1, .5)), ic, i, .5, 4)
    star4((.78, .40, .8), .50, '#f0fcff', 7); sparks(20, '#d0f4ff', (.4, .3, 0), .9, 4, r0=.2); return b


@icon('hairpin')
def _():
    b = base('atk', 2, 10, hot='#ff5070', mid='#8a1c3c', edge='#16040c', ray='#ffa0b8'); g = metal('#ffd468', '#b8741c', .15, edge='#fff8d0'); L = [tube([(0, y, 0) for y in np.linspace(-1.12, .42, 40)], lambda t: .010 + .060 * t ** .6, g, 14)]
    for k in range(7): a = (k - 3) * .52; L.append(at(blade([(0, 0), (.02, .20), (.0, .42)], [(.15, .10), (.16, .26), (.0, .43)], g, .05, 20), (0, .46, .04), (.35, 0, a))); L.append(at(blade([(0, 0), (-.02, .20), (.0, .42)], [(-.15, .10), (-.16, .26), (.0, .43)], g, .05, 20), (0, .46, .04), (.35, 0, a)))
    L.append(ball(.15, (0, .50, .16), liquid('#ff2848', '#7a0418', .9), 4)); L.append(lathe([(.13, -.03), (.17, 0), (.13, .03)], g, 32)); L[-1].rotation_euler = (PI / 2, 0, 0); L[-1].location = (0, .50, .14)
    for i, x in enumerate((-.16, .0, .16)): L.append(tube([(x + .34, .30 - .0, .1), (x * 1.1 + .40, -.14 - .08 * i, .12)], .010, g, 6)); L.append(at(ball(.055, (0, 0, 0), liquid('#ff5a78', '#8a0c24', .5), 3, (1, 1.5, 1)), (x * 1.1 + .40, -.22 - .08 * i, .12)))
    at(join(*L), (.06, .10, .1), (.08, .25, -.62), .96); slash('#ff7088', '#8a0820', 1.05, (.05, 0, -.3), PI * 1.22, .9, .26, 2.0, seed=3); star4((-.62, -.72, .8), .56, '#ffe0e8', 7); return b


@icon('ridge')
def _():
    b = base('atk', 2, 11, hot='#ffb060', mid='#6a4438', edge='#120a0c', ray='#ffd8a0'); card(peaks(7, 1.05, '#2c2434', '#8a7890', 1.1), (0, -.16, -.9), 1.35, st=1.0); at(daoobj(edgem('#e8ecf8', '#7c88a8'), 1.75, .50, '#7a4a24', '#30180a'), (-.46, -.56, .2), (.06, .34, -.66), .86); L = []
    slash('#ffe0b0', '#c06018', 1.12, (0, -.05, -.3), .9, 1.0, .24, 2.0, seed=5); bits(12, [clay('#8a7868', '#4a3c34', rough=.7)], (0, -.3, .3), 1.1, (.05, .12), 4, .5, z=.4, flat=.7); star4((.52, .72, .8), .46, '#fff0d8', 6); return b


# —————————————————— 法术大件 ——————————————————
@icon('qin')
def _():
    b = base('mag', 2, 12, hot='#ff8a40', mid='#4a3090'); w = surf('#8a3a1c', '#2c0e08', .15, noise=2.4, amt=.9, coat=1, edge='#ffb070', bump=.10, tex=lambda M: M.mix(M.ramp(M.xyz(M.coord('Object'))[1], [(.0, 1.), (.42, 0.)]), M.mix(M.noise(2.4, 6, .6, .8), '#a04820', '#3c140a'), '#120808')); P = smooth_path([(-.26, 1.10), (.26, 1.10), (.30, .86), (.22, .66), (.27, .50), (.27, -.24), (.20, -.38), (.25, -.52), (.22, -.98), (.16, -1.08), (-.16, -1.08), (-.22, -.98), (-.25, -.52), (-.20, -.38), (-.27, -.24), (-.27, .50), (-.22, .66), (-.30, .86)], 140, True); L = [plate(P, .16, w, .05), plate([(-.24, .80), (.24, .80), (.24, .74), (-.24, .74)], .10, brass(), .015)]; L[1].location = (0, 0, .09)
    for i in range(7): x = -.17 + i * .057; L.append(tube([(x, .78, .145), (x * .8, -1.02, .115)], .0055, glow('#ffd8a0', 1.7), 6)); L.append(ball(.018, (.225, .56 - i * .20, .095), glow('#fff0d0', 1.6), 2))
    at(join(*L), (.04, .04, .2), (-.30, .42, -.70), .84); fire((-.60, -.52, .4), .40, .5, seed=7, lick=.7, st=1.1); fire((-.64, -.56, .0), .56, 1.9, seed=4, lick=.8, cool=.25, st=.8)
    for i, r in enumerate((.52, .78, 1.04)): slash('#c8b8ff', '#5a38e0', r, (.05, .02, .3 - i * .22), PI * .75, .8, .10, 2.0, seed=i + 2)
    sparks(26, ['#ffc070', '#ff7a20'], (-.5, -.55, 0), .9, 5, r0=.1); return b


def galaxy(c, c2, seed=3, n=384):
    y, x = np.mgrid[0:n, 0:n]; X, Y = x / (n - 1) * 2 - 1, 1 - y / (n - 1) * 2; r = np.hypot(X, Y); a = np.arctan2(Y, X) - 5.2 * r ** .7; q = fbm(np.cos(a) * 2 + 5, np.sin(a) * 2 + 5 + r * 2, seed, 5); arm = (.5 + .5 * np.cos(a * 2)) ** 1.6; l = np.clip(arm * (.35 + 1.2 * q) * (1.15 - r) + np.exp(-(r / .16) ** 2) * 1.6, 0, 2)[..., None]; g = np.random.default_rng(seed).random((n, n)); st = (g > .9965) * (1 - r).clip(0, 1); return rgba(lin(c2) * l * 1.1 + lin(c) * np.clip(l - .45, 0, 2) * 1.8 + np.ones(3) * np.clip(l - 1.1, 0, 1) * 1.4 + st[..., None] * 2.5, np.clip((1 - r) / .03, 0, 1))
@icon('myriad')
def _():
    b = base('mag', 2, 13, hot='#6aa0ff'); s = surf('#4a5270', '#1c2236', .32, noise=4, amt=.9, edge='#b8c8f0', coat=.6, bump=.3); L = [lathe([(.0, -.26), (.80, -.26), (.90, -.18), (.92, .10), (.86, .20), (.74, .20), (.68, .10), (.0, .06)], s, 90, bev=.01), lathe([(.90, -.02), (.935, .0), (.935, .05), (.90, .07)], brass(), 90)]
    for i in range(5): a = i / 5 * TAU + .3; L.append(at(ball(.12, (0, 0, 0), brass(), 3, (1, 1.3, 1)), (cos(a) * .72, -.32, sin(a) * .72)))
    g = card(galaxy('#a0d0ff', '#4a30d8'), (0, .115, 0), .70); g.rotation_euler = (-PI / 2, 0, 0); L.append(g); at(join(*L), (0, -.22, 0), (.86, 0, .0), .94); lamp((0, .1, .9), '#80a0ff', 14)
    for s_ in (0, PI): P = [((.10 + .62 * t) * cos(s_ + t * 5.0), -.06 + t * .92 + (.10 + .62 * t) * .30 * sin(s_ + t * 5.0), .3) for t in np.linspace(0, 1, 60)]; swoosh(P[::-1], lambda t: .09 * (1.1 - t), '#c0d8ff', '#5a3ae8', 2.6, streak=5)
    star4((0, .02, .9), .62, '#e0e8ff', 7); star4((.52, .66, .6), .26, '#ffffff', 5); star4((-.58, .50, .6), .20, '#ffffff', 5); return b


@icon('lampeater')
def _():
    b = base('mag', 2, 14, hot='#b050ff', mid='#3a1c78', edge='#06030f', ray='#d0a0ff'); k = surf('#2c2438', '#0c0814', .3, noise=4, amt=.9, edge='#b090e0', coat=.5, bump=.2, metal=.5); g = metal('#c8a0ff', '#5a3a9c', .2); L = []
    for i in range(6): a = i / 6 * TAU + .26; L.append(tube(smooth_path([(cos(a) * .24, .56, sin(a) * .24), (cos(a) * .58, .20, sin(a) * .58), (cos(a) * .60, -.20, sin(a) * .60), (cos(a) * .30, -.56, sin(a) * .30)], 40), .045, k, 10))
    L += [lathe([(.0, .84), (.06, .82), (.12, .72), (.50, .56), (.54, .50), (.30, .52), (.0, .54)], k, 6, smooth=False, bev=.012), lathe([(.0, -.50), (.36, -.52), (.42, -.60), (.30, -.70), (.12, -.74), (.0, -.90)], k, 6, smooth=False, bev=.012), tube([(cos(a) * .10, .94 + sin(a) * .10, 0) for a in np.linspace(-.6, PI + .6, 20)], .028, g, 8), ball(.34, (0, .0, 0), surf('#05020a', '#000000', .1, coat=1, edge=None, bump=0), 5)]; at(join(*L), (0, -.02, .1), (.14, .2, .06), 1.02)
    n = 384; y, x = np.mgrid[0:n, 0:n]; X, Y = x / (n - 1) * 2 - 1, 1 - y / (n - 1) * 2; r = np.hypot(X, Y); a = np.arctan2(Y, X) + 3.4 / (r + .35); q = fbm(np.cos(a) * 3 + 5, np.sin(a) * 3 + 5, 6, 4); e = np.exp(-((r - .40) / .035) ** 2) * 1.8; l = (np.clip(q * 1.7 - .5, 0, 1) * np.exp(-((r - .42) / .30).clip(0, 9) ** 1.2) * (r > .38) + e)[..., None]; card(rgba(lin('#8a30ff') * l * 1.6 + lin('#ffc0ff') * np.clip(l - .7, 0, 2) * 1.6, np.clip(l[..., 0], 0, 1)), (0, -.02, .48), .92)
    for i in range(7): a = i / 7 * TAU + .4; swoosh([(cos(a) * 1.2, sin(a) * 1.2, .3), (cos(a + .5) * .84, sin(a + .5) * .84, .4), (cos(a + 1.1) * .50, sin(a + 1.1) * .50, .5)], lambda t: .05 * (1.1 - t), '#ffd8a0', '#c050ff', 2.6, streak=4)
    return b


@icon('crackle')
def _():
    b = base('mag', 2, 15, hot='#40e0ff', mid='#28549c'); g = brass(); L = [tube([(0, .34, 0), (0, -1.22, 0)], .062, wood('#5a3a6a', '#22142c', coat=.6), 16)]
    L.append(ball(.36, (0, .62, 0), cracks('#58d8f0', '#1458b0', '#e8ffff', 4.5, .05, 3.2), 5))
    for i in range(5): a = i / 5 * TAU; L.append(tube(smooth_path([(cos(a) * .06, .26, sin(a) * .06), (cos(a) * .32, .34, sin(a) * .32), (cos(a) * .44, .60, sin(a) * .44), (cos(a) * .30, .92, sin(a) * .30), (cos(a) * .36, 1.04, sin(a) * .36)], 40), lambda t: .042 * (1.15 - t), g, 10))
    for y in (.24, -.10, -.90): L.append(lathe([(.06, y - .05), (.11, y - .035), (.11, y + .035), (.06, y + .05)], g, 24))
    L.append(tassel((.07, .18, .08), '#40b8e8', '#0c3a7a', .7, .3)); at(join(*L), (-.16, -.08, .1), (.10, .3, -.52), .88); lamp((.18, .42, 1.1), '#70e8ff', 16); star4((.16, .44, .8), .66, '#d8fcff', 6)
    for P, s in (([(.18, .42, .5), (.62, .62, .4), (.92, .50, .3)], 3), ([(.18, .42, .5), (.02, .80, .4), (-.34, .92, .3)], 5), ([(.18, .42, .5), (.52, .10, .4), (.62, -.26, .3)], 7)): bolt(P, .014, '#ffffff', '#50d8ff', s, 5)
    return b


@icon('frostpot')
def _():
    b = base('mag', 2, 16, hot='#80d8ff', mid='#2c5aa8'); m = cracks('#e8fbff', '#90c8f0', '#4a90e0', 3.2, .030, .5, rough=.08); g = metal('#c8e8ff', '#5a90d0', .18, edge='#ffffff'); P = [(.0, -.66), (.34, -.66), (.38, -.60), (.58, -.34), (.64, -.02), (.54, .26), (.34, .38), (.0, .40)]; L = [lathe(smooth_path(P, 60), m, 80), lathe(smooth_path([(.0, .66), (.05, .65), (.07, .58), (.05, .52), (.20, .47), (.34, .40), (.34, .36), (.0, .36)], 40), m, 60), ball(.075, (0, .68, 0), g, 3), tube(smooth_path([(.52, -.18, 0), (.76, -.06, 0), (.84, .18, 0), (.98, .40, 0)], 40), lambda t: .135 * (1 - .62 * t), m, 20), tube(smooth_path([(-.44, .26, 0), (-.72, .46, 0), (-.98, .30, 0), (-.96, -.10, 0), (-.70, -.36, 0), (-.54, -.34, 0)], 50), .062, g, 14), lathe([(.345, .36), (.38, .38), (.38, .42), (.345, .44)], g, 60), lathe([(.36, -.68), (.42, -.66), (.42, -.60), (.37, -.58)], g, 60)]
    at(join(*L), (-.02, -.10, .1), (.20, -.25, -.06), .98); q = card(ringfx(1, '#d0f4ff', '#3a80e0'), (-.02, -.12, .75), .52); g_ = random.Random(3)
    for i in range(6): a = i / 6 * PI; L = tube([(cos(a) * -.24, -.12 + sin(a) * -.24, .82), (cos(a) * .24, -.12 + sin(a) * .24, .82)], .014, glow('#e8fcff', 2.6), 6)
    for i in range(6):
        a = i / 6 * TAU
        for s in (1, -1): tube([(cos(a) * .15, -.12 + sin(a) * .15, .82), (cos(a) * .15 + cos(a + s * .8) * .08, -.12 + sin(a) * .15 + sin(a + s * .8) * .08, .82)], .010, glow('#e8fcff', 2.6), 6)
    ic = surf('#e0f8ff', '#4aa8f0', .06, noise=3, amt=.8, coat=1, edge='#ffffff', emit='#50b8ff', es=.6, bump=.08)
    for i in range(9): a = g_.uniform(0, TAU); shard(g_.uniform(.04, .09), (cos(a) * .92, sin(a) * .82 - .05, g_.uniform(0, .5)), ic, i, .5, 4)
    swoosh([(.92, .34, .3), (1.02, .62, .3), (.80, .82, .3), (.44, .86, .2)], lambda t: .08 * sin(t * PI) + .02, '#e8fcff', '#60b0f0', 2, streak=4); return b


@icon('chime')
def _():
    b = base('mag', 2, 17, hot='#60f0c0', mid='#1c6a78', edge='#04121a', ray='#a8ffe8'); j = surf('#78e8b8', '#1c7a5c', .10, noise=1.8, amt=1, coat=1, edge='#f0fff8', sss=.2, bump=.05, emit='#40d8a0', es=.12); P = smooth_path([(-1.0, -.42), (-.92, -.10), (-.10, .46), (.10, .44), (.84, -.30), (.80, -.58), (.60, -.56), (.04, .02), (-.80, -.52)], 100, True); L = [plate(P, .20, j, .05), at(coin((0, 0, 0), .13), (0, .28, .12)), tube([(0, .30, .1), (0, 1.02, .0)], .03, silk('#e02c30', '#6a080c'), 10, 20, lobes=2)]; g = brass()
    for x, y, r in ((-.60, -.14, .9), (.54, -.12, -.8)): L.append(at(cloud((0, 0, 0), .22, g, .026), (x, y, .11), (0, 0, r)))
    L.append(tassel((-.88, -.46, .05), s=.8)); L.append(tassel((.70, -.58, .05), s=.6)); at(join(*L), (.02, .06, .2), (.08, .26, .02), .82)
    for i, r in enumerate((.50, .78, 1.08)):
        for a in (-.25, PI - .25 + .5): slash('#c0ffe8', '#14a890', r, (0, .02, -.1 - i * .1), a, .95, .13, 2.1 - i * .3, seed=i + 3)
    star4((.0, .30, .9), .42, '#e8fff4', 6); return b


@icon('wellspring')
def _():
    b = base('mag', 2, 18, hot='#50c0ff', mid='#1c5ab0', edge='#040c24', ray='#a0e8ff'); m = surf('#f4f8ff', '#a8c4e8', .08, coat=1, edge='#ffffff', bump=.03, tex=lambda M: M.mix(M.ramp(M.noise(3.4, 4, .5, 1.8), [(.55, 0.), (.60, 1.)]), '#f4f8ff', '#1c50c8')); P = [(.0, -.80), (.30, -.80), (.33, -.72), (.30, -.66), (.52, -.44), (.60, -.16), (.50, .14), (.24, .38), (.15, .56), (.16, .74), (.30, .90), (.27, .92), (.12, .76), (.0, .6)]; L = [lathe(smooth_path(P, 80), m, 80), lathe([(.145, .52), (.185, .54), (.185, .60), (.145, .62)], brass(), 48), lathe([(.30, -.82), (.36, -.80), (.36, -.74), (.32, -.70)], brass(), 48)]; at(join(*L), (-.24, .12, .1), (.10, .1, -.86), .78); W = liquid('#1c80f0', '#062c80', .25); w = blob([(.32 + .36 * t + .02 * sin(t * 20), .62 - .06 * t - 1.10 * t * t, .15, .080 + .05 * t) for t in np.linspace(0, 1, 18)], W, .03, .55); swoosh([(.36, .66, .3), (.52, .44, .32), (.62, .0, .34), (.66, -.5, .36)], lambda t: .05, '#ffffff', '#60c8ff', 2.2, streak=6); card(splash(4, '#40b0ff', '#e8fcff', '#0c4090'), (.72, -.70, .3), .70, 0, st=1.1); card(splash(7, '#40b0ff', '#e8fcff', '#0c4090'), (.10, -.86, .2), .56, 0, st=1.0)
    for i, (x, y, r) in enumerate(((.96, .10, .07), (.70, .82, .06), (.20, .92, .05), (-.80, -.72, .09), (-.30, -.80, .07))): at(ball(r, (0, 0, 0), W, 3, (1, 1.2, 1)), (x, y, .4))
    q = card(ringfx(2, '#b0ecff', '#1c60d0'), (.70, -.80, .45), .60); q.rotation_euler = (-1.1, 0, 0); star4((-.30, .30, .9), .34, '#ffffff', 6); return b


# —————————————————— 防御大件 ——————————————————
def armor(m, t, pm=None, bl=None, **k): L = vest(m, t, .04, **k); L += belt(bl or surf('#5a2414', '#24100a', .5, coat=.4, edge='#ffc090', bump=.3), -.28, .13, **k); L += [pauldron(pm or m, 1, k=1.08), pauldron(pm or m, -1, k=1.08)]; return L
@icon('kintsugi')
def _():
    b = base('def', 2, 19, hot='#ffd060'); m = cracks('#f8f4ec', '#c8c0b4', '#ffc040', 3.0, .050, .8, 2.0, rough=.12); at(join(*armor(m, brass(), silk('#3c8a90', '#0f3a44'))), (0, .02, .1), (.10, -.36, .03), .92); star4((.24, .20, .9), .38, '#fff4c8', 6); star4((-.30, -.36, .9), .26, '#fff4c8', 6); return b


@icon('thorn')
def _():
    b = base('def', 2, 20, hot='#b0e040', mid='#3a6a2c', edge='#081408', ray='#d8ff80'); m = surf('#7a4c30', '#34180c', .6, noise=4, amt=.9, edge='#e0a878', bump=.4); L = armor(m, surf('#4a8a30', '#1c4414', .5, edge='#c8ff80', bump=.2), surf('#5a8a38', '#22481a', .5, edge='#c8ff80', bump=.3)); sp = surf('#e8dcb0', '#8a6a3c', .3, noise=4, edge='#ffffff', coat=.4, bump=.1); g = random.Random(4)
    for v in (.16, .52, .72, .90):
        for a in np.linspace(.30, PI - .30, 6): a += .2 * (int(v * 10) % 2); p = Vector(body(a, v)); n = Vector((cos(a) * 1.0, .10, sin(a) * 1.5)).normalized(); o = lathe([(.0, .26), (.03, .12), (.06, .0)], sp, 12); o.location = p; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector((0, 1, 0)).rotation_difference(n); L.append(o)
    for s in (1, -1):
        for x, y, r in ((.60, .76, .5), (.80, .58, .95), (.86, .36, 1.35)): o = lathe([(.0, .34), (.035, .16), (.07, .0)], sp, 12); L.append(at(o, (x * s, y - .06, .16), (.3, 0, -r * s)))
    for k in range(2): L.append(tube([(lambda p: (p[0] * 1.08, p[1], p[2] * 1.12))(body(a, .10 + .75 * t if k else .85 - .72 * t)) for a, t in zip(np.linspace(.2, PI - .2, 60), np.linspace(0, 1, 60))], .034, surf('#5aa838', '#1c5018', .5, edge='#d0ff90', bump=.2), 10))
    at(join(*L), (0, -.02, .0), (.10, -.36, .03), .88); return b


@icon('cracked')
def _():
    b = base('def', 2, 21, hot='#60d8ff', mid='#1c6a98', edge='#04101c', ray='#b0f0ff'); m = cracks('#90e4f4', '#2c8cc0', '#f4ffff', 4.2, .040, 1.6, 5.0, rough=.06); at(join(*armor(m, metal('#d8f0ff', '#6a98c8', .18, edge='#ffffff'), cracks('#b0f0fc', '#3c98d0', '#ffffff', 6, .03, .8), silk('#2850a0', '#0c1c4a'))), (0, .02, .1), (.10, -.36, .03), .92); g = random.Random(2); ic = surf('#e0f8ff', '#4aa8f0', .06, noise=3, amt=.8, coat=1, edge='#ffffff', emit='#50b8ff', es=.6, bump=.08)
    for i in range(9): a = g.uniform(0, TAU); shard(g.uniform(.05, .10), (cos(a) * .95, sin(a) * .9, g.uniform(-.2, .5)), ic, i, .5, 4)
    star4((-.26, .30, .9), .42, '#ffffff', 6); return b


@icon('charmrobe')
def _():
    b = base('def', 2, 22, hot='#c080ff', mid='#4a3090', edge='#0a0620', ray='#e0c0ff'); m = silk('#5a3ac0', '#1c1058'); t = metal('#ffd878', '#b8782c', .2); g = glow('#ffd070', 2.4); k = dict(d=.34, neck=.44, flare=.24); L = vest(m, t, .034, **k) + sleeve(m, t, 1, .26, .42, (1.0, -.42)) + sleeve(m, t, -1, .26, .42, (1.0, -.42)); L += belt(silk('#ffd070', '#a8701c'), -.18, .13, True, **k)
    for s in (0, 1):
        for v, h in ((.16, .10), (.28, .07)): L.append(tube([(lambda p: (p[0] * 1.02, p[1] + (.05 if i % 2 else -.05) * (s * 2 - 1) * h * 10, p[2] * 1.06))(body(a, v, **k)) for i, a in enumerate(np.linspace(.2, PI - .2, 19))], .012, g, 6))
    q = card(mark(1, '#ffe8a0', '#c070ff', 2.4), (0, .05, -.55), 1.18); L.append(at(card(mark(1, '#fff0b0', '#ffb040', 2.6)), (0, .22, .50), (-.1, 0, 0), .22)); at(join(*L), (0, .02, .1), (.08, -.24, .02), .84); lamp((0, .2, 1.3), '#ffd080', 8)
    for x, y, r in ((-.86, .70, .2), (.88, .66, -.2)): L = plate([(-.09, -.20), (-.09, .20), (.09, .20), (.09, -.20)], .02, surf('#ffe090', '#d8a030', .6, edge='#ffffff', emit='#ffb040', es=.35), .004); at(L, (x, y, .4), (.2, .3, r))
    return b


@icon('ember')
def _():
    b = base('def', 2, 23, hot='#ff8a30', mid='#7a3420', edge='#140806', ray='#ffc080'); m = bronze(); P = [(.0, -.42), (.36, -.40), (.62, -.20), (.70, .06), (.62, .24), (.66, .30), (.74, .34), (.72, .40), (.60, .40), (.54, .26), (.0, .16)]; L = [lathe(smooth_path(P, 60), m, 80), lathe([(.0, .30), (.60, .30)], molten(6, '#ff6a10', '#ffe07a', '#200a06', 5), 48)]
    for i in range(3): a = i / 3 * TAU + PI / 2 + .3; L.append(tube(smooth_path([(cos(a) * .42, -.26, sin(a) * .42), (cos(a) * .62, -.52, sin(a) * .62), (cos(a) * .52, -.90, sin(a) * .52)], 24), lambda t: .13 - .05 * t, m, 16))
    for s in (1, -1): L.append(tube(smooth_path([(.62 * s, .34, 0), (.84 * s, .50, 0), (.86 * s, .74, 0), (.66 * s, .74, 0), (.60 * s, .42, 0)], 30), .062, m, 14))
    for i in range(18): a = i / 18 * TAU; L.append(ball(.045, (cos(a) * .705, .06, sin(a) * .705), brass(), 3))
    at(join(*L), (0, -.10, 0), (.30, .2, 0), .98); jet((-.05, .06, .3), 1.05, PI / 2, w=(.34, .40), seed=6); jet((-.28, .06, .4), .62, PI / 2 + .35, w=(.36, .26), seed=2); jet((.26, .06, .4), .66, PI / 2 - .30, w=(.36, .26), seed=9); lamp((0, .4, 1.0), '#ff8a30', 26); sparks(40, ['#ffd070', '#ff6a10'], (0, .3, .5), 1.0, 3, r0=.2, bias=(1.57, .7)); return b


@icon('mound')
def _():
    b = base('def', 2, 24, hot='#e0b050', mid='#5a5a34', edge='#0e1008', ray='#ffe0a0'); L = []
    def lay(M): x = M.xyz(M.coord('Object')); s = M.math('ADD', M.math('MULTIPLY', x[1], 8), M.math('MULTIPLY', M.noise(1.6, 4), 1.6)); return M.mix(M.ramp(M.math('SINE', M.math('MULTIPLY', s, 3.0)), [(.25, 0.), (.75, 1.)]), M.mix(M.noise(4, 7), '#c89050', '#7a4a20'), M.mix(M.noise(5, 7), '#8a5c30', '#4a2c14'))
    m = surf('#a87840', '#5a3818', .85, noise=4, tex=lay, edge='#ffd8a0', bump=.7, bs=9); from mathutils import noise as N
    def f(u, v): a = u * TAU; y = -.74 + v * 1.16; r = np.interp(v, [0, .12, .5, .9, 1], [.92, .84, .72, .66, .56]); q = 1 + .10 * N.fractal(Vector((cos(a) * 1.8, y * 2, sin(a) * 1.8)), 1, 2, 4) + .05 * sin(y * 26); s = max(abs(cos(a)), abs(sin(a))) ** -.45; return (r * q * s * cos(a), y, r * q * s * sin(a))
    L.append(grid(f, 90, 50, m)); L.append(at(ball(.62, (0, 0, 0), surf('#6aa83c', '#28581c', .9, noise=8, amt=.9, edge='#d8ff90', bump=.9, bs=26), 6, (1.02, .24, 1.02), .16, 3, 3), (0, .42, 0))); at(join(*L), (0, -.08, 0), (.34, .55, 0), .88)
    for a, s, x in ((.55, .52, .06), (-.62, .44, -.02), (.0, .34, .02)): at(leafobj(1.0, .30), (x, .46, .25), (.2, 0, -a), s)
    bits(12, [clay('#a87848', '#5a3a1c', rough=.8)], (0, -.5, .3), 1.1, (.06, .14), 3, .6, z=.4, flat=.7); q = card(mark(3, '#ffe0a0', '#c08030', 1.8), (0, -.82, .1), 1.2); q.rotation_euler = (.34 - PI / 2, 0, 0); return b


# —————————————————— 打野 ——————————————————
@icon('drum')
def _():
    b = base('jg', 2, 25, hot='#ffd050', mid='#6a5a20', edge='#140e04', ray='#ffe8a0'); r = surf('#d82c30', '#7a0c14', .16, noise=2, amt=.8, coat=1, edge='#ffb0a0', bump=.05); g = brass(); sk = surf('#fff0d0', '#d8b888', .6, noise=3, edge='#ffffff', bump=.1); L = [lathe(smooth_path([(.56, -.42), (.68, -.20), (.70, .0), (.68, .20), (.56, .42)], 40), r, 80), lathe([(.0, .45), (.52, .44), (.58, .40)], sk, 80), lathe([(.0, -.45), (.52, -.44), (.58, -.40)], sk, 80)]
    for y in (.38, -.38): L.append(tube([(cos(a) * .60, y, sin(a) * .60) for a in np.linspace(0, TAU, 60)], .045, g, 10)); L += [ball(.040, (cos(a) * .61, y - .10 * (1 if y > 0 else -1), sin(a) * .61), g, 3) for a in np.linspace(0, TAU, 25)[:-1]]
    L.append(at(card(mark(0, '#e03030', '#8a0c10', 1.2)), (0, .462, 0), (-PI / 2, 0, 0), .40))
    for i in range(6): a = i / 6 * TAU + .2; L.append(at(coin((0, 0, 0), .15), (cos(a) * .71, .0, sin(a) * .71), (0, PI / 2 - a, 0)))
    at(join(*L), (0, .02, 0), (.62, .1, -.16), 1.0); G_ = random.Random(6)
    for x, y, z, s in ((-.78, -.66, .5, 1.1), (-.42, -.84, .6, 1.2), (.02, -.90, .6, 1.15), (.46, -.80, .6, 1.2), (.82, -.60, .5, 1.1), (-.80, .62, .3, .9), (.84, .56, .3, .95), (.52, .90, .2, .7), (-.44, .92, .2, .75)): coin((x, y, z), .17 * s, g, (G_.uniform(-.9, .3), G_.uniform(-.7, .7), G_.uniform(0, 3)))
    star4((.80, .58, .8), .34, '#fff4c0', 6); star4((-.44, -.78, .9), .30, '#fff4c0', 6); return b


@icon('huntblade')
def _():
    b = base('jg', 2, 26); m = steel('#c8e0b8', emit='#58c030', es=.10); L = [blade([(-.06, .0), (-.16, .40), (-.12, .84), (.16, 1.24)], [(.24, .02), (.30, .42), (.32, .82), (.17, 1.25)], m, .07), plate(smooth_path([(-.24, -.10), (-.18, .06), (.10, .05), (.36, .10), (.40, -.02), (.20, -.08)], 40, True), .18, brass(), .04), grip((.06, -.08, 0), (.0, -.62, 0), .075, '#4a7a30', '#1c3a10'), at(blade([(0, 0), (.05, -.12), (.02, -.30)], [(.10, .0), (.14, -.12), (.02, -.31)], surf('#f0e8c8', '#a89868', .3, edge='#ffffff'), .05, 20), (-.04, -.66, 0), (0, 0, -.4))]; g = glow('#b0ff60', 2.6)
    for i in range(4): y = .22 + i * .21; L.append(tube(smooth_path([(-.06, y, .072), (.06, y + .10, .070), (.20, y + .04, .045)], 14), lambda t: .016 * sin(t * PI) + .004, g, 6))
    at(join(*L), (-.40, -.46, .2), (.06, .35, -.66), 1.02)
    for i in range(3): o = (i - 1) * .30; swoosh([(-.62 + o, .98 - abs(o) * .3, -.1), (-.10 + o, .34, -.05), (.34 + o, -.34, 0), (.56 + o, -.96 + abs(o) * .3, .05)], lambda t: .085 * sin(min(1, t * 1.05) * PI) ** .7 + .004, '#d8ff90', '#2c9a20', 2.4, streak=5)
    L = [at(leafobj(1.0, .30), p, r, s) for p, r, s in (((-.70, -.20, .3), (.2, .1, .9), .34), ((.72, -.30, .3), (.2, .1, -1.0), .30))]; star4((.44, .60, .8), .48, '#f0ffd0', 6); return b
