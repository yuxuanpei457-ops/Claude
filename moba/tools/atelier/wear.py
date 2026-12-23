"""衣物：贴身的壳、布料裙摆和袖子、滚边、腰带、靴子、护甲、头发。"""
import math, numpy as np, bpy
from scipy.spatial import cKDTree
from scipy.interpolate import PchipInterpolator, CubicSpline
import body as B, scene as S, kit as K
from kit import Part, TAU, grid, Surf, smooth, normals, curve, tube, frames, resample
from human import nrm, ss, rot, SIDE

LIMB = lambda n: n[:3] in ('arm', 'for', 'han', 'thu') or (n[0] == 'f' and n[1:2].isdigit())


class Doll:
    """穿衣用的人台：表面查询、碰撞体、权重"""
    def __init__(self, H, sub=0):
        self.H = H; F, FU = B.faces_of('body'); V = H.V; self.V = V; self.F = F; self.uv = B.UV[FU]; self.W = H.W; self.names = H.names; self.ix = H.ix; self.N = normals(V, F)
        self.limb = sum(H.W[:, i] for i, n in enumerate(H.names) if LIMB(n)); self.headw = H.W[:, H.ix['head']]; self.legw = sum(H.W[:, H.ix[n]] for n in ('legL', 'legR', 'shinL', 'shinR', 'footL', 'footR', 'toeL', 'toeR'))
        if sub >= 0:  # 衣服用的底：躯干抹平
            u = np.unique(F); b = V[u].copy(); n0 = self.N[u]; ar = np.zeros(len(V)); fa = np.linalg.norm(np.cross(V[F[:, 2]] - V[F[:, 0]], V[F[:, 3]] - V[F[:, 1]]), axis=1); [np.add.at(ar, F[:, i], fa) for i in range(4)]; ar = ar[u]; m = np.clip(sum(H.W[u][:, H.ix[n]] for n in ('hip', 'spine', 'chest')), 0, 1) * (1 - ss(0.2, 0.5, self.limb[u])); q = b
            for sg in (0.030, 0.022) if H.sex else (0.046, 0.032, 0.022):
                t = cKDTree(q); nb = t.query_ball_point(q, sg * 2.2); r = np.empty_like(q)
                for i, js in enumerate(nb): js = np.array(js); js = js[(n0[js] @ n0[i]) > -0.2]; w = ar[js] * np.exp(-((q[js] - q[i]) ** 2).sum(1) / (sg * sg)); r[i] = (q[js] * w[:, None]).sum(0) / w.sum()
                d = ((q - r) * n0).sum(1); lo = np.array([d[js].mean() for js in nb]); q = q + n0 * (((r - q) * n0).sum(1) + np.clip(lo, -0.004, 0.010) * 0.9)[:, None]
            V = V.copy(); V[u] = b + (q - b) * m[:, None]; self.V = V; self.N = normals(V, F)
        self.trunk = Surf(V, F[(self.limb + 0 < 0.5)[F].all(1)]); self.full = Surf(V, F); self.used = np.unique(F)
        self.tr = {s: Surf(V, F[(sum(H.W[:, i] for i, n in enumerate(H.names) if LIMB(n) and n.endswith(s)) > 0.35)[F].all(1)]) for s, _ in SIDE}; self.lg = {s: Surf(V, F[(sum(H.W[:, H.ix[n + s]] for n in ('leg', 'shin', 'foot', 'toe')) > 0.4)[F].all(1)]) for s, _ in SIDE}
        self.tree = cKDTree(V[self.used]); self.col = None
    def collider(self, off=0.0, extra=()):
        V = self.V + self.N * off; o = [S.mesh('doll', V, self.F)]
        for p in extra: o.append(S.mesh('dx', p.V, p.F))
        return o
    def axis(self, y):
        J = self.H.J; ks = ['hip', 'spine', 'chest', 'neck', 'head']; Y = [J[k][1] for k in ks]; Z = [J[k][2] for k in ks]; return np.array([0, y, np.interp(y, [Y[0] - 0.4] + Y, [0.02] + Z)])
    def ring(self, y, th, surf=None, off=0.0, tilt=0.0):
        """躯干在高度 y、角度 th（0 朝前，逆时针向 +x）处的表面点"""
        P = []; y = np.broadcast_to(y, np.shape(th)); s = surf or self.trunk
        for a, h in zip(th, y):
            d = np.array([math.sin(a), 0, math.cos(a)]); c = self.axis(h); p = s.out(c, d, 0.6); p = c + d * 0.12 if p is None else p; P.append(p + d * off)
        return np.array(P)
    def top(self, x, z): h = self.trunk.t.ray_cast((x, 3, z), (0, -1, 0), 5); return np.array(h[0]) if h[0] is not None else None
    def weights(self, P, k=5, drop=(), only=None):
        """按最近人体表面取权重"""
        d, i = self.tree.query(P, k=k); w = 1 / np.maximum(d, 1e-4) ** 2; w /= w.sum(1)[:, None]; W = (self.W[self.used][i] * w[..., None]).sum(1); out = {}
        for j, n in enumerate(self.names):
            if only and n not in only: continue
            if n in drop: continue
            if W[:, j].max() > 0.002: out[fold(n)] = out.get(fold(n), 0) + W[:, j]
        return norm(out)
    def bind(self, part, **k): part.W = self.weights(part.V, **k); return part


def slack(D, p, waist, k=1.0, blouse=0.011, gather=0.0044, ng=21, slope=0.50, off=0.006):
    """上身的衣服从胸口、肩背垂下来：每个高度取外轮廓，凹进去的地方被布撑平，腰上收出一圈细褶"""
    from scipy.spatial import ConvexHull
    from scipy.ndimage import gaussian_filter, map_coordinates
    y0, y1 = waist - 0.12, D.H.J['neck'][1] + 0.01; n, m = 60, 72; ys = np.linspace(y0, y1, n); th = np.arange(m) / m * TAU - math.pi; dr = np.stack([np.sin(th), np.cos(th)], 1); R = np.zeros((n, m))
    for i, y in enumerate(ys): c = D.axis(y); q = D.ring(np.full(m, y), th)[:, [0, 2]] - c[[0, 2]]; e = ConvexHull(q).equations; d = dr @ e[:, :2].T; R[i] = np.where(d > 1e-6, -e[:, 2] / np.maximum(d, 1e-6), 9).min(1)
    dy = ys[1] - ys[0]
    for i in range(n - 2, -1, -1): R[i] = np.maximum(R[i], R[i + 1] - slope * dy)
    R = gaussian_filter(R, (1.6, 2.2), mode=('nearest', 'wrap')); V = p.V; c = np.array([D.axis(y)[2] for y in V[:, 1]]); x, z = V[:, 0], V[:, 2] - c; r = np.hypot(x, z) + 1e-9; a = np.arctan2(x, z); lim = D.limb[D.used][D.tree.query(V, k=3)[1]].mean(1)
    t = map_coordinates(R, [np.clip((V[:, 1] - y0) / dy, 0, n - 1), (a + math.pi) / TAU * m], order=1, mode='grid-wrap') + off; w = k * (1 - ss(0.12, 0.42, lim)) * ss(D.H.J['neck'][1] - 0.015, D.H.J['neck'][1] - 0.085, V[:, 1])
    y = V[:, 1] - waist; t = t + blouse * np.exp(-((y - 0.060) / 0.034) ** 2) + gather * ss(0.20, 0.035, y) * ss(-0.10, -0.02, y) * np.cos(a * ng + 1.7 * np.sin(a * 3 + 0.6) + 9 * y); nr = r + (np.maximum(t, r) - r) * w; p.V = V + np.stack([x / r, 0 * x, z / r], 1) * (nr - r)[:, None]; return p


