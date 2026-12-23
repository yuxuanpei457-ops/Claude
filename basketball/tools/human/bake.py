"""From a person made of many fine parts to a light mesh with one small picture: unwrap, project, light.

The picture holds colour and light together. Everybody in the hall sits under the same lamps and looks at the same bright floor, so
the soft shadows under a chin, between folds or below folded arms can be painted once and for all."""
import numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import distance_transform_edt, median_filter
import cloth, skin
from people import closest

KEY = np.array([0, .74, .67]); KEY /= np.linalg.norm(KEY)          # the lamps hang over the court, in front of everybody
def light(d):
    """how bright the hall is in direction d (seen by somebody who looks along +z at the court)"""
    k = np.clip(d@KEY, 0, 1); f = np.clip(d[:, 2]*.97-d[:, 1]*.24, 0, 1); return .20+.16*np.clip(d[:, 1], 0, 1)+1.9*k**4+.42*f**3
class Rays:
    def __init__(self, meshes):
        import trimesh
        from trimesh.ray.ray_pyembree import RayMeshIntersector
        o, V, F = 0, [], []
        for v, t in meshes: V.append(v); F.append(t+o); o += len(v)
        self.V, self.F = np.concatenate(V), np.concatenate(F); self.I = RayMeshIntersector(trimesh.Trimesh(self.V, self.F, process=False))
def lit(R, p, n, rays=32, lift=.004, seed=1):
    """light that arrives at points p with normals n, 1 = straight below the lamps with nothing in the way"""
    r = np.random.default_rng(seed); acc = np.zeros(len(p)); a = np.where(np.abs(n[:, [1]]) < .9, [[0, 1., 0]], [[1., 0, 0]]); e1 = np.cross(n, a); e1 /= np.linalg.norm(e1, axis=1)[:, None]; e2 = np.cross(n, e1); g = (1+5**.5)/2; o = p+n*lift; ph0 = r.random(len(p))*2*np.pi
    for i in range(rays):
        u = (i+r.random(len(p)))/rays; ph = 2*np.pi*(i/g % 1)+ph0; s, c = np.sqrt(u), np.sqrt(1-u); d = e1*(s*np.cos(ph))[:, None]+e2*(s*np.sin(ph))[:, None]+n*c[:, None]; acc += light(d)*~R.I.intersects_any(o, d)
    return acc/rays/FULL
def _full():
    r = np.random.default_rng(5); u, w = r.random(200000), r.random(200000)*2*np.pi; s, c = np.sqrt(u), np.sqrt(1-u); a = np.cross(KEY, [1., 0, 0]); a /= np.linalg.norm(a); b = np.cross(KEY, a); return light(a*(s*np.cos(w))[:, None]+b*(s*np.sin(w))[:, None]+KEY*c[:, None]).mean()
FULL = _full()

def nearest(p, v, t, k=10):
    """nearest point of a triangle mesh: triangle, barycentric weights"""
    c = v[t].mean(1); _, i = cKDTree(c).query(p, k=min(k, len(t)), workers=-1); q, b = closest(p[:, None], v[t[i, 0]], v[t[i, 1]], v[t[i, 2]]); j = ((q-p[:, None])**2).sum(2).argmin(1); e = np.arange(len(p)); return i[e, j], b[e, j]

def unwrap(parts, size, pad=3):
    """parts: [(v, t, density)] -> [(source vertex, triangles, uv 0..1 with v up)]"""
    import xatlas
    A = xatlas.Atlas()
    for v, t, d in parts: A.add_mesh((v*d).astype(np.float32), t.astype(np.uint32))
    co, po = xatlas.ChartOptions(), xatlas.PackOptions(); co.max_iterations = 2; co.normal_deviation_weight = 1.2; co.max_cost = 3.0; po.padding = pad; po.resolution = size; po.bilinear = True; po.rotate_charts = True; po.bruteForce = True
    A.generate(co, po); k = max(A.width, A.height); out = []
    for i in range(len(parts)): m, t, uv = A.get_mesh(i); q = uv*[A.width, A.height]/k; out.append((m.astype(np.int64), t.astype(np.int64), np.stack([q[:, 0], 1-q[:, 1]], 1)))
    return out, A.utilization if np.isscalar(A.utilization) else A.utilization[0]

def bake(low, high, scene, size, over=2, rays=20, dark=.06):
    """low: [(v, n, uv, t)] in one cell; high: [(v, n, t, attributes, colour function)] part for part; scene: everything that throws shadows.
    Returns (size, size, 3) light x colour (linear) and (size, size) how much of the instance's colour it takes"""
    S = size*over; col = np.zeros((S, S, 3)); tin = np.zeros((S, S)); hit = np.zeros((S, S), bool); E = np.zeros((S, S), np.float32)
    for (v, n, uv, t), (hv, hn, ht, ha, fn) in zip(low, high):
        if not len(t): continue
        A, m = skin.posmap(uv, t, np.concatenate([v, n], 1), t, S); y, x = np.nonzero(m); a = A[y, x]; q = a[:, :3]; j, b = nearest(q, hv, ht); g = lambda w: (w[ht[j]]*b[:, :, None]).sum(1)
        P, N = g(hv), g(hn); N /= np.maximum(np.linalg.norm(N, axis=1), 1e-9)[:, None]; flip = (N*a[:, 3:6]).sum(1) < 0; N[flip] *= -1; c, w = fn(g(ha), P, N); e = lit(scene, P, N, rays, seed=len(ht)); bad = e < .05; ok = np.nonzero(~bad)[0]
        if bad.any() and len(ok): e[bad] = np.maximum(.8*e[ok[cKDTree(P[ok]).query(P[bad], k=6)[1]]].mean(1), .10)          # a point that is stuck inside something else is as bright as its surroundings
        col[y, x] = c; E[y, x] = np.maximum(e, dark); tin[y, x] = w; hit |= m
    d, i = distance_transform_edt(~hit, return_indices=True); E = E[tuple(i)]; E = np.maximum(E, .7*median_filter(E, 9)); col *= E[..., None]          # single dark points are errors, not shadows
    near = d < 5*over; col[near] = col[tuple(i[:, near])]; tin[near] = tin[tuple(i[:, near])]; box = lambda a: a.reshape(size, over, size, over, -1).mean((1, 3)); return box(col), box(tin)[..., 0]
