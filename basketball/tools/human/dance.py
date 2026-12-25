"""The dance team of the home side: one body in the team's dress and four heads with a smile on them.

    python dance.py <makehuman data folder> <output folder>
Bodies, faces and hair come from MakeHuman (CC0), the shoes from shoe.py, shirt and leggings from wardrobe.py; the pleated skirt is drawn here.
All of them wear the same on the same body, so it is there once, large and sharp in the picture, and only the heads are somebody's own. They are
stored as they stand with their arms held out, on a skeleton of their own: the 22 joints of everybody else, eight for the panels of the skirt that
swing round the hips and three for the hair of each of them. How those move is worked out by the game (courtside.js)."""
import os, sys, json
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, gaussian_filter1d
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation as Rot
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import skin, cloth, wardrobe, bake, face, shoe, crowd
from cloth import sm
from wardrobe import line, noise, stamp, covered
from people import *
from pack import Pack
H0 = 1.74
PANELS, CHAIN, PLEATS = 8, 3, 24
col = lambda h: skin.lin(skin.hexc(h))
RED, WHITE, GOLD, BLACK = col('#b8142b'), col('#f4f0e8'), col('#e9b44c'), col('#17181d')
sides = lambda *n: [DI[x+s] for x in n for s in ('.L', '.R')]
ARM = sides('upperarm01', 'upperarm02', 'lowerarm01', 'lowerarm02', 'wrist')+[i for i, x in enumerate(DEF) if x.startswith('finger')]
HEAD = [DI[x] for x in ('neck01', 'neck02', 'neck03', 'head')]

# ---------------------------------------------------------------- who they are
FINE = {'eyes/eye-scale-incr': .70, 'mouth/mouth-scale-horiz-incr': .15, 'nose/nose-scale-horiz-decr': .45, 'chin/chin-width-decr': .45, 'head/head-oval': .5, 'head/head-fat-decr': .15, 'mouth/mouth-angles-up': .5,
        'mouth/mouth-upperlip-volume-incr': .4, 'mouth/mouth-lowerlip-volume-incr': .15, 'mouth/mouth-upperlip-height-incr': .6}
SMILE = face.lr(M_PullUp=.50, M_PullSide=.45, CheekUp=.45, LowerLidUp=.12, _UpperLipUp=.58, _lowerLipDown=.52, _JawDrop=.17, _NasolabialDeepener=.15, InnerBrowUp=.40, OuterBrowUp=.40)
BODY = dict(race=(.5, .25, .25), age=.47, muscle=.55, weight=.40, height=.6, proportions=.95)
TEAM = [
    dict(race=(1, 0, 0), sk='flight1', tone='#d49c7a', hair='ponytail01', hcol='#74492c', brow='eyebrow005', bcol='#3a2416', lip='#c23a46', fine={}),
    dict(race=(.12, .88, 0), sk='fdark', tone='#8c583c', hair='long01', hcol='#1d1411', brow='eyebrow008', bcol='#120c0a', lip='#a02c3a', fine={'nose/nose-scale-horiz-decr': .35, 'mouth/mouth-upperlip-volume-incr': -.4, 'mouth/mouth-lowerlip-volume-incr': -.4}),
    dict(race=(.15, 0, .85), sk='flight3', tone='#d9a982', hair='braid01', hcol='#17110f', brow='eyebrow001', bcol='#1a1210', lip='#cf4650', fine={'eyes/eye-scale-incr': .2}),
    dict(race=(.55, .30, .15), sk='flight2', tone='#bf835c', hair='bob02', hcol='#c79a5e', brow='eyebrow011', bcol='#3a281a', lip='#b83442', fine={}),
]
def macro(m, w): return m.macro(gender='female', **{k: w.get(k, BODY[k]) for k in BODY})
def common(root):
    """the body all of them share"""
    return Person(root, macro(load(root), {}), H0, 'clothes/shoes06')
def member(root, C, w):
    """the same body with the head of this one, smiling"""
    m = C.m; T = macro(m, w); f = dict(FINE)
    for k, a in w['fine'].items(): f[k] = f.get(k, 0)+a
    for k, a in f.items():
        for n in [k] if m.has(k) else [k.replace('/', '/'+s+'-') for s in 'lr']: T[n] = T.get(n, 0)+a
    hv = m.shape(T); at = lambda h: m.joints(h)[m.skel['bones']['head']['head']]; W = m.W[m.bodyv]; g = np.clip(W[:, DI['head']]+.70*W[:, DI['neck03']]+.35*W[:, DI['neck02']], 0, 1)
    x = g[cKDTree(C.hv[m.bodyv]).query(C.hv)[1]]; x[m.bodyv] = g          # eyes, teeth and the points that say where the joints are go with the skin next to them
    P = Person(root, T, H0, 'clothes/shoes06'); P.hv = C.hv+(hv+at(C.hv)-at(hv)-C.hv)*x[:, None]; P.y0 = C.y0; P.hv = face.mimic(m).pose(P.hv, SMILE); P.H = C.s*(P.hv[m.bodyv, 1].max()-P.y0); P.settle(); return P

# ---------------------------------------------------------------- how they stand
def stance():
    """turns of the 22 joints away from the T-pose: the arms a little lower than level, the elbows not quite straight, the feet apart"""
    q = [Rot.identity()]*22
    for s, a, l in ((1, 6, 14), (-1, 10, 18)):
        R = Rot.from_euler('z', -s*np.radians(20)); q[a] = Rot.from_euler('z', -s*np.radians(4)); q[a+1] = R; q[a+2] = q[a+3] = R*Rot.from_rotvec([0, -s*np.radians(12), 0]); q[l] = q[l+1] = Rot.from_euler('z', s*np.radians(4))
    return np.array([r.as_quat() for r in q])
class Stand:
    """J: joints of the T-pose, q: turns away from it, p: where the joints are then"""
    def __init__(self, C):
        self.J = C.N(C.rig.rest)[[DI[CREP[x]] for x in CTRL]]; self.q = stance(); R = Rot.from_quat(self.q); p = self.J.copy()
        for j in range(1, 22): p[j] = p[CPAR[j]]+R[CPAR[j]].apply(self.J[j]-self.J[CPAR[j]])
        self.p = p+[0, self.J[16, 1]-p[16, 1], 0]
    def of(self, P):
        """-> puts places, directions and weights of the 66 bones of this person into the pose; the hands are closed round something"""
        R = Rot.from_quat(self.q).as_matrix(); F = crowd.FOL; Q = np.array([R[c] for c in F]); G = P.N(P.rig.rest); O = np.zeros((66, 3))
        for b in range(66):
            if DEF[b].startswith('finger'): f, j = int(DEF[b][6]), int(DEF[b][8]); Q[b] = Q[DPAR[b]]@Rot.from_rotvec(P.rig.faxis[b]*([.30, .50, .45] if f == 1 else [1.05, 1.35, .80])[j-1]).as_matrix()
        for b in range(66): O[b] = self.p[F[b]] if DEF[b] in crowd.CR else self.p[0]+R[0]@(G[b]-G[DI[CREP['Hips']]]) if DPAR[b] < 0 else O[DPAR[b]]+Q[DPAR[b]]@(G[b]-G[DPAR[b]])
        return lambda v, n, w: crowd.skin66(P, v, w, Q, O, n)

