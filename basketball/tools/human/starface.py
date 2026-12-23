"""The three photo heads get a face that moves.

They are closed shells with the eyes and the lips painted on. Here the shell becomes finer around the eyes and the mouth, is cut open along
the line between the lips and gets a mouth behind it; then every point takes over how the same place of a MakeHuman face moves (face.py).
The lids come down over the painted eyes, and the iris slides between them when he looks to the side."""
import json, os
import numpy as np
from scipy.interpolate import RBFInterpolator
from scipy.spatial import cKDTree
import cloth, face, skin, stars
from cloth import sm
from people import Part, tri
from rig import DI

# read off the pictures, in the units of the head models. eyes: his right one, then his left one, each with the edge of the upper and of the lower lid
# from corner to corner; line: where the lips meet; edge: middle of the upper edge of the upper lip and of the lower edge of the lower lip
MARK = dict(
    curry=dict(eyes=[([(-.359, .021), (-.323, .043), (-.291, .066), (-.259, .0755), (-.226, .077), (-.194, .0755), (-.162, .063), (-.130, .040), (-.097, .0175)], [(-.359, .021), (-.323, .0174), (-.291, .0065), (-.259, .0013), (-.226, -.0006), (-.194, 0), (-.162, .0045), (-.130, .011), (-.097, .0175)]),
                     ([(.163, .0175), (.195, .040), (.227, .066), (.266, .077), (.305, .0787), (.3435, .0755), (.382, .064), (.421, .043), (.450, .0175)], [(.163, .0175), (.195, .014), (.227, .006), (.266, .0006), (.305, -.0006), (.3435, 0), (.382, .004), (.421, .012), (.450, .0175)])],
               line=[(-.193, -.560), (-.158, -.553), (-.108, -.544), (-.058, -.540), (.002, -.537), (.042, -.538), (.102, -.537), (.162, -.541), (.222, -.550), (.277, -.562)], edge=(-.497, -.632)),
    sga=dict(eyes=[([(-.415, .131), (-.380, .147), (-.347, .1635), (-.315, .173), (-.283, .1765), (-.2506, .172), (-.218, .158), (-.186, .138), (-.160, .118)], [(-.415, .131), (-.380, .1165), (-.347, .105), (-.315, .098), (-.283, .097), (-.2506, .102), (-.218, .111), (-.186, .116), (-.160, .118)]),
                   ([(.162, .1365), (.1945, .164), (.2268, .180), (.2655, .190), (.304, .1945), (.343, .190), (.3816, .179), (.414, .1674), (.436, .160)], [(.162, .1365), (.1945, .133), (.2268, .1268), (.2655, .122), (.304, .1197), (.343, .1216), (.3816, .130), (.414, .148), (.436, .160)])],
             line=[(-.235, -.508), (-.188, -.522), (-.138, -.526), (-.078, -.527), (-.018, -.534), (.037, -.541), (.082, -.532), (.142, -.519), (.202, -.512), (.262, -.509), (.307, -.504)], edge=(-.430, -.682)),
    wemby=dict(eyes=[([(-.4016, -.011), (-.3726, .018), (-.340, .036), (-.3016, .0439), (-.263, .0458), (-.2306, .0439), (-.198, .032), (-.166, .005), (-.1306, -.016)], [(-.4016, -.011), (-.3726, -.014), (-.340, -.0187), (-.3016, -.0206), (-.263, -.0206), (-.2306, -.0206), (-.198, -.0187), (-.166, -.017), (-.1306, -.016)]),
                     ([(.2426, -.014), (.2716, -.0013), (.304, .0245), (.336, .0458), (.375, .0548), (.4135, .0523), (.446, .040), (.4716, .0277), (.491, .0116)], [(.2426, -.014), (.2716, -.0129), (.304, -.016), (.336, -.0174), (.375, -.016), (.4135, -.011), (.446, -.0013), (.4716, .007), (.491, .0116)])],
               line=[(-.163, -.578), (-.118, -.576), (-.068, -.571), (-.018, -.567), (.042, -.562), (.082, -.561), (.142, -.564), (.202, -.570), (.262, -.576), (.312, -.583)], edge=(-.468, -.690)))
