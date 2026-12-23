"""Hair that is grown on the head instead of being a cap: layered shells (tight curls, afro, beard), twists, and strips for straight hair.

Shell vertices carry four extra numbers: s = height of this layer (0 skin .. 1 tips), the length of the hair here (1 = LONG metres), how thick one layer
is (a share of the length) and what it is (0 hair, .3 beard, 1 a solid piece: twists). Between a layer and the one below it the shader follows the line of
sight through the curls (curlTex in human.js), so a few layers are enough. 'head' is the place in the picture of the masks: how densely hair grows there."""
import numpy as np
from scipy.spatial import cKDTree
import cloth
from cloth import sm
from people import Part, tri
import skin
LONG = 0.050

def fur_tile(size=256, seed=4):
    """fine structure for skin and cloth (fur.png). R: short dots, G: rings, B: soft clumps"""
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

def edge(S, fade): return np.clip((S-.035)/.965, 0, 1)**fade          # the same as hairEdge in human.js: the soft rim of the mask far down the neck is not hair
def grow_region(P, masks, grow):
    """the part of the head and the throat where hair grows. grow(density of the head's hair, of the full beard, of the goatee, how far from the edge of the hair (0..1), points) -> (length, density).
    -> points of the base mesh, triangles, length, density; and the same surface cut open where the skin picture is cut: point behind every corner, place in the skin picture, triangles"""
    m = P.m; vt = np.concatenate([m.bq[:, [0, 1, 2]], m.bq[:, [0, 2, 3]]]); tu = np.concatenate([m.bquv[:, [0, 1, 2]], m.bquv[:, [0, 2, 3]]])
    n = len(P.v); acc = np.zeros((n, 4)); cnt = np.zeros(n); uv = m.base.uv
    for k in range(3): u = uv[tu[:, k]]; np.add.at(acc, vt[:, k], np.stack([skin.sample_mask(masks[c], u) for c in ('scalp', 'full', 'goat', 'rise')], 1)); np.add.at(cnt, vt[:, k], 1)
    acc /= np.maximum(cnt, 1)[:, None]; T, dens = grow(*acc.T, P.v)
    keep = (dens[vt] > .03).any(1) & (T[vt] > 0).any(1); t = vt[keep]; u, inv = np.unique(t, return_inverse=True); inv = inv.reshape(t.shape)
    c, one = np.unique(np.stack([inv.ravel(), tu[keep].ravel()], 1), axis=0, return_inverse=True); return u, inv, T[u], dens[u], c[:, 0], uv[c[:, 1]], one.reshape(t.shape)

def finer(t, v, n, *more):
    """every triangle becomes four; the new corners lie on the curve through the old ones (their normals say how it bends), so a skull is round.
    -> triangles, points, normals, the other numbers of the corners, the two old corners behind every corner"""
    e = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1); u, inv = np.unique(e, axis=0, return_inverse=True); a, b = u.T; d = v[b]-v[a]; dot = lambda x, y: (x*y).sum(1)[:, None]
    mid = (v[a]+v[b])/2-(dot(d, n[a])*n[a]-dot(d, n[b])*n[b])/8; nn = n[a]+n[b]; nn /= np.linalg.norm(nn, axis=1)[:, None]; k = len(v); A, B, C = t.T; ab, bc, ca = k+inv.reshape(3, -1)
    T = np.concatenate([np.stack(x, 1) for x in ((A, ab, ca), (ab, B, bc), (ca, bc, C), (ab, bc, ca))]); i = np.arange(k); return (T, np.concatenate([v, mid]), np.concatenate([n, nn]), *[np.concatenate([q, (q[a]+q[b])/2]) for q in more], np.concatenate([np.stack([i, i], 1), u]))

