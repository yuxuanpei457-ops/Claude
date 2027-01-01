"""部件：高模网格 + 参数坐标 + 画法。每个部件先出高模，再减面成游戏用的低模，两者共用同一套参数坐标，所以贴图不用投射。"""
import math, numpy as np, bpy
from mathutils.bvhtree import BVHTree
from scipy.spatial import cKDTree
from scipy.interpolate import PchipInterpolator
import scene as S
from human import nrm, ss, rot

TAU = 2 * math.pi


class Part:
    def __init__(self, name, V, F, uv, size=(1, 1), paint=None, tris=600, dens=1.0, cls=0, W=None, hard=False, lo=None, keep=False, attrs=None, two=True, col=None):
        """uv：逐角参数坐标 (面数, k, 2)，size：参数 1 对应的米数；cls 0 布 1 皮肤 2 头发 3 金属 4 发光/宝石；W：{骨头: 逐点权重}"""
        self.name = name; self.V = np.asarray(V, float); self.F = np.asarray(F, np.int64); self.uv = np.asarray(uv, float); self.size = size; self.paint = paint; self.tris = tris; self.dens = dens; self.cls = cls; self.W = W or {}; self.hard = hard; self.lo = lo; self.keep = keep; self.attrs = attrs or {}; self.two = two; self.col = col; self.ao = None; self.mir = None; self.sel = None; self.zkey = None

    def tri(self, sel=False):
        F, uv = self.F, self.uv
        if sel and self.sel is not None: F, uv = F[self.sel[0]], uv[self.sel[0]]
        if F.shape[1] == 3: return F, uv
        a = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); b = np.concatenate([uv[:, [0, 1, 2]], uv[:, [0, 2, 3]]]); k = np.concatenate([np.ones(len(F), bool), F[:, 2] != F[:, 3]]); return a[k], b[k]

    def normals(self): return normals(self.V, self.F)
    def rigid(self, bone): self.W = {bone: np.ones(len(self.V))}; return self
    def obj(self, mat=None): return S.mesh(self.name, self.V, self.F if self.F.shape[1] == 3 or (self.F[:, 2] != self.F[:, 3]).all() else [tuple(dict.fromkeys(f)) for f in self.F.tolist()], mat=mat)
    def move(self, f): self.V = f(self.V); return self


def normals(V, F):
    n = np.zeros_like(V); a = V[F[:, 0]]; b = V[F[:, 1]]; c = V[F[:, 2]]; fn = np.cross(b - a, c - a)
    if F.shape[1] == 4: fn = fn + np.cross(c - a, V[F[:, 3]] - a)
    for i in range(F.shape[1]): np.add.at(n, F[:, i], fn)
    return n / (np.linalg.norm(n, axis=1)[:, None] + 1e-12)


def grid(fn, nu, nv, closed=False, cap=False, flip=False):
    """fn(u, v) -> N×3，返回顶点、四边形、逐角参数坐标。closed：u 方向首尾相接"""
    cu = nu if closed else nu + 1; u, v = np.meshgrid(np.arange(cu) / nu, np.arange(nv + 1) / nv); V = np.asarray(fn(u.ravel(), v.ravel()), float); i, j = np.meshgrid(np.arange(nu), np.arange(nv)); i, j = i.ravel(), j.ravel(); i1 = (i + 1) % cu if closed else i + 1
    F = np.stack([j * cu + i, j * cu + i1, (j + 1) * cu + i1, (j + 1) * cu + i], 1); uv = np.stack([np.stack([i / nu, j / nv], 1), np.stack([(i + 1) / nu, j / nv], 1), np.stack([(i + 1) / nu, (j + 1) / nv], 1), np.stack([i / nu, (j + 1) / nv], 1)], 1)
    if flip: F = F[:, ::-1]; uv = uv[:, ::-1]
    return V, F, uv


