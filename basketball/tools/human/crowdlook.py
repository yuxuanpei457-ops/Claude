"""The last hand on the picture of the spectators (crowd.webp, made by crowd.py): folds in their clothes, locks in their hair, clearer faces.

    python crowdlook.py <folder>/crowd.json <folder>/crowd.webp <folder>/crowd_49.webp [number,number,...]
The small simulation in crowd.py leaves shirts and trousers nearly smooth, and from close by they looked like modelling clay. Here every point
of cloth is taken back to somebody who stands with his arms stretched out. There it gets two kinds of folds: those of the referee's shirt and
trousers (his normal map, MakeHuman, CC0), carried over by the nearest place and mirrored or mixed so that no two people have the same, and
creases drawn as strokes where cloth is pushed together or pulled (belly, armpits, elbows, crotch, knees, ankles), others for those who sit than
for those who jump. What the lamps of the hall make of them goes into the picture: nothing of this costs anything while the game runs."""
import sys, os, json, base64, gzip, tempfile, numpy as np
from numba import njit
from PIL import Image
from scipy.ndimage import gaussian_filter, distance_transform_edt
CELL, GRID = 512, 6
T={'Int8':'i1','Uint8':'u1','Int16':'<i2','Uint16':'<u2','Uint32':'<u4','Float32':'<f4'}; MX={'Int8':127,'Uint8':255,'Int16':32767,'Uint16':65535}
class Un:
    """reads what pack.py has written"""
    def __init__(s,path):
        raw=gzip.decompress(base64.b64decode(json.load(open(path))['gz'])); n=int(np.frombuffer(raw[:4],'<u4')[0]); s.h=json.loads(raw[4:4+n]); s.b=raw; s.o=4+n; s.meta=s.h['meta']
    def raw(s,k):
        a=s.h['a'][k]; t=np.dtype(T[a['t']]); o=s.o+a['o']; c=a['c']; z=a.get('z')
        if not z: return np.frombuffer(s.b,t,c,o).copy()
        n=3 if z==3 else a['n']; R=c//n; w=t.itemsize; b=np.frombuffer(s.b,np.uint8,c*w,o).reshape(w,-1); u=b[0].astype(np.int64)
        if w==2: u=u|(b[1].astype(np.int64)<<8)
        x=np.where(u&1,-((u+1)>>1),u>>1).reshape(n,R).T
        if z==1: x=np.cumsum(x,0)
        if z==3: f=np.cumsum(x[:,0]); x=np.c_[f,f+x[:,1],f+x[:,2]]
        return x.ravel().astype(np.int64).astype(t)
    def num(s,k):
        a=s.h['a'][k]; r=s.raw(k); return r.astype(np.float64)*(a['s']/MX[a['t']] if 's' in a else 1).__float__() if 's' in a else r.astype(np.float64)
lin = lambda c: np.where(c <= .04045, c/12.92, ((c+.055)/1.055)**2.4); srgb = lambda c: np.where(c <= .0031308, c*12.92, 1.055*np.maximum(c, 0)**(1/2.4)-.055)

@njit(cache=True)
def raster(P, A, out, hit):
    H, W = hit.shape
    for t in range(P.shape[0]):
        x0, y0 = P[t, 0]; x1, y1 = P[t, 1]; x2, y2 = P[t, 2]; d = (y1-y2)*(x0-x2)+(x2-x1)*(y0-y2)
        if abs(d) < 1e-9: continue
        for y in range(max(0, int(np.floor(min(y0, y1, y2)-.8))), min(H-1, int(np.ceil(max(y0, y1, y2)+.8)))+1):
            for x in range(max(0, int(np.floor(min(x0, x1, x2)-.8))), min(W-1, int(np.ceil(max(x0, x1, x2)+.8)))+1):
                px, py = x+.5, y+.5; a = ((y1-y2)*(px-x2)+(x2-x1)*(py-y2))/d; b = ((y2-y0)*(px-x2)+(x0-x2)*(py-y2))/d; c = 1-a-b; m = min(a, b, c)
                if m < -.6: continue
                q = 2 if m >= -1e-6 else 1
                if hit[y, x] >= q: continue
                hit[y, x] = q
                for k in range(A.shape[2]): out[y, x, k] = a*A[t, 0, k]+b*A[t, 1, k]+c*A[t, 2, k]

