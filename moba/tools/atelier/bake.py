"""把部件装配成一个角色：减面、排贴图、算遮蔽、画贴图、导出二进制和预览。"""
import json, math, os, struct, time, numpy as np, bpy
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.ndimage import distance_transform_edt, gaussian_filter
from scipy.spatial import cKDTree
import scene as S, kit as K
from raster import raster
from paint import G, hx
from human import PARENT


def tris_of(F, uv):
    if F.shape[1] == 3: T, U = F, uv
    else: T = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); U = np.concatenate([uv[:, [0, 1, 2]], uv[:, [0, 2, 3]]])
    g = (T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2]); return T[g], U[g]


def islands(T, U):
    """按 (顶点, 参数坐标) 连通性分岛"""
    key = np.concatenate([T.reshape(-1, 1).astype(np.float64), np.round(U.reshape(-1, 2) * 2e4)], 1); _, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.reshape(-1, 3); n = inv.max() + 1; r = np.concatenate([inv[:, 0], inv[:, 1]]); c = np.concatenate([inv[:, 1], inv[:, 2]]); k, lab = connected_components(coo_matrix((np.ones(len(r)), (r, c)), (n, n)), False); return k, lab[inv[:, 0]]


def pack(sizes, W, pad, fix=None):
    """天际线装箱，可旋转（fix 里标了的不转）。sizes 像素；放得下返回位置"""
    order = sorted(range(len(sizes)), key=lambda i: -max(sizes[i])); sky = [(0, 0, W)]; out = [None] * len(sizes)
    for i in order:
        best = None
        for rot in ((0,) if fix and fix[i] else (0, 1)):
            w, h = sizes[i] if not rot else sizes[i][::-1]; w, h = int(math.ceil(w)) + pad * 2, int(math.ceil(h)) + pad * 2
            for a in range(len(sky)):
                x = sky[a][0]
                if x + w > W: continue
                y = 0; b = a; rem = w; waste = 0
                while rem > 0 and b < len(sky): y = max(y, sky[b][1]); rem -= sky[b][2]; b += 1
                if y + h > W: continue
                rem = w
                for c in range(a, b): s = min(rem, sky[c][2]); waste += (y - sky[c][1]) * s; rem -= s
                k = (y + h + waste / W * 0.6, y, x, rot, w, h)
                if best is None or k < best: best = k
        if best is None: return None
        _, y, x, rot, w, h = best; out[i] = (x + pad, y + pad, rot); ns = []
        for sx, sy, sw in sky:
            if sx + sw <= x or sx >= x + w: ns.append((sx, sy, sw)); continue
            if sx < x: ns.append((sx, sy, x - sx))
            if sx + sw > x + w: ns.append((x + w, sy, sx + sw - x - w))
        ns.append((x, y + h, w)); ns.sort(); sky = []
        for s in ns:
            if sky and sky[-1][1] == s[1] and sky[-1][0] + sky[-1][2] == s[0]: sky[-1] = (sky[-1][0], s[1], sky[-1][2] + s[2])
            else: sky.append(s)
    return out


def spin(p, i, V, n=False):
    """绕中轴重复的第 i 份"""
    k, cx, cz = p.sym; a = i / k * 2 * math.pi; c, s = math.cos(a), math.sin(a); q = np.asarray(V, float) - (0 if n else np.array([cx, 0, cz])); return q @ np.array([[c, 0, -s], [0, 1, 0], [s, 0, c]]) + (0 if n else np.array([cx, 0, cz]))


def flipx(p, V):
    """左右镜像，以这件东西自己的中线为准"""
    return np.asarray(V, float) * [-1, 1, 1] + [2 * (p.sym[1] if getattr(p, 'sym', None) else 0.0), 0, 0]


def swap(b, bi):
    """左右骨头名字互换；没有成对的就不变"""
    a, bar, c = b.partition('|'); q = a[:-1] + ('R' if a[-1] == 'L' else 'L') + bar + c if a[-1] in 'LR' else b; return q if q in bi else b


def turned(lo):
    """低模的面翻过来；lo 可能是现成的网格，也可能是按面数生成的函数"""
    if lo is None: return None
    f = lambda q: (q[0], np.asarray(q[1])[:, ::-1], np.asarray(q[2])[:, ::-1]); return (lambda t: f(lo(t))) if callable(lo) else f(lo)


