"""Facial expressions: how far every point of a face moves for a blink, a smile, an effort ...

MakeHuman's rig has about fifty bones in the face and a list of poses for single muscles (`poseunits/face-poseunits`). An expression
is a mixture of those poses. Here the mixtures are worked out for one shaped face; the game only gets the finished offsets."""
import json, os
import numpy as np
from scipy.spatial.transform import Rotation as Rot

UP = np.array([[1., 0, 0], [0, 0, 1], [0, -1, 0]])          # the pose file has z upwards, the mesh y

class Mimic:
    def __init__(self, m):
        self.m = m; d = os.path.join(m.root, 'poseunits'); names = json.load(open(d+'/face-poseunits.json'))['framemapping']; J, order, chan, rows, motion = [], [], [], [], False
        for l in open(d+'/face-poseunits.bvh'):
            a = l.split()
            if not a: continue
            if motion:
                if a[0] not in ('Frames:', 'Frame'): rows.append([float(x) for x in a])
            elif a[0] in ('ROOT', 'JOINT'): J.append(a[1])
            elif a[0] == 'CHANNELS': chan += [(J[-1], c) for c in a[2:]]
            elif a[0] == 'MOTION': motion = True
        rows = np.array(rows); B = m.skel['bones']; self.bones = []
        def inside(b):
            while b and b != 'head': b = B[b]['parent']
            return b == 'head'
        self.bones = [b for b in m.bone_order() if b != 'head' and inside(b)]; self.par = [B[b]['parent'] for b in self.bones]; self.unit = {n: {} for n in names}
        for b in self.bones:
            c = [i for i, x in enumerate(chan) if x[0] == b and x[1].endswith('rotation')]
            if not c: continue
            seq = ''.join(chan[i][1][0] for i in c); R = Rot.from_euler(seq, rows[:, c], degrees=True).as_matrix(); R = UP@R@UP.T          # upper case: about the turned axes, first channel outermost
            for n, r in zip(names, R):
                v = Rot.from_matrix(r).as_rotvec()
                if np.linalg.norm(v) > 1e-4: self.unit[n][b] = v
        w = {b: np.array(m.weights[b]) for b in self.bones if m.weights.get(b)}; ids = np.unique(np.concatenate([x[:, 0] for x in w.values()])).astype(int); self.ids = ids; at = {v: i for i, v in enumerate(ids)}; W = np.zeros((len(ids), len(self.bones)))
        for k, b in enumerate(self.bones):
            if b in w: W[[at[int(i)] for i in w[b][:, 0]], k] = w[b][:, 1]
        tot = np.zeros(len(m.base.v))
        for x in m.weights.values():
            if len(x): x = np.array(x); np.add.at(tot, x[:, 0].astype(int), x[:, 1])
        self.W = W/np.maximum(tot[ids], 1e-9)[:, None]
    def pose(self, hv, units):
        """hv: shaped base mesh; units: {name: amount} -> the same mesh with this expression"""
        J = self.m.joints(hv); B = self.m.skel['bones']; M = {'head': np.eye(4)}; T = np.zeros((len(self.bones), 4, 4))
        for k, (b, p) in enumerate(zip(self.bones, self.par)):
            R = np.eye(3)
            for n, a in units.items():
                if a and b in self.unit[n]: R = R@Rot.from_rotvec(self.unit[n][b]*a).as_matrix()
            h = J[B[b]['head']]; X = np.eye(4); X[:3, :3] = R; X[:3, 3] = h-R@h; M[b] = T[k] = M[p]@X
        v = hv[self.ids]; d = np.einsum('ik,kab,ib->ia', self.W, T[:, :3, :3]-np.eye(3), v)+self.W@T[:, :3, 3]; o = hv.copy(); o[self.ids] += d; return o

def lr(**k):
    """the same amount on both sides; M_: corners of the mouth; _: muscles in the middle of the face"""
    o = {}
    for n, a in k.items():
        if n.startswith('M_'): o['MouthLeft'+n[2:]] = o['MouthRight'+n[2:]] = a
        elif n.startswith('_'): o[n[1:]] = a
        else: o['Left'+n] = o['Right'+n] = a
    return o
