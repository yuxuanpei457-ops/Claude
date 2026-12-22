"""One dressed human: shape + skeleton + fitted parts, everything normalised to metres with the shoe soles on y = 0."""
import os
import numpy as np
from scipy.spatial import cKDTree
from mh import *
from rig import *
import cloth

tri = cloth.tri
_mh = {}
def load(root):
    if root not in _mh:
        m = _mh[root] = MH(root); m.W = skin_weights(m, len(m.base.v)); f = m.base.faces_of('^body$'); m.bq, m.bquv = m.base.q[f], m.base.quv[f]
        m.bodyv = np.unique(m.bq)
    return _mh[root]

def split(q, quv):
    """one vertex per (position, uv) pair -> (position index, uv index, new quads)"""
    key = q.ravel().astype(np.int64)*1000003+quv.ravel(); _, ix, inv = np.unique(key, return_index=True, return_inverse=True)
    return q.ravel()[ix], quv.ravel()[ix], inv.reshape(q.shape)

class Part:
    """v, n (k,3)  uv (k,2)  w (k,66)  t (m,3) and a few tags"""
    def __init__(self, name, v, n, uv, w, t, **k): self.name, self.v, self.n, self.uv, self.w, self.t, self.tag = name, v, n, uv, w, t, k
    def sub(self, keep):
        """keep the triangles flagged in `keep`"""
        t = self.t[keep]; u, inv = np.unique(t, return_inverse=True)
        return Part(self.name, self.v[u], self.n[u], self.uv[u], self.w[u], inv.reshape(t.shape), **self.tag)

class Person:
    def __init__(self, root, targets, H, shoes='clothes/shoes06'):
        m = self.m = load(root); self.root, self.H = root, H
        self.hv = m.shape(targets); self.shoes = shoes
        low = Proxy(root, shoes).fit(self.hv)[:, 1].min() if shoes else self.hv[m.bodyv, 1].min()
        top = self.hv[m.bodyv, 1].max(); self.s = H/(top-low); self.y0 = low
        self.v = self.N(self.hv); r = self.rig = Rig(m, self.hv)
        self.bind, self.rest, self.tR = self.N(r.bind), self.N(r.rest), r.tR
        # the T-pose stands on the same floor: legs straight, soles flat
        self.headtop = self.N(r.headtop)
        t = tri(m.bq); self.nrm = cloth.vnormals(self.v, t)
        mp = -np.ones(len(self.v), int); mp[m.bodyv] = np.arange(len(m.bodyv)); self.bv, self.bt = self.v[m.bodyv], mp[t]; self.bw = m.W[m.bodyv]
        self.J = {n: self.bind[i] for n, i in DI.items()}
        self._tree = None
    def __getstate__(self): d = dict(self.__dict__); d.pop('m'); d['rig'] = None; d['tip'], d['faxis'] = self.rig.tip, self.rig.faxis; return d
    def __setstate__(self, d): self.__dict__.update(d); self.m = load(self.root)
    def N(self, p): return (np.asarray(p)-[0, self.y0, 0])*self.s

    def body(self, hide=()):
        """the bare skin; hide: base mesh vertices covered by clothes"""
        m = self.m; q, quv = m.bq, m.bquv
        if len(hide): h = np.zeros(len(self.v), bool); h[np.asarray(list(hide))] = True; k = ~h[q].any(1); q, quv = q[k], quv[k]
        a, b, qi = split(q, quv); return Part('body', self.v[a], self.nrm[a], m.base.uv[b], m.W[a], tri(qi), src=a)

    def wear(self, rel, lift=0.0):
        """a MakeHuman proxy (shoes, hair, suit, eyes ...) fitted to this body"""
        P = Proxy(self.root, rel); M = P.mesh; pv = self.N(P.fit(self.hv)); pn = cloth.vnormals(pv, tri(M.q))
        if lift: pv = pv+pn*lift
        w = (self.m.W[P.ref]*P.w[:, :, None]).sum(1); s = w.sum(1); w[s < 1e-6] = self.m.W[P.ref[s < 1e-6, 0]]; w = np.maximum(w, 0); w /= np.maximum(w.sum(1), 1e-9)[:, None]
        a, b, qi = split(M.q, M.quv); return Part(P.name, pv[a], pn[a], M.uv[b], w[a], tri(qi), delete=P.delete, src=a)

    def skin_transfer(self, p, k=6, r=0.05, allow=None):
        """weights for free cloth points: distance-weighted average of the nearest skin points"""
        ok = np.arange(len(self.bv)) if allow is None else np.nonzero(allow)[0]
        d, i = cKDTree(self.bv[ok]).query(p, k=k); g = 1/np.maximum(d, 1e-4)**2; w = (self.bw[ok[i]]*g[:, :, None]).sum(1); return w/w.sum(1)[:, None]

def smooth_weights(w, t, it=6, lam=0.6):
    w = cloth.smooth(w, t, it, lam); w = np.maximum(w, 0); return w/w.sum(1)[:, None]

def top4(w):
    """(n,4) bone indices and weights that sum to 1"""
    i = np.argsort(-w, axis=1)[:, :4]; x = np.take_along_axis(w, i, 1); x[x < 0.004] = 0; x /= x.sum(1)[:, None]; i[x == 0] = 0
    return i, x

def dump(parts, path, tex):
    """debug: one JSON the viewer can read. tex: {part name: dict(tex=..., alpha=..., ...)}"""
    import json
    out = []
    for p in parts:
        k = tex.get(p.name, {}); out.append(dict(name=p.name, pos=np.round(p.v, 5).ravel().tolist(), nor=np.round(p.n, 3).ravel().tolist(), uv=np.round(p.uv, 5).ravel().tolist(), idx=p.t.ravel().tolist(), **k))
    json.dump({'parts': out}, open(path, 'w'))