# ---------------------------------------------------------------- what they wear
def tidy(v, t, k=8):
    """every open edge runs in one line, without teeth"""
    v = v.copy()
    for l in cloth.boundary_loops(t):
        if len(l) < 9: continue
        for _ in range(k): v[l] = v[l]*.5+(np.roll(v[l], 1, 0)+np.roll(v[l], -1, 0))*.25
    return v
def shirt(f):
    """a close shirt with short sleeves and a small V at the neck"""
    v, t = wardrobe.top(f, sleeve=1.0, hem=.03, ease=(.006, .008, .010), arm=.007, neck=(.004, .012), size=.0095); J, k = f.J, f.k; x, y, z = v.T; c = J['clavicle.L']; a, r = f.arm(x, y, z); on = (np.abs(x) > J['upperarm01.L'][0]+.012*k) & (r < .10*k) & (a > .1)
    vee = np.where((z > J['neck01'][2]+.01) & (np.abs(x) < .09*k) & (y > c[1]-.09*k), c[1]-.050*k+np.abs(x)*.95-y, 1); v, t = cloth.clip(v, t, np.minimum(vee, np.where(on, (.42-a)*.24*k, 1))); v, t = cloth.largest(v, t); v = tidy(v, t); v, t = cloth.largest(*cloth.remesh(v, t, .0105)); return tidy(v, t, 4), t
def p_shirt(f, p, n, d, o):
    """red, white down the sides behind a gold line, white and gold along every edge, the name of the team across the chest"""
    k = f.k; J = f.J; x, y = np.abs(p[:, 0]), p[:, 1]; c = np.tile(RED, (len(p), 1))*(1+.035*noise(p, .03, 1)+.025*noise(p, .010, 2))[:, None]; mix = lambda m, h: c*(1-np.clip(m, 0, 1)[:, None])+h*np.clip(m, 0, 1)[:, None]; on = (d['r'] < .13*k) & (d['t'] > .10)
    h = np.clip((y-J['spine03'][1])/(J['upperarm01.L'][1]-.05*k-J['spine03'][1]), -.6, 1.2); a = np.abs(np.degrees(np.arctan2(x, p[:, 2]-.022*k))-96); w = 21+30*sm(.80, 1.12, h); e = (w-a)/57.3*.135*k          # the panel in the side is narrow at the waist
    c = mix(sm(-.0065, -.0050, e)*~on, GOLD); c = mix(sm(-.0008, .0008, e)*~on, WHITE)
    for q, s in ((d['neck'], 1), (d['cuff'], .9)): c = mix(sm(.0205, .0190, q/s), GOLD); c = mix(sm(.0150, .0138, q/s), WHITE)
    ch = J['spine01'][1]-.026*k; T = lambda z: stamp(p, n, 'BLAZE', (0, ch), .212*k, arch=.018*k) if z is None else stamp(p+z, n, 'BLAZE', (0, ch), .212*k, arch=.018*k)
    rim = np.maximum.reduce([T(np.array([np.cos(q), np.sin(q), 0])*.0036*k) for q in np.arange(10)*np.pi/5]); c = mix(rim, GOLD); c = mix(T(None), WHITE); c = mix(np.maximum.reduce([stamp(p+np.array([np.cos(q), np.sin(q), 0])*.003*k, n, 'BLAZE', (0, J['spine01'][1]-.110*k), .185*k, back=True) for q in np.arange(8)*np.pi/4]), GOLD); c = mix(stamp(p, n, 'BLAZE', (0, J['spine01'][1]-.110*k), .185*k, back=True), WHITE)
    return c*(1-.25*line(d['neck'], .0212, .0012)-.25*line(d['cuff'], .0192, .0012))[:, None], np.zeros(len(p))
def p_leggings(f, p, n, d, o):
    c = np.tile(BLACK, (len(p), 1))*(1+.05*noise(p, .05, 9))[:, None]; q = wardrobe._side(p, n, f, .0105*f.k); r = wardrobe._side(p, n, f, .0050*f.k); c = c*(1-q[:, None])+GOLD*q[:, None]; return c*(1-r[:, None])+RED*r[:, None]*1.1, np.zeros(len(p))
wardrobe.PAINT.update(dance_shirt=p_shirt, dance_leggings=p_leggings)

class Skirt:
    """box pleats that hang from a white band at the waist, red outside and white in the folds, a white and a gold line above the hem. A sheet with columns (four to a pleat) and rows: `place` gives any point of it"""
    ROWS = np.array([1.047, .985, .925, .865, .810, .757]); FOLD = np.array([.10, .35, .60, .80, .95, 1.0])          # heights, and how far the folds are open there
    OUT, WALL = .66, .06          # how much of a pleat is its outer face, and each of the two walls behind it
    def __init__(self, v, own):
        """v: body and shirt as they stand; own: which of their corners the skirt lies around (no arms)"""
        q = v[own]; self.z = .022; self.phi = np.radians(np.arange(360))-np.pi; a = np.arctan2(q[:, 0], q[:, 2]-self.z); r = np.hypot(q[:, 0], q[:, 2]-self.z); R = []
        def around(y):
            """how far out the body goes at this height, all the way round, bridged where it is hollow"""
            m = np.abs(q[:, 1]-y) < .010; e = np.array([r[m][np.abs((a[m]-p+np.pi) % (2*np.pi)-np.pi) < .14].max(initial=0) for p in self.phi]); return gaussian_filter1d(np.maximum(e, gaussian_filter1d(e, 14, mode='wrap')), 7, mode='wrap')
        self.waist = around(1.047)+.007; self.top = around(1.088)+.005
        for i, y in enumerate(self.ROWS): R.append(np.maximum(around(y)+.010, R[-1]+(self.ROWS[i-1]-y)*(.20 if y > .93 else .42)) if i else self.waist)
        self.R = np.array(R); o, w = self.OUT, self.WALL; self.u = np.append(((np.arange(PLEATS)[:, None]+[0, o, o+w, 1-w])/PLEATS).ravel(), 1); self.fold = np.append(np.tile([0, 0, 1, 1], PLEATS), 0)
    def rim(self, R, p): return np.interp((p+np.pi) % (2*np.pi), np.append(self.phi+np.pi, 2*np.pi), np.append(R, R[0]))
    def place(self, u, r):
        """u: round the waist, 0 and 1 at the back, .5 in front; r: which row, with a fraction"""
        i = np.clip(np.floor(r).astype(int), 0, len(self.ROWS)-2); g = r-i; F = self.FOLD[i]*(1-g)+self.FOLD[i+1]*g; k = np.clip(np.searchsorted(self.u, u+1e-9, 'right')-1, 0, len(self.u)-2); f = (u-self.u[k])/(self.u[k+1]-self.u[k]); fold = self.fold[k]*(1-f)+self.fold[k+1]*f
        n = np.floor(u*PLEATS+1e-9); x = u*PLEATS-n-self.OUT/2; back = x > .5; x = np.where(back, x-1, x); h = self.OUT/2; wide = h+(.47-h)*(1-F); y = np.where(np.abs(x) <= h, x*wide/h, np.sign(x)*(wide+(np.abs(x)-h)*(.5-wide)/(.5-h)))          # the outer faces touch at the band
        p = (n+h+y+back)/PLEATS*2*np.pi-np.pi; T = np.stack([self.rim(q, p) for q in self.R]); e = np.arange(len(u)); R = T[i, e]*(1-g)+T[i+1, e]*g-.021*F*fold; return np.stack([R*np.sin(p), self.ROWS[i]*(1-g)+self.ROWS[i+1]*g+.004*F*fold, R*np.cos(p)+self.z], 1)
    def sheet(self, cols, rows):
        """-> places, triangles, (u, v) with v = 0 at the band and 1 at the hem"""
        U, R = np.meshgrid(cols, rows); return self.place(U.ravel(), R.ravel()), quads(len(rows), len(cols)), np.stack([U.ravel(), R.ravel()/(len(self.ROWS)-1)], 1)
    def band(self, n=48):
        """the band at the waist, round and even; v = 0 at its upper edge"""
        p = np.linspace(-np.pi, np.pi, n+1); a, b = self.rim(self.waist, p), self.rim(self.top, p); r = lambda y: a+(b-a)*np.clip((y-1.047)/.041, 0, 1); return np.concatenate([np.stack([(r(y)+d)*np.sin(p), np.full(n+1, y), (r(y)+d)*np.cos(p)+self.z], 1) for y, d in ((1.0915, -.006), (1.0895, .0010), (1.068, .003), (1.0465, .0025), (1.0445, -.001))]), quads(5, n+1), np.stack([np.tile((p+np.pi)/(2*np.pi), 5), np.repeat([0, .05, .5, .95, 1], n+1)], 1)
    def colour(self, u, v):
        o = (u*PLEATS+1e-9) % 1; fold = (o > self.OUT+self.WALL*.5) & (o < 1-self.WALL*.5); hem = np.interp(v*(len(self.ROWS)-1), np.arange(len(self.ROWS)), self.ROWS)-self.ROWS[-1]; c = np.where(fold[:, None], WHITE*.94, RED); c = np.where((~fold & (hem > .017) & (hem < .036))[:, None], WHITE, c); return np.where((~fold & (hem > .038) & (hem < .046))[:, None], GOLD, c)
    def band_colour(self, u, v):
        return np.where((np.abs(v-.5) > .36)[:, None], GOLD, WHITE)
