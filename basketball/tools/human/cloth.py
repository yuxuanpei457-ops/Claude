"""Garments: cut a pattern around a body, drape it with a small position-based cloth simulation, unwrap it.

Everything is in metres, y up, z forward, in the sculpted bind pose of the body."""
import numpy as np
from numba import njit
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter
import scipy.sparse as sp, scipy.sparse.linalg as spl

def tri(q): return np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
def vnormals(v, t):
    n = np.zeros_like(v); f = np.cross(v[t[:, 1]]-v[t[:, 0]], v[t[:, 2]]-v[t[:, 0]])
    for k in range(3): np.add.at(n, t[:, k], f)
    return n/np.maximum(np.linalg.norm(n, axis=1), 1e-12)[:, None]
def sm(a, b, x): t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)

class SDF:
    """signed distance to a body surface on a regular grid (positive outside)"""
    def __init__(self, v, t, lo, hi, h=0.005, smooth=0.0):
        n = vnormals(v, t); P, N = [], []
        a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]; L = np.max([np.linalg.norm(b-a, axis=1), np.linalg.norm(c-a, axis=1), np.linalg.norm(c-b, axis=1)], axis=0)
        k = np.clip(np.ceil(L/(h*0.8)).astype(int), 1, 12)
        for m in np.unique(k):
            s = k == m; g = [((i+1/3)/m, (j+1/3)/m) for i in range(m) for j in range(m-i)]+[((i+2/3)/m, (j+2/3)/m) for i in range(m-1) for j in range(m-1-i)]
            for u, w in g:
                P.append(a[s]*(1-u-w)+b[s]*u+c[s]*w); N.append(n[t[s, 0]]*(1-u-w)+n[t[s, 1]]*u+n[t[s, 2]]*w)
        P, N = np.concatenate(P), np.concatenate(N); self.lo, self.h = np.asarray(lo, float), h
        self.dim = tuple(np.ceil((np.asarray(hi)-lo)/h).astype(int)+1)
        T = cKDTree(P); ax = [lo[i]+np.arange(self.dim[i])*h for i in range(3)]
        def dist(G):
            d, i = T.query(G, k=4, workers=-1); s = ((G[:, None]-P[i])*N[i]).sum(2).mean(1); return np.sign(s)*np.where(d[:, 0] < h*0.7, np.abs(s), d[:, 0])
        # coarse everywhere, fine only near the surface
        H = h*4; cd = tuple(np.ceil((np.asarray(hi)-lo)/H).astype(int)+2); C = dist(np.stack(np.meshgrid(*[lo[i]+np.arange(cd[i])*H for i in range(3)], indexing='ij'), -1).reshape(-1, 3)).reshape(cd)
        from scipy.ndimage import map_coordinates
        G = np.stack(np.meshgrid(*[np.arange(self.dim[i])/4 for i in range(3)], indexing='ij')); f = map_coordinates(C, G, order=1, mode='nearest'); near = np.abs(f) < 0.045
        I = np.argwhere(near); f[near] = dist(np.stack([ax[0][I[:, 0]], ax[1][I[:, 1]], ax[2][I[:, 2]]], 1)); self.f = f.astype(np.float64)
        if smooth: self.f = gaussian_filter(self.f, smooth/h)
    def __call__(self, p):
        return sample(self.f, self.lo, self.h, np.ascontiguousarray(p, dtype=np.float64))
    def grad(self, p, e=0.004):
        g = np.stack([self(p+e*np.eye(3)[k])-self(p-e*np.eye(3)[k]) for k in range(3)], 1); return g/np.maximum(np.linalg.norm(g, axis=1), 1e-9)[:, None]

@njit(cache=True)
def _s(f, lo, h, x, y, z):
    a = (x-lo[0])/h; b = (y-lo[1])/h; c = (z-lo[2])/h
    a = min(max(a, 0.0), f.shape[0]-1.001); b = min(max(b, 0.0), f.shape[1]-1.001); c = min(max(c, 0.0), f.shape[2]-1.001)
    i, j, k = int(a), int(b), int(c); a -= i; b -= j; c -= k
    return ((f[i,j,k]*(1-a)+f[i+1,j,k]*a)*(1-b)+(f[i,j+1,k]*(1-a)+f[i+1,j+1,k]*a)*b)*(1-c)+((f[i,j,k+1]*(1-a)+f[i+1,j,k+1]*a)*(1-b)+(f[i,j+1,k+1]*(1-a)+f[i+1,j+1,k+1]*a)*b)*c
