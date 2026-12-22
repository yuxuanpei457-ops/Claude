"""The people around the court: spectators, substitutes, photographers and the scorer's table.

    python crowd.py <makehuman data folder> <folders with the CMU bvh files, a:b:c> <output folder>
Twelve dressed people (MakeHuman bodies, clothes and hair, CC0) in three levels of detail, one picture for all of them
(crowd.jpg) and a library of captured ways to sit, clap and cheer (CMU). Everybody shares one skeleton of 22 joints, so one
small table of matrices moves the whole arena. The meshes are stored sitting, the pose they are seen in most of the time."""
import os, sys, json
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, binary_dilation
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation as Rot
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mocap, skin, cloth
from motion import slerp, take_of
from people import *
from pack import Pack
FPS = 15
CELL, GRID, ROWS = 512, 4, 3    # one cell of the picture per person
H0 = 1.74                    # height of the common skeleton
# ---------------------------------------------------------------- how they sit, clap and cheer
SIT = [('13_04', 118, 250), ('13_04', 395, 555), ('13_04', 690, 800), ('13_04', 985, 1150), ('13_05', 125, 310), ('13_05', 515, 715), ('13_05', 930, 1090), ('13_06', 175, 350), ('13_06', 885, 1060), ('14_30', 350, 520), ('114_05', 60, 220), ('113_15', 68, 146),
       ('86_15', 420, 600), ('86_15', 720, 880), ('86_15', 1010, 1180)]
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
def cheer(q, hip, n, wave, rate):
    """both arms up in the air"""
    t = np.arange(n)/FPS; q, hip = q[np.arange(n) % len(q)].copy(), hip[np.arange(n) % len(hip)].copy(); hip[:, 1] += .035*np.abs(np.sin(np.pi*rate*t)); P = fk(q, hip); c = P[:, 3]*[1, 0, 1]
    for s in (1, -1):
        a = np.sin(2*np.pi*rate*t+(0 if wave else (0 if s > 0 else 1.1))); W = c+np.stack([s*(.36+.05*a), 1.86+.10*a, .12+.05*np.cos(2*np.pi*rate*t)], 1); arm(q, hip, s, W, np.tile([s*1.0, -.3, .3], (n, 1)), np.stack([s*(.1+.3*a), np.ones(n), .1+0*t], 1), np.tile([-s*.35, 0, 1.0], (n, 1)))
    return q, hip
def clips():
    out = []
    for i, (n, a, b) in enumerate(SIT): out.append(('sit%d' % i, 0, *sitting(n, a, b)))
    s = {o[0]: o for o in out}
    out.append(('clap0', 1, *clap(s['sit3'][2], s['sit3'][3], .87, .34, 2.5, 60))); out.append(('clap1', 1, *clap(s['sit0'][2], s['sit0'][3], .82, .36, 3.0, 60)))
    c = mocap.load(find('137_28'), fps=FPS, cut=4); q, hip = loop(c.q[150:220], c.hip[150:220]*[0, 1, 0], 10)
    out.append(('stand_clap', 2, *clap(q, hip, 1.34, .37, 3.0, 60))); out.append(('arms_up', 2, *cheer(q, hip, 60, True, 1.25))); out.append(('fists', 2, *cheer(q, hip, 60, False, 1.5)))
    c = mocap.load(find('79_69'), fps=FPS, cut=6); q, hip = loop(c.q[4:98], c.hip[4:98]*[.4, 1, .4], 12); out.append(('joy', 2, q, hip))
    # a coach with the hands on the hips
    c = mocap.load(find('137_28'), fps=FPS, cut=4); q, hip = loop(c.q[60:220], c.hip[60:220]*[0, 1, 0], 14); n = len(q); P = fk(q, hip); R = Rot.from_quat(q[:, 0])
    for sd in (1, -1): arm(q, hip, sd, P[:, 0]+R.apply([sd*.185, .05, .03]), R.apply([sd*1.0, .1, -.55]), R.apply([-sd*.55, -.65, .5]), R.apply([-sd*.8, -.2, -.5]))
    out.append(('coach', 3, q, hip)); q, hip = loop(c.q[60:220], c.hip[60:220]*[0, 1, 0], 14); out.append(('stand', 3, q, hip))
    # a photographer on a low stool: the camera at the eye
    q, hip = s['sit5'][2].copy(), s['sit5'][3].copy(); n = len(q); P = fk(q, hip); hd = Rot.from_quat(q[:, 5]).apply([0, 0, 1.]); e = P[:, 5]+Rot.from_quat(q[:, 5]).apply([0, .09, .10])
    arm(q, hip, -1, e+hd*.13+[-.06, -.06, 0], np.tile([-1., -.8, .2], (n, 1)), np.tile([.35, .8, .5], (n, 1)), np.tile([1., 0, .2], (n, 1))); arm(q, hip, 1, e+hd*.27+[.02, -.11, 0], np.tile([.5, -1, .1], (n, 1)), np.tile([-.5, .2, .9], (n, 1)), np.tile([0, 1., 0], (n, 1))); out.append(('photo', 3, q, hip))
    return out

