"""Hair that is grown on the head instead of being a cap: layered shells (buzz, crew cut, curls, afro, beard) and twists.

Shell vertices carry four extra numbers: s = height of this layer (0 skin .. 1 tips), f = how densely hair grows here,
which strand pattern (0 straight, 1 curls) and what it is (0 hair, .3 beard, 1 a solid piece: twists).
Their place in the skin picture ('head') lets the shader take the edge of the hair from masks.jpg, far finer than the corners.
The shader keeps a pixel when the strand height stored in fur.png is above s + (1-f)."""
import numpy as np
from scipy.spatial import cKDTree
import cloth
from cloth import sm
from people import Part, tri
import skin
TILE = 0.040                                                 # metres covered by one repeat of fur.png

def fur_tile(size=256, seed=4):
    """R: straight short hair, G: coiled curls (strand height 0..1), B: soft clumps for colour variation"""
    r = np.random.default_rng(seed); yy, xx = np.mgrid[0:size, 0:size]
    A = np.zeros((size, size)); C = np.zeros((size, size))
    def put(D, x, y, h, rad):
        R = int(rad*2)+2; xs = np.arange(int(x)-R, int(x)+R+1); ys = np.arange(int(y)-R, int(y)+R+1); d2 = (xs[None]-x)**2+(ys[:, None]-y)**2
        g = h*np.clip(1.25-d2/rad**2, 0, 1); ix = np.ix_(ys % size, xs % size); D[ix] = np.maximum(D[ix], g)
    for _ in range(4200): put(A, *(r.random(2)*size), r.uniform(.35, 1), r.uniform(1.1, 1.9))
    for _ in range(230):
        x, y = r.random(2)*size; R = r.uniform(4, 10); a0 = r.uniform(0, 6.28); h = r.uniform(.45, 1); n = int(R*4); asp = r.uniform(.6, 1); rot = r.uniform(0, 3.14)
        for i in range(n):
            a = a0+i/n*r.uniform(4.5, 7.5) if False else a0+i/n*6.0; u, v = R*np.cos(a), R*asp*np.sin(a); put(C, x+u*np.cos(rot)-v*np.sin(rot), y+u*np.sin(rot)+v*np.cos(rot), h*(.8+.2*np.sin(a*2)), 1.9)
    from scipy.ndimage import gaussian_filter
    B = gaussian_filter(r.random((size, size)), 9, mode='wrap'); B = (B-B.min())/(B.max()-B.min())
    return (np.stack([A, C, B], 2)*255).astype(np.uint8)

def grow_region(P, masks, thick, picture=False):
    """triangles of the head where thick(mask values, positions) > 0. picture: corners are split where the skin picture is cut, and every corner knows its place in it"""
    m = P.m; vt = np.concatenate([m.bq[:, [0, 1, 2]], m.bq[:, [0, 2, 3]]]); tu = np.concatenate([m.bquv[:, [0, 1, 2]], m.bquv[:, [0, 2, 3]]])
    n = len(P.v); acc = np.zeros((n, 2)); cnt = np.zeros(n); uv = m.base.uv
    for k in range(3):
        u = uv[tu[:, k]]; s = np.stack([skin.sample_mask(masks['scalp'], u), skin.sample_mask(masks['full'], u)], 1); np.add.at(acc, vt[:, k], s); np.add.at(cnt, vt[:, k], 1)
    acc /= np.maximum(cnt, 1)[:, None]; T, dens = thick(acc[:, 0], acc[:, 1], P.v)
    keep = (dens[vt] > .06).any(1) & (T[vt] > 0).any(1); t = vt[keep]; u, inv = np.unique(t, return_inverse=True); inv = inv.reshape(t.shape)
    if not picture: return u, inv, T[u], dens[u]
    c, one = np.unique(np.stack([inv.ravel(), tu[keep].ravel()], 1), axis=0, return_inverse=True); return u, inv, T[u], dens[u], c[:, 0], uv[c[:, 1]], one.reshape(t.shape)

def fur(P, masks, scalp=.005, beard=0.0, layers=None, name='fur', curl=0.0):
    L = skin.landmarks(P); k = L['k']; ey = L['eye'][1]
    def thick(S, B, p):
        up = sm(ey-.01*k, ey+.075*k, p[:, 1]); sc = scalp*(.38+.62*up if scalp > .008 else .75+.25*up)*np.clip(S*1.3, 0, 1)**.6
        if scalp > .02:                                     # an afro is round: shorter towards the neck and the temples, long on top
            sc = scalp*(.30+.70*sm(ey-.045*k, ey+.085*k, p[:, 1]))*np.clip(S*1.2, 0, 1)**.8
        return np.maximum(sc, beard*np.clip(B*1.2, 0, 1)), np.maximum(S if scalp else 0*S, B if beard else 0*B)
    u, t, T, dens, src, head, tt = grow_region(P, masks, thick, True); v = P.v[u]; nr = cloth.smooth(cloth.vnormals(P.v, np.concatenate([P.m.bq[:, [0, 1, 2]], P.m.bq[:, [0, 2, 3]]]))[u], t, 3); nr /= np.linalg.norm(nr, axis=1)[:, None]
    if scalp > .02: c = (L['eye']*[0, 1, 0]+[0, .035*k, .045*k]); d = v-c; d /= np.linalg.norm(d, axis=1)[:, None]; nr = nr*.35+d*.65+[0, .12, 0]; nr /= np.linalg.norm(nr, axis=1)[:, None]
    # unroll around the crown so the strands keep their size
    c = np.array([0, L['top'][1]-.10*k, L['eye'][2]-.075*k]); d = v-c; th = np.arccos(np.clip(d[:, 1]/np.linalg.norm(d, axis=1), -1, 1)); ph = np.arctan2(d[:, 0], d[:, 2]); uv = np.stack([np.sin(ph), np.cos(ph)], 1)*(th*.098*k)[:, None]
    uv = cloth.arap_uv(v, t, uv, 12)/TILE*(1.7 if not scalp else 1)          # a beard has finer hairs
    N = layers or int(np.clip(np.ceil(max(scalp, beard)/.0016)+2, 4, 16)); V, F, S, TT, U = [], [], [], [], []; n = len(src); turns = max(scalp, beard)/.012
    for i in range(N):
        s = (i+.6)/N; V.append((v+nr*(T*s+.0004+.0002*i)[:, None])[src]); F.append(dens[src]); S.append(np.full(n, s)); TT.append(tt+i*n); a = 2*np.pi*turns*s; U.append((uv+np.array([np.cos(a), np.sin(a)])*.0016/TILE*curl*min(1, s*4))[src])          # curls wind upwards like springs
    w = P.m.W[u][src]; q = Part(name, np.concatenate(V), np.tile(nr[src], (N, 1)), np.concatenate(U), np.tile(w, (N, 1)), np.concatenate(TT), fur=np.stack([np.concatenate(S), np.concatenate(F), np.full(n*N, curl), np.full(n*N, .3 if beard else 0)], 1), head=np.tile(head, (N, 1))); return q