NAMES = list(face.SHAPES)+['side', 'up']          # the last two: the painted iris for one radian of looking to his left and up

def halve(v, t, A, u, inv, cut, s):
    """split the marked edges u[cut] at the share s of their length and the triangles with them; neighbours stay joined (the way of stars.refine)"""
    mid = -np.ones(len(u), int); mid[cut] = len(v)+np.arange(cut.sum()); a, b = u[cut].T; mix = lambda q: np.concatenate([q, q[a]*(1-s[cut]).reshape(-1, *[1]*(q.ndim-1))+q[b]*s[cut].reshape(-1, *[1]*(q.ndim-1))]); v = mix(v); A = {k: mix(q) for k, q in A.items()}; out = []
    for (p, q, r), (i, j, k) in zip(t.tolist(), mid[inv].tolist()):
        n = (i >= 0)+(j >= 0)+(k >= 0)
        if n == 0: out.append((p, q, r)); continue
        if n == 3: out += [(p, i, k), (i, q, j), (k, j, r), (i, j, k)]; continue
        while not (i >= 0 and k < 0): p, q, r, i, j, k = q, r, p, j, k, i
        if n == 1: out += [(p, i, r), (i, q, r)]
        else: out += [(i, q, j), (p, i, j), (p, j, r)]
    return v, np.array(out), A
def joined(v, r=1.5e-4, apart=None):
    """number of the place of every corner: corners of the mesh closer than r are one place (seams of the picture); apart: +1/-1 are never joined"""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    e = cKDTree(v).query_pairs(r, output_type='ndarray')
    if apart is not None: e = e[apart[e[:, 0]]*apart[e[:, 1]] >= 0]
    return connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(len(v), len(v))), directed=False)[1]
def mean_by(g, a): n = np.bincount(g); f = a.reshape(len(a), -1); return np.stack([np.bincount(g, f[:, i])/n for i in range(f.shape[1])], 1)[g].reshape(a.shape)
def edges(t): e = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1); u, inv = np.unique(e, axis=0, return_inverse=True); return u, inv.reshape(3, -1).T
def bary(p, a, b, c):
    v0, v1, v2 = b-a, c-a, p-a; d00, d01, d11, d20, d21 = [(x*y).sum(-1) for x, y in ((v0, v0), (v0, v1), (v1, v1), (v2, v0), (v2, v1))]; den = d00*d11-d01*d01; den = np.where(np.abs(den) < 1e-18, 1e-18, den); y = (d11*d20-d01*d21)/den; z = (d00*d21-d01*d20)/den; return np.stack([1-y-z, y, z], -1)
def front(v, t, xy, z=1.5):
    """what is seen of a mesh from the front at the places xy: (found, triangle, its three weights)"""
    I = stars.caster(v, t); o = np.c_[xy, np.full(len(xy), z)]; loc, ir, it = I.intersects_location(o, np.tile([0, 0, -1.], (len(o), 1)), multiple_hits=False); ok = np.zeros(len(xy), bool); ok[ir] = True; T = np.zeros(len(xy), int); T[ir] = it; W = np.zeros((len(xy), 3)); W[ir] = bary(loc, *(v[t[it, j]] for j in range(3))); return ok, T, W

def places(q, key, folder, L):
    """the marks as points of the finished head: by the place in its picture, which the fitting has not changed"""
    d = json.load(open(os.path.join(folder, key+'_head.json'))); F = stars.FIT[key]; p = np.array(d['pos']).reshape(-1, 3); uv = np.array(d['uv']).reshape(-1, 2); t = np.array(d['idx']).reshape(-1, 3); s = (L['eye'][1]-L['chin'][1])/(F['eye']-F['chin'])*F['size']; off = np.array([0, L['eye'][1]-F['eye']*s, L['eye'][2]+.016*L['k']-F['ze']*s])
    c = q.v[q.t].mean(1); near = np.where((c[:, 2] > L['eye'][2]-.05) & (np.abs(c[:, 1]-(L['eye'][1]+L['chin'][1])/2) < .11))[0]; tu = q.uv[q.t[near]]
    def at(pts):
        pts = np.array(pts, float); ok, T, W = front(p, t, pts, 3.0); assert ok.all(); g = (uv[t[T]]*W[:, :, None]).sum(1); ex = (p[t[T]]*W[:, :, None]).sum(1)*s+off; out = []
        for a, x in zip(g, ex):
            b = bary(a, tu[:, 0], tu[:, 1], tu[:, 2]); m = b.min(1); far = np.linalg.norm(c[near]-x, axis=1); m = np.where(far < .016, m, -9); i = m.argmax(); assert m[i] > -.2, (key, a, m[i]); w = np.clip(b[i], 0, 1); out.append((q.v[q.t[near[i]]]*(w/w.sum())[:, None]).sum(0))
        return np.array(out)
    M = MARK[key]; mx = np.mean([p_[0] for p_ in M['line']]); return dict(eyes=[(at(a), at(b)) for a, b in M['eyes']], line=at(M['line']), edge=at([(mx, M['edge'][0]), (mx, M['edge'][1])]), s=s)

