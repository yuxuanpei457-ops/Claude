"""The game's skeleton, derived from MakeHuman's default rig.

Two layers:
  CTRL  22 joints the game animates (same order as before: hips, spine, neck, head, arms, legs)
  DEF   66 bones that actually bend the mesh: five spine bones, three neck bones, two bones per limb segment
        (so a turn of the wrist or the shoulder spreads along the limb instead of pinching the skin) and all finger joints
The mesh stays in MakeHuman's sculpted pose (arms half down). For every DEF bone we store the joint position in that pose
(`bind`), the joint position in a T-pose (`rest`) and the rotation from one to the other (`tq`): the game expresses every
pose as rotations away from the T-pose."""
import numpy as np

CTRL = ['Hips','Spine','Spine1','Spine2','Neck','Head','LeftShoulder','LeftArm','LeftForeArm','LeftHand','RightShoulder','RightArm','RightForeArm','RightHand',
        'LeftUpLeg','LeftLeg','LeftFoot','LeftToeBase','RightUpLeg','RightLeg','RightFoot','RightToeBase']
CPAR = [-1,0,1,2,3,4,3,6,7,8,3,10,11,12,0,14,15,16,0,18,19,20]
DEF, DPAR = [], []
def _add(n, p): DEF.append(n); DPAR.append(DEF.index(p) if p else -1)
_add('root', None); _add('spine05','root'); _add('spine04','spine05'); _add('spine03','spine04'); _add('spine02','spine03'); _add('spine01','spine02')
_add('neck01','spine01'); _add('neck02','neck01'); _add('neck03','neck02'); _add('head','neck03')
for S in ('.L','.R'):
    _add('clavicle'+S,'spine01'); _add('shoulder01'+S,'clavicle'+S); _add('upperarm01'+S,'shoulder01'+S); _add('upperarm02'+S,'upperarm01'+S)
    _add('lowerarm01'+S,'upperarm02'+S); _add('lowerarm02'+S,'lowerarm01'+S); _add('wrist'+S,'lowerarm02'+S)
    for f in range(1,6):
        for j in range(1,4): _add(f'finger{f}-{j}{S}', 'wrist'+S if j==1 else f'finger{f}-{j-1}{S}')
for S in ('.L','.R'):
    _add('upperleg01'+S,'root'); _add('upperleg02'+S,'upperleg01'+S); _add('lowerleg01'+S,'upperleg02'+S); _add('lowerleg02'+S,'lowerleg01'+S); _add('foot'+S,'lowerleg02'+S); _add('toe'+S,'foot'+S)
DI = {n: i for i, n in enumerate(DEF)}
CREP = {'Hips':'spine05','Spine':'spine04','Spine1':'spine03','Spine2':'spine02','Neck':'neck01','Head':'head'}
for S, N in (('.L','Left'),('.R','Right')):
    CREP.update({N+'Shoulder':'clavicle'+S,N+'Arm':'upperarm01'+S,N+'ForeArm':'lowerarm01'+S,N+'Hand':'wrist'+S,N+'UpLeg':'upperleg01'+S,N+'Leg':'lowerleg01'+S,N+'Foot':'foot'+S,N+'ToeBase':'toe'+S})

unit = lambda a: a/np.linalg.norm(a)
def axis_rot(ax, t):
    x, y, z = unit(np.asarray(ax, float)); c, s = np.cos(t), np.sin(t); C = 1-c
    return np.array([[c+x*x*C, x*y*C-z*s, x*z*C+y*s],[y*x*C+z*s, c+y*y*C, y*z*C-x*s],[z*x*C-y*s, z*y*C+x*s, c+z*z*C]])
def from_to(a, b):
    a, b = unit(a), unit(b); v = np.cross(a, b); c = a@b
    if np.linalg.norm(v) < 1e-9: return np.eye(3)
    return axis_rot(v, np.arctan2(np.linalg.norm(v), c))
def basis_rot(a1, a2, b1, b2):
    def mk(d, n): e1 = unit(d); e2 = unit(n-(n@e1)*e1); return np.stack([e1, e2, np.cross(e1, e2)], 1)
    return mk(b1, b2)@mk(a1, a2).T
