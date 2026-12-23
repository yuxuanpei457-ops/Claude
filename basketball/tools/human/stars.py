"""The three star players keep their own head models (assets/heads), exactly as they were made: every corner and every pixel. The body is fitted to
them, not the other way round: its neck takes the outline of the neck in the photo."""
import json, os
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree
import cloth, skin
from cloth import sm
from people import Part
from rig import DI
# landmarks read off the head models (their own units): eye line, chin, top of the skull without the hair, eye depth, neck cut (height at the front and at the back), and how many metres one unit is
FIT = dict(curry=dict(eye=.03, chin=-1.06, top=1.05, ze=.79, cut=(-1.12, -1.00), m=.1105), sga=dict(eye=.15, chin=-1.05, top=1.05, ze=.78, cut=(-1.09, -1.02), m=.1118), wemby=dict(eye=.01, chin=-1.08, top=1.02, ze=.80, cut=(-1.12, -1.10), m=.1135))
def skull(key): F = FIT[key]; return (F['top']-F['chin'])*F['m']
_ph = {}
def photo(key, folder):
    if key not in _ph: d = json.load(open(os.path.join(folder, key+'_head.json'))); _ph[key] = (np.array(d['pos']).reshape(-1, 3), np.array(d['nor']).reshape(-1, 3), np.array(d['uv']).reshape(-1, 2), np.array(d['idx']).reshape(-1, 3))
    return _ph[key]
def over(key, p): c = FIT[key]['cut']; return p[:, 1]-(c[1]+(c[0]-c[1])*np.clip((p[:, 2]+.45)/1.0, 0, 1))          # height over the tilted cut, in the units of the head
def slice_at(v, t, h, y):
    """where the surface passes the height y"""
    e = np.unique(np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1), axis=0); a, b = h[e[:, 0]]-y, h[e[:, 1]]-y; c = a*b < 0; f = (a/(a-b+1e-12))[c][:, None]; return v[e[c, 0]]*(1-f)+v[e[c, 1]]*f
def seat(P, key, folder):
    """-> metres per unit, where the origin of the photo head goes, and its landmarks there: chin at the height of the body's chin, the neck in the middle of the body's neck"""
    if getattr(P, 'seat', None) is None:
        F, L = FIT[key], skin.landmarks(P); s = F['m']; p, _, _, t = photo(key, folder); mid = lambda q, w: (q[np.abs(q[:, 0]) < w][:, 2].max()+q[np.abs(q[:, 0]) < w][:, 2].min())/2; a = mid(slice_at(p, t, over(key, p), .04), .12)*s; off = np.array([0, L['chin'][1]-F['chin']*s, L['chin'][2]-1.0*s])
        for _ in range(8): off[2] += .7*(mid(slice_at(P.bv, P.bt, over(key, (P.bv-off)/s)*s, -.010), .014)-a-off[2])
        P.seat = (s, off, dict(L, eye=np.array([L['eye'][0], F['eye']*s+off[1], F['ze']*s+off[2]-.016*L['k']]), chin=np.array([0, F['chin']*s+off[1], 1.0*s+off[2]])))
    return P.seat
def meet(P, key, folder):
    """the body's neck takes the outline of the photo's where the two join and goes back to its own shape further down"""
    s, off, S = seat(P, key, folder); p, _, _, t = photo(key, folder); v = p*s+off; ring = slice_at(v, t, over(key, p)*s, .003); hb = over(key, (P.v-off)/s)*s; own = slice_at(P.bv, P.bt, hb[P.m.bodyv], 0.); near = np.abs(ring[:, 0]) < .012; zc = (ring[near][:, 2].max()+ring[near][:, 2].min())/2
    turn = lambda q: np.arctan2(q[:, 0], q[:, 2]-zc); far = lambda q: np.hypot(q[:, 0], q[:, 2]-zc); A = np.linspace(-np.pi, np.pi, 97)[:-1]; wrap = lambda a: (a+np.pi) % (2*np.pi)-np.pi
    def outline(q): a, r = turn(q), far(q); return np.array([r[(g := np.abs(wrap(a-x))) < max(.09, g.min()+.03)].max() for x in A])
    d = outline(ring)-outline(own); w = np.exp(-(wrap(A[:, None]-A[None])/.16)**2); d = (w @ d)/w.sum(1); a = turn(P.v); D = np.interp(a, np.r_[A, np.pi], np.r_[d, d[0]]); long = .052+.030*sm(1.5, .7, np.abs(a)); f = np.where(hb > 0, 1, 1-sm(0, 1, -hb/long))*sm(.150, .105, far(P.v)); body = np.zeros(len(P.v), bool); body[P.m.bodyv] = True
    go = np.where(body, D*f, 0); go[hb > .5*s] = 0; P.hv = P.hv+np.c_[np.sin(a)*go, 0*go, np.cos(a)*go]/P.s; print(key, 'unit %.4f' % s, 'at', off.round(3).tolist(), 'neck moved mm', (d*1000).round(0)[::8].tolist()); keep = P.seat; P.settle(); P.seat = keep