def curve(P, n=None, close=False):
    """过点的平滑曲线；返回 f(t) 向量函数"""
    P = np.asarray(P, float)
    if close: P = np.concatenate([P[-3:], P, P[:4]])
    L = np.concatenate([[0], np.cumsum(np.maximum(np.linalg.norm(np.diff(P, axis=0), axis=1), 1e-6) ** 0.5)]); from scipy.interpolate import CubicSpline
    cs = CubicSpline(L, P)
    if close: a, b = L[3], L[-4]
    else: a, b = L[0], L[-1]
    f = lambda t: cs(a + (b - a) * np.asarray(t, float))
    return f if n is None else f(np.linspace(0, 1, n))


def resample(P, n, close=False):
    P = np.asarray(P, float); Q = np.concatenate([P, P[:1]]) if close else P; L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]); t = np.linspace(0, L[-1], n + 1)[:-1] if close else np.linspace(0, L[-1], n); return np.stack([np.interp(t, L, Q[:, i]) for i in range(Q.shape[1])], 1)


def frames(P, up=None, close=False):
    """沿曲线的平行移动标架：切向 T，侧向 X，法向 N"""
    n = len(P); T = np.gradient(P, axis=0) if not close else (np.roll(P, -1, 0) - np.roll(P, 1, 0)); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-12; N = np.zeros_like(P)
    if up is not None:
        U = np.broadcast_to(np.asarray(up, float), P.shape); N = U - T * (U * T).sum(1)[:, None]; N /= np.linalg.norm(N, axis=1)[:, None] + 1e-12
    else:
        a = np.array([0, 1., 0]) if abs(T[0][1]) < 0.9 else np.array([1., 0, 0]); N[0] = nrm(a - T[0] * np.dot(a, T[0]))
        for i in range(1, n):
            v = N[i - 1] - T[i] * np.dot(N[i - 1], T[i]); N[i] = nrm(v)
    return T, np.cross(T, N), N


def tube(P, r, k=10, up=None, close=False, flat=1.0, prof=None, twist=0.0, cap=True, shape=None):
    """沿曲线扫出管子。r：标量、逐点或 (t)->半径；flat：法向压扁；shape：截面 M×2（x 侧向，y 法向）"""
    P = np.asarray(P, float); n = len(P); T, X, N = frames(P, up, close); t = np.linspace(0, 1, n); R = r(t) if callable(r) else np.broadcast_to(np.asarray(r, float), (n,)); sh = shape if shape is not None else np.stack([np.cos(np.arange(k) / k * TAU), np.sin(np.arange(k) / k * TAU) * flat], 1); k = len(sh); V = np.zeros((n, k, 3))
    for i in range(n):
        a = twist * t[i]; c, s = math.cos(a), math.sin(a); q = sh * R[i]; V[i] = P[i] + X[i] * (q[:, :1] * c - q[:, 1:] * s) + N[i] * (q[:, :1] * s + q[:, 1:] * c)
    m = n if close else n - 1; i, j = np.meshgrid(np.arange(k), np.arange(m)); i, j = i.ravel(), j.ravel(); i1 = (i + 1) % k; j1 = (j + 1) % n; F = np.stack([j * k + i, j1 * k + i, j1 * k + i1, j * k + i1], 1)
    uv = np.stack([np.stack([i / k, j / m], 1), np.stack([i / k, (j + 1) / m], 1), np.stack([(i + 1) / k, (j + 1) / m], 1), np.stack([(i + 1) / k, j / m], 1)], 1); V = V.reshape(-1, 3)
    if cap and not close:
        for e, o in ((0, 0), (n - 1, 1)):
            b = len(V); V = np.concatenate([V, P[e][None]]); a = np.arange(k); a1 = (a + 1) % k; q = np.stack([e * k + a, e * k + a1, np.full(k, b), np.full(k, b)], 1); w = np.stack([np.stack([a / k, np.full(k, o * 1.0)], 1), np.stack([(a + 1) / k, np.full(k, o * 1.0)], 1), np.stack([(a + .5) / k, np.full(k, o * 1.0)], 1), np.stack([(a + .5) / k, np.full(k, o * 1.0)], 1)], 1)
            if e: q = q[:, [1, 0, 2, 3]]; w = w[:, [1, 0, 2, 3]]
            F = np.concatenate([F, q]); uv = np.concatenate([uv, w])
    return V, F, uv