def fur(P, masks, scalp=0.0, beard=0.0, goatee=0.0, layers=None, name='fur', fade=1.0):
    """hair of the head (scalp: length on top) or a beard. fade: 1 = shaved away towards the ears and the nape, less = fuller there"""
    L = skin.landmarks(P); k = L['k']; ey = L['eye'][1]; W = P.m.W; full = P.m.bq
    def grow(S, B, G, E, p):
        if scalp:
            S = edge(S, fade); up = sm(ey-.01*k, ey+.075*k, p[:, 1]); sc = scalp*(.38+.62*up if scalp > .008 else .75+.25*up)
            if scalp > .02: sc = scalp*(.30+.70*sm(ey-.045*k, ey+.085*k, p[:, 1]))          # an afro is round: shorter towards the neck and the temples, long on top
            return sc*S**.7*(.30+.70*E**.7), S
        D = np.maximum(B if beard else 0*B, G if goatee else 0*G); chin = sm(.055, .015, np.abs(p[:, 0])/k)*sm(.0, -.03, (p[:, 1]-L['mouth'][1])/k); return max(beard, goatee)*(.72+.28*chin)*np.clip(D*1.15, 0, 1)**.7, D          # a little longer at the chin
    tri_all = np.concatenate([full[:, [0, 1, 2]], full[:, [0, 2, 3]]]); u, t, T, dens, src, uv, tt = grow_region(P, masks, grow); head = skin.mask_uv(uv); v = P.v[u]; n0 = P.nrm[u]; nr = cloth.smooth(cloth.vnormals(P.v, tri_all)[u], t, 3); nr /= np.linalg.norm(nr, axis=1)[:, None]
    if scalp > .02: c = (L['eye']*[0, 1, 0]+[0, .035*k, .045*k]); d = v-c; d /= np.linalg.norm(d, axis=1)[:, None]; nr = nr*.35+d*.65+[0, .12, 0]; nr /= np.linalg.norm(nr, axis=1)[:, None]
    par = np.stack([u, u], 1)[src]; v, n0, T, nr, w = v[src], n0[src], T[src, None], nr[src], W[u][src]
    if scalp: tt, v, n0, T, nr, head, w, ends = finer(tt, v, n0, T, nr, head, w); par = u[src][ends]
    nr = nr/np.linalg.norm(nr, axis=1)[:, None]; T = T[:, 0]; n = len(v); N = layers or int(np.clip(np.ceil(max(scalp, beard, goatee)/.0040)+1.5, 3, 8)); s = (np.arange(N)+1)/N; rep = lambda x: np.tile(x, (N,)+(1,)*(x.ndim-1))
    V = np.concatenate([v+nr*(T*x)[:, None]+n0*(.0003+.0001*i) for i, x in enumerate(s)]); TT = np.concatenate([tt+i*n for i in range(N)])          # drawn from the skin outwards
    return Part(name, V, rep(nr), np.zeros((n*N, 2)), rep(w), TT, fur=np.stack([np.repeat(s, n), rep(T/LONG), np.full(n*N, 1/N), np.full(n*N, 0 if scalp else .3)], 1), head=rep(head), par=rep(par))

def crown(P, masks):
    """a shaved skull is seen against the light: the skin there once more, finer and round"""
    u, t, T, dens, src, uv, tt = grow_region(P, masks, lambda S, B, G, E, p: (S, S)); v, n, w = P.v[u][src], P.nrm[u][src], P.m.W[u][src]; tt, v, n, uv, w, ends = finer(tt, v, n, uv, w)
    return Part('crown', v+n*.00015, n, uv, w, tt, par=u[src][ends])

def scalp_of(P, masks, fade):
    """the skin of the head where hair can grow, fine and round: points, normals, density, triangles"""
    u, t, T, dens = grow_region(P, masks, lambda S, B, G, E, p: (S, edge(S, fade)))[:4]; v, n = P.v[u], P.nrm[u]; t, v, n, d, _ = finer(t, v, n, dens[:, None]); t, v, n, d, _ = finer(t, v, n, d); return v, n, d[:, 0], t