# ---------------------------------------------------------------- who they are
# (gender, age, muscle, weight, race caucasian/african/asian, skin picture, cheek colour, clothes, shoes, hair, hair colour, what of the clothes takes the colour of the instance)
WHO = [
    ('male', .52, .60, .55, (1, 0, 0), 'light1', '#e2b592', 'male_casualsuit01', 'shoes01', 'short01', '#3a2618', 1), ('male', .50, .65, .52, (0, 1, 0), 'dark', '#7d5036', 'male_casualsuit04', 'shoes04', 'afro01', '#110d0b', 1),
    ('male', .54, .52, .50, (0, 0, 1), 'light3', '#dcae86', 'male_casualsuit02', 'shoes01', 'short02', '#14100d', 1), ('male', .70, .50, .68, (1, 0, 0), 'mid1', '#dcaa88', 'male_elegantsuit01', 'shoes02', 'short04', '#7d766e', 0),
    ('male', .56, .55, .72, (.3, .6, .1), 'dark', '#99684a', 'male_casualsuit06', 'shoes04', 'short03', '#15100d', 1), ('male', .48, .55, .42, (.7, 0, .3), 'light1', '#d9a680', 'male_casualsuit05', 'shoes01', 'short03', '#4a2f1b', 1),
    ('female', .50, .50, .48, (1, 0, 0), 'flight1', '#ecc4a4', 'female_casualsuit01', 'shoes03', 'long01', '#5b3a1e', 1), ('female', .48, .52, .50, (0, 1, 0), 'fdark', '#8a5a3e', 'female_casualsuit02', 'shoes03', 'bob02', '#120e0c', 1),
    ('female', .50, .48, .45, (0, 0, 1), 'flight3', '#ecc09a', 'female_sportsuit01', 'shoes04', 'ponytail01', '#130f0d', 1), ('female', .55, .50, .55, (.8, 0, .2), 'flight2', '#e6b896', 'female_elegantsuit01', 'shoes03', 'bob01', '#8a6238', 1),
    ('male', .66, .55, .62, (0, .9, .1), 'dark', '#6b4430', 'male_worksuit01', 'shoes02', 'short04', '#4d4843', 1), ('female', .72, .45, .62, (1, 0, 0), 'fold', '#e2b498', 'female_casualsuit01', 'shoes03', 'bob01', '#b9b2a8', 1),
]
LOD = [dict(head=420, arms=220, belly=60, suit=860, shoes=130, hair=260, eyes=28), dict(head=130, arms=66, belly=24, suit=280, shoes=44, hair=96, eyes=0), dict(head=40, arms=28, belly=8, suit=120, shoes=16, hair=36, eyes=0)]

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

