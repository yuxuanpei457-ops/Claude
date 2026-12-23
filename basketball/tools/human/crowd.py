"""The people around the court: spectators, substitutes, coaches, photographers and the scorer's table.

    python crowd.py <makehuman data folder> <folders with the CMU bvh files, a:b:c> <output folder> [number,number,...]
Twenty dressed people (MakeHuman bodies and hair, CC0; clothes from wardrobe.py) in three levels of detail, one picture for all
of them (crowd.webp, colour and soft light together, see bake.py) and a library of captured ways to sit, clap and cheer (CMU).
Everybody shares one skeleton of 22 joints, so one small table of matrices moves the whole arena. Their clothes are draped in the
pose they are seen in most of the time and stored in one common sitting pose."""
import os, sys, json
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from PIL import Image
from scipy.ndimage import gaussian_filter, binary_dilation, distance_transform_edt
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation as Rot
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mocap, skin, cloth, wardrobe, bake
from wardrobe import covered
from motion import slerp, take_of
from people import *
from pack import Pack
FPS = 15
CELL, GRID, ROWS = 512, 6, 6    # one cell of the picture per person
H0 = 1.74                    # height of the common skeleton
# ---------------------------------------------------------------- how they sit, clap and cheer
SIT = [('13_04', 118, 250), ('13_04', 395, 555), ('13_04', 690, 800), ('13_04', 985, 1150), ('13_05', 125, 310), ('13_05', 515, 715), ('13_05', 930, 1090), ('13_06', 175, 350), ('13_06', 885, 1060), ('14_30', 350, 520), ('114_05', 60, 220), ('113_15', 68, 146),
       ('86_15', 420, 600), ('86_15', 720, 880), ('86_15', 1010, 1180)]
LAP = {2: (.66, .50), 3: (.50, .60), 8: (.58, .68, .03), 10: (.36, .34, .03), 11: (.50, .46, .035)}          # in these takes the hands hang in the air or beside the seat
_src = []
def find(n):
    for d in _src:
        f = os.path.join(d, n+'.bvh')
        if os.path.exists(f): return f
    raise FileNotFoundError(n)
def nq(q): return q/np.linalg.norm(q, axis=-1, keepdims=True)
def loop(q, hip, k):
    """the last k frames run into the first: n + k frames in, n frames out"""
    n = len(q)-k; w = np.arange(k)/k; w = w*w*(3-2*w); a, b = q[:k].copy(), q[n:n+k]; o = q[:n].copy(); oh = hip[:n].copy()
    for j in range(22): o[:k, j] = slerp(b[:, j], a[:, j], w)
    oh[:k] = hip[n:n+k]*(1-w)[:, None]+hip[:k]*w[:, None]; return o, oh
def sitting(name, a, b, sec=5.0):
    c = mocap.load(find(name), fps=FPS, cut=5); a, b = a//2, b//2; k = 10; n = min(b-a, int(sec*FPS)+k); q, hip = c.q[a:a+n].copy(), c.hip[a:a+n].copy(); y = np.unwrap(c.root[a:a+n, 2]); d = y-y.mean(); r = c.root[a:a+n, :2]; r = r-r.mean(0); Y = Rot.from_euler('y', d[:, None])
    q = np.stack([(Y*Rot.from_quat(q[:, j])).as_quat() for j in range(22)], 1); m = -y.mean(); hip[:, 0] = r[:, 0]*np.cos(m)+r[:, 1]*np.sin(m); hip[:, 2] = -r[:, 0]*np.sin(m)+r[:, 1]*np.cos(m)
    for j in range(22): q[:, j] = mocap.qcont(q[:, j])
    return loop(q, hip, k)

REST = None        # joints of the common skeleton in the T-pose, hip heights
def fk(q, hip):
    """(n,22,3) joint positions in hip heights"""
    P = np.zeros((len(q), 22, 3)); mid = (REST[14]+REST[18])/2
    P[:, 0] = hip+Rot.from_quat(q[:, 0]).apply(REST[0]-mid)
    for j in range(1, 22): p = CPAR[j]; P[:, j] = P[:, p]+Rot.from_quat(q[:, p]).apply(REST[j]-REST[p])
    return P
def basis(a, b):
    """rotation whose x axis is a, y axis close to b (n,3)"""
    x = a/np.linalg.norm(a, axis=1)[:, None]; y = b-(b*x).sum(1)[:, None]*x; y /= np.linalg.norm(y, axis=1)[:, None]; return Rot.from_matrix(np.stack([x, y, np.cross(x, y)], 2))
def arm(q, hip, side, W, pole, fing, palm):
    """put a wrist at W (n,3; hip heights) with the elbow towards pole, the fingers along `fing` and the palm facing `palm`"""
    c = 6 if side > 0 else 10; P = fk(q, hip); S = P[:, c+1]; L1, L2 = np.linalg.norm(REST[c+2]-REST[c+1]), np.linalg.norm(REST[c+3]-REST[c+2]); d = W-S; l = np.linalg.norm(d, axis=1); m = np.minimum(l, (L1+L2)*.995); u = d/l[:, None]
    a = (L1**2-L2**2+m**2)/(2*m); h = np.sqrt(np.maximum(0, L1**2-a**2)); p = pole-(pole*u).sum(1)[:, None]*u; p /= np.linalg.norm(p, axis=1)[:, None]; E = S+u*a[:, None]+p*h[:, None]; W = S+u*m[:, None]
    up, fo = E-S, W-E; hn = np.cross(up, fo)     # hinge of the elbow; in the T-pose the arm lies along +-x and bends forward (hinge = -y on the left, +y on the right)
    R0 = basis(np.array([[side, 0, 0.]]), np.array([[0, -side*1., 0]])).inv(); q[:, c+1] = (basis(up, hn)*R0).as_quat(); q[:, c+2] = (basis(fo, hn)*R0).as_quat()
    R1 = basis(np.array([[side, 0, 0.]]), np.array([[0, -1., 0]])).inv(); q[:, c+3] = (basis(np.broadcast_to(fing, W.shape), np.broadcast_to(palm, W.shape))*R1).as_quat()
def clap(q, hip, y, z, rate, n, amp=.13, lift=0.0):
    """hands that meet in front of the chest `rate` times a second"""
    t = np.arange(n)/FPS; q, hip = q[np.arange(n) % len(q)].copy(), hip[np.arange(n) % len(hip)].copy(); o = .5+.5*np.cos(2*np.pi*rate*t); g = .045+amp*o**1.3; P = fk(q, hip); c = P[:, 3]*[1, 0, 1]
    for s in (1, -1): W = c+np.stack([s*g, y+lift*o+0*t, np.full(n, z)], 1); arm(q, hip, s, W, np.tile([s*1.0, -.9, -.1], (n, 1)), np.tile([-s*.25, .75, .75], (n, 1)), np.tile([-s*1.0, -.05, .25], (n, 1)))
    return q, hip
def lap(q, hip, l=.62, r=.55, near=0.0):
    """hands that rest on the thighs, l and r: how far towards the knee; near: how far they move in towards each other"""
    q, hip = q.copy(), hip.copy(); P = fk(q, hip); n = len(q)
    for s, h, k in ((1, 14, l), (-1, 18, r)):
        a, b = P[:, h], P[:, h+1]; d = b-a; d /= np.linalg.norm(d, axis=1)[:, None]; W = a+(b-a)*k+np.array([-s*(.015+near), .108, -.03]); f = d*[1, 1, 1]+np.array([-s*(.35+near*4), -.10, 0]); arm(q, hip, s, W, np.tile([s*.75, -.75, -.45], (n, 1)), f, np.tile([-s*.10, -1., .10], (n, 1)))
    return q, hip
def cheer(q, hip, n, wave, rate):
    """both arms up in the air"""
    t = np.arange(n)/FPS; q, hip = q[np.arange(n) % len(q)].copy(), hip[np.arange(n) % len(hip)].copy(); hip[:, 1] += .035*np.abs(np.sin(np.pi*rate*t)); P = fk(q, hip); c = P[:, 3]*[1, 0, 1]
    for s in (1, -1):
        a = np.sin(2*np.pi*rate*t+(0 if wave else (0 if s > 0 else 1.1))); W = c+np.stack([s*(.36+.05*a), 1.86+.10*a, .12+.05*np.cos(2*np.pi*rate*t)], 1); arm(q, hip, s, W, np.tile([s*1.0, -.3, .3], (n, 1)), np.stack([s*(.1+.3*a), np.ones(n), .1+0*t], 1), np.tile([-s*.35, 0, 1.0], (n, 1)))
    return q, hip