def ao_pass(parts, dist=0.22, samples=48, floor=1.0):
    """高模逐顶点环境遮蔽"""
    sc = bpy.context.scene; w = sc.world or bpy.data.worlds.new('w'); sc.world = w; w.light_settings.distance = dist; sc.cycles.samples = samples; sc.cycles.use_denoising = False; obs = []; extra = []
    m = S.simple('ao', (0.8, 0.8, 0.8))
    for p in parts:
        o = p.obj(m); a = o.data.color_attributes.new('AO', 'FLOAT_COLOR', 'POINT'); o.data.color_attributes.active_color = a; obs.append(o)
        if p.mir: q = S.mesh(p.name + '_m', flipx(p, p.V), p.F[:, ::-1]); obs.append(q)
        if getattr(p, 'sym', None) and p.sym[0] > 1: mk = [S.mesh(p.name + '_s%d' % i, spin(p, i, p.V), p.F) for i in range(1, p.sym[0])]; extra += mk
    fl = S.mesh('floor', np.array([[-2, 0, -2], [-2, 0, 2], [2, 0, 2], [2, 0, -2]]) * [floor, 1, floor], np.array([[0, 1, 2, 3]]))
    for p in parts:
        o = bpy.data.objects[p.name] if p.name in bpy.data.objects else None
    i = 0
    for p in parts:
        o = obs[i]; i += 2 if p.mir else 1
        for x in bpy.context.selected_objects: x.select_set(False)
        o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type='AO', target='VERTEX_COLORS'); c = np.empty(len(o.data.vertices) * 4, np.float32); o.data.color_attributes['AO'].data.foreach_get('color', c); p.ao = c.reshape(-1, 4)[:, 0].astype(np.float32)
        if p.ao.mean() < 0.06 and not getattr(p, 'noflip', False):
            o.data.flip_normals(); bpy.ops.object.bake(type='AO', target='VERTEX_COLORS'); c2 = c.copy(); o.data.color_attributes['AO'].data.foreach_get('color', c2); a2 = c2.reshape(-1, 4)[:, 0]
            if a2.mean() > p.ao.mean() * 2.5: print('flip', p.name, round(float(p.ao.mean()), 3), round(float(a2.mean()), 3)); p.ao = a2.astype(np.float32).copy(); p.F = p.F[:, ::-1]; p.uv = p.uv[:, ::-1]; p.lo = turned(p.lo)
    for o in obs + extra + [fl]: bpy.data.objects.remove(o)


def lownormals(V, T, hard):
    n = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); fn = n / (np.linalg.norm(n, axis=1)[:, None] + 1e-12); vn = np.zeros_like(V)
    for i in range(3):
        a = V[T[:, (i + 1) % 3]] - V[T[:, i]]; b = V[T[:, (i + 2) % 3]] - V[T[:, i]]; ang = np.arccos(np.clip((a * b).sum(1) / (np.linalg.norm(a, axis=1) * np.linalg.norm(b, axis=1) + 1e-12), -1, 1)); np.add.at(vn, T[:, i], fn * ang[:, None])
    vn /= np.linalg.norm(vn, axis=1)[:, None] + 1e-12; C = vn[T]
    if hard:
        inc = [[] for _ in range(len(V))]
        for t, (a, b, c) in enumerate(T): inc[a].append(t); inc[b].append(t); inc[c].append(t)
        C = C.copy(); cs = math.cos(math.radians(38))
        for t in range(len(T)):
            for i in range(3):
                L = np.array(inc[T[t, i]]); k = fn[L] @ fn[t] > cs; m = fn[L[k]].sum(0); C[t, i] = m / (np.linalg.norm(m) + 1e-12)
    return C


def radial(p, V, T, N):
    """旋转体：法线的水平分量对准半径方向，扇区接缝处才看不出来"""
    o = np.array([p.sym[1], p.sym[2]]) if getattr(p, 'sym', None) else np.zeros(2); r = V[T][..., [0, 2]] - o; l = np.linalg.norm(r, axis=-1, keepdims=True); c = V[T].mean(1, keepdims=True)[..., [0, 2]] - o; r = np.where(l > 1e-4, r / np.maximum(l, 1e-9), c / (np.linalg.norm(c, axis=-1, keepdims=True) + 1e-9)); h = np.linalg.norm(N[..., [0, 2]], axis=-1, keepdims=True); s = np.sign((N[..., [0, 2]] * r).sum(-1, keepdims=True)); q = N.copy(); q[..., [0, 2]] = r * h * s; return q


def fnrm(V, T): n = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); return n / (np.linalg.norm(n, axis=1)[:, None] + 1e-12)