class Donor:
    """the MakeHuman face of the same body: its lids, its lips, and how every place of it moves"""
    def __init__(self, P):
        m = P.m; self.L = L = skin.landmarks(P); k = L['k']; t = tri(m.bq); v = P.v; F = [P.N(h) for h in face.shapes(P)]; n = cloth.vnormals(v, t); self.d = np.stack([f-v for f in F], 1); O = type('O', (), dict(v=v, n=n, t=t)); c = v[t].mean(1); t = t[(c[:, 1] > L['chin'][1]-.06) & (np.abs(c[:, 0]) < .12)]
        X, Y = np.arange(-.056, .0561, .0005), np.arange(L['chin'][1]-.012, L['eye'][1]+.05, .0005); g = np.stack(np.meshgrid(X, Y), -1).reshape(-1, 2); ok, T, W = front(v, t, g); shp = (len(Y), len(X)); at = lambda a: (a[t[T]]*W.reshape(len(W), 3, *[1]*(a.ndim-1))).sum(1)
        z = np.where(ok, at(v)[:, 2], -9).reshape(shp); op = at(self.d[:, 3, 1]).reshape(shp); self.eyes = []
        for sx in (-1, 1):          # the open eye: there the ray falls into the socket
            ec = L['eye']*[sx, 1, 1]; hole = (z < ec[2]+.0065) & (np.abs(X[None]-ec[0]) < .021) & (np.abs(Y[:, None]-ec[1]) < .012); col = np.where(hole.sum(0) > 1)[0]; top, low = np.array([Y[hole[:, i]].max() for i in col]), np.array([Y[hole[:, i]].min() for i in col]); self.eyes.append((X[col], top, low))
        j0, j1 = np.searchsorted(Y, [L['mouth'][1]-.014, L['mouth'][1]+.012]); jump = np.diff(op[j0:j1], axis=0); row = jump.argmax(0); big = jump.max(0); xs = np.where((big > .0012) & (np.abs(X) < .04))[0]; self.line = np.c_[X[xs], Y[j0+row[xs]]+.00025]
        # places all over the outside, close together, to look things up at
        t = t[stars.outside(O, t)]; b = np.array([(i, j, 4-i-j) for i in range(5) for j in range(5-i)])/4; put = lambda a: np.einsum('kj,tj...->tk...', b, a[t]).reshape(-1, *a.shape[1:]); self.p = put(v); self.n = put(n); self.n /= np.linalg.norm(self.n, axis=1)[:, None]; self.m = put(self.d)

