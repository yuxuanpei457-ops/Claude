"""The spectators: twelve people in MakeHuman's clothes (CC0), each of them twice on the same triangles: sitting with a calm face, and on his feet, shouting.

    python fans.py <makehuman data folder> <assets/human/staff_60.json> <output folder> [number,number,...]
They stand on the skeleton of the people at the court (crowd.py) and are moved by the same clips, which are read out of the file of those people. staff() made that file: from what crowd.py writes, without the spectators that were in it before. The game blends from one shape to the other as somebody gets up, so nobody is exchanged for a double."""
import os, sys, json
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, distance_transform_edt
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation as Rot
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import skin, cloth, wardrobe, bake, face, crowd, dance
from cloth import sm
from wardrobe import line, noise, stamp, covered
from people import *
from pack import Pack
H0 = 1.74
col = lambda h: skin.lin(skin.hexc(h))
sides = lambda *n: [DI[x+s] for x in n for s in ('.L', '.R')]
ARM = sides('upperarm01', 'upperarm02', 'lowerarm01', 'lowerarm02', 'wrist')+[i for i, x in enumerate(DEF) if x.startswith('finger')]
HAND = sides('wrist')+[i for i, x in enumerate(DEF) if x.startswith('finger')]
HEAD = [DI[x] for x in ('neck01', 'neck02', 'neck03', 'head')]