class Low: pass


def edge_at(V, T, Q):
    """任意点到低模开口边的距离和沿边弧长，滚边因此宽窄一致"""
    bl = K.border(np.asarray(T)); P, L = [], []
    for l in bl:
        p = V[l]; q = np.concatenate([p, p[:1]]); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]); n = max(2, int(s[-1] / 0.0012)); t = np.linspace(0, s[-1], n, endpoint=False); P.append(np.stack([np.interp(t, s, q[:, i]) for i in range(3)], 1)); L.append(t)
    if not P: return None
    d, i = cKDTree(np.concatenate(P)).query(Q); return d, np.concatenate(L)[i]


def build_low(p, tris, isl):
    if p.lo is not None: V, F, uv = p.lo if not callable(p.lo) else p.lo(tris); T, U = tris_of(np.asarray(F), np.asarray(uv)); V = np.asarray(V, float)
    else: V, T, U = K.decimate(p.V, p.F, p.uv, tris)
    n, lab, T0, U0 = isl; L = Low(); L.V, L.T, L.U = V, T, U; L.lsel = None if p.sel is None else np.concatenate([p.sel[1](tris)] * 2) if callable(p.sel[1]) else np.concatenate([p.sel[1]] * 2); L.isl = np.zeros(len(T), int) if n == 1 else np.clip((U[..., 0].mean(1) * p.nvar).astype(int), 0, p.nvar - 1) if p.sel is not None else lab[cKDTree(np.concatenate([U0.mean(1) * np.array(p.size), fnrm(p.V, T0) * 0.06], 1)).query(np.concatenate([U.mean(1) * np.array(p.size), fnrm(V, T) * 0.06], 1))[1]]; L.N = lownormals(V, T, p.hard); L.N = radial(p, V, T, L.N) if getattr(p, 'radial', False) else L.N; d, i = cKDTree(p.V).query(V, k=min(4, len(p.V))); w = 1 / np.maximum(d, 1e-5) ** 2; w /= w.sum(1)[:, None]; L.W = {b: (np.asarray(a)[i] * w).sum(1) for b, a in p.W.items()}; L.ao = (p.ao[i] * w).sum(1); return L