def quads(rows, cols): g = np.arange(rows*cols).reshape(rows, cols); q = np.stack([g[:-1, :-1], g[1:, :-1], g[1:, 1:], g[:-1, 1:]], -1).reshape(-1, 4); return np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
def shoe_paint(P):
    """white leather, red round the heel, gold laces, a red line in the sole. a: forwards and up in the shoe's own frame, outwards, part"""
    def f(a, p, n):
        z, y, x, part = a[:, 0]*shoe.UV, a[:, 1]*shoe.UV, (a[:, 2]/255-.5)*shoe.XR, np.round(a[:, 3]/40); c = np.tile(WHITE*.96, (len(a), 1)); w = lambda m, h: np.where(m[:, None], h, c); up = part == shoe.UPPER
        c = w(up & (z < .062+.25*(y-.05)) & (y > .040), RED); e = z-(.062+.25*(y-.05)); c = w(up & (e > 0) & (e < .006) & (y > .040), GOLD); s = z-.118-.55*(y-.070); c = w(up & (np.abs(s) < .0065) & (y > .044) & (y < .105), RED); c = w(up & (np.abs(s-.017) < .0045) & (y > .044) & (y < .100), GOLD); c = w(part == shoe.LINING, RED*.8); c = w(part == shoe.TONGUE, WHITE*.9); c = w(part == shoe.LACE, WHITE); c = w((part == shoe.MID) & (np.abs(y-.017) < .0028), RED); c = w(part == shoe.OUT, WHITE*.55); return c, np.zeros(len(a))
    return f

def dress(root, C, S):
    """the common body as it stands in its clothes: {part: Part or Garment}"""
    f = wardrobe.Fit(C); sit = S.of(C); arms = C.bw[:, ARM].sum(1) > .5; sb = sit(C.bv, cloth.vnormals(C.bv, C.bt), C.bw)[0]
    v, t = wardrobe.bottom(f, end=1.93, ease=(.003, .003, .0035), hemr=.012, waist=.075, size=.0115); w = smooth_weights(C.skin_transfer(v, k=8, allow=~arms), t, 6); L = wardrobe.Garment('low', f, v, t, w, 'dance_leggings'); s0 = sit(v, L.n0, w)[0]; F = wardrobe.around([(sb, C.bt[~arms[C.bt].any(1)])], only=(np.array([-.45, -.02, -.45]), np.array([.45, 1.25, .45]))); L.v = wardrobe.settle(s0, t, v, F, pin=L.a['waist'] < .02, eps=.0032, g=5, seed=1)
    v, t = shirt(f); w = smooth_weights(C.skin_transfer(v, k=8), t, 6); U = wardrobe.Garment('top', f, v, t, w, 'dance_shirt'); s0 = sit(v, U.n0, w)[0]; F = wardrobe.around([(sb, C.bt)], only=(np.array([-.50, .85, -.35]), np.array([.50, 1.62, .35]))); U.v = wardrobe.settle(s0, t, v, F, pin=(U.a['neck'] < .008) | (U.a['cuff'] < .006), eps=.0045, g=8, seed=2)
    for x in (L, U): x.n = cloth.vnormals(x.v, x.t)
    legs = C.bw[:, sides('upperleg01', 'upperleg02', 'lowerleg01')+[DI[x] for x in ('root', 'spine05', 'spine04', 'spine03', 'spine02')]].sum(1) > .5; K = Skirt(np.concatenate([sb, U.v]), np.concatenate([legs, np.ones(len(U.v), bool)]))
    sh = shoe.pair(C, 'mid'); o = len(sh[0].v); X = Part('shoes', *[np.concatenate([getattr(sh[0], a), getattr(sh[1], a)]) for a in ('v', 'n', 'uv', 'w')], np.concatenate([sh[0].t, sh[1].t+o])); X.tag['at'] = np.concatenate([X.uv, np.concatenate([sh[0].tag['col'], sh[1].tag['col']])[:, :2]], 1); X.v, X.n = sit(X.v, X.n, X.w)
    b = C.body(); a = b.w[:, ARM].sum(1)+b.w[:, sides('shoulder01', 'clavicle')].sum(1)*.5; keep = (a[b.t] > .5).all(1); A = b.sub(keep); A.v, A.n = sit(A.v, A.n, A.w); c, deep = covered(A, (U.v, U.t)); A.v = A.v-A.n*np.where(c, .006, 0)[:, None]; A = A.sub(~deep)
    return dict(top=U, low=L, skirt=K, shoes=X, arms=A), sb, f