def quat(R):
    m = R; t = np.trace(m)
    if t > 0: s = np.sqrt(t+1)*2; q = [(m[2,1]-m[1,2])/s, (m[0,2]-m[2,0])/s, (m[1,0]-m[0,1])/s, s/4]
    else:
        i = int(np.argmax(np.diag(m))); j, k = (i+1)%3, (i+2)%3; s = np.sqrt(max(1e-12, 1+m[i,i]-m[j,j]-m[k,k]))*2; q = [0,0,0,0]
        q[i] = s/4; q[3] = (m[k,j]-m[j,k])/s; q[j] = (m[j,i]+m[i,j])/s; q[k] = (m[k,i]+m[i,k])/s
    return unit(np.array(q))

def def_of(mh, b):
    """the DEF bone a MakeHuman bone is folded into"""
    import re
    S = b[-2:] if b.endswith(('.L','.R')) else ''; n = b[:-2] if S else b
    if b in DI: return b
    if n == 'pelvis': return 'root'
    if n == 'breast': return 'spine02'
    if n.startswith('metacarpal'): return 'wrist'+S
    if n.startswith('toe'): return 'toe'+S
    if n in ('jaw',) or True:
        p = b
        while p and p not in DI: p = mh.skel['bones'][p]['parent']
        return p

class Rig:
    def __init__(self, mh, hv):
        """hv: shaped vertices of the full MakeHuman mesh (with helpers), decimetres"""
        B = mh.skel['bones']; J = mh.joints(hv); order = mh.bone_order()
        head = {b: J[B[b]['head']] for b in B}; tail = {b: J[B[b]['tail']] for b in B}
        toe = {S: head['toe3-1'+S]*0.5+head['toe2-1'+S]*0.5 for S in ('.L','.R')}
        R = {}; T = {}                                        # posed point = R p + T
        cur = lambda b, p: R[b]@p+T[b]
        def rot(b, pivot, q): R[b] = q@R[b]; T[b] = q@(T[b]-pivot)+pivot
        tau = {}
        for b in order:
            p = B[b]['parent']; R[b], T[b] = (R[p].copy(), T[p].copy()) if p else (np.eye(3), np.zeros(3))
            S = b[-2:] if b.endswith(('.L','.R')) else ''; n = b[:-2] if S else b; sd = 1 if S == '.L' else -1
            pv = cur(b, head[b])
            if n == 'upperleg01': rot(b, pv, from_to(cur(b, head['lowerleg01'+S])-pv, np.array([0,-1.,0])))
            elif n == 'lowerleg01': rot(b, pv, from_to(cur(b, head['foot'+S])-pv, np.array([0,-1.,0])))
            elif n == 'foot':                                  # sole flat, toes straight ahead
                d = head['toe3-1'+S]-head['foot'+S]; rest_sole = np.array([d[0],0,d[2]]); R0 = from_to(rest_sole, np.array([0,0,1.]))
                R[b] = R0; T[b] = pv-R0@head[b]
            elif n == 'upperarm01':
                u = cur(b, head['lowerarm01'+S])-pv; f = cur(b, head['wrist'+S])-cur(b, head['lowerarm01'+S])
                rot(b, pv, basis_rot(u, np.cross(u, f), np.array([sd,0.,0]), np.array([0,-sd*1.,0])))
            elif n == 'lowerarm01':
                rot(b, pv, from_to(cur(b, head['wrist'+S])-pv, np.array([sd,0.,0])))
                w = cur(b, head['wrist'+S]); a = cur(b, head['finger2-1'+S])-w; c = cur(b, head['finger5-1'+S])-w
                palm = np.cross(a, c)*-sd; palm[0] = 0; palm = unit(palm)                 # out of the palm
                tau[S] = np.arctan2(-(-palm[2]*-1), palm[1]*-1) if False else np.arctan2(np.cross(palm, np.array([0,-1.,0]))[0], palm@np.array([0,-1.,0]))
                rot(b, pv, axis_rot([1,0,0], tau[S]*0.3))
            elif n == 'lowerarm02': rot(b, pv, axis_rot([1,0,0], tau[S]*0.4))
            elif n == 'wrist':
                rot(b, pv, axis_rot([1,0,0], tau[S]*0.3)); rot(b, pv, from_to(cur(b, head['finger3-1'+S])-pv, np.array([sd,0.,0])))
                w = pv; a = cur(b, head['finger2-1'+S])-w; c = cur(b, head['finger5-1'+S])-w; palm = np.cross(a, c)*-sd; palm[0] = 0; palm = unit(palm)
                rot(b, pv, axis_rot([1,0,0], np.arctan2(np.cross(palm, np.array([0,-1.,0]))[0], palm@np.array([0,-1.,0]))))
        self.tau = tau
        self.bind = np.array([toe[d[-2:]] if d.startswith('toe') else head[d] for d in DEF])
        self.tR = np.array([R['foot'+d[-2:]] if d.startswith('toe') else R[d] for d in DEF])
        self.rest = np.array([cur('foot'+d[-2:], toe[d[-2:]]) if d.startswith('toe') else cur(d, head[d]) for d in DEF])
        self.tip = {S: cur('finger3-3'+S, tail['finger3-3'+S]) for S in ('.L','.R')}
        self.headtop = tail['head']
        # hinge axis of every finger joint in the T-pose (rotating by +angle closes the finger toward the palm)
        self.faxis = np.zeros((len(DEF), 3))
        for S in ('.L','.R'):
            sd = 1 if S == '.L' else -1
            for f in range(1, 6):
                pts = [cur(f'finger{f}-{j}{S}', head[f'finger{f}-{j}{S}']) for j in (1,2,3)]+[cur(f'finger{f}-3{S}', tail[f'finger{f}-3{S}'])]
                for j in range(3):
                    d = unit(pts[j+1]-pts[j])
                    if f > 1: ax = np.cross(d, np.array([0,-1.,0]))
                    else:                                       # thumb: closes across the palm, toward the base of the little finger
                        goal = cur('wrist'+S, head['finger4-1'+S])+np.array([0,-0.25,0])-pts[0]; ax = np.cross(d, goal)
                    self.faxis[DI[f'finger{f}-{j+1}{S}']] = unit(ax)
        self.mhR, self.mhT = R, T