def fold(n): return 'hand' + n[-1] if n.startswith('thumb') or (n[0] == 'f' and n[1:2].isdigit()) else n
def norm(W): s = sum(W.values()); s = np.maximum(s, 1e-9); return {k: v / s for k, v in W.items()}
def mixw(A, B_, t):
    """两套权重按 t 混合（t=1 取 B）"""
    o = {}
    for k in set(A) | set(B_): o[k] = A.get(k, 0) * (1 - t) + B_.get(k, 0) * t
    return norm(o)


def clip(V, F, uv, f, attrs=None):
    """沿标量场 f=0 裁开网格，留下 f>0 的一侧，边界平滑"""
    T = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]) if F.shape[1] == 4 else F; U = np.concatenate([uv[:, [0, 1, 2]], uv[:, [0, 2, 3]]]) if F.shape[1] == 4 else uv; V = list(V); nv = len(V); cut = {}; OT, OU = [], []; A = {k: list(a) for k, a in (attrs or {}).items()}; f = np.asarray(f, float); f = np.where(np.abs(f) < 1e-7, 1e-7, f)
    def ed(a, b):
        k = (a, b) if a < b else (b, a)
        if k not in cut:
            t = f[k[0]] / (f[k[0]] - f[k[1]]); t = min(max(t, 0.02), 0.98); cut[k] = len(V); V.append(V[k[0]] * (1 - t) + V[k[1]] * t); [A[q].append(A[q][k[0]] * (1 - t) + A[q][k[1]] * t) for q in A]
        return cut[k]
    ins = f > 0
    for t, u in zip(T, U):
        c = ins[t]; n = c.sum()
        if n == 0: continue
        if n == 3: OT.append(tuple(t)); OU.append(u); continue
        P = []; Q = []
        for i in range(3):
            j = (i + 1) % 3
            if c[i]: P.append(int(t[i])); Q.append(u[i])
            if c[i] != c[j]: e = f[t[i]] / (f[t[i]] - f[t[j]]); P.append(ed(int(t[i]), int(t[j]))); Q.append(u[i] * (1 - e) + u[j] * e)
        for i in range(1, len(P) - 1): OT.append((P[0], P[i], P[i + 1])); OU.append(np.array([Q[0], Q[i], Q[i + 1]]))
    T = np.array(OT); U = np.array(OU); V = np.array(V); u, inv = np.unique(T, return_inverse=True); return V[u], inv.reshape(-1, 3), U, {k: np.array(a)[u] for k, a in A.items()}


def edge_attr(V, F, close=0.0):
    """到边界的距离和沿边界的弧长"""
    bl = K.border(F); P, L = [], []; o = 0.0
    for l in bl:
        p = V[l]; q = np.concatenate([p, p[:1]]); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]); n = max(2, int(s[-1] / 0.004)); t = np.linspace(0, s[-1], n, endpoint=False); P.append(np.stack([np.interp(t, s, q[:, i]) for i in range(3)], 1)); L.append(t + o); o += 0
    if not P: return np.full(len(V), 9.0), np.zeros(len(V))
    P = np.concatenate(P); L = np.concatenate(L); d, i = cKDTree(P).query(V); return d, L[i]


def shell(D, name, field, off=0.008, sm=4, sub=1, loose=0.0, **kw):
    """贴身衣：人体表面沿场裁剪后往外偏移。field(V)->标量；off 可以是函数"""
    f = field(D.V); keep = (f > -0.05)[D.F].any(1); F, uv = D.F[keep], D.uv[keep]; u, inv = np.unique(F, return_inverse=True); V = D.V[u]; F = inv.reshape(F.shape); V, F, uv = K.subdiv(V, F, uv, sub) if sub else (V, F, uv); d, i = D.tree.query(V, k=4); w = 1 / np.maximum(d, 1e-5) ** 2; w /= w.sum(1)[:, None]; N = (D.N[D.used][i] * w[..., None]).sum(1); N /= np.linalg.norm(N, axis=1)[:, None] + 1e-9
    V, T, U, A = clip(V, F, uv, field(V), {'n': N}); N = A['n']; N /= np.linalg.norm(N, axis=1)[:, None] + 1e-9; o = off(V) if callable(off) else off; o = np.broadcast_to(o, (len(V),)); X = V + N * o[:, None]
    if sm: X = smooth(X, T, sm, 0.5); X = np.where((D_dist(D, X) < o * 0.6)[:, None], X + N * (o * 0.4)[:, None], X)
    p = Part(name, X, T, U, **kw); d, a = edge_attr(X, T); p.attrs.update(bd=d, ba=a); p.src = V; p.noflip = True; D.bind(p); return p


def D_dist(D, X):
    d, i = D.tree.query(X); return ((X - D.V[D.used][i]) * D.N[D.used][i]).sum(1)


