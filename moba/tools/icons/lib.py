"""图标的摄影棚：把小物件摆在三维场景里，打灯，用 Cycles 渲染，再叠上光效、磨成厚涂的笔触。

画面范围大约是 x、y 各 ±1，镜头在 +z。每个图标是一个函数，摆好东西返回背景的配色。
"""
import math, random, sys, os
import numpy as np, bpy, bmesh
from mathutils import Vector, Matrix, Euler, Quaternion

TAU = math.tau; PI = math.pi; sin, cos = math.sin, math.cos
VFX = os.environ.get('VFX', '/tmp/vfx')


def hexc(c, a=None):
    """#rrggbb → 线性颜色"""
    if not isinstance(c, str): return tuple(c)
    v = [int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)]; v = [(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4) for x in v]; return tuple(v) + ((a,) if a is not None else ())


# —————————————————— 材质 ——————————————————
class Mat:
    """拼节点的小帮手"""
    def __init__(self, name='m'):
        m = self.m = bpy.data.materials.new(name); m.use_nodes = True; self.t = m.node_tree; self.t.nodes.clear(); self.out = self.n('ShaderNodeOutputMaterial')
    def n(self, k, **p):
        q = self.t.nodes.new(k)
        for a, b in p.items(): setattr(q, a, b)
        return q
    def l(self, a, b): self.t.links.new(a, b); return self
    def val(self, v): q = self.n('ShaderNodeValue'); q.outputs[0].default_value = v; return q.outputs[0]
    def math(self, op, a, b=None, c=None, clamp=False):
        q = self.n('ShaderNodeMath', operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b, c)):
            if v is None: continue
            if isinstance(v, (int, float)): q.inputs[i].default_value = v
            else: self.l(v, q.inputs[i])
        return q.outputs[0]
    def mix(self, f, a, b, mode='MIX'):
        q = self.n('ShaderNodeMix', data_type='RGBA', blend_type=mode); q.clamp_factor = True
        for s, v in ((q.inputs[0], f), (q.inputs[6], a), (q.inputs[7], b)):
            if isinstance(v, str): v = hexc(v, 1)
            if isinstance(v, (int, float)): s.default_value = v
            elif isinstance(v, tuple): s.default_value = (tuple(v) + (1,))[:4]
            else: self.l(v, s)
        return q.outputs[2]
    def ramp(self, f, stops, interp='LINEAR'):
        q = self.n('ShaderNodeValToRGB'); r = q.color_ramp; r.interpolation = interp
        while len(r.elements) < len(stops): r.elements.new(.5)
        for e, (p, c) in zip(r.elements, stops): e.position = p; e.color = hexc(c, 1) if isinstance(c, str) else (c, c, c, 1)
        self.l(f, q.inputs[0]); return q.outputs[0]
    def noise(self, scale=4, detail=6, rough=.6, dist=0, coord='Object', w=None, vec=None):
        q = self.n('ShaderNodeTexNoise'); q.inputs['Scale'].default_value = scale; q.inputs['Detail'].default_value = detail; q.inputs['Roughness'].default_value = rough; q.inputs['Distortion'].default_value = dist; self.l(vec or self.n('ShaderNodeTexCoord').outputs[coord], q.inputs['Vector']); return q.outputs[0]
    def coord(self, k='Object'): return self.n('ShaderNodeTexCoord').outputs[k]
    def xyz(self, v): q = self.n('ShaderNodeSeparateXYZ'); self.l(v, q.inputs[0]); return q.outputs
    def point(self): return self.n('ShaderNodeNewGeometry').outputs['Pointiness']