def assemble(parts, size=2048, final=1024, lods=(1.0, 0.45), pad=5, log=print, aodist=0.22, cull=True, floor=1.0, samples=48):
    t0 = time.time(); names = set(); ek = 0
    for p in parts:
        while p.name in names: p.name += '_'
        names.add(p.name)
    ao_pass(parts, aodist, samples, floor); log('ao %.0fs' % (time.time() - t0)); rects = []; info = []; fix = []
    for p in parts:
        T, U = p.tri(); g = (T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2]); T, U = T[g], U[g]
        if cull and not p.keep and p.cls != 2:  # 完全看不见的面不要
            vis = p.ao > 0.02
            for _ in range(2): x = vis[T].any(1); vis2 = vis.copy(); vis2[T[x].ravel()] = True; vis = vis2
            k = vis[T].any(1)
            if k.sum() > 20 and (~k).sum() > 0:
                p.F, p.uv = T[k], U[k]; T, U = p.F, p.uv
        M = U * np.array(p.size); n, lab = islands(T, U) if p.sel is None else (p.nvar, np.clip((U[..., 0].mean(1) * p.nvar).astype(int), 0, p.nvar - 1)); L = []; a3 = np.linalg.norm(np.cross(p.V[T[:, 1]] - p.V[T[:, 0]], p.V[T[:, 2]] - p.V[T[:, 0]]), axis=1); a2 = np.abs((M[:, 1, 0] - M[:, 0, 0]) * (M[:, 2, 1] - M[:, 0, 1]) - (M[:, 2, 0] - M[:, 0, 0]) * (M[:, 1, 1] - M[:, 0, 1]))
        for i in range(n): m = lab == i; q = M[m].reshape(-1, 2); lo, hi = q.min(0), q.max(0); k = math.sqrt(max(a3[m].sum(), 1e-9) / max(a2[m].sum(), 1e-9)); k = min(max(k, 0.2), 8) if (p.size == (1, 1) or n > 1) and p.sel is None else 1.0; L.append((lo, hi, k)); rects.append(((hi - lo) * k * p.dens)); fix.append(p.cls in (2, 5))
        info.append((T, U, n, lab, L))
        if p.cls == 5: ek = L[0][2] * p.dens
    lo, hi = 50.0, 6000.0
    for _ in range(16):
        mid = (lo + hi) / 2; r = pack([(max(2, a * mid), max(2, b * mid)) for a, b in rects], size, pad, fix)
        if r: lo, best = mid, r
        else: hi = mid
    d = lo; log('density %.0f px/m, %d rects' % (d, len(rects))); H = size
    A = dict(eu=round(float(ek * d / size), 5), col=np.zeros((H, H, 3), np.float32), nx=np.zeros((H, H), np.float32), ny=np.zeros((H, H), np.float32), rough=np.full((H, H), 0.6, np.float32), metal=np.zeros((H, H), np.float32), emit=np.zeros((H, H), np.float32), ok=np.zeros((H, H), bool)); lows = [[] for _ in lods]; ri = 0
    for p, (T, U, n, lab, L) in zip(parts, info):
        def atlas(U, lab, ri=ri, p=p, L=L):
            M = U * np.array(p.size); X = np.zeros_like(M)
            for i, (a, b, k) in enumerate(L):
                m = lab == i; x, y, rot = best[ri + i]; q = (M[m] - a) * k * p.dens * d
                h = (b - a)[1] * k * p.dens * d; w = (b - a)[0] * k * p.dens * d
                X[m] = np.stack([x + q[..., 0], y + h - q[..., 1]], -1) if not rot else np.stack([x + q[..., 1], y + q[..., 0]], -1)
            return X
        if p.sel is not None: T, U = p.tri(True); g = (T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2]); T, U = T[g], U[g]; lab = np.clip((U[..., 0].mean(1) * p.nvar).astype(int), 0, p.nvar - 1)
        if p.zkey is not None: o_ = np.argsort(p.zkey(p.V)[T].mean(1), kind='stable'); T, U, lab = T[o_], U[o_], lab[o_]  # 参数重叠时外层盖住里层
        X = atlas(U, lab); x0, y0 = np.floor(X.reshape(-1, 2).min(0)).astype(int) - 1; x1, y1 = np.ceil(X.reshape(-1, 2).max(0)).astype(int) + 1; x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, H), min(y1, H); w, h = x1 - x0, y1 - y0; off = np.array([x0, y0]); tid, bx, by = raster(X - off, w, h); ok = tid >= 0; t = tid[ok]; b = np.stack([bx[ok], by[ok], 1 - bx[ok] - by[ok]], 1)[:, :, None]
        ip = lambda a: (a * b).sum(1); N = p.normals(); uv = ip(U[t]); P = ip(p.V[T[t]]); Nn = ip(N[T[t]]); Nn /= np.linalg.norm(Nn, axis=1)[:, None] + 1e-9; ao = ip(p.ao[T[t]][..., None])[:, 0]
        # 先出低模：画花纹时用低模上的真实位置，直线和圆才不会歪
        for li, ls in enumerate(lods):
            q = build_low(p, max(12, int(p.tris * ls)), (n, info[parts.index(p)][3], info[parts.index(p)][0], info[parts.index(p)][1])); q.X = atlas(q.U, q.isl); q.p = p; lows[li].append(q); q.Tg = tangents(q, H)
        q = lows[0][-1]; ls_ = np.nonzero(q.lsel)[0] if q.lsel is not None else np.argsort(p.zkey(q.V)[q.T].mean(1), kind='stable') if p.zkey is not None else np.arange(len(q.T)); tid2, b2x, b2y = raster(q.X[ls_] - off, w, h); o2 = tid2 >= 0; m2 = ok & ~o2
        if m2.any() and o2.any(): ix = distance_transform_edt(~o2, return_distances=False, return_indices=True); tid2 = tid2[ix[0], ix[1]]; b2x = b2x[ix[0], ix[1]]; b2y = b2y[ix[0], ix[1]]
        t2 = ls_[tid2[ok]]; bb = np.stack([b2x[ok], b2y[ok], 1 - b2x[ok] - b2y[ok]], 1)[:, :, None]; Pp = (q.V[q.T[t2]] * bb).sum(1) if p.sel is None and p.cls != 2 else P
        g = G(p, uv[:, 0], uv[:, 1], Pp, Nn, ao, {k: ip(np.asarray(v, float)[T[t]][..., None] if np.ndim(v) == 1 else np.asarray(v, float)[T[t]]) for k, v in p.attrs.items()}); g.A = {k: (v[:, 0] if v.shape[1] == 1 else v) for k, v in g.A.items()}; g.dens = d * p.dens
        if 'bd' in g.A and p.lo is None and p.sel is None:
            e_ = edge_at(q.V, q.T, Pp)
            if e_ is not None: g.A['bd'], g.A['ba'] = e_
        if p.paint: p.paint(g)
        gd = np.clip(g.metal * 1.6 - 0.6, 0, 1) * np.clip((g.col[:, 0] / np.maximum(g.col[:, 2], 1e-3) - 1.3) * 2, 0, 1); g.col = g.col * (1 - gd[:, None] * np.array([0.0, 0.085, 0.10]))  # 金色往暖处偏一点，免得在冷光里发绿
        # 凹凸 -> 法线
        hm = np.zeros((h, w), np.float32); hm[ok] = g.h; PP = np.zeros((h, w, 3), np.float32); PP[ok] = P; NN = np.zeros((h, w, 3), np.float32); NN[ok] = Nn
        idx = distance_transform_edt(~ok, return_distances=False, return_indices=True) if not ok.all() else None
        if idx is not None: hm = hm[idx[0], idx[1]]
        def grad(a, ax):
            f = np.roll(a, -1, ax) - a; bk = a - np.roll(a, 1, ax); of = np.roll(ok, -1, ax) & ok; ob = np.roll(ok, 1, ax) & ok; sl = [slice(None)] * 2; sl[ax] = -1; of[tuple(sl)] = False; sl[ax] = 0; ob[tuple(sl)] = False; e = (of.astype(np.float32) + ob); e = np.maximum(e, 1)
            if a.ndim == 3: return (f * of[..., None] + bk * ob[..., None]) / e[..., None]
            return (f * of + bk * ob) / e
        Px, Py = grad(PP, 1)[ok], grad(PP, 0)[ok]; hx_, hy_ = grad(hm, 1)[ok], grad(hm, 0)[ok]; R1 = np.cross(Py, Nn); R2 = np.cross(Nn, Px); det = (Px * R1).sum(1); s = np.sign(det) / np.maximum(np.abs(det), 1e-12); gr = (R1 * hx_[:, None] + R2 * hy_[:, None]) * s[:, None]; gl = np.linalg.norm(gr, axis=1); gr *= (np.minimum(gl, 1.6) / np.maximum(gl, 1e-9))[:, None]; n2 = Nn - gr; n2 /= np.linalg.norm(n2, axis=1)[:, None] + 1e-9
        # 棱线提亮、凹处压暗（按法线散度）
        NN[ok] = n2; pm = 1.0 / (d * p.dens); cv = ((grad(NN, 1)[ok] * Px).sum(1) / np.maximum((Px ** 2).sum(1), 1e-12) + (grad(NN, 0)[ok] * Py).sum(1) / np.maximum((Py ** 2).sum(1), 1e-12)) * pm; cm = np.zeros((h, w), np.float32); cm[ok] = np.clip(cv, -1, 1); wt = gaussian_filter(ok.astype(np.float32), 1.2) + 1e-6; c1 = (gaussian_filter(cm, 1.2) / wt)[ok]; wt2 = gaussian_filter(ok.astype(np.float32), 4) + 1e-6; c2 = (gaussian_filter(cm, 4) / wt2)[ok]; e = np.clip(c1 * 3.2 + c2 * 4.5, -1, 1); up = np.maximum(e, 0) * g.cav; dn = np.maximum(-e, 0) * g.cav; wr = g.wear
        col = g.col * (1 - dn[:, None] * (0.42 + 0.25 * wr) * np.array([0.9, 1.0, 1.02])) ; col = col + (np.minimum(col * 1.55 + 0.05, 1.0) - col) * (up * (0.34 + 0.5 * wr))[:, None]; g.rough = g.rough - up * 0.10 * wr + dn * 0.18
        a = np.clip(ao, 0, 1) ** 0.72; a = a + (1 - a) * 0.48 * np.clip(col.mean(1), 0, 0.8) if p.cls == 2 else a; k = (1 - g.aok * 0.70 * (1 - a)); tint = np.array([1.0, 0.90, 0.88]) if p.cls == 1 else np.array([0.90, 0.97, 1.09]) if p.cls == 0 else np.array([0.98, 0.985, 1.03]); sat = 1 + 0.30 * (1 - a) * g.aok; mx = col.max(1, keepdims=True) + 1e-6; col = mx * (col / mx) ** sat[:, None]; col = col * (k[:, None] ** (1 / tint)); 
        A['col'][y0:y1, x0:x1][ok] = np.clip(col, 0.004, 1); A['rough'][y0:y1, x0:x1][ok] = np.clip(g.rough, 0.05, 1); A['metal'][y0:y1, x0:x1][ok] = np.clip(g.metal, 0, 1); A['emit'][y0:y1, x0:x1][ok] = np.clip(g.emit, 0, 1); A['ok'][y0:y1, x0:x1] |= ok
        Nl = (q.N[t2] * bb).sum(1); Nl /= np.linalg.norm(Nl, axis=1)[:, None] + 1e-9; Tl = (q.Tg[t2][..., :3] * bb).sum(1); Tl /= np.linalg.norm(Tl, axis=1)[:, None] + 1e-9; sg = q.Tg[t2][:, 0, 3:]; Bl = np.cross(Nl, Tl) * sg; Bl /= np.linalg.norm(Bl, axis=1)[:, None] + 1e-9; Mx = np.stack([Tl, Bl, Nl], 2)
        dt = np.linalg.det(Mx); bad = np.abs(dt) < 1e-3; Mx[bad] = np.eye(3); nt = np.linalg.solve(Mx, n2[..., None])[..., 0]; nt[bad] = (0, 0, 1); nt[:, 2] = np.maximum(nt[:, 2], 0.12); nt /= np.linalg.norm(nt, axis=1)[:, None]
        A['nx'][y0:y1, x0:x1][ok] = nt[:, 0]; A['ny'][y0:y1, x0:x1][ok] = nt[:, 1]; ri += n
    log('paint %.0fs' % (time.time() - t0)); return finish(A, lows, size, final), lows, A