# ---------------------------------------------------------------- heads
SKIN = 2048
def lips(root):
    """where the lips are in the skin pictures: redder than what is around them"""
    im = skin.neutral(root, 'flight1', SKIN); m = np.zeros((SKIN, SKIN)); b = (slice(985, 1130), slice(1815, 1915)); r = gaussian_filter(im[..., 0], 1.5)/gaussian_filter(im[..., 1], 1.5); m[b] = sm(2.05, 2.45, r)[b]; return gaussian_filter(m, 2.0)
def drawn(P, root, rel, n=160000, soft=1.2, near=1.0):
    """a piece of MakeHuman that is a picture on a few strips (brows, lashes) laid onto the skin: how much of each point of the skin picture it covers. near: only what is no further off (m)"""
    p = P.wear(rel); A = np.asarray(Image.open(f'{root}/{rel}/'+[x for x in os.listdir(f'{root}/{rel}') if x.endswith('.png')][0]).convert('RGBA'))[..., 3]/255; q = p.v[p.t]; r = np.random.default_rng(3); ar = np.linalg.norm(np.cross(q[:, 1]-q[:, 0], q[:, 2]-q[:, 0]), axis=1); j = r.choice(len(q), n, p=ar/ar.sum()); u = r.random((n, 2)); s = u.sum(1) > 1; u[s] = 1-u[s]; b = np.stack([1-u.sum(1), u[:, 0], u[:, 1]], 1)[:, :, None]
    x = (q[j]*b).sum(1); uv = (p.uv[p.t[j]]*b).sum(1); a = A[np.clip(((1-uv[:, 1])*A.shape[0]).astype(int), 0, A.shape[0]-1), np.clip((uv[:, 0]*A.shape[1]).astype(int), 0, A.shape[1]-1)]
    B = P.body(); f = (B.v[B.t][:, :, 1].min(1) > P.J['head'][1]-.02) & (B.v[B.t][:, :, 2].min(1) > P.J['head'][2]+.02); t = B.t[f]; k, w = bake.nearest(x, B.v, t); far = np.linalg.norm((B.v[t[k]]*w[:, :, None]).sum(1)-x, axis=1); at = (B.uv[t[k]]*w[:, :, None]).sum(1); i = (np.clip(((1-at[:, 1])*SKIN).astype(int), 0, SKIN-1), np.clip((at[:, 0]*SKIN).astype(int), 0, SKIN-1)); m = far < near
    H, N = np.zeros((2, SKIN, SKIN), np.float32); np.add.at(H, tuple(c[m] for c in i), a[m]); np.add.at(N, tuple(c[m] for c in i), 1); return gaussian_filter(H, soft)/np.maximum(gaussian_filter(N, soft), .02)
def make_up(P, root, w):
    """the skin picture of one of them: brows, lashes, lips, a little red on the cheeks. The strands of her own hair are painted on the scalp"""
    im = skin.neutral(root, w['sk'], SKIN)*(col(w['tone'])/skin.REF); im = np.asarray(im, float); lay = lambda im, m, c: im*(1-m[..., None])+c*m[..., None]
    y, x = np.mgrid[0:SKIN, 0:SKIN]; blush = sum(np.exp(-(((x-1812)/46)**2+((y-c)/42)**2)) for c in (925, 1185)); im = im*(1-blush[..., None]*np.array([-.04, .16, .12]))
    l = lips(root); g = (im*[.2126, .7152, .0722]).sum(2); k = g/np.maximum(gaussian_filter(g, 14), 1e-4); im = lay(im, l*.80, col(w['lip'])*np.clip(k, .5, 1.5)[..., None])
    im = lay(im, np.clip(drawn(P, root, 'eyelashes/eyelashes04', near=.0030)*1.1, 0, .92), col('#0d0908')); return lay(im, np.clip(drawn(P, root, 'eyebrows/'+w['brow'])*.95, 0, .85), col(w['bcol']))
def eyes(root, w):
    im = skin.lin(np.asarray(Image.open(f"{root}/eyes/materials/{w.get('eye', 'brownlight')}_eye.png").convert('RGB').resize((512, 512), Image.LANCZOS)).astype(np.float32)/255); y, x = np.mgrid[0:512, 0:512]/512.; o = im*.95
    for u, v in ((.7047, .7034), (.2964, .3000)):
        r = np.hypot(x-u, y-(1-v)); iris = sm(.122, .112, r)[..., None]; o = o*(1-iris)+im*np.array(w.get('iris', (.40, .36, .36)))*iris; o = o*(1-.35*sm(.03, .0, np.abs(r-.115))[..., None]); o = o+sm(.026, .017, np.hypot(x-u-.040, y-(1-v)+.045))[..., None]*.9          # the lamps are mirrored in them
    return o
def hair(P, root, w):
    """the locks of MakeHuman's hair with their picture: light, and how much there is. A fringe is brushed aside until both eyes can be seen; hair down to the belt ends at the shoulder blades"""
    n = w['hair']; p = P.wear('hair/'+n); d = f'{root}/hair/{n}'; im = np.asarray(Image.open(d+'/'+[x for x in os.listdir(d) if x.endswith('_diffuse.png')][0]).convert('RGBA')).astype(np.float32)/255; l = skin.lin(im[..., :3]).mean(2); l = l/np.median(l[im[..., 3] > .5]); e = P.wear('eyes/low-poly').v; ey, ez = e[:, 1].mean(), e[:, 2].max(); x, y, z = p.v.T
    if n in ('bob02', 'braid01'):          # it falls from a parting over her left eye to her right
        lim = .100; k = sm(ey+.098, ey+.012, y)*sm(ez-.075, ez-.035, z)*(x < np.interp(y, [ey-.01, ey+.05], [0, .050]))*(x > -lim); q = -lim+(x+lim)*(1-.66*k); c = lambda a: .105*np.sqrt(np.clip(1-(a/.112)**2, 0, 1)); p.v[:, 0] = q; p.v[:, 2] = z+(c(q)-c(x))*k
    if n == 'long01': c = 1.50; p.v[:, 1] = np.where(y < c, c+(y-c)*.46, y)
    p.n = cloth.vnormals(p.v, p.t); return p, np.stack([l, im[..., 3]], 2)
def head(root, C, S, w, shirt_):
    """{part: Part} of one head as it stands, with the skin of the neck down into the shirt"""
    P = member(root, C, w); sit = S.of(P); b = P.body(); J = P.J; up = b.w[:, HEAD].sum(1) > .35; up |= (np.abs(b.v[:, 0]) < .17) & (b.v[:, 1] > J['neck01'][1]-.18) & (b.w[:, ARM].sum(1) < .5); b = b.sub(up[b.t].all(1)); posed = lambda p: (setattr(p, 'v0', p.v), p.__dict__.update(zip('vn', sit(p.v, p.n, p.w))), p)[2]
    b = posed(b); c, deep = covered(b, (shirt_.v, shirt_.t)); low = b.v[:, 1] < S.p[4, 1]+.03; c &= low; deep &= low[b.t].all(1); b.v = b.v-b.n*np.where(c, .010, 0)[:, None]; b = b.sub(~deep); h, him = hair(P, root, w); h = posed(h); return dict(face=b, eyes=posed(P.wear('eyes/low-poly')), teeth=posed(face.mouth(P)), hair=h), P, him

