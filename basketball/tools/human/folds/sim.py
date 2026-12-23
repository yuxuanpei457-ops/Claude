"""What the uniform does in a pose: bend body and cloth as the game does, then let the cloth settle around the bent body."""
import sys, pickle, time, json, os
import numpy as np
sys.path.insert(0, '/home/user/Claude/basketball/tools/human')
import cloth, settle
from cloth import SDF, sm, boundary_loops, vnormals, edges_of, bends_of, _drape
from garments import kit_levels
from people import top4
from rig import DI, DEF
from scipy.spatial import cKDTree
KEY = 'gaoxiang'
def base(key=KEY):
    f = fos.environ.get('FOLDS','.')+'/{key}_base.pkl'
    if os.path.exists(f): return pickle.load(open(f, 'rb'))
    c = pickle.load(open('/tmp/human_cache/chars.pkl', 'rb'))[key]; P = c['P']; z = np.load(f'/tmp/human_cache/{key}_kit.npz', allow_pickle=True); K = c['kit']; H = P.H; L = kit_levels(P.J, H)
    o = dict(H=H, bv=P.bv, bt=P.bt, bw=P.bw, bind=P.bind, rest=P.rest, tR=P.tR, jx=z['jx'], jt=z['jt'], sx=z['sx'], st=z['st'], kv=K.v, kn=K.n, kuv=K.uv, kt=K.t, kw=K.w, kk=K.tag['k'], L=L, J={a: np.array(b) for a, b in P.J.items()} if isinstance(P.J, dict) else {a: np.array(P.J[a]) for a in ('upperarm01.L', 'clavicle.L', 'neck01', 'spine05', 'upperleg01.L', 'lowerleg01.L')})
    pickle.dump(o, open(f, 'wb')); return o

class Suit:
    def __init__(s, B):
        s.B = B; H = B['H']; k = B['L']['k']; w = B['L']['waist']; s.k = k
        s.bi, s.bx = top4(B['bw']); arm = B['bw'][:, [i for i, d in enumerate(DEF) if any(d.startswith(q) for q in ('lowerarm', 'wrist', 'finger', 'metacarpal'))]].sum(1); head = B['bv'][:, 1] > B['J']['neck01'][1]+.06*k; low = B['bv'][:, 1] < B['J']['lowerleg01.L'][1]-.16*k
        bad = (arm > .5) | head | low; t = B['bt'][~bad[B['bt']].any(1)]; u, inv = np.unique(t, return_inverse=True); s.su, s.st = u, inv.reshape(t.shape)
        s.G = []
        for nm, x, t in (('j', B['jx'], B['jt']), ('s', B['sx'], B['st'])):
            i = cKDTree(B['kv']).query(x)[1]; W = B['kw'][i]; wi, wx = top4(W); e, _, _ = edges_of(t); b = bends_of(t); rng = np.random.default_rng(3); e = e[rng.permutation(len(e))]; b = b[rng.permutation(len(b))]; el = np.linalg.norm(x[e[:, 0]]-x[e[:, 1]], axis=1); bl = np.linalg.norm(x[b[:, 0]]-x[b[:, 1]], axis=1); pin = np.zeros(len(x), bool)
            if nm == 'j':
                for l in boundary_loops(t):
                    if x[l][:, 1].mean() < w+.03*k: pin[l] = True
            else: pin = x[:, 1] > w-.036*k
            s.G.append(dict(nm=nm, x=x, t=t, wi=wi, wx=wx, e=e, el=el, b=b, bl=bl, pin=pin, side=None))
    def pose(s, Q):
        """the body and the cloth as the game bends them (metres, hips where they are)"""
        B = s.B; H = B['H']; M = settle.matrices(Q, B['bind']/H, B['rest']/H, B['tR']); f = lambda v, wi, wx: settle.bend(v/H, wi, wx, M)*H
        return M, f
    def run(s, Q, steps=160, iters=14, g=6.0, res=.008, only=None):
        B = s.B; M, f = s.pose(Q); bv = f(B['bv'], s.bi, s.bx)[s.su]; o = {}; k = s.k
        lb = [f(q['x'], q['wi'], q['wx']) for q in s.G]; A = np.concatenate(lb); lo, hi = A.min(0)-.05, A.max(0)+.05; sdf = SDF(bv, s.st, lo, hi, res, smooth=.004); jersey = None
        for q, x0 in zip(s.G, lb):
            if only and q['nm'] not in only: continue
            n0 = vnormals(x0, q['t']); eps = np.full(len(x0), .0055 if q['nm'] == 'j' else .006); w = np.where(q['pin'], 0., 1.); x = x0.copy(); d = sdf(x); m = (d < eps) & ~q['pin']
            x[m] += sdf.grad(x[m])*(eps-d)[m][:, None]; x = _drape(x.copy(), w, q['e'], q['el'], 1.0, .55 if q['nm'] == 'j' else .5, q['b'], q['bl'], .10 if q['nm'] == 'j' else .20, sdf.f, sdf.lo, sdf.h, eps, np.zeros(len(x)), g, steps, iters, .965, 1/90, 1.02)
            x = cloth.smooth(x, q['t'], 1, .5, fixed=q['pin'], keep=True); o[q['nm']] = dict(lbs=x0, n=n0, x=x)
        return o, bv