def clips():
    out = []
    for i, (n, a, b) in enumerate(SIT):
        q, hip = sitting(n, a, b); q, hip = lap(q, hip, *LAP[i]) if i in LAP else (q, hip); out.append(('sit%d' % i, 0, q, hip))
    s = {o[0]: o for o in out}
    out.append(('clap0', 1, *clap(s['sit3'][2], s['sit3'][3], .87, .34, 2.5, 60))); out.append(('clap1', 1, *clap(s['sit0'][2], s['sit0'][3], .82, .36, 3.0, 60)))
    c = mocap.load(find('137_28'), fps=FPS, cut=4); q, hip = loop(c.q[150:220], c.hip[150:220]*[0, 1, 0], 10)
    out.append(('stand_clap', 2, *clap(q, hip, 1.34, .37, 3.0, 60))); out.append(('arms_up', 2, *cheer(q, hip, 60, True, 1.25))); out.append(('fists', 2, *cheer(q, hip, 60, False, 1.5)))
    c = mocap.load(find('79_69'), fps=FPS, cut=6); q, hip = loop(c.q[4:98], c.hip[4:98]*[.4, 1, .4], 12); out.append(('joy', 2, q, hip))
    for o in out:
        if o[1] == 2: o[3][:, 2] += .40          # who gets up stands in front of the seat, not in it
    # a coach with the hands on the hips
    c = mocap.load(find('137_28'), fps=FPS, cut=4); q, hip = loop(c.q[60:220], c.hip[60:220]*[0, 1, 0], 14); n = len(q); P = fk(q, hip); R = Rot.from_quat(q[:, 0])
    for sd in (1, -1): arm(q, hip, sd, P[:, 0]+R.apply([sd*.185, .05, .03]), R.apply([sd*1.0, .1, -.55]), R.apply([-sd*.55, -.65, .5]), R.apply([-sd*.8, -.2, -.5]))
    out.append(('coach', 3, q, hip)); q, hip = loop(c.q[60:220], c.hip[60:220]*[0, 1, 0], 14); out.append(('stand', 3, q, hip))
    # a photographer on a low stool: the camera at the eye
    q, hip = s['sit5'][2].copy(), s['sit5'][3].copy(); n = len(q); P = fk(q, hip); hd = Rot.from_quat(q[:, 5]).apply([0, 0, 1.]); e = P[:, 5]+Rot.from_quat(q[:, 5]).apply([0, .09, .10])
    arm(q, hip, -1, e+hd*.13+[-.06, -.06, 0], np.tile([-1., -.8, .2], (n, 1)), np.tile([.35, .8, .5], (n, 1)), np.tile([1., 0, .2], (n, 1))); arm(q, hip, 1, e+hd*.27+[.02, -.11, 0], np.tile([.5, -1, .1], (n, 1)), np.tile([-.5, .2, .9], (n, 1)), np.tile([0, 1., 0], (n, 1))); out.append(('photo', 3, q, hip))
    return out

# ---------------------------------------------------------------- who they are
def W(sex, age, muscle, weight, race, sk, tone, hair, hcol, upper, lower, pose, shoes='shoes04', near=0, beard=(0, 0, 0), cap=0, height=.5, shoe=None):
    """race: caucasian/african/asian; upper, lower: (kind, options); beard: full, goatee, stubble; hair: a hair piece or 'cut' (short, painted)"""
    return dict(sex=sex, age=age, muscle=muscle, weight=weight, race=race, sk=sk, tone=tone, hair=hair, hcol=hcol, upper=upper, lower=lower, pose=pose, shoes=shoes, near=near, beard=beard, cap=cap, height=height, shoe=shoe)
LONG = dict(sleeve=1.93, arm=.017, cuff=.007); DK = '#0e0b09'
WHO = [
    # the bench (both teams wear these: no team name on them), the table, the photographers
    W('male', .48, .85, .50, (0, 1, 0), 'dark', '#6b4330', 'cut', DK, ('warmup', dict(text='HOOPS', back='23', cut=dict(LONG, ease=(.012, .026, .030)))), ('shorts', {}), 'sit5', near=1, beard=(0, .8, .2), shoe=1.0),
    W('male', .50, .80, .52, (1, 0, 0), 'light1', '#d8a684', 'cut', '#3a2718', ('tee', dict(text='HOOPS', num='11')), ('track', {}), 'sit0', near=1, beard=(.55, 0, .5), shoe=1.0),
    W('male', .46, .75, .48, (.25, .75, 0), 'dark', '#9a6a4c', 'afro01', DK, ('hoodie', dict(text='HOOPS', cut=dict(LONG, ease=(.020, .034, .016), arm=.024, hood=True))), ('track', {}), 'sit9', near=1, shoe=1.0),
    W('male', .52, .90, .55, (0, 1, 0), 'dark', '#5a3728', 'cut', DK, ('jersey', dict(num='50', text='', cut=dict(sleeve=3, tank=True, ease=(.008, .024, .030)))), ('shorts', {}), 'sit9', near=1, beard=(.9, 0, .2), shoe=1.0),
    W('male', .72, .55, .58, (1, 0, 0), 'mid1', '#d9a583', 'short04', '#6e675f', ('quarter', dict(cut=dict(LONG, stand=.040, ease=(.012, .026, .012)))), ('chino', {}), 'coach', near=1, shoes='shoes04'),
    W('male', .70, .60, .64, (0, 1, 0), 'dark', '#7a4d38', 'cut', '#2c2724', ('polo', dict(cut=dict(sleeve=.72, stand=.018))), ('chino', {}), 'sit5', near=1, beard=(0, .9, .3), shoes='shoes04'),
    W('female', .56, .50, .50, (1, 0, 0), 'flight1', '#e3b495', 'ponytail01', '#4a3020', ('polo', dict(cut=dict(sleeve=.55, stand=.018, ease=(.008, .018, .022)))), ('chino', {}), 'sit11', near=1, shoes='shoes03', height=.6),
    W('male', .56, .60, .60, (.6, 0, .4), 'light3', '#cf9b78', 'cut', '#17110e', ('quarter', dict(cut=dict(LONG, stand=.030, ease=(.012, .026, .014)))), ('jeans', {}), 'photo', near=1, beard=(.5, 0, .4), cap=-1),
    # the stands
    W('male', .52, .60, .55, (1, 0, 0), 'light1', '#dfae8e', 'cut', '#4a3220', ('jersey', dict(num='30', cut=dict(ease=(.014, .030, .036)))), ('jeans', {}), 'sit0', cap=1, beard=(.35, 0, .4)),
    W('male', .52, .65, .52, (0, 1, 0), 'dark', '#6f4632', 'cut', DK, ('hoodie', dict(cut=dict(LONG, ease=(.020, .034, .016), arm=.022, hood=True))), ('jeans', dict(wear=.4)), 'sit5', beard=(0, .7, .3)),
    W('male', .54, .52, .50, (0, 0, 1), 'light3', '#d6a47c', 'short02', '#120e0c', ('tee', dict(text='BLAZE')), ('jeans', {}), 'sit9'),
    W('male', .74, .50, .78, (1, 0, 0), 'mid1', '#dba284', 'short04', '#85807a', ('quarter', dict(cut=dict(LONG, stand=.036, ease=(.014, .026, .014)))), ('chino', {}), 'sit3', shoes='shoes01'),
    W('male', .60, .60, .62, (.7, .2, .1), 'light3', '#bd8661', 'short01', '#1d1410', ('flannel', dict(cut=dict(LONG, stand=.016, ease=(.014, .030, .034)))), ('jeans', {}), 'sit8', beard=(.9, 0, .2)),
    W('male', .82, .45, .58, (1, 0, 0), 'mid1', '#dcab90', 'short04', '#b5afa6', ('suit', {}), ('suit', {}), 'sit11', shoes='shoes04'),
    W('female', .50, .50, .47, (1, 0, 0), 'flight1', '#eabd9f', 'long01', '#4a3426', ('tee', dict(text='BLAZE', cut=dict(sleeve=.50, ease=(.007, .016, .020)))), ('jeans', {}), 'sit11', shoes='shoes03', height=.6),
    W('female', .52, .52, .55, (0, 1, 0), 'fdark', '#8a583e', 'afro01', DK, ('tee', dict(cut=dict(LONG, ease=(.010, .022, .026)))), ('tight', {}), 'sit5', shoes='shoes03', height=.6),
    W('female', .50, .48, .44, (0, 0, 1), 'flight3', '#e8bb9a', 'ponytail01', '#120e0c', ('jersey', dict(num='7', cut=dict(sleeve=.50, ease=(.010, .022, .026)))), ('tight', {}), 'sit11', height=.6),
    W('female', .72, .45, .60, (1, 0, 0), 'fold', '#e0b196', 'bob01', '#a88f6e', ('blouse', dict(cut=dict(LONG, stand=.012, ease=(.009, .022, .026)))), ('chino', {}), 'sit0', shoes='shoes03', height=.6),
    W('male', .20, .45, .50, (.8, .2, 0), 'light1', '#e4b596', 'short02', '#5a3d25', ('jersey', dict(num='30', cut=dict(ease=(.018, .034, .040)))), ('jeans', {}), 'sit0', height=.5),
    W('female', .24, .45, .50, (.5, .5, 0), 'flight3', '#b98463', 'braid01', '#1a1310', ('hoodie', dict(cut=dict(LONG, ease=(.018, .030, .016), arm=.020, hood=True))), ('jeans', dict(wear=.6)), 'sit11', height=.5),
]
# those who jump to their feet are dressed a second time, standing: cloth that was laid over a lap cannot be pulled straight again
UP = [0, 1, 2, 3, *range(8, 20)]; WHO += [dict(WHO[i], pose='stand_clap', of=i) for i in UP]
#            head  limbs  top  bottom shoes hair eyes cap
LOD = [dict(head=760, limb=560, top=900, low=620, shoes=140, hair=380, eyes=28, cap=170), dict(head=44, limb=30, top=74, low=60, shoes=16, hair=40, eyes=0, cap=18)]          # the fine version and the far one
NEAR = 1.7          # people close to the court get this much more