def quat(q):
    x, y, z, w = q.T; return np.stack([1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w), 2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w), 2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)], 1).reshape(-1, 3, 3)
_nz = np.random.default_rng(7).normal(0, 1, (32, 32, 32))
def noise(p, s, k=0):
    q = p/s+k*7.31; i = np.floor(q).astype(int); f = q-i; f = f*f*(3-2*f); o = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): o = o+_nz[(i[..., 0]+a) % 32, (i[..., 1]+b) % 32, (i[..., 2]+c) % 32]*np.abs(1-a-f[..., 0])*np.abs(1-b-f[..., 1])*np.abs(1-c-f[..., 2])
    return o
sm = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))

# ---------------------------------------------------------------- the creases
WIDE, DEEP = float(os.environ.get('W', 1.35)), float(os.environ.get('D', 1.6))
class Strokes:
    """curves on a sheet in metres: from a over b to c, how wide, how deep"""
    def __init__(s): s.L = []
    def add(s, a, b, c, w, d): s.L.append((np.array(a, float), np.array(b, float), np.array(c, float), w*WIDE, d*DEEP))
    def height(s, x, y, wrap=0):
        h = np.zeros_like(x)
        for a, b, c, w, d in s.L:
            lo, hi = np.minimum(np.minimum(a, b), c)-5*w, np.maximum(np.maximum(a, b), c)+5*w
            for o in ((0,) if not wrap else (-wrap, 0, wrap)):
                X = x+o; m = (X > lo[0]) & (X < hi[0]) & (y > lo[1]) & (y < hi[1])
                if not m.any(): continue
                p = np.stack([X[m], y[m]], 1); N = 13; t = np.linspace(0, 1, N)[:, None]; q = (1-t)**2*a+2*t*(1-t)*b+t*t*c; best = np.full(len(p), 9.); at = np.zeros(len(p)); side = np.zeros(len(p))
                for i in range(N-1):
                    e = q[i+1]-q[i]; l = e@e+1e-12; u = np.clip(((p-q[i])@e)/l, 0, 1); r = p-q[i]-u[:, None]*e; dd = np.hypot(*r.T); k = dd < best; best[k] = dd[k]; at[k] = (i+u[k])/(N-1); side[k] = np.sign(r[k, 0]*e[1]-r[k, 1]*e[0])
                env = np.sin(np.pi*np.clip(at*.94+.03, 0, 1))**.8; v = w*(.55+.6*env); z = best/v; h[m] += d*env*(-np.exp(-np.sqrt(z*z+.09)*1.5)*1.25+.62*np.exp(-((z-1.75)/.95)**2)*(1+.35*side))
        return h
def trunk(r, up, soft, loose):
    """s: round the body (0 in front, metres), y: height"""
    S = Strokes(); J = lambda a: r.normal(0, a); D = soft*loose
    for f in (0, 1):          # front, back
        for sd in (1, -1):
            P = (sd*.165, 1.305); X = lambda s: (sd*.5-s if f else s)          # the back is half a turn further on
            k = 6 if up else 5
            for i in range(k):
                a = (.12+.95*i/(k-1)+J(.06)); l = (.30+.12*r.random() if up else .15+.12*r.random())*(1 if not f else .8); q = (P[0]+J(.012), P[1]+J(.018)-.01*i); e = (q[0]-sd*np.sin(a)*l*(.75 if up else 1), q[1]-np.cos(a)*l); m = ((q[0]+e[0])/2+sd*.02+J(.015), (q[1]+e[1])/2-.015+J(.015)); S.add((X(q[0]), q[1]), (X(m[0]), m[1]), (X(e[0]), e[1]), .0105+.004*r.random(), D*(.0052 if up else .0066)*(.7+.6*r.random()))
            for i in range(2): q = (sd*(.13-.03*i)+J(.008), 1.405-.01*i); e = (sd*(.145-.02*i)+J(.01), 1.29+J(.015)); S.add((X(q[0]), q[1]), (X(sd*.105+J(.01)), 1.35), (X(e[0]), e[1]), .010, D*.0040*(.7+.6*r.random()))
            for i in range(3): y = (.93+.055*i if not up else .97+.07*i)+J(.012); S.add((X(sd*(.27+J(.01))), y), (X(sd*.20), y-.012+J(.01)), (X(sd*(.11+J(.03))), y-(.03 if up else .015)+J(.01)), .010, D*(.0045 if up else .0070)*(.6+.7*r.random()))
        X = lambda s: (.5-s if f and s >= 0 else -.5-s if f else s)
        if not up:
            for i in range(5): y = .915+.043*i+J(.010); a, b = -.13+J(.03), .13+J(.03); c = J(.02)+(.012 if i%2 else -.012); g = 1-.16*i; S.add((a if not f else .5+a, y), (J(.03)+(.5 if f else 0), y+c*2), (b if not f else .5+b, y+J(.012)), .0125, D*.0088*g*(.65+.6*r.random()))
        else:
            for i in range(7): s0 = -.20+.067*i+J(.015)+(.5 if f else 0); S.add((s0, .85), (s0+J(.02), .92), (s0+J(.035), 1.0+.08*r.random()), .0115, D*.0045*(.6+.7*r.random()))
            for i in range(3): y = 1.0+.06*i+J(.02); sd = 1 if i % 2 else -1; o = .5 if f else 0; S.add((o+sd*.14, y+.04), (o+sd*.03, y+.004), (o-sd*.07+J(.03), y-.012), .011, D*.0040*(.6+.7*r.random()))
    return S