@njit(cache=True)
def sample(f, lo, h, p):
    o = np.empty(len(p))
    for i in range(len(p)): o[i] = _s(f, lo, h, p[i,0], p[i,1], p[i,2])
    return o

def clip(v, t, f):
    """keep the part of a triangle mesh where f >= 0, cutting triangles exactly on f = 0"""
    v, f, new, out = list(map(np.array, v)), list(f), {}, []
    def cut(a, b):
        k = (min(a, b), max(a, b))
        if k not in new:
            s = f[a]/(f[a]-f[b]); v.append(v[a]*(1-s)+v[b]*s); f.append(0.0); new[k] = len(v)-1
        return new[k]
    for a, b, c in t:
        p = [f[a] >= 0, f[b] >= 0, f[c] >= 0]; n = sum(p)
        if n == 3: out.append((a, b, c))
        elif n == 1:
            while not p[0]: a, b, c = b, c, a; p = p[1:]+p[:1]
            out.append((a, cut(a, b), cut(a, c)))
        elif n == 2:
            while p[0]: a, b, c = b, c, a; p = p[1:]+p[:1]
            x, y = cut(a, b), cut(a, c); out += [(x, b, c), (x, c, y)]
    t = np.array(out); u, inv = np.unique(t, return_inverse=True)
    return np.array(v)[u], inv.reshape(t.shape)

def components(nv, t):
    A = sp.coo_matrix((np.ones(len(t)*3), (t.ravel(), np.roll(t, 1, 1).ravel())), (nv, nv)); return sp.csgraph.connected_components(A, False)[1]
def largest(v, t):
    c = components(len(v), t); k = np.bincount(c[t[:, 0]]).argmax(); t = t[c[t[:, 0]] == k]; u, inv = np.unique(t, return_inverse=True); return v[u], inv.reshape(t.shape)

def remesh(v, t, size, iters=8):
    import pymeshlab as ml
    ms = ml.MeshSet(); ms.add_mesh(ml.Mesh(v, t.astype(np.int32)))
    ms.meshing_merge_close_vertices(threshold=ml.PercentageValue(0.02))
    ms.meshing_isotropic_explicit_remeshing(iterations=iters, targetlen=ml.PureValue(size), checksurfdist=False, featuredeg=60)
    m = ms.current_mesh(); return m.vertex_matrix().copy(), m.face_matrix().astype(np.int64).copy()

def edges_of(t):
    e = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1); u, inv, cnt = np.unique(e, axis=0, return_inverse=True, return_counts=True)
    return u, inv.ravel(), cnt
def bends_of(t):
    u, inv, cnt = edges_of(t); opp = np.concatenate([t[:, 2], t[:, 0], t[:, 1]]); o = np.argsort(inv, kind='stable'); st = np.concatenate([[0], np.cumsum(cnt)]); k = np.nonzero(cnt == 2)[0]
    return np.stack([opp[o[st[k]]], opp[o[st[k]+1]]], 1)
def boundary_loops(t):
    u, inv, cnt = edges_of(t); b = set(map(tuple, u[cnt == 1])); nx = {}
    for a, c in np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]):
        if (min(a, c), max(a, c)) in b: nx.setdefault(int(a), []).append(int(c))
    loops = []
    while nx:
        s = next(iter(nx)); l = [s]; c = nx[s].pop();
        if not nx[s]: del nx[s]
        while c != s and c in nx:
            l.append(c); n = nx[c].pop()
            if not nx[c]: del nx[c]
            c = n
        loops.append(np.array(l))
    return sorted(loops, key=len, reverse=True)