def cref():
    """index of the game joint every one of the 66 bones follows"""
    out = []
    for b in range(len(DEF)):
        a = b
        while a >= 0 and DEF[a] not in CR: a = DPAR[a]
        out.append(CTRL.index(CR[DEF[a]]) if a >= 0 else 0)
    return np.array(out)
CR = {v: k for k, v in CREP.items()}; FOL = cref(); WC = np.zeros((66, 22)); WC[np.arange(66), FOL] = 1

def pose66(P, q, pos):
    """all 66 bones of a person for one pose of the 22 joints; relaxed fingers"""
    R = Rot.from_quat(q).as_matrix(); Q = np.array([R[c] for c in FOL]); G = P.N(P.rig.rest) if P.rig else P.rest; O = np.zeros((66, 3)); k = np.zeros((66, 3))
    for b in range(66):
        if DEF[b].startswith('finger'):
            f, j = int(DEF[b][6]), int(DEF[b][8]); Q[b] = Q[DPAR[b]]@Rot.from_rotvec(P.rig.faxis[b]*([.10, .15, .1] if f == 1 else [.30, .50, .28])[j-1]).as_matrix()
    for b in range(66):
        c = FOL[b]
        if DEF[b] in CR: O[b] = pos[c]
        elif DPAR[b] < 0: O[b] = pos[0]+R[0]@(G[b]-G[DI[CREP['Hips']]])
        else: O[b] = O[DPAR[b]]+Q[DPAR[b]]@(G[b]-G[DPAR[b]])
    return Q, O
def skin66(P, v, w, Q, O, n=None):
    out = np.zeros_like(v); on = np.zeros_like(v); B = P.bind
    for b in range(66):
        m = w[:, b] > 0
        if not m.any(): continue
        R = Q[b]@P.rig.tR[b]; out[m] += w[m, b][:, None]*((v[m]-B[b])@R.T+O[b])
        if n is not None: on[m] += w[m, b][:, None]*(n[m]@R.T)
    return out if n is None else (out, on/np.maximum(np.linalg.norm(on, axis=1), 1e-9)[:, None])

def hull(P, h, root, name):
    """a closed shape around the strands of a hair piece"""
    from skimage.measure import marching_cubes
    d = f'{root}/hair/{name}'; f = [x for x in os.listdir(d) if x.endswith('_diffuse.png')][0]; A = np.asarray(Image.open(d+'/'+f).convert('RGBA').resize((512, 512), Image.LANCZOS))[..., 3]/255; r = np.random.default_rng(3); t = h.t; a = h.v[t]; ar = np.linalg.norm(np.cross(a[:, 1]-a[:, 0], a[:, 2]-a[:, 0]), axis=1); i = r.choice(len(t), 90000, p=ar/ar.sum()); u = r.random((90000, 2)); s = u.sum(1) > 1; u[s] = 1-u[s]
    b = np.stack([1-u.sum(1), u[:, 0], u[:, 1]], 1)[:, :, None]; p = (a[i]*b).sum(1); uv = (h.uv[t[i]]*b).sum(1); al = A[np.clip(((1-uv[:, 1]) % 1*512).astype(int), 0, 511), np.clip((uv[:, 0] % 1*512).astype(int), 0, 511)]; p = p[al > .35]
    g = .006; lo, hi = p.min(0)-.05, p.max(0)+.05; n = ((hi-lo)/g).astype(int)+1; V = np.zeros(n, np.float32); np.add.at(V, tuple(((p-lo)/g).astype(int).T), 1.0); V = gaussian_filter(np.minimum(V, 3), 1.35)
    v, f, _, _ = marching_cubes(V, .42, spacing=(g,)*3); v = v+lo; f = f[:, ::-1]
    e = P.wear('eyes/low-poly').v; ey, ez = e[:, 1].mean(), e[:, 2].max(); face = (np.abs(v[:, 0]) < .064) & (v[:, 1] > ey-.16) & (v[:, 1] < ey+.030) & (v[:, 2] > ez-.045); f = f[~face[f].any(1)]
    # the biggest pieces
    import trimesh
    m = trimesh.Trimesh(v, f, process=False); L = trimesh.graph.connected_component_labels(m.face_adjacency, node_count=len(f)); c = np.bincount(L); f = f[c[L] > .06*c.max()]; u, f = np.unique(f, return_inverse=True); f = f.reshape(-1, 3); v = v[u]; n = cloth.vnormals(v, f)
    if (n*(v-v.mean(0))).sum() < 0: f = f[:, ::-1]; n = -n
    c = P.J['head'] if 'head' in P.J else v.mean(0); q = v-c; uv = np.stack([np.arctan2(q[:, 0], q[:, 2])/(2*np.pi)*3 % 1, np.clip((q[:, 1]+.35)/.55, 0, 1)], 1); k, w = cKDTree(P.bv).query(v, k=1)[1], None; w = np.zeros((len(v), 66)); w[:, DI['head']] = 1
    low = v[:, 1] < P.J['neck01'][1]+.03; w[low] = P.bw[k[low]]; w = smooth_weights(w, f, 12); return Part('hair', v, n, uv, w, f)

def plain(v, t, n):
    """quadric edge collapse of the bare shape"""
    import pymeshlab as ml
    k, inv = np.unique(np.round(v, 4), axis=0, return_inverse=True); inv = inv.ravel(); t = inv[t]; t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]; ms = ml.MeshSet(verbose=False); ms.add_mesh(ml.Mesh(vertex_matrix=k, face_matrix=t))
    ms.meshing_decimation_quadric_edge_collapse(targetfacenum=int(n), qualitythr=.3, preserveboundary=False, optimalplacement=True, preservenormal=True, autoclean=True); m = ms.current_mesh(); return m.vertex_matrix(), m.face_matrix()