# ---------------------------------------------------------------- from fine parts to light ones with one picture
SIZE = 1024
AT = dict(body=(0, 0, 704, 704), skirt=(0, 704, 704, 48), band=(0, 752, 704, 16), **{'hair%d' % k: (704, 192*k, 320, 192) for k in range(4)}, **{'head%d' % k: (256*k, 768, 256, 256) for k in range(4)})
JOINTS = 22+PANELS+CHAIN*4
def spot(where, u, v, pad=0):
    """places in the picture (v down) for u, v (v down) of one of its fields"""
    x, y, w, h = AT[where]; return np.stack([(x+pad+u*(w-2*pad))/SIZE, (y+pad+v*(h-2*pad))/SIZE], 1)
def near(p, n, v, t, k=24, ok=None):
    """for places p with directions n the best place on a fine mesh: which triangle, and its three weights"""
    c = v[t].mean(1); m = np.cross(v[t[:, 1]]-v[t[:, 0]], v[t[:, 2]]-v[t[:, 0]]); m /= np.maximum(np.linalg.norm(m, axis=1), 1e-12)[:, None]; k = min(k, len(t)); i = cKDTree(c).query(p, k=k)[1].reshape(len(p), k); q, b = closest(p[:, None], v[t[i, 0]], v[t[i, 1]], v[t[i, 2]]); d = np.linalg.norm(q-p[:, None], axis=2)+.02*(1-(m[i]*n[:, None]).sum(2)); j = d.argmin(1); e = np.arange(len(p)); return i[e, j], b[e, j]
def lighter(H, count):
    """fewer triangles for a fine part: places, triangles, directions and weights (66 bones)"""
    v, t = crowd.plain(H.v, H.t, count); v, t = np.asarray(v), np.asarray(t); n = cloth.vnormals(v, t); j, b = near(v, n, H.v, H.t); f = lambda a: (a[H.t[j]]*b[:, :, None]).sum(1); m = f(H.n); return v, t, m/np.maximum(np.linalg.norm(m, axis=1), 1e-9)[:, None], f(H.w)
def coarser(M, count):
    """a mesh that has its picture already, once more with fewer triangles: every one of them takes its picture from one island"""
    v, n, uv, w, t = M[:5]; v2, t2 = crowd.plain(v, t, count); v2, t2 = np.asarray(v2), np.asarray(t2); isl = crowd.connected_components(crowd.coo_matrix((np.ones(len(t)*2), (np.r_[t[:, 0], t[:, 1]], np.r_[t[:, 1], t[:, 2]])), shape=(len(v),)*2), directed=False)[1]; mine = isl[t[:, 0]]; tri = v[t]; m = np.cross(tri[:, 1]-tri[:, 0], tri[:, 2]-tri[:, 0]); m /= np.maximum(np.linalg.norm(m, axis=1), 1e-12)[:, None]
    n2 = cloth.vnormals(v2, t2); J, B = crowd.nearest(v2, n2, tri, m); a = n2[t2].mean(1); c = np.c_[mine[J][t2], mine[crowd.nearest(v2[t2].mean(1), a/np.maximum(np.linalg.norm(a, axis=1), 1e-9)[:, None], tri, m)[0]]]; far = np.full(c.shape, np.inf); at = t2.ravel()
    for z in range(4): J, B = crowd.nearest(v2[at], n2[at], tri, m, mine[None] == np.repeat(c[:, z], 3)[:, None]); far[:, z] = np.linalg.norm((tri[J]*B[:, :, None]).sum(1)-v2[at], axis=1).reshape(-1, 3).sum(1)
    own = c[np.arange(len(c)), far.argmin(1)]; pair, i = np.unique(np.c_[at, np.repeat(own, 3)], axis=0, return_inverse=True); at = pair[:, 0]; J, B = crowd.nearest(v2[at], n2[at], tri, m, mine[None] == pair[:, 1:]); f = lambda a: (a[t[J]]*B[:, :, None]).sum(1); nn = f(n); return v2[at], nn/np.maximum(np.linalg.norm(nn, axis=1), 1e-9)[:, None], f(uv), f(w), i.reshape(-1, 3)
def pieces(n, t): return crowd.connected_components(crowd.coo_matrix((np.ones(len(t)*2), (np.r_[t[:, 0], t[:, 1]], np.r_[t[:, 1], t[:, 2]])), shape=(n, n)), directed=False)[1]
def strips(v, uv, t, share, seen=None, most=1.0):
    """locks of hair with fewer triangles: every strip on its own, so that its picture stays where it is. seen: how much light reaches each triangle; most: only the strips that make up so much of what can be seen"""
    import pymeshlab as ml
    c = pieces(len(v), t)[t[:, 0]]; V, X, T, C, o = [], [], [], [], 0; own = np.unique(c)
    if most < 1: g = np.bincount(c, weights=np.linalg.norm(np.cross(v[t[:, 1]]-v[t[:, 0]], v[t[:, 2]]-v[t[:, 0]]), axis=1)*seen**2); k = np.argsort(-g); own = np.sort(k[:np.searchsorted(np.cumsum(g[k])/g.sum(), most)+1])
    for k in own:
        u, i = np.unique(t[c == k], return_inverse=True); i = i.reshape(-1, 3); a, x = v[u], uv[u]
        if len(i) > 6: ms = ml.MeshSet(verbose=False); ms.add_mesh(ml.Mesh(vertex_matrix=a, face_matrix=i)); ms.meshing_decimation_quadric_edge_collapse(targetfacenum=max(4, int(len(i)*share)), qualitythr=.2, preserveboundary=True, boundaryweight=2.0, optimalplacement=False, preservenormal=True); m = ms.current_mesh(); b, i2 = m.vertex_matrix(), m.face_matrix(); x = x[cKDTree(a).query(b)[1]]; a, i = b, i2
        V.append(a); X.append(x); T.append(i+o); C.append(np.full(len(a), k)); o += len(a)
    return np.concatenate(V), np.concatenate(X), np.concatenate(T), np.concatenate(C)
def open_sky(v, t, solid, rays=48):
    """triangles that can be seen from somewhere: not the skin behind the eyes, in the nose and in the mouth"""
    p = v[t].mean(1); n = np.cross(v[t[:, 1]]-v[t[:, 0]], v[t[:, 2]]-v[t[:, 0]]); n /= np.maximum(np.linalg.norm(n, axis=1), 1e-12)[:, None]; i = np.arange(rays); z = 1-2*(i+.5)/rays; a = i*2.39996; D = np.stack([np.sqrt(1-z*z)*np.cos(a), z, np.sqrt(1-z*z)*np.sin(a)], 1); c = np.zeros(len(t))
    for d in D: m = n@d > .12; c[m] += ~solid.I.intersects_any(p[m]+n[m]*6e-4, np.tile(d, (m.sum(), 1)))
    k = np.zeros(len(v), bool); k[t[c >= 2]] = True; return k[t].any(1)