def reduce(v, t, uvw, n):
    """quadric edge collapse that keeps the texture; uvw (m,3,2) per corner -> split vertices, triangles, uv"""
    import pymeshlab as ml, tempfile
    k, inv = np.unique(np.round(v, 5), axis=0, return_inverse=True); inv = inv.ravel(); t2 = inv[t]; ok = (t2[:, 0] != t2[:, 1]) & (t2[:, 1] != t2[:, 2]) & (t2[:, 0] != t2[:, 2]); t2, uvw = t2[ok], uvw[ok]
    with tempfile.TemporaryDirectory() as d:      # the filter wants a mesh with a texture, which only a file can give it
        Image.new('RGB', (8, 8)).save(d+'/t.png'); open(d+'/m.mtl', 'w').write('newmtl a\nmap_Kd t.png\n'); i = np.arange(len(t2)*3).reshape(-1, 3)+1
        with open(d+'/a.obj', 'w') as o: o.write('mtllib m.mtl\n'); np.savetxt(o, k, 'v %.6f %.6f %.6f'); np.savetxt(o, uvw.reshape(-1, 2), 'vt %.6f %.6f'); o.write('usemtl a\n'); np.savetxt(o, np.stack([t2[:, 0]+1, i[:, 0], t2[:, 1]+1, i[:, 1], t2[:, 2]+1, i[:, 2]], 1), 'f %d/%d %d/%d %d/%d')
        ms = ml.MeshSet(verbose=False); ms.load_new_mesh(d+'/a.obj')
        if len(t2) > n: ms.meshing_decimation_quadric_edge_collapse_with_texture(targetfacenum=int(n), qualitythr=.35, extratcoordw=.6, preserveboundary=True, boundaryweight=.6, optimalplacement=True, preservenormal=True)
        m = ms.current_mesh(); V, F, W = m.vertex_matrix(), m.face_matrix(), m.wedge_tex_coord_matrix().reshape(-1, 3, 2)
    key = np.concatenate([F.reshape(-1, 1).astype(np.float64), np.round(W.reshape(-1, 2), 4)], 1); _, ix, iv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    return V[F.ravel()[ix]], iv.reshape(-1, 3), W.reshape(-1, 2)[ix]

def plain(v, t, n):
    """quadric edge collapse of the bare shape"""
    import pymeshlab as ml
    k, inv = np.unique(np.round(v, 4), axis=0, return_inverse=True); inv = inv.ravel(); t = inv[t]; t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]; ms = ml.MeshSet(verbose=False); ms.add_mesh(ml.Mesh(vertex_matrix=k, face_matrix=t))
    ms.meshing_decimation_quadric_edge_collapse(targetfacenum=int(n), qualitythr=.3, preserveboundary=False, optimalplacement=True, preservenormal=True, autoclean=True); m = ms.current_mesh(); return m.vertex_matrix(), m.face_matrix()

def fill(im, bad, s=9):
    """replace the flagged pixels by their surroundings"""
    w = (~bad).astype(np.float32); a = im*w[..., None]; o = im.copy(); left = bad.copy()
    for k in (s, s*3, s*9, s*27):
        g = gaussian_filter(w, k); c = np.stack([gaussian_filter(a[..., i], k) for i in range(3)], 2)/np.maximum(g, 1e-4)[..., None]; m = left & (g > .04); o[m] = c[m]; left &= ~m
    return o

TORSO = ('root', 'spine05', 'spine04', 'spine03', 'spine02')
def covered(body, suit, far=.05):
    """corners of the body that lie under the clothes, and the triangles that are well inside such an area"""
    import trimesh
    m = trimesh.Trimesh(suit.v, suit.t, process=False); c = m.ray.intersects_any(body.v-body.n*.004, body.n) & (cKDTree(suit.v).query(body.v)[0] < far)
    _, inv = np.unique(np.round(body.v, 5), axis=0, return_inverse=True); inv = inv.ravel(); t = inv[body.t]; deep = np.ones(inv.max()+1, bool); np.logical_and.at(deep, inv, c)
    for _ in range(2):      # two rings stay along every edge
        ok = deep[t].all(1); deep[:] = True
        for k in range(3): np.logical_and.at(deep, t[:, k], ok)
    return c, deep[t].all(1)