def sleeve(r, up, soft, long, R=.055):
    """x: round the arm (metres, 0 on top, + towards the front), y: metres from the shoulder outwards"""
    S = Strokes(); J = lambda a: r.normal(0, a); D = soft; q = np.pi/2*R
    if long:
        for i in range(6): y = .185+.025*i+J(.005); g = 1-.13*abs(i-2.5); l = R*(1.1+.5*r.random()); S.add((q-l, y+J(.012)+.012), (q, y-.010 if i < 3 else y+.010), (q+l, y+J(.012)+.012), .0085, D*.0058*g*(.75+.5*r.random()))
        for i in range(4): y = .03+.035*i+J(.008); S.add((q*(1.6)+J(.02), y), (q*.5, y+.045), (-q*.6+J(.02), y+.080+J(.01)), .0100, D*.0046*(.7+.6*r.random()))
        for i in range(4): y = .335+.030*i+J(.006); a = J(.05); S.add((a-R*1.6, y+J(.01)), (a, y+J(.012)), (a+R*1.6, y+J(.01)), .0080, D*.0044*(.6+.7*r.random()))
        for i in range(3): y = .24+.03*i; S.add((-q-R*.9, y), (-q, y+.012), (-q+R*.9, y+J(.01)), .0100, D*.0028)
    else:
        for i in range(4): y = .015+.030*i+J(.007); S.add((q*1.7+J(.02), y-.01), (q*.6, y+.030), (-q*.5+J(.02), y+.055+J(.01)), .0100, D*.0046*(.7+.6*r.random()))
    return S
def leg(r, up, soft, R=.085):
    """x: round the leg (metres, 0 in front, + outwards), y: metres below the hip joint"""
    S = Strokes(); J = lambda a: r.normal(0, a); D = soft; q = np.pi/2*R
    if up:
        for i in range(3): y = .045+.045*i+J(.010); S.add((-q*.95, y+.040), (-q*.2, y+.012), (q*(.45+.4*r.random()), y-.030+J(.015)), .0110, D*.0040*(.6+.6*r.random()))
        for i in range(3): y = .36+.060*i+J(.012); c = J(.05)+(q*.5 if i%2 else -q*.5); k = J(.035); S.add((c-q*.8, y-k), (c, y+.012+J(.01)), (c+q*.8, y+k), .0115, D*.0034*(.5+.8*r.random()))
    else:
        for i in range(5): y = .005+.032*i+J(.007); S.add((-q*.95, y+.020), (-q*.2, y+.012), (q*(.55+.4*r.random()), y-.026+J(.014)), .0110, D*.0062*(1-.12*i)*(.6+.7*r.random()))
        for i in range(4): x = -q*.7+q*.5*i+J(.012); S.add((x, .06+.03*r.random()), (x+J(.02), .20), (x+J(.03), .30+.07*r.random()), .0135, D*.0038*(.6+.7*r.random()))
        for i in range(4): y = .355+.040*i+J(.008); c = np.pi*R; S.add((c-q*1.2, y+J(.02)), (c, y+(.010 if i < 2 else -.010)), (c+q*1.2, y+J(.02)), .0100, D*.0052*(.6+.7*r.random()))
    for i in range(4): x = J(.09); k = J(.03); S.add((x, .47+.03*r.random()), (x+k+J(.02), .57), (x+k*2, .66+.05*r.random()), .0130, D*.0040*(.5+.8*r.random()))
    for i in range(4): y = .705+.038*i+J(.009); a = J(.08); k = J(.022); S.add((a-R*(.8+.7*r.random()), y+k), (a, y+J(.016)), (a+R*(.8+.7*r.random()), y-k), .0100, D*.0050*(.45+.9*r.random()))
    return S
