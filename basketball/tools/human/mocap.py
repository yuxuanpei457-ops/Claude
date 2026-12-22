"""CMU motion capture -> clips for the game's 22 joints.

Every joint is stored as its rotation away from the T-pose (the first frame of each file), in a frame that travels with the
player: origin on the floor below the hips, +z the way the body faces, +x to its left.
"The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217."
BVH conversion: github.com/una-dinosauria/cmu-mocap."""
import os
import numpy as np
from scipy.spatial.transform import Rotation as Rot
from scipy.signal import butter, filtfilt
from rig import CTRL, CPAR
SRC = ['Hips', 'LowerBack', 'Spine', 'Spine1', 'Neck1', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase']

def read_bvh(path):
    names, par, off, ch = [], [], [], []; stack = []; it = iter(open(path)); end = False
    for l in it:
        a = l.split()
        if not a: continue
        if a[0] in ('ROOT', 'JOINT'): names.append(a[1]); par.append(stack[-1] if stack else -1); off.append(None); ch.append([]); cur = len(names)-1
        elif a[0] == 'End': names.append(names[cur]+'_end'); par.append(cur); off.append(None); ch.append([]); cur = len(names)-1
        elif a[0] == '{': stack.append(cur)
        elif a[0] == '}': stack.pop(); cur = stack[-1] if stack else -1
        elif a[0] == 'OFFSET': off[cur] = [float(x) for x in a[1:4]]
        elif a[0] == 'CHANNELS': ch[cur] = a[2:]
        elif a[0] == 'Frames:': nf = int(a[1])
        elif a[0] == 'Frame': dt = float(a[2]); break
    D = np.array([l.split() for l in it if l.strip()], float)[:nf]; G, P = {}, {}; c = 0; n = len(D)
    R, T = [None]*len(names), [None]*len(names)
    for j in range(len(names)):
        k = len(ch[j]); d = D[:, c:c+k]; c += k; t = np.tile(np.array(off[j]), (n, 1)); r = Rot.identity(n)
        if k:
            pos = [i for i, x in enumerate(ch[j]) if x.endswith('position')]; rot = [i for i, x in enumerate(ch[j]) if x.endswith('rotation')]
            if pos: t = d[:, pos]
            r = Rot.from_euler(''.join(ch[j][i][0] for i in rot), d[:, rot], degrees=True)
        if par[j] < 0: R[j], T[j] = r, t
        else: p = par[j]; T[j] = T[p]+R[p].apply(t); R[j] = R[p]*r
    return dict(names=names, par=par, dt=dt, n=n, R={names[j]: R[j] for j in range(len(names))}, T={names[j]: T[j] for j in range(len(names))})

def lowpass(x, fps, cut, axis=0):
    b, a = butter(2, cut/(fps/2)); return filtfilt(b, a, x, axis=axis, padlen=min(30, len(x)-2))
def qcont(q):
    """no sign flips between neighbouring frames"""
    s = np.ones(len(q)); d = (q[1:]*q[:-1]).sum(-1); s[1:] = np.cumprod(np.where(d < 0, -1, 1)); return q*s[:, None]

class Clip:
    """fps 30; root (n,3) x, z in units of the T-pose hip height and yaw; hip (n,3) relative to the root; q (n,22,4) xyzw in the root frame"""
    pass

def load(path, fps=30, a=1, b=None, cut=9.0, face=None):
    """face: a fixed direction (degrees) for the travelling frame instead of the way the body faces"""
    B = read_bvh(path); f0 = 1/B['dt']; b = b or B['n']; R0 = {j: B['R'][j][0] for j in SRC}; T0 = {k: v[0] for k, v in B['T'].items()}; floor = min(T0['LeftToeBase'][1], T0['RightToeBase'][1])
    hipH = (T0['LeftUpLeg'][1]+T0['RightUpLeg'][1])/2-floor
    # the T-pose faces +z with the left arm on +x; if not, turn the whole take
    L = T0['LeftArm']-T0['RightArm']; yaw0 = np.arctan2(-L[2], L[0]); C = Rot.from_euler('y', -yaw0)
    sl = slice(max(a, 1), b); W = {j: (C*B['R'][j][sl])*(C*R0[j]).inv() for j in SRC}; P = {k: C.apply(v[sl]) for k, v in B['T'].items()}
    q = np.stack([qcont(lowpass(qcont(W[j].as_quat()), f0, cut)) for j in SRC], 1); q /= np.linalg.norm(q, axis=2)[:, :, None]; P = {k: lowpass(v, f0, cut)/hipH for k, v in P.items()}
    n = len(q); t = np.arange(0, (n-1)/f0, 1/fps); x = t*f0; i = np.floor(x).astype(int); w = (x-i); i1 = np.minimum(i+1, n-1); mix = lambda v: v[i]*(1-w).reshape((-1,)+(1,)*(v.ndim-1))+v[i1]*w.reshape((-1,)+(1,)*(v.ndim-1))
    q = mix(q); q /= np.linalg.norm(q, axis=2)[:, :, None]; P = {k: mix(v) for k, v in P.items()}; c = Clip(); c.name = os.path.basename(path)[:-4]; c.fps = fps; c.n = len(q)
    hip = (P['LeftUpLeg']+P['RightUpLeg'])/2; fwd = np.cross(P['LeftUpLeg']-P['RightUpLeg'], [0, 1, 0]); sh = np.cross(P['LeftArm']-P['RightArm'], [0, 1, 0]); f = fwd/np.linalg.norm(fwd, axis=1)[:, None]*.6+sh/np.linalg.norm(sh, axis=1)[:, None]*.4
    yaw = np.unwrap(np.arctan2(f[:, 0], f[:, 2])); yaw = lowpass(yaw, fps, 2.0) if c.n > 20 else yaw; rx, rz = [lowpass(hip[:, k], fps, 2.5) if c.n > 20 else hip[:, k] for k in (0, 2)]
    if face is not None: yaw = np.full(c.n, np.radians(face))
    fl = np.percentile(np.minimum(P['LeftToeBase'][:, 1], P['RightToeBase'][:, 1]), 4)-(T0['LeftToeBase'][1]-floor)/hipH; c.root = np.stack([rx, rz, yaw], 1); Y = Rot.from_euler('y', -yaw[:, None]); loc = lambda p: Y.apply(p-np.stack([rx, np.full(c.n, fl), rz], 1))
    c.q = np.stack([(Y*Rot.from_quat(q[:, j])).as_quat() for j in range(22)], 1)
    for j in range(22): c.q[:, j] = qcont(c.q[:, j])
    c.hip = loc(hip); c.P = {k: loc(v) for k, v in P.items()}; return c

def mirror(c):
    """the same take seen in a mirror: left and right swap"""
    m = Clip(); m.__dict__.update(c.__dict__); sw = [0, 1, 2, 3, 4, 5, 10, 11, 12, 13, 6, 7, 8, 9, 18, 19, 20, 21, 14, 15, 16, 17]; m.name = c.name+'m'; m.q = c.q[:, sw]*np.array([1, -1, -1, 1]); m.root = c.root*np.array([-1, 1, -1]); m.hip = c.hip*np.array([-1, 1, 1])
    S = lambda k: 'Right'+k[4:] if k.startswith('Left') else 'Left'+k[5:] if k.startswith('Right') else 'R'+k[1:] if k in ('LHipJoint', 'LThumb', 'LThumb_end', 'LHipJoint_end') else 'L'+k[1:] if k in ('RHipJoint', 'RThumb', 'RThumb_end') else k
    m.P = {S(k): v*np.array([-1, 1, 1]) for k, v in c.P.items()}; return m
