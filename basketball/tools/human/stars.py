"""The three star players keep their own head models (assets/heads); here they are fitted onto the new neck."""
import json, os
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree
import cloth, skin
from cloth import sm
from people import Part
from rig import DI
# landmarks read off the head models (their own units): eye line, chin, eye depth, neck cut (height at the front and at the back)
FIT = dict(curry=dict(eye=.03, chin=-1.06, ze=.79, cut=(-1.12, -1.00), size=1.0), sga=dict(eye=.15, chin=-1.05, ze=.78, cut=(-1.09, -1.02), size=1.0), wemby=dict(eye=.01, chin=-1.08, ze=.80, cut=(-1.12, -1.10), size=1.0))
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
    d = json.load(open(os.path.join(folder, key+'_head.json'))); F = FIT[key]; p = np.array(d['pos']).reshape(-1, 3); n = np.array(d['nor']).reshape(-1, 3); uv = np.array(d['uv']).reshape(-1, 2); t = np.array(d['idx']).reshape(-1, 3); im = np.asarray(Image.open(os.path.join(folder, key+'_head.jpg')).convert('RGB'))/255; p, n = trimmed(key, p, n, uv, t, im)
    L = skin.landmarks(P); s = (L['eye'][1]-L['chin'][1])/(F['eye']-F['chin'])*F['size']; k = L['k']
    off = np.array([0, L['eye'][1]-F['eye']*s, L['eye'][2]+.016*k-F['ze']*s]); v = p*s+off
    # the lower rim: everything below the tilted cut goes, the band above it melts into the body's own neck
    z0, z1 = -.45, .55; yc = F['cut'][1]+(F['cut'][0]-F['cut'][1])*np.clip((p[:, 2]-z0)/(z1-z0), 0, 1); h = (p[:, 1]-yc)*s; lip = 0.
    v0, t0, A = clip_all(v, t, h+lip, dict(n=n, uv=uv, h=h)); v0, t0, A, h = refine(v0, t0, dict(n=A['n'], uv=A['uv']), A['h'], .050*k, .0055*k); n, uv = A['n'], A['uv']
    n = n/np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]
    B = P.body(); bt, b, pts = dense(B, L['chin'][1]-.16, L['eye'][1]); ti, bi = np.divmod(np.arange(len(pts)), len(b)); at = lambda q, i: np.einsum('kj,kjc->kc', b[bi[i]], q[bt[ti[i]]])
    # where the rim stands: at the front on the nearest skin, at the sides and the back on the skin at the same height, straight out from the middle of the neck
    yb = off[1]+F['cut'][1]*s; ring = (np.abs(pts[:, 1]-yb) < .008) & (np.abs(pts[:, 0]) < .012); zc = pts[ring][:, 2].min()+.055*k; turn = lambda q: np.arctan2(q[:, 0], zc-q[:, 2]); flat = lambda q: np.c_[turn(q)*.075, q[:, 1]]
    back = np.where((pts[:, 2] < zc+.03) & (np.hypot(pts[:, 0], pts[:, 2]-zc) > .03) & (np.hypot(pts[:, 0], pts[:, 2]-zc) < .11))[0]; i = cKDTree(pts).query(v0)[1]; side = np.abs(turn(v0)) < 1.75; i[side] = back[cKDTree(flat(pts[back])).query(flat(v0[side]))[1]]
    q = pts[i]; qn = at(B.n, i); qn /= np.linalg.norm(qn, axis=1)[:, None]; go = q+qn*.0006-v0
    # the photo head is slimmer (or fuller) there than this body: its lower part is bent over to the body's neck, and the further apart the two are, the higher up that begins
    rim = np.where(h < .010*k)[0]; cs = lambda q: np.c_[np.sin(turn(q)), np.cos(turn(q))]; dj, j = cKDTree(cs(v0[rim])).query(cs(v0), k=min(60, len(rim))); wj = np.exp(-(dj/.10)**2)+1e-9; D = (go[rim][j]*wj[:, :, None]).sum(1)/wj.sum(1)[:, None]
    H = np.clip(.018*k+1.7*np.linalg.norm(D, axis=1), .040*k, .100*k); e = sm(.006*k, .020*k, h)[:, None]; v1 = v0+(go*(1-e)+D*e)*(1-sm(.009*k, H, h))[:, None]
    # the first centimetre lies on the body's own skin and fades out over it, then the head takes its own shape
    a = sm(.009*k, .040*k, h)[:, None]; n = turned(n, vnorm(v0, t0), vnorm(v1, t0)); nn = qn*(1-a)+n*a; nn /= np.linalg.norm(nn, axis=1)[:, None]; print(key, 'neck gap mm', (np.linalg.norm(D[rim], axis=1)*1000).round(0)[np.argsort(turn(v0[rim]))][::max(1, len(rim)//16)].tolist())
    w = at(B.w, i); hd = np.zeros(w.shape[1]); hd[DI['head']] = 1; b2 = sm(.036*k, .085*k, h)[:, None];          # near the rim it bends exactly like the neck under it, further up it belongs to the skull
    w = w*(1-b2)+hd*b2
    def tex(im, q): H, W = im.shape[:2]; return im[np.clip(((1-q[:, 1])*H).astype(int), 0, H-1), np.clip((q[:, 0]*W).astype(int), 0, W-1)]
    bu = at(B.uv, i); own = tex(sk[0], bu)*(1-sk[2])+tex(sk[1], bu)*sk[2]; near = h < .06*k
    if near.any(): tr = cKDTree(v1[near]); own[near] = own[near][tr.query(v1[near], k=min(24, near.sum()))[1]].mean(1)          # its colour there, without the pores
    # tone of the neck in the photo -> the body gets the same
    im = skin.lin(im); H, W = im.shape[:2]; m = (h > .012) & (h < .05) & (p_front(v1, L) > 0) ; px = tex(im, uv[m]); lum = px.mean(1); tone = np.median(px[lum > np.median(lum)], 0)          # the brighter half: skin, not beard or shadow
    cut = lambda pt: (pt[:, 1]-off[1])/s-(F['cut'][1]+(F['cut'][0]-F['cut'][1])*np.clip(((pt[:, 2]-off[2])/s-z0)/(z1-z0), 0, 1))
    return Part('star', v1, nn, uv, w, t0, fade=np.clip(h/(.040*k), 0, 1), own=own/skin.REF, base=(bt[ti[i]], b[bi[i]]), soft=1-a[:, 0]), tone, dict(cut=cut, s=s)
def p_front(v, L): return v[:, 2]-L['eye'][2]+.09
# hair of a head model that stands out like the brim of a hat is cut closer: at these heights (its own units) how far it may reach to the sides and to the back
TRIM = dict(wemby=((.10, .28, .45, .65, .85, 1.05, 1.30), (.74, .72, .75, .77, .73, .62, .40), (.92, .92, .92, .88, .80, .66, .45)))
def trimmed(key, p, n, uv, t, im, zc=.10, front=1.5, a=.84):
    """the hair of a head model drawn in to the outline in TRIM; its curls keep their depth, the face is not touched"""
    if key not in TRIM: return p, n
    y, wx, wz = TRIM[key]; H, W = im.shape[:2]; dark = im[np.clip(((1-uv[:, 1])*H).astype(int), 0, H-1), np.clip((uv[:, 0]*W).astype(int), 0, W-1)].mean(1) < .2
    z = p[:, 2]-zc; X = np.interp(p[:, 1], y, wx); Z = np.where(z < 0, np.interp(p[:, 1], y, wz), front); r = np.hypot(p[:, 0]/X, z/Z); r1 = np.where(r > a, a+(1-a)*(1-np.exp(-(r-a)/(1-a))), r)
    go = np.c_[p[:, 0], z]*(r1/np.maximum(r, 1e-6)-1)[:, None]; T = cKDTree(p); d, j = T.query(p, k=90); w = np.exp(-(d/.13)**2); w /= w.sum(1)[:, None]
    hairy = sm(.45, .80, (dark[j]*w).sum(1))*sm(.12, .30, p[:, 1]); go = (go[j]*w[:, :, None]).sum(1)*hairy[:, None]; q = p.copy(); q[:, [0, 2]] += go; return q, turned(n, vnorm(p, t), vnorm(q, t))
def clip_all(v, t, f, attrs):
    """clip on f >= 0, interpolating every attribute"""
    keys = list(attrs); A = np.concatenate([v]+[attrs[k].reshape(len(v), -1) for k in keys], 1); B, tt = cloth.clip(A, t, f); o = 3; out = {}
    for k in keys: c = attrs[k].reshape(len(v), -1).shape[1]; out[k] = B[:, o:o+c]; o += c; out[k] = out[k][:, 0] if attrs[k].ndim == 1 else out[k]
    return B[:, :3], tt, out