LONG = {0, 2, 4, 7, 9, 11, 12, 13, 15, 17, 19}          # who wears sleeves down to the wrist
SOFT = {13: .55, 4: .8, 11: .9, 17: .75, 3: .8}          # a suit and thin knitwear crease less
def heights(who, i, T, joint, flag):
    """how high the cloth lies at the places T (n,3) of the person with the arms stretched out"""
    up = i > 19; r = np.random.default_rng(1000+i); soft = SOFT.get(who, 1.0); x, y, z = T.T; h = np.zeros(len(T)); arm = np.isin(joint, (7, 8, 9)) | np.isin(joint, (11, 12, 13)); top = flag == 1
    S = trunk(r, up, soft, 1.0); m = top; a = np.arctan2(x, z+.012)*.5/np.pi; h[m] = S.height(a[m], y[m], 1.0)*(1-sm(.17, .235, np.abs(x[m])))
    for sd in (1, -1):
        S = sleeve(r, up, soft, who in LONG); m = top & (x*sd > .15); f = np.arctan2(z[m]-.018, y[m]-1.388); h[m] += S.height(f*.055, x[m]*sd-.194, 2*np.pi*.055)*sm(.16, .23, x[m]*sd)
        S = leg(r, up, 1.0 if who not in (13,) else .6); m = (flag == 2) & (x*sd > 0) if who != 13 else top & (y < .84) & (x*sd > 0); f = np.arctan2((x[m]*sd-.109), z[m]+.008); h[m] += S.height(f*.085, .928-y[m], 2*np.pi*.085)
    cloth = (flag == 1) | (flag == 2); h[cloth] += soft*(.0016*noise(T[cloth], .045, i)+.0007*noise(T[cloth], .020, i+3)); return h