def refine(v, t, A, y, top, L):
    """halve the edges that are longer than L and lie below `top` (y: height above the cut), again and again; neighbours stay joined"""
    for _ in range(6):
        e = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1); u, inv = np.unique(e, axis=0, return_inverse=True); inv = inv.reshape(3, -1).T
        cut = (np.linalg.norm(v[u[:, 0]]-v[u[:, 1]], axis=1) > L) & (np.minimum(y[u[:, 0]], y[u[:, 1]]) < top)
        if not cut.any(): break
        mid = -np.ones(len(u), int); mid[cut] = len(v)+np.arange(cut.sum()); a, b = u[cut].T; v = np.concatenate([v, (v[a]+v[b])/2]); y = np.concatenate([y, (y[a]+y[b])/2]); A = {k: np.concatenate([q, (q[a]+q[b])/2]) for k, q in A.items()}; out = []
        for (p, q, r), (i, j, k) in zip(t.tolist(), mid[inv].tolist()):
            n = (i >= 0)+(j >= 0)+(k >= 0)
            if n == 0: out.append((p, q, r)); continue
            if n == 3: out += [(p, i, k), (i, q, j), (k, j, r), (i, j, k)]; continue
            while not (i >= 0 and k < 0): p, q, r, i, j, k = q, r, p, j, k, i          # the first edge is cut, the last is not
            if n == 1: out += [(p, i, r), (i, q, r)]
            else: out += [(i, q, j), (p, i, j), (p, j, r)]
        t = np.array(out)
    return v, t, A, y
def caster(v, t):
    import trimesh
    from trimesh.ray.ray_pyembree import RayMeshIntersector
    return RayMeshIntersector(trimesh.Trimesh(v, t, process=False))
def outside(B, t):
    """False for the faces that hardly see the open air: the inside of the mouth"""
    c = B.v[t].mean(1); m = B.n[t].mean(1); m /= np.linalg.norm(m, axis=1)[:, None]; g = np.random.default_rng(3).normal(size=(20, 3)); g /= np.linalg.norm(g, axis=1)[:, None]; free = np.zeros(len(t)); I = caster(B.v, B.t)
    for d in g: d = np.where((m @ d)[:, None] < 0, -d, d); _, ir, _ = I.intersects_location(c+m*.001, d, multiple_hits=False); a = np.ones(len(t)); a[ir] = 0; free += a/len(g)
    return free > .12
def dense(B, lo, hi, n=7):
    """points all over the outside of the body's own neck and jaw, about a millimetre apart, to stand on"""
    t = B.t; x = B.v[t]; t = t[(x[:, :, 1].max(1) > lo) & (x[:, :, 1].min(1) < hi) & (np.abs(x[:, :, 0]).min(1) < .16)]; t = t[outside(B, t)]; b = np.array([(i, j, n-i-j) for i in range(n+1) for j in range(n+1-i)])/n
    return t, b, np.einsum('kj,tjc->tkc', b, B.v[t]).reshape(-1, 3)
def vnorm(v, t):
    """normals of the surface itself, the same for vertices at the same place"""
    _, w = np.unique((v*1e5).round().astype(int), axis=0, return_inverse=True); w = w.ravel(); f = np.cross(v[t[:, 1]]-v[t[:, 0]], v[t[:, 2]]-v[t[:, 0]]); n = np.zeros((w.max()+1, 3))
    for j in range(3): np.add.at(n, w[t[:, j]], f)
    n = n[w]; return n/np.maximum(np.linalg.norm(n, axis=1), 1e-12)[:, None]
def turned(n, a, b):
    """n turned the way that turns a into b"""
    c = np.cross(a, b); d = (a*b).sum(1)[:, None]; return n*d+np.cross(c, n)+c*((c*n).sum(1)[:, None]/np.maximum(1+d, .05))