def skin_weights(mh, nv):
    """(nv, 66) DEF weights of the base mesh vertices"""
    W = np.zeros((nv, len(DEF)))
    for b, l in mh.weights.items():
        if not l: continue
        a = np.array(l); i = a[:,0].astype(int); np.add.at(W[:, DI[def_of(mh, b)]], i, a[:,1])
    s = W.sum(1); W[s > 0] /= s[s > 0][:, None]
    # A graphics card bends a point with four bones. Where five or six meet (collar bones, armpits, groin) the helper bones hand
    # their share over to the bone they follow, gradually, so that no bone has to be cut off
    def fold(a, to, f):
        g = W[:, DI[a]]*f; W[:, DI[a]] -= g
        for b, k in to.items(): W[:, DI[b]] += g*k
    st = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1)); share = lambda *n: W[:, [DI[i] for i in n]].sum(1); spine = ('spine01', 'spine02', 'spine03', 'spine04', 'spine05')
    for S in ('.L', '.R'):
        fold('shoulder01'+S, {'clavicle'+S: .72, 'upperarm01'+S: .28}, 1.0)
        fold('upperarm02'+S, {'upperarm01'+S: 1}, st(.02, .16, share('clavicle'+S, *spine)))
        fold('upperleg02'+S, {'upperleg01'+S: 1}, st(.02, .16, share('root', *spine)))
    body = share('clavicle.L', 'clavicle.R', *spine); fold('neck03', {'neck02': .5, 'head': .5}, st(.01, .10, body)); fold('neck02', {'neck01': 1}, st(.06, .28, body))
    fold('spine02', {'spine01': 1}, st(.02, .10, share('neck01')))
    legs = share('upperleg01.L', 'upperleg01.R'); fold('spine04', {'spine05': 1}, st(.02, .15, legs)); fold('spine03', {'spine04': 1}, st(.02, .10, share('spine05')))
    return W

def pose_verts(rig, v, W, Q=None, P=None):
    """skin vertices; Q (66,3,3) rotations away from the T-pose and P joint positions (default: the T-pose itself)"""
    P = rig.rest if P is None else P
    out = np.zeros_like(v)
    for b in range(len(DEF)):
        w = W[:, b]; m = w > 0
        if not m.any(): continue
        R = rig.tR[b] if Q is None else Q[b]@rig.tR[b]
        out[m] += w[m, None]*((v[m]-rig.bind[b])@R.T+P[b])
    return out