# ---------------------------------------------------------------- folds that somebody carved: the normal map of the referee's shirt and trousers (MakeHuman), carried over to every other shirt
class Carved:
    def __init__(s, folder):
        from scipy.spatial import cKDTree
        U = Un(folder+'/ref0.json'); p = U.num('suit_p').reshape(-1, 3); n = U.num('suit_n').reshape(-1, 4)[:, :3]; uv = U.num('suit_uv').reshape(-1, 2); t = U.raw('suit_i').astype(int).reshape(-1, 3); si = U.raw('suit_si').reshape(-1, 4).astype(int); sw = U.raw('suit_sw').reshape(-1, 4)/255.
        bind, rest = U.num('bind').reshape(-1, 3), U.num('rest').reshape(-1, 3); q = U.raw('tq').reshape(-1, 4).astype(float) if U.h['a']['tq']['t'] == 'Float32' else U.raw('tq').reshape(-1, 4)/30000.; R = quat(q/np.linalg.norm(q, axis=1)[:, None])
        P = sum(sw[:, [k]]*(np.einsum('vab,vb->va', R[si[:, k]], p-bind[si[:, k]])+rest[si[:, k]]) for k in range(4)); N = sum(sw[:, [k]]*np.einsum('vab,vb->va', R[si[:, k]], n) for k in range(4)); N /= np.linalg.norm(N, axis=1)[:, None]; s.rest = rest; s.P0 = P
        e1, e2 = P[t[:, 1]]-P[t[:, 0]], P[t[:, 2]]-P[t[:, 0]]; d1, d2 = uv[t[:, 1]]-uv[t[:, 0]], uv[t[:, 2]]-uv[t[:, 0]]; det = d1[:, 0]*d2[:, 1]-d2[:, 0]*d1[:, 1]; det = np.where(np.abs(det) < 1e-12, 1e-12, det)
        Tu = (e1*d2[:, 1:]-e2*d1[:, 1:])/det[:, None]; Tv = (e2*d1[:, :1]-e1*d2[:, :1])/det[:, None]; Tu /= np.maximum(np.linalg.norm(Tu, axis=1), 1e-9)[:, None]; Tv /= np.maximum(np.linalg.norm(Tv, axis=1), 1e-9)[:, None]
        S = 1024; im = np.asarray(Image.open(folder+'/ref_suit_n.jpg').convert('RGB')).astype(float)/255*2-1; px = np.stack([uv[:, 0]*S, (1-uv[:, 1])*S], 1); A = np.concatenate([P[t], N[t], np.repeat(Tu[:, None], 3, 1), np.repeat(Tv[:, None], 3, 1)], 2); out = np.zeros((S, S, 12)); hit = np.zeros((S, S), np.uint8); raster(px[t], A, out, hit)
        y, x = np.nonzero(hit == 2); m = (np.arange(len(y)) % 2) == 0; y, x = y[m], x[m]; q = out[y, x]; c = im[y, x]; nn = q[:, 3:6]/np.maximum(np.linalg.norm(q[:, 3:6], axis=1), 1e-9)[:, None]; mapped = q[:, 6:9]*c[:, :1]+q[:, 9:12]*c[:, 1:2]+nn*np.maximum(c[:, 2:], .2); mapped /= np.linalg.norm(mapped, axis=1)[:, None]; s.d = mapped-nn; s.p, s.n, s.shirt = q[:, :3], nn, y < .42*S; s.tree = {}
    def fit(s, rest):          # the referee's places in the measures of the common skeleton
        from scipy.spatial import cKDTree
        k = 1.74; p = s.p*k; j = dict((a, s.rest[b]*k) for a, b in ((7, 12), (8, 14), (9, 16), (14, 54), (15, 56), (16, 58))); f = lambda v, a, b: np.interp(v, a, b)+np.where(v > a[-1], v-a[-1], 0)+np.where(v < a[0], v-a[0], 0); y = f(p[:, 1], [j[16][1], j[15][1], j[14][1], j[7][1]], [rest[16, 1], rest[15, 1], rest[14, 1], rest[7, 1]]); ax = f(np.abs(p[:, 0]), [0, j[7][0], j[8][0], j[9][0]], [0, rest[7, 0], rest[8, 0], rest[9, 0]])
        q = np.stack([np.sign(p[:, 0])*ax, y, p[:, 2]], 1); s.q = q
        for z in (True, False): m = s.shirt == z; s.tree[z] = (cKDTree(np.c_[q[m], s.n[m]*.05]), s.d[m])
    def __call__(s, T, N, shirt, flip, dy=0):
        m = np.array([-1., 1, 1]) if flip else np.ones(3); t, D = s.tree[shirt]; d, i = t.query(np.c_[T*m+[0, dy, 0], N*m*.05], k=6, workers=1); w = 1/np.maximum(d, .002)**2; w /= w.sum(1)[:, None]; o = (D[i]*w[..., None]).sum(1)*m; return o, d[:, 0]
CV = None; CARVE = float(os.environ.get('C', 4.0))