def midriff(P, p): return (p.v[:, 1] < P.J['spine02'][1]) & (np.abs(p.v[:, 0]) < .20) & (p.w[:, [DI[x] for x in TORSO]].sum(1) > .5)

def person(root, i, Q0):
    g, age, mu, we, race, sk, tone, suit, shoes, hr, hcol, tint = WHO[i]; m = load(root); T = m.macro(gender=g, age=age, muscle=mu, weight=we, height=.5 if g == 'male' else .62, proportions=.6, race=race); r = np.random.default_rng(100+i)
    for n in ('head/head-oval', 'head/head-round', 'head/head-square', 'nose/nose-hump-incr', 'nose/nose-width2-incr', 'chin/chin-width-incr', 'chin/chin-prominent-incr', 'mouth/mouth-scale-horiz-incr'):
        if m.has(n): T[n] = T.get(n, 0)+max(0, r.normal(.12, .22))
    P = Person(root, T, H0, 'clothes/'+shoes); s = P.wear('clothes/'+suit, .001); sh = P.wear(P.shoes); hid = np.zeros(len(P.v), bool); hid[s.tag['delete']] = True; hid[sh.tag['delete']] = True; h = P.wear('hair/'+hr); hh = hull(P, h, root, hr); body = P.body(np.nonzero(hid)[0]); eyes = P.wear('eyes/low-poly')
    # skin that nobody sees goes, the rest of the covered skin moves in a little: no holes in the clothes after the reduction
    cov, deep = covered(body, s); body.v = body.v-body.n*np.where(cov, .010, np.where(midriff(P, body), -.004, 0))[:, None]; body = body.sub(~deep)
    # ---- the picture: head | clothes / shoes, hair, eyes, skin of the hands
    A = np.zeros((CELL, CELL, 3), np.float32); boxes = {}
    im = skin.neutral(root, sk, 1024)*(skin.lin(skin.hexc(tone))/skin.REF); im = brows(P, root, im, skin.lin(skin.hexc(hcol)), .75 if g == 'male' else .55); im = scalp(P, im, hh, skin.lin(skin.hexc(hcol))*.6); u0, v0, u1, v1 = skin.HEAD_BOX; hd = im[int(v0*1024):int(v1*1024), int(u0*1024):int(u1*1024)]; W, HH = 180, 340; A[:HH, :W] = shrink(hd, W, HH); boxes['head'] = (0, 0, W, HH, u0, v0, u1, v1)
    A[HH:HH+20, :40] = skin.lin(skin.hexc(tone))*.92; boxes['arms'] = (4, HH+4, 32, 12); A[HH:HH+20, 44:84] = .60; boxes['belly'] = (48, HH+4, 32, 12)
    f = [x for x in os.listdir(f'{root}/clothes/{suit}') if x.endswith('_diffuse.png')][0]; c = skin.lin(np.asarray(Image.open(f'{root}/clothes/{suit}/{f}').convert('RGB').resize((1024, 1024), Image.LANCZOS)).astype(np.float32)/255).astype(np.float32); ao = f'{root}/clothes/{suit}/{f.replace("_diffuse", "_ao")}'
    comp, top = split_suit(s, P, hid_y=P.J['spine05'][1]); mask = np.zeros((1024, 1024), bool)
    if tint: mask = paint(s, top, 1024); c = shirt(c, mask)
    if os.path.exists(ao): a = np.asarray(Image.open(ao).convert('L').resize((1024, 1024), Image.LANCZOS)).astype(np.float32)/255; c = c*(.45+.55*a)[..., None]
    A[:332, W:W+332] = shrink(c, 332, 332); boxes['suit'] = boxes['top'] = (W, 0, 332, 332, 0, 0, 1, 1)
    f = [x for x in os.listdir(f'{root}/{P.shoes}') if x.endswith('_diffuse.png')][0]; c = skin.lin(np.asarray(Image.open(f'{root}/{P.shoes}/{f}').convert('RGB').resize((256, 256), Image.LANCZOS)).astype(np.float32)/255); A[344:472, W:W+128] = shrink(c, 128, 128); boxes['shoes'] = (W, 344, 128, 128, 0, 0, 1, 1)
    f = [x for x in os.listdir(f'{root}/hair/{hr}') if x.endswith('_diffuse.png')][0]; l = np.asarray(Image.open(f'{root}/hair/{hr}/{f}').convert('RGBA').resize((512, 512), Image.LANCZOS)).astype(np.float32)/255; a = l[..., 3]; l = l[..., :3].mean(2); l = np.where(a > .4, l, np.median(l[a > .4])); st = strands(128, 160, i); A[344:504, W+136:W+264] = (st*.75+.4)[..., None]*skin.lin(skin.hexc(hcol)); boxes['hair'] = (W+136, 344, 128, 160, 0, 0, 1, 1)
    e = skin.lin(np.asarray(Image.open(root+'/eyes/materials/brown_eye.png').convert('RGB').resize((64, 64), Image.LANCZOS)).astype(np.float32)/255); A[344:392, W+270:W+318] = shrink(e, 48, 48); boxes['eyes'] = (W+270, 344, 48, 48, 0, 0, 1, 1)
    # ---- sitting down
    J = P.N(P.rig.rest)[[DI[CREP[x]] for x in CTRL]]; mid = (J[14]+J[18])/2; hl = mid[1]; pos = np.zeros((22, 3)); R = Rot.from_quat(Q0[0]); pos[0] = Q0[1]*hl+R[0].apply(J[0]-mid)
    for j in range(1, 22): pos[j] = pos[CPAR[j]]+R[CPAR[j]].apply(J[j]-J[CPAR[j]])
    Q, O = pose66(P, Q0[0], pos); C = REST*REST_HL; cp = fk(Q0[0][None], Q0[1][None])[0]*REST_HL     # the same pose on the common skeleton
    hp = body.v[:, 1] > P.J['neck01'][1]-.12; ct = body.t; ih = hp[ct].all(1); ib = midriff(P, body)[ct].any(1) & ~ih & bool(tint); parts = dict(head=body.sub(ih), arms=body.sub(~ih & ~ib), belly=body.sub(ib), top=s.sub(top[s.t].all(1)), suit=s.sub(~top[s.t].all(1)), shoes=sh, hair=hh, eyes=eyes)
    def sit(v, n, w): a, b = skin66(P, v, w, Q, O, n); return a+w@WC@(cp-pos), b
    full = [(sit(p.v, p.n, p.w)[0], p.t) for p in parts.values()]
    from build import occlusion
    chair = (np.array([[-.24, .40, -.22], [.24, .40, -.22], [.24, .40, .24], [-.24, .40, .24], [-.26, .40, -.23], [.26, .40, -.23], [.26, .86, -.30], [-.26, .86, -.30]]), np.array([[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7]]))
    lods = []; soft = np.stack([gaussian_filter(A[..., c], 2.5) for c in range(3)], 2)
    def spot(n, u):      # place in this person's cell
        b = boxes[n]; x, y = (b[0]+((u[:, 0]-b[4])/(b[6]-b[4]))*b[2], b[1]+((1-u[:, 1]-b[5])/(b[7]-b[5]))*b[3]) if len(b) > 4 else (np.full(len(u), b[0]+b[2]/2), np.full(len(u), b[1]+b[3]/2)); return np.clip(x, b[0]+.5, b[0]+b[2]-.5), np.clip(y, b[1]+.5, b[1]+b[3]-.5)
    both = all(len(parts[x].t) for x in ('top', 'suit'))
    for lv, L in enumerate(LOD):
        V, N, UV, WI, WX, FL, T, AO, CO = [], [], [], [], [], [], [], [], []; o = 0
        for n, p in parts.items():
            want = L['suit']*((.55 if n == 'top' else .45) if both else 1) if n in ('top', 'suit') else L[n]
            if not want or not len(p.t): continue
            uv = p.uv if n not in ('arms', 'belly') else p.uv*0+.5
            if lv < 2: v2, t2, u2 = reduce(p.v, p.t, uv[p.t], want)
            else: v2, t2 = plain(p.v, p.t, want); u2 = None
            tree = cKDTree(p.v); d, k = tree.query(v2); v2 = np.where((d > .015)[:, None], p.v[k], v2); d, k = tree.query(v2, k=4 if lv < 2 else 8); g = 1/np.maximum(d, 1e-3 if lv == 2 else 1e-4); g /= g.sum(1)[:, None]; nn = (p.n[k]*g[:, :, None]).sum(1); nn /= np.maximum(np.linalg.norm(nn, axis=1), 1e-9)[:, None]; w2 = (p.w[k]*g[:, :, None]).sum(1); v2, nn = sit(v2, nn, w2); w2 = w2@WC
            if lv < 2: x, y = spot(n, u2); UV.append(np.stack([(i % GRID*CELL+x)/(CELL*GRID), (i//GRID*CELL+y)/(CELL*ROWS)], 1))
            else: x, y = spot(n, uv); c = soft[y.astype(int), x.astype(int)]; CO.append((c[k]*g[:, :, None]).sum(1))
            fl = np.full(len(v2), dict(top=1 if tint else 2, belly=1, suit=2, hair=3, head=4, arms=4).get(n, 0))
            i2 = np.argsort(-w2, axis=1)[:, :2]; x2 = np.take_along_axis(w2, i2, 1); x2 /= x2.sum(1)[:, None]; AO.append(occlusion(v2, nn, full+[chair], rays=40, far=.35, lift=.012)); V.append(v2); N.append(nn); WI.append(i2); WX.append(x2[:, 0]); FL.append(fl); T.append(t2+o); o += len(v2)
        lods.append([np.concatenate(a) for a in (V, N, UV if lv < 2 else CO, WI, WX, FL, AO, T)])
    print(i, suit, [(len(l[0]), len(l[-1])) for l in lods], flush=True); return A, lods

def strands(w, h, seed):
    r = np.random.default_rng(seed); x = gaussian_filter(r.random((h*2, w*2)), (22, .9), mode='wrap'); x = (x-x.mean())/x.std(); return np.clip(.55+.22*np.asarray(Image.fromarray(x.astype(np.float32)).resize((w, h), Image.LANCZOS)), 0, 1.4)
def shrink(im, w, h): return np.stack([np.asarray(Image.fromarray(im[..., k].astype(np.float32)).resize((w, h), Image.BOX if im.shape[1] % w == 0 else Image.LANCZOS)) for k in range(3)], 2).clip(0, 1)
def paint(p, flag, size):
    """texture area covered by the triangles whose vertices are flagged"""
    t = p.t[flag[p.t].all(1)]; _, hit = skin.posmap(p.uv, t, np.ones((len(p.v), 1)), t, size); return hit
def split_suit(s, P, hid_y):
    """which vertices belong to the piece worn above the belt"""
    import trimesh
    k, inv = np.unique(np.round(s.v, 5), axis=0, return_inverse=True); inv = inv.ravel(); m = trimesh.Trimesh(k, inv[s.t], process=False); L = trimesh.graph.connected_component_labels(m.edges, node_count=len(k)); lab = L[inv]; top = np.zeros(len(s.v), bool)
    for c in np.unique(lab):
        q = lab == c; y = s.v[q, 1]
        if np.median(y) > hid_y: top |= q
    if top.all() or not top.any(): top = s.v[:, 1] > hid_y-.02
    return lab, top
def shirt(c, mask):
    """print and trimming off, brightness only: the colour comes with the instance"""
    l = (c*[.2126, .7152, .0722]).sum(2); med = np.median(c[mask], 0); ch = c/np.maximum(l[..., None], 1e-3); d = np.abs(ch-med/max(1e-3, (med*[.2126, .7152, .0722]).sum())).sum(2); ml = np.median(l[mask])
    bad = mask & binary_dilation(mask & ((d > .55) | (np.abs(l/ml-1) > .55)), iterations=5); w = mask & ~bad; f = gaussian_filter(np.where(w, l, 0).astype(np.float32), 14)/np.maximum(gaussian_filter(w.astype(np.float32), 14), 1e-3); far = gaussian_filter(w.astype(np.float32), 14) < .03; f[far] = ml
    fine = gaussian_filter(np.where(w, l-f, 0).astype(np.float32), .6); g = np.where(w, f+fine, f)/ml; o = c.copy(); z = binary_dilation(mask, iterations=6); o[z] = np.clip(np.repeat(np.clip(g, .45, 1.5)[..., None], 3, 2)[z]*.62, 0, 1); return o
def scalp(P, im, hair, col):
    """the skin under the hair takes its colour"""
    S = im.shape[0]; m = P.m; t = np.concatenate([m.bq[:, [0, 1, 2]], m.bq[:, [0, 2, 3]]]); tu = np.concatenate([m.bquv[:, [0, 1, 2]], m.bquv[:, [0, 2, 3]]]); f = P.v[t][:, :, 1].min(1) > P.J['neck01'][1]; pos, hit = skin.posmap(m.base.uv, tu[f], P.v, t[f], S//2)
    z = np.zeros((S//2, S//2), np.float32); y, x = np.nonzero(hit); d, k = cKDTree(hair.v).query(pos[y, x]); face = (np.abs(pos[y, x][:, 0]) < .055) & (pos[y, x][:, 2] > P.J['head'][2]+.06) & (pos[y, x][:, 1] < P.J['head'][1]+.09); z[y, x] = np.clip((.016-d)/.008, 0, 1)*~face; z = np.asarray(Image.fromarray(gaussian_filter(z, 1.0)).resize((S, S), Image.BILINEAR))[..., None]; return im*(1-z)+col*z
def brows(P, root, im, col, k):
    """eyebrows and lashes painted into the skin picture"""
    S = im.shape[0]; m = P.m; t = np.concatenate([m.bq[:, [0, 1, 2]], m.bq[:, [0, 2, 3]]]); tu = np.concatenate([m.bquv[:, [0, 1, 2]], m.bquv[:, [0, 2, 3]]]); f = (P.v[t][:, :, 1].min(1) > P.J['head'][1]) & (P.v[t][:, :, 2].min(1) > P.J['head'][2]+.03); t, tu = t[f], tu[f]; r = np.random.default_rng(1); a = P.v[t]; ar = np.linalg.norm(np.cross(a[:, 1]-a[:, 0], a[:, 2]-a[:, 0]), axis=1); i = r.choice(len(t), 60000, p=ar/ar.sum()); u = r.random((60000, 2)); s = u.sum(1) > 1; u[s] = 1-u[s]; b = np.stack([1-u.sum(1), u[:, 0], u[:, 1]], 1)[:, :, None]
    pt, uv = (a[i]*b).sum(1), (m.base.uv[tu[i]]*b).sum(1); tree = cKDTree(pt); hit = np.zeros((S, S), np.float32); out = im.copy()
    for rel, g in (('eyebrows/eyebrow004', 1.0), ('eyelashes/eyelashes01', .35)):
        p = P.wear(rel); fn = [x for x in os.listdir(f'{root}/{rel}') if x.endswith('.png')][0]; A = np.asarray(Image.open(f'{root}/{rel}/{fn}').convert('RGBA'))[..., 3]/255; h, w = A.shape; q = p.v[p.t]; j = r.choice(len(q), 40000); u = r.random((40000, 2)); s = u.sum(1) > 1; u[s] = 1-u[s]; b = np.stack([1-u.sum(1), u[:, 0], u[:, 1]], 1)[:, :, None]; x = (q[j]*b).sum(1); xuv = (p.uv[p.t[j]]*b).sum(1); al = A[np.clip(((1-xuv[:, 1])*h).astype(int), 0, h-1), np.clip((xuv[:, 0]*w).astype(int), 0, w-1)]; d, n = tree.query(x[al > .3]); n = n[d < .012]; np.add.at(hit, (np.clip(((1-uv[n, 1])*S).astype(int), 0, S-1), np.clip((uv[n, 0]*S).astype(int), 0, S-1)), g)
    z = np.clip(gaussian_filter(hit, 1.1)*.42, 0, 1)*k; return out*(1-z[..., None])+col*z[..., None]

if __name__ == '__main__':
    root, src, dst = sys.argv[1:4]; _src[:] = src.split(':'); m = load(root); P0 = Person(root, m.macro(gender='male', muscle=.55, weight=.5, height=.5, proportions=.6, race=(1/3, 1/3, 1/3)), H0, 'clothes/shoes01'); J = P0.N(P0.rig.rest)[[DI[CREP[x]] for x in CTRL]]; REST_HL = (J[14, 1]+J[18, 1])/2; REST = J/REST_HL
    C = clips(); Q0 = (C[3][2][0], C[3][3][0]); only = [int(x) for x in sys.argv[4].split(',')] if len(sys.argv) > 4 else range(len(WHO)); atlas = np.zeros((CELL*ROWS, CELL*GRID, 3), np.float32); K = Pack(fps=FPS, rest=J.round(5).tolist(), par=CPAR, hl=float(REST_HL), people=[], clips=[[n, k, 0, len(q)] for n, k, q, h in C], uv=1); at = 0
    for c in K.h['meta']['clips']: c[2] = at; at += c[3]
    P1 = fk(Q0[0][None], Q0[1][None])[0]*REST_HL; K.add('bq', np.round(Q0[0]*30000).astype(np.int16), 'i2'); K.add('bp', P1, 'f4'); q = np.concatenate([c[2] for c in C]); h = np.concatenate([c[3] for c in C])
    dl = lambda x: np.diff(x.reshape(len(x), -1), axis=0, prepend=np.zeros((1, x[0].size), x.dtype)).T.copy(); K.add('q', dl(np.round(q*5000).astype(np.int16)), 'i2'); K.add('hip', dl(np.round(h*8000).astype(np.int16)), 'i2')
    for i in only:
        A, L = person(root, i, Q0); x, y = i % GRID*CELL, i//GRID*CELL; atlas[y:y+CELL, x:x+CELL] = A; K.h['meta']['people'].append([i, *[[len(l[0]), len(l[-1])] for l in L], WHO[i][0]])
        for k, (V, N, UV, WI, WX, FL, AO, T) in enumerate(L):
            n = f'{i}_{k}_'; K.add(n+'p', V, 'i2', 3, 1.5); K.add(n+'n', np.concatenate([N, AO[:, None]], 1), 'i1', 4, 1.0); K.add(n+'uv', UV, 'u2', 2, 1.0) if k < 2 else K.add(n+'c', np.concatenate([np.sqrt(np.clip(UV, 0, 1)), np.ones((len(UV), 1))], 1), 'u1', 4, 1.0); K.add(n+'w', np.stack([WI[:, 0], WI[:, 1], np.round(WX*255), FL], 1), 'u1', 4); K.add(n+'i', T, 'u2', 1)
    Image.fromarray((np.clip(skin.srgb(atlas), 0, 1)*255+.5).astype(np.uint8)).save(dst+'/crowd.jpg', quality=88, subsampling=0); print('frames', at, 'bytes', K.save(dst+'/crowd.json'), os.path.getsize(dst+'/crowd.jpg'))
