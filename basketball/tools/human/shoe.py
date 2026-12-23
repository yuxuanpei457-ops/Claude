"""Basketball shoes, modelled from scratch (no maker's design): sculpted sole, padded upper that is cut low, middle or high, tongue and laces.

Own frame, for a bare foot of 28.1 cm: Z from the back of the heel forwards, Y up from the floor, X to the outside of the foot. The game paints the
shoe from these coordinates: uv = (Z, Y)/UV, colour = (X, part, -, 0)."""
import numpy as np
from scipy.interpolate import PchipInterpolator as Pchip
from skimage.measure import marching_cubes
from scipy.spatial import cKDTree
import cloth
from cloth import sm, clip, largest, remesh, boundary_loops, vnormals
from people import Part
from rig import DI

LEN, UV, XR, FOOT, HEEL = .306, .32, .16, .281, .012         # outer length; ranges of the stored coordinates; bare foot; heel of the foot inside the shoe
UPPER, LINING, TONGUE, LACE, MID, OUT = range(6)
CUTS = dict(low=(-.052, 1.2), mid=(0, 1), high=(.020, 1.15))  # collar: lift, and how much its line swings
_z = np.array([0, .03, .065, .10, .14, .18, .215, .245, .275, LEN])
_lat = Pchip(_z, [.040, .041, .042, .043, .047, .055, .0595, .058, .053, .050]); _med = Pchip(_z, [.040, .040, .039, .0375, .0385, .0435, .0485, .049, .0475, .046])
_top = Pchip([0, .014, .035, .065, .10, .14, .18, .215, .245, .270, .288, .300, LEN], [.035, .045, .075, .13, .148, .131, .109, .091, .081, .0755, .0715, .069, .067])
_rim = Pchip([0, .03, .08, .14, .20, .25, .285, LEN], [.047, .042, .037, .033, .031, .033, .039, .045])          # upper edge of the sole
def _cap(Z):
    """rounded heel and toe"""
    a = np.clip((.045-Z)/.045, 0, 1); b = np.clip((Z-.222)/(LEN-.222), 0, 1); return np.maximum(1-a**2.5, 0)**(1/2.5)*np.maximum(1-b**2.15, 0)**(1/2.15)
def _spring(Z): return .013*sm(.238, LEN+.012, Z)**1.4+.0045*(1-sm(0, .032, Z))
def _shift(Z): return -.0045*sm(.21, LEN, Z)                  # the toe points a little inwards

def body_field(ankle):
    """signed 'distance' of the upper. ankle: rows of (Y, centre X, centre Z, half width, half depth) of the leg that goes in"""
    ys, cx, cz, a, b = ankle
    def f(X, Y, Z):
        c = _cap(Z); L, M = _lat(np.clip(Z, 0, LEN))-.0015, _med(np.clip(Z, 0, LEN))-.0015; xc = (L-M)/2+_shift(Z); A = np.maximum((L+M)/2*c, 1e-4); yw = .034
        B = np.maximum(_top(np.clip(Z, 0, LEN))-yw, .004)*np.where(Z > .2, np.maximum(c, .02)**.42, 1); p = 1.72+.78*sm(.17, .245, Z)+.5*(1-sm(.05, .11, Z)); u = np.abs(X-xc)/A
        r = np.where(Y > yw, (u**p+(np.maximum(Y-yw, 0)/B)**p)**(1/p), u/(1-.12*np.clip((yw-Y)/yw, 0, 1))); F = (r-1)*np.maximum(np.minimum(A, B), .012)+np.maximum(-Z, 0)+np.maximum(Z-LEN, 0)
        w, d = np.interp(Y, ys, a), np.interp(Y, ys, b); s = (np.sqrt(((X-np.interp(Y, ys, cx))/w)**2+((Z-np.interp(Y, ys, cz))/d)**2)-1)*np.minimum(w, d); s = np.maximum(s, .028-Y); k = .022
        q = np.clip(.5+.5*(s-F)/k, 0, 1); return s*(1-q)+F*q-k*q*(1-q)
    return f