def teeth(M, solid, n):
    """the front of both rows as two bent sheets, and the dark behind them: places, triangles, colours"""
    own = M.tag['col'][:, 3] > .5; v = M.v[own]; zf = v[:, 2].max(); v = v[v[:, 2] > zf-.024]; yc = np.median(v[:, 1]); X = np.linspace(-.0235, .0235, n+1); P, C, T = [], [], []; o = 0
    for up in (True, False):
        r = v[(v[:, 1] > yc) == up]; z = np.array([r[np.abs(r[:, 0]-x) < .004][:, 2].max(initial=zf-.03) for x in X]); z = np.minimum(gaussian_filter1d(z, .8*n/12, mode='nearest'), zf)-(0 if up else .0005); edge = np.percentile(r[:, 1], 4 if up else 96); gum = edge+(.0105 if up else -.0085); g = np.abs((np.abs(X)/.0078) % 1-.5)*2
        for q, y in enumerate((gum, (gum+edge)/2, edge)): P.append(np.stack([X, np.full(n+1, y), z-(.0012 if q == 0 else 0)], 1)); C.append(np.tile([[.62, .30, .27], [.80, .765, .69], [.82, .80, .75]][q], (n+1, 1))*(1-.42*np.clip(np.abs(X)/.0235, 0, 1)**2.2)[:, None])
        T.append(quads(3, n+1)+o); o += 3*(n+1)
    e = v[:, 1]; P.append(np.array([[-.027, yc+.012, zf-.017], [.027, yc+.012, zf-.017], [-.027, yc-.014, zf-.017], [.027, yc-.014, zf-.017]])); C.append(np.tile([.050, .010, .010], (4, 1))); T.append(np.array([[0, 2, 1], [1, 2, 3]])+o); v, c, t = map(np.concatenate, (P, C, T)); m = cloth.vnormals(v, t); m *= np.where(m[:, 2] < 0, -1, 1)[:, None]; return v, t, m, c

def sky(d):
    """the light the picture is made for: from all sides, a little more from above. Where the lamps are is the business of the game: these people turn round"""
    return .60+.40*np.clip(.35+.85*d[:, 1], 0, 1)
bake.light = sky; bake.KEY = np.array([0, 1., 0]); bake.FULL = bake._full()
def creases(T, N, seed=5, depth=.55):
    """how much lighter or darker the folds of a close shirt make it (see crowdlook.py)"""
    import crowdlook as look
    S = look.trunk(np.random.default_rng(seed), True, 1.0, 1.0); h = lambda q: S.height(np.arctan2(q[:, 0], q[:, 2]-.012+.02)*.5/np.pi, q[:, 1], 1.0)*(1-sm(.150, .20, np.abs(q[:, 0]))); e = .0016; g = np.stack([h(T+e*d)-h(T-e*d) for d in np.eye(3)], 1)/(2*e)*depth; g -= (g*N).sum(1)[:, None]*N; s = np.linalg.norm(g, axis=1); g *= (np.minimum(s, 1.0)/np.maximum(s, 1e-9))[:, None]; m = N-g; m /= np.linalg.norm(m, axis=1)[:, None]; k = lambda n: .55+.45*np.clip(n@np.array([.18, .80, .57]), -.4, 1); return np.clip(k(m)/k(N), .66, 1.30)*(1-.22*np.clip(-h(T)*depth/.005, 0, 1))

def bake_body(root, C, D, S, sb):
    """-> picture and tint of the body's field, the strips of the skirt, and the parts [places, directions, uv in the whole picture, weights of the joints, flags, triangles] in two versions"""
    K = D['skirt']; P = dict(top=D['top'], low=D['low'], shoes=D['shoes'], arms=D['arms']); names = list(P); wide = dict(top=1.35, low=.62, shoes=1.05, arms=1.0); count = dict(top=1500, low=900, shoes=1300, arms=1100); few = dict(top=460, low=280, shoes=360, arms=320)
    lo = {n: lighter(P[n], count[n]) for n in names}; U, used = bake.unwrap([(lo[n][0], lo[n][1], wide[n]) for n in names], AT['body'][2]); kv, kt, kuv = K.sheet(K.u, np.arange(len(K.ROWS))); bv, bt, buv = K.band(); solid = bake.Rays([(sb, C.bt)]+[(P[n].v, P[n].t) for n in names]+[(kv, kt), (bv, bt)])
    neutral = skin.neutral(root, 'flight1', SKIN); paint = shoe_paint(C); shirt_ = lambda a, p, n: (lambda c: (c[0]*creases(a[:, :3], a[:, 3:6]/np.maximum(np.linalg.norm(a[:, 3:6], axis=1), 1e-9)[:, None])[:, None], c[1]))(P['top'].paint(a))
    at = dict(top=P['top'].attr(), low=P['low'].attr(), shoes=P['shoes'].tag['at'], arms=P['arms'].uv); fn = dict(top=shirt_, low=lambda a, p, n: P['low'].paint(a), shoes=paint, arms=lambda a, p, n: (crowd.look_up(neutral, a), np.ones(len(a))))
    B, L0, L1 = [], [], []
    for n, (ix, t, uv) in zip(names, U):
        v, _, m, w = lo[n]; q = [v[ix], m[ix], uv, w[ix]@crowd.WC, t]; B.append((q[0], q[1], uv, t)); r = coarser(q, few[n]); fl = 2 if n == 'arms' else 0
        for out, z in ((L0, q), (L1, r)): out.append([z[0], z[1], spot('body', z[2][:, 0], 1-z[2][:, 1]), np.c_[z[3], np.zeros((len(z[0]), JOINTS-22))], np.full(len(z[0]), fl), z[4]])
    A, tin = bake.bake(B, [(P[n].v, P[n].n, P[n].t, at[n], fn[n]) for n in names], solid, AT['body'][2], rays=24, dark=.12); pic = {'body': np.dstack([A, tin])}
    # the skirt: every point of its strip is a place on it
    def strip(field, place, colour, over=3):
        x, y, w, h = AT[field]; u, v = np.meshgrid((np.arange(w*over)+.5)/(w*over), (np.arange(h*2)+.5)/(h*2)); u, v = u.ravel(), v.ravel(); e = 1e-4; p = place(u, v); du = place(np.clip(u+e, 0, 1), v)-place(np.clip(u-e, 0, 1), v); dv = place(u, np.clip(v+e*9, 0, 1))-place(u, np.clip(v-e*9, 0, 1)); n = np.cross(dv, du); n /= np.maximum(np.linalg.norm(n, axis=1), 1e-12)[:, None]; n *= np.where((n*[1, 0, 1]*p).sum(1) < 0, -1, 1)[:, None]; c = colour(u, v)*np.maximum(bake.lit(solid, p, n, 24), .12)[:, None]; pic[field] = np.dstack([c.reshape(h, 2, w, over, 3).mean((1, 3)), np.zeros((h, w))])
    strip('skirt', lambda u, v: K.place(u, v*(len(K.ROWS)-1)), K.colour); g = lambda u, v: (lambda p: np.stack([(K.rim(K.waist, p)*(1-(1-v))+K.rim(K.top, p)*(1-v)+.002)*np.sin(p), 1.0895-.043*v, (K.rim(K.waist, p)*v+K.rim(K.top, p)*(1-v)+.002)*np.cos(p)+K.z], 1))(u*2*np.pi-np.pi); strip('band', g, K.band_colour)
    def panels(v, below):
        a = (np.arctan2(v[:, 0], v[:, 2]-K.z)+np.pi)/(2*np.pi)*PANELS; k = np.floor(a).astype(int); f = a-k; w = np.zeros((len(v), JOINTS)); e = np.arange(len(v)); w[e, 22+k % PANELS] = 1-f; w[e, 22+(k+1) % PANELS] += f; w[~below] = 0; w[~below, 0] = 1; return w
    mid = np.append(((np.arange(PLEATS)[:, None]+[K.OUT/2, (1+K.OUT)/2])/PLEATS).ravel(), (PLEATS+K.OUT/2)/PLEATS)
    for out, cols, rows, n in ((L0, K.u, np.arange(len(K.ROWS)), 32), (L1, None, np.array([0, 2, 5]), 14)):
        if cols is None: cols = np.append(((np.arange(PLEATS)[:, None]+[K.OUT*.12, K.OUT*.88])/PLEATS).ravel(), 1.0)
        v, t, uv = K.sheet(cols, rows); m = cloth.vnormals(v, t); s = np.linalg.norm(m, axis=1); r = v*[1, 0, 1]-[0, 0, K.z]; r /= np.linalg.norm(r, axis=1)[:, None]; m *= np.where((m*r).sum(1) < 0, -1, 1)[:, None]; m = m+.55*(r+[0, .22, 0]); m /= np.linalg.norm(m, axis=1)[:, None]; out.append([v, m, spot('skirt', uv[:, 0], uv[:, 1], 1), panels(v, np.ones(len(v), bool)), np.zeros(len(v)), t])
        v, t, uv = K.band(n); m = cloth.vnormals(v, t); r = v*[1, 0, 1]-[0, 0, K.z]; r /= np.linalg.norm(r, axis=1)[:, None]; m = r; out.append([v, m, spot('band', uv[:, 0], uv[:, 1], 1), panels(v, np.zeros(len(v), bool)), np.zeros(len(v)), t])
    hinge = np.array([K.place(np.array([k/PANELS]), np.zeros(1))[0]+0*K.z for k in range(PANELS)]); a = np.arange(PANELS)/PANELS*2*np.pi-np.pi; r = K.rim(K.waist, a); hinge = np.stack([r*np.sin(a), np.full(PANELS, K.ROWS[0]), r*np.cos(a)+K.z], 1); print('body: picture filled %.2f' % used, [sum(len(x[5]) for x in L) for L in (L0, L1)], flush=True); return pic, L0, L1, hinge