def twists(P, masks, length=.034, spacing=.0135, radius=.0046, seed=2, band=None):
    """short two-strand twists standing off the scalp"""
    L = skin.landmarks(P); k = L['k']; u, t, T, dens = grow_region(P, masks, lambda S, B, p: (S, S)); v = P.v[u]; nr = P.nrm[u]; r = np.random.default_rng(seed)
    a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]; ar = np.linalg.norm(np.cross(b-a, c-a), axis=1); pick = r.choice(len(t), 6000, p=ar/ar.sum()); s1, s2 = r.random((2, 6000)); m = s1+s2 > 1; s1[m], s2[m] = 1-s1[m], 1-s2[m]
    f = lambda q: q[t[pick, 0]]*(1-s1-s2)[:, None]+q[t[pick, 1]]*s1[:, None]+q[t[pick, 2]]*s2[:, None]; p, n, d = f(v), f(nr), f(dens[:, None])[:, 0]; n /= np.linalg.norm(n, axis=1)[:, None]
    ok = (d > .75) & (p[:, 1] > L['eye'][1]+(.012 if not band else .066)*k+(p[:, 2]-L['eye'][2]+.062*k)*.2); p, n = p[ok], n[ok]; sel = []
    for i in range(len(p)):
        if all(np.linalg.norm(p[i]-p[j]) > spacing*k for j in sel): sel.append(i)
    V, F, tt, uv, w = [], [], [], [], []; M, R = 9, 7; tree = cKDTree(P.bv); base = 0
    for i in sel:
        up = sm(L['eye'][1]+.02*k, L['top'][1]-.03*k, p[i, 1]); d0 = n[i]+np.array([0, .55*up, .12])+r.normal(0, .16, 3); d0 /= np.linalg.norm(d0); ln = length*(.7+.45*up)*r.uniform(.85, 1.15); q = p[i]-n[i]*.003; rings = []
        side = np.cross(d0, [.3, 1, .2]); side /= np.linalg.norm(side); tw = r.uniform(0, 6.28); dr = d0.copy()
        for j in range(R):
            s = j/(R-1); rad = radius*(1-.35*s)*(.55 if j == R-1 else 1); e1 = np.cross(dr, side); e1 /= np.linalg.norm(e1); e2 = np.cross(dr, e1); an = np.arange(M)/M*2*np.pi; rr = rad*(1+.22*np.cos(2*(an-tw-s*9)))
            V.append(q+rr[:, None]*(np.cos(an)[:, None]*e1+np.sin(an)[:, None]*e2)); uv.append(np.stack([an/6.28*.7+i*.37, np.full(M, s*1.1+i*.19)], 1)); F.append(np.stack([np.full(M, .35+.65*s), np.ones(M)], 1))
            q = q+dr*ln/(R-1); dr = dr+np.array([0, -.17*(1-up*.45), 0]); dr /= np.linalg.norm(dr)
        V.append(q[None]-dr*ln/(R-1)*.7); uv.append([[i*.37, 1.2+i*.19]]); F.append([[1, 1]])
        for j in range(R-1):
            for a in range(M): b = (a+1) % M; o = base+j*M; tt += [(o+a, o+b, o+M+a), (o+b, o+M+b, o+M+a)]
        o = base+(R-1)*M; tt += [(o+a, o+(a+1) % M, o+M) for a in range(M)]; base += R*M+1; w.append(np.repeat(P.bw[tree.query(p[i])[1]][None], R*M+1, 0))
    V, tt = np.concatenate(V), np.array(tt); nn = cloth.vnormals(V, tt); F = np.concatenate(F); q = Part('twists', V, nn, np.concatenate(uv), np.concatenate(w), tt, fur=np.concatenate([F, np.ones((len(F), 2))], 1), head=np.zeros((len(F), 2)))
    return q

def join(name, *ps):
    o = 0; t = []
    for p in ps: t.append(p.t+o); o += len(p.v)
    return Part(name, *[np.concatenate([getattr(p, a) for p in ps]) for a in ('v', 'n', 'uv', 'w')], np.concatenate(t), **{k: np.concatenate([p.tag[k] for p in ps]) for k in ('fur', 'head')})