def tangents(q, H):
    """按导出顶点（位置、贴图坐标、法线、手性相同的角合并）求平均切线；游戏里用同样的算法现算。贴图 v 向下"""
    V, T, X, N = q.V, q.T, q.X, q.N; uv = X / H; e1 = V[T[:, 1]] - V[T[:, 0]]; e2 = V[T[:, 2]] - V[T[:, 0]]; d1 = uv[:, 1] - uv[:, 0]; d2 = uv[:, 2] - uv[:, 0]; r = d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1]; hs = np.where(r >= 0, 1.0, -1.0); t = (e1 * d2[:, 1:] - e2 * d1[:, 1:]) * hs[:, None]
    key = np.concatenate([T.reshape(-1, 1).astype(float), np.round(uv.reshape(-1, 2) * 32768), np.round(N.reshape(-1, 3) * 60), np.repeat(hs, 3)[:, None]], 1); _, inv = np.unique(key, axis=0, return_inverse=True); q.vk = inv.reshape(-1); acc = np.zeros((q.vk.max() + 1, 3)); np.add.at(acc, q.vk, np.repeat(t, 3, 0)); C = acc[q.vk].reshape(-1, 3, 3); C = C - N * (C * N).sum(-1, keepdims=True); ln = np.linalg.norm(C, axis=-1, keepdims=True); alt = np.cross(N, np.array([0.31, 0.77, 0.55])); C = np.where(ln < 1e-12, alt, C / np.maximum(ln, 1e-12)); return np.concatenate([C, np.broadcast_to(hs[:, None, None], C.shape[:2] + (1,))], -1)