def smooth(v, t, it, lam=0.5, fixed=None, keep=False):
    """Laplacian (keep=False) or Taubin smoothing"""
    u, _, _ = edges_of(t); n = len(v); A = sp.coo_matrix((np.ones(len(u)*2), (np.r_[u[:, 0], u[:, 1]], np.r_[u[:, 1], u[:, 0]])), (n, n)).tocsr(); d = np.asarray(A.sum(1)).ravel(); d[d == 0] = 1
    v = v.copy()
    for i in range(it*(2 if keep else 1)):
        l = (lam if not keep or i % 2 == 0 else -lam*1.04)*((A@v)/d.reshape((-1,)+(1,)*(v.ndim-1))-v)
        if fixed is not None: l[fixed] = 0
        v += l
    return v

@njit(cache=True)
def _drape(x, w, e, el, ks, kc, b, bl, kb, f, lo, h, eps, side, g, steps, iters, damp, dt, maxstretch):
    n = len(x); v = np.zeros_like(x); p = x.copy()
    for s in range(steps):
        for i in range(n):
            if w[i] == 0: p[i] = x[i]; continue
            v[i, 1] -= g*dt
            for k in range(3): v[i, k] *= damp; p[i, k] = x[i, k]+v[i, k]*dt
        for it in range(iters):
            for j in range(len(e)):
                a, c = e[j, 0], e[j, 1]; wa, wc = w[a], w[c]
                if wa+wc == 0: continue
                dx, dy, dz = p[a,0]-p[c,0], p[a,1]-p[c,1], p[a,2]-p[c,2]; L = (dx*dx+dy*dy+dz*dz)**0.5+1e-12; k = ks if L > el[j] else kc
                q = k*(L-el[j])/L/(wa+wc)
                p[a,0] -= wa*q*dx; p[a,1] -= wa*q*dy; p[a,2] -= wa*q*dz; p[c,0] += wc*q*dx; p[c,1] += wc*q*dy; p[c,2] += wc*q*dz
            for j in range(len(b)):
                a, c = b[j, 0], b[j, 1]; wa, wc = w[a], w[c]
                if wa+wc == 0: continue
                dx, dy, dz = p[a,0]-p[c,0], p[a,1]-p[c,1], p[a,2]-p[c,2]; L = (dx*dx+dy*dy+dz*dz)**0.5+1e-12
                if L >= bl[j]: continue
                q = kb*(L-bl[j])/L/(wa+wc)
                p[a,0] -= wa*q*dx; p[a,1] -= wa*q*dy; p[a,2] -= wa*q*dz; p[c,0] += wc*q*dx; p[c,1] += wc*q*dy; p[c,2] += wc*q*dz
            for i in range(n):
                if w[i] == 0: continue
                if side[i] != 0 and p[i,0]*side[i] < 0.0015: p[i,0] = side[i]*0.0015
                d = _s(f, lo, h, p[i,0], p[i,1], p[i,2])
                if d < eps[i]:
                    q = 0.004; gx = _s(f,lo,h,p[i,0]+q,p[i,1],p[i,2])-_s(f,lo,h,p[i,0]-q,p[i,1],p[i,2]); gy = _s(f,lo,h,p[i,0],p[i,1]+q,p[i,2])-_s(f,lo,h,p[i,0],p[i,1]-q,p[i,2]); gz = _s(f,lo,h,p[i,0],p[i,1],p[i,2]+q)-_s(f,lo,h,p[i,0],p[i,1],p[i,2]-q)
                    L = (gx*gx+gy*gy+gz*gz)**0.5+1e-12; c = (eps[i]-d)/L; p[i,0] += gx*c; p[i,1] += gy*c; p[i,2] += gz*c
                    if it == iters-1:                       # friction against the body
                        mu = 0.35
                        for k in range(3): p[i,k] += (x[i,k]-p[i,k])*mu
        for i in range(n):
            for k in range(3): v[i,k] = (p[i,k]-x[i,k])/dt; x[i,k] = p[i,k]
    return x