def surf(c, c2=None, rough=.5, metal=0, noise=4, amt=.5, edge=None, ek=1.0, dirt=.55, bump=.15, bs=None, sss=0, sssc=None, coat=0, trans=0, ior=1.45, emit=None, es=1, sheen=0, tex=None, spec=.5, aniso=0, name='surf'):
    """万能实物材质：两色斑驳、凸边磨亮、凹处积暗、细小起伏。tex(M) 可以返回自己的底色插口"""
    M = Mat(name); p = M.n('ShaderNodeBsdfPrincipled'); M.l(p.outputs[0], M.out.inputs[0]); n = M.noise(noise, 7, .62, .4)
    col = tex(M) if tex else M.mix(M.math('MULTIPLY', M.ramp(n, [(.32, 0.), (.70, 1.)]), amt), c, c2 or c)
    pt = M.point(); cav = M.ramp(pt, [(.40, 0.), (.50, 1.)]); col = M.mix(M.math('MULTIPLY', M.math('SUBTRACT', 1, cav), dirt), col, M.mix(1., col, (.12, .10, .12), 'MULTIPLY'))
    if edge: ed = M.math('MULTIPLY', M.ramp(pt, [(.515, 0.), (.60, 1.)]), M.math('ADD', M.math('MULTIPLY', n, 1.1), .25), clamp=True); col = M.mix(M.math('MULTIPLY', ed, ek, clamp=True), col, edge)
    M.l(col, p.inputs['Base Color']); p.inputs['Metallic'].default_value = metal; p.inputs['IOR'].default_value = ior; r = M.math('ADD', M.math('MULTIPLY', M.math('SUBTRACT', M.noise((bs or noise) * 3, 5, .6), .5), .35), rough, clamp=True); M.l(r, p.inputs['Roughness'])
    p.inputs['Specular IOR Level'].default_value = spec; p.inputs['Coat Weight'].default_value = coat; p.inputs['Coat Roughness'].default_value = .08; p.inputs['Transmission Weight'].default_value = trans; p.inputs['Sheen Weight'].default_value = sheen; p.inputs['Anisotropic'].default_value = aniso
    if sss: p.inputs['Subsurface Weight'].default_value = sss; p.inputs['Subsurface Radius'].default_value = hexc(sssc or c); p.inputs['Subsurface Scale'].default_value = .12
    if emit: M.l(M.mix(0., emit, emit) if isinstance(emit, (str, tuple)) else emit, p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = es
    if bump: b = M.n('ShaderNodeBump'); b.inputs['Strength'].default_value = bump; b.inputs['Distance'].default_value = .02; M.l(M.noise(bs or noise * 2.5, 8, .65), b.inputs['Height']); M.l(b.outputs[0], p.inputs['Normal'])
    return M.m


def metal(c, c2=None, rough=.28, **k): return surf(c, c2 or c, rough=rough, metal=1, edge=k.pop('edge', '#fff4dc'), dirt=k.pop('dirt', .8), **k)


def glow(c, s=6, c2=None, axis=None, fade=None):
    """自发光。c2 沿 UV 的 u 渐变；fade=(起,止) 沿 u 淡出"""
    M = Mat('glow'); e = M.n('ShaderNodeEmission'); e.inputs[1].default_value = s
    if c2 or fade:
        u = M.xyz(M.coord('UV'))[0]
        if c2: M.l(M.mix(u, c, c2), e.inputs[0])
        else: e.inputs[0].default_value = hexc(c, 1)
        if fade: t = M.n('ShaderNodeBsdfTransparent'); x = M.n('ShaderNodeMixShader'); M.l(M.ramp(u, [(fade[0], 0.), (fade[1], 1.)]), x.inputs[0]); M.l(t.outputs[0], x.inputs[1]); M.l(e.outputs[0], x.inputs[2]); M.l(x.outputs[0], M.out.inputs[0]); return M.m
    else: e.inputs[0].default_value = hexc(c, 1)
    M.l(e.outputs[0], M.out.inputs[0]); return M.m


def swoosh_mat(c, c2, s=5, streak=14, soft=1.0, occ=.5, tail=0.0):
    """刀光：u 从尾到头，v 横着。顺着走的亮丝，尾巴散开"""
    M = Mat('swoosh'); uv = M.xyz(M.coord('UV')); u, v = uv[0], uv[1]; cb = M.n('ShaderNodeCombineXYZ'); M.l(M.math('MULTIPLY', u, 1.3), cb.inputs[0]); M.l(M.math('MULTIPLY', v, streak), cb.inputs[1]); n = M.noise(1.0, 5, .62, .15, vec=cb.outputs[0])
    head = M.math('POWER', u, 1.3 + tail); side = M.math('SUBTRACT', 1, M.math('POWER', M.math('ABSOLUTE', M.math('SUBTRACT', M.math('MULTIPLY', v, 2), 1)), 2.6 * soft)); a = M.math('MULTIPLY', M.math('MULTIPLY', head, side), M.ramp(M.math('ADD', n, M.math('MULTIPLY', M.math('SUBTRACT', u, .5), .5)), [(.34, 0.), (.62, 1.)]), clamp=True)
    e = M.n('ShaderNodeEmission'); M.l(M.mix(M.math('POWER', M.math('MULTIPLY', a, M.math('ADD', M.math('MULTIPLY', v, .5), .5)), 1.4), c2, c), e.inputs[0]); M.l(M.math('ADD', M.math('MULTIPLY', M.math('POWER', a, 2.2), s), s * .16), e.inputs[1])
    t = M.n('ShaderNodeBsdfTransparent'); x = M.n('ShaderNodeMixShader'); M.l(M.math('MULTIPLY', a, occ + .5, clamp=True), x.inputs[0]); M.l(t.outputs[0], x.inputs[1]); M.l(e.outputs[0], x.inputs[2]); M.l(x.outputs[0], M.out.inputs[0]); return M.m


_img = {}
def image(name, a):
    """numpy [高, 宽, 4] 线性 → Blender 图片"""
    h, w = a.shape[:2]; im = bpy.data.images.new(name, w, h, alpha=True, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; im.alpha_mode = 'CHANNEL_PACKED'; im.pixels.foreach_set(a[::-1].astype(np.float32).ravel()); im.update(); return im


def card(a, p=(0, 0, 0), s=1.0, r=0.0, rot=None, st=1.0, emit=True, lit=None):
    """一张贴图片。a 是 [高, 宽, 4]：颜色和不透明度，都是线性的"""
    M = Mat('card'); t = M.n('ShaderNodeTexImage'); t.image = image('card', a); t.interpolation = 'Cubic'; t.extension = 'CLIP'; M.l(M.coord('UV'), t.inputs[0]); x = M.n('ShaderNodeMixShader'); M.l(t.outputs[1], x.inputs[0]); tr = M.n('ShaderNodeBsdfTransparent'); M.l(tr.outputs[0], x.inputs[1])
    if emit: e = M.n('ShaderNodeEmission'); M.l(t.outputs[0], e.inputs[0]); e.inputs[1].default_value = st; M.l(e.outputs[0], x.inputs[2])
    else: b = M.n('ShaderNodeBsdfPrincipled'); M.l(t.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .6; M.l(b.outputs[0], x.inputs[2])
    M.l(x.outputs[0], M.out.inputs[0]); o = grid(lambda u, v: ((u - .5) * 2, (v - .5) * 2, 0), 1, 1, M.m); o.scale = (s, s, s) if isinstance(s, (int, float)) else (s[0], s[1], 1); o.rotation_euler = rot or (0, 0, r); o.location = p; o.visible_shadow = False; return o


# —————————————————— 形状 ——————————————————
def obj(name, V, F, mat=None, uv=None, smooth=True, sub=0, bev=0, bseg=3, solid=0):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(map(float, v)) for v in V], [], [tuple(map(int, f)) for f in F]); me.validate(); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    if uv is not None: L = me.uv_layers.new(name='UVMap'); idx = np.zeros(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', idx); L.data.foreach_set('uv', np.asarray(uv, np.float32)[idx].ravel())
    if mat: me.materials.append(mat)
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    if solid: m = o.modifiers.new('s', 'SOLIDIFY'); m.thickness = solid; m.offset = 0
    if bev: m = o.modifiers.new('b', 'BEVEL'); m.width = bev; m.segments = bseg; m.limit_method = 'ANGLE'; m.angle_limit = .6
    if sub: m = o.modifiers.new('u', 'SUBSURF'); m.levels = m.render_levels = sub
    return o


def grid(f, nu, nv, mat=None, close=False, **k):
    """f(u, v) → 点。u、v 都是 0…1"""
    V = []; uv = []; F = []; a = nu + 1; b = nv + 1
    for j in range(b):
        for i in range(a): u, v = i / nu, j / nv; V.append(f(u, v)); uv.append((u, v))
    for j in range(nv):
        for i in range(nu): p = j * a + i; F.append((p, p + 1, p + 1 + a, p + a))
    return obj('grid', V, F, mat, uv, **k)


def lathe(P, mat=None, seg=72, wob=None, **k):
    """P：[(半径, 高)] 从上到下或从下到上，绕 y 轴转一圈"""
    P = np.asarray(P, float); n = len(P)
    def f(u, v):
        t = v * (n - 1); i = min(int(t), n - 2); q = t - i; r, y = P[i] * (1 - q) + P[i + 1] * q; a = u * TAU
        if wob: r *= wob(a, y)
        return (r * sin(a), y, r * cos(a))
    return grid(f, seg, (n - 1) * k.pop('fine', 1), mat, **k)


def smooth_path(P, n=60, closed=False):
    """过这些点的光滑曲线"""
    P = np.asarray(P, float); m = len(P); out = []; seg = m if closed else m - 1
    for i in range(n + (0 if closed else 1)):
        t = i / n * seg; k = min(int(t), seg - 1); t -= k; g = (lambda j: P[j % m]) if closed else (lambda j: P[max(0, min(m - 1, j))]); a, b, c, d = g(k - 1), g(k), g(k + 1), g(k + 2); out.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(out)


def tube(P, r, mat=None, seg=16, twist=0, flat=1.0, lobes=0, **k):
    """沿一条线扫出管子。r 可以是函数 r(t)；lobes 绳子的股数"""
    P = np.asarray(P, float); n = len(P); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-9; N = np.zeros_like(P); u = np.array([0, 0, 1.0]); u = u if abs(T[0] @ u) < .9 else np.array([0, 1.0, 0])
    for i in range(n): u = u - T[i] * (T[i] @ u); u /= np.linalg.norm(u) + 1e-9; N[i] = u
    B = np.cross(T, N); R = r if callable(r) else (lambda t: r)
    def f(a, v):
        i = min(n - 1, int(round(v * (n - 1)))); w = a * TAU + twist * v * TAU; q = R(v) * (1 + (.13 * cos(a * TAU * lobes) if lobes else 0)); return tuple(P[i] + (N[i] * cos(w) * flat + B[i] * sin(w)) * q)
    return grid(f, seg, n - 1, mat, **k)


def ribbon(P, w, mat=None, n=None, tw=None, **k):
    """沿线的带子。w(t) 半宽；n(t) 带面的法线方向；tw 边缘起伏"""
    P = np.asarray(P, float); m = len(P); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-9; W = w if callable(w) else (lambda t: w); nf = n if callable(n) else (lambda t: n or (0, 0, 1))
    def f(u, v):
        i = min(m - 1, int(round(u * (m - 1)))); N = np.array(nf(u), float); S = np.cross(N, T[i]); S /= np.linalg.norm(S) + 1e-9; return tuple(P[i] + S * (v * 2 - 1) * W(u) + N * (tw(u, v) if tw else 0))
    return grid(f, m - 1, k.pop('nv', 8), mat, **k)


def plate(P, d=.08, mat=None, bev=.02, holes=(), bseg=3, res=None, **k):
    """平面轮廓拉出厚度，边缘倒角。P：[(x, y)]，holes 是挖掉的轮廓"""
    c = bpy.data.curves.new('p', 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'; c.extrude = max(.001, d / 2 - bev); c.bevel_depth = bev; c.bevel_resolution = bseg
    for Q in [P, *holes]:
        s = c.splines.new('POLY'); s.points.add(len(Q) - 1); s.use_cyclic_u = True
        for q, (x, y) in zip(s.points, Q): q.co = (x, y, 0, 1)
    o = bpy.data.objects.new('p', c); bpy.context.collection.objects.link(o); bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); q = bpy.data.objects.new('plate', me); bpy.context.collection.objects.link(q)
    if mat: me.materials.clear(); me.materials.append(mat)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    if k.get('smooth', True):
        for f in me.polygons: f.use_smooth = True
        try: me.set_sharp_from_angle(angle=.7)
        except Exception: pass
    return q


def blob(B, mat=None, res=.045, thr=.6, sub=1):
    """元球：[(x, y, z, r)]，融成一团，适合水、墨、泥"""
    m = bpy.data.metaballs.new('b'); m.resolution = m.render_resolution = res; m.threshold = thr; o = bpy.data.objects.new('b', m); bpy.context.collection.objects.link(o)
    for x, y, z, r in B: e = m.elements.new(); e.co = (x, y, z); e.radius = r * 1.55; e.stiffness = 2
    bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); q = bpy.data.objects.new('blob', me); bpy.context.collection.objects.link(q); me.materials.clear()
    if mat: me.materials.append(mat)
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    if sub: s = q.modifiers.new('u', 'SUBSURF'); s.levels = s.render_levels = sub
    return q


def ball(r=1, p=(0, 0, 0), mat=None, sub=5, squash=(1, 1, 1), rough=0, freq=2, seed=0):
    """球，rough 让表面起伏成石头、泥团"""
    from mathutils import noise as N
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
    for v in bm.verts:
        if rough: q = v.co * freq + Vector((seed * 7.3, seed * 3.1, seed)); v.co *= 1 + rough * (N.fractal(q, 1, 2, 4) + .5 * abs(N.noise(q * .6)))
        v.co = Vector((v.co.x * squash[0], v.co.y * squash[1], v.co.z * squash[2])) * r
    me = bpy.data.meshes.new('ball'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('ball', me); bpy.context.collection.objects.link(o); o.location = p; me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    if mat: me.materials.append(mat)
    return o


def shard(r, p, mat, seed=0, flat=.35, n=5):
    """一块碎片：不规则多边形，薄，棱角分明"""
    g = random.Random(seed); P = [(cos(i / n * TAU + g.uniform(-.4, .4)) * r * g.uniform(.6, 1.1), sin(i / n * TAU + g.uniform(-.4, .4)) * r * g.uniform(.6, 1.1)) for i in range(n)]; o = plate(P, r * flat, mat, r * .06); o.location = p; o.rotation_euler = [g.uniform(0, TAU) for _ in range(3)]; return o


def join(*L):
    """归到一个空物体下面，一起转、一起挪"""
    e = bpy.data.objects.new('g', None); bpy.context.collection.objects.link(e)
    for o in L:
        for q in (o if isinstance(o, (list, tuple)) else [o]): q.parent = e
    return e


def put(o, p=None, r=None, s=None):
    if p is not None: o.location = p
    if r is not None: o.rotation_euler = r
    if s is not None: o.scale = (s, s, s) if isinstance(s, (int, float)) else s
    return o


def swoosh(P, w, c, c2, s=5, n=None, **k):
    """一道动势：P 从尾到头，头上收成圆尖"""
    w = (lambda f: lambda t: f(t) * (1 - min(1, t) ** 9) ** .55 + .002)(w if callable(w) else (lambda t, q=w: q))
    kw = {q: k.pop(q) for q in ('streak', 'soft', 'occ', 'tail') if q in k}; o = ribbon(smooth_path(P, 80) if len(P) < 40 else P, w, swoosh_mat(c, c2, s, **kw), n, nv=6, **k); o.visible_shadow = False; return o


def arc(r, a0, a1, z=0, c=(0, 0), sy=1.0, n=70, r1=None):
    """圆弧上的点，角度从 +x 逆时针"""
    r1 = r if r1 is None else r1; return [(c[0] + (r + (r1 - r) * i / n) * cos(a0 + (a1 - a0) * i / n), c[1] + sy * (r + (r1 - r) * i / n) * sin(a0 + (a1 - a0) * i / n), z(i / n) if callable(z) else z) for i in range(n + 1)]


SPARK = []
def sparks(n, c, p=(0, 0, .3), spread=1.0, seed=1, s=(.006, .016), long=3.4, st=3.2, r0=.25, bias=None, z=0):
    """火星：不进三维场景，最后直接画在图上。从 p 往外飞，近处亮、远处细"""
    g = random.Random(seed); c = [c] if isinstance(c, str) else c
    for i in range(n): a = g.uniform(0, TAU) if bias is None else g.gauss(bias[0], bias[1]); d = r0 + (spread - r0) * g.random() ** .8; q = g.uniform(*s) * (1.3 - .7 * d / spread); SPARK.append((p[0] + cos(a) * d, p[1] + sin(a) * d, a + g.uniform(-.12, .12), q * long * g.uniform(.7, 1.7), q, c[i % len(c)], st * g.uniform(.6, 1.2)))


def bits(n, mat, p=(0, 0, 0), spread=1.0, r=(.03, .09), seed=2, r0=.35, bias=None, z=.4, flat=.35, k=5):
    g = random.Random(seed); mats = mat if isinstance(mat, list) else [mat]
    for i in range(n): a = g.uniform(0, TAU) if bias is None else g.gauss(*bias); d = r0 + (spread - r0) * g.random(); shard(g.uniform(*r) * (1.2 - .5 * d / spread), (p[0] + cos(a) * d, p[1] + sin(a) * d, p[2] + g.uniform(-z, z)), mats[i % len(mats)], seed * 91 + i, flat, k)


# —————————————————— 灯光、镜头、渲染 ——————————————————
def light(p, c='#ffffff', e=40, size=1.0, at=(0, 0, 0)):
    d = bpy.data.lights.new('l', 'AREA'); d.energy = e; d.size = size; d.color = hexc(c); o = bpy.data.objects.new('l', d); bpy.context.collection.objects.link(o); o.location = p; o.rotation_euler = (Vector(at) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); return o


def lamp(p, c, e=10, r=.1):
    d = bpy.data.lights.new('p', 'POINT'); d.energy = e; d.shadow_soft_size = r; d.color = hexc(c); o = bpy.data.objects.new('p', d); bpy.context.collection.objects.link(o); o.location = p; return o


def studio(key='#fff0dc', rim='#80b8ff', fill='#5060a0', k=1.0, rk=1.0, amb=.22):
    """三点布光：左上暖主光，右后冷轮廓光，下方一点补光"""
    light((-2.6, 3.2, 3.6), key, 210 * k, 1.6); light((3.0, 1.4, -2.2), rim, 330 * rk, 1.4); light((-3.0, -.6, -2.0), rim, 130 * rk, 1.2); light((1.0, -3.4, 2.4), fill, 46 * k, 3)
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; t = w.node_tree; t.nodes.clear(); o = t.nodes.new('ShaderNodeOutputWorld'); b = t.nodes.new('ShaderNodeBackground'); tc = t.nodes.new('ShaderNodeTexCoord'); sx = t.nodes.new('ShaderNodeSeparateXYZ'); r = t.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color = hexc(fill, 1); r.color_ramp.elements[1].color = hexc(key, 1); r.color_ramp.elements[0].position = .25; r.color_ramp.elements[1].position = .95
    t.links.new(tc.outputs['Generated'], sx.inputs[0]); m = t.nodes.new('ShaderNodeMath'); m.operation = 'MULTIPLY_ADD'; m.inputs[1].default_value = .5; m.inputs[2].default_value = .5; t.links.new(sx.outputs[1], m.inputs[0]); t.links.new(m.outputs[0], r.inputs[0]); t.links.new(r.outputs[0], b.inputs[0]); b.inputs[1].default_value = amb; t.links.new(b.outputs[0], o.inputs[0])


def shoot(path, size=384, spp=48, fov=.62, dof=None):
    """渲染成线性的半透明图，返回 [高, 宽, 4]，颜色已经乘过透明度"""
    s = bpy.context.scene; c = bpy.data.cameras.new('c'); c.angle = fov; o = bpy.data.objects.new('c', c); bpy.context.collection.objects.link(o); d = 1 / math.tan(fov / 2); o.location = (0, 0, d); s.camera = o; c.clip_start = .1
    if dof is not None: c.dof.use_dof = True; c.dof.focus_distance = d - dof; c.dof.aperture_fstop = .35
    s.render.engine = 'CYCLES'; y = s.cycles; y.device = 'CPU'; y.samples = spp; y.use_adaptive_sampling = True; y.adaptive_threshold = .03; y.use_denoising = True; y.denoiser = 'OPENIMAGEDENOISE'; y.max_bounces = 6; y.transparent_max_bounces = 24; y.caustics_reflective = y.caustics_refractive = False; y.sample_clamp_indirect = 6; s.render.film_transparent = True; s.render.resolution_x = s.render.resolution_y = size; s.render.resolution_percentage = 100
    s.view_settings.view_transform = 'Raw'; s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_depth = '16'; s.render.image_settings.color_mode = 'RGBA'; s.render.filepath = path; bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(path); a = np.empty(size * size * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im); return a.reshape(size, size, 4)[::-1].copy()


def clear():
    SPARK.clear()
    bpy.ops.wm.read_factory_settings(use_empty=True)