KEY = np.array([0, .74, .67]); KEY /= np.linalg.norm(KEY)
def lamp(n, L): k = np.clip((n*L).sum(1)*.80+.20, 0, 1); return .50+.80*k*k
def person(U, i, img, depth=1.0):
    rest = np.array(U.meta['rest']); bq = quat((lambda q: q/np.linalg.norm(q, axis=1)[:, None])(U.raw('bq').reshape(-1, 4).astype(float))); bp = U.num('bp').reshape(-1, 3); who = i if i < 20 else U_OF[i]
    p = U.num(f'{i}_0_p').reshape(-1, 3); n = U.num(f'{i}_0_n').reshape(-1, 4)[:, :3]; uv = U.num(f'{i}_0_uv').reshape(-1, 2); w = U.raw(f'{i}_0_w').reshape(-1, 4).astype(int); a = U.raw(f'{i}_0_i').astype(int); t = np.zeros(len(a), int); hi = 0
    for k, v in enumerate(a):
        t[k] = hi-v; hi += v == 0
    t = t.reshape(-1, 3); W = np.zeros((len(p), 22)); e = np.arange(len(p)); np.add.at(W, (e, w[:, 0]), w[:, 2]/255); np.add.at(W, (e, w[:, 1]), 1-w[:, 2]/255)
    back = np.einsum('jba,vjb->vja', bq, p[:, None]-bp[None])+rest[None]; T = (W[:, :, None]*back).sum(1); NT = np.einsum('vj,jba,vb->va', W, bq, n); NT /= np.linalg.norm(NT, axis=1)[:, None]
    # which way the lamps are, seen from the stretched-out person: he sits, or he stands and has his arms up
    if i < 20: Lj = np.einsum('jba,b->ja', bq, KEY)
    else:
        c = next(c for c in U.meta['clips'] if c[0] == 'stand_clap'); N = U.h['a']['q']['c']//88; q = np.cumsum(U.raw('q').reshape(88, N).astype(np.int16), 1, dtype=np.int16)[:, c[2]+5].reshape(22, 4).astype(float); Q = quat(q/np.linalg.norm(q, axis=1)[:, None]); Lj = np.einsum('jba,b->ja', Q, KEY)
    LT = W@Lj; LT /= np.linalg.norm(LT, axis=1)[:, None]
    P = np.stack([uv[:, 0]*CELL*GRID-(i%GRID)*CELL, uv[:, 1]*CELL*GRID-(i//GRID)*CELL], 1); J = np.where(w[:, 2] >= 128, w[:, 0], w[:, 1]); A = np.concatenate([T, NT, LT, W[:, [5]], n], 1); out = np.zeros((CELL, CELL, A.shape[1])); hit = np.zeros((CELL, CELL), np.uint8)
    fl = np.zeros((CELL, CELL, 2)); hf = np.zeros((CELL, CELL), np.uint8); raster(P[t], A[t], out, hit); raster(P[t], np.stack([w[:, 3], J], 1).astype(float)[t], fl, hf); y, x = np.nonzero(hit); q = out[y, x]; T, N, L, head = q[:, :3], q[:, 3:6], q[:, 6:9], q[:, 9]; N /= np.linalg.norm(N, axis=1)[:, None]; L /= np.linalg.norm(L, axis=1)[:, None]; flag = np.round(fl[y, x, 0]).astype(int); joint = np.round(fl[y, x, 1]).astype(int)
    im = img[y, x]; alpha = im[:, 3].copy(); c = lin(im[:, :3]); cloth = ((flag == 1) | (flag == 2)) & (head < .4)
    e = .0016; g = np.stack([heights(who, i, T+e*d, joint, flag)-heights(who, i, T-e*d, joint, flag) for d in np.eye(3)], 1)/(2*e)*depth; g -= (g*N).sum(1)[:, None]*N; s = np.linalg.norm(g, axis=1); g *= (np.minimum(s, 1.3)/np.maximum(s, 1e-9))[:, None]; n2 = N-g; r = np.random.default_rng(500+i); a, b = [(1.0, .0), (.75, .45), (.55, .65)][i % 3]; fl0 = bool(i & 1)
    for shirt in (True, False):
        m = cloth & ((flag == (1 if shirt else 2)) if who != 13 else ((T[:, 1] > .87) == shirt))
        if not m.any(): continue
        d1, far = CV(T[m], N[m], shirt, fl0, r.normal(0, .010)); d2, _ = CV(T[m], N[m], shirt, not fl0, r.normal(0, .02)); n2[m] += (d1*a+d2*b)*CARVE*SOFT.get(who, 1.0)*np.exp(-(far/.045)**2)[:, None]
    n2 /= np.linalg.norm(n2, axis=1)[:, None]
    h = heights(who, i, T, joint, flag)*depth; k = np.where(cloth, lamp(n2, L)/lamp(N, L), 1); k *= np.where(cloth, 1-.32*np.clip(-h/.006, 0, 1)+.05*np.clip(h/.004, 0, 1), 1); k = np.clip(k, .42, 1.55); K = np.ones((CELL, CELL)); K[y, x] = k; H = np.zeros((CELL, CELL)); H[y, x] = h
    return K, hit > 0, (y, x, T, N, L, flag, joint, head, n), H
U_OF = {}; TMP = tempfile.mkdtemp()
CURLY = {2, 15}          # these wear their hair in small curls, all others in strands from the crown down
def finish(i, C, K, hit, D):
    """light and shade of the folds, the strands of the hair and clearer features on the picture of one person; sRGB"""
    who = i if i < 20 else U_OF[i]; y, x, T, N, L, flag, joint, head, n = D; c = lin(C[..., :3]); lum = c@np.array([.2126, .7152, .0722]); K = K.copy(); more = np.zeros((CELL, CELL))
    m = flag == 3
    if m.any():
        q = T[m]-np.array([0, 1.685, .015]); r = np.linalg.norm(q, axis=1); el = np.arcsin(np.clip(q[:, 1]/np.maximum(r, 1e-6), -1, 1)); az = np.arctan2(q[:, 0], q[:, 2]); s = np.stack([np.sin(az)*.105, np.cos(az)*.105, np.zeros(len(az))], 1)
        if who in CURLY: v = .34*noise(T[m], .0095, i)+.20*noise(T[m], .017, i+2); gap = np.exp(-(noise(T[m], .012, i+5)/.22)**2)*.6
        else:
            az = az+.30*noise(T[m], .055, i+7); s = np.stack([np.sin(az)*.105, np.cos(az)*.105, np.zeros(len(az))], 1); v = .22*noise(np.c_[s[:, :2], el*.012], .0070, i)+.10*noise(T[m], .02, i+4); gap = np.exp(-(noise(np.c_[s[:, :2], el*.020], .017, i+2)/.20)**2)          # locks with dark lines between them
        v = v-.75*gap+.22
        sheen = np.exp(-((el-.92)/.24)**2)*(.35+.65*np.clip(q[:, 2]/.08+.6, 0, 1)); k = np.exp(v*1.25)*(1+.55*sheen)*(.62+.38*sm(-.17, .02, q[:, 1])); K[y[m], x[m]] = np.clip(k, .25, 2.3); dark = np.exp(-lum[y[m], x[m]]/.012); more[y[m], x[m]] = dark*np.clip((.002+.017*sheen)*(1+2.6*v), 0, .04)          # black hair shines as well
    skin = np.zeros_like(hit); skin[y, x] = (head > .55) & ((flag == 4) | (flag == 0)); g = np.log(lum+.004); w = gaussian_filter(skin.astype(float), 5.5); e = np.where(skin, (g-gaussian_filter(np.where(skin, g, 0), 5.5)/np.maximum(w, .02))*FACE, 0); K *= np.exp(np.clip(e, -.55, .35))
    d, ix = distance_transform_edt(~hit, return_indices=True); K = K[ix[0], ix[1]]; return np.clip(srgb(c*K[..., None]+more[ix[0], ix[1]][..., None]*np.array([.98, .95, 1.0])), 0, 1)
FACE = float(os.environ.get('F', .75))
def main():
    global CV; CV = Carved(os.path.dirname(os.path.abspath(sys.argv[1]))); CV.fit(np.array(Un(sys.argv[1]).meta['rest']))
    src, pic, dst = sys.argv[1:4]; U = Un(src); S = np.asarray(Image.open(pic).convert('RGBA')).astype(np.float32)/255; UP = [0, 1, 2, 3, *range(8, 20)]; U_OF.update({20+k: v for k, v in enumerate(UP)}); only = [int(v) for v in sys.argv[4].split(',')] if len(sys.argv) > 4 else range(36); O = S.copy()
    n = int(os.environ.get('J', 4)); kids = []
    for j in range(n):          # several at once
        pid = os.fork()
        if pid: kids.append(pid); continue
        for i in list(only)[j::n]:
            x, y = i%GRID*CELL, i//GRID*CELL; C = S[y:y+CELL, x:x+CELL].astype(float); K, hit, D, H = person(U, i, C); np.save(f'{TMP}/{i}.npy', finish(i, C, K, hit, D).astype(np.float32)); print(i, 'shade %.2f %.2f %.2f' % tuple(np.percentile(K[hit], (2, 50, 98))), flush=True)
        os._exit(0)
    for k in kids: os.waitpid(k, 0)
    for i in only: x, y = i%GRID*CELL, i//GRID*CELL; O[y:y+CELL, x:x+CELL, :3] = np.load(f'{TMP}/{i}.npy')
    Image.fromarray((O*255+.5).astype(np.uint8), 'RGBA').save(dst, quality=84, alpha_quality=80, method=6, exact=True); print(os.path.getsize(dst))
if __name__ == '__main__': main()