CHAINS = dict(ponytail01=[(0, 1.672, -.058), (0, 1.578, -.066), (0, 1.484, -.074)], long01=[(0, 1.610, -.010), (0, 1.500, -.030), (0, 1.385, -.050)], braid01=[(0, 1.548, -.030), (.002, 1.445, -.060), (.004, 1.342, -.066)], bob02=[(0, 1.690, .010), (0, 1.60, .010), (0, 1.55, .010)])
def hangs(name, v, c):
    """how much of every corner of the hair belongs to the head and to the three joints it swings on"""
    P = np.array(CHAINS[name]); y = v[:, 1]; w = np.zeros((len(v), 4)); w[:, 0] = 1; low = np.full(c.max()+1, 9.); np.minimum.at(low, c, y)
    if name == 'bob02': f = .85*sm(P[0, 1], P[0, 1]-.16, y); w[:, 0], w[:, 1] = 1-f, f; return w
    s = np.interp(-y, [-P[0, 1], -P[1, 1], -P[2, 1], -(2*P[2, 1]-P[1, 1])], [0, 1, 2, 3]); s = np.where(y > P[0, 1], -1, s); s = np.where(low[c] < 1.45, s, -1); r = .38 if name != 'long01' else .5
    for k in range(3): f = sm(k-r, k+r, s+(.0 if k else .38)); w[:, k+1] += f*(1 if k == 0 else 1); w[:, k] -= f
    return np.clip(w, 0, 1)/np.maximum(np.clip(w, 0, 1).sum(1), 1e-9)[:, None]