def collar(X, Z, ankle, cut):
    lift, sw = CUTS[cut]; ys, cx, cz, a, b = ankle; x0, z0 = np.interp(.12, ys, cx), np.interp(.12, ys, cz); c = (Z-z0)/np.maximum(np.hypot(X-x0, Z-z0), 1e-5)
    return .130+lift+sw*(.036*np.maximum(c, 0)**1.3+.024*np.maximum(-c, 0)**2.2)

def march(F, C, n, t1=.14):
    """where rays from the inside meet the surface"""
    ts = np.arange(0, t1, .001); P = C[:, None]+n[:, None]*ts[None, :, None]; v = F(P[..., 0], P[..., 1], P[..., 2]); i = np.argmax(v > 0, 1).clip(1); r = np.arange(len(C)); a, b = v[r, i-1], v[r, i]; s = a/(a-b+1e-12); return C+n*(ts[i-1]+s*.001)[:, None]

def tube(rows, wrap=True, close=(False, False)):
    """grid of points (m rows, n around) -> vertices, triangles"""
    m, n = rows.shape[:2]; v = rows.reshape(-1, 3); t = []
    for j in range(m-1):
        for i in range(n if wrap else n-1): a, b = j*n+i, j*n+(i+1) % n; t += [(a, b, a+n), (b, b+n, a+n)]
    for end, on in zip((0, m-1), close):
        if on: c = len(v); v = np.vstack([v, rows[end].mean(0)]); t += [(c, end*n+(i+1) % n, end*n+i) if end == 0 else (c, end*n+i, end*n+(i+1) % n) for i in range(n)]
    return v, np.array(t)

def outward(v, t, c):
    """triangles turned so that they look away from c (points inside)"""
    n = np.cross(v[t[:, 1]]-v[t[:, 0]], v[t[:, 2]]-v[t[:, 0]]); m = v[t].mean(1); return t if ((m-c(m))*n).sum() > 0 else t[:, ::-1]