def rig(P, q, ao, key, folder):
    """-> (head with a finer face, cut lips and the inside of the mouth), its occlusion, teeth and tongue, offsets, {part: numbers in that table}"""
    G = Donor(P); L = G.L; K = places(q, key, folder, L); A = dict(n=q.n, uv=q.uv, w=q.w, fade=q.tag['fade'], own=q.tag['own'], soft=q.tag['soft'], ao=ao); v, t = mean_by(joined(q.v), q.v), q.t; ln = K['line']; Lx = lambda x: np.interp(x, ln[:, 0], ln[:, 1]); xl, xr = ln[0, 0], ln[-1, 0]; xm, hw = (xl+xr)/2, (xr-xl)/2; zf = L['eye'][2]-.02
    # ---- finer around the eyes and the mouth ----
    ec = [(a[[0, -1]].mean(0), abs(a[-1, 0]-a[0, 0])/2) for a, b in K['eyes']]
    def fine(x):          # wished length of an edge there
        o = np.full(len(x), 1.)
        for c, r in ec: d = np.hypot((x[:, 0]-c[0])/(r+.006), (x[:, 1]-c[1])/.013); o = np.minimum(o, np.where(d < 1, .0016, np.where(d < 1.4, .0032, 1.)))
        d = np.hypot((x[:, 0]-xm)/(hw+.012), (x[:, 1]-Lx(x[:, 0]))/.020); o = np.minimum(o, np.where(d < .70, .0028, np.where(d < 1.1, .0050, 1.))); return np.where(x[:, 2] > zf-.012, o, 1.)
    for _ in range(6):
        u, inv = edges(t); a, b = v[u[:, 0]], v[u[:, 1]]; cut = np.linalg.norm(a-b, axis=1) > fine((a+b)/2)
        if not cut.any(): break
        v, t, A = halve(v, t, A, u, inv, cut, np.full(len(u), .5))
    # ---- the cut between the lips ----
    f = v[:, 1]-Lx(v[:, 0]); f = np.where(np.abs(f) < 2e-5, 2e-5, f); u, inv = edges(t); a, b = u.T; s = f[a]/np.where(f[a] == f[b], 1, f[a]-f[b]); x = v[a]*(1-s)[:, None]+v[b]*s[:, None]; cut = (f[a]*f[b] < 0) & (x[:, 0] > xl-.0025) & (x[:, 0] < xr+.0025) & (x[:, 2] > zf); n0 = len(v); v, t, A = halve(v, t, A, u, inv, cut, np.clip(s, 0, 1)); lip = np.arange(n0, len(v)); f = np.r_[f, np.zeros(len(lip))]
    ins = lip[(v[lip, 0] > xl+.0004) & (v[lip, 0] < xr-.0004)]; low = f[t].sum(1) < 0; twin = np.arange(len(v)); hit = np.isin(t, ins) & low[:, None]; twin[ins] = len(v)+np.arange(len(ins)); t = np.where(hit, twin[t], t); v = np.concatenate([v, v[ins]]); A = {k: np.concatenate([o, o[ins]]) for k, o in A.items()}; f = np.concatenate([f, f[ins]]); side = np.sign(f); side[ins] = 1; side[len(f)-len(ins):] = -1
    # ---- the inside: the lips roll in, then it gets dark ----
    def row(ids):          # one corner per place, in order
        o = ids[np.argsort(v[ids, 0])]; keep = [o[0]]
        for i in o[1:]:
            if v[i, 0]-v[keep[-1], 0] > 2e-5: keep.append(i)
        return np.array(keep)
    up = row(ins); dn = row(np.arange(len(v)-len(ins), len(v))); ends = lip[(v[lip, 0] <= xl+.0004) | (v[lip, 0] >= xr-.0004)]; c0 = ends[np.abs(v[ends, 0]-xl).argmin()]; c1 = ends[np.abs(v[ends, 0]-xr).argmin()]; loop = np.r_[c0, up, c1, dn[::-1]]; m = len(loop); un = np.clip((v[loop, 0]-xm)/hw, -1, 1); sg = np.r_[0, np.ones(len(up)), 0, -np.ones(len(dn))]; out = np.c_[un**5*.6, sg*np.sqrt(np.clip(1-un**4, 0, 1)), 0*un]; base = len(v); bag = [(0, 0, .55), (.0030, .0016, .36), (.0085, .0085, .14), (.018, .0140, .05), (.046, .0080, .02)]; V, N, own = [v], [A['n']], [A['ao']]
    for z, r, o in bag: V.append(v[loop]+out*r-[0, 0, z]-np.c_[un, 0*un, 0*un]*z*.18); nn = -out-[0, 0, 0]+np.array([0, 0, .55]); N.append(nn/np.linalg.norm(nn, axis=1)[:, None]); own.append(np.full(m, o))
    V.append(V[-1].mean(0)[None]-[0, 0, .004]); N.append(np.array([[0, 0, 1.]])); own.append(np.zeros(1)); idx = np.r_[np.tile(loop, len(bag)), loop[:1]]; T = [t]
    for j in range(len(bag)-1): a = base+j*m+np.arange(m); b = base+j*m+(np.arange(m)+1) % m; T += [np.c_[a, a+m, b], np.c_[b, a+m, b+m]]
    a = base+(len(bag)-1)*m+np.arange(m); T.append(np.c_[a, np.full(m, base+len(bag)*m), base+(len(bag)-1)*m+(np.arange(m)+1) % m]); dark = np.r_[np.tile(loop, 2), np.full(len(idx)-2*m, up[len(up)//2])]; A = {k: np.concatenate([o, o[dark if k == 'uv' else idx]]) for k, o in A.items()}; v = np.concatenate(V); A['n'] = np.concatenate(N); A['ao'] = np.concatenate(own); t = np.concatenate(T); side = np.concatenate([side, side[idx]]); f = np.concatenate([f, f[idx]]); inner = np.zeros(len(v), bool); inner[base:] = True; depth = np.r_[np.zeros(base), np.repeat([b[0] for b in bag], m), .044]
    ok, T_, W_ = front(v[:base], t[t.max(1) < base], v[base:, :2]); tt = t[t.max(1) < base]; z = (v[tt[T_]]*W_[:, :, None]).sum(1)[:, 2]; back = np.where(ok & (depth[base:] > .004), z-.0035, 9); v[base:, 2] = np.minimum(v[base:, 2], back)
    # ---- the same place on the other face ----
    a = []; b = []
    for (tp, lo), (X, top, bot) in zip(K['eyes'], G.eyes):
        for e, y in ((tp, top), (lo, bot)): u = np.clip((e[1:-1, 0]-tp[0, 0])/(tp[-1, 0]-tp[0, 0]), 0, 1); x = X[0]+u*(X[-1]-X[0]); a += e[1:-1, :2].tolist(); b += np.c_[x, np.interp(x, X, y)].tolist()
        for i in (0, -1): a.append(tp[i, :2]); b.append((X[i], (top[i]+bot[i])/2))
        for dy in (.016, .030): a.append((tp[4, 0], tp[4, 1]+dy)); b.append((X.mean(), top.max()+dy))          # brow, forehead
    gl = G.line; u = np.linspace(0, 1, 7); x = xl+u*(xr-xl); a += np.c_[x, Lx(x)].tolist(); u = 2*u-1; u = .5+.5*np.sign(u)*(1-(1-np.abs(u))**1.45); x = gl[0, 0]+u*(gl[-1, 0]-gl[0, 0]);          # nearer to the corners there: the open mouth gets rounder
    b += np.c_[x, np.interp(x, gl[:, 0], gl[:, 1])].tolist(); k = L['k']; gy = np.interp(0, gl[:, 0], gl[:, 1]); mx = K['edge'][0, 0]
    for y, dy in ((K['edge'][0, 1], .0085*k), (K['edge'][1, 1], -.0105*k)): a.append((mx, y)); b.append((0, gy+dy))
    fx = np.mean([c[0] for c, r in ec]); a += [(fx, L['chin'][1]-.004), (fx, L['chin'][1]+.016), (-.055, L['chin'][1]+.03), (.055, L['chin'][1]+.03), (-.066, L['eye'][1]), (.066, L['eye'][1])]; b += [(0, L['chin'][1]-.004), (0, L['chin'][1]+.016), (-.055, L['chin'][1]+.03), (.055, L['chin'][1]+.03), (-.066, L['eye'][1]), (.066, L['eye'][1])]
    a, b = np.array(a, float), np.array(b, float); fr = (G.n[:, 2] > .25) & (G.p[:, 2] > L['eye'][2]-.06); hz = lambda p, xy: p[cKDTree(p[:, :2]).query(xy, k=6)[1], 2].max(1); mine = v[:base][(A['n'][:base, 2] > .25) & (v[:base, 2] > L['eye'][2]-.06)]
    W = RBFInterpolator(a, np.c_[b-a, hz(G.p[fr], b)-hz(mine, a)], kernel='thin_plate_spline', smoothing=1e-9); to = v+W(np.clip(v[:, :2], a.min(0)-.01, a.max(0)+.01))
    gate = lambda x, x0, x1: np.clip(sm(-1.0, -.72, (x-(x0+x1)/2)/((x1-x0)/2))*sm(1.0, .72, (x-(x0+x1)/2)/((x1-x0)/2)), 0, 1); GL = lambda x: np.interp(x, gl[:, 0], gl[:, 1]); gs = np.where(np.abs(G.p[:, 1]-GL(G.p[:, 0])) < .03, np.sign(G.p[:, 1]-GL(G.p[:, 0])), 0)*gate(G.p[:, 0], gl[0, 0], gl[-1, 0]); ms = np.where(np.abs(f) < .03, side, 0)*gate(v[:, 0], xl, xr)
    nn = A['n'].copy(); nn[inner] = [0, 0, 1.]; pt = lambda p, n, s: np.c_[p[:, 0], p[:, 1], p[:, 2]*.35, n*.012, s*.012]
    look = v[:, 2] > L['eye'][2]-.13; tr = cKDTree(pt(G.p, G.n, gs)); q6 = pt(to, nn, ms); q6[inner, 2] = np.repeat(to[loop][None, :, 2]*.35, len(bag), 0).ravel().tolist()+[to[loop][:, 2].mean()*.35] if inner.any() else q6[inner, 2]; dist, j = tr.query(q6, k=72, workers=-1); w = np.exp(-(dist**2-dist[:, :1]**2)/(.0042**2)); w /= w.sum(1)[:, None]; D = np.einsum('ij,ijkc->ikc', w, G.m[j]); D *= (look*np.where(dist[:, 0] < .02, 1, np.exp(-(dist[:, 0]-.02)/.01)))[:, None, None]
    D[:, 2] *= (1-.45*sm(L['eye'][1]+.002, L['eye'][1]+.013, v[:, 1]))[:, None]          # these brows are lower and thicker: they would fold over the eyes
    # an open mouth is round: towards the corners the lips part less
    eu, el = up, dn; ux = (v[eu, 0]-xm)/hw; both = np.linspace(-1, 1, 41); ell = np.clip(1-np.abs(both)**2.2, 0, 1)**.62; ff = np.interp(v[:, 0], ln[:, 0], ln[:, 1]); near = (v[:, 2] > zf) & ~inner & (np.abs(v[:, 0]-xm) < hw); wf = np.where(near, 1-sm(.003, .017, np.abs(v[:, 1]-ff)), 0); us = np.clip((v[:, 0]-xm)/hw, -1, 1)
    for c in range(7):
        gap = np.stack([np.interp(both, ux, D[eu, c, a]) for a in range(3)], 1)-np.stack([np.interp(both, (v[el, 0]-xm)/hw, D[el, c, a]) for a in range(3)], 1); h = np.convolve(np.pad(np.abs(gap[:, 1]), 3, mode='edge'), np.ones(7)/7, 'valid'); g = np.where(gap[:, 1] < 0, 0, np.minimum(1, ell*h.max()/np.maximum(h, 1e-6))); g[[0, -1]] = 0;          # pressed lips meet, they do not pass through each other
        cor = np.stack([np.interp(us, both, gap[:, a]*(1-g)/2) for a in range(3)], 1); D[:, c] -= cor*(wf*side)[:, None]
    # ---- the eyes ----
    zf_ = np.c_[v[:base, :2]]; side_x = np.zeros((len(v), 2)); gz = []
    for (tp, lo), (X, top, bot) in zip(K['eyes'], G.eyes):
        x0, x1 = tp[0, 0], tp[-1, 0]; w0 = x1-x0; u = (v[:, 0]-x0)/w0; ty, by = np.interp(v[:, 0], tp[:, 0], tp[:, 1]), np.interp(v[:, 0], lo[:, 0], lo[:, 1]); op = ty-by; mid = lo[4, 1]; near = (np.abs(v[:, 1]-(ty+by)/2) < .022) & (np.abs(u-.5) < .85) & (v[:, 2] > zf) & ~inner; ux = sm(-.30, .06, u)*sm(1.30, .94, u); inn = near & (u > 0) & (u < 1) & (v[:, 1] < ty) & (v[:, 1] > by); r = np.clip((tp[:, 1]-lo[:, 1]).max()/(top-bot).max(), .45, 1.15); e = np.clip(np.where(v[:, 1] > ty, (v[:, 1]-ty)/.007, np.where(v[:, 1] < by, (by-v[:, 1])/.007, 0)), 0, 1)*1.0; e = 1-(1-e)*ux; e[~near] = 1
        # smile, effort ...: between the lids the picture is stretched from one edge to the other; a small eye moves less
        edge = lambda e_: np.stack([D_at(v, D, base, e_[:, :2], zf, c) for c in range(D.shape[1])], 1); dt, db = edge(tp+[0, .0008, 0]), edge(lo-[0, .0008, 0]); xi = np.clip(u, 0, 1)*(len(tp)-1); s = np.clip((v[:, 1]-by)/np.maximum(op, 1e-5), 0, 1); pick = lambda T_: np.stack([[np.interp(v[inn, 0], tp[:, 0], T_[:, c, a]) for a in range(3)] for c in range(T_.shape[1])]).transpose(2, 0, 1); D[inn] = pick(db)*(1-s[inn])[:, None, None]+pick(dt)*s[inn][:, None, None]; D[:, 1:, 1] *= (e+(1-e)*r)[:, None]
        # the blink: the upper edge comes down to the lower one, the skin above it follows
        b = np.zeros((len(v), 3)); go = np.maximum(op, 0)*sm(-.02, .10, u)*sm(1.02, .90, u); above = near & (v[:, 1] >= ty); b[above, 1] = -(go*(1-sm(0, .0105, v[:, 1]-ty)))[above]; b[inn, 1] = -(go*s)[inn]; under = near & (v[:, 1] <= by); b[under, 1] = (go*.05*(1-sm(0, .005, by-v[:, 1])))[under]
        mv = np.abs(b[:, 1]) > 1e-5; ok, T_, W_ = front(v[:], t[~inner[t].any(1)], v[mv, :2]+b[mv, :2]); tt = t[~inner[t].any(1)]; z = (v[tt[T_]]*W_[:, :, None]).sum(1)[:, 2]; dzz = np.where(ok, z-v[mv, 2], 0); b[mv, 2] = np.clip(dzz, -.003, .004)+.0009*np.sin(np.pi*np.clip(np.abs(b[mv, 1])/np.maximum(op[mv], 1e-4), 0, 1)*.5)*sm(0, .25, u[mv])*sm(1, .75, u[mv]); D[near, 0] = b[near]
        # looking about: the iris slides, the lids stay
        rad = .0115; cx = np.clip(u, 0, 1); g = np.where(inn, np.sin(np.pi*np.clip(s, 0, 1))**.45*np.clip(1-np.abs(2*cx-1)**2.6, 0, 1), 0); side_x[:, 0] += g*rad; side_x[:, 1] += np.where(inn, np.sin(np.pi*np.clip(s, 0, 1))**.8*np.clip(1-np.abs(2*cx-1)**2.6, 0, 1), 0)*rad*.55
    D = np.concatenate([D, np.stack([np.c_[side_x[:, 0], np.zeros((len(v), 2))], np.c_[np.zeros(len(v)), side_x[:, 1], np.zeros(len(v))]], 1)], 1)
    D *= sm(0, .8, A['fade'])[:, None, None]          # the rim of the head stays on the neck
    g = joined(v, 1.5e-4, np.where((np.abs(f) < .0012) & (v[:, 0] > xl+.0004) & (v[:, 0] < xr-.0004) & (v[:, 2] > zf), side, 0)); D = np.where(inner[:, None, None], D, mean_by(np.where(inner, np.arange(len(v))+g.max()+1, g), D))          # corners at one place go together
    D[base:] = D[np.r_[np.tile(loop, len(bag)), up[len(up)//2]]]*np.exp(-depth[base:]/.030)[:, None, None]          # the inside goes with the lips and stays behind them
    tt = t[t.max(1) < base]
    def behind(p, least):          # how far these points would stand out of the face in every expression
        o = np.zeros((len(p), p.shape[1]))
        for c in range(7): fv = v[:base]+D[:base, c]; ok, T_, W_ = front(fv, tt, p[:, c, :2]); e = p[:, c, 2]+least-(fv[tt[T_]]*W_[:, :, None]).sum(1)[:, 2]; o[:, c] = np.where(ok & (e > 0) & (e < .014), e, 0)          # further back is the inside of the skull, seen through the open mouth
        return o
    D[base:, :7, 2] -= np.where(depth[base:] > .001, 1, 0)[:, None]*behind(v[base:, None]+D[base:, :7], .0030)
    # normals of every face
    n0 = stars.vnorm(v, t); E = np.zeros((len(v), D.shape[1], 6)); E[:, :, :3] = D
    for c in range(7): nk = shade(v+D[:, c], v, t); E[:, c, 3:] = np.where(inner[:, None], 0, nk-n0)
    on = np.linalg.norm(D, axis=2).max(1) > 2*face.LEAST; x = np.zeros(len(v), int); x[on] = np.arange(on.sum())+1; R = [E[on]]; X = dict(star=x)
    # ---- teeth and tongue, moved to this mouth ----
    T0 = face.mouth(P); lipz = v[lip][:, 2].max(); gz = G.p[(np.abs(G.p[:, 1]-gy) < .002) & (np.abs(G.p[:, 0]) < .004)][:, 2].max(); sx = np.clip(hw*2/(gl[-1, 0]-gl[0, 0]), .9, 1.12); mv = np.array([xm, Lx(xm)-gy, lipz-gz-.0022]); T0.v = T0.v*[sx, 1, 1]+mv; ok, T_, W_ = front(v[:base], t[t.max(1) < base], T0.v[:, :2]); out = np.where(ok, T0.v[:, 2]+.0022-(v[tt[T_]]*W_[:, :, None]).sum(1)[:, 2], 0); push = np.clip(np.percentile(np.maximum(out, 0)[T0.v[:, 2] > T0.v[:, 2].max()-.02], 92), 0, .009); mv = mv-[0, 0, push]; T0.v = T0.v-np.c_[np.zeros((len(out), 2)), push+np.clip(out-push, 0, .006)]          # teeth and tongue as well
    h = np.stack([(face.mouth_at(P, y)-face.mouth_at(P, P.hv))*[sx, 1, 1] for y in face.shapes(P)]+[0*T0.v, 0*T0.v], 1); h[:, :7, 2] -= behind(T0.v[:, None]+h[:, :7], .0016); on = np.linalg.norm(h, axis=2).max(1) > face.LEAST; x2 = np.zeros(len(T0.v), int); x2[on] = np.arange(on.sum())+len(R[0])+1; R.append(np.concatenate([h[on], 0*h[on]], 2)); X['mouth'] = x2
    tag = dict(q.tag, fade=A['fade'], own=A['own'], soft=A['soft']); tag.pop('base', None); H = Part('star', v, A['n'], A['uv'], A['w'], t, **tag); print(key, 'face: corners', len(q.v), '->', len(v), 'moving', len(R[0]), 'mouth', [round(float(x_)*1000, 1) for x_ in (hw*2, mv[1], mv[2], push)], 'largest mm', dict(zip(NAMES, (np.linalg.norm(D, axis=2).max(0)*1000).round(1).tolist()))); return H, A['ao'], T0, np.concatenate(R), X

def D_at(v, D, base, xy, zf, c):
    """offset c of the skin at some places of the face"""
    i = np.where(v[:base, 2] > zf)[0]; d, j = cKDTree(v[i][:, :2]).query(xy, k=5); w = 1/np.maximum(d, 2e-4)**2; w /= w.sum(1)[:, None]; return (D[i[j], c]*w[:, :, None]).sum(1)
def shade(p, v, t):
    """normals of the moved surface p; corners that share a place in v (seams of the picture) share the normal, the two lips do not"""
    key = np.c_[(v*1e5).round().astype(int), np.zeros(len(v), int)]; f = np.cross(p[t[:, 1]]-p[t[:, 0]], p[t[:, 2]]-p[t[:, 0]]); n = np.zeros_like(v)
    for j in range(3): np.add.at(n, t[:, j], f)
    far = (p-v)*4e3; _, w = np.unique(np.c_[key, far.round().astype(int)], axis=0, return_inverse=True); w = w.ravel(); g = np.zeros((w.max()+1, 3)); np.add.at(g, w, n); n = g[w]; return n/np.maximum(np.linalg.norm(n, axis=1), 1e-12)[:, None]