# the game mixes these seven: a laugh is a smile with the mouth open, a roar is effort with the mouth open, somebody out of breath opens it a little ...
SHAPES = dict(
    blink=lr(UpperLidClosed=1.0, LowerLidUp=.12),
    smile=lr(M_PullUp=.50, M_PullSide=.75, CheekUp=.75, LowerLidUp=.34, _UpperLipUp=.78, _lowerLipDown=.25, _JawDrop=.05, UpperLidClosed=.03),
    effort=lr(BrowDown=.80, _NoseWrinkler=.55, CheekUp=.55, LowerLidUp=.42, UpperLidClosed=.08, M_PullSide=.55, M_Platysma=.45, _UpperLipUp=.55, _lowerLipDown=.45, _NasolabialDeepener=.35),
    open=lr(_JawDrop=.62, _NasolabialDeepener=.10),
    brow=lr(InnerBrowUp=.42, OuterBrowUp=.40, UpperLidOpen=.42),
    press=lr(BrowDown=.45, M_PullDown=.55, _lowerLipUp=.55, _ChinForward=.1, LowerLidUp=.25, _lowerLipBackward=.4),
    blow=lr(_LipsKiss=.55, _JawDrop=.16, _CheeksPump=.30))
_mimic, _mouth = {}, {}
def mimic(m):
    if id(m) not in _mimic: _mimic[id(m)] = Mimic(m)
    return _mimic[id(m)]
def shapes(P):
    """the seven faces of this person: base meshes in the units of the rig"""
    F = mimic(P.m); return [F.pose(P.hv, u) for u in SHAPES.values()]

# ---------------------------------------------------------------- teeth and tongue
def thin(v, t, n):
    """fewer triangles on some of the same vertices"""
    import pymeshlab as ml
    ms = ml.MeshSet(verbose=False); ms.add_mesh(ml.Mesh(vertex_matrix=v, face_matrix=t)); ms.meshing_decimation_quadric_edge_collapse(targetfacenum=int(n), qualitythr=.3, preserveboundary=False, optimalplacement=False, preservenormal=True, autoclean=True)
    from scipy.spatial import cKDTree
    m = ms.current_mesh(); return cKDTree(v).query(m.vertex_matrix())[1][m.face_matrix()]
def mouth_mesh(m):
    """a set of teeth and a tongue on the vertices of MakeHuman's own, the same for everybody: the teeth that a smile shows keep their round shape"""
    if id(m) in _mouth: return _mouth[id(m)]
    from mh import Proxy
    from PIL import Image
    import trimesh, skin
    from people import tri
    hv = m.shape(m.macro()); out = []
    for rel, pic in (('teeth/teeth_base', 'teeth/materials/teeth.png'), ('tongue/tongue01', None)):
        q = Proxy(m.root, rel); v = q.fit(hv); t = tri(q.mesh.q); T = []
        if pic:
            L = trimesh.graph.connected_component_labels(trimesh.Trimesh(v, t, process=False).face_adjacency, node_count=len(t)); zf = v[:, 2].max(); own, edge, each = np.zeros((3, len(v))); yc = np.median(v[:, 1])
            for i in range(L.max()+1):
                f = t[L == i]; c = v[f].mean((0, 1))
                if len(f) > 200: f = f[v[f][:, :, 2].mean(1) > zf-.62]; T.append(thin(v, f, 460))          # the gums
                elif c[2] > zf-.50: T.append(f if c[2] > zf-.27 else thin(v, f, 40)); own[np.unique(f)] = 1; y = v[np.unique(f)][:, 1]; up = c[1] > yc; s = (y.max()-v[f.ravel(), 1] if up else v[f.ravel(), 1]-y.min())/np.ptp(y); edge[f.ravel()] = s; each[f.ravel()] = np.sin(i*12.9898)*.5+.5
            im = skin.lin(np.asarray(Image.open(os.path.join(m.root, pic)).convert('RGB').resize((512, 512), Image.LANCZOS)).astype(np.float32)/255); c = np.zeros((len(v), 3)); n = np.zeros(len(v)); uv = q.mesh.uv[q.mesh.quv.ravel()]; px = im[np.clip(((1-uv[:, 1])*512).astype(int), 0, 511), np.clip((uv[:, 0]*512).astype(int), 0, 511)]; np.add.at(c, q.mesh.q.ravel(), px); np.add.at(n, q.mesh.q.ravel(), 1); c /= n[:, None]
            e = np.clip(edge/.55, 0, 1)[:, None]; tooth = (np.array([.66, .55, .40])*(1-e)+np.array([.78, .73, .63])*e)*(.93+.07*each)[:, None]          # yellower at the gum, no two quite the same
            c = np.where(own[:, None] > 0, tooth, np.array([.40, .115, .11])*np.clip(c[:, :1]/.35, .6, 1.15))
        else: T.append(thin(v, t, 420)); own = np.zeros(len(v)); c = np.tile([.40, .10, .092], (len(v), 1))
        T = np.concatenate(T); u, inv = np.unique(T, return_inverse=True); low = np.zeros((len(u), 3))
        if not pic: x, y, z = v[u].T; top = np.clip((y-7.27)/.08, 0, 1); low[:, 1] = -.058-top*.030*np.exp(-(x/.035)**2); low[:, 2] = -.02          # at rest it lies behind the lower teeth, with a furrow along the middle
        out.append((q, u, inv.reshape(-1, 3), np.c_[c, own][u], low))
    _mouth[id(m)] = out; return out