def model(ankle, cut='mid', size=.0088):
    """-> list of (part, vertices, triangles) in the shoe's own frame"""
    F = body_field(ankle); out = []; h = .0035; lo = np.array([-.075, .010, -.012]); hi = np.array([.085, .225, LEN+.012]); dim = np.ceil((hi-lo)/h).astype(int); G = np.meshgrid(*[lo[i]+np.arange(dim[i])*h for i in range(3)], indexing='ij')
    axis = lambda p: np.stack([np.zeros(len(p)), np.clip(p[:, 1], .03, .06)+np.clip(p[:, 1]-.10, 0, 1), np.where(p[:, 1] > .095, .075, np.clip(p[:, 2], .05, .25))], 1)
    # ---- upper ----
    v, t, _, _ = marching_cubes(F(*G), 0., spacing=(h, h, h)); v = v+lo; t = outward(v, t.astype(np.int64), axis); f = np.minimum(collar(v[:, 0], v[:, 2], ankle, cut)-v[:, 1], v[:, 1]-(_rim(np.clip(v[:, 2], 0, LEN))-.007))
    v, t = clip(v, t, f); v, t = largest(v, t); v, t = remesh(v, t, size); v, t = largest(v, t); t = outward(v, t, axis)
    loops = sorted(boundary_loops(t)[:2], key=lambda l: v[l][:, 1].mean()); l = loops[-1]; p = v[l].copy()
    for _ in range(3): p = p*.5+(np.roll(p, 1, 0)+np.roll(p, -1, 0))*.25
    p[:, 1] = collar(p[:, 0], p[:, 2], ankle, cut); v[l] = p; out.append((UPPER, v, t))
    # ---- padded collar, rolled inwards ----
    N = 44; s = np.r_[0, np.cumsum(np.linalg.norm(np.roll(p, -1, 0)-p, axis=1))]; q = np.r_[p, p[:1]]; u = np.linspace(0, s[-1], N, endpoint=False); p = np.stack([np.interp(u, s, q[:, k]) for k in range(3)], 1); tg = np.roll(p, -1, 0)-np.roll(p, 1, 0); o = np.stack([tg[:, 2], 0*u, -tg[:, 0]], 1); o /= np.linalg.norm(o, axis=1)[:, None]
    c0 = np.array([np.interp(.12, ankle[0], ankle[1]), 0, np.interp(.12, ankle[0], ankle[2])]); o *= np.sign(((p-c0)*o).sum(1).mean()); rows = [p+o*a+np.array([0, b, 0]) for a, b in ((-.0005, -.003), (.0024, .0030), (.0022, .0085), (-.0020, .0118), (-.0074, .0098), (-.0108, .001), (-.0118, -.020), (-.0128, -.046))]
    vv, tt = tube(np.array(rows)); n = np.cross(vv[tt[:, 1]]-vv[tt[:, 0]], vv[tt[:, 2]]-vv[tt[:, 0]]); up = vv[tt].mean(1)-np.array([rows[0][i % N]-o[i % N]*.005-[0, .004, 0] for i in tt[:, 0]]); tt = tt if (n*up).sum() > 0 else tt[:, ::-1]; out.append((LINING, vv, tt))
    # ---- tongue ----
    low = cut == 'low'; top, hy, sw = (.088, .100, 42) if not low else (.112, .092, 30)
    def ridge(s):                                             # along the instep and up the shin: a point inside the shoe, and the direction to the surface
        e = np.maximum(s-1, 0); c = np.minimum(s, 1); a = np.radians(16+sw*c+np.minimum(e*60, 74-16-sw)); return np.stack([0*s, .045+(hy-.045)*c+e*.11, .196+(top-.196)*c-e*.012], 1), np.stack([0*s, np.cos(a), np.sin(a)], 1)
    C, n = ridge(np.linspace(.45, 2.2, 90)); R = march(F, C, n); e = int(np.argmax(R[:, 1] > collar(R[:, 0], R[:, 2], ankle, cut)-.001)); assert e > 6; d = R[e]-R[e-5]; d /= np.linalg.norm(d); th = np.arange(14)/14*2*np.pi; rows = []; core = []
    def across(q, m, X): return march(F, q[None]+np.stack([X, 0*X, 0*X], 1), np.tile(m, (len(X), 1)))-m*.0040
    for a, w, h_ in zip(np.linspace(0, e, 5).astype(int), (.026, .0275, .029, .030, .030), (.004, .005, .0055, .006, .006)):
        X = w*np.sign(np.cos(th))*np.abs(np.cos(th))**.8; Q = across(C[a], n[a], X); rows.append(Q+n[a]*(h_*(np.sin(th)-1))[:, None]); core.append(Q.mean(0)-n[a]*h_)
    last, m = across(C[e], n[e], X), n[e]
    for u, w, h_ in ((.009, .985, .006), (.019, .95, .0058), (.026, .82, .0045), (.030, .52, .0015)): rows.append(last*[w, 1, 1]+d*u+m*(.0125*(u/.030)**1.3+h_*(np.sin(th)-1)-.0045*(1-w))[:, None]); core.append(rows[-1].mean(0))
    vv, tt = tube(np.array(rows), close=(False, True)); core = np.array(core); out.append((TONGUE, vv, outward(vv, tt, lambda m: np.array([core[np.linalg.norm(core-x*[0, 1, 1], axis=1).argmin()]*[0, 1, 1]+[x[0]*.75, 0, 0] for x in m]))))
    # ---- laces ----
    nb, smax = dict(low=(6, 1), mid=(8, 1.18), high=(9, 1.36))[cut]; th = np.arange(6)/6*2*np.pi; V, T = [], []; no = 0
    for j in range(nb):
        s = j/(nb-1)*smax; C, n = [q[0] for q in ridge(np.array([s]))]; ta = np.array([0, -n[2], n[1]]); w = .0225-.002*s; C = C+np.linspace(-w, w, 7)[:, None]*[1 if j % 2 else -1, 0, 0]+ta*np.linspace(-.0022, .0022, 7)[:, None]
        P = march(F, C, np.tile(n, (7, 1)))+n*(.0013-.0040*(np.abs(np.linspace(-1, 1, 7))**8))[:, None]; vv, tt = tube(np.array([q+ta*(.0046*np.cos(a))+n*(.0018*np.sin(a)) for a in th for q in P]).reshape(6, 7, 3).transpose(1, 0, 2)); tt = outward(vv, tt, lambda m: np.array([P[np.abs(P-x).sum(1).argmin()] for x in m])); V.append(vv); T.append(tt+no); no += len(vv)
    out.append((LACE, np.concatenate(V), np.concatenate(T)))
    # ---- sole ----
    M = 29; ph = np.linspace(0, np.pi, M); Z = LEN/2*(1-np.cos(ph)); Z[0], Z[-1] = 0, LEN; c = _cap(Z); xl, xm = _lat(Z)*c+_shift(Z), -_med(Z)*c+_shift(Z); ring = np.concatenate([np.stack([xl, Z], 1), np.stack([xm, Z], 1)[-2:0:-1]]); K = len(ring)
    tg = np.roll(ring, -1, 0)-np.roll(ring, 1, 0); o = np.stack([tg[:, 1], -tg[:, 0]], 1); o /= np.linalg.norm(o, axis=1)[:, None]; o *= np.sign(((ring-[0, .15])*o).sum(1).mean()); Zr = ring[:, 1]; rim = _rim(Zr); sp = _spring(Zr); fl = 1+.35*(1-sm(0, .05, Zr))+.10*sm(.16, .21, Zr)
    def row(d, y): return np.stack([ring[:, 0]+o[:, 0]*d*fl, y, ring[:, 1]+o[:, 1]*d*fl], 1)
    inside = lambda m: np.stack([np.zeros(len(m)), np.full(len(m), .015), np.clip(m[:, 2], .04, .265)], 1)
    up = [row(-.0045, rim-.0015), row(.0004, rim+.0012), row(.0028, rim-.0014), row(.0044, sp+(rim-sp)*.68), row(.0026, sp+(rim-sp)*.585), row(.0050, sp+(rim-sp)*.49), row(.0060, sp+.0085)]; vv, tt = tube(np.array(up)); out.append((MID, vv, outward(vv, tt, inside)))
    lo_ = [row(.0060, sp+.0085), row(.0060, sp+.0030), row(.0040, sp)]; vv, tt = tube(np.array(lo_)); tt = outward(vv, tt, inside); b = len(vv); base = lo_[-1]; cap = [];                         # the underside: its own points, so that its edge stays sharp
    for i in range(M-1): a, d = i, (K-i) % K; a2, d2 = i+1, (K-i-1) % K; cap += [(b+a, b+a2, b+d)]*(1 if a != d else 0)+[(b+a2, b+d2, b+d)]*(1 if a2 != d2 else 0)
    vv = np.vstack([vv, base]); cap = np.array(cap); n = np.cross(vv[cap[:, 1]]-vv[cap[:, 0]], vv[cap[:, 2]]-vv[cap[:, 0]]); cap = cap if n[:, 1].sum() < 0 else cap[:, ::-1]; out.append((OUT, vv, np.concatenate([tt, cap]))); return out