def finish(A, lows, size, final):
    ok = A['ok']; ix = distance_transform_edt(~ok, return_distances=False, return_indices=True); k = size // final; out = {}
    for n in ('col', 'nx', 'ny', 'rough', 'metal', 'emit'):
        a = A[n][ix[0], ix[1]]
        if k > 1: a = a.reshape(final, k, final, k, -1).mean((1, 3)); a = a[..., 0] if n != 'col' else a
        out[n] = a
    return out


def planes(a):
    """逐列差分 + 之字编码，再按字节拆平面，便于压缩。a 为整数 N×k，16 位"""
    a = np.asarray(a, np.int64); d = np.diff(np.concatenate([np.zeros((1, a.shape[1]), np.int64), a]), axis=0); d = (d + 32768) % 65536 - 32768; z = ((d << 1) ^ (d >> 63)) & 0xffff; return b''.join((z[:, k] & 255).astype(np.uint8).tobytes() + (z[:, k] >> 8).astype(np.uint8).tobytes() for k in range(a.shape[1]))
def bytes8(a): a = np.asarray(a, np.int64); d = np.diff(np.concatenate([np.zeros((1, a.shape[1]), np.int64), a]), axis=0) & 255; return b''.join(d[:, k].astype(np.uint8).tobytes() for k in range(a.shape[1]))


