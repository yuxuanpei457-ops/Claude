"""骨架：绑定矩阵和自然下垂的中立偏移。"""
import numpy as np
from human import PARENT, SIDE, nrm

CORE = ['root', 'hip', 'spine', 'chest', 'neck', 'head', 'clavL', 'armL', 'foreL', 'handL', 'clavR', 'armR', 'foreR', 'handR', 'legL', 'shinL', 'footL', 'toeL', 'legR', 'shinR', 'footR', 'toeR']


class Rig:
    def __init__(self, H):
        self.H = H; self.b = []; self.i = {}; I = np.eye(3)
        for n in CORE: self.add(n, PARENT[n], H.J[n], H.R.get(n, I))
    def add(self, n, parent, pos, R=None, at=None):
        """pos 绑定位置（世界）；at 若给出，则为中立姿势下相对父骨骼的偏移（武器这类单独摆放的部件用）"""
        R = np.eye(3) if R is None else R; pos = np.asarray(pos, float); q = self.i.get(parent, -1)
        t = np.asarray(at, float) if at is not None else (self.b[q]['R'].T @ (pos - self.b[q]['J']) if q >= 0 else pos); self.i[n] = len(self.b); self.b.append(dict(n=n, p=q, t=t, R=R, J=pos)); return self
    def face(self, f):
        """眼皮和眉毛各一根小骨头，眨眼、皱眉用"""
        for (s, k), n in zip(SIDE, (0, 1)): self.add('lid' + s, 'head', np.array([k * f.ex, f.ey, float(f.ball(np.array([k * f.ex]), np.array([f.ey]))[0])]) * f.u + f.O); self.add('brow' + s, 'head', np.array([k * (f.pb['browin'] + f.pb['browl'] * 0.45), f.ey + f.pb['browy'], 0.105]) * f.u + f.O)
        return self
    def grip(self, s):
        J = self.H.J; g = np.mean([J[f'f{i}{k}{s}'] for i in '234' for k in '123'], 0); return self.H.R[f'hand{s}'].T @ (g - J[f'hand{s}'])
    def weapon(self, n='wep', s='R', o=(-3.0, 1.0, 0), off=(0, 0, 0)):
        """武器骨骼：绑定在远处 o，中立姿势时落在手心"""
        return self.add(n, f'hand{s}', o, None, self.grip(s) + np.asarray(off, float))
    def chain(self, names, parent, pts):
        for n, p in zip(names, pts): self.add(n, parent, p); parent = n
        return self
    def skirt(self, n, y0, y1, r0, r1, c=(0, 0.01), segs=2, prefix='sk'):
        from math import sin, cos, pi
        for k in range(n):
            a = k / n * 2 * pi; d = np.array([sin(a), 0, cos(a)]); p0 = np.array([c[0], y0, c[1]]) + d * r0; p1 = np.array([c[0], y0 + (y1 - y0) * 0.48, c[1]]) + d * (r0 + (r1 - r0) * 0.5); self.add(f'{prefix}{k}a', 'hip', p0)
            if segs > 1: self.add(f'{prefix}{k}b', f'{prefix}{k}a', p1)
        return self
    def json(self):
        r = lambda a: [round(float(x), 5) for x in np.asarray(a).ravel()]; return [dict(n=b['n'], p=b['p'], t=r(b['t']), b=r(np.concatenate([b['R'], b['J'][:, None]], 1))) for b in self.b]