def frame(P, S):
    """where the shoe of side S sits on this person: (points of the person -> own frame, own frame -> person, size, rows of the leg for body_field)"""
    sd = 1 if S == '.L' else -1; near = lambda p: (p[..., 0]*sd > 0) & (p[..., 1] < .34*P.H/2) & (np.abs(p[..., 0]) < .42); b = P.bv[near(P.bv)]; f = b[b[:, 1] < .115*P.H/2]; A, B = P.J['foot'+S], P.J['toe'+S]
    zh = f[:, 2].min(); q = (f[:, 2].max()-zh)/FOOT; tilt = (B[0]-A[0])*sd/(B[2]-A[2])*.8
    def own(p): return np.stack([((p[:, 0]-A[0])*sd-tilt*(p[:, 2]-A[2]))/q, p[:, 1]/q, (p[:, 2]-zh)/q+HEEL], 1)
    def back(v): z = zh+(v[:, 2]-HEEL)*q; return np.stack([A[0]+sd*(v[:, 0]*q+tilt*(z-A[2])), v[:, 1]*q, z], 1)
    e = np.unique(np.sort(np.concatenate([P.bt[:, [0, 1]], P.bt[:, [1, 2]], P.bt[:, [2, 0]]]), 1), axis=0); e = e[near(P.bv[e]).all(1)]; E0, E1 = own(P.bv[e[:, 0]]), own(P.bv[e[:, 1]]); rows = []
    for y in (.09, .11, .13, .15, .17, .19, .21, .23):
        m = (E0[:, 1]-y)*(E1[:, 1]-y) < 0; k = ((y-E0[m, 1])/(E1[m, 1]-E0[m, 1]))[:, None]; r = E0[m]*(1-k)+E1[m]*k; r = r[r[:, 2] < .175]              # the ring where the leg passes this height
        x0, x1, z0, z1 = r[:, 0].min(), r[:, 0].max(), r[:, 2].min(), min(r[:, 2].max(), .125 if y > .12 else .135); rows.append((y, (x0+x1)/2, (z0+z1)/2+.0005, (x1-x0)/2+(.0085 if y < .12 else .0125), (z1-z0)/2+.0115))
    x, z, d = rows[0][1], rows[0][2], rows[0][4]; rows = [(.025, x*.3, z+.001, .0335, d-.009), (.050, x*.6, z, .0360, d-.006)]+rows                  # below the ankle bones: the heel cup
    an = np.array(rows).T; an[1:] = np.array([np.convolve(np.pad(r, 1, mode='edge'), [.25, .5, .25], 'valid') for r in an[1:]]); return own, back, q, an

