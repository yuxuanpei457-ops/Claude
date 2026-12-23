"""MakeHuman data access: base mesh, shape targets, skeleton, skin weights, fitted clothes and hair.

All data comes from the MakeHuman system assets, released by the MakeHuman community under CC0
(https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html).
The directory given to MH() is the `data` folder of a MakeHuman install, for example from the Ubuntu
package `makehuman-data` (usr/share/makehuman/data)."""
import json, os, re
import numpy as np


def unpack_strings(text, index):
    text = text.tobytes().decode('ascii')
    out, last = [], None
    for i in index:
        if last is not None: out.append(text[last:i])
        last = i
    if last is not None: out.append(text[last:])
    return out


class Mesh:
    """verts (n,3), quads (m,4) into verts, uvs (k,2), quv (m,4) into uvs, groups per face"""
    def __init__(self, path):
        z = np.load(path, allow_pickle=True)
        self.v = z['coord'].astype(np.float64)
        self.q = z['fvert'].astype(np.int64)
        self.uv = z['texco'].astype(np.float64) if 'texco' in z.files else None
        self.quv = z['fuvs'].astype(np.int64) if 'fuvs' in z.files else None
        self.group = z['group'].astype(np.int64)
        self.gnames = unpack_strings(z['fgstr'], z['fgidx'])

    def faces_of(self, pattern):
        ids = [i for i, n in enumerate(self.gnames) if re.search(pattern, n)]
        return np.nonzero(np.isin(self.group, ids))[0]


class MH:
    def __init__(self, root):
        self.root = root
        self.base = Mesh(os.path.join(root, '3dobjs/base.npz'))
        self._t = np.load(os.path.join(root, 'targets.npz'), allow_pickle=True); self._pid = os.getpid()
        self.tnames = sorted({re.sub(r'\.(index|vector)$', '', n)[len('targets/'):] for n in self._t.files if not n.endswith('.license')})
        self.skel = json.load(open(os.path.join(root, 'rigs/default.mhskel')))
        self.weights = json.load(open(os.path.join(root, 'rigs/default_weights.mhw')))['weights']
        self._cache = {}

    # ---- shape ----
    def target(self, name):
        """(vertex indices, offsets) of one shape target; offsets are stored in thousandths"""
        if name not in self._cache:
            k = 'targets/' + name
            if self._pid != os.getpid(): self._t = np.load(os.path.join(self.root, 'targets.npz'), allow_pickle=True); self._pid = os.getpid()          # a worker needs its own place in the open file
            v = self._t[k + '.vector']
            self._cache[name] = (self._t[k + '.index'].astype(np.int64), v.astype(np.float64) * (1e-3 if v.dtype.kind == 'i' else 1.0))
        return self._cache[name]

    def has(self, name):
        return ('targets/' + name + '.index') in self._t.files

    def macro(self, gender='male', age=0.5, muscle=0.5, weight=0.5, height=0.5, proportions=0.5, race=(1/3, 1/3, 1/3)):
        """MakeHuman's own macro sliders -> {target: weight}. age 0.19 is 11 years, 0.5 is 25, 1.0 is 90"""
        tri = lambda x: (max(0.0, 1-2*x), 1-abs(2*x-1), max(0.0, 2*x-1))
        mu = dict(zip(('minmuscle', 'averagemuscle', 'maxmuscle'), tri(muscle)))
        we = dict(zip(('minweight', 'averageweight', 'maxweight'), tri(weight)))
        hi = dict(zip(('minheight', None, 'maxheight'), tri(height)))
        pr = dict(zip(('uncommonproportions', None, 'idealproportions'), tri(proportions)))
        old = max(0.0, 2*age-1); child = min(1.0, max(0.0, (.5-age)/.3125)); ages = {'child': child, 'young': 1-old-child, 'old': old}
        out = {}
        def add(n, w):
            if w > 1e-6 and self.has(n): out[n] = out.get(n, 0)+w
        for ag, aw in ages.items():
            for r, rw in zip(('caucasian', 'african', 'asian'), race): add(f'macrodetails/{r}-{gender}-{ag}', aw*rw)
            for m, mw in mu.items():
                for w, ww in we.items():
                    k = aw*mw*ww
                    add(f'macrodetails/universal-{gender}-{ag}-{m}-{w}', k)
                    for h, hw in hi.items():
                        if h: add(f'macrodetails/height/{gender}-{ag}-{m}-{w}-{h}', k*hw)
                    for p, pw in pr.items():
                        if p: add(f'macrodetails/proportions/{gender}-{ag}-{m}-{w}-{p}', k*pw)
        return out

    def shape(self, targets):
        v = self.base.v.copy()
        for n, w in targets.items():
            i, d = self.target(n); v[i] += d*w
        return v

    # ---- skeleton ----
    def joints(self, v):
        return {k: v[np.asarray(ix)].mean(0) for k, ix in self.skel['joints'].items()}

    def bone_order(self):
        B, order, done = self.skel['bones'], [], set()
        def go(b):
            if b in done: return
            if B[b]['parent']: go(B[b]['parent'])
            done.add(b); order.append(b)
        for b in B: go(b)
        return order


class Proxy:
    """clothes, hair, eyes ...: a mesh whose vertices are pinned to three vertices of the human (.mhclo)"""
    def __init__(self, root, rel):
        d = os.path.join(root, rel); name = os.path.basename(rel)
        self.name, self.dir = name, d
        self.mesh = Mesh(os.path.join(d, name + '.npz'))
        self.scale, ref, w, off, self.delete = {}, [], [], [], []
        mode = None
        for l in open(os.path.join(d, name + '.mhclo'), encoding='utf-8'):
            a = l.split('#')[0].split()
            if not a: continue
            if a[0] == 'verts': mode = 'v'; continue
            if a[0] == 'delete_verts': mode = 'd'; continue
            if a[0] in ('x_scale', 'y_scale', 'z_scale'): self.scale[a[0][0]] = (int(a[1]), int(a[2]), float(a[3])); continue
            num = re.match(r'^-?\d', a[0])
            if mode == 'v' and num:
                if len(a) == 1: ref.append([int(a[0])]*3); w.append([1, 0, 0]); off.append([0, 0, 0])
                else: ref.append([int(x) for x in a[:3]]); w.append([float(x) for x in a[3:6]]); off.append([float(x) for x in a[6:9]])
            elif mode == 'd' and num:
                toks = ' '.join(a).replace(' - ', '-').split()
                for t in toks:
                    if '-' in t: s, e = t.split('-'); self.delete += list(range(int(s), int(e)+1))
                    else: self.delete.append(int(t))
            elif a[0] == 'weights': mode = None
        self.ref, self.w, self.off = np.array(ref), np.array(w), np.array(off)
        assert len(self.ref) == len(self.mesh.v), (name, len(self.ref), len(self.mesh.v))

    def fit(self, hv):
        s = np.ones(3)
        for k, c in zip('xyz', range(3)):
            if k in self.scale: a, b, den = self.scale[k]; s[c] = abs(hv[a, c]-hv[b, c])/den
        return (hv[self.ref]*self.w[:, :, None]).sum(1)+self.off*s