def head(P, key, folder, sk):
    """sk: (texture A, texture B, share of B): what the skin of this body looks like, for the join"""
    F = FIT[key]; p, n, uv, t = photo(key, folder); im = np.asarray(Image.open(os.path.join(folder, key+'_head.jpg')).convert('RGB'))/255; s, off, L = seat(P, key, folder); k = L['k']; v = p*s+off
    # the lower rim: everything below the tilted cut goes, the band above it melts into the body's own neck
    h = over(key, p)*s; v0, t0, A = clip_all(v, t, h, dict(n=n, uv=uv, h=h)); v0, t0, A, h = refine(v0, t0, dict(n=A['n'], uv=A['uv']), A['h'], .050*k, .0055*k); n, uv = A['n'], A['uv']
    n = n/np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]
    B = P.body(); bt, b, pts = dense(B, L['chin'][1]-.16, L['eye'][1]); ti, bi = np.divmod(np.arange(len(pts)), len(b)); at = lambda q, i: np.einsum('kj,kjc->kc', b[bi[i]], q[bt[ti[i]]])
    # where the rim stands: at the front on the nearest skin, at the sides and the back on the skin at the same height, straight out from the middle of the neck
    yb = off[1]+F['cut'][1]*s; ring = (np.abs(pts[:, 1]-yb) < .008) & (np.abs(pts[:, 0]) < .012); zc = pts[ring][:, 2].min()+.055*k; turn = lambda q: np.arctan2(q[:, 0], zc-q[:, 2]); flat = lambda q: np.c_[turn(q)*.075, q[:, 1]]
    back = np.where((pts[:, 2] < zc+.03) & (np.hypot(pts[:, 0], pts[:, 2]-zc) > .03) & (np.hypot(pts[:, 0], pts[:, 2]-zc) < .11))[0]; i = cKDTree(pts).query(v0)[1]; side = np.abs(turn(v0)) < 1.75; i[side] = back[cKDTree(flat(pts[back])).query(flat(v0[side]))[1]]
    q = pts[i]; qn = at(B.n, i); qn /= np.linalg.norm(qn, axis=1)[:, None]; go = q+qn*.0006-v0
    # the two outlines are the same but for a millimetre or two (meet): only the last centimetre of the photo's neck gives way
    rim = np.where(h < .010*k)[0]; cs = lambda q: np.c_[np.sin(turn(q)), np.cos(turn(q))]; dj, j = cKDTree(cs(v0[rim])).query(cs(v0), k=min(60, len(rim))); wj = np.exp(-(dj/.10)**2)+1e-9; D = (go[rim][j]*wj[:, :, None]).sum(1)/wj.sum(1)[:, None]
    H = np.clip(.018*k+1.7*np.linalg.norm(D, axis=1), .024*k, .034*k); e = sm(.006*k, .020*k, h)[:, None]; v1 = v0+(go*(1-e)+D*e)*(1-sm(.009*k, H, h))[:, None]
    # the first centimetre lies on the body's own skin and fades out over it, then the head takes its own shape
    a = sm(.009*k, .040*k, h)[:, None]; n = turned(n, vnorm(v0, t0), vnorm(v1, t0)); nn = qn*(1-a)+n*a; nn /= np.linalg.norm(nn, axis=1)[:, None]; print(key, 'neck gap mm', (np.linalg.norm(D[rim], axis=1)*1000).round(0)[np.argsort(turn(v0[rim]))][::max(1, len(rim)//16)].tolist())
    w = at(B.w, i); hd = np.zeros(w.shape[1]); hd[DI['head']] = 1; b2 = sm(.036*k, .085*k, h)[:, None];          # near the rim it bends exactly like the neck under it, further up it belongs to the skull
    w = w*(1-b2)+hd*b2
    def tex(im, q): H, W = im.shape[:2]; return im[np.clip(((1-q[:, 1])*H).astype(int), 0, H-1), np.clip((q[:, 0]*W).astype(int), 0, W-1)]
    bu = at(B.uv, i); own = tex(sk[0], bu)*(1-sk[2])+tex(sk[1], bu)*sk[2]; near = h < .06*k
    if near.any(): tr = cKDTree(v1[near]); own[near] = own[near][tr.query(v1[near], k=min(24, near.sum()))[1]].mean(1)          # its colour there, without the pores
    # tone of the neck in the photo -> the body gets the same
    im = skin.lin(im); H, W = im.shape[:2]; m = (h > .012) & (h < .05) & (p_front(v1, L) > 0) ; px = tex(im, uv[m]); lum = px.mean(1); tone = np.median(px[lum > np.median(lum)], 0)          # the brighter half: skin, not beard or shadow
    cut = lambda pt: over(key, (pt-off)/s)
    return Part('star', v1, nn, uv, w, t0, fade=np.clip(h/(.040*k), 0, 1), own=own/skin.REF, base=(bt[ti[i]], b[bi[i]]), soft=1-a[:, 0]), tone, dict(cut=cut, s=s)
def p_front(v, L): return v[:, 2]-L['eye'][2]+.09
def clip_all(v, t, f, attrs):
    """clip on f >= 0, interpolating every attribute"""
    keys = list(attrs); A = np.concatenate([v]+[attrs[k].reshape(len(v), -1) for k in keys], 1); B, tt = cloth.clip(A, t, f); o = 3; out = {}
    for k in keys: c = attrs[k].reshape(len(v), -1).shape[1]; out[k] = B[:, o:o+c]; o += c; out[k] = out[k][:, 0] if attrs[k].ndim == 1 else out[k]
    return B[:, :3], tt, out