def bake_head(root, C, S, k, shirt_):
    w = TEAM[k]; H, P, him = head(root, C, S, w, shirt_); h, f = H['hair'], H['face']; name = w['hair']; field = 'head%d' % k; im = make_up(P, root, w); et = eyes(root, w)
    lock = bake.Rays([(f.v, f.t), (h.v, h.t), (shirt_.v, shirt_.t)]); f = f.sub(open_sky(f.v, f.t, bake.Rays([(f.v, f.t), (H['eyes'].v, H['eyes'].t)]))); f.a = np.c_[f.uv, cloth.smooth(covered(f, (h.v, h.t), .05)[0].astype(float)[:, None], f.t, 2)[:, 0]]; c = S.p[5]+[0, .01, .04]; tv, tt, tn, tc = teeth(H['teeth'], None, 14); few_t = teeth(H['teeth'], None, 4)
    def swell(v):          # only for the unwrapping: eyes, nose and mouth get a larger share of the picture
        d = v-c; g = sm(.17, .07, np.linalg.norm(d, axis=1))*sm(c[2]-.03, c[2]+.04, v[:, 2]); return c+d*(.70+.95*g)[:, None]
    lo = dict(face=lighter(f, 2000), eyes=lighter(H['eyes'], 150)); v, t = lo['face'][:2]; j, b = near(v, lo['face'][2], f.v, f.t); u = (f.a[f.t[j], 2]*b).sum(1)[t].mean(1) > .80; X, used = bake.unwrap([(swell(v), t[~u], 1), (v, t[u], .30), (lo['eyes'][0], lo['eyes'][1], 1.9), (tv, tt, 1.9)], 256, pad=2)
    skin_ = lambda a, p, n: (lambda u, c: (c*(1-u)+.16*u, u[:, 0]))(np.clip(a[:, 2:3]*1.5-.2, 0, 1), crowd.look_up(im, a[:, :2])); flat = lambda a, p, n: (a[:, :3], np.zeros(len(a))); P0 = [(f.v, f.n, f.t, f.a, skin_)]*2+[(H['eyes'].v, H['eyes'].n, H['eyes'].t, H['eyes'].uv, lambda a, p, n: (crowd.look_up(et, a), np.zeros(len(a)))), (tv, tn, tt, tc, flat)]; B, L0, L1, F = [], [], [], []; six = np.eye(JOINTS)[5]
    for x, (ix, t, uv) in enumerate(X):
        z = lo['face' if x < 2 else 'eyes'] if x < 3 else (tv, tt, tn, np.zeros((len(tv), 66))); w22 = z[3][ix]@crowd.WC if x < 3 else np.tile(six[:22], (len(ix), 1)); q = [z[0][ix], z[2][ix], uv, w22, t]; B.append((q[0], q[1], uv, t)); L0.append([q[0], q[1], spot(field, uv[:, 0], 1-uv[:, 1]), np.c_[w22, np.zeros((len(ix), JOINTS-22))], np.ones(len(ix)), t])
        if x < 2: F.append(q)
        else: r = coarser(q, 72 if x == 2 else 40); L1.append([r[0], r[1], spot(field, r[2][:, 0], 1-r[2][:, 1]), np.c_[r[3], np.zeros((len(r[0]), JOINTS-22))], np.ones(len(r[0])), r[4]])
    r = coarser([np.concatenate([F[0][i], F[1][i]]) for i in range(4)]+[np.concatenate([F[0][4], F[1][4]+len(F[0][0])])], 1200); L1.append([r[0], r[1], spot(field, r[2][:, 0], 1-r[2][:, 1]), np.c_[r[3], np.zeros((len(r[0]), JOINTS-22))], np.ones(len(r[0])), r[4]])
    A, tin = bake.bake(B, P0, lock, 256, rays=28, dark=.30); pic = {field: np.dstack([A, tin])}
    # hair: strips with a picture that is there or not. What the light leaves of them is kept in their corners
    x, y, W, G = AT['hair%d' % k]; a = np.asarray(Image.fromarray(np.clip(him[..., 1]*255, 0, 255).astype(np.uint8)).resize((W-4, G-4), Image.BOX)).astype(float)/255; l = np.stack([np.asarray(Image.fromarray((him[..., 0]*z).astype(np.float32)).resize((W-4, G-4), Image.BOX)) for z in (him[..., 1],)], 2)[..., 0]/np.maximum(a, .04); i = crowd.distance_transform_edt(a < .10, return_distances=False, return_indices=True); l = l[i[0], i[1]]; l = l/np.median(l[a > .5]); pad = lambda q: np.pad(q, 2, mode='edge'); pic['hair%d' % k] = np.dstack([np.repeat(np.clip(pad(l)*.42, .05, 1)[..., None], 3, 2), np.where(pad(a) > 0, 1, 0), pad(np.clip((a-.32)*2.2+.5, 0, 1))])
    base = 22+PANELS+CHAIN*k; m = cloth.vnormals(h.v, h.t)[h.t].mean(1); q = h.v[h.t].mean(1); seen = np.maximum(bake.lit(lock, q, m, 24), bake.lit(lock, q, -m, 24))
    for out, share, most in ((L0, .42, .985), (L1, .16, .975)):
        v, uv, t, c = strips(h.v, h.uv, h.t, share, seen, most); m = cloth.vnormals(v, t); mid = np.stack([np.zeros(len(v)), np.minimum(v[:, 1], S.p[5, 1]+.06), np.where(v[:, 1] > S.p[5, 1]-.04, .03, np.interp(v[:, 1], [1.3, 1.55], [-.03, .0]))], 1); r = v-mid; r /= np.maximum(np.linalg.norm(r, axis=1), 1e-6)[:, None]; m *= np.where((m*r).sum(1) < 0, -1, 1)[:, None]; m = .5*m+.75*r; m /= np.linalg.norm(m, axis=1)[:, None]; e = np.clip(bake.lit(lock, v+r*.004, r, 48)*1.25, .22, 1); g = hangs(name, v, c); ww = np.zeros((len(v), JOINTS)); ww[:, 5] = g[:, 0]; ww[:, base:base+3] = g[:, 1:]; out.append([v, m, spot('hair%d' % k, uv[:, 0], 1-uv[:, 1], 2), ww, np.ones(len(v)), t, e])
    print(k, name, 'picture filled %.2f' % used, [sum(len(q[5]) for q in L) for L in (L0, L1)], flush=True); return pic, L0, L1

def store(K, name, L):
    """one version into the file: two joints for every corner; corners in the order of their first use, every index as the distance to the next new one"""
    V, N, X, W, F, T, E = [], [], [], [], [], [], []; o = 0
    for q in L: V.append(q[0]); N.append(q[1]); X.append(q[2]); W.append(q[3]); F.append(q[4]); T.append(q[5]+o); E.append(q[6] if len(q) > 6 else np.ones(len(q[0]))); o += len(q[0])
    V, N, X, W, F, T, E = map(np.concatenate, (V, N, X, W, F, T, E)); i = np.argsort(-W, axis=1)[:, :2]; w = np.take_along_axis(W, i, 1); w = np.round(w[:, 0]/w.sum(1)*255); u, first = np.unique(T.ravel(), return_index=True); order = u[np.argsort(first)]; inv = np.zeros(len(V), int); inv[order] = np.arange(len(order)); T = inv[T.ravel()]; V, N, X, F, E, i, w = (a[order] for a in (V, N, X, F, E, i, w)); T = np.maximum.accumulate(np.r_[-1, T[:-1]])+1-T
    K.add(name+'p', np.round(V/2*8192)/8192*2, 'i2', 3, 2.0); K.add(name+'n', np.concatenate([np.round(N*32)/32, np.round(E[:, None]*64)/64], 1), 'i1', 4, 1.0); K.add(name+'uv', np.round(X*SIZE*8)/(SIZE*8), 'u2', 2, 1.0); K.add(name+'w', np.stack([i[:, 0], i[:, 1], w, F], 1), 'u1', 4); K.add(name+'i', T, 'u2', 1); return len(V), len(T)//3
def together(S, body, heads, dst):
    A = np.zeros((SIZE, SIZE, 4)); A[..., 3] = 1; pic, L0, L1, hinge = body
    for n, a in [q for r in [pic]+[h[0] for h in heads] for q in r.items()]:
        x, y, w, h = AT[n]
        if a.shape[2] < 5: i = crowd.distance_transform_edt(a[..., :3].max(2) <= 0, return_distances=False, return_indices=True); a = a[i[0], i[1]]          # nothing black between the islands
        A[y:y+h, x:x+w, :3] = a[..., :3]; A[y:y+h, x:x+w, 3] = (1-.5*a[..., 3])*(a[..., 4] if a.shape[2] > 4 else 1)
    K = Pack(rest=S.J.round(5).tolist(), par=CPAR, q=S.q.round(6).tolist(), p=S.p.round(5).tolist(), hinge=hinge.round(5).tolist(), hang=[[list(p) for p in CHAINS[w['hair']]] for w in TEAM], tone=[(col(w['tone'])/skin.REF).round(4).tolist() for w in TEAM], hair=[(col(w['hcol'])/.42).round(4).tolist() for w in TEAM])
    n = [store(K, 'body_%d_' % l, L) for l, L in enumerate((L0, L1))]+[store(K, 'head%d_%d_' % (k, l), L) for k, h in enumerate(heads) for l, L in enumerate(h[1:3])]
    Image.fromarray((np.dstack([np.clip(skin.srgb(A[..., :3]), 0, 1), A[..., 3]])*255+.5).astype(np.uint8), 'RGBA').save(dst+'/dance_57.webp', quality=88, alpha_quality=90, method=6, exact=True); print(n, 'bytes', K.save(dst+'/dance_57.json'), os.path.getsize(dst+'/dance_57.webp'))
def main():
    from multiprocessing import Pool
    root, dst = sys.argv[1:3]; C = common(root); S = Stand(C); D, sb, f = dress(root, C, S); global _job
    def _job(k): return bake_body(root, C, D, S, sb) if k < 0 else bake_head(root, C, S, k, D['top'])
    with Pool(5) as q: R = q.map(_job, [-1, 0, 1, 2, 3], chunksize=1)
    together(S, R[0], R[1:], dst)
if __name__ == '__main__': main()