def nearest(p, n, tri, m, ok=None):
    """for points p with the directions n the best place on the triangles tri (k,3,3; m: their normals): which one, and its three weights"""
    J = np.zeros(len(p), int); B = np.zeros((len(p), 3)); l = len(tri)
    for s in range(0, len(p), 200):
        q = p[s:s+200]; k = len(q); x, w = closest(np.repeat(q, l, 0), *[np.tile(tri[:, c], (k, 1)) for c in range(3)]); d = np.linalg.norm(x-np.repeat(q, l, 0), axis=1).reshape(k, l)+.02*(1-n[s:s+200]@m.T)
        if ok is not None: d = np.where(ok[s:s+200], d, np.inf)
        j = d.argmin(1); J[s:s+200] = j; B[s:s+200] = w.reshape(k, l, 3)[np.arange(k), j]
    return J, B
KEEP = {0: .36, 1: .33, 2: .44, 3: .34, 4: .35}          # how much of shoes, shirts, trousers, hair and skin is left in the middle distance
def lighter(L, q, h):
    """the version for the middle distance, made from the fine one. Shirt, trousers, each hand are reduced on their own, on somebody who holds his arms out and his legs apart, so that nothing touches anything;
    normals and limbs come from the nearest place of the fine version, and so does the picture, every triangle from one island of it"""
    V, N, X, I2, X2, FL, T = L; e = np.arange(len(V)); W = np.zeros((len(V), 22)); np.add.at(W, (e, I2[:, 0]), X2); np.add.at(W, (e, I2[:, 1]), 1-X2); q = np.array(q); q[6:14] = q[3]
    for s, j in ((1, slice(14, 18)), (-1, slice(18, 22))): q[j] = (Rot.from_rotvec(np.array([0, .7, .7])*.32*s)*Rot.from_quat(q[j])).as_quat()
    D = np.einsum('jab,jcb->jac', Rot.from_quat(q).as_matrix(), Rot.from_quat(BIND[0]).as_matrix()); joints = fk(q[None], h[None])[0]*REST_HL; t = joints-np.einsum('jab,jb->ja', D, fk(BIND[0][None], BIND[1][None])[0]*REST_HL); A = np.einsum('vj,jab->vab', W, D); P = np.einsum('vab,vb->va', A, V)+W@t; M = np.einsum('vab,vb->va', A, N)
    link = lambda t, n: connected_components(coo_matrix((np.ones(len(t)*2), (np.r_[t[:, 0], t[:, 1]], np.r_[t[:, 1], t[:, 2]])), shape=(n, n)), directed=False)[1]; isl = link(T, len(V)); k = np.unique(np.c_[np.round(P, 4), FL], axis=0, return_inverse=True)[1].ravel(); piece = link(k[T], k.max()+1)[k[T[:, 0]]]; out = []; o = 0
    for c in np.unique(piece):
        tt = T[piece == c]; f = FL[tt[0, 0]]; u, i = np.unique(tt, return_inverse=True); i = i.reshape(-1, 3)
        if f == 0 and np.linalg.norm(P[u].mean(0)-joints[5]) < .2: continue          # eyes are too small to be seen
        v2, t2 = plain(P[u], i, max(12, len(tt)*KEEP[f])); n2 = cloth.vnormals(v2, t2); tri = P[tt]; m = np.cross(tri[:, 1]-tri[:, 0], tri[:, 2]-tri[:, 0]); m /= np.maximum(np.linalg.norm(m, axis=1), 1e-12)[:, None]
        if not len(t2): continue
        J, B = nearest(v2, n2, tri, m); w = (W[tt[J]]*B[:, :, None]).sum(1); nn = (M[tt[J]]*B[:, :, None]).sum(1); a = n2[t2].mean(1); mine = isl[tt[:, 0]]
        near = np.c_[mine[J][t2], mine[nearest(v2[t2].mean(1), a/np.maximum(np.linalg.norm(a, axis=1), 1e-9)[:, None], tri, m)[0]]]; far = np.full(near.shape, np.inf)          # the island that reaches furthest under the triangle: one of those under its corners and its middle
        for z in range(4): at = t2.ravel(); J, B = nearest(v2[at], n2[at], tri, m, mine[None] == np.repeat(near[:, z], 3)[:, None]); far[:, z] = np.linalg.norm((tri[J]*B[:, :, None]).sum(1)-v2[at], axis=1).reshape(-1, 3).sum(1)
        own = near[np.arange(len(near)), far.argmin(1)]
        pair, i = np.unique(np.c_[t2.ravel(), np.repeat(own, 3)], axis=0, return_inverse=True); at = pair[:, 0]; J, B = nearest(v2[at], n2[at], tri, m, mine[None] == pair[:, 1:]); uv = (X[tt[J]]*B[:, :, None]).sum(1)
        out.append((v2[at], nn[at], uv, w[at], np.full(len(at), f), i.reshape(-1, 3)+o)); o += len(at)
    v, n, uv, w, fl, tt = (np.concatenate(a) for a in zip(*out)); i2 = np.argsort(-w, axis=1)[:, :2]; x2 = np.take_along_axis(w, i2, 1); x2 /= x2.sum(1)[:, None]; x2[:, 0] = np.round(x2[:, 0]*255)/255; x2[:, 1] = 1-x2[:, 0]
    A = lambda: (D[i2]*x2[:, :, None, None]).sum(1); x2[np.linalg.det(A()) < .55] = [1, 0]; R = A(); n0 = np.einsum('nba,nb->na', R, n); return [np.einsum('nab,nb->na', np.linalg.inv(R), v-(t[i2]*x2[:, :, None]).sum(1)), n0/np.maximum(np.linalg.norm(n0, axis=1), 1e-9)[:, None], uv, i2, x2[:, 0], fl, tt]

def brows(P, root, im, col, k):
    """eyebrows and lashes painted into the skin picture"""
    S = im.shape[0]; m = P.m; t = np.concatenate([m.bq[:, [0, 1, 2]], m.bq[:, [0, 2, 3]]]); tu = np.concatenate([m.bquv[:, [0, 1, 2]], m.bquv[:, [0, 2, 3]]]); f = (P.v[t][:, :, 1].min(1) > P.J['head'][1]) & (P.v[t][:, :, 2].min(1) > P.J['head'][2]+.03); t, tu = t[f], tu[f]; r = np.random.default_rng(1); a = P.v[t]; ar = np.linalg.norm(np.cross(a[:, 1]-a[:, 0], a[:, 2]-a[:, 0]), axis=1); i = r.choice(len(t), 60000, p=ar/ar.sum()); u = r.random((60000, 2)); s = u.sum(1) > 1; u[s] = 1-u[s]; b = np.stack([1-u.sum(1), u[:, 0], u[:, 1]], 1)[:, :, None]
    pt, uv = (a[i]*b).sum(1), (m.base.uv[tu[i]]*b).sum(1); tree = cKDTree(pt); hit = np.zeros((S, S), np.float32); out = im.copy()
    for rel, g in (('eyebrows/eyebrow004', 1.0), ('eyelashes/eyelashes01', .35)):
        p = P.wear(rel); fn = [x for x in os.listdir(f'{root}/{rel}') if x.endswith('.png')][0]; A = np.asarray(Image.open(f'{root}/{rel}/{fn}').convert('RGBA'))[..., 3]/255; h, w = A.shape; q = p.v[p.t]; j = r.choice(len(q), 40000); u = r.random((40000, 2)); s = u.sum(1) > 1; u[s] = 1-u[s]; b = np.stack([1-u.sum(1), u[:, 0], u[:, 1]], 1)[:, :, None]; x = (q[j]*b).sum(1); xuv = (p.uv[p.t[j]]*b).sum(1); al = A[np.clip(((1-xuv[:, 1])*h).astype(int), 0, h-1), np.clip((xuv[:, 0]*w).astype(int), 0, w-1)]; d, n = tree.query(x[al > .3]); n = n[d < .012]; np.add.at(hit, (np.clip(((1-uv[n, 1])*S).astype(int), 0, S-1), np.clip((uv[n, 0]*S).astype(int), 0, S-1)), g)
    z = np.clip(gaussian_filter(hit, 1.1)*.42, 0, 1)*k; return out*(1-z[..., None])+col*z[..., None]