def order(F, n):
    """三角形顺序：按顶点缓存命中贪心排列（Forsyth 简化版）"""
    adj = [[] for _ in range(n)]
    for t, f in enumerate(F.tolist()):
        for v in f: adj[v].append(t)
    live = np.array([len(a) for a in adj]); done = np.zeros(len(F), bool); cache = []; out = []; nxt = 0; Fl = F.tolist()
    def score(v, pos):
        if live[v] == 0: return -1.0
        s = 0.75 if 0 <= pos < 3 else ((1 - (pos - 3) / 29) ** 1.5 if pos >= 0 else 0.0); return s + 2.0 * live[v] ** -0.5
    for _ in range(len(F)):
        best = -1; bs = -1e9; cp = {v: i for i, v in enumerate(cache)}; seen = set()
        for v in cache[:20]:
            for t in adj[v]:
                if not done[t] and t not in seen:
                    seen.add(t); q = sum(score(x, cp.get(x, -1)) for x in Fl[t])
                    if q > bs: bs, best = q, t
        if best < 0:
            while done[nxt]: nxt += 1
            best = nxt
        done[best] = True; out.append(best)
        for v in Fl[best]: live[v] -= 1
        cache = [v for v in Fl[best]] + [v for v in cache if v not in Fl[best]]; cache = cache[:32]
    return F[np.array(out)]


def export(path, lows, bones, tex, meta, size, hid='x'):
    """打包成 js：网格（量化、差分、压缩）和两张 webp，都转成 base64"""
    import zlib, base64, io
    from PIL import Image
    names = [b['n'] for b in bones]; bi = {n: i for i, n in enumerate(names)}; lods = []; allV = np.concatenate([q.V for q in lows[0]]); sc = float(max(np.abs(allV.min(0) - 0.02).max(), np.abs(allV.max(0) + 0.02).max())); body = b''
    for L in lows:
        Ps, Ns, Us, Is, Ws, Cs, idx = [], [], [], [], [], [], []; base = 0
        for q in L:
            for mir in ((0, 1) if q.p.mir else (0,)):
                W = np.zeros((len(q.V), len(names)))
                for b, w in q.W.items():
                    if mir: b = swap(b, bi)
                    W[:, bi[b]] += w
                o = np.argsort(-W, 1)[:, :4]; w4 = np.take_along_axis(W, o, 1); w4 = np.maximum(w4, 0); w4 /= np.maximum(w4.sum(1, keepdims=True), 1e-9); w4 = np.where(w4 < 0.02, 0, w4); w4 /= np.maximum(w4.sum(1, keepdims=True), 1e-9); o = np.where(w4 > 0, o, 0)
                _, fi, inv = np.unique(q.vk, return_index=True, return_inverse=True); T = q.T.reshape(-1); f = inv.reshape(-1, 3); P = q.V[T[fi]]; n = q.N.reshape(-1, 3)[fi]
                if mir: P = flipx(q.p, P); n = n * [-1, 1, 1]; f = f[:, ::-1]
                Ps.append(P); Ns.append(n); Us.append((q.X.reshape(-1, 2) / size)[fi]); Is.append(o[T[fi]]); Ws.append(w4[T[fi]]); Cs.append(np.full(len(fi), q.p.cls)); idx.append(f + base); base += len(fi)
        P, N, U, I, W, C, F = [np.concatenate(x) for x in (Ps, Ns, Us, Is, Ws, Cs, idx)]
        if base > 65535: raise RuntimeError('too many verts %d' % base)
        F = order(F, base); oc, seen = np.unique(F.reshape(-1), return_index=True); od = oc[np.argsort(seen)]; re = np.empty(base, np.int64); re[od] = np.arange(len(od)); F = re[F]; P, N, U, I, W, C = [x[od] for x in (P, N, U, I, W, C)]; nv = len(P); q8 = np.round(W * 255).astype(int); q8[:, 0] = 255 - q8[:, 1:].sum(1); k = max(1, int((q8 > 0).any(0).sum()))
        body += planes(np.round(P / sc * 32767)) + planes(np.clip(np.round(U * 65535), 0, 65535)) + bytes8(np.clip(np.round(N * 127), -127, 127)) + bytes8(I) + bytes8(q8[:, 1:]) + bytes8(C[:, None]) + planes(F.reshape(-1, 1)); lods.append([nv, int(F.size)])
    head = json.dumps(dict(s=sc, lods=lods, bones=bones, **meta), separators=(',', ':'), ensure_ascii=False).encode(); raw = struct.pack('<I', len(head)) + head + body; z = zlib.compressobj(9, zlib.DEFLATED, -15); bn = z.compress(raw) + z.flush(); n = tex['nx'].shape[0]; u8 = lambda a: np.clip(np.round(a * 255), 0, 255).astype(np.uint8); fc = io.BytesIO(); Image.fromarray(u8(tex['col'])).save(fc, 'WEBP', quality=86, method=6); h = n // 2; half = lambda a: a.reshape(h, 2, h, 2).mean((1, 3)); g = np.zeros((n, n * 2 + h), np.uint8); g[:, :n] = u8(tex['nx'] * 0.5 + 0.5); g[:, n:n * 2] = u8(tex['ny'] * 0.5 + 0.5); g[:h, n * 2:] = u8(half(tex['rough'])); m, e = half(tex['metal']), half(tex['emit']); g[h:, n * 2:] = np.where(e > 0.04, 150 + np.round(np.clip(e, 0, 1) * 105), np.round(np.clip(m, 0, 1) * 110)).astype(np.uint8); fn = io.BytesIO(); Image.fromarray(g).convert('RGB').save(fn, 'WEBP', quality=84, method=6); b64 = lambda b: base64.b64encode(b).decode(); js = "M.pack('%s',%d,%d,'%s','%s','%s');\n" % (hid, len(raw), n, b64(bn), b64(fc.getvalue()), b64(fn.getvalue())); open(path + '.js', 'w').write(js); return dict(mesh=len(bn), color=len(fc.getvalue()), normal=len(fn.getvalue()), js=len(js)), lods