def lathe(prof, n=24, sq=None, cap=True):
    """旋转体：prof 为 (半径, 高度) 列表，绕 y 轴"""
    p = np.asarray(prof, float); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]); L /= L[-1]; m = len(p) - 1; a = np.arange(n) / n * TAU; V = np.concatenate([np.stack([np.sin(a) * r, np.full(n, y), np.cos(a) * r], 1) for r, y in p]); i, j = np.meshgrid(np.arange(n), np.arange(m)); i, j = i.ravel(), j.ravel(); i1 = (i + 1) % n
    F = np.stack([j * n + i, j * n + i1, (j + 1) * n + i1, (j + 1) * n + i], 1); uv = np.stack([np.stack([i / n, L[j]], 1), np.stack([(i + 1) / n, L[j]], 1), np.stack([(i + 1) / n, L[j + 1]], 1), np.stack([i / n, L[j + 1]], 1)], 1)
    c = V[F].mean(1); fn = np.cross(V[F[:, 2]] - V[F[:, 0]], V[F[:, 3]] - V[F[:, 1]]); rr = np.hypot(c[:, 0], c[:, 2]); q = rr > 0.75 * rr.max()  # 外侧朝外
    if (fn[q, 0] * c[q, 0] + fn[q, 2] * c[q, 2]).sum() < 0: F, uv = F[:, ::-1], uv[:, ::-1]
    return V, F, uv


def merge(parts):
    """把同一参数空间的几块并成一块（参数坐标各占一条）"""
    Vs, Fs, Us = [], [], []; b = 0; n = len(parts)
    for i, (V, F, uv) in enumerate(parts):
        if F.shape[1] == 3: F = np.concatenate([F, F[:, 2:]], 1); uv = np.concatenate([uv, uv[:, 2:]], 1)
        Vs.append(V); Fs.append(F + b); u = uv.copy(); u[..., 0] = (u[..., 0] * 0.96 + 0.02 + i) / n; Us.append(u); b += len(V)
    return np.concatenate(Vs), np.concatenate(Fs), np.concatenate(Us)


def length(P): return float(np.linalg.norm(np.diff(np.asarray(P), axis=0), axis=1).sum())


class Surf:
    """可以做射线和最近点查询的表面"""
    def __init__(self, V, F): self.V = np.asarray(V, float); self.F = F; self.t = BVHTree.FromPolygons([tuple(p) for p in self.V], [tuple(dict.fromkeys(f)) for f in np.asarray(F).tolist()]); self.N = normals(self.V, np.asarray(F)); self.k = cKDTree(self.V)
    def ray(self, o, d, far=5.0):
        r = self.t.ray_cast(tuple(o), tuple(d), far); return None if r[0] is None else np.array(r[0])
    def out(self, o, d, r=2.0):
        """从外面往里打，取最外层"""
        o = np.asarray(o, float); d = np.asarray(d, float); h = self.t.ray_cast(tuple(o + d * r), tuple(-d), r * 1.0); return None if h[0] is None else np.array(h[0])
    def near(self, p): r = self.t.find_nearest(tuple(p)); return np.array(r[0]), np.array(r[1])
    def smoothN(self, P, k=8): d, i = self.k.query(P, k=k); w = 1 / (d + 1e-4); n = (self.N[i] * w[..., None]).sum(1); return n / (np.linalg.norm(n, axis=1)[:, None] + 1e-9)
    def push(self, P, off):
        """把点推到表面外至少 off 处"""
        P = P.copy(); off = np.broadcast_to(off, (len(P),)); n = self.smoothN(P)
        for i, p in enumerate(P):
            q, m = self.near(p); m = n[i]; d = float(np.dot(p - q, m))
            if d < off[i]: P[i] = p + m * (off[i] - d)
        return P