LIMBS = [[i for i, n in enumerate(DEF) if n.endswith(e) == bool(e) and (not e or n.startswith(a)) and (e or not n.endswith(('.L', '.R')))] for e, a in (('', ()), ('.L', ('clav', 'shoulder', 'upperarm', 'lowerarm', 'wrist', 'finger')), ('.R', ('clav', 'shoulder', 'upperarm', 'lowerarm', 'wrist', 'finger')), ('.L', ('upperleg', 'lowerleg', 'foot', 'toe')), ('.R', ('upperleg', 'lowerleg', 'foot', 'toe')))]          # trunk, arms, legs
def look_up(im, uv):
    """bilinear; im (h,w,c), v up"""
    from scipy.ndimage import map_coordinates
    h, w = im.shape[:2]; q = [(1-uv[:, 1])*h-.5, uv[:, 0]*w-.5]; return np.stack([map_coordinates(im[..., c], q, order=1, mode='nearest') for c in range(im.shape[2])], 1)

def head_skin(P, root, w):
    """the skin picture of this person with eyebrows, shaved hair and beard"""
    S = 1024; col = lambda h: skin.lin(skin.hexc(h)); im = skin.neutral(root, w['sk'], S)*(col(w['tone'])/skin.REF); im = brows(P, root, im, col(w['hcol']), .8 if w['sex'] == 'male' else .6); im = np.asarray(im, float).copy(); b = w['beard']; cut = w['hair'] == 'cut'
    if cut or max(b): M = skin.single_hairs(skin.make_masks(root, dict(side=b[0], must=max(b[0], b[1]), chin=max(b[0], b[1])), size=S*2)[0], S*2); M = M[:M.shape[0]//2*2, :M.shape[1]//2*2]; M = M.reshape(M.shape[0]//2, 2, M.shape[1]//2, 2, 3).mean((1, 3)); m = np.clip(M[..., 0]+gaussian_filter(M[..., 1], .8)*b[2]*.5, 0, 1); m = np.maximum(m, np.clip(M[..., 2]*1.15, 0, 1) if cut else 0)*.93; x0, y0 = int(round(skin.HEAD_BOX[0]*S)), int(round(skin.HEAD_BOX[1]*S)); r = im[y0:y0+m.shape[0], x0:x0+m.shape[1]]; r[:] = r*(1-m[:r.shape[0], :r.shape[1], None])+col(w['hcol'])*m[:r.shape[0], :r.shape[1], None]
    return im

def cap_of(P, f, turn):
    """a baseball cap; turn -1: the peak points backwards"""
    J, k = P.J, P.H/1.74; e = P.wear('eyes/low-poly').v; ey, ez = e[:, 1].mean(), e[:, 2].max(); from_y = ey+.040*k; X, Y, Z = f.grid(); s = gaussian_filter(f.sdf.f, .010/f.h); s = np.maximum(s, f.sdf.f-.006); c = J['head'][2]
    F = np.where(Y < J['head'][1]-.02, 1, s-.011*k); v, t = wardrobe.iso(F, f.lo, f.h); lim = from_y+(v[:, 2]-ez)*.16*(turn if turn > 0 else -.35); v, t = cloth.clip(v, t, np.where(np.abs(v[:, 0]) < .12, v[:, 1]-lim, -1)); v, t = cloth.largest(v, t); v, t = cloth.remesh(v, t, .011); v = cloth.smooth(v, t, 4, .5, keep=True)
    # the peak: a curved plate that leaves the front of the cap
    sg = 1 if turn > 0 else -1; rim = v[(v[:, 2]-c)*sg > .02]; rim = rim[rim[:, 1] < from_y+(.03 if sg > 0 else .05)]; zf = (rim[:, 2]*sg).max(); a = np.linspace(-1, 1, 15); r = np.linspace(0, 1, 6); A, R = np.meshgrid(a, r, indexing='ij'); half = .078*k; x = A*half*(1-.10*R); back = .055*k*(1-np.sqrt(np.clip(1-(A*.97)**2, 0, 1))); z = zf-.004-back+R*(.072*k*np.sqrt(np.clip(1-(A*.97)**2, 0, 1))+.004); y = np.interp(sg, [-1, 1], [from_y+.012, from_y])+.004-.020*k*A**2-.010*R; g = np.arange(15*6).reshape(15, 6); q = np.stack([g[:-1, :-1], g[1:, :-1], g[1:, 1:], g[:-1, 1:]], -1).reshape(-1, 4)
    pv = np.stack([x*sg, y, z*sg], -1).reshape(-1, 3); pt = cloth.tri(q); n = cloth.vnormals(pv, pt); pt = pt if n[:, 1].mean() > 0 else pt[:, ::-1]; low = pv-[0, .004, 0]; V = np.concatenate([v, pv, low]); T = np.concatenate([t, pt+len(v), pt[:, ::-1]+len(v)+len(pv)]); w = np.zeros((len(V), 66)); w[:, DI['head']] = 1
    p = Part('cap', V, cloth.vnormals(V, T), np.zeros((len(V), 2)), w, T); lab = np.zeros(len(V)); lab[len(v):] = 1; p.tag['peak'] = lab; p.tag['v0'] = V; p.tag['front'] = zf*sg; return p

def islands(b, u, anchor):
    """the patches of the corners `u` without a connection to an anchor: bare skin that belongs to no arm, leg or head is a mistake in a fold"""
    _, k = np.unique(np.round(b.v, 5), axis=0, return_inverse=True); k = k.ravel(); t = k[b.t]; U = np.zeros(k.max()+1, bool); U[k] = u; e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); e = e[U[e].all(1)]
    c = connected_components(coo_matrix((np.ones(len(e)), e.T), shape=(len(U),)*2), directed=False)[1]; good = np.zeros(len(U), bool); good[c[k[anchor & u]]] = True; return u & ~good[c[k]]