def above(P, S, cut):
    """-> function: how far points of the person are above the collar of the shoe (m)"""
    own, _, q, an = frame(P, S); return lambda p: (lambda o: (o[:, 1]-collar(o[:, 0], o[:, 2], an, cut))*q)(own(p))

def pair(P, cut='mid'):
    """both shoes on the feet of this person -> [Part, Part]"""
    res = []
    for S, sd in (('.L', 1), ('.R', -1)):
        _, back, _, an = frame(P, S); V, N, U, W, T, C = [], [], [], [], [], []; o = 0
        for part, v, t in model(an, cut):
            n = vnormals(v, t); w = np.zeros((len(v), P.bw.shape[1])); toe = sm(.186, .262, v[:, 2])*(1-sm(.07, .11, v[:, 1])); leg = sm(.112, .185, v[:, 1])*.7; w[:, DI['toe'+S]] = toe*(1-leg); w[:, DI['lowerleg02'+S]] = leg; w[:, DI['foot'+S]] = (1-toe)*(1-leg)
            if part == TONGUE: m = sm(.105, .150, v[:, 1])[:, None]; w = w*(1-m)+P.bw[cKDTree(P.bv).query(back(v))[1]]*m          # its upper end leans on the shin and bends with it, or the sock comes through
            V.append(back(v)); N.append(n*[sd, 1, 1]); U.append(np.stack([v[:, 2]/UV, v[:, 1]/UV], 1)); C.append(np.stack([np.clip(v[:, 0]/XR+.5, 0, 1)*255, np.full(len(v), part*40.), np.zeros(len(v)), np.zeros(len(v))], 1)); W.append(w); T.append((t if sd > 0 else t[:, ::-1])+o); o += len(v)
        res.append(Part('shoe'+S, np.concatenate(V), np.concatenate(N), np.concatenate(U), np.concatenate(W), np.concatenate(T), col=np.concatenate(C)))
    return res