def groom(P, masks, style, fade=1.0, band=None, seed=5):
    """straight hair as a few thousand narrow strips with some hairs each. A strip is a bent line through three points: root, middle, tip (the game bends it).
    style: f(place on the head: x to his left, y up from the eyes, z forward, -1..1 on the skull; normal; direction away from the crown; random numbers) -> length, direction of the first and of the second half, distance from the skin;
    long, short: (strips per square centimetre, their width) where the hair is long and where it is short; wild: how far strips differ in direction, uneven: in length; clump: how far tips lean together"""
    r = np.random.default_rng(seed); L = skin.landmarks(P); k = L['k']; v, n, d, t = scalp_of(P, masks, fade); a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]; ar = np.linalg.norm(np.cross(b-a, c-a), axis=1)/2; unit = lambda q: q/np.maximum(np.linalg.norm(q, axis=1), 1e-9)[:, None]
    (Dl, wl), (Ds, ws) = style['long'], style['short']; M = int(ar.sum()*1e4*max(Dl, Ds)*4); pick = r.choice(len(t), M, p=ar/ar.sum()); s1, s2 = r.random((2, M)); m = s1+s2 > 1; s1[m], s2[m] = 1-s1[m], 1-s2[m]; mix = lambda q: q[t[pick, 0]]*(1-s1-s2)[:, None]+q[t[pick, 1]]*s1[:, None]+q[t[pick, 2]]*s2[:, None]
    p, nr, den = mix(v), unit(mix(n)), mix(d[:, None])[:, 0]; ok = den > r.random(M)*.75+.16; p, nr, den = p[ok], nr[ok], den[ok]
    mid = np.array([0, L['eye'][1], L['eye'][2]-.080*k]); crown = np.array([0, L['top'][1]-.006*k, L['eye'][2]-.118*k]); place = lambda p: (p-mid)/(np.array([.078, .125, .098])*k); away = lambda p, nr: _lie(p-crown, nr)
    ln = style['f'](place(p), nr, away(p, nr), r)[0]; far = sm(.010, .022, ln)
    # even spacing: a root too close to an earlier one is left out
    gap = .0075/np.sqrt(Ds+(Dl-Ds)*far); tree = cKDTree(p); keep = np.ones(len(p), bool)
    for i in range(len(p)):
        if keep[i]: q = np.array(tree.query_ball_point(p[i], gap[i])); keep[q[q > i]] = False
    p, nr, den = p[keep], nr[keep], den[keep]; m = len(p); ln, d0, d1, off = style['f'](place(p), nr, away(p, nr), r); far = sm(.010, .022, ln); un = style.get('uneven', .18); wild = style.get('wild', .12); ln = ln*k*(.35+.65*den)*r.uniform(1-un, 1+un, m)
    # hairs that stand together lean the same way: noise that changes slowly over the skin, and a little for every strip
    f = r.normal(0, 1, (3, 6)); w = r.normal(0, 1, (3, 6, 3))*70; ph = r.uniform(0, 6.28, (3, 6)); slow = np.stack([(np.sin(p@w[i].T+ph[i])*f[i]).sum(1) for i in range(3)], 1)/3; e = wild*slow+wild*.55*r.normal(0, 1, (m, 3)); d0 = unit(unit(d0)+e*.6); d1 = unit(unit(d1)+e*1.2)
    A = p-nr*.0008; B = A+d0*(ln*.5)[:, None]; C = B+d1*(ln*.5)[:, None]; sk = cKDTree(v); low = np.minimum(off*r.uniform(.35, 1.15, m), ln*.8)
    # locks: the tips of neighbours lean together
    lead = r.permutation(m)[:max(8, m//style.get('lock', 14))]; j = lead[cKDTree((A+B)[lead]*.5).query((A+B)*.5)[1]]; g = (style.get('clump', .45)*far*sm(.55, .85, (unit(C-A)*unit((C-A)[j])).sum(1)))[:, None]; C = C+(C[j]+(A-A[j])*.35-C)*g; B = B+(B[j]+(A-A[j])*.75-B)*g*.6
    for _ in range(5):          # nothing goes into the skin; the length stays
        for Q, h in ((B, low*.8), (C, low)): i = sk.query(Q)[1]; dist = ((Q-v[i])*n[i]).sum(1); Q += n[i]*np.maximum(h-dist, 0)[:, None]
        B[:] = A+unit(B-A)*(ln*.5)[:, None]; C[:] = B+unit(C-B)*(ln*.5)[:, None]
    if band is not None:          # nothing runs through the headband
        c0, ax, wd = band; cur = np.stack([A, (A+B)/2, B, (B+C)/2, C], 1); h = np.abs((cur-c0)@ax); free = (h > wd*.5+.0015).all(1); A, B, C, nr, ln, p, den, far = [q[free] for q in (A, B, C, nr, ln, p, den, far)]; m = len(A)
    # what lies deeper in the hair gets less light
    pts = np.concatenate([B, C]); i = sk.query(pts)[1]; high = ((pts-v[i])*n[i]).sum(1); tr = cKDTree(pts); over = np.array([np.sum(np.clip((high[q]-high[j])/.004, 0, 1)) for j, q in enumerate(tr.query_ball_point(pts, .0055))]); occ = np.exp(-over*style.get('dark', .16)); occ = (occ[:m]+occ[m:]*1.5)/2.5
    side = r.normal(0, .28, m)[:, None]*np.cross(nr, unit(C-A)); o = np.argsort(r.random(m)); q = np.concatenate([A, B, C], 1)[o]; sel = (np.where(den < .60, 6, np.where(far > .15, 0, 3))+r.random(m)*np.where(den < .60, 1.99, 2.99))/8          # which of the eight pictures (lockTex): 0-2 a lock of long hair, 3-5 short hairs, 6-7 a few single ones
    return dict(p=q, n=unit(nr+side)[o], w=((ws+(wl-ws)*far)*r.uniform(.75, 1.25, m))[o], occ=occ[o], seed=sel[o], edge=1-sm(.60, .97, den)[o])

def _lie(q, nr): q = np.broadcast_to(q, nr.shape); q = q-(q*nr).sum(1)[:, None]*nr; return q/np.maximum(np.linalg.norm(q, axis=1), 1e-6)[:, None]
_X, _Y, _Z = np.eye(3); _c = lambda q: np.asarray(q)[:, None]
def _buzz(x, nr, g, r): t = sm(.40, .75, x[:, 1]); return .0060+.0025*t, nr*.45+g*.8, nr*.25+g, .0014+0*t
def _crew(x, nr, g, r):          # a brush on top, a little longer in front
    t, f = sm(.42, .78, x[:, 1]), sm(0, .8, x[:, 2]); c = _lie(g*.6+_Z*_c(.9*t)-_Y*_c(.5*(1-t)), nr); return .0070+t*(.0075+.0040*f), nr*_c(.45+.55*t)+c*_c(.85-.45*t), nr*_c(.10+.75*t)+c*.85, .0018+.0050*t
def _crop(x, nr, g, r):          # brushed forward, rough
    t = sm(.38, .72, x[:, 1]); c = _lie(g*.8+_Z*_c(.7*t)-_Y*_c(.5*(1-t)), nr); return .0080+.0190*t, nr*_c(.45+.40*t)+c*_c(.85-.30*t), nr*_c(.10+.35*t*r.random(len(x)))+c, .0020+.0060*t
def _quiff(x, nr, g, r):          # short sides, the top stands up in front and falls back
    t, f = sm(.50, .80, x[:, 1]), sm(-.1, .85, x[:, 2]); s = _lie(g*.6-_Y*.8-_Z*.55, nr); back = _lie(-_Z-_X*.38, nr)
    return .0085+t*(.0300+.0190*f), _c(1-t)*(nr*.40+s*.85)+_c(t)*(nr*.55+_Y*.5+back*_c(.65-.50*f)+_Z*_c(.10*f)), _c(1-t)*(nr*.05+s)+_c(t)*(nr*.10+back+_Y*.08), .0018+t*(.0060+.0125*f)
def _fringe(x, nr, g, r):          # falls from the crown to all sides, over the forehead in front
    t, f = sm(.32, .72, x[:, 1]), sm(.25, .85, x[:, 2]); c = _lie(g+_Z*_c(.25*t), nr); d = _lie(g-_Y*.35+_X*.12, nr); return .0100+t*(.0390+.0320*f), nr*_c(.35+.30*t)+c*.9, d+nr*.02-_Y*_c(.55*f), .0020+t*(.0075-.0025*f)
def _part(x, nr, g, r, lng=.050, vol=.009):          # parted on his left, combed over to the right
    t = sm(.46, .74, x[:, 1]); w = np.where(x[:, 0] > .36, 1., -1.); f = sm(.3, .9, x[:, 2]); s = _lie(g*.5-_Y*.8-_Z*.50, nr); c = _lie(_X*_c(w)-_Z*_c(.42+.20*f), nr); near = np.exp(-((x[:, 0]-.36)/.45)**2)
    return .0085+t*lng*np.where(w > 0, .55, 1.), _c(1-t)*(nr*.40+s*.85)+_c(t)*(nr*_c(.50+.30*near)+_Y*_c(.25*f)+c*.75), _c(1-t)*(nr*.05+s)+_c(t)*(c-_Y*.10), .0018+t*vol*(.55+.45*near)
STYLES = dict(buzz=dict(f=_buzz, base=.85, long=(11, .0024), short=(11, .0024), rows=3, under=.0020, wild=.10), crew=dict(f=_crew, long=(11, .0018), short=(11, .0025), rows=3, under=.0026, wild=.16, clump=.25), crop=dict(f=_crop, long=(9, .0021), short=(11, .0025), rows=4, under=.0030, wild=.22, uneven=.30, clump=.5),
    quiff=dict(f=_quiff, long=(8.5, .0030), short=(11, .0026), rows=5, under=.0028, wild=.13, uneven=.20), fringe=dict(f=_fringe, long=(8.5, .0031), short=(11, .0026), rows=5, under=.0030, wild=.13, uneven=.20), part=dict(f=_part, long=(8.5, .0030), short=(11, .0026), rows=5, under=.0028, wild=.09),
    neat=dict(f=lambda x, nr, g, r: _part(x, nr, g, r, .024, .005), long=(9, .0026), short=(11, .0025), rows=4, under=.0026, wild=.08))

def twists(P, masks, length=.034, spacing=.0098, radius=.0043, seed=2, band=None):
    """short two-strand twists standing off the scalp"""
    L = skin.landmarks(P); k = L['k']; u, t, T, dens = grow_region(P, masks, lambda S, B, G, E, p: (S, S))[:4]; v = P.v[u]; nr = P.nrm[u]; r = np.random.default_rng(seed)
    a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]; ar = np.linalg.norm(np.cross(b-a, c-a), axis=1); pick = r.choice(len(t), 9000, p=ar/ar.sum()); s1, s2 = r.random((2, 9000)); m = s1+s2 > 1; s1[m], s2[m] = 1-s1[m], 1-s2[m]
    f = lambda q: q[t[pick, 0]]*(1-s1-s2)[:, None]+q[t[pick, 1]]*s1[:, None]+q[t[pick, 2]]*s2[:, None]; p, n, d = f(v), f(nr), f(dens[:, None])[:, 0]; n /= np.linalg.norm(n, axis=1)[:, None]
    ok = (d > .75) & (p[:, 1] > L['eye'][1]+(.012 if not band else .066)*k+(p[:, 2]-L['eye'][2]+.062*k)*.2); p, n = p[ok], n[ok]; sel = []
    for i in range(len(p)):
        if all(np.linalg.norm(p[i]-p[j]) > spacing*k for j in sel): sel.append(i)
    V, F, tt, uv, w = [], [], [], [], []; M, R = 9, 7; tree = cKDTree(P.bv); base = 0
    for i in sel:
        up = sm(L['eye'][1]+.02*k, L['top'][1]-.03*k, p[i, 1]); d0 = n[i]+np.array([0, .30*up, .12])+r.normal(0, .24, 3); d0 /= np.linalg.norm(d0); ln = length*(.7+.45*up)*r.uniform(.85, 1.15); q = p[i]-n[i]*.003; rings = []
        side = np.cross(d0, [.3, 1, .2]); side /= np.linalg.norm(side); tw = r.uniform(0, 6.28); dr = d0.copy(); bend = r.normal(0, .06, 3)
        for j in range(R):
            s = j/(R-1); rad = radius*(1-.35*s)*(.55 if j == R-1 else 1); e1 = np.cross(dr, side); e1 /= np.linalg.norm(e1); e2 = np.cross(dr, e1); an = np.arange(M)/M*2*np.pi; rr = rad*(1+.22*np.cos(2*(an-tw-s*9)))
            V.append(q+rr[:, None]*(np.cos(an)[:, None]*e1+np.sin(an)[:, None]*e2)); uv.append(np.stack([an/6.28*.7+i*.37, np.full(M, s*1.1+i*.19)], 1)); F.append(np.stack([np.full(M, .35+.65*s), np.ones(M)], 1))
            q = q+dr*ln/(R-1); dr = dr+np.array([0, -.24*(1-up*.30), 0])+bend; dr /= np.linalg.norm(dr)
        V.append(q[None]-dr*ln/(R-1)*.7); uv.append([[i*.37, 1.2+i*.19]]); F.append([[1, 1]])
        for j in range(R-1):
            for a in range(M): b = (a+1) % M; o = base+j*M; tt += [(o+a, o+b, o+M+a), (o+b, o+M+b, o+M+a)]
        o = base+(R-1)*M; tt += [(o+a, o+(a+1) % M, o+M) for a in range(M)]; base += R*M+1; w.append(np.repeat(P.bw[tree.query(p[i])[1]][None], R*M+1, 0))
    V, tt = np.concatenate(V), np.array(tt); nn = cloth.vnormals(V, tt); F = np.concatenate(F); q = Part('twists', V, nn, np.concatenate(uv), np.concatenate(w), tt, fur=np.concatenate([F, np.ones((len(F), 2))], 1), head=np.zeros((len(F), 2)), par=np.full((len(F), 2), -1))
    return q

def join(name, *ps):
    o = 0; t = []
    for p in ps: t.append(p.t+o); o += len(p.v)
    return Part(name, *[np.concatenate([getattr(p, a) for p in ps]) for a in ('v', 'n', 'uv', 'w')], np.concatenate(t), **{k: np.concatenate([p.tag[k] for p in ps]) for k in ('fur', 'head', 'par')})
