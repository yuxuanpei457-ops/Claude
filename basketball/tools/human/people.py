"""One dressed human: shape + skeleton + fitted parts, everything normalised to metres with the shoe soles on y = 0."""
import os
import numpy as np
from scipy.spatial import cKDTree
from mh import *
from rig import *
import cloth, shape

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
        p = Part(self.name, self.v[u], self.n[u], self.uv[u], self.w[u], inv.reshape(t.shape), **self.tag)
        if hasattr(self, 'v0'): p.v0 = self.v0[u]          # where the corners were before the body was bent
        return p

def relief(m, hv, k):
    """muscles stand out more: whatever rises above or falls below the average of its surroundings does so k times as much again
    (arms, legs, shoulders; the trunk half as much; hands, feet and head stay as they are)"""
    b, W = m.bodyv, m.W[m.bodyv]; mp = -np.ones(len(hv), int); mp[b] = np.arange(len(b)); t = mp[tri(m.bq)]; v = hv[b]; n = cloth.vnormals(v, t); g = lambda *a: sum(W[:, DI[x+s]] for x in a for s in ('.L', '.R'))
    d = ((v-cloth.smooth(v, t, 5))*n).sum(1)[:, None]; d = cloth.smooth(d-cloth.smooth(d, t, 25), t, 1)[:, 0]
    w = g('upperarm01', 'upperarm02', 'lowerarm01', 'upperleg01', 'upperleg02')+.7*g('lowerleg01')+.9*g('shoulder01')+.6*g('lowerleg02')+.7*g('clavicle', 'lowerarm02')+.5*sum(W[:, DI[x]] for x in ('spine05', 'spine04', 'spine03', 'spine02', 'spine01'))+.4*W[:, DI['neck01']]
    bare = np.clip(g('upperarm01', 'upperarm02', 'lowerarm01', 'lowerleg01')+.6*g('lowerarm02', 'shoulder01', 'lowerleg02'), 0, 1)          # what no cloth covers may show more of it
    out = hv.copy(); out[b] = v+n*(k*np.clip(w, 0, 1)*(1+.75*bare)*np.clip(d, -.12, .12))[:, None]; return out

class Person:
    def __init__(self, root, targets, H, shoes='clothes/shoes06', muscle=0.0, head=None, dome=0.0):
        m = self.m = load(root); self.root, self.H = root, H
        self.hv = m.shape(targets); self.shoes = shoes
        if muscle: self.hv = relief(m, self.hv, muscle)
        low = Proxy(root, shoes).fit(self.hv)[:, 1].min() if shoes else self.hv[m.bodyv, 1].min()
        if head: self.hv = shape.head(m, self.hv, H, low, head)
        if dome: self.hv = shape.dome(m, self.hv, dome)
        self.y0 = low; self.seat = None; self.settle()
    def settle(self):
        """everything that follows from the shape hv"""
        m = self.m; top = self.hv[m.bodyv, 1].max(); self.s = self.H/(top-self.y0); self.v = self.N(self.hv); r = self.rig = Rig(m, self.hv)
        self.bind, self.rest, self.tR = self.N(r.bind), self.N(r.rest), r.tR
        # the T-pose stands on the same floor: legs straight, soles flat
        self.headtop = self.N(r.headtop)
        t = tri(m.bq); self.nrm = cloth.vnormals(self.v, t)
        mp = -np.ones(len(self.v), int); mp[m.bodyv] = np.arange(len(m.bodyv)); self.bv, self.bt = self.v[m.bodyv], mp[t]; self.bw = m.W[m.bodyv]
        self.J = {n: self.bind[i] for n, i in DI.items()}
        self._tree = None
    def __getstate__(self):
        d = dict(self.__dict__); d.pop('m'); d['rig'] = None
        if self.rig: d['tip'], d['faxis'] = self.rig.tip, self.rig.faxis
        return d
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

    def skin_under(self, p, k=14):
        """weights of the exact skin point under each cloth point (continuous from triangle to triangle)"""
        tr = self.bt; c = self.bv[tr].mean(1); _, i = cKDTree(c).query(p, k=k); A, B, C = [self.bv[tr[i, j]] for j in range(3)]; q, b = closest(p[:, None], A, B, C)
        d = ((q-p[:, None])**2).sum(2); j = d.argmin(1); e = np.arange(len(p)); return (self.bw[tr[i[e, j]]]*b[e, j][:, :, None]).sum(1)

def closest(p, a, b, c):
    """closest point of triangles abc to p, and its barycentric weights (all arrays broadcast)"""
    ab, ac, ap = b-a, c-a, p-a; dot = lambda x, y: (x*y).sum(-1); d1, d2 = dot(ab, ap), dot(ac, ap); bp = p-b; d3, d4 = dot(ab, bp), dot(ac, bp); cp = p-c; d5, d6 = dot(ab, cp), dot(ac, cp)
    va, vb, vc = d3*d6-d5*d4, d5*d2-d1*d6, d1*d4-d3*d2; den = np.where(np.abs(va+vb+vc) < 1e-18, 1e-18, va+vb+vc); v, w = vb/den, vc/den; e = lambda n, d: np.clip(n/np.where(np.abs(d) < 1e-18, 1e-18, d), 0, 1)
    o = np.zeros_like(v); W = np.stack([1-v-w, v, w], -1); put = lambda m, x: np.where(m[..., None], np.stack(np.broadcast_arrays(*x), -1), W)
    t = e(d4-d3, (d4-d3)+(d5-d6)); W = put((va <= 0) & (d4-d3 >= 0) & (d5-d6 >= 0), (o, 1-t, t)); t = e(d2, d2-d6); W = put((vb <= 0) & (d2 >= 0) & (d6 <= 0), (1-t, o, t)); t = e(d1, d1-d3); W = put((vc <= 0) & (d1 >= 0) & (d3 <= 0), (1-t, t, o))
    W = put((d6 >= 0) & (d5 <= d6), (o, o, o+1)); W = put((d3 >= 0) & (d4 <= d3), (o, o+1, o)); W = put((d1 <= 0) & (d2 <= 0), (o+1, o, o)); return a*W[..., [0]]+b*W[..., [1]]+c*W[..., [2]], W

def smooth_weights(w, t, it=6, lam=0.6):
    w = cloth.smooth(w, t, it, lam); w = np.maximum(w, 0); return w/w.sum(1)[:, None]

def top4(w):
    """(n,4) bone indices and weights that sum to 1. The fifth weight is taken off the four that stay: a bone fades out before it
    is dropped, so neighbouring points never jump apart"""
    o = np.argsort(-w, axis=1)[:, :5]; x = np.take_along_axis(w, o, 1); i = o[:, :4].copy(); x = x[:, :4]-x[:, 4:]; x[x < 0.004] = 0; x /= x.sum(1)[:, None]; i[x == 0] = 0
    return i, x

def dump(parts, path, tex):
    """debug: one JSON the viewer can read. tex: {part name: dict(tex=..., alpha=..., ...)}"""
    import json
    out = []
    for p in parts:
        k = tex.get(p.name, {}); out.append(dict(name=p.name, pos=np.round(p.v, 5).ravel().tolist(), nor=np.round(p.n, 3).ravel().tolist(), uv=np.round(p.uv, 5).ravel().tolist(), idx=p.t.ravel().tolist(), **k))
    json.dump({'parts': out}, open(path, 'w'))