def smooth(V, F, it=5, k=0.5, fix=None, pin_border=True):
    E = np.concatenate([F[:, [i, (i + 1) % F.shape[1]]] for i in range(F.shape[1])]); E = E[E[:, 0] != E[:, 1]]; s = np.sort(E, 1); q, c = np.unique(s, axis=0, return_counts=True); n = np.zeros(len(V)); np.add.at(n, q[:, 0], 1); np.add.at(n, q[:, 1], 1); lock = np.zeros(len(V), bool)
    if pin_border: b = q[c == 1]; lock[b.ravel()] = True
    if fix is not None: lock |= fix
    V = V.copy()
    for _ in range(it):
        a = np.zeros_like(V); np.add.at(a, q[:, 0], V[q[:, 1]]); np.add.at(a, q[:, 1], V[q[:, 0]]); a /= np.maximum(n, 1)[:, None]; V = np.where(lock[:, None], V, V + (a - V) * k)
    return V


def border(F):
    """边界环，按顺序排好的顶点列表"""
    k = F.shape[1]; E = np.concatenate([F[:, [i, (i + 1) % k]] for i in range(k)]); E = E[E[:, 0] != E[:, 1]]; s = np.sort(E, 1); q, ix, c = np.unique(s, axis=0, return_index=True, return_counts=True); nx = {int(E[i, 0]): int(E[i, 1]) for i in ix[c == 1]}; loops = []
    while nx:
        a = next(iter(nx)); L = [a]; b = nx.pop(a)
        while b != a and b in nx: L.append(b); b = nx.pop(b)
        loops.append(L)
    return sorted(loops, key=len, reverse=True)


def subdiv(V, F, uv, n=1, sm=True, W=None):
    """细分（Catmull-Clark 或简单细分），走 Blender 修改器，参数坐标跟着走"""
    ob = S.mesh('_s', V, F); l = ob.data.uv_layers.new(name='UVMap'); l.data.foreach_set('uv', uv.reshape(-1).astype(np.float32)); m = ob.modifiers.new('s', 'SUBSURF'); m.levels = n; m.subdivision_type = 'CATMULL_CLARK' if sm else 'SIMPLE'; m.uv_smooth = 'NONE'; m.boundary_smooth = 'PRESERVE_CORNERS'; r = read(ob); bpy.data.objects.remove(ob); return r


def read(ob):
    dg = bpy.context.evaluated_depsgraph_get(); dg.update(); e = ob.evaluated_get(dg); me = e.to_mesh(); n = len(me.vertices); V = np.empty(n * 3, np.float32); me.vertices.foreach_get('co', V); k = len(me.polygons); tot = np.empty(k, np.int32); me.polygons.foreach_get('loop_total', tot); L = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', L); U = np.zeros(len(me.loops) * 2, np.float32)
    if me.uv_layers: me.uv_layers[0].data.foreach_get('uv', U)
    U = U.reshape(-1, 2); st = np.concatenate([[0], np.cumsum(tot)[:-1]]); F = np.empty((k, 4), np.int64); uv = np.empty((k, 4, 2))
    for i in range(4): j = np.minimum(i, tot - 1); F[:, i] = L[st + j]; uv[:, i] = U[st + j]
    e.to_mesh_clear(); V = V.reshape(-1, 3).astype(float)
    if (tot == 3).all(): F, uv = F[:, :3], uv[:, :3]
    return V, F, uv


def decimate(V, F, uv, tris, keep_border=True, wt=None):
    """减面，保留参数坐标。wt：逐点权重，越大越保留"""
    T = F if F.shape[1] == 3 else np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); U = uv if F.shape[1] == 3 else np.concatenate([uv[:, [0, 1, 2]], uv[:, [0, 2, 3]]]); g = (T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2]); T, U = T[g], U[g]
    if len(T) <= tris: return V, T, U
    ob = S.mesh('_d', V, T); l = ob.data.uv_layers.new(name='UVMap')
    if len(ob.data.loops) != len(T) * 3: raise RuntimeError('mesh changed by validate: %d %d' % (len(ob.data.loops), len(T) * 3))
    l.data.foreach_set('uv', U.reshape(-1).astype(np.float32)); m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = tris / len(T)
    if wt is not None: vg = ob.vertex_groups.new(name='w'); [vg.add([i], float(x), 'REPLACE') for i, x in enumerate(wt)]; m.vertex_group = 'w'; m.vertex_group_factor = 1.0; m.invert_vertex_group = True
    r = read(ob); bpy.data.objects.remove(ob); return r