def band(surf, P, w=0.02, h=0.004, n=None, close=False, off=0.002, name='band', prof=None, m=6, roll=0.0, push=True, asym=0.0, **kw):
    """沿表面曲线贴一条带子。P 为曲线控制点；prof(v)->厚度比例；返回 u 沿长度、v 横向"""
    n = n or max(8, int(K.length(P) / 0.012)); Q = curve(P, None, close)(np.linspace(0, 1, n + (0 if close else 1), endpoint=not close)); N = surf.smoothN(Q, 10)
    if push: Q = np.array([surf.near(q)[0] for q in Q])
    T = np.gradient(Q, axis=0) if not close else np.roll(Q, -1, 0) - np.roll(Q, 1, 0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-9
    for _ in range(3): N = (N + np.roll(N, 1, 0) + np.roll(N, -1, 0)) / 3 if close else np.concatenate([N[:1], (N[:-2] + N[1:-1] + N[2:]) / 3, N[-1:]])
    N -= T * (N * T).sum(1)[:, None]; N /= np.linalg.norm(N, axis=1)[:, None] + 1e-9; X = np.cross(N, T); v = np.linspace(0, 1, m + 1); W = w(np.linspace(0, 1, len(Q))) if callable(w) else np.full(len(Q), w); pr = prof or (lambda v: np.sin(np.clip(v, 0, 1) * math.pi) ** 0.45); rows = []
    for x in v:
        q = Q + X * ((x - 0.5 + asym) * W)[:, None] + N * 0.0; base = np.array([surf.near(a)[0] for a in q]) if push else q; dd = ((q - base) * N).sum(1); base = np.where((np.abs(dd) < 0.05)[:, None], base, q); rows.append(base + N * (off + h * pr(np.array([x]))[0]))
    V = np.stack(rows, 1); k = len(Q); V = V.reshape(-1, 3); L = K.length(Q) + (np.linalg.norm(Q[0] - Q[-1]) if close else 0); nu = k if close else k - 1; i, j = np.meshgrid(np.arange(nu), np.arange(m)); i, j = i.ravel(), j.ravel(); i1 = (i + 1) % k; a = lambda i, j: i * (m + 1) + j
    F = np.stack([a(i, j), a(i1, j), a(i1, j + 1), a(i, j + 1)], 1); uv = np.stack([np.stack([i / nu, j / m], 1), np.stack([(i + 1) / nu, j / m], 1), np.stack([(i + 1) / nu, (j + 1) / m], 1), np.stack([i / nu, (j + 1) / m], 1)], 1); p = Part(name, V, F, uv, (L, float(np.mean(W))), **kw); p.Q = Q; p.QN = N; return p


def skirt(D, name, top, length, flare, th=(0, TAU), nu=110, nv=60, off=0.012, shape=None, pin=0.06, frames=45, coll=(), wind=None, sim=True, full=0.0, wav=0, cloth=None, ctop=None, **kw):
    """裙摆：从腰线 top(th)->y 开始往下。length(th) 长度，flare(th) 底边外扩；full 横向余量（出褶）"""
    closed = abs(th[1] - th[0] - TAU) < 1e-6; F_ = lambda f, a: f(a) if callable(f) else np.full(np.shape(a), float(f)); cu = nu if closed else nu + 1; ua = th[0] + (th[1] - th[0]) * np.arange(cu) / nu; y0 = F_(top, ua); P0 = D.ring(y0, ua, off=0) if ctop is None else ctop(ua, y0); dirs = np.stack([np.sin(ua), 0 * ua, np.cos(ua)], 1); P0 = P0 + dirs * off; L = F_(length, ua); FL = F_(flare, ua)
    if closed: k = 5; P0 = sum(np.roll(P0, i, 0) for i in range(-k, k + 1)) / (2 * k + 1)
    hipr = lambda v: v ** (0.8)
    def fn(u, v):
        i = np.round(u * nu).astype(int) % cu; p = P0[i].copy(); r = FL[i] * (v if shape is None else shape(v)); a = ua[i]; wv = wav and 0.014 * np.sin(a * wav) * v; p += dirs[i] * (r + wv)[:, None]; p[:, 1] -= L[i] * np.sqrt(np.maximum(v ** 2 - (r / np.maximum(L[i], 1e-3)) ** 2 * 0.5, 0)); return p
    V, F, uv = grid(fn, nu, nv, closed=closed); F = F[:, ::-1]; uv = uv[:, ::-1]; surf = D.full
    # 不许压进身体
    vv = np.repeat(np.arange(nv + 1) / nv, cu)
    if sim:
        pins = np.clip(1 - (vv - pin * 0.5) / (pin * 0.5), 0, 1); c = D.collider(0.004, coll); ck = dict(frames=frames, shrink=-full, wind=wind, thick=0.005); ck.update(cloth or {}); V = K.cloth(V, F, pins, c, **ck); [bpy.data.objects.remove(o) for o in c]
    p = Part(name, V, F, uv, (float(np.abs(th[1] - th[0]) * (np.mean(np.linalg.norm(P0[:, [0, 2]], axis=1)) + FL.mean() * 0.5)), float(L.mean())), **kw); p.vv = vv; p.th = np.tile(ua, nv + 1); p.nu, p.nv, p.cu = nu, nv, cu; return p


def skirt_w(p, D, chains=8, segs=2, prefix='sk', v0=0.10, hipk=1.0, bone='hip', legk=0.0):
    """裙摆权重：腰上跟髋，往下分给一圈裙骨（每条 segs 节）"""
    a = np.arctan2(p.V[:, 0], p.V[:, 2] - 0.0); a = np.where(a < 0, a + TAU, a) if True else a; W = {}; x = a / TAU * chains; i0 = np.floor(x).astype(int) % chains; f = x - np.floor(x); f = f * f * (3 - 2 * f); t = ss(v0, 1.0, p.vv) if hasattr(p, 'vv') else ss(0, 1, (p.V[:, 1].max() - p.V[:, 1]) / np.ptp(p.V[:, 1])); s1 = ss(0.0, 0.35, t); s2 = ss(0.30, 0.95, t) if segs > 1 else np.zeros_like(t)
    for c in range(chains):
        w = np.where(i0 == c, 1 - f, 0) + np.where((i0 + 1) % chains == c, f, 0); W[f'{prefix}{c}a'] = w * s1 * (1 - s2)
        if segs > 1: W[f'{prefix}{c}b'] = w * s1 * s2
    W[bone] = 1 - s1; p.W = norm(W); return p


def sleeve(D, side, name, t0=0.0, t1=1.0, r=None, drop=None, nu=56, nv=70, sim=True, frames=45, pin=0.12, over=0.0, wind=None, full=0.0, cloth=None, coll=(), top=0.0, **kw):
    """袖子：沿 肩→肘→腕 的曲线。t 为 0 肩 1 腕，可大于 1；r(t) 半径，drop(t) 袖口下垂长度"""
    H = D.H; J = H.J; a, e, h = J[f'arm{side}'], J[f'fore{side}'], J[f'hand{side}']; kx = 1 if side == 'L' else -1; ld = nrm(h - e); pts = np.array([a - nrm(e - a) * 0.03 + np.array([-kx * 0.012, top, 0]), a * 0.55 + e * 0.45, e, e * 0.5 + h * 0.5, h, h + ld * 0.12, h + ld * 0.26]); tk = np.array([-0.06, 0.24, 0.5, 0.76, 1.0, 1.22, 1.5]); cs = CubicSpline(tk, pts); f = lambda x, d: x(d) if callable(x) else np.full(np.shape(d), float(x or 0)); surf = D.tr[side]
    def fn(u, v):
        t = t0 + (t1 - t0) * v; c = cs(t); T = cs(t, 1); T /= np.linalg.norm(T, axis=1)[:, None]; dn = np.array([0, -1., 0]) - T * (T @ np.array([0, -1., 0]))[:, None]; dn /= np.linalg.norm(dn, axis=1)[:, None] + 1e-9; X = np.cross(T, dn); ang = u * TAU; co, si = np.cos(ang), np.sin(ang); R = f(r, t); dr = f(drop, t); return c + X * (R * si * (1 - 0.35 * np.clip(dr / 0.25, 0, 1) * (co > 0)))[:, None] + dn * (R * co + dr * np.maximum(co, 0) ** 0.7)[:, None]
    V, F, uv = grid(fn, nu, nv, closed=True); vv = np.repeat(np.arange(nv + 1) / nv, nu); V = surf.push(V, 0.006)
    if sim: pins = np.clip(1 - (vv - pin * 0.5) / (pin * 0.5), 0, 1); c = D.collider(0.002, coll); ck = dict(frames=frames, shrink=-full, wind=wind, thick=0.004); ck.update(cloth or {}); V = K.cloth(V, F, pins, c, **ck); [bpy.data.objects.remove(o) for o in c]
    tt = t0 + (t1 - t0) * vv; p = Part(name, V, F, uv, (float(TAU * np.mean(f(r, np.linspace(t0, t1, 9))) + 1.2 * np.mean(f(drop, np.linspace(t0, t1, 9)))), float(K.length(cs(np.linspace(t0, t1, 20))))), **kw); p.vv = vv; p.tt = tt; W = D.weights(V, drop=('hip', 'spine', 'legL', 'legR')); dist = np.linalg.norm(V - cs(np.clip(tt, 0, 1.2)), axis=1); q = ss(0.07, 0.24, dist) * ss(0.45, 0.8, tt)
    fix = {k: v for k, v in W.items() if not (k.startswith('thumb') or (k[0] == 'f' and k[1:2].isdigit()))}; W = norm(fix)
    hw = W.pop(f'hand{side}', 0); W[f'fore{side}'] = W.get(f'fore{side}', 0) + hw; W = mixw(W, {f'fore{side}': np.ones(len(V))}, ss(0.55, 0.75, tt))
    if drop is not None: W = mixw(W, {f'slv{side}': np.ones(len(V))}, q)
    p.W = W; return p


def sheet(fn, nu, nv, size, name, flip=False, **kw):
    V, F, uv = grid(fn, nu, nv); (F, uv) = (F[:, ::-1], uv[:, ::-1]) if flip else (F, uv); p = Part(name, V, F, uv, size, **kw); p.vv = np.repeat(np.arange(nv + 1) / nv, nu + 1); p.uu = np.tile(np.arange(nu + 1) / nu, nv + 1); return p


def thick(p, t=0.006, rim=True):
    """给片状部件加厚度：背面往里收，边缘封口"""
    V, F, uv = p.V, p.F, p.uv; N = p.normals(); n = len(V); V2 = V - N * (t(p) if callable(t) else np.full(n, t))[:, None]; bl = K.border(F); Fs = [F, F[:, ::-1] + n]; Us = [uv, uv[:, ::-1]]; k = F.shape[1]; um = {}
    for f, u in zip(F, uv):
        for a, b in zip(f, u): um[int(a)] = b
    for l in bl:
        for a, b in zip(l, l[1:] + l[:1]): f = [a, a + n, b + n, b] if k == 4 else [a, a + n, b]; Fs.append(np.array([f])); Us.append(np.array([[um[a], um[a], um[b], um[b]][:k]])); (Fs.append(np.array([[b, a + n, b + n]])), Us.append(np.array([[um[b], um[a], um[b]]]))) if k == 3 else None
    p.V = np.concatenate([V, V2]); p.F = np.concatenate(Fs); p.uv = np.concatenate(Us); p.attrs = {a: np.concatenate([x, x]) for a, x in p.attrs.items()}; p.W = {a: np.concatenate([x, x]) for a, x in p.W.items()}; [setattr(p, a, np.concatenate([getattr(p, a)] * 2)) for a in ('vv', 'uu', 'th', 'tt') if hasattr(p, a)]; return p


def boot(D, side, top=0.42, off=0.012, name='boot', sole=0.018, toe=0.0, shaft=None, fat=1.16, flare=0.006, paint=None, tris=420, point=0.0, **kw):
    """靴子：靴筒贴着小腿放宽一点，鞋身按鞋楦放样（鞋头圆、足弓收、脚背斜下去），另加鞋底"""
    H = D.H; J = H.J; s = side; c = J[f'foot{s}']; y0 = c[1]; t_ = J[f'toe{s}']; k_ = fat / 1.16; f = lambda V: np.minimum(np.minimum(top - V[:, 1], V[:, 1] - (y0 - 0.026) - 0.85 * np.maximum(0, V[:, 2] - c[2] - 0.004)), np.where((V[:, 0] > 0) == (s == 'L'), 0.05, -0.05)); p = shell(D, name, f, off=lambda V: off + flare * ss(y0 + 0.05, top, V[:, 1]) + 0.002 * ss(y0 + 0.06, y0 - 0.01, V[:, 1]), sm=6, sub=0, paint=paint, tris=int(tris * 0.52), **kw)
    if shaft: r = shaft(p.V); p.V[:, 0] = c[0] + (p.V[:, 0] - c[0]) * r; p.V[:, 2] = c[2] + (p.V[:, 2] - c[2]) * r
    w0 = p.V[p.V[:, 1] < y0 + 0.02]; hw = max(0.034, np.ptp(w0[:, 0]) / 2) if len(w0) else 0.045; zb = (w0[:, 2].min() if len(w0) else c[2] - 0.05) - c[2]; zt = t_[2] - c[2] + 0.050 + point; g_ = lambda xs, ys: PchipInterpolator(xs, ys); ah = y0 + 0.012; sb = sole * 0.75
    zs = [zb, zb * 0.55, 0.0, 0.045, 0.090, zt - 0.045, zt - 0.018, zt]; wf = g_(zs, np.array([0.50, 0.86, 0.90, 0.88, 1.00, 1.06, 0.80, 0.26]) * hw * k_); hf = g_(zs, [sb + (ah - sb) * 0.50, ah * 0.98, ah * 1.32, ah * 1.20, sb + (ah - sb) * 0.74, sb + 0.037 * k_, sb + 0.030 * k_, sb + 0.017]); ax = lambda z: np.interp(z, [0.0, 0.08, 0.20], [c[0], c[0] + (t_[0] - c[0]) * 0.8, t_[0]])
    def loft(nu, nv):
        def fn(u, v): q = 0.5 - 0.5 * np.cos(v * math.pi); q = v * 0.35 + q * 0.65; z = zb + (zt - zb) * q; a = u * TAU - math.pi / 2; w = wf(z); h = hf(z); cs, sn = np.cos(a), np.sin(a); n_ = 2.5; X_ = np.sign(cs) * np.abs(cs) ** (2 / n_); Y_ = np.sign(sn) * np.abs(sn) ** (2 / n_); yr = 0.5 + 0.5 * Y_; nar = 1 - 0.30 * yr ** 1.8 * ss(-0.02, 0.06, z); return np.stack([ax(z) + X_ * w * nar, sb + (h - sb) * yr + toe * ss(0.08, 0.20, z) ** 2, c[2] + z], 1)
        V, F, uv = K.grid(fn, nu, nv, closed=True); m0, m1 = V[:nu].mean(0) - [0, 0, 0.004], V[-nu:].mean(0) + [0, 0, 0.004]; b = len(V); i = np.arange(nu); i1 = (i + 1) % nu; o = nv * nu; V = np.concatenate([V, [m0, m1]]); Fa = np.stack([i1, i, np.full(nu, b), np.full(nu, b)], 1); Fb = np.stack([o + i, o + i1, np.full(nu, b + 1), np.full(nu, b + 1)], 1); ua = np.stack([np.stack([(i + 1) / nu, 0 * i], 1), np.stack([i / nu, 0 * i], 1), np.stack([(i + 0.5) / nu, 0 * i - 0.05], 1), np.stack([(i + 0.5) / nu, 0 * i - 0.05], 1)], 1); ub = np.stack([np.stack([i / nu, 0 * i + 1.0], 1), np.stack([(i + 1) / nu, 0 * i + 1.0], 1), np.stack([(i + 0.5) / nu, 0 * i + 1.05], 1), np.stack([(i + 0.5) / nu, 0 * i + 1.05], 1)], 1); return V, np.concatenate([F, Fa, Fb]), np.concatenate([uv, ua, ub])
    V, F, uv = loft(40, 44); q = Part(name + '_shoe', V, F, uv, (0.235, 0.29), paint, tris=0, cls=p.cls, dens=p.dens); q.attrs = {'bd': np.full(len(V), 1.0), 'ba': np.zeros(len(V))}; L0, L1 = loft(12, 9), loft(8, 5); q.tris = 12 * 9 * 2 + 24; q.lo = lambda t: L0 if t > 160 else L1; m = V[F].mean(1); nn = np.cross(V[F[:, 2]] - V[F[:, 0]], V[F[:, 3]] - V[F[:, 1]])
    if (nn * (m - V.mean(0))).sum() < 0: q.F, q.uv = F[:, ::-1], uv[:, ::-1]; q.lo = lambda t: (lambda e: (e[0], e[1][:, ::-1], e[2][:, ::-1]))(L0 if t > 160 else L1)
    q.rigid(f'foot{s}')
    # 鞋底：鞋身的地面投影外扩一圈
    q_ = np.linspace(0, 1, 21)[1:-1]; q_ = zb + (zt - zb) * (0.5 - 0.5 * np.cos(q_ * math.pi)); hx_ = wf(q_) * 0.96 + 0.0055; h = np.concatenate([[[ax(zb), c[2] + zb - 0.006]], np.stack([ax(q_) + hx_, c[2] + q_], 1), [[ax(zt), c[2] + zt + 0.006]], np.stack([ax(q_) - hx_, c[2] + q_], 1)[::-1]]); m = h.mean(0); h = resample(h, 40, True); h = (h * 2 + np.roll(h, 1, 0) + np.roll(h, -1, 0)) / 4
    rows = [(0.0, 0.94), (0.0, 1.0), (0.25, 1.02), (0.75, 1.02), (1.0, 1.0), (1.05, 0.90), (1.05, 0.02)]; P = np.array([[*(m + (e_ - m) * k), y] for y, k in rows for e_ in h]).reshape(len(rows), len(h), 3); zz = P[..., 1] - c[2]; yb = toe * ss(0.08, 0.2, zz) ** 2; SV = np.stack([P[..., 0], P[..., 2] * sole * 1.35 + yb, P[..., 1]], -1).reshape(-1, 3); k = len(h); i, j = np.meshgrid(np.arange(k), np.arange(len(rows) - 1)); i, j = i.ravel(), j.ravel(); i1 = (i + 1) % k; F = np.stack([j * k + i, (j + 1) * k + i, (j + 1) * k + i1, j * k + i1], 1); uv = np.stack([np.stack([i / k, j / 6], 1), np.stack([i / k, (j + 1) / 6], 1), np.stack([(i + 1) / k, (j + 1) / 6], 1), np.stack([(i + 1) / k, j / 6], 1)], 1)
    sp = Part(name + '_sole', SV, F, uv, (0.62, 0.05), tris=150, hard=False); sp.rigid(f'foot{s}'); return p, q, sp


def drape(surf, P0, dirs, S, off, down=0.25, sm=2):
    """从起点环 P0 沿表面往外走：S 为逐圈弧长；返回 (圈, 环, 3)"""
    P = P0.copy(); R = [P + surf.smoothN(P) * off(0.0)]; s0 = 0.0; mx = S[-1]
    for s1 in S[1:]:
        k = max(1, int((s1 - s0) / 0.006))
        for _ in range(k):
            N = surf.smoothN(P, 12); g = dirs + np.array([0, -down, 0]); d = g - N * (g * N).sum(1)[:, None]; d /= np.linalg.norm(d, axis=1)[:, None] + 1e-9; P = P + d * (s1 - s0) / k; P = np.array([surf.near(p)[0] for p in P])
        s0 = s1; N = surf.smoothN(P, 14); R.append(P + N * off(s1 / mx))
    return np.array(R)


def head_part(D, f, paint, dens=4.2, tris=2600, cut=-0.10, name='face', a=0.22):
    """头和脖子：柱面展开，脸部正面占的贴图更多"""
    H = D.H; J = H.J; HV = H.V; y0 = J['neck'][1] + cut; limb = D.limb; F = D.F[((HV[:, 1] > y0) & (limb < 0.4) & ~f.drop)[D.F].all(1)]; u, iv = np.unique(F, return_inverse=True); V = HV[u]; F = iv.reshape(-1, 4); zc = J['head'][2] - 0.004; th = np.arctan2(V[:, 0], V[:, 2] - zc); t = np.abs(th) / math.pi; w = a * t + (1 - a) * t * (2 - t); U = 0.5 + 0.5 * np.sign(th) * w; ey = f.c[1]; ys = np.linspace(y0, V[:, 1].max(), 200); d = 0.45 + 1.25 * ss(ey - 0.125, ey - 0.095, ys) * ss(ey + 0.085, ey + 0.05, ys); c = np.concatenate([[0], np.cumsum((d[1:] + d[:-1]) / 2 * np.diff(ys))]); tot = c[-1]; W_ = np.interp(V[:, 1], ys, c / tot); q = U[F]; bk = (V[F, 2] < zc).all(1) & (np.ptp(q, axis=1) > 0.5); q = np.where(bk[:, None] & (q < 0.5), q + 1, q); uv = np.stack([q, W_[F]], -1); k = 0.5 * (2 - a) / (math.pi * 0.086)
    p = Part(name, V, F, uv, (1 / k, tot / 1.70), paint, tris=tris, dens=dens, cls=1); p.zkey = lambda V: np.hypot(V[:, 0], V[:, 2] - zc); D.bind(p); p.W = mixw(p.W, {'head': np.ones(len(V))}, ss(J['head'][1] - 0.03, J['head'][1] + 0.05, V[:, 1] - 0.35 * np.maximum(0, V[:, 2] - J['head'][2]))); p.W = lively(p.W, f, V); return p


def hands(D, paint, dens=1.7, tris=520, up=0.05):
    """两只手，一直到手腕上方 up 处"""
    out = []
    for s, k in SIDE:
        H = D.H; J = H.J; d = nrm(J[f'hand{s}'] - J[f'fore{s}']); m = ((D.V - J[f'hand{s}']) @ d > -up) & (D.limb > 0.6) & (D.V[:, 0] * k > 0); F = D.F[m[D.F].all(1)]; uv = D.uv[m[D.F].all(1)]; u, iv = np.unique(F, return_inverse=True); p = Part('hand' + s, H.V[u], iv.reshape(-1, 4), uv, paint=paint, tris=tris, dens=dens, cls=1, keep=True); D.bind(p); out.append(p)
    return out


def lively(W, f, V):
    """给脸部顶点加上眼皮和眉毛的权重，从头骨那一份里分出来"""
    l, b = f.lidw(V), f.browk(V) * 0.9; b = b * (1 - l.sum(1, keepdims=True)); k = 1 - l.sum(1) - b.sum(1); return {**{n: w * k for n, w in W.items()}, 'lidL': l[:, 0], 'lidR': l[:, 1], 'browL': b[:, 0], 'browR': b[:, 1]}


def eyes(D, f, iris, lash='#2a1a18', **k):
    """眼球和睫毛；上睫毛跟着眼皮走"""
    import paint as A
    ev, ef = f.eyeballs(); q = f.uv(ev); img = iris[..., :3].astype(np.float32) / 255; a = Part('eyes', ev, ef, q[ef], (0.3, 0.3), lambda g: (g.fill(A.sample(img, g.u, g.v, False), 0.10), setattr(g, 'aok', 0.30), setattr(g, 'cav', 0.0)), tris=220, dens=6.0, cls=5, keep=True).rigid('head'); a.size = (0.3001, 0.3)
    lv, lf, lu, lw = f.lashes(**k); b = Part('lash', lv, lf, 0.5 + (lu[lf] - 0.5) * 0.2, (0.05, 0.05), lambda g: g.fill(lash, 0.6), tris=300, dens=1.0, cls=0, keep=True); b.W = {'head': 1 - lw.sum(1), 'lidL': lw[:, 0], 'lidR': lw[:, 1]}; return [a, b]


# —— 头发：沿头皮和空间生长的发束 ——
class Hair:
    def __init__(self, D, colliders=(), fr=0.062, side=0.0, nape=-0.055, front=None, vol=0.010, peak=0.005):
        """fr 发际线比眼睛高多少；vol 头发离头皮的厚度"""
        H = D.H; J = H.J; self.D = D; self.H = H; self.ey = (J['eyeL'][1] + J['eyeR'][1]) / 2; hv = D.headw > 0.6; top = J['headtop'][1]; self.C = np.array([0, self.ey + 0.022, J['head'][2] - 0.004]); F = D.F[hv[D.F].all(1)]; self.skull = Surf(D.V, F); self.vol = vol; self.cl = []; self.fr = fr; self.nape = nape; self.peak = peak; parts = [(D.V, D.F)] + [(p.V, p.F) for p in colliders]; V = np.concatenate([a for a, _ in parts]); b = 0; Fs = []
        for a, f in parts: f = f if f.shape[1] == 4 else np.concatenate([f, f[:, 2:]], 1); Fs.append(f + b); b += len(a)
        self.body = Surf(V, np.concatenate(Fs)); self.R = {}
    def dirv(self, th, ph): return np.array([math.sin(th) * math.cos(ph), math.sin(ph), math.cos(th) * math.cos(ph)])
    def on(self, th, ph, off=0.0):
        """头皮上的点：th 方位（0 前，+ 向角色左侧），ph 仰角"""
        d = self.dirv(th, ph); p = self.skull.out(self.C, d, 0.4); r = 0.1 if p is None else np.linalg.norm(p - self.C); r = max(r, 0.085 + 0.012 * max(0, math.sin(ph))) if ph > 0.1 else r; return self.C + d * (r + off)
    def line(self, th):
        """发际线仰角"""
        a = abs((th + math.pi) % TAU - math.pi); e = [(0, self.fr), (0.45, self.fr + 0.002), (0.85, self.fr - 0.020), (1.15, self.fr - 0.048), (1.45, 0.012), (1.75, 0.0), (2.2, -0.030), (math.pi, self.nape)]; y = np.interp(a, [x for x, _ in e], [y for _, y in e]) - 0.022 - self.peak * math.exp(-(a / 0.13) ** 2) + self.peak * 0.7 * math.exp(-((a - 0.62) / 0.20) ** 2) + 0.0011 * math.sin(a * 23) + 0.0009 * math.sin(a * 41 + 1); return math.atan2(y, 0.095)
    def grow(self, p, d, L, n=18, grav=0.10, drag=0.0, keep=0.012, curl=0.0, cf=6.0, ph=0.0, pull=None, outw=0.0, rng=None):
        """自由生长：受重力弯垂、不穿进身体。pull：(目标点, 强度)"""
        p = np.array(p, float); d = nrm(np.array(d, float)); st = L / n; P = [p.copy()]; ax = nrm(np.cross(d, [0, 1, 0.01])) 
        for i in range(n):
            t = i / n; g = np.array([0, -1., 0]); d = nrm(d * (1 - grav) + g * grav + (outw * np.array([p[0], 0, p[2]]) if outw else 0))
            if pull is not None: d = nrm(d + nrm(pull[0] - p) * pull[1])
            q = d + (np.array([math.cos(ph + t * cf), 0.25 * math.sin(ph + t * cf * 1.3), math.sin(ph + t * cf)]) * curl if curl else 0); p = p + nrm(q) * st; c, m = self.body.near(p); m2 = p - c; dist = np.linalg.norm(m2); sg = np.dot(m2, m); 
            if (sg < 0 or dist < keep) and np.linalg.norm(c + m * keep - p) < max(st * 2.5, keep * 1.6): p = c + m * keep; d = nrm(d - m * min(0, np.dot(d, m)))  # 离得太远说明找到的是眼窝里面，不理它
            P.append(p.copy())
        return np.array(P)
    def path(self, a, b, n=12, off=None, lift=0.0):
        """沿头皮从 a=(th,ph) 走到 b"""
        A, B_ = self.dirv(*a), self.dirv(*b); w = math.acos(np.clip(A @ B_, -1, 1)); P = []
        for i in range(n):
            t = i / (n - 1); d = (A * math.sin((1 - t) * w) + B_ * math.sin(t * w)) / math.sin(w) if w > 1e-4 else A; th, ph = math.atan2(d[0], d[2]), math.asin(np.clip(d[1], -1, 1)); P.append(self.on(th, ph, (self.vol if off is None else off) * math.sin(min(1, t * 2.5 + 0.12) * math.pi / 2) + lift * math.sin(t * math.pi)))
        return np.array(P)
    def add(self, P, w=0.012, h=0.006, tag='h', up=None, taper=(0.55, 1.0, 0.75, 0.05), n=None, twist=0.0, bone=None, col=0.0, k=7):
        """一束头发：P 曲线，w 半宽，h 半厚"""
        self.cl.append(dict(P=np.asarray(P, float), w=w, h=h, tag=tag, up=up, tp=taper, n=n, tw=twist, bone=bone, col=col, k=k)); return self
    def _mesh(self, c, n, k, ridge):
        P = resample(curve(c['P'])(np.linspace(0, 1, 40)), n + 1); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-9
        if c['up'] is not None: N = np.broadcast_to(np.asarray(c['up'], float), P.shape).copy() if not callable(c['up']) else np.array([c['up'](p) for p in P])
        else: N = np.array([nrm(p - self.C * [1, 1, 1] + np.array([0, 0.0, 0])) if p[1] > self.C[1] - 0.07 else nrm(p - self.body.near(p)[0] + 1e-6) for p in P])
        for _ in range(6): N = np.concatenate([(N[:1] * 2 + N[1:2]) / 3, (N[:-2] + N[1:-1] * 2 + N[2:]) / 4, (N[-1:] * 2 + N[-2:-1]) / 3])
        N -= T * (N * T).sum(1)[:, None]; N /= np.linalg.norm(N, axis=1)[:, None] + 1e-9; X = np.cross(T, N); t = np.linspace(0, 1, n + 1); tp = PchipInterpolator(np.linspace(0, 1, len(c['tp'])), c['tp'])(t); a = np.arange(k) / k * TAU; V = np.zeros((n + 1, k, 3)); rn = np.random.default_rng(len(c['P']) * 7 + int(abs(c['P'][0][0]) * 1e4)); rf = rn.random(k) - 0.5
        for i in range(n + 1):
            tw = c['tw'] * t[i]; cc, s_ = np.cos(a + 0), np.sin(a); x = cc * c['w'] * tp[i]; y = np.where(s_ > 0, s_, s_ * 0.55) * c['h'] * (0.35 + 0.65 * tp[i]) * min(1, tp[i] * 1.6 + 0.02); y = y * (1 + ridge * np.sin(a * 5 + 1.0) * 0.5 + ridge * rf); y -= 0.35 * (cc ** 2) * c['h'] * tp[i] * 0.6; V[i] = P[i] + X[i] * (x * math.cos(tw) - y * math.sin(tw))[:, None] + N[i] * (x * math.sin(tw) + y * math.cos(tw))[:, None]
        i, j = np.meshgrid(np.arange(k), np.arange(n)); i, j = i.ravel(), j.ravel(); i1 = (i + 1) % k; F = np.stack([j * k + i, (j + 1) * k + i, (j + 1) * k + i1, j * k + i1], 1); uv = np.stack([np.stack([i / k, j / n], 1), np.stack([i / k, (j + 1) / n], 1), np.stack([(i + 1) / k, (j + 1) / n], 1), np.stack([(i + 1) / k, j / n], 1)], 1); return V.reshape(-1, 3), F, uv, np.repeat(t, k)
    def build(self, name, paint, bones, seg=0.03, dens=2.0, variants=9, kl=6, thin=0.0065):
        """合成一个部件。所有发束共用几条贴图（variants），低模直接按较少的段数生成，远处那档再减半。bones(P)->权重字典"""
        Vs, Fs, Us, Ts, Tg, Cs, sh = [], [], [], [], [], [], []; b = 0; self.cl.sort(key=lambda c: -c['w']); variants = min(variants, len(self.cl)); at = lambda uv, v: np.stack([(uv[..., 0] * 0.92 + 0.04 + v) / variants, uv[..., 1]], -1)
        for ci, c in enumerate(self.cl): n = c['n'] or max(5, int(K.length(c['P']) / seg)); V, F, uv, t = self._mesh(c, n * 3, 16, 0.10); Vs.append(V); Fs.append(F + b); Us.append(at(uv, ci % variants)); Ts.append(t); sh.append(np.full(len(F), ci < variants)); Tg += [c['tag']] * len(V); Cs.append(np.full(len(V), c['col'])); b += len(V)
        memo = {}
        def low(lv):
            if lv in memo: return memo[lv]
            LV, LF, LU, sl = [], [], [], []; b = 0
            for ci, c in enumerate(self.cl):
                if lv and c['w'] < thin and ci >= variants: continue
                n = c['n'] or max(5, int(K.length(c['P']) / seg)); V, F, uv, t = self._mesh(c, max(3, int(n * 0.55)) if lv else n, 4 if lv else kl, 0); LV.append(V); LF.append(F + b); LU.append(at(uv, ci % variants)); b += len(V); sl.append(np.full(len(F), ci < variants))
            memo[lv] = ((np.concatenate(LV), np.concatenate(LF), np.concatenate(LU)), np.concatenate(sl)); return memo[lv]
        V, F, uv = np.concatenate(Vs), np.concatenate(Fs), np.concatenate(Us); mL = float(np.median([K.length(c['P']) for c in self.cl])); mw = float(np.mean([c['w'] for c in self.cl])) * 4.4; p = Part(name, V, F, uv, (mw * variants, mL), paint=paint, cls=2, dens=dens); p.t = np.concatenate(Ts); p.tag = np.array(Tg); p.attrs['cc'] = np.concatenate(Cs); p.tris = len(low(0)[0][1]) * 2; far = lambda tris: int(tris < p.tris * 0.8); p.lo = lambda tris: low(far(tris))[0]; p.sel = (np.concatenate(sh), lambda tris: low(far(tris))[1]); p.nvar = variants; p.noflip = True; p.W = bones(p) if bones else {'head': np.ones(len(V))}; return p
    def sweep(self, name, th, target, paint, start=None, lift=0.010, vol0=0.004, nu=72, nv=26, groove=0.0022, freq=30, tris=520, dens=1.0, seed=0, over=0.0, mid=None, end=None, **kw):
        """一大片贴头梳拢的头发：从发际线（th 范围）梳向 target 点（世界坐标）"""
        T = nrm(target - self.C); rng = np.random.default_rng(seed); ph = rng.random(6) * 6
        def fn(u, v):
            P = []
            for a, t in zip(u, v):
                t0 = th[0] + (th[1] - th[0]) * a; e0 = (self.line(t0) if start is None else start(t0)); A_ = self.dirv(t0, e0); w = math.acos(np.clip(A_ @ T, -0.999, 0.999)); s_ = min(t, 0.999); d = (A_ * math.sin((1 - s_) * w) + T * math.sin(s_ * w)) / math.sin(w); q = self.on(math.atan2(d[0], d[2]), math.asin(np.clip(d[1], -1, 1)), 0); r = np.linalg.norm(q - self.C); g_ = groove * (math.sin(a * freq * TAU + ph[0] + 1.2 * math.sin(a * 9 + ph[1])) * 0.6 + math.sin(a * freq * 2.3 * TAU + ph[2]) * 0.4); lf = lift(a) if callable(lift) else lift; o = vol0 + self.vol * min(1, t * 6 + 0.10) + lf * math.sin(min(1, t * 1.5) * math.pi) ** 0.8 * (1 - 0.5 * t) + g_ * min(1, t * 5 + 0.1); P.append(self.C + d * (r + o))
            return np.array(P)
        V, F, uv = grid(fn, nu, nv); L = float(np.mean([K.length(V[i::nu + 1]) for i in range(0, nu + 1, 12)])); W0 = K.length(V[(nu + 1) * (nv // 3):(nu + 1) * (nv // 3) + nu + 1]); p = Part(name, V, F, uv, (W0, L), paint=paint, tris=tris, dens=dens, cls=2, **kw); p.vv = np.repeat(np.arange(nv + 1) / nv, nu + 1); return p.rigid('head')
    def curtain(self, name, th, L, paint, ng=11, nu=84, nv=60, off=0.014, start=0.55, groove=0.004, freq=22, tris=900, dens=1.0, seed=1, rag=0.16, side=0.25, wave=0.010, narrow=0.0, width=0.16, pk=0.12, keep=0.014, flick=0.02, curl=0.02, back=0.10, vol=0.012, **kw):
        """披在背后的大片长发：几条引导线沿头皮再沿背部垂下，中间插值"""
        rng = np.random.default_rng(seed); G_ = []; xs = np.linspace(-1, 1, ng)
        for x in xs:
            a = math.pi + x * (th / 2); st = start(x) if callable(start) else start; top = [self.on(a, e, off * 0.4 + vol * math.sin(min(1, i / 3) * math.pi / 2)) for i, e in enumerate(np.linspace(st, -0.30, 6))]; d = nrm(np.array([math.sin(a) * (0.10 - narrow), -1.0, math.cos(a) * back])); g_ = self.grow(top[-1], d, (L(x) if callable(L) else L), 34, grav=0.06, keep=keep, pull=(np.array([x * width, top[-1][1] - (L(x) if callable(L) else L) * 1.05, self.C[2] - 0.20 - 0.04 * (1 - x * x)]), pk)); q = np.concatenate([top, g_[1:]]); q = resample(q, nv + 1); 
            for _ in range(8): q[1:-1] = (q[:-2] + q[1:-1] * 2 + q[2:]) / 4
            G_.append(q)
        G_ = np.array(G_)
        for _ in range(3): G_[1:-1] = (G_[:-2] + G_[1:-1] * 2 + G_[2:]) / 4
        cs = CubicSpline(xs, G_, axis=0); u = np.linspace(-1, 1, nu + 1); S_ = cs(u); ph = rng.random(8) * 6; zig = rag * (0.5 + 0.5 * np.sin(u * 13 + ph[0])) * (0.6 + 0.4 * np.sin(u * 31 + ph[1])) + rag * 0.35 * np.abs(((u * 9 + ph[2]) % 1) - 0.5) * 2; V = np.zeros((nv + 1, nu + 1, 3)); vv = np.linspace(0, 1, nv + 1)
        for i in range(nu + 1):
            q = S_[i]; t = np.linspace(0, 1 - zig[i], nv + 1); V[:, i] = np.stack([np.interp(t, vv, q[:, k]) for k in range(3)], 1)
        X = np.gradient(V, axis=1); T = np.gradient(V, axis=0); N = np.cross(X, T); N /= np.linalg.norm(N, axis=2)[..., None] + 1e-9; c = V - self.C; sg = np.sign((N * c).sum(2)).mean(); N *= 1 if sg >= 0 else -1; U_, VV = np.meshgrid(u, vv); g_ = groove * (0.6 * np.sin(U_ * freq + ph[3] + 0.9 * np.sin(U_ * 7 + VV * 2.5 + ph[4])) + 0.4 * np.sin(U_ * freq * 2.4 + ph[5] + VV * 2)) * ss(0.02, 0.25, VV); wv = wave * np.sin(U_ * 3.1 + ph[6] + VV * 6.5) * ss(0.35, 1, VV) + flick * ss(0.75, 1.0, VV) ** 2; V = V + N * (g_ + wv)[..., None]; V = V.reshape(-1, 3); i, j = np.meshgrid(np.arange(nu), np.arange(nv)); i, j = i.ravel(), j.ravel(); k = nu + 1; F = np.stack([j * k + i, j * k + i + 1, (j + 1) * k + i + 1, (j + 1) * k + i], 1); uv = np.stack([np.stack([i / nu, j / nv], 1), np.stack([(i + 1) / nu, j / nv], 1), np.stack([(i + 1) / nu, (j + 1) / nv], 1), np.stack([i / nu, (j + 1) / nv], 1)], 1)
        if (normals(V, F) * N.reshape(-1, 3)).sum() < 0: F, uv = F[:, ::-1], uv[:, ::-1]
        W0 = K.length(V.reshape(nv + 1, nu + 1, 3)[nv // 2]); p = Part(name, V, F, uv, (W0, float(K.length(S_[nu // 2]))), paint=paint, tris=tris, dens=dens, cls=2, **kw); p.vv = np.repeat(vv, nu + 1); return p
    def cap(self, name, paint, off=0.006, tris=420, dens=0.8, low=0.0):
        """贴头皮的底层头发，防止露出头皮"""
        def fld(V): d = V - self.C; th = np.arctan2(d[:, 0], d[:, 2]); ph = np.arctan2(d[:, 1], np.hypot(d[:, 0], d[:, 2])); return np.minimum((ph - np.array([self.line(a) for a in th]) + low) * 0.1, (V[:, 1] - self.ey + 0.075))
        ears = lambda V: (np.abs(V[:, 0]) - 0.0)
        p = shell(self.D, name, fld, off=off, sm=8, sub=0, paint=paint, tris=tris, dens=dens, cls=2); d = p.V - self.C; r = np.linalg.norm(d, axis=1); p.V = self.C + d * (np.maximum(r, 0.085) / r)[:, None]; p.W = {'head': np.ones(len(p.V))}; return p