# ---------------------------------------------------------------- the skeleton and the clips of crowd.py, out of its file
def unpack(path):
    import base64, gzip, struct
    r = gzip.decompress(base64.b64decode(json.load(open(path))['gz'])); n = struct.unpack('<I', r[:4])[0]; h = json.loads(r[4:4+n]); b = r[4+n:]; T = dict(Int8='i1', Uint8='u1', Int16='i2', Uint16='u2', Uint32='u4', Float32='f4')
    def raw(k):
        a = h['a'][k]; t = np.dtype('<'+T[a['t']]); x = np.frombuffer(b, np.uint8, a['c']*t.itemsize, a['o'])
        if not a.get('z'): return x.view(t).copy()
        n = 3 if a['z'] == 3 else a['n']; w = t.itemsize; z = x.reshape(w, -1).T.copy().view('<u%d' % w).ravel().astype(np.int64); v = np.where(z & 1, -(z+1)//2, z//2).reshape(n, -1).T
        if a['z'] == 1: v = np.cumsum(v, axis=0)
        if a['z'] == 3: v = v.copy(); v[:, 0] = np.cumsum(v[:, 0]); v[:, 1:] += v[:, :1]
        m = 1 << 8*w; v = v % m; v = np.where((v >= m//2) & (t.kind == 'i'), v-m, v); return v.ravel().astype(t)
    return h['meta'], raw
def stage(path):
    """-> {clip: (turns of the 22 joints (n,22,4), places of the hips (n,3), in hip heights)}; sets up crowd.py"""
    M, raw = unpack(path); N = max(c[2]+c[3] for c in M['clips']); un = lambda k: (np.cumsum(raw(k).reshape(-1, N).astype(np.int64), axis=1)+32768) % 65536-32768
    q = un('q').T.reshape(N, 22, 4)/5000.; h = un('hip').T/8000.; q /= np.linalg.norm(q, axis=2)[..., None]; crowd.REST_HL = M['hl']; crowd.REST = np.array(M['rest'])/M['hl']; C = {c[0]: (q[c[2]:c[2]+c[3]], h[c[2]:c[2]+c[3]]) for c in M['clips']}; b = raw('bq').reshape(22, 4).astype(float); crowd.BIND = (b/np.linalg.norm(b, axis=1)[:, None], None); crowd.BP = raw('bp').reshape(22, 3).astype(float); return C

# ---------------------------------------------------------------- who they are
FEM = {'eyes/eye-scale-incr': .45, 'mouth/mouth-scale-horiz-incr': .1, 'nose/nose-scale-horiz-decr': .35, 'chin/chin-width-decr': .35, 'head/head-oval': .4, 'mouth/mouth-upperlip-volume-incr': .3, 'mouth/mouth-upperlip-height-incr': .4}
L_ = face.lr
CALM = dict(smile=L_(M_PullUp=.38, M_PullSide=.18, CheekUp=.22, LowerLidUp=.10, InnerBrowUp=.12, OuterBrowUp=.12), look=L_(InnerBrowUp=.22, OuterBrowUp=.18, _JawDrop=.03, M_PullUp=.12), tense=L_(BrowDown=.22, M_PullDown=.10, LowerLidUp=.12), awe=L_(InnerBrowUp=.35, OuterBrowUp=.30, _JawDrop=.10, UpperLidOpen=.15))
LOUD = dict(
    shout=L_(_JawDrop=.66, M_PullSide=.28, M_PullUp=.20, CheekUp=.42, LowerLidUp=.22, _UpperLipUp=.62, _lowerLipDown=.30, InnerBrowUp=.42, OuterBrowUp=.42, _NasolabialDeepener=.35),
    laugh=L_(_JawDrop=.36, M_PullUp=.62, M_PullSide=.62, CheekUp=.72, LowerLidUp=.38, UpperLidClosed=.10, _UpperLipUp=.72, _lowerLipDown=.35, InnerBrowUp=.22, OuterBrowUp=.28, _NasolabialDeepener=.40),
    roar=L_(_JawDrop=.60, M_PullSide=.52, CheekUp=.55, LowerLidUp=.40, UpperLidClosed=.06, BrowDown=.72, _NoseWrinkler=.50, _UpperLipUp=.70, _lowerLipDown=.55, _NasolabialDeepener=.50),
    wow=L_(_JawDrop=.52, _LipsKiss=.18, InnerBrowUp=.80, OuterBrowUp=.80, UpperLidOpen=.45, M_PullUp=.10, _UpperLipUp=.25))
def W(sex, age, muscle, weight, race, sk, tone, hair, hcol, top, low, calm='smile', loud='shout', beard=(0, 0, 0), cap=0, brow=None, hands='open', height=.5, fine={}, lip=None, sit='sit5', up='stand_clap', cut=None, glasses=False, shoes='shoes06', shoe=(1, 1, 1), eye=None):
    return dict(shoe=shoe, **(dict(eye=eye) if eye else {}), sex=sex, age=age, muscle=muscle, weight=weight, race=race, sk=sk, tone=tone, hair=hair, hcol=hcol, top=top, low=low, calm=calm, loud=loud, beard=beard, cap=cap, brow=brow or ('eyebrow004' if sex == 'male' else 'eyebrow005'), hands=hands, height=height, fine=fine, lip=lip, sit=sit, up=up, cut=cut, glasses=glasses, shoes=shoes)
DK = '#120d0a'
JEANS = ('male_casualsuit06', 'jeans', {}); FJEANS = ('female_casualsuit01', 'jeans', {}); TIGHT = ('female_sportsuit01', 'tight', {})
WHO = [          # the numbers 8 to 19 of the game
    W('male', .50, .60, .52, (1, 0, 0), 'light1', '#d9a684', 'cut', '#4a3220', ('male_casualsuit06', 'jersey', dict(num='30')), JEANS, 'smile', 'shout', beard=(.55, 0, .5), cap=1, hands='fist', sit='sit0', shoe=(1.5, 1.5, 1.48)),
    W('male', .53, .66, .56, (0, 1, 0), 'dark', '#74492f', 'cut', DK, ('male_casualsuit02', 'sweat', dict(text='BLAZE', gold=1)), JEANS, 'look', 'roar', beard=(0, .85, .3), hands='fist', sit='sit5', cut=dict(chest=.008, waist=.026, arm=.010), shoe=(.35, .35, .36)),
    W('male', .47, .52, .48, (0, 0, 1), 'light3', '#dcae86', 'short02', '#17110e', ('male_casualsuit06', 'tee', dict(text='BLAZE', num='7')), JEANS, 'look', 'laugh', sit='sit9', shoe=(1.4, 1.4, 1.4)),
    W('male', .76, .48, .84, (1, 0, 0), 'mid1', '#dba284', 'short04', '#8b867f', ('male_casualsuit03', 'stripes', {}), ('male_casualsuit03', 'plain', {}), 'smile', 'laugh', sit='sit3', brow='eyebrow004', cut=dict(chest=.004, waist=.012, arm=.004), shoe=(.55, .38, .26)),
    W('male', .56, .60, .60, (.7, .2, .1), 'light3', '#c08a64', 'short01', '#1d1410', ('male_casualsuit05', 'jacket', {}), JEANS, 'tense', 'shout', beard=(.95, 0, .2), hands='open', sit='sit8', shoe=(.42, .30, .20)),
    W('male', .70, .50, .56, (1, 0, 0), 'mid3', '#d8a78c', 'short04', '#6a625b', ('male_elegantsuit01', 'suit', {}), ('male_elegantsuit01', 'suit', {}), 'smile', 'laugh', sit='sit8'),
    W('female', .50, .50, .45, (1, 0, 0), 'flight1', '#e6b698', 'long01', '#5a3c28', ('female_casualsuit01', 'tee', dict(text='BLAZE', sign=1)), FJEANS, 'smile', 'shout', sit='sit9', height=.6, shoe=(1.5, 1.5, 1.5)),
    W('female', .52, .52, .54, (0, 1, 0), 'fdark', '#8f5b3e', 'afro01', DK, ('male_casualsuit02', 'sweat', dict(sign=1, gold=1)), TIGHT, 'smile', 'laugh', sit='sit5', height=.6, lip='#a02c3a', cut=dict(chest=.004, waist=.012, arm=.006), shoe=(1.5, 1.45, 1.4)),
    W('female', .49, .48, .44, (0, 0, 1), 'flight3', '#dcaa84', 'ponytail01', '#1b1310', ('male_casualsuit06', 'jersey', dict(num='7')), FJEANS, 'awe', 'shout', sit='sit0', height=.6, cut=dict(chest=.002, waist=.006, arm=.002), hands='fist', shoe=(1.4, .35, .35)),
    W('female', .73, .45, .58, (1, 0, 0), 'fold', '#e0b196', 'bob02', '#b59a72', ('female_elegantsuit01', 'stripes', dict(dark=1, mix=.55)), FJEANS, 'smile', 'laugh', sit='sit0', height=.6, lip='#b04a4a', shoe=(.5, .36, .28)),
    W('male', .21, .45, .50, (.8, .2, 0), 'light1', '#e4b596', 'short02', '#5a3d25', ('male_casualsuit06', 'jersey', dict(num='30')), JEANS, 'awe', 'shout', sit='sit0', hands='fist', shoe=(1.5, 1.5, 1.5)),
    W('female', .24, .45, .50, (.5, .5, 0), 'flight3', '#b98463', 'braid01', '#241712', ('male_casualsuit02', 'sweat', dict(text='BLAZE', sign=1)), FJEANS, 'smile', 'laugh', sit='sit5', cut=dict(chest=.004, waist=.014, arm=.006), shoe=(1.5, 1.4, 1.45)),
]

# ---------------------------------------------------------------- one person, twice
_tx = {}
def picture(root, rel, size=1024, lin=True):
    k = (rel, size, lin)
    if k not in _tx: a = np.asarray(Image.open(f'{root}/{rel}').convert('RGBA').resize((size, size), Image.LANCZOS)).astype(np.float32)/255; _tx[k] = np.dstack([skin.lin(a[..., :3]), a[..., 3]]).astype(np.float32) if lin else a
    return _tx[k]
def sub(p, keep):
    """the triangles flagged in `keep`, with the corners they need; each corner still knows where it came from"""
    u = np.unique(p.t[keep]); q = p.sub(keep); q.tag = dict(p.tag, src=p.tag['src'][u]); return q
def merged(p):
    """the corners of a part without the cuts of its picture: index of each corner, triangles, one corner for every place"""
    _, one, back = np.unique(p.tag['src'], return_index=True, return_inverse=True); back = back.ravel(); return back, back[p.t], one
def pieces(p):
    b, t, _ = merged(p); n = b.max()+1; return connected_components(coo_matrix((np.ones(len(t)*2), (np.r_[t[:, 0], t[:, 1]], np.r_[t[:, 1], t[:, 2]])), shape=(n, n)), directed=False)[1][b]
def split_suit(p, J):
    """a suit of MakeHuman -> what is worn above and below the belt, and its shoes"""
    c = pieces(p); y = p.v[:, 1]; hip = J['upperleg01.L'][1]; top, low, sh = [], [], []
    for k in range(c.max()+1):
        q = y[c == k]; m = (q.min()+q.max())/2
        (sh if q.max() < .30 else low if (q.min() < hip-.25 or q.max() < hip+.14 and np.ptp(q) < .12) else top).append(k)
    f = lambda L: sub(p, np.isin(c[p.t[:, 0]], L)) if L else None; return f(top), f(low), f(sh)
class Person2:
    """a person w with the two faces and the two poses. rest: MakeHuman's own pose"""
    def __init__(self, root, w, C):
        self.w, self.root = w, root; m = self.m = load(root); T = m.macro(gender=w['sex'], age=w['age'], muscle=w['muscle'], weight=w['weight'], height=w['height'], proportions=.7, race=w['race']); f = dict(FEM) if w['sex'] == 'female' and w['age'] > .4 else {}
        for k, a in w['fine'].items(): f[k] = f.get(k, 0)+a
        for k, a in f.items():
            for n in [k] if m.has(k) else [k.replace('/', '/'+s+'-') for s in 'lr']: T[n] = T.get(n, 0)+a
        P = self.P = Person(root, T, H0, 'clothes/'+w['shoes']); F = face.mimic(m); self.hv = [F.pose(P.hv, u) for u in (CALM[w['calm']], LOUD[w['loud']])]; self.pose = [self.stand(*C[w['sit']], 'rest'), self.stand(*C[w['up']], w['hands'])]
    def stand(self, q, h, hands):
        """the pose of all 66 bones for the middle of a clip -> places, directions, weights of the 66 bones -> the same in that pose, on the joints of the common skeleton"""
        P = self.P; n = len(q)//2; q0, h0 = q[n], h[n]; J = P.N(P.rig.rest)[[DI[CREP[x]] for x in CTRL]]; mid = (J[14]+J[18])/2; pos = np.zeros((22, 3)); R = Rot.from_quat(q0); pos[0] = h0*mid[1]+R[0].apply(J[0]-mid)
        for j in range(1, 22): pos[j] = pos[CPAR[j]]+R[CPAR[j]].apply(J[j]-J[CPAR[j]])
        cp = crowd.fk(q0[None], h0[None])[0]*crowd.REST_HL; R = R.as_matrix(); Q = np.array([R[c] for c in crowd.FOL]); G = P.N(P.rig.rest); O = np.zeros((66, 3)); K = dict(rest=((.10, .15, .1), (.30, .50, .28)), open=((.05, .05, .05), (.10, .14, .10)), fist=((.45, .60, .55), (1.25, 1.55, .95)), one=((.55, .70, .60), (1.25, 1.55, .95)))[hands]
        for b in range(66):
            if DEF[b].startswith('finger'): f, j = int(DEF[b][6]), int(DEF[b][8]); a = (.06, .08, .05)[j-1] if hands == 'one' and f == 2 and DEF[b].endswith('.R') else K[0 if f == 1 else 1][j-1]; Q[b] = Q[DPAR[b]]@Rot.from_rotvec(P.rig.faxis[b]*a).as_matrix()
        for b in range(66): c = crowd.FOL[b]; O[b] = pos[c] if DEF[b] in crowd.CR else pos[0]+R[0]@(G[b]-G[DI[CREP['Hips']]]) if DPAR[b] < 0 else O[DPAR[b]]+Q[DPAR[b]]@(G[b]-G[DPAR[b]])
        def f(v, nn, w): a, b = crowd.skin66(P, v, w, Q, O, nn); return a+w@crowd.WC@(cp-pos), b
        f.q, f.h = q0, h0; return f
    def skin_of(self, s):
        """the bare skin with face s"""
        P = self.P; keep = (P.hv, P.v, P.nrm); P.hv = self.hv[s]; P.v = P.N(P.hv); P.nrm = cloth.vnormals(P.v, tri(self.m.bq)); b = P.body(); P.hv, P.v, P.nrm = keep; return b
def loosen(p, J, chest=.004, waist=.016, arm=.004, it=4):
    """cloth that keeps some distance: outwards from the body, more at the waist, and smoother"""
    b, t, one = merged(p); v = p.v[one].copy(); n = cloth.vnormals(v, t); y = v[:, 1]; k = sm(J['spine01'][1], J['spine05'][1], y); a = (np.abs(v[:, 0]) > J['upperarm01.L'][0]+.01) & (y > J['spine03'][1]); e = np.where(a, arm, chest+(waist-chest)*k); m = n*[1, .25, 1]; v = v+m*e[:, None]; v = cloth.smooth(v, t, it, .5, keep=True); p.v = v[b]; p.n = cloth.vnormals(v, t)[b]; return p
def under(root, name, q):
    """which corners of a jacket are the shirt that is worn under it: its pieces with red stripes in the picture"""
    c = pieces(q); r = crowd.look_up(picture(root, f'clothes/{name}/{name}_diffuse.png', 1024)[..., :3], q.uv % 1); red = r[:, 0]-1.25*r[:, 1]; return np.array([(red[c == k].mean() > .010)*1. for k in range(c.max()+1)])[c]
def cap_of(P, turn):
    """a baseball cap: a dome over the ring round the head, a peak that leaves its front. turn -1: worn backwards"""
    J = P.J; e = P.wear('eyes/low-poly').v; ey, ez = e[:, 1].mean(), e[:, 2].max(); h = P.bv[(P.bw[:, DI['head']] > .8)]; c = np.array([0, 0, (h[:, 2].max()+h[:, 2].min())/2-.004]); top = h[:, 1].max(); sg = 1 if turn > 0 else -1; m = 30; th = np.arange(m)/m*2*np.pi; f = np.cos(th)*sg          # 1 at the peak
    y0 = np.where(f > 0, ey+.046, ey+.046-.030*f**2*1.0) if sg > 0 else np.where(f < 0, ey+.050, ey+.050-.052*f**2); a = np.arctan2(h[:, 0]-c[0], h[:, 2]-c[2]); r = np.hypot(h[:, 0]-c[0], h[:, 2]-c[2]); ear = (np.abs(h[:, 0]) > .066) & (h[:, 1] < ey+.022); ring = np.array([r[(np.abs((a-t+np.pi) % (2*np.pi)-np.pi) < .16) & (h[:, 1] > y-.006) & (h[:, 1] < y+.05) & ~ear].max(initial=.07) for t, y in zip(th, y0)]); from scipy.ndimage import gaussian_filter1d as g1; ring = g1(ring, 1.2, mode='wrap')+.0055
    V, T = [], []; R = 9
    for i in range(R): p = i/(R-1)*np.pi/2; k = np.cos(p)**.62; z = np.sin(p)**.92; V.append(np.stack([c[0]+ring*k*np.sin(th), y0+(top+.012-y0)*z, c[2]+ring*k*np.cos(th)], 1))
    V[-1][:] = V[-1].mean(0); g = np.arange(R*m).reshape(R, m); q = np.stack([g[:-1], np.roll(g[:-1], -1, 1), np.roll(g[1:], -1, 1), g[1:]], -1).reshape(-1, 4); T.append(cloth.tri(q)); V = np.concatenate(V)
    w = np.linspace(-1.12, 1.12, 13); t = w+(0 if sg > 0 else np.pi); rr = np.interp(t % (2*np.pi), np.append(th, 2*np.pi), np.append(ring, ring[0])); yy = np.interp(t % (2*np.pi), np.append(th, 2*np.pi), np.append(y0, y0[0])); a0 = np.stack([c[0]+rr*np.sin(t), yy+.004, c[2]+rr*np.cos(t)], 1); s = np.cos(w/1.12*np.pi/2)**.62; P_ = []
    for up in (0, 1):
        for u in (0, .5, 1): x = a0.copy(); x[:, 2] += sg*.074*s*u; x[:, 0] *= 1+.04*u*s; x[:, 1] += -.010*u-.017*(x[:, 0]/.075)**2*(.35+.65*u)*np.minimum(1, s*3)-(0 if up else .0035); P_.append(x)
    o = len(V); W = len(w); g = np.arange(6*W).reshape(6, W)+o; Q = [np.stack([g[i][:-1], g[i][1:], g[i+1][1:], g[i+1][:-1]], -1) for i in (3, 4)]+[np.stack([g[i][:-1], g[i+1][:-1], g[i+1][1:], g[i][1:]], -1) for i in (0, 1)]+[np.stack([g[2][:-1], g[5][:-1], g[5][1:], g[2][1:]], -1)]; T.append(cloth.tri(np.concatenate(Q))); V = np.concatenate([V]+P_); T = np.concatenate(T)
    n = cloth.vnormals(V, T); d = V-[0, top-.07, c[2]]
    if (n[:o]*d[:o]).sum() < 0: T[:len(cloth.tri(q))] = T[:len(cloth.tri(q))][:, ::-1]
    k = len(cloth.tri(q)); up = T[k:k+4*(W-1)]; z = np.cross(V[up[:, 1]]-V[up[:, 0]], V[up[:, 2]]-V[up[:, 0]])[:, 1].mean()
    if z < 0: T[k:] = T[k:][:, ::-1]
    wt = np.zeros((len(V), 66)); wt[:, DI['head']] = 1; pk = np.zeros(len(V)); pk[o:] = 1; return Part('cap', V, cloth.vnormals(V, T), np.zeros((len(V), 2)), wt, T, src=np.arange(len(V)), peak=pk, front=sg, at=(ey+.050+top)/2+.004)
def jaws(M, calm):
    """what an open mouth shows: two bent rows of teeth, the tongue, and the dark behind them. In a closed mouth they step back"""
    own = M.tag['col'][:, 3] > .5; v = M.v0[own]; zf = v[:, 2].max(); v = v[v[:, 2] > zf-.024]; yc = np.median(v[:, 1]); n = 8; X = np.linspace(-.0225, .0225, n+1); from scipy.ndimage import gaussian_filter1d as g1; P, C, T, o = [], [], [], 0; side = 1-.55*np.clip(np.abs(X)/.0225, 0, 1)**2.0; q = lambda r: dance.quads(r, n+1)
    for up in (True, False):
        r = v[(v[:, 1] > yc) == up]; z = np.array([r[np.abs(r[:, 0]-x) < .004][:, 2].max(initial=zf-.03) for x in X]); z = np.minimum(g1(z, .8, mode='nearest'), zf)-(.0004 if up else .0012); edge = np.percentile(r[:, 1], 4 if up else 96)-(0 if up else .0008); gum = edge+(.0082 if up else -.0065)
        for k, y in enumerate((gum, gum*.55+edge*.45, edge)): P.append(np.stack([X, np.full(n+1, y)+(X/.0225)**2*(.0016 if up else .0008), z-(.0010 if k == 0 else 0)], 1)); C.append(np.array([[.50, .20, .18], [.86, .81, .71], [.90, .87, .79]][k])*(1. if up else .72)*side[:, None])
        T.append(q(3)+o); o += 3*(n+1); low = edge
    e = yc; P.append(np.stack([np.tile(np.linspace(-.016, .016, 5), 3), np.repeat([low-.0015, low+.0022, low+.0005], 5)-.0022*np.tile(np.linspace(-1, 1, 5)**2, 3), np.repeat([zf-.0065, zf-.0125, zf-.022], 5)], 1)); C.append(np.repeat([[.34, .105, .095], [.28, .080, .075], [.11, .028, .026]], 5, 0)); T.append(dance.quads(3, 5)+o); o += 15
    P.append(np.array([[-.027, e+.012, zf-.019], [.027, e+.012, zf-.019], [-.013, e-.020, zf-.024], [.013, e-.020, zf-.024]])); C.append(np.tile([.030, .006, .006], (4, 1))); T.append(np.array([[0, 2, 1], [1, 2, 3]])+o); v, c, t = map(np.concatenate, (P, C, T)); m = cloth.vnormals(v, t); m *= np.where(m[:, 2] < 0, -1, 1)[:, None]
    if calm: v = v*[.8, 1, 1]-[0, 0, .0085]
    return v, t, m, c
def dress(root, w, C):
    """-> Person2, {part: [calm, loud]}: every part with v0, n0 (rest) and v, n (posed), on the same corners"""
    X = Person2(root, w, C); P = X.P; J = P.J; suits = {n: P.wear('clothes/'+n) for n in {w['top'][0], w['low'][0]}}; top = split_suit(suits[w['top'][0]], J)[0]; _, low, sh = split_suit(suits[w['low'][0]], J)
    if w['top'][1] != 'suit': loosen(top, J, **(w['cut'] or {}))
    if w['top'][0] == 'male_casualsuit05': c = under(root, w['top'][0], top); top.v = top.v-top.n*(.009*c*sm(J['neck01'][1]+.02, J['neck01'][1]-.05, top.v[:, 1]))[:, None]          # the shirt keeps clear of the jacket
    gone = np.zeros(len(P.v), bool); belt = low.v[:, 1].max()-.03 if low is not None else 0
    for n, s in suits.items(): d = np.asarray(s.tag['delete'], int); y = P.v[d, 1]; gone[d[(y > belt) if n == w['top'][0] and n != w['low'][0] else (y <= belt) if n != w['top'][0] else np.ones(len(d), bool)]] = True
    if sh is None: sh = P.wear('clothes/'+w['shoes']); gone[np.asarray(sh.tag['delete'], int)] = True
    parts = dict(top=[top, top], low=[low, low], shoes=[sh, sh], eyes=[P.wear('eyes/low-poly')]*2); parts = {k: v for k, v in parts.items() if v[0] is not None}; S = [X.skin_of(s) for s in (0, 1)]; keep = ~gone[S[0].tag['src']][S[0].t].any(1); parts['skin'] = [sub(s, keep) for s in S]; X.gone = gone
    q = parts['shoes'][0]; c = covered(q, (low.v, low.t), .07)[0]; q.v = q.v-q.n*np.where(c, .016, 0)[:, None]
    if w['hair'] != 'cut': h, X.him = dance.hair(P, root, w); parts['hair'] = [h, h]
    if w['cap']: c = cap_of(P, w['cap']); parts['cap'] = [c, c]
    M = []
    for s in (0, 1): keep_ = P.hv; P.hv = X.hv[s]; M.append(face.mouth(P)); P.hv = keep_
    parts['mouth'] = M; out = {}
    for k, two in parts.items():
        L = []
        for s in (0, 1): q = two[s]; r = Part(q.name, q.v, q.n, q.uv, q.w, q.t, **q.tag); r.v0, r.n0 = q.v, q.n; r.v, r.n = X.pose[s](q.v, q.n, q.w); L.append(r)
        out[k] = L
    return X, out

# ---------------------------------------------------------------- what is on the cloth
B0 = .62          # brightness of cloth that takes the colour of the person
def grain(p, a=1.0): return 1+a*(.030*noise(p, .035, 1)+.022*noise(p, .012, 2))
def tinted(b, t=1.0): b = np.asarray(b, float); return np.repeat(b[:, None], 3, 1), np.broadcast_to(np.asarray(t, float), b.shape).copy()
def lay(c, t, m, h, own=1.0): m = np.clip(m, 0, 1); return c*(1-m[:, None])+np.asarray(h, float)*m[:, None], t*(1-m*own)          # something with a colour of its own on it
WHITE, GOLD, CREAM = col('#f3efe6'), col('#f0b542'), col('#e9e4d8')
def lum(c): return (c*[.2126, .7152, .0722]).sum(1)
def word(p, n, text, at, wide, arch=0., back=False, rim=.0034):
    """letters, and how much of a rim round them"""
    a = stamp(p, n, text, at, wide, back, arch); r = np.maximum.reduce([stamp(p+np.array([np.cos(q), np.sin(q), 0])*rim, n, text, at, wide, back, arch) for q in np.arange(8)*np.pi/4]) if rim else a; return a, r
_fl = {}
def flame(p, n, at, size, back=False):
    """the sign of the team, as arena.js draws it: a flame with a smaller one cut out of it"""
    if 'f' not in _fl:
        from PIL import ImageDraw
        B = [((10, -330), (60, -210), (215, -150), (205, 20)), ((205, 20), (200, 150), (110, 215), (0, 215)), ((0, 215), (-120, 215), (-205, 140), (-205, 10)), ((-205, 10), (-205, -70), (-160, -120), (-130, -190)), ((-130, -190), (-110, -140), (-90, -110), (-58, -95)), ((-58, -95), (-70, -190), (-45, -275), (10, -330))]; t = np.linspace(0, 1, 16)[:, None]; L = np.concatenate([(1-t)**3*np.array(q[0])+3*(1-t)**2*t*np.array(q[1])+3*(1-t)*t*t*np.array(q[2])+t**3*np.array(q[3]) for q in B]); im = Image.new('L', (600, 700)); d = ImageDraw.Draw(im); d.polygon([tuple(x) for x in L+[300, 390]], fill=255); d.polygon([tuple(x) for x in L*[.50, .52]+[300, 475]], fill=0); _fl['f'] = gaussian_filter(np.asarray(im)/255., 2)
    T = _fl['f']; h, w = T.shape; s = size/560; u, v = (p[:, 0]-at[0])*(-1 if back else 1)/s+300, 390-56-(p[:, 1]-at[1])/s; ok = (u > 1) & (u < w-2) & (v > 1) & (v < h-2) & ((n[:, 2] < -.1) if back else (n[:, 2] > .1)); o = np.zeros(len(p)); o[ok] = T[v[ok].astype(int), u[ok].astype(int)]; return o
def q_tee(X, a, o):
    p, n, d = a['p'], a['n'], a; b = B0*grain(p)*(1-.10*(d['neck'] < .017))*(1-.30*line(d['neck'], .0185, .0020))*(1-.22*line(d['hem'], .020, .0016))*(1-.22*line(d['cuff'], .018, .0016)); c, t = tinted(b); J, k = X.P.J, X.k; y = J['spine01'][1]
    if o.get('text'): m, r = word(p, n, o['text'], (0, y-.012*k), .245*k, .016*k); c, t = lay(c, t, r, GOLD if o.get('gold') else WHITE*.0+.02 if o.get('dark') else WHITE); c, t = lay(c, t, m, WHITE)
    if o.get('sign'): c, t = lay(c, t, flame(p, n, (0, y-.125*k), .13*k), GOLD if o.get('gold') else WHITE)
    if o.get('num'): m, r = word(p, n, o['num'], (0, y-.115*k), .13*k); c, t = lay(c, t, m, WHITE)
    if o.get('back'): m, r = word(p, n, o['back'], (0, y+.02*k), .25*k, back=True); c, t = lay(c, t, m, WHITE)
    if o.get('ring'): c, t = lay(c, t, np.maximum((d['neck'] < .017)*1., (d['cuff'] < .017)*1.), WHITE)
    return c, t
def q_jersey(X, a, o):
    """a fan's jersey over a white T-shirt: gold and white along the openings, the name of the team, a number"""
    p, n, d = a['p'], a['n'], a; J, k = X.P.J, X.k; c, t = tinted(B0*grain(p, .7)); y = J['spine01'][1]; q = J['upperarm01.L']; f = (np.maximum(q[0]+.030*k-np.abs(p[:, 0]), 0)/(.088*k))**2.6+(np.abs(p[:, 1]-(q[1]-.050*k))/(.128*k))**2.6; s = np.where(p[:, 1] > q[1]+.04, np.maximum((1-f**(1/2.6))*.10, np.abs(p[:, 0])-(q[0]-.055*k)), (1-f**(1/2.6))*.10); nk = d['neck']; under = sm(.0165, .0145, nk); tee = sm(-.0012, .0012, s)
    rim = lambda a0, a1: sm(a0-.0008, a0+.0008, -s)*sm(a1+.0008, a1-.0008, -s); c, t = lay(c, t, np.maximum(rim(.001, .0135), sm(.0315, .030, nk)), GOLD); c, t = lay(c, t, np.maximum(rim(.001, .0095), sm(.0265, .025, nk)), WHITE); c, t = lay(c, t, line(d['hem'], .012, .0045), GOLD)
    m, r = word(p, n, 'BLAZE', (0, y+.010*k), .215*k, .012*k); c, t = lay(c, t, r, GOLD); c, t = lay(c, t, m, WHITE); m, r = word(p, n, o['num'], (0, y-.105*k), (.155 if len(o['num']) > 1 else .085)*k, rim=.0045); c, t = lay(c, t, r, GOLD); c, t = lay(c, t, m, WHITE)
    m, r = word(p, n, o['num'], (0, y-.03*k), (.20 if len(o['num']) > 1 else .11)*k, back=True, rim=.0045); c, t = lay(c, t, r, GOLD); c, t = lay(c, t, m, WHITE)
    w = np.maximum(tee, under); g = CREAM*(.92*grain(p))[:, None]; c, t = lay(c, t, w, 0); c = c+g*w[:, None]*(1-.35*line(s, .0016, .0022)*(nk > .02))[:, None]*(1-.25*line(d['cuff'], .018, .0016))[:, None]; return c, t
def q_sweat(X, a, o):
    """a sweatshirt: ribbed bands at the hem, the wrists and the neck"""
    p, n, d = a['p'], a['n'], a; J, k = X.P.J, X.k; an = np.arctan2(p[:, 0], p[:, 2]); rib = (d['hem'] < .050) | (d['cuff'] < .045) | (d['neck'] < .018); b = B0*(1+.045*noise(p, .05, 1)+.030*noise(p, .014, 2)); b = np.where(rib, b*(.88+.05*np.cos(an*110)), b)*(1-.32*line(d['hem'], .052, .0028))*(1-.32*line(d['cuff'], .047, .0028))*(1-.30*line(d['neck'], .0195, .0022)); c, t = tinted(b); y = J['spine01'][1]
    if o.get('text'): m, r = word(p, n, o['text'], (0, y-.020*k), .25*k, .014*k); c, t = lay(c, t, r, GOLD if o.get('gold') else WHITE); c, t = lay(c, t, m, WHITE)
    if o.get('sign'): c, t = lay(c, t, flame(p, n, (0, y-(.135 if o.get('text') else .05)*k), .12*k if o.get('text') else .17*k), GOLD if o.get('gold') else WHITE)
    return c, t
def suited(X, a, o, own=lambda c, l: np.zeros(len(c)), k=1.0, tint=1.0, flat=0.0):
    """the picture of MakeHuman's cloth itself, in the colour of the person. own: which of it keeps its own colours"""
    r = a['pic']; l = lum(r); m = own(r, l); g = l/np.median(l[m < .5]) if (m < .5).any() else l; g = g*(1-flat)+flat; c, t = tinted(np.clip(B0*k*g, .02, 1.1), tint); return c*(1-m[:, None])+r*m[:, None], t*(1-m)
def q_jeans(X, a, o):
    """denim: the seams and pockets of the picture; worn places lighter"""
    r = a['pic']; l = lum(r); g = np.clip(l/np.median(l), .12, 2.8)**(o.get('wear', .95)); c, t = tinted(np.clip(.50*g, .03, .98)); return c, t
def q_plain(X, a, o): r = a['pic']; l = lum(r); g = np.clip(l/np.median(l), .3, 1.8)**.35; return tinted(np.clip(B0*.92*g, .03, .95))          # chinos: the same cut without the washed-out thighs
def q_stripes(X, a, o):
    """a striped shirt: the stripes of the picture in the colour of the person on something light, or the other way round"""
    r = a['pic']; l = lum(r); s = sm(.10, .30, l/np.percentile(l, 97)); c, t = tinted(B0*grain(a['p'])*(1-.55*s if o.get('dark') else .45+.60*s)); return lay(c, t, s*o.get('mix', .75), WHITE*.92)
def q_plaid(X, a, o):
    """checked flannel: bands across the threads of the cloth's own cut"""
    u, v = a['uv'].T; w = lambda x, s: sm(.35, .65, .5+.5*np.sin(x*2*np.pi*s)); f = o.get('n', 26); q = B0*(1.12-.42*w(u, f)-.42*w(v, f)); thin = np.maximum(line((u*f) % 1, .75, .035), line((v*f) % 1, .75, .035)); c, t = tinted(q*grain(a['p'])); return lay(c, t, thin*.55, WHITE)
def q_shirt(X, a, o): r = a['pic']; l = lum(r); g = np.clip(l/np.median(l), .5, 1.5)**.6; dark = sm(.45, .25, l/np.median(l)); c, t = tinted(B0*g*grain(a['p'], .5)); return c, t
def q_jacket(X, a, o):
    """the jacket takes the colour, the striped shirt under it is plain and light"""
    r = a['pic']; red = sm(.35, .75, (r[:, 0]-r[:, 1])/np.maximum(r.sum(1), .004)*3)+sm(.45, .7, lum(r)); l = lum(r); g = np.clip(l/np.median(l[red < .3]), .35, 1.8)**.7; c, t = tinted(np.clip(B0*g, .03, .95)); u = a['inner']; return lay(c, t, u, col(o.get('inner', '#e6e2d9'))*.92)
def q_suit(X, a, o):
    """cloth of the suit in the colour of the person; shirt and tie are what they are"""
    r = a['pic']; l = lum(r); tie = a['v'] if False else 0; own = np.maximum(sm(.10, .22, l), sm(.012, .03, np.abs(r[:, 2]-r[:, 0]))); g = np.clip(l/np.median(l[own < .5]), .3, 1.6)**.8; c, t = tinted(np.clip(B0*g, .03, .9)); return c*(1-own[:, None])+r*own[:, None], t*(1-own)
def q_tight(X, a, o): return tinted(B0*.9*grain(a['p'], .6))
PAINT = dict(tee=q_tee, jersey=q_jersey, sweat=q_sweat, jeans=q_jeans, plain=q_plain, stripes=q_stripes, plaid=q_plaid, shirt=q_shirt, jacket=q_jacket, suit=q_suit, tight=q_tight)

# ---------------------------------------------------------------- the picture
CELL = 512
SKIN = 2048
unit = lambda a: a/np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-12)
def complexion(X):
    """the picture of the skin: brows, lashes, lips, beard, hair that is cut short"""
    w, root, P = X.w, X.root, X.P; im = np.asarray(skin.neutral(root, w['sk'], SKIN)*(col(w['tone'])/skin.REF), float).copy(); put = lambda im, m, c: im*(1-m[..., None])+c*m[..., None]; lady = w['sex'] == 'female' and w['age'] > .4
    y, x = np.mgrid[0:SKIN, 0:SKIN]; blush = sum(np.exp(-(((x-1812)/46)**2+((y-c)/42)**2)) for c in (925, 1185))*(1. if lady else .55); im *= 1-blush[..., None]*np.array([-.04, .16, .12]); l = dance.lips(root); g = (im*[.2126, .7152, .0722]).sum(2); k = np.clip(g/np.maximum(gaussian_filter(g, 14), 1e-4), .5, 1.5)
    im = put(im, l*(.62 if lady else .42 if w['age'] > .4 else .2), col(w['lip'] or ('#b8505a' if lady else '#8f4a44' if w['race'][1] < .5 else '#5c2f2c'))*k[..., None]); im = put(im, np.clip(dance.drawn(P, root, 'eyelashes/'+('eyelashes04' if lady else 'eyelashes01'), near=.0030)*(1.1 if lady else .7), 0, .92 if lady else .7), col('#0d0908')); im = put(im, np.clip(dance.drawn(P, root, 'eyebrows/'+w['brow'])*(.95 if lady else 1.05), 0, .88), col(w.get('bcol') or w['hcol'])*.8)
    b = w['beard']; cut = w['hair'] == 'cut'
    if cut or max(b):
        M = skin.make_masks(root, dict(side=b[0], must=max(b[0], b[1]), chin=max(b[0], b[1]), patch=max(b[0], b[1])), size=SKIN)[0]; M = skin.single_hairs(M, SKIN); m = np.clip(M[..., 0]*1.1+gaussian_filter(M[..., 1], 1.2)*b[2]*.5, 0, 1); m = np.maximum(m, np.clip(M[..., 2]*1.15, 0, 1) if cut else 0)*.93; x0, y0 = int(round(skin.HEAD_BOX[0]*SKIN)), int(round(skin.HEAD_BOX[1]*SKIN)); r = im[y0:y0+m.shape[0], x0:x0+m.shape[1]]; m = m[:r.shape[0], :r.shape[1], None]; r[:] = r*(1-m)+col(w['hcol'])*m
    return im
def frame(v, uv, t):
    """for every triangle which way u and v of its picture run over it"""
    a, b, c = (v[t[:, i]] for i in range(3)); p, q, r = (uv[t[:, i]] for i in range(3)); e, f = b-a, c-a; d1, d2 = q-p, r-p; k = d1[:, 0]*d2[:, 1]-d2[:, 0]*d1[:, 1]; k = np.where(np.abs(k) < 1e-12, 1e-12, k); return unit((e*d2[:, 1:]-f*d1[:, 1:])/k[:, None]), unit((f*d1[:, :1]-e*d2[:, :1])/k[:, None])
FOLDS = dict(trunk='male_casualsuit06', arm='male_casualsuit03')          # whose creases are lent to shirts that have none
SMOOTH = {('male_casualsuit02', 'top'), ('male_casualsuit04', 'top'), ('female_casualsuit01', 'top'), ('female_casualsuit02', 'top')}
def bent_normals(root, name, uv):
    """the picture of the creases (MakeHuman's), u, v and outwards"""
    a = picture(root, f'clothes/{name}/{name}_normal.png', 2048, lin=False)[..., :3]; q = crowd.look_up(a, uv % 1)*2-1; q[(np.abs(q).max(1) < .02) | (q[:, 2] < .1)] = [0, 0, 1]; return unit(q)
class Donor:
    """the creases of one garment for another: which way the surface is bent at a place of the body, away from its own direction"""
    def __init__(self, X, name): p = X.P.wear('clothes/'+name); top = split_suit(p, X.P.J)[0]; self.p, self.name, self.root = top, name, X.root; self.T, self.B = frame(top.v, top.uv, top.t)
    def __call__(self, p, n):
        j, b = dance.near(p, n, self.p.v, self.p.t); q = self.p; N = unit((q.n[q.t[j]]*b[:, :, None]).sum(1)); uv = (q.uv[q.t[j]]*b[:, :, None]).sum(1); m = bent_normals(self.root, self.name, uv); return self.T[j]*m[:, :1]+self.B[j]*m[:, 1:2]
def near_edges(p, J):
    """distances of every corner of a garment to its openings"""
    b, t, one = merged(p); v = p.v0[one]; L = [v[l] for l in cloth.boundary_loops(t) if len(l) > 8]; mid = [l.mean(0) for l in L]; far = np.full(len(v), 9.); D = lambda ls: cKDTree(np.concatenate([np.concatenate([l*(1-s)+np.roll(l, -1, 0)*s for s in (0, .25, .5, .75)]) for l in ls])).query(v)[0] if ls else far
    return dict(neck=D([l for l, m in zip(L, mid) if abs(m[0]) < .06 and m[1] > J['upperarm01.L'][1]-.05])[b], hem=D([l for l, m in zip(L, mid) if abs(m[0]) < .06 and m[1] < J['spine03'][1]])[b], cuff=D([l for l, m in zip(L, mid) if abs(m[0]) > .10])[b])
class Surface:
    """what the baking asks of a part: at these places of the fine mesh its colour, how much of the person's colour it takes, and in both poses where it is and which way it looks"""
    def __init__(self, X, key, two, paint, mesh=None, strength=1.6, keep=None):
        self.X, self.key, self.two, self.paint, self.mesh, self.k = X, key, two, paint, mesh, strength; q = two[1]; self.t = q.t if keep is None else q.t[keep]; self.v, self.n = q.v0, q.n0; self.extra = {}
        if mesh:
            self.TB = [frame(two[s].v, q.uv, self.t) for s in (0, 1)]+[frame(q.v0, q.uv, self.t)]
            if key == 'top': self.extra = near_edges(q, X.P.J)
            if mesh == 'male_casualsuit05' and key == 'top': self.extra['inner'] = under(X.root, mesh, q)
    def at(self, p, n):
        j, b = dance.near(p, n, self.v, self.t); t = self.t[j]; g = lambda a: (a[t]*b.reshape(b.shape+(1,)*(a.ndim-1))).sum(1); q = self.two[1]; N = [unit(g(self.two[s].n)) for s in (0, 1)]; P = [g(self.two[s].v) for s in (0, 1)]; a = dict(p=g(self.v), n=unit(g(self.n)), uv=g(q.uv), **{k: g(x) for k, x in self.extra.items()})
        if self.mesh:
            if (self.mesh, self.key) in SMOOTH: arm = (np.abs(a['p'][:, 0]) > self.X.P.J['upperarm01.L'][0]+.03) & (a['p'][:, 1] > self.X.P.J['spine03'][1]); d = np.where(arm[:, None], self.X.donor('arm')(a['p'], a['n']), self.X.donor('trunk')(a['p'], a['n'])); T, B = self.TB[2]; m = np.stack([(d*T[j]).sum(1), (d*B[j]).sum(1)], 1)
            else: m = bent_normals(self.X.root, self.mesh, a['uv'])[:, :2]
            N = [unit(N[s]+(self.TB[s][0][j]*m[:, :1]+self.TB[s][1][j]*m[:, 1:2])*self.k) for s in (0, 1)]; a['pic'] = crowd.look_up(picture(self.X.root, f'clothes/{self.mesh}/{self.mesh}_diffuse.png', 1024)[..., :3], a['uv'] % 1)
        c, w = self.paint(a); self.floor = .80*sm(.40, .90, a['over']) if 'over' in a else 0; return c, w, P, N
def light(d):
    """how bright the hall is in direction d, for somebody who looks along +z at the court: the lamps over it, the floor that shines back, the dark behind him"""
    k = np.clip(d@bake.KEY, 0, 1); f = np.clip(d[:, 2]*.97-d[:, 1]*.24, 0, 1); return .30+.26*np.clip(d[:, 1], 0, 1)+1.55*k**4+.46*f**3
def bake_person(low, surf, scenes, size, over=2, rays=20, dark=.10, share=(.4, .6)):
    """low: {part: (v0, n0, uv, t)} in one picture; -> colour x light, share of the person's colour"""
    S = size*over; C = np.zeros((S, S, 3)); Tn = np.zeros((S, S)); hit = np.zeros((S, S), bool); E = np.zeros((S, S), np.float32)
    for k, (v, n, uv, t) in low.items():
        if not len(t): continue
        A, m = skin.posmap(uv, t, np.concatenate([v, n], 1), t, S); y, x = np.nonzero(m); a = A[y, x]; c, w, P, N = surf[k].at(a[:, :3], unit(a[:, 3:6])); e = 0
        for s in (0, 1):
            if not share[s]: continue
            q = bake.lit(scenes[s], P[s], N[s], rays, seed=len(t)+s); bad = q < .04; ok = np.nonzero(~bad)[0]
            if bad.any() and len(ok) > 6: q[bad] = np.maximum(.8*q[ok[cKDTree(P[s][ok]).query(P[s][bad], k=6)[1]]].mean(1), .10)
            e = e+share[s]*q
        C[y, x] = c; E[y, x] = np.maximum(np.maximum(e, surf[k].dark if hasattr(surf[k], 'dark') else dark), getattr(surf[k], 'floor', 0)); Tn[y, x] = w; hit |= m
    d, i = distance_transform_edt(~hit, return_indices=True); E = E[tuple(i)]; E = np.maximum(E, .7*bake.median_filter(E, 9)); bake_person.E = E.reshape(size, over, size, over).mean((1, 3)); C *= E[..., None]; near = d < 5*over; C[near] = C[tuple(i[:, near])]; Tn[near] = Tn[tuple(i[:, near])]; box = lambda a: a.reshape(size, over, size, over, -1).mean((1, 3)); return box(C), box(Tn)[..., 0], box(hit*1.)[..., 0]

# ---------------------------------------------------------------- from fine parts to light ones
COUNT = dict(head=1200, arms=820, top=1060, low=600, shoes=300, eyes=84, cap=220)
def shrink(two, count, keep=None, puff=lambda v: v, over=None):
    """a part with fewer triangles: made from the loud one as it stands with its arms out; every new corner knows its place on the fine mesh, and so where it is in both poses. puff: blows up what shall keep more of them (the face)"""
    q = two[1]; t = q.t if keep is None else q.t[keep]; big = puff(q.v0); v, f = crowd.plain(big, t, count); v, f = np.asarray(v), np.asarray(f); n = cloth.vnormals(v, f); j, b = dance.near(v, n, big, t); g = lambda a: (a[t[j]]*b[:, :, None]).sum(1); o = np.zeros(len(q.v0)) if over is None else over; return dict(v0=g(q.v0), n0=unit(g(q.n0)), t=f, v=[g(two[s].v) for s in (0, 1)], n=[unit(g(two[s].n)) for s in (0, 1)], w=g(q.w), o=g(o[:, None])[:, 0])
def outer(two): return np.any([dance.open_sky(q, two[0].t, bake.Rays([(q, two[0].t)])) for q in (two[0].v0, two[0].v, two[1].v)], 0)          # what a jacket hides of the shirt under it is left away: with fewer triangles it would come through
def hidden(p, n, cloth_, deep=.055, out=.012):
    """which places of the skin lie under cloth, or stick out of it a little"""
    from trimesh import Trimesh
    from trimesh.ray.ray_pyembree import RayMeshIntersector
    o = np.zeros(len(p), bool)
    for v, t in cloth_:
        R = RayMeshIntersector(Trimesh(v, t, process=False))
        for s, far in ((1, deep), (-1, out)): _, r, q = R.intersects_id(p+n*s*1e-4, n*s, multiple_hits=False, return_locations=True); o[r[np.linalg.norm(q-p[r], axis=1) < far]] = True
    return o
def swell(v, c):
    """only for the unwrapping: eyes, nose and mouth get a larger share of the picture"""
    d = v-c; g = sm(.155, .075, np.linalg.norm(d*[1, .82, 1], axis=1))*sm(c[2]-.035, c[2]+.030, v[:, 2]); return c+d*(1+1.55*g)[:, None]
def thatch(p, n, h, him, far=.055):
    """how much hair lies over places of the skin: the locks are pictures with gaps"""
    from trimesh import Trimesh
    from trimesh.ray.ray_pyembree import RayMeshIntersector
    m = Trimesh(h.v0, h.t, process=False); t, r, q = RayMeshIntersector(m).intersects_id(p+n*8e-4, n, multiple_hits=True, max_hits=12, return_locations=True); o = np.ones(len(p)); d = np.linalg.norm(q-p[r], axis=1); ok = d < far; t, r, q = t[ok], r[ok], q[ok]; a, b, c = (h.v0[h.t[t, i]] for i in range(3)); e = closest(q, a, b, c)[1]; uv = (h.uv[h.t[t]]*e[:, :, None]).sum(1); g = crowd.look_up(him[..., 1:], uv % 1)[:, 0]; np.multiply.at(o, r, 1-np.clip(g*1.1, 0, 1)); return 1-o
DENS = dict(head=1.15, scalp=.45, arms=1.15, top=1.0, low=.80, shoes=.85, eyes=2.6, teeth=2.6, cap=1.2)
def make(root, w, C, size=CELL, rays=20, over=2):
    X, D = dress(root, w, C); X.k = 1.0; X.donors = {}; J = X.P.J
    def donor(k):
        if k not in X.donors: X.donors[k] = Donor(X, FOLDS[k])
        return X.donors[k]
    X.donor = donor; sk = D['skin']; s1 = sk[1]; head = s1.w[:, HEAD].sum(1) > .5; ih = head[s1.t].any(1); solid0 = bake.Rays([(s1.v0, s1.t), (D['eyes'][1].v0, D['eyes'][1].t)]); seen = np.ones(len(s1.t), bool); hd = s1.t[ih]; seen[ih] = dance.open_sky(s1.v0, hd, solid0)
    ih_, ia = ih & seen, ~ih; hv = s1.v0; over_ = thatch(hv, s1.n0, D['hair'][1], X.him) if 'hair' in D else np.zeros(len(hv))
    over_ = cloth.smooth(over_[:, None], s1.t, 3)[:, 0]; X.over = over_; E = D['eyes'][1].v0; c = np.array([0, E[:, 1].mean()-.028, E[:, 2].max()-.018])
    # ---- the light version
    X.c = c; lo = dict(head=shrink(sk, COUNT['head'], ih_, lambda v: swell(v, c), over_), arms=shrink(sk, COUNT['arms'], ia), **{k: shrink(D[k], COUNT[k], outer(D[k]) if k == 'top' and w['top'][1] in ('jacket', 'suit') else None) for k in ('top', 'low', 'shoes', 'eyes', 'cap') if k in D}); T = [jaws(D['mouth'][s], s == 0) for s in (0, 1)]; hw = np.zeros((len(T[1][0]), 66)); hw[:, DI['head']] = 1; P = [X.pose[s](T[s][0], T[s][2], hw) for s in (0, 1)]; lo['teeth'] = dict(v0=T[1][0], n0=T[1][2], t=T[1][1], v=[P[0][0], P[1][0]], n=[P[0][1], P[1][1]], w=hw)
    for k in ('head', 'arms'): q = lo[k]; q['under'] = cloth.smooth(np.maximum(hidden(q['v0'], q['n0'], [(D['top'][1].v0, D['top'][1].t)]), np.maximum(*[hidden(q['v'][s], q['n'][s], [(D['top'][s].v, D['top'][s].t)]) for s in (0, 1)])).astype(float)[:, None], q['t'], 1)[:, 0]
    # ---- one picture
    jobs = [(k, lo[k]['t']) for k in lo]; src = lambda k: lo[k]
    U, used = bake.unwrap([((swell(src(k)['v0'], c) if k == 'head' else src(k)['v0']), t, DENS[k]) for k, t in jobs], size, pad=2); low = {k: (src(k)['v0'][ix], src(k)['n0'][ix], uv, t) for (k, _), (ix, t, uv) in zip(jobs, U)}
    im = complexion(X); X.im = im; eye = dance.eyes(root, dict(eye=w.get('eye', 'brownlight' if w['race'][0] > .5 else 'brown'))); lace = picture(root, 'clothes/%s/%s' % ((w['shoes'],)+([x for x in os.listdir(f"{root}/clothes/{w['shoes']}") if x.endswith('_diffuse.png')][0],)), 512)
    flat = lambda a: (np.tile(a['x'], (len(a['p']), 1)), np.zeros(len(a['p']))); scalp = .40 if lum(col(w['hcol'])[None])[0] > .10 else .12          # between locks that may be grey the skin must not look black; at the temples it must not look grey
    def p_skin(a): c = crowd.look_up(im, a['uv']); m = sm(.46, .90, a['over'])[:, None] if 'over' in a else np.zeros((len(c), 1)); return c*(1-m)+scalp*m, .6+.4*m[:, 0]
    def p_eyes(a): return crowd.look_up(eye, a['uv']), np.zeros(len(a['p']))
    def p_shoes(a):
        if sh_own: r = a['pic']; return r*1.6, np.zeros(len(r))
        r = crowd.look_up(lace[..., :3], a['uv']); l = lum(r); g = np.clip(l/np.median(l), .25, 2.2); return np.repeat((.50*g**.7)[:, None], 3, 1)*np.array(w.get('shoe', (1, 1, 1))), np.zeros(len(r))
    def p_cap(a): p, n = a['p'], a['n']; pk = sm(.2, .8, a['peak']); an = np.arctan2(p[:, 0], p[:, 2]-J['head'][2]); b = B0*grain(p, .6)*(1-.28*sum(np.exp(-(((an-q+np.pi) % (2*np.pi)-np.pi)/.030)**2) for q in np.arange(6)*np.pi/3+np.pi/6)*(1-pk)); c, t = tinted(b); f = D['cap'][1].tag['front']; return lay(c, t, flame(p*[1, 1, f], n*[1, 1, f], (0, D['cap'][1].tag['at']), .062)*(1-pk)*(f > 0), WHITE)
    sh_own = w['low'][0] in ('male_casualsuit01', 'male_elegantsuit01'); surf = dict(head=Surface(X, 'skin', sk, p_skin, keep=ih_), arms=Surface(X, 'skin', sk, p_skin, keep=ia), eyes=Surface(X, 'eyes', D['eyes'], p_eyes), shoes=Surface(X, 'shoes', D['shoes'], p_shoes, mesh=w['low'][0] if sh_own and w['low'][0] != 'male_elegantsuit01' else None))
    if 'hair' in D: surf['head'].extra = dict(over=over_)
    for k in ('top', 'low'): name, kind, o = w[k]; surf[k] = Surface(X, k, D[k], (lambda kind, o: lambda a: PAINT[kind](X, a, o))(kind, o), mesh=name if name != 'male_elegantsuit01' else None)
    if w['top'][0] == 'male_elegantsuit01' or sh_own and w['low'][0] == 'male_elegantsuit01':
        pic = picture(root, 'clothes/male_elegantsuit01/'+[x for x in os.listdir(root+'/clothes/male_elegantsuit01') if x.endswith('_diffuse.png')][0], 1024)
        for k in ('top', 'low', 'shoes'):
            if k == 'shoes' or w[k][0] == 'male_elegantsuit01': f = surf[k].paint; surf[k].paint = (lambda f: lambda a: f(dict(a, pic=crowd.look_up(pic[..., :3], a['uv'] % 1))))(f)
    if 'cap' in D: q = D['cap'][1]; surf['cap'] = Surface(X, 'cap', D['cap'], p_cap); surf['cap'].extra = dict(peak=q.tag['peak'])
    class Teeth:
        dark = .52
        def at(self, p, n):
            t = T[1][1]; j, b = dance.near(p, n, T[1][0], t); g = lambda a: (a[t[j]]*b[:, :, None]).sum(1); return g(T[1][3]), np.zeros(len(p)), [g(P[s][0]) for s in (0, 1)], [unit(g(P[s][1])) for s in (0, 1)]
    for k, z in (('top', 2.6 if w['top'][0] in ('male_casualsuit06', 'male_casualsuit02', 'male_casualsuit04', 'female_casualsuit01', 'female_casualsuit02') else 1.6), ('low', 2.4)): surf[k].k = z
    surf['teeth'] = Teeth(); surf['eyes'].dark = .55; surf['head'].dark = .16; surf['arms'].dark = .20
    seat = [(np.array([[-.24, .40, -.22], [.24, .40, -.22], [.24, .40, .24], [-.24, .40, .24], [-.26, .40, -.23], [.26, .40, -.23], [.26, .86, -.30], [-.26, .86, -.30]]), np.array([[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7]]))]
    scenes = [bake.Rays([(D[k][s].v, D[k][s].t) for k in D if k not in ('mouth', 'eyes')]+(seat if s == 0 else [])) for s in (0, 1)]; bake.light = light; bake.FULL = bake._full(); A, tin, hit = bake_person(low, surf, scenes, size, over, rays); print(w['sex'], w['top'][0], 'picture filled %.2f' % used, {k: len(v['t']) for k, v in lo.items()}, flush=True)
    X.lo, X.low, X.jobs, X.U, X.scenes, X.E = lo, low, jobs, U, scenes, bake_person.E; return X, D, A, tin

# ---------------------------------------------------------------- what the game loads
HAIRS = ['short01', 'short02', 'short04', 'long01', 'afro01', 'ponytail01', 'bob02', 'braid01']; GRID, ROWS, LOCK = 4, 3, 256; WIDE, TALL = GRID*CELL, ROWS*CELL+LOCK
def strands(v, uv, t, want, seen):
    """locks of hair with about `want` triangles. Every sheet is reduced on its own, so that its picture stays where it is; what is hardly seen goes first"""
    import pymeshlab as ml
    c = dance.pieces(len(v), t)[t[:, 0]]; own, c = np.unique(c, return_inverse=True); area = np.linalg.norm(np.cross(v[t[:, 1]]-v[t[:, 0]], v[t[:, 2]]-v[t[:, 0]]), axis=1); g = np.bincount(c, weights=area*seen**2); n = np.bincount(c); o = np.argsort(-g); few = np.minimum(n, 4); keep = o[np.cumsum(few[o]) <= want*.55]; keep = keep[np.cumsum(g[keep]) <= .995*g.sum()] if len(keep) > 3 else keep; share = g[keep]**.75; left = max(0, want-few[keep].sum()); V, X, T, k0 = [], [], [], 0
    for k, part in zip(keep, share/share.sum()):
        u, i = np.unique(t[c == k], return_inverse=True); i = i.reshape(-1, 3); a, x = v[u], uv[u]; goal = int(few[k]+left*part)
        if len(i) > goal: ms = ml.MeshSet(verbose=False); ms.add_mesh(ml.Mesh(vertex_matrix=a, face_matrix=i)); ms.meshing_decimation_quadric_edge_collapse(targetfacenum=goal, qualitythr=.2, preserveboundary=False, boundaryweight=2.5, optimalplacement=False, preservenormal=True); m = ms.current_mesh(); q, i = m.vertex_matrix(), m.face_matrix(); x = x[cKDTree(a).query(q)[1]]; a = q
        V.append(a); X.append(x); T.append(i+k0); k0 += len(a)
    return np.concatenate(V), np.concatenate(X), np.concatenate(T)
def locks(X, D, scenes, wants=(640, 180)):
    """the hair in two versions, as strips of a picture with gaps; the light on it is kept in its corners"""
    h = D['hair'][1]; J = X.P.J; c0 = np.array([0, J['head'][1]+.055, J['head'][2]+.012]); m = cloth.vnormals(h.v0, h.t)[h.t].mean(1); q = h.v0[h.t].mean(1); solid = bake.Rays([(D['skin'][1].v0, D['skin'][1].t), (h.v0, h.t)]); seen = np.maximum(bake.lit(solid, q, m, 16), bake.lit(solid, q, -m, 16))+.02; out = []
    for want in wants:
        v, uv, t = strands(h.v0, h.uv, h.t, want, seen); r = v-np.stack([np.zeros(len(v)), np.minimum(v[:, 1], c0[1]), np.where(v[:, 1] > c0[1]-.10, c0[2], c0[2]-.03)], 1); r = unit(r); n = cloth.vnormals(v, t); n *= np.where((n*r).sum(1) < 0, -1, 1)[:, None]; n = unit(.5*n+.75*r); w = np.zeros((len(v), 66)); k = sm(J['neck01'][1]-.035, J['neck01'][1]+.055, v[:, 1]); w[:, DI['head']] = k; w[:, DI['neck01']] = (1-k)*.35; w[:, DI['spine01']] = (1-k)*.65; P = [X.pose[s](v, n, w) for s in (0, 1)]
        out.append(dict(v0=v, n0=n, uv=uv, t=t, v=[p[0] for p in P], n=[p[1] for p in P], w=w, l=[np.clip(np.maximum(bake.lit(scenes[s], P[s][0]+P[s][1]*.004, P[s][1], 40), .16), 0, 1.9) for s in (0, 1)]))
    return out
def coarse(v, n, uv, t, a, count):
    """a part that has its picture already, once more with fewer triangles: every one of them takes its picture from one island of it, everything else (a) from the nearest place, so that nothing gapes where two islands meet"""
    v2, t2 = crowd.plain(v, t, count); v2, t2 = np.asarray(v2), np.asarray(t2); n2 = cloth.vnormals(v2, t2); isl = dance.pieces(len(v), t); mine = isl[t[:, 0]]; J, B = dance.near(v2, n2, v, t); far = lambda at, own: [np.array(z) for z in zip(*[one(p, m, k) for p, m, k in zip(v2[at], n2[at], own)])]
    def one(p, m, k): i = np.nonzero(mine == k)[0]; j, b = dance.near(p[None], m[None], v, t[i], k=12); return i[j[0]], b[0], np.linalg.norm((v[t[i[j[0]]]]*b[0][:, None]).sum(0)-p)
    c = np.c_[mine[J][t2], mine[dance.near(v2[t2].mean(1), unit(n2[t2].mean(1)), v, t)[0]]]; memo = {}
    def at(i, k):
        if (i, k) not in memo: memo[i, k] = one(v2[i], n2[i], k)
        return memo[i, k]
    own = np.array([min(set(r), key=lambda k: sum(at(i, k)[2] for i in f)) for f, r in zip(t2, c)]); pair, ix = np.unique(np.c_[t2.ravel(), np.repeat(own, 3)], axis=0, return_inverse=True); g = np.array([(uv[t[at(i, k)[0]]]*at(i, k)[1][:, None]).sum(0) for i, k in pair]); i = pair[:, 0]; return g, (a[t[J]]*B[:, :, None]).sum(1)[i], ix.reshape(-1, 3)
def unskin(X, v, n, w):
    """places and directions in the two poses -> the same in the pose everything is stored in, with two joints for every corner, the same two for both"""
    w = w@crowd.WC; i = np.argsort(-w, axis=1)[:, :2]; x = np.take_along_axis(w, i, 1); x /= np.maximum(x.sum(1), 1e-9)[:, None]; x[:, 0] = np.round(x[:, 0]*255)/255; x[:, 1] = 1-x[:, 0]; M0 = Rot.from_quat(crowd.BIND[0]).as_matrix(); Z = []
    for s in (0, 1): q, h = X.pose[s].q, X.pose[s].h; cp = crowd.fk(q[None], h[None])[0]*crowd.REST_HL; D = np.einsum('jab,jcb->jac', Rot.from_quat(q).as_matrix(), M0); Z.append((D, cp-np.einsum('jab,jb->ja', D, crowd.BP)))
    A = lambda s: (Z[s][0][i]*x[:, :, None, None]).sum(1); flat = np.minimum(np.linalg.det(A(0)), np.linalg.det(A(1))) < .55; x[flat] = [1, 0]; V, N = [], []
    for s in (0, 1): a = A(s); V.append(np.einsum('nab,nb->na', np.linalg.inv(a), v[s]-(Z[s][1][i]*x[:, :, None]).sum(1))); N.append(unit(np.einsum('nba,nb->na', a, n[s])))
    return V, N, i, x[:, 0]
FLAG = dict(top=1, low=2, hair=3, head=4, arms=4, cap=1); FAR = dict(head=360, arms=170, top=250, low=140, shoes=60, eyes=24, teeth=16, cap=60)          # the same people from further away
def person(root, i, C, rays=22):
    """-> picture and share of the person's colour (512), two versions [V, N, UV in the picture of all, joints, weight, flag, triangles, light], picture of the hair"""
    w = WHO[i]; X, D, A, tin = make(root, w, C, rays=rays); scenes = X.scenes; lod = [[], []]; x0, y0 = i % GRID*CELL, i//GRID*CELL; at = lambda uv: np.stack([(x0+uv[:, 0]*CELL)/WIDE, (y0+(1-uv[:, 1])*CELL)/TALL], 1)
    share = gaussian_filter(X.E, 2.5)          # the light that is in the picture; every pose says by its corners how much more or less of it there is
    def own(v, n, uv):
        y, x = np.clip((1-uv[:, 1])*CELL, 0, CELL-1).astype(int), np.clip(uv[:, 0]*CELL, 0, CELL-1).astype(int); e = share[y, x]; return [np.clip(np.maximum(bake.lit(scenes[s], v[s]+n[s]*.004, n[s], 64), .10)/np.maximum(e, .08), .45, 1.7) for s in (0, 1)]
    for (k, _), (ix, t, uv) in zip(X.jobs, X.U):
        q = X.lo[k]; v, n, W_ = [a[ix] for a in q['v']], [a[ix] for a in q['n']], q['w'][ix]; l = own(v, n, uv) if k not in ('teeth', 'eyes') else [np.ones(len(ix))]*2; o_, u_ = (q[z][ix] if z in q else np.zeros(len(ix)) for z in ('o', 'under')); l = [np.maximum(e, .95*sm(.4, .9, o_)) for e in l]; v = [a-b*(.007*u_)[:, None] for a, b in zip(v, n)]; fl = lambda o, e=.46: np.where(o > e, 3, FLAG[k]) if k == 'head' else FLAG.get(k, 0); lod[0].append((k, v, n, at(uv), W_, t, l, fl(q['o'][ix]) if k == 'head' else FLAG.get(k, 0)))          # skin with hair over it takes the colour of the hair
        a = np.c_[W_, v[0], v[1], n[0], n[1], l[0], l[1]]; a = np.c_[a, o_, u_]; u2, b, t2 = coarse(swell(q['v0'][ix], X.c) if k == 'head' else q['v0'][ix], q['n0'][ix], uv, t, a, FAR[k]); m = [unit(b[:, 72:75]), unit(b[:, 75:78])]; lod[1].append((k, [b[:, 66+3*s:69+3*s]-m[s]*(.016*b[:, 81])[:, None] for s in (0, 1)], m, at(u2), b[:, :66], t2, [b[:, 78], b[:, 79]], fl(b[:, 80], .16)))
    lock = None
    if 'hair' in D:
        z = HAIRS.index(w['hair']); u0, v0 = z*LOCK, ROWS*CELL
        for L, h in zip(lod, locks(X, D, scenes)): L.append(('hair', h['v'], h['n'], np.stack([(u0+3+h['uv'][:, 0]*(LOCK-6))/WIDE, (v0+3+(1-h['uv'][:, 1])*(LOCK-6))/TALL], 1), h['w'], h['t'], h['l'], 3))
        m = X.him; S = LOCK-6; a = np.asarray(Image.fromarray(np.clip(m[..., 1]*255, 0, 255).astype(np.uint8)).resize((S, S), Image.BOX)).astype(float)/255; l = np.asarray(Image.fromarray((m[..., 0]*m[..., 1]).astype(np.float32)).resize((S, S), Image.BOX))/np.maximum(a, .04); j = distance_transform_edt(a < .10, return_distances=False, return_indices=True); l = l[j[0], j[1]]; l = l/np.median(l[a > .5]); lock = np.pad(np.dstack([np.clip(.42*l**.62, .14, 1), np.clip((a-.30)*2.0+.5, 0, 1)]), ((3, 3), (3, 3), (0, 0)), mode='edge')
    out = []
    for L in lod:
        V, N, U, I, B, F, T, E = [], [], [], [], [], [], [], []; o = 0
        for k, v, n, uv, W_, t, l, f in L: a, b, j, x = unskin(X, v, n, W_); V.append(np.stack(a, 1)); N.append(np.stack(b, 1)); U.append(uv); I.append(j); B.append(x); F.append(np.broadcast_to(f, len(uv))); T.append(t+o); E.append(np.stack(l, 1)); o += len(uv)
        out.append([np.concatenate(a) for a in (V, N, U, I, B, F, T, E)])
    print(i, w['sex'], w['top'][:2], 'triangles', [len(o[6]) for o in out], 'corners', [len(o[0]) for o in out], 'most apart %.3f' % np.linalg.norm(out[0][0][:, 1]-out[0][0][:, 0], axis=1).max(), flush=True); return A, tin, out, lock, w['hair']
def torn(L, C, s, own):
    """how much shape s of a person tears in every clip: edges that get twice as long and more than 6 cm longer than in the clip it was made for"""
    V, _, _, I, B, _, T, _ = L; V = V[:, s]; W_ = np.stack([B, 1-B], 1); e = np.unique(np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1), axis=0); M0 = Rot.from_quat(crowd.BIND[0]).as_matrix(); out = {}
    def edge(q, h): D = np.einsum('jab,jcb->jac', Rot.from_quat(q).as_matrix(), M0); t = crowd.fk(q[None], h[None])[0]*crowd.REST_HL-np.einsum('jab,jb->ja', D, crowd.BP); v = np.einsum('nab,nb->na', (D[I]*W_[:, :, None, None]).sum(1), V)+(t[I]*W_[:, :, None]).sum(1); return np.linalg.norm(v[e[:, 0]]-v[e[:, 1]], axis=1)
    q, h = C[own]; l0 = edge(q[len(q)//2], h[len(q)//2])
    for n, (q, h) in C.items(): g = np.max([edge(q[f], h[f]) for f in np.linspace(0, len(q)-1, 5).astype(int)], 0); b = (g > l0+.06) & (g > 2*l0); out[n] = (int(b.sum()), float((g-l0).max()))
    return out
HIGH = ('sit10', 'sit11', 'sit12', 'sit13', 'sit14')          # captured on a high stool: on a folding seat they would hover
def together(parts, C, kinds, dst, name='fans_60'):
    A = np.zeros((TALL, WIDE, 4), np.float32); A[..., 3] = 1; K = Pack(people={}, uv=1)
    for i, (a, tin, L, lock, hair) in sorted(parts.items()):
        x, y = i % GRID*CELL, i//GRID*CELL; k = distance_transform_edt(a.max(2) <= 0, return_distances=False, return_indices=True); A[y:y+CELL, x:x+CELL, :3] = a[k[0], k[1]]; A[y:y+CELL, x:x+CELL, 3] = 1-tin[k[0], k[1]]*.5
        if lock is not None: x = HAIRS.index(hair)*LOCK; A[ROWS*CELL:, x:x+LOCK, :3] = lock[..., :1]; A[ROWS*CELL:, x:x+LOCK, 3] = .5*lock[..., 1]
        w = WHO[i]; b = torn(L[0], C, 0, w['sit']); fit = [n for n in C if kinds[n] == 0 and n not in HIGH and b[n][0] <= 16 and b[n][1] < .16]; u = torn(L[0], C, 1, w['up']); print(i+8, 'sits well in', fit, 'claps', [b[n][0] for n in C if kinds[n] == 1], 'stands', {n: u[n] for n in C if kinds[n] == 2}); K.h['meta']['people'][i+8] = dict(sex=w['sex'], own=w['sit'], fit=fit)
        for l, (V, N, U, I, B, F, T, E) in enumerate(L):
            u, first = np.unique(T.ravel(), return_index=True); o = u[np.argsort(first)]; inv = np.zeros(len(V), int); inv[o] = np.arange(len(o)); T = inv[T.ravel()]; V, N, U, I, B, F, E = (z[o] for z in (V, N, U, I, B, F, E)); T = np.maximum.accumulate(np.r_[-1, T[:-1]])+1-T          # corners in the order of their first use, every index as the distance to the next new one
            r = lambda v, s, n: np.round(v/s*n)/n*s; n = f'{i+8}_{l}_'; K.add(n+'p', r(V[:, 0], 1.5, 4096), 'i2', 3, 1.5); K.add(n+'d', r(V[:, 1]-V[:, 0], .5, 1024), 'i2', 3, .5)
            for z, m in ((0, 'n'), (1, 'm')): K.add(n+m, np.concatenate([np.round(N[:, z]*32)/32, np.round(E[:, z:z+1]*32)/64], 1), 'i1', 4, 1.0)
            K.add(n+'uv', np.round(U*[WIDE*8, TALL*8])/[WIDE*8, TALL*8], 'u2', 2, 1.0); K.add(n+'w', np.stack([I[:, 0], I[:, 1], np.round(B*255), F], 1), 'u1', 4); K.add(n+'i', T, 'u2', 1)
    Image.fromarray((np.dstack([np.clip(skin.srgb(A[..., :3]), 0, 1), A[..., 3]])*255+.5).astype(np.uint8), 'RGBA').save(f'{dst}/{name}.webp', quality=88, alpha_quality=88, method=6, exact=True); print('bytes', K.save(f'{dst}/{name}.json'), os.path.getsize(f'{dst}/{name}.webp'))
STAFF = [*range(8), *range(20, 24)]
def staff(src, picture_, dst, cell=352, name='staff_60'):
    """the people at the court (crowd.py, crowdlook.py: substitutes, coach, photographers) and the clips, without the old spectators; their picture is no larger than the game shows it"""
    M, raw = unpack(src); h = json.loads(json.dumps(M)); from pack import T as KIND; kind = {b: a for a, b in KIND.items()}; import base64, gzip, struct
    r = gzip.decompress(base64.b64decode(json.load(open(src))['gz'])); head = json.loads(r[4:4+struct.unpack('<I', r[:4])[0]])['a']; h['people'] = [p if p[0] in STAFF else 0 for p in M['people']][:24]; K = Pack(**h); g, c = 4, 3
    for k, e in head.items():
        b = k.split('_'); who = int(b[0]) if len(b) == 3 and b[0].isdigit() else -1
        if who >= 0 and who not in STAFF: continue
        v = raw(k); s = e.get('s')
        if who >= 0 and b[2] == 'uv': z = STAFF.index(who); u = v.reshape(-1, 2)/65535.*s*6-[who % 6, who//6]; v = np.stack([(z % g+u[:, 0])/g, (z//g+u[:, 1])/c], 1); K.add(k, v, 'u2', 2, s); continue
        dt = kind[e['t']]; K.add(k, v if s is None else v.astype(float)/np.iinfo(dt).max*s, dt, e['n'], s)
    im = Image.open(picture_).convert('RGBA'); q = im.width//6; out = np.zeros((c*cell, g*cell, 4), np.uint8)
    for z, who in enumerate(STAFF):
        a = np.asarray(im.crop((who % 6*q, who//6*q, who % 6*q+q, who//6*q+q))).astype(np.float32)/255; a = np.dstack([skin.lin(a[..., :3]), a[..., 3]]); a = np.stack([np.asarray(Image.fromarray(a[..., j]).resize((cell, cell), Image.LANCZOS)) for j in range(4)], 2); out[z//g*cell:z//g*cell+cell, z % g*cell:z % g*cell+cell] = (np.clip(np.dstack([skin.srgb(np.clip(a[..., :3], 0, 1)), a[..., 3]]), 0, 1)*255+.5).astype(np.uint8)
    Image.fromarray(out, 'RGBA').save(f'{dst}/{name}.webp', quality=90, alpha_quality=90, method=6, exact=True); print('staff', out.shape, 'bytes', K.save(f'{dst}/{name}.json'), os.path.getsize(f'{dst}/{name}.webp'))
def main():
    import pickle
    from multiprocessing import Pool
    root, src, dst = sys.argv[1:4]; C = stage(src); kinds = {c[0]: c[1] for c in unpack(src)[0]['clips']}; only = [int(x) for x in sys.argv[4].split(',')] if len(sys.argv) > 4 else range(len(WHO)); tmp = dst+'/fans_parts'; os.makedirs(tmp, exist_ok=True); global _one
    def _one(i): pickle.dump(person(root, i, C), open(f'{tmp}/{i}.pkl', 'wb'))
    with Pool(4) as p: p.map(_one, only, chunksize=1)
    together({i: pickle.load(open(f'{tmp}/{i}.pkl', 'rb')) for i in range(len(WHO)) if os.path.exists(f'{tmp}/{i}.pkl')}, C, kinds, dst)
if __name__ == '__main__': main()