def cloth(V, F, pins, colliders=(), frames=50, mass=0.25, stiff=8.0, bend=0.6, damp=6.0, air=1.2, wind=None, quality=7, thick=0.004, selfc=False, shrink=0.0, pressure=0.0, grav=1.0, goal=None, sew=None, friction=6.0, tick=None):
    """布料解算。pins：逐点固定权重 0..1；wind：(向量, 强度)；shrink>0 收紧 <0 放松（放松会出褶）"""
    import hashlib, os
    h = hashlib.md5(repr((frames, mass, stiff, bend, damp, air, wind, quality, thick, selfc, shrink, pressure, grav, friction)).encode()); [h.update(np.round(np.asarray(a, np.float64), 5).tobytes()) for a in (V, pins)]; h.update(np.asarray(F).tobytes()); [h.update(np.round(S.verts(o), 4).tobytes()) for o in colliders]; cf = '/tmp/at/cache/' + h.hexdigest() + '.npy'
    if os.path.exists(cf): return np.load(cf)
    sc = bpy.context.scene; ob = S.mesh('_c', V, F); vg = ob.vertex_groups.new(name='pin')
    for i in np.nonzero(np.asarray(pins) > 0)[0]: vg.add([int(i)], float(pins[i]), 'REPLACE')
    md = ob.modifiers.new('cloth', 'CLOTH'); s = md.settings; s.quality = quality; s.mass = mass; s.tension_stiffness = stiff; s.compression_stiffness = stiff; s.shear_stiffness = stiff * 0.5; s.bending_stiffness = bend; s.tension_damping = damp; s.compression_damping = damp; s.shear_damping = damp; s.air_damping = air; s.vertex_group_mass = 'pin'; s.pin_stiffness = 1.0; s.shrink_min = shrink; s.shrink_max = shrink; s.effector_weights.gravity = grav
    if pressure: s.use_pressure = True; s.uniform_pressure_force = pressure
    c = md.collision_settings; c.use_collision = len(colliders) > 0; c.distance_min = thick; c.collision_quality = 3; c.use_self_collision = selfc; c.self_distance_min = thick; c.friction = friction
    for o in colliders:
        if not any(m.type == 'COLLISION' for m in o.modifiers): o.modifiers.new('col', 'COLLISION')
        o.collision.thickness_outer = thick; o.collision.thickness_inner = 0.02; o.collision.cloth_friction = friction
    ws = []
    if wind is not None:
        from mathutils import Vector
        for d, p, tb in (wind if isinstance(wind, list) else [wind]):
            e = bpy.data.objects.new('wind', None); sc.collection.objects.link(e); e.rotation_mode = 'QUATERNION'; e.rotation_quaternion = Vector(d).to_track_quat('Z', 'Y')
            with bpy.context.temp_override(object=e, active_object=e, selected_objects=[e]): bpy.ops.object.forcefield_toggle()
            e.field.type = 'WIND'; e.field.strength = p; e.field.noise = tb; e.field.flow = 0.3; ws.append(e)
    md.point_cache.frame_start = 1; md.point_cache.frame_end = frames; sc.frame_start = 1; sc.frame_end = frames
    for f in range(1, frames + 1): sc.frame_set(f)
    R = S.verts(ob, True); bpy.data.objects.remove(ob)
    for e in ws: bpy.data.objects.remove(e)
    for o in colliders:
        for m in [m for m in o.modifiers if m.type == 'COLLISION']: o.modifiers.remove(m)
    sc.frame_set(1); os.makedirs('/tmp/at/cache', exist_ok=True); np.save(cf, R); return R


def nearest_w(src, W, P, k=6, p=2.0):
    """按最近的 k 个点插值权重"""
    d, i = cKDTree(src).query(P, k=k); w = 1 / np.maximum(d, 1e-5) ** p; w /= w.sum(1)[:, None]; return (W[i] * w[..., None]).sum(1)