def mouth(P):
    from people import Part, tri
    from rig import DI
    import cloth, skin
    V, N, T, C, o = [], [], [], [], 0
    for q, u, t, c, low in mouth_mesh(P.m): v = P.N(q.fit(P.hv)[u]+low); V.append(v); N.append(cloth.vnormals(v, t)); T.append(t+o); C.append(c); o += len(v)
    V, C, N, T = map(np.concatenate, (V, C, N, T)); w = np.zeros((len(V), 66)); w[:, DI['head']] = 1; col = np.concatenate([np.clip(skin.srgb(C[:, :3]), 0, 1), C[:, 3:]], 1)
    from build import occlusion          # how much light comes in when he opens it wide
    deep = V[:, 2].max()-V[:, 2]; h = mimic(P.m).pose(P.hv, {k: a*b for u, b in (('open', .9), ('effort', .5)) for k, a in SHAPES[u].items()}); v = mouth_at(P, h)
    return Part('mouth', V, N, np.zeros((len(V), 2)), w, T, col=col, ao=np.clip(occlusion(v, cloth.vnormals(v, T), [(P.N(h), tri(P.m.bq)), (v, T)], 96, .06, .0004)*1.7, .06, 1)*np.clip(1.08-deep/.030*.72, .14, 1))          # and further back it is darker still
def mouth_at(P, hv): return np.concatenate([P.N(q.fit(hv)[u]+low) for q, u, t, c, low in mouth_mesh(P.m)])

# ---------------------------------------------------------------- what the game gets
LEAST = .00012          # metres: what moves less stays where it is
def table(P, c, used, brow):
    """-> (offsets of every moving vertex: count x shapes x (3 position + 3 normal)), {part: number of each vertex in that table + 1, 0 = never moves}
    c: the parts of the person; used: vertices of the body that the game knows; brow: name of the eyebrows"""
    import cloth
    from mh import Proxy
    from people import tri
    from scipy.spatial import cKDTree
    m = P.m; F = shapes(P); t = tri(m.bq); mp = -np.ones(len(P.hv), int); mp[m.bodyv] = np.arange(len(m.bodyv)); n0 = cloth.vnormals(P.N(P.hv), t); D, X = [], {}
    d = np.stack([np.concatenate([P.N(h)-P.v, cloth.vnormals(P.N(h), t)-n0], 1) for h in F], 1); go = np.linalg.norm(d[:, :, :3], axis=2).max(1) > LEAST          # base mesh x shapes x 6
    src = c['body'].tag['src'][used]; on = go[src]; x = np.zeros(len(used), int); x[on] = np.arange(on.sum())+1; D.append(d[src][on]); X['body'] = x; at = on.sum()
    if 'face' in c:          # eyebrows and lashes
        f = lambda h: np.concatenate([P.N(Proxy(P.root, r).fit(h))[s] for r, s in brow]); a = f(P.hv); e = np.stack([np.concatenate([f(h)-a, 0*a], 1) for h in F], 1); D.append(e); X['face'] = np.arange(len(a))+at+1; at += len(a)
    if 'mouth' in c: a = mouth_at(P, P.hv); e = np.stack([np.concatenate([mouth_at(P, h)-a, 0*a], 1) for h in F], 1); on = np.linalg.norm(e[:, :, :3], axis=2).max(1) > LEAST; x = np.zeros(len(a), int); x[on] = np.arange(on.sum())+at+1; D.append(e[on]); X['mouth'] = x; at += on.sum()
    first = np.zeros(len(P.hv), int); first[src[::-1]] = X['body'][::-1]
    for n in ('hair', 'crown'):          # goes with the skin it grows on: with one point of it, or with the middle of two
        if n not in c or 'par' not in c[n].tag: continue
        q, inv = np.unique(c[n].tag['par'], axis=0, return_inverse=True); i, j = q.T; ok = (i >= 0) & (go[i] | go[j]); x = np.where(ok & (i == j), first[i], 0); new = ok & (x == 0); D.append((d[i[new]]+d[j[new]])/2); x[new] = np.arange(new.sum())+at+1; at += new.sum(); X[n] = x[inv.ravel()]
    return np.concatenate(D), X