def drape(v, t, sdf, pinned, scale=None, eps=0.005, side=None, ks=1.0, kc=0.35, kb=0.06, g=9.81, steps=500, iters=12, damp=0.985, dt=1/90, rest_v=None):
    """scale(mid points, unit edge directions) -> how much longer than the pattern each thread is cut"""
    R = v if rest_v is None else rest_v
    e, _, _ = edges_of(t); b = bends_of(t); rng = np.random.default_rng(3); e = e[rng.permutation(len(e))]; b = b[rng.permutation(len(b))]
    el = np.linalg.norm(R[e[:, 0]]-R[e[:, 1]], axis=1); bl = np.linalg.norm(R[b[:, 0]]-R[b[:, 1]], axis=1)
    if scale is not None:
        for E, L in ((e, el), (b, bl)): d = R[E[:, 1]]-R[E[:, 0]]; L *= scale((R[E[:, 0]]+R[E[:, 1]])/2, d/np.maximum(np.linalg.norm(d, axis=1), 1e-9)[:, None])
    w = np.where(pinned, 0.0, 1.0); eps = np.broadcast_to(np.asarray(eps, float), (len(v),)).copy(); side = np.zeros(len(v)) if side is None else side.astype(float)
    return _drape(v.copy(), w, e, el, ks, kc, b, bl, kb, sdf.f, sdf.lo, sdf.h, eps, side, g, steps, iters, damp, dt, 1.02)

def arap_uv(v, t, uv0, iters=30):
    """near-isometric flattening (as-rigid-as-possible), so prints on the cloth keep their shape; metres in, metres out"""
    n = len(v); e1 = v[t[:, 1]]-v[t[:, 0]]; e2 = v[t[:, 2]]-v[t[:, 0]]; l1 = np.linalg.norm(e1, axis=1); X = e1/np.maximum(l1, 1e-12)[:, None]; N = np.cross(e1, e2); N /= np.maximum(np.linalg.norm(N, axis=1), 1e-15)[:, None]; Y = np.cross(N, X)
    P = np.stack([np.zeros((len(t), 2)), np.stack([l1, np.zeros(len(t))], 1), np.stack([(e2*X).sum(1), (e2*Y).sum(1)], 1)], 1)
    cot = []
    for k in range(3):
        a, b, c = P[:, k], P[:, (k+1) % 3], P[:, (k+2) % 3]; u, w = b-a, c-a; cr = np.abs(u[:, 0]*w[:, 1]-u[:, 1]*w[:, 0]); cot.append(np.clip((u*w).sum(1)/np.maximum(cr, 1e-12), 0.02, 20))
    I, J, Wt = [], [], []
    for k in range(3): i, j = t[:, (k+1) % 3], t[:, (k+2) % 3]; I += [i, j]; J += [j, i]; Wt += [cot[k], cot[k]]
    A = sp.coo_matrix((np.concatenate(Wt), (np.concatenate(I), np.concatenate(J))), (n, n)).tocsr(); L = sp.diags(np.asarray(A.sum(1)).ravel())-A; L = L+sp.diags(np.full(n, 1e-9)); solve = spl.factorized(L.tocsc())
    uv = uv0.copy()
    for _ in range(iters):
        S = np.zeros((len(t), 2, 2))
        for k in range(3): i, j = (k+1) % 3, (k+2) % 3; du = uv[t[:, i]]-uv[t[:, j]]; dp = P[:, i]-P[:, j]; S += cot[k][:, None, None]*du[:, :, None]*dp[:, None, :]
        a, b = S[:, 0, 0]+S[:, 1, 1], S[:, 1, 0]-S[:, 0, 1]; r = np.maximum(np.hypot(a, b), 1e-15); c, s = a/r, b/r; R = np.stack([np.stack([c, -s], 1), np.stack([s, c], 1)], 1)
        B = np.zeros((n, 2))
        for k in range(3): i, j = (k+1) % 3, (k+2) % 3; q = cot[k][:, None]*np.einsum('nij,nj->ni', R, P[:, i]-P[:, j]); np.add.at(B, t[:, i], q); np.add.at(B, t[:, j], -q)
        m = uv.mean(0); uv = np.stack([solve(B[:, 0]), solve(B[:, 1])], 1); uv += m-uv.mean(0)
    return uv