def person(root, i, C):
    w = WHO[i]; g = w['sex']; m = load(root); T = m.macro(gender=g, age=w['age'], muscle=w['muscle'], weight=w['weight'], height=w['height'], proportions=.7 if w['near'] else .6, race=w['race']); r = np.random.default_rng(100+w.get('of', i))
    for n in ('head/head-oval', 'head/head-round', 'head/head-square', 'nose/nose-hump-incr', 'nose/nose-width2-incr', 'chin/chin-width-incr', 'chin/chin-prominent-incr', 'mouth/mouth-scale-horiz-incr'):
        if m.has(n): T[n] = T.get(n, 0)+max(0, r.normal(.12, .22))
    P = Person(root, T, H0, 'clothes/'+w['shoes']); f = wardrobe.Fit(P); clip = next(c for c in C if c[0] == w['pose']); q0, h0 = clip[2][len(clip[2])//2], clip[3][len(clip[2])//2]; seated = clip[1] < 2 or w['pose'] == 'photo'
    # ---- the pose they are dressed in, on their own bones and on the common skeleton
    J = P.N(P.rig.rest)[[DI[CREP[x]] for x in CTRL]]; mid = (J[14]+J[18])/2; pos = np.zeros((22, 3)); R = Rot.from_quat(q0); pos[0] = h0*mid[1]+R[0].apply(J[0]-mid)
    for j in range(1, 22): pos[j] = pos[CPAR[j]]+R[CPAR[j]].apply(J[j]-J[CPAR[j]])
    Q, O = pose66(P, q0, pos); cp = fk(q0[None], h0[None])[0]*REST_HL
    def sit(v, n, ww): a, b = skin66(P, v, ww, Q, O, n); return a+ww@WC@(cp-pos), b
    bw = P.bw; zone_of = lambda w, *a: w[:, [k for k, n in enumerate(DEF) if n.startswith(a)]].sum(1); zone = lambda *a: zone_of(bw, *a); sb = sit(P.bv, cloth.vnormals(P.bv, P.bt), bw)[0]; arms = zone('lowerarm', 'wrist', 'finger', 'upperarm') > .5; hands = zone('wrist', 'finger') > .4
    low = sb[(np.abs(sb[:, 0]) < .22) & (np.abs(sb[:, 2]) < .20) & (sb[:, 1] > .28)]; seat = min(.405, low[:, 1].min()-.012) if len(low) else .405; chair = [wardrobe.Box([-.25, .28, -.26], [.25, seat, .22]), wardrobe.Box([-.26, .40, -.36], [.26, .88, -.30], -.12)] if seated else []; parts, G = {}, []; body = P.body(); sh = P.wear(P.shoes); eyes = P.wear('eyes/low-poly')
    if w['upper'][0] != 'suit':
        kind, o = w['lower']; cut = dict(jeans=dict() if g == 'male' else dict(end=1.89, hemr=.056, ease=(.006, .012, .010)), chino=dict(hemr=.072), track=dict(ease=(.006, .018, .022), hemr=.066), tight=dict(ease=(.004, .004, .004), hemr=.030), shorts=dict(end=.93, ease=(.006, .024, .036), hemr=.120))[kind]; v, t = wardrobe.bottom(f, **dict(cut, **o.get('cut', {}))); ww = smooth_weights(P.skin_transfer(v, k=8, allow=~arms), t, 6)
        L = wardrobe.Garment('low', f, v, t, ww, kind, **o); s0 = sit(v, L.n0, ww)[0]; S = wardrobe.around([(sb, P.bt[~arms[P.bt].any(1)]), (sit(sh.v, sh.n, sh.w)[0], sh.t)], chair, only=(np.array([-.45, -.02, -.45]), np.array([.45, 1.2 if not seated else 1.0, .80]))); L.v = wardrobe.settle(s0, t, v, S, pin=L.a['waist'] < .028, eps=.004 if kind == 'tight' else .0055, g=7, seed=i)
        kind, o = w['upper']; v, t = wardrobe.top(f, **o.get('cut', {})); hw = P.skin_transfer(v, k=8)[:, [DI['neck03'], DI['head']]].sum(1); v, t = cloth.clip(v, t, .45-hw) if (hw > .45).any() and not o.get('cut', {}).get('hood') else (v, t); v, t = cloth.largest(v, t); ww = smooth_weights(P.skin_transfer(v, k=8), t, 6); U = wardrobe.Garment('top', f, v, t, ww, kind, **o); s0 = sit(v, U.n0, ww)[0]; c = P.J['neck01']; hood = o.get('cut', {}).get('hood') and True; stand = o.get('cut', {}).get('stand', 0)
        pin = U.a['neck'] < .012+stand*.8; pin |= bool(hood) & (np.linalg.norm((v-c-np.array([0, .012, -.058]))/[.13, .06, .075], axis=1) < 1); S = wardrobe.around([(sb, P.bt[~hands[P.bt].any(1)]), (L.v, L.t)], chair, only=(sb[~hands].min(0)*[1, 0, 1]-.08+[0, .30 if seated else .75, 0], sb.max(0)+.08)); U.v = wardrobe.settle(s0, t, v, S, pin=pin, seed=i, g=6, eps=np.where(v[:, 1] < P.J['spine05'][1]+.09, .011, .0055)); L.tuck(U); G = [L, U]; parts['low'], parts['top'] = L, U
    else:
        s = P.wear('clothes/male_elegantsuit01', .002); parts['top'] = s
    # ---- skin, hair, cap: the way they sit
    im = head_skin(P, root, w); hh = None; P.im = im
    def posed(p): p.v0 = p.v; p.v, p.n = sit(p.v, p.n, p.w); return p
    gone = np.zeros(len(P.v), bool); gone[sh.tag['delete']] = True
    if not G: gone[s.tag['delete']] = True
    keep = ~gone[body.tag['src']][body.t].any(1); body = body.sub(keep); rest = Part('rest', body.v, body.n, body.uv, body.w, body.t); body = posed(body)
    cloths = [(x.v, x.t) for x in G] if G else [(posed(s).v, s.t)]; cv = np.concatenate([c[0] for c in cloths]); ct = np.concatenate([c[1]+o for c, o in zip(cloths, np.cumsum([0]+[len(c[0]) for c in cloths])[:-1])]); cov, deep = covered(body, (cv, ct))
    if G:          # in the folds of a bent body skin and cloth cross each other: what is dressed shows best on somebody who stands with his arms out. Three centimetres of skin stay inside every opening
        c0 = covered(rest, (np.concatenate([x.v0 for x in G]), ct))[0]; c0 |= islands(rest, ~c0, zone_of(rest.w, 'wrist', 'finger', 'head', 'neck02', 'neck03', 'lowerleg', 'foot', 'toe') > .5); cov |= c0; deep |= (c0 & (cKDTree(rest.v[~c0]).query(rest.v)[0] > .028))[rest.t].all(1)
    full = Part('body', body.v, body.n, body.uv, body.w, body.t); body.v = body.v-body.n*wardrobe.sink(body, cov, zone_of(body.w, 'lowerarm', 'wrist', 'finger') > .5); body = body.sub(~deep)
    top = body.w[:, [DI[x] for x in ('neck01', 'neck02', 'neck03', 'head')]].sum(1) > .35; top |= (np.abs(body.v0[:, 0]) < .105) & (body.v0[:, 1] > P.J['neck01'][1]-.075); ih = top[body.t].all(1);          # the seam between head and body lies under the collar
    parts['head'], parts['limb'] = body.sub(ih), body.sub(~ih); sh = posed(sh); cov, deep = covered(sh, (cv, ct), .06); sh.v = sh.v-sh.n*np.where(cov, .012, 0)[:, None]; parts['shoes'] = sh.sub(~deep); parts['eyes'] = posed(eyes)
    if w['hair'] != 'cut': card = P.wear('hair/'+w['hair']); hh = hull(P, card, root, w['hair']); posed(card); parts['hair'] = posed(hh)
    if w['cap']: parts['cap'] = posed(cap_of(P, f, w['cap']))
    # ---- colours
    col = lambda h: skin.lin(skin.hexc(h)); one = lambda c, k=1.0: (c, np.full(len(c), k)); fn, at = {}, {}
    for n in ('head', 'limb'):
        if len(parts[n].t): at[n] = parts[n].uv; fn[n] = lambda a, p, n: one(look_up(im, a))
    tex = lambda d, n: skin.lin(np.asarray(Image.open(f'{root}/{d}/{n}').convert('RGB').resize((512, 512), Image.LANCZOS)).astype(np.float32)/255); pic = lambda d: [x for x in os.listdir(f'{root}/{d}') if x.endswith('_diffuse.png')][0]
    st = tex(P.shoes, pic(P.shoes)); 
    if w['shoe']: l = (st*[.2126, .7152, .0722]).sum(2); l = gaussian_filter(l/np.median(l[l > .01]), 3); st = np.repeat(np.clip(.62+.16*(l-1), .30, .80)[..., None], 3, 2)*w['shoe']
    at['shoes'] = parts['shoes'].uv; fn['shoes'] = lambda a, p, n: one(look_up(st, a), 0); et = tex('eyes/materials', 'brown_eye.png'); at['eyes'] = parts['eyes'].uv; fn['eyes'] = lambda a, p, n: one(look_up(et, a)*.8, 0)
    for x in G: at[x.name] = x.attr(); fn[x.name] = (lambda x: lambda a, p, n: x.paint(a))(x)
    if not G: ct_ = tex('clothes/male_elegantsuit01', pic('clothes/male_elegantsuit01')); at['top'] = s.uv; fn['top'] = lambda a, p, n: one(look_up(ct_, a)*1.5+.004, 0)
    if hh is not None:
        import trimesh; from trimesh.ray.ray_pyembree import RayMeshIntersector
        A = np.asarray(Image.open(f"{root}/hair/{w['hair']}/{pic('hair/'+w['hair'])}").convert('RGBA').resize((1024, 1024), Image.LANCZOS)).astype(np.float32)/255; lum = skin.lin(A[..., :3]).mean(2); lum = lum/np.median(lum[A[..., 3] > .5]); I = RayMeshIntersector(trimesh.Trimesh(card.v, card.t, process=False)); hc = col(w['hcol'])
        def strands(a, p, n):
            """look straight down into the locks: every layer covers part of what lies below and is darker the deeper it lies"""
            o = p+n*.03; c = np.zeros(len(p)); left = np.ones(len(p)); loc, ir, it = I.intersects_location(o, -n, multiple_hits=True); d = np.linalg.norm(loc-o[ir], axis=1); q, b = closest(loc, *[card.v[card.t[it, k]] for k in range(3)]); uv = (card.uv[card.t[it]]*b[:, :, None]).sum(1) % 1; al = look_up(A[..., 3:], uv)[:, 0]; lu = look_up(lum[..., None], uv)[:, 0]; order = np.lexsort((d, ir)); rank = np.arange(len(order))-np.searchsorted(ir[order], ir[order], 'left')
            for k in range(7): e = order[rank == k]; j = ir[e]; dep = np.exp(-np.clip(d[e]-.03, 0, 1)/.016); c[j] += left[j]*al[e]*lu[e]*(.35+.65*dep); left[j] *= 1-al[e]
            c = (c+left*.22)*(1+.10*wardrobe.noise(p, .012, 3)); return one(hc[None]*np.clip(c, .12, 2.6)[:, None]*1.15)
        at['hair'] = parts['hair'].uv; fn['hair'] = strands
    if w['cap']:
        k = parts['cap']; at['cap'] = np.concatenate([k.tag['v0'], k.tag['peak'][:, None]], 1); mk = k.tag['front']; ytop = k.tag['v0'][:, 1].max(); y0 = k.tag['v0'][:, 1].min()
        def cloth_cap(a, p, n):
            x, y, z, pk = a.T; b = .60*(1+.03*wardrobe.noise(a[:, :3], .02, 2)); an = np.arctan2(x, z-P.J['head'][2]); b = b*(1-.25*sum(np.exp(-(((an-q+np.pi) % (2*np.pi)-np.pi)/.035)**2) for q in np.arange(6)*np.pi/3+np.pi/6)*(pk < .5)); b = b*(1-.12*(pk > .5)); logo = np.exp(-((x/.022)**4+((y-(y0*.42+ytop*.58)+.012)/.016)**4))*(z*np.sign(mk) > 0)*(pk < .5)*(np.sign(mk) > 0); c = np.repeat(b[:, None], 3, 1)*(1-logo[:, None])+.8*logo[:, None]; return c, 1-logo
        fn['cap'] = cloth_cap
    names = [n for n in ('head', 'limb', 'top', 'low', 'shoes', 'hair', 'eyes', 'cap') if n in parts and len(parts[n].t)]; H = {n: parts[n] for n in names}
    for x in G: x.n = cloth.vnormals(x.v, x.t)
    solid = [(H[n].v, H[n].t) for n in names]+([(np.array([[-.24, .40, -.22], [.24, .40, -.22], [.24, .40, .24], [-.24, .40, .24], [-.26, .40, -.23], [.26, .40, -.23], [.26, .86, -.30], [-.26, .86, -.30]]), np.array([[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7]]))] if seated else [])
    # ---- light meshes, one picture
    def nor(p, v2, t2):
        """normals and weights for a lighter mesh of the same part. Folded hands, a hand on a knee, a cuff in the lap: what touches here may belong to different limbs.
        So every corner has to agree with its neighbours in the mesh about the place it would have on a person who stands with the arms stretched out"""
        _, one, back = np.unique(np.round(v2, 5), axis=0, return_index=True, return_inverse=True); back = back.ravel(); v2, t2 = v2[one], back[t2]; side = np.stack([p.w[:, l].sum(1) for l in LIMBS], 1).argmax(1); near = [(np.where(side == l)[0], min(10, (side == l).sum())) for l in range(5)]; near = [(i, *cKDTree(p.v[i]).query(v2, k=[*range(1, k+1)])) for i, k in near if k]; d = np.concatenate([q[1] for q in near], 1); j = np.concatenate([q[0][q[2]] for q in near], 1); n2 = cloth.vnormals(v2, t2); e = np.arange(len(v2)); c0 = d+.03*((p.n[j]*n2[:, None]).sum(2) < .25); r = p.v0[j]; R = r[e, c0.argmin(1)]
        E = np.unique(np.sort(np.concatenate([t2[:, [0, 1]], t2[:, [1, 2]], t2[:, [2, 0]]]), 1), axis=0); E = np.concatenate([E, E[:, ::-1]]); L = np.linalg.norm(v2[E[:, 0]]-v2[E[:, 1]], axis=1)
        for _ in range(60):          # a small patch that disagrees with the surface around it is taken over from its edge inwards
            fits = np.linalg.norm(R[E[:, 0]]-R[E[:, 1]], axis=1) < .035+1.6*L; c = connected_components(coo_matrix((np.ones(fits.sum()), (E[fits, 0], E[fits, 1])), shape=(len(v2),)*2), directed=False)[1]; size = np.bincount(c); b = E[~fits]; b = b[size[c[b[:, 0]]] < size[c[b[:, 1]]]]
            if not len(b): break
            b = b[np.argsort(-size[c[b[:, 1]]], kind='stable')]; u, i = np.unique(b[:, 0], return_index=True); goal = R[b[i, 1]]; R1 = r[u, (c0[u]+.6*np.linalg.norm(r[u]-goal[:, None], axis=2)).argmin(1)]
            if (R1 == R[u]).all(): break
            R[u] = R1
        ok = np.linalg.norm(r-R[:, None], axis=2) < .05; o2 = ok & ((p.n[j]*n2[:, None]).sum(2) > .1); ok = np.where(o2.any(1)[:, None], o2, ok); q = ok/np.maximum(d, 1e-4); q *= q >= np.sort(q, axis=1)[:, [-4]]; q /= q.sum(1)[:, None]; n = (p.n[j]*q[:, :, None]).sum(1)
        return (n/np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None])[back], (p.w[j]*q[:, :, None]).sum(1)[back]
    area = lambda p: np.linalg.norm(np.cross(p.v[p.t[:, 1]]-p.v[p.t[:, 0]], p.v[p.t[:, 2]]-p.v[p.t[:, 0]]), axis=1).sum()/2
    def share(n, lv): return max(LOD[lv][n]+(LOD[lv]['low'] if n == 'top' and not G else 0), [1150, 95][lv]*area(H[n]) if n == 'limb' else 0)          # bare arms and legs need more than two hands, a suit is top and bottom in one
    k = NEAR if w['near'] else 1; low = {n: ((H[n].v, H[n].t) if n == 'eyes' else plain(H[n].v, H[n].t, share(n, 0)*k)) for n in names}; dens = dict(head=2.1, limb=1.25, top=1.0, low=.85, shoes=.8, hair=1.0, eyes=2.4, cap=1.3); U, used = bake.unwrap([(low[n][0], low[n][1], dens[n]) for n in names], CELL); L0, B = [], []
    for n, (ix, t, uv) in zip(names, U): v = low[n][0][ix]; nn, ww = nor(H[n], v, t); L0.append([v, nn, uv, t, ww]); B.append((v, nn, uv, t))
    A, tin = bake.bake(B, [(H[n].v, H[n].n, H[n].t, at[n], fn[n]) for n in names], bake.Rays(solid), CELL, dark=.06 if seated else .34)          # raised arms open the folds of an armpit: they must not be black
    # ---- into the common pose
    M1 = Rot.from_quat(q0).as_matrix(); M0 = Rot.from_quat(BIND[0]).as_matrix(); p0 = fk(BIND[0][None], BIND[1][None])[0]*REST_HL
    def common(v, n, w2):
        i2 = np.argsort(-w2, axis=1)[:, :2]; x2 = np.take_along_axis(w2, i2, 1); x2 /= x2.sum(1)[:, None]; x2[:, 0] = np.round(x2[:, 0]*255)/255; x2[:, 1] = 1-x2[:, 0]; D = np.einsum('jab,jcb->jac', M1, M0); t = cp-np.einsum('jab,jb->ja', D, p0); A_ = (D[i2]*x2[:, :, None, None]).sum(1); flat = np.linalg.det(A_) < .55; x2[flat] = [1, 0]; A_ = (D[i2]*x2[:, :, None, None]).sum(1); b = (t[i2]*x2[:, :, None]).sum(1); I_ = np.linalg.inv(A_); v0 = np.einsum('nab,nb->na', I_, v-b); n0 = np.einsum('nba,nb->na', A_, n); return v0, n0/np.maximum(np.linalg.norm(n0, axis=1), 1e-9)[:, None], i2, x2[:, 0]
    flag = dict(top=1, low=2, hair=3, head=4, limb=4, cap=1); lods = []; soft = np.stack([gaussian_filter(A[..., c], 3) for c in range(3)]+[gaussian_filter(tin, 3)], 2)
    for lv in (0, 2):
        V, N, X, I2, X2, FL, TT = [], [], [], [], [], [], []; o = 0
        for n, (v, nn, uv, t, ww) in zip(names, L0):
            if lv:
                if not LOD[1][n]: continue
                v2, t2 = plain(v, t, share(n, 1)); _, j = cKDTree(v).query(v2, k=6); uv2 = None; n2, w2 = nor(H[n], v2, t2)
            else: v2, t2, uv2, n2, w2 = v, t, uv, nn, ww
            if lv < 2: X.append(np.stack([(i % GRID+uv2[:, 0])/GRID, (i//GRID+1-uv2[:, 1])/ROWS], 1))
            else: y, x = np.clip((1-uv[:, 1])*CELL, 0, CELL-1).astype(int), np.clip(uv[:, 0]*CELL, 0, CELL-1).astype(int); X.append(soft[y, x][j].mean(1))
            v3, n3, i2, x2 = common(v2, n2, w2@WC); V.append(v3); N.append(n3); I2.append(i2); X2.append(x2); FL.append(np.full(len(v2), flag.get(n, 0))); TT.append(t2+o); o += len(v2)
        lods.append([np.concatenate(a) for a in (V, N, X, I2, X2, FL, TT)])
    lods.insert(1, lighter(lods[0], q0, h0))
    print(i, w['upper'][0], w['lower'][0], w['pose'], 'filled %.2f' % used, [(len(l[0]), len(l[-1])) for l in lods], flush=True); return A, tin, lods

def setup(root, src):
    """the common skeleton, the clips and the pose everything is stored in"""
    global REST, REST_HL, BIND
    _src[:] = src.split(':'); m = load(root); P0 = Person(root, m.macro(gender='male', muscle=.55, weight=.5, height=.5, proportions=.6, race=(1/3, 1/3, 1/3)), H0, 'clothes/shoes01'); J = P0.N(P0.rig.rest)[[DI[CREP[x]] for x in CTRL]]; REST_HL = (J[14, 1]+J[18, 1])/2; REST = J/REST_HL
    C = clips(); BIND = (C[3][2][0], C[3][3][0]); return C, J

def bent(L, C, own):
    """how much a person tears in every clip: edges that get twice as long and more than 6 cm longer than in the clip it was made for"""
    V, N, X, I2, X2, FL, T = L; W = np.stack([X2, 1-X2], 1); e = np.unique(np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1), axis=0); M0 = Rot.from_quat(BIND[0]).as_matrix(); p0 = fk(BIND[0][None], BIND[1][None])[0]*REST_HL; out = {}
    def edge(q, h): D = np.einsum('jab,jcb->jac', Rot.from_quat(q).as_matrix(), M0); t = fk(q[None], h[None])[0]*REST_HL-np.einsum('jab,jb->ja', D, p0); v = np.einsum('nab,nb->na', (D[I2]*W[:, :, None, None]).sum(1), V)+(t[I2]*W[:, :, None]).sum(1); return np.linalg.norm(v[e[:, 0]]-v[e[:, 1]], axis=1)
    c = next(c for c in C if c[0] == own); l0 = edge(c[2][len(c[2])//2], c[3][len(c[2])//2])
    for n, k, q, h in C: g = np.max([edge(q[f], h[f]) for f in np.linspace(0, len(q)-1, 5).astype(int)], 0); b = (g > l0+.06) & (g > 2*l0); out[n] = (int(b.sum()), float((g-l0).max()))
    return out

if __name__ == '__main__':
    import pickle
    root, src, dst = sys.argv[1:4]; C, J = setup(root, src); only = [int(x) for x in sys.argv[4].split(',')] if len(sys.argv) > 4 else None; tmp = dst+'/crowd_parts'; os.makedirs(tmp, exist_ok=True)
    if only is not None:         # some of them only: python crowd.py ... 0,1,2 (several at once), then the last call without numbers puts everything together
        for i in only: pickle.dump(person(root, i, C), open(f'{tmp}/{i}.pkl', 'wb'))
        sys.exit()
    atlas = np.zeros((CELL*ROWS, CELL*GRID, 4), np.float32); atlas[..., 3] = 1; K = Pack(fps=FPS, rest=J.round(5).tolist(), par=CPAR, hl=float(REST_HL), people=[], clips=[[n, k, 0, len(q)] for n, k, q, h in C], uv=1); at = 0
    for c in K.h['meta']['clips']: c[2] = at; at += c[3]
    P1 = fk(BIND[0][None], BIND[1][None])[0]*REST_HL; K.add('bq', np.round(BIND[0]*30000).astype(np.int16), 'i2'); K.add('bp', P1, 'f4'); q = np.concatenate([c[2] for c in C]); h = np.concatenate([c[3] for c in C])
    dl = lambda x: np.diff(x.reshape(len(x), -1), axis=0, prepend=np.zeros((1, x[0].size), x.dtype)).T.copy(); K.add('q', dl(np.round(q*5000).astype(np.int16)), 'i2'); K.add('hip', dl(np.round(h*8000).astype(np.int16)), 'i2')
    for i in range(len(WHO)):
        f = f'{tmp}/{i}.pkl'; A, tin, L = pickle.load(open(f, 'rb')) if os.path.exists(f) else person(root, i, C); x, y = i % GRID*CELL, i//GRID*CELL; k = distance_transform_edt(A.max(2) <= 0, return_distances=False, return_indices=True); A, tin = A[k[0], k[1]], tin[k[0], k[1]]          # no black between the islands
        atlas[y:y+CELL, x:x+CELL, :3] = A; atlas[y:y+CELL, x:x+CELL, 3] = 1-tin*.5; b = bent(L[0], C, WHO[i]['pose']); fit = [n for n, k, q, h in C if k == (0 if i < 20 else 2) and (i > 19 or b[n][0] <= 16 and b[n][1] < .16)]
        K.h['meta']['people'].append([i, *[[len(l[0]), len(l[-1])] for l in L], WHO[i]['sex'], WHO[i]['near'], WHO[i]['pose'], 20+UP.index(i) if i in UP else 0, fit]); print(i, WHO[i]['pose'], 'fits', fit, 'worst clap', max((b[n] for n in ('clap0', 'clap1')), key=lambda x: x[0]), 'up' if i > 19 else '', [b[n] for n in ('stand_clap', 'arms_up', 'fists', 'joy')] if i > 19 else '')
        for k, (V, N, UV, WI, WX, FL, T) in enumerate(L):
            # no finer than anybody can see, corners in the order of their first use, every index as the distance to the next new corner: a third less to load
            u, first = np.unique(T.ravel(), return_index=True); o = u[np.argsort(first)]; inv = np.zeros(len(V), int); inv[o] = np.arange(len(o)); T = inv[T.ravel()]; V, N, UV, WI, WX, FL = (a[o] for a in (V, N, UV, WI, WX, FL)); T = np.maximum.accumulate(np.r_[-1, T[:-1]])+1-T
            V = np.round(V/1.5*4096)/4096*1.5; N = np.round(N*32)/32; UV = np.round(UV*[CELL*GRID*8, CELL*ROWS*8])/[CELL*GRID*8, CELL*ROWS*8] if k < 2 else UV
            n = f'{i}_{k}_'; K.add(n+'p', V, 'i2', 3, 1.5); K.add(n+'n', np.concatenate([N, np.ones((len(N), 1))], 1), 'i1', 4, 1.0); K.add(n+'uv', UV, 'u2', 2, 1.0) if k < 2 else K.add(n+'c', np.concatenate([np.sqrt(np.clip(UV[:, :3], 0, 1)), 1-UV[:, 3:]*.5], 1), 'u1', 4, 1.0); K.add(n+'w', np.stack([WI[:, 0], WI[:, 1], np.round(WX*255), FL], 1), 'u1', 4); K.add(n+'i', T, 'u2', 1)
    out = np.dstack([np.clip(skin.srgb(atlas[..., :3]), 0, 1), atlas[..., 3]]); Image.fromarray((out*255+.5).astype(np.uint8), 'RGBA').save(dst+'/crowd.webp', quality=86, alpha_quality=80, method=6, exact=True); print('frames', at, 'bytes', K.save(dst+'/crowd.json'), os.path.getsize(dst+'/crowd.webp'))