def preview(lows, tex, size):
    """用最终低模和贴图拼成 Blender 物体，便于出图检查"""
    n = tex['nx'].shape[0]
    def im(nm, a, cs):
        i = bpy.data.images.new(nm, n, n, alpha=False, float_buffer=False); i.colorspace_settings.name = cs; b = np.ones((n, n, 4), np.float32); b[..., :3] = a if a.ndim == 3 else a[..., None]; i.pixels.foreach_set(b[::-1].reshape(-1)); i.update(); return i
    m = bpy.data.materials.new('final'); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = N['Principled BSDF']; tx = {}
    nz = np.sqrt(np.clip(1 - tex['nx'] ** 2 - tex['ny'] ** 2, 0, 1)); nm = np.stack([tex['nx'], -tex['ny'], nz], -1) * 0.5 + 0.5
    for k, a, c in (('c', tex['col'], 'sRGB'), ('r', tex['rough'], 'Non-Color'), ('m', tex['metal'], 'Non-Color'), ('e', tex['emit'], 'Non-Color'), ('n', nm, 'Non-Color')): t = N.new('ShaderNodeTexImage'); t.image = im('fin_' + k, a, c); tx[k] = t
    L.new(tx['c'].outputs[0], b.inputs['Base Color']); L.new(tx['r'].outputs[0], b.inputs['Roughness']); L.new(tx['m'].outputs[0], b.inputs['Metallic']); nn = N.new('ShaderNodeNormalMap'); nn.uv_map = 'UVMap'; L.new(tx['n'].outputs[0], nn.inputs['Color']); L.new(nn.outputs[0], b.inputs['Normal']); L.new(tx['c'].outputs[0], b.inputs['Emission Color']); mu = N.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = 2.2; L.new(tx['e'].outputs[0], mu.inputs[0]); L.new(mu.outputs[0], b.inputs['Emission Strength'])
    obs = []
    for q, sy in [(q, i) for q in lows for i in range(q.p.sym[0] if getattr(q.p, 'sym', None) else 1)]:
        for mir in ((0, 1) if q.p.mir else (0,)):
            uv = np.stack([q.X[..., 0] / size, 1 - q.X[..., 1] / size], -1); V, T, C = (q.V, q.T, q.N) if not sy else (spin(q.p, sy, q.V), q.T, spin(q.p, sy, q.N.reshape(-1, 3), True).reshape(-1, 3, 3))
            if mir: V = flipx(q.p, V); T = T[:, ::-1]; uv = uv[:, ::-1]; C = C[:, ::-1] * [-1, 1, 1]
            o = S.mesh('L_' + q.p.name, V, T, uv=uv.reshape(-1, 2), mat=m); 
            try: o.data.normals_split_custom_set(C.reshape(-1, 3).tolist())
            except Exception as ex: pass
            obs.append(o)
    return obs
