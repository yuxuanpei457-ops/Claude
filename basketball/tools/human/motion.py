"""Motion library: captured basketball (CMU), cut, cleaned, annotated and packed for motion.js.

usage: python motion.py <folder with the CMU bvh files> <out folder>

Every take keeps 30 poses a second: root velocity and turn rate, hip position, 22 joint rotations, which feet are on the
floor, and for takes with a ball where it is: in a hand, or on its way to the floor and back (worked out from the hand:
the ball leaves on the push, falls, bounces and meets the hand again on its way up)."""
import os, sys
import numpy as np
from scipy.signal import find_peaks
from scipy.spatial.transform import Rotation as Rot
import mocap
from pack import Pack
FPS = 30
QS = 5000        # steps of a rotation component (0.02 degrees)
# tag: N without the ball, I standing around, R waiting for the ball, D dribbling, G defending, H holding the ball, others are single actions.
# (file, first frame, last frame, tag) at 30 frames a second; None = to the end
TAKES = [
    # running, jogging, turning, stopping
    ('09_01', 0, None, 'N'), ('09_04', 0, None, 'N'), ('09_06', 0, None, 'N'), ('09_08', 0, None, 'N'), ('16_35', 0, None, 'N'), ('16_36', 0, None, 'N'), ('16_37', 0, None, 'N'), ('16_39', 0, None, 'N'),
    ('16_41', 0, None, 'N'), ('16_43', 0, None, 'N'), ('16_45', 0, None, 'N'), ('16_46', 0, None, 'N'), ('16_48', 0, None, 'N'), ('16_49', 0, None, 'N'), ('16_51', 0, None, 'N'), ('16_53', 0, None, 'N'),
    ('16_55', 0, None, 'N'), ('16_56', 0, None, 'N'), ('16_57', 0, None, 'N'), ('16_08', 0, None, 'N'), ('35_17', 0, None, 'N'), ('35_19', 0, None, 'N'), ('35_20', 0, None, 'N'), ('02_03', 0, None, 'N'),
    ('102_10', 0, None, 'N'), ('38_03', 0, None, 'N'),
    # sprints, starts from a stand, hard stops, cuts, side steps, running in circles, back-pedalling
    ('141_01', 0, None, 'N', dict(cut=6.5)), ('141_02', 0, None, 'N', dict(cut=6.5)), ('141_03', 14, None, 'N', dict(cut=6.5)), ('127_03', 28, None, 'N'), ('127_04', 20, None, 'N'), ('127_05', 0, 48, 'N'), ('127_06', 0, None, 'N'), ('127_07', 0, None, 'N'),
    ('127_08', 0, None, 'N'), ('127_09', 0, None, 'N'), ('127_10', 0, None, 'N'), ('127_11', 0, None, 'N'), ('127_12', 0, None, 'N'), ('127_13', 0, None, 'N'), ('127_14', 0, None, 'N'), ('127_15', 0, None, 'N'), ('127_16', 0, None, 'N'),
    ('127_17', 0, None, 'N'), ('127_18', 0, None, 'N'), ('127_19', 0, None, 'N'), ('127_20', 0, None, 'N'), ('128_02', 0, None, 'N'), ('128_03', 0, None, 'N'), ('128_05', 0, None, 'N'), ('128_06', 0, None, 'N'), ('128_07', 0, None, 'N'),
    ('16_38', 0, None, 'N'), ('16_40', 0, None, 'N'), ('16_42', 0, None, 'N'), ('16_44', 0, None, 'N'), ('16_50', 0, None, 'N'), ('16_52', 0, None, 'N'), ('16_54', 0, None, 'N'), ('35_22', 0, None, 'N'), ('35_24', 0, None, 'N'), ('141_31', 6, None, 'N'),
    # walking and standing
    ('35_01', 0, None, 'N'), ('02_01', 0, None, 'N'), ('16_11', 0, None, 'N'), ('16_13', 0, None, 'N'), ('16_17', 0, None, 'N'), ('16_19', 0, None, 'N'), ('16_31', 0, None, 'N'), ('16_33', 0, None, 'N'), ('16_34', 0, None, 'N'),
    ('38_04', 0, 900, 'N'), ('137_28', 60, 860, 'I'), ('82_08', 0, None, 'I'), ('@ready', 0, None, 'R'),
    # with the ball
    ('06_02', 40, None, 'D'), ('06_03', 20, None, 'D'), ('06_04', 0, None, 'D'), ('06_05', 0, None, 'D'), ('06_06', 0, None, 'D'), ('06_07', 0, None, 'D'), ('06_08', 0, None, 'D'), ('06_09', 0, None, 'D'),
    ('06_10', 0, None, 'D'), ('06_11', 0, None, 'D'), ('06_12', 0, None, 'D'), ('06_13', 0, None, 'D'), ('86_14', 0, 150, 'D'),
    ('102_01', 0, None, 'D'), ('102_02', 0, None, 'D'), ('102_03', 0, None, 'D'), ('102_04', 0, None, 'D'), ('102_05', 0, None, 'D'), ('102_06', 0, None, 'D'), ('102_07', 0, None, 'D'), ('102_08', 0, None, 'D'),
    ('102_11', 0, None, 'D'), ('102_12', 0, None, 'D'), ('102_13', 0, None, 'D'), ('102_14', 0, None, 'D'), ('102_15', 0, None, 'D'), ('102_16', 0, None, 'D'), ('102_17', 0, None, 'D'), ('102_18', 0, None, 'D'),
    ('102_19', 0, None, 'D'), ('102_20', 80, None, 'D'), ('102_21', 80, None, 'D'), ('102_30', 0, None, 'D'), ('102_31', 0, None, 'D'), ('102_32', 0, None, 'D'), ('102_33', 0, None, 'D'), ('78_09', 0, None, 'D'),
    # defending
    ('102_22', 0, None, 'G'), ('102_23', 0, None, 'G'), ('102_24', 0, None, 'G'), ('102_25', 0, None, 'G'), ('102_26', 0, None, 'G'), ('102_27', 0, None, 'G'), ('102_28', 0, None, 'G'), ('@stance', 0, None, 'G'), ('@low_back', 0, None, 'G'), ('@low_slide', 0, None, 'G'), ('@low_cross', 0, None, 'G'),
    # holding the ball
    ('102_29', 0, None, 'H'), ('102_20', 0, 90, 'H'), ('102_21', 0, 90, 'H'),
    # single actions: 'yaw' = the direction of the basket (or of the pass) in the take, in degrees; frames of the take-off, release and landing
    ('124_05', 56, 126, 'shot', dict(yaw=8, start=82, take=95, rel=101, land=112)), ('06_15', 46, 108, 'pull', dict(yaw=-183, start=62, take=82, rel=87, land=94)), ('124_03', 86, 154, 'set', dict(yaw=3, start=102, rel=126)),
    ('124_04', 84, 158, 'free', dict(yaw=-19, start=96, rel=135)), ('@running_layup', 0, None, 'layup'), ('124_06', 50, 128, 'power', dict(yaw=2, start=66, take=92, rel=101, land=113)),
    ('16_03', 22, 82, 'high', dict(yaw=-8, start=30, take=44, land=64)), ('13_39', 24, 80, 'leap', dict(yaw=0, start=27, take=41, land=57)),
    ('90_18', 14, 36, 'fall'), ('140_09', 40, 160, 'rise'),   # losing his feet; back up from the floor
    ('15_12', 496, 540, 'chest', dict(yaw=0, start=506, rel=518)), ('15_12', 630, 676, 'over', dict(yaw=-1, start=640, rel=653)), ('15_12', 802, 850, 'base', dict(yaw=0, start=810, rel=823)),
    # what people do after a basket, a foul, a whistle (tag E, k: the name react.js knows it by): joy, anger, clapping, two men who slap hands, the signals of a referee
    ('79_69', 22, 82, 'E', dict(k='yes')), ('79_94', 150, 214, 'E', dict(k='flex2')), ('79_74', 46, 98, 'E', dict(k='upset1')), ('79_74', 98, 142, 'E', dict(k='upset2')), ('80_43', 40, 110, 'E', dict(k='clap')), ('80_48', 62, 126, 'E', dict(k='argue1')),
    ('141_21', 10, 50, 'E', dict(k='shrug')), ('20_11', 10, 57, 'E', dict(k='five3')), ('21_11', 6, 57, 'E', dict(k='five4')), ('142_09', 54, 96, 'E', dict(k='leapjoy')), ('142_09', 200, 236, 'E', dict(k='joy1')), ('142_09', 372, 424, 'E', dict(k='joy3')),
    ('17_01', 1406, 1470, 'E', dict(k='what3')), ('17_01', 78, 112, 'E', dict(k='what4')),
    ('28_01', 308, 378, 'E', dict(k='rthree')), ('28_01', 408, 466, 'E', dict(k='rcancel')), ('28_01', 512, 582, 'E', dict(k='rboth')), ('28_01', 598, 672, 'E', dict(k='rpush')), ('28_01', 694, 776, 'E', dict(k='r24')),
]

def palm(c, s):
    a, b = c.P[s+'Hand'], c.P[s+'FingerBase']; return a+(b-a)*1.1
def palm_down(c, j): return -Rot.from_quat(c.q[:, j]).apply([0, -1, 0])[:, 1]

def contacts(c):
    """feet on the floor: the ball of the foot is low and nearly still (or the heel, at the strike)"""
    y, w = c.root[:, 2], np.stack([c.root[:, 0], np.zeros(c.n), c.root[:, 1]], 1); Y = Rot.from_euler('y', y[:, None]); out = []
    for s in ('Left', 'Right'):
        f = np.zeros(c.n, bool)
        for jn, hi in (('ToeBase', .055), ('Foot', .035)):
            p = Y.apply(c.P[s+jn])+w; v = np.linalg.norm(np.gradient(p, 1/c.fps, axis=0), axis=1); lo = np.percentile(p[:, 1], 6); f |= (p[:, 1] < lo+hi) & (v < .95)
        for i in range(1, c.n-1):   # single frame holes and blips
            if f[i-1] == f[i+1] != f[i]: f[i] = f[i-1]
        out.append(f)
    return out

BR = .125        # ball radius in hip heights
def dribble(c60, verbose=False):
    """events of a dribbling take at 60 fps: list of (release frame, hand, catch frame, hand)"""
    g = 9.81/.95; ps = {s: palm(c60, s) for s in ('Left', 'Right')}; ev = []
    for s, j in (('Left', 9), ('Right', 13)):
        p = ps[s]; vy = np.gradient(p[:, 1], 1/60); pk, _ = find_peaks(-vy, height=.85, distance=14); dn = palm_down(c60, j)
        for i in pk:
            top, low = p[max(0, i-25):i+1, 1].max(), p[i:i+25, 1].min()
            if top-low > .12 and dn[max(0, i-5):i+6].mean() > .5: ev.append((i, s, top-low))
    ev.sort(); keep = []
    for e in ev:   # two hands pushing at once: the one that travels further is the one on the ball
        if keep and e[0]-keep[-1][0] < 14:
            if e[2] > keep[-1][2]: keep[-1] = e
            continue
        keep.append(e)
    keep = [e[:2] for e in keep]
    out = []
    for k, (i, s) in enumerate(keep):
        p = ps[s]; vy = np.gradient(p[:, 1], 1/60); r = min(i+1, c60.n-1); s2 = keep[k+1][1] if k+1 < len(keep) else s; q = ps[s2]; lim = keep[k+1][0]-5 if k+1 < len(keep) else c60.n-1+30; v0 = -vy[r]*1.15; got = None
        for tr in range(40):
            y, v, up = p[r, 1]-BR, -v0, False
            for t in range(r+1, min(lim, r+60)):
                for _ in range(4):
                    v -= g/240; y += v/240
                    if y < BR and not up: y, v, up = BR, -v*.80, True
                h = q[min(t, c60.n-1), 1]-BR
                if up and y >= h-.01: got = t; break
                if up and v < 0: break
            if got: break
            v0 += .18
        out.append((r, s, got if got else min(lim, r+34), s2, got is not None))
        if verbose: print('   push %s@%d catch %s@%s dt %.2f v0 %.1f %s' % (s[0], r, s2[0], got, ((got or 0)-r)/60, v0, '' if got else 'FORCED'))
    return out

def ball_track(name, a, b, verbose=False):
    """per 30 fps frame: ball position in the root frame, hand state (0 on its way, 1 left, 2 right, 4 unknown)"""
    c = mocap.load(find(name), fps=60, cut=12); n = (c.n+1)//2; pos, st = np.zeros((c.n, 3)), np.full(c.n, 4); ev = dribble(c, verbose); y = c.root[:, 2]; W = np.stack([c.root[:, 0], np.zeros(c.n), c.root[:, 1]], 1); Y = Rot.from_euler('y', y[:, None]); H = {}
    for s, j in (('Left', 9), ('Right', 13)): H[s] = Y.apply(palm(c, s)+Rot.from_quat(c.q[:, j]).apply([0, -1, 0])*(BR*.98))+W     # centre of the ball when it is in this hand (world)
    prev = None
    for (r, s, t, s2, ok) in ev:
        a0 = prev[0] if prev else max(0, r-16)
        for i in range(a0, min(r+1, c.n)): pos[i] = H[s][i]; st[i] = 1 if s == 'Left' else 2
        t1 = min(t, c.n-1); A, B = H[s][min(r, c.n-1)], H[s2][t1]; T = max(1, t-r); f0 = .46
        for i in range(r+1, min(t, c.n)):
            u = (i-r)/T; p = A+(B-A)*u
            p[1] = A[1]+(BR-A[1])*(.55*(u/f0)+.45*(u/f0)**2) if u < f0 else BR+(B[1]-BR)*(1-(1-(u-f0)/(1-f0))**1.6); pos[i] = p; st[i] = 0
        prev = (t, s2)
    if prev and prev[0] < c.n:
        for i in range(prev[0], c.n): pos[i] = H[prev[1]][i]; st[i] = 1 if prev[1] == 'Left' else 2
    loc = Y.inv().apply(pos-W); return loc[::2][a:b], st[::2][a:b], [e[2]-e[0] for e in ev]

SRC = []
def find(n):
    for d in SRC:
        f = os.path.join(d, n+'.bvh')
        if os.path.exists(f): return f
    raise FileNotFoundError(n)

def slerp(a, b, w):
    """between two sets of rotations (n, 4), weight per frame"""
    d = (a*b).sum(-1); b = np.where(d[:, None] < 0, -b, b); q = a*(1-w)[:, None]+b*w[:, None]; return q/np.linalg.norm(q, axis=1)[:, None]
def running_layup():
    """The layup on the run: right, left, up off the left foot with the right knee driving. The captured layup (124_06) goes up off
    both feet; its arms, chest and landing are joined here to the legs of a captured running leap (49_04)."""
    A, U = mocap.load(find('49_04'), fps=FPS, face=-4), mocap.load(find('124_06'), fps=FPS); T0, fl, n = 30, 14, 62; i = np.arange(n); k = i-T0
    at = lambda x, f: (lambda f0, w: x[f0]*(1-w).reshape((-1,)+(1,)*(x.ndim-1))+x[f0+1]*w.reshape((-1,)+(1,)*(x.ndim-1)))(np.clip(np.floor(f).astype(int), 0, len(x)-2), np.clip(f, 0, len(x)-1.001)%1)
    sm = lambda x: (lambda x: x*x*(3-2*x))(np.clip(x, 0, 1)); nq = lambda q: q/np.linalg.norm(q, axis=-1, keepdims=True)
    leg = 39.0+np.where(k < 0, k, 3.6*sm(k/9)*1.0); land = 114+np.clip(k-fl, -4, 99)*.85; up = 92.0+k; w = sm((k-(fl-7))/6.0)
    ql, qd, qu = nq(at(A.q, leg)), nq(at(U.q, land)), nq(at(U.q, up)); q = qu.copy()
    for j in [0]+list(range(14, 22)): q[:, j] = slerp(ql[:, j], qd[:, j], w)
    fw = Rot.from_euler('x', (20*sm((k+1)/4)*(1-sm((k-9)/7)))[:, None], degrees=True)   # reach towards the ring in front, not above the head
    for j in range(6, 14): q[:, j] = (fw*Rot.from_quat(q[:, j])).as_quat()
    for j, m in ((1, .3), (2, .65)): q[:, j] = slerp(q[:, 0], qu[:, 3], np.full(n, m))
    hl, hd = at(A.hip, leg), at(U.hip, land); hip = np.where((k < 0)[:, None], hl, hl*(1-w)[:, None]+hd*w[:, None]); top = at(A.hip, np.array([39.0]))[0, 1]; f = (k >= 0)&(k <= fl); hip[f, 1] = (top+(1.0-top)*sm(k[f]/4))*(1-w[f])+hd[f, 1]*w[f]
    La, Ra = contacts(A); Lu, Ru = contacts(U); fa, fu = np.clip(np.round(leg).astype(int), 0, A.n-1), np.clip(np.round(land).astype(int), 0, U.n-1); L = np.where(k < 0, La[fa], (k > fl)&Lu[fu]); R = np.where(k < 0, Ra[fa], (k > fl)&Ru[fu])
    v = np.gradient(A.root[:, :2], 1/FPS, axis=0); vu = np.gradient(U.root[:, :2], 1/FPS, axis=0); sp = np.where(k < 0, np.hypot(*v[fa].T), np.hypot(*vu[fu].T)); rv = np.stack([np.zeros(n), sp, np.zeros(n)], 1)
    for j in range(22): q[:, j] = mocap.qcont(q[:, j])
    return q, hip, rv, L, R, dict(start=T0-16, take=T0, rel=T0+9, land=T0+fl, air=round(fl/FPS, 3))

def take_of(c, f):
    """pose of a clip at fractional frames"""
    f0 = np.clip(np.floor(f).astype(int), 0, c.n-2); w = np.clip(f-f0, 0, 1); q = c.q[f0]*(1-w)[:, None, None]+c.q[f0+1]*w[:, None, None]; return q/np.linalg.norm(q, axis=2, keepdims=True), c.hip[f0]*(1-w)[:, None]+c.hip[f0+1]*w[:, None]
def still(q, hip, amp=0.0):
    n = len(q); return q, hip, np.zeros((n, 3)), np.ones(n, bool), np.ones(n, bool), {}
def stance():
    """a defender waiting low: the still end of a captured slide (102_24), breathing and shifting his weight"""
    c = mocap.load(find('102_24'), fps=FPS); t = np.arange(150)/FPS; q, hip = take_of(c, 65.5+3.6*np.sin(2*np.pi*t/2.5)+2.4*np.sin(2*np.pi*t/1.6667+.9)); hip[:, 1] += .006*np.sin(2*np.pi*t/.8333); return still(q, hip)
def ready():
    """a player without the ball who waits for it: knees bent, hands low in front; between the captured stance and captured standing"""
    a, b = mocap.load(find('102_24'), fps=FPS), mocap.load(find('137_28'), fps=FPS); t = np.arange(180)/FPS; qa, ha = take_of(a, 65.5+3.6*np.sin(2*np.pi*t/3+.4)+2.4*np.sin(2*np.pi*t/2)); qb, hb = take_of(b, 300+18*np.sin(2*np.pi*t/6))
    q = np.stack([slerp(qa[:, j], qb[:, j], np.full(len(t), .52 if j < 14 else .42)) for j in range(22)], 1); hip = ha*.55+hb*.45; hip[:, 1] += .004*np.sin(2*np.pi*t/1.0); return still(q, hip)

def crouched(name, a, b, drop, lean):
    """a captured walk backwards or sideways as a defender does it: hips lower, knees bent more, chest forward, arms from the captured stance; the feet stay where they were"""
    c = mocap.load(find(name), fps=FPS); s = mocap.load(find('102_24'), fps=FPS); n = c.n; q = c.q.copy(); hip = c.hip.copy(); P = {k: v.copy() for k, v in c.P.items()}; y = c.root[:, 2]; v = np.gradient(c.root[:, :2], 1/FPS, axis=0); w = np.gradient(y, 1/FPS); cy, sy = np.cos(y), np.sin(y)
    rv = np.stack([v[:, 0]*cy-v[:, 1]*sy, v[:, 0]*sy+v[:, 1]*cy, w], 1); L, R = contacts(c); nrm = lambda x: x/np.linalg.norm(x, axis=-1, keepdims=True)
    dy = np.maximum(hip[:, 1]-(1-drop), 0)*.55+drop*.45; hip[:, 1] -= dy; tilt = Rot.from_euler('x', np.radians(np.full(n, lean))[:, None])
    def turn(j, u, w2):   # joint j: its bone lay along u and now lies along w2
        ax = np.cross(u, w2); sn = np.linalg.norm(ax, axis=1); an = np.arctan2(sn, (u*w2).sum(1)); q[:, j] = (Rot.from_rotvec(ax/np.maximum(sn, 1e-9)[:, None]*an[:, None])*Rot.from_quat(q[:, j])).as_quat()
    for sd, j in (('Left', 14), ('Right', 18)):
        A0, K0, F = P[sd+'UpLeg'], P[sd+'Leg'], P[sd+'Foot']; A = A0-np.stack([np.zeros(n), dy, np.zeros(n)], 1); l1, l2 = np.linalg.norm(K0-A0, axis=1), np.linalg.norm(F-K0, axis=1); D = F-A; d = np.minimum(np.linalg.norm(D, axis=1), (l1+l2)*.998); e = nrm(D)
        pole = K0-A0-((K0-A0)*nrm(F-A0)).sum(1)[:, None]*nrm(F-A0); pole = pole+np.array([0, 0, .06]); pole -= (pole*e).sum(1)[:, None]*e; pole = nrm(pole); x = (l1**2-l2**2+d**2)/(2*d); K = A+e*x[:, None]+pole*np.sqrt(np.maximum(l1**2-x**2, 0))[:, None]
        turn(j, nrm(K0-A0), nrm(K-A)); turn(j+1, nrm(F-K0), nrm(F-K))
    for j, m in ((0, .35), (1, .7), (2, .9), (3, 1), (4, .55), (5, .15)): q[:, j] = (Rot.from_euler('x', np.radians(np.full(n, lean*m))[:, None])*Rot.from_quat(q[:, j])).as_quat()
    t = np.arange(n)/FPS; qs, _ = take_of(s, 65.5+3.6*np.sin(2*np.pi*t/2.5)); rel = lambda z, j: (Rot.from_quat(z[:, 3]).inv()*Rot.from_quat(z[:, j]))
    for j in range(6, 14): own = (Rot.from_quat(c.q[:, 3]).inv()*Rot.from_quat(c.q[:, j])).as_quat(); q[:, j] = (Rot.from_quat(q[:, 3])*Rot.from_quat(slerp(own, rel(qs, j).as_quat(), np.full(n, .72)))).as_quat()
    for j in range(22): q[:, j] = mocap.qcont(q[:, j])
    return tuple(x[a:b] for x in (q, hip, rv, L, R))+({},)
def low_back(): return crouched('141_31', 6, 162, .15, 17)
def low_slide(): return crouched('141_33', 14, 250, .17, 15)
def low_cross(): return crouched('141_32', 24, 212, .13, 14)

def knees(q):
    """a knee never bends backwards: where a capture says so (straight legs, a marker that slipped) it is mirrored to the front, hip and ankle stay where they were"""
    q = q.copy()
    for j, sx in ((14, -.017), (18, .017)):
        T, S = Rot.from_quat(q[:, j]), Rot.from_quat(q[:, j+1]); x = T.apply([1, 0, 0]); u, f = T.apply([sx, -1, 0]), S.apply([sx, -1, 0]); a = np.arctan2((np.cross(u, f)*x).sum(1), (u*f).sum(1)); d = np.sqrt(a**2+.045**2)-a
        q[:, j] = mocap.qcont((Rot.from_rotvec(x*(-d/2)[:, None])*T).as_quat()); q[:, j+1] = mocap.qcont((Rot.from_rotvec(x*(d/2)[:, None])*S).as_quat())
    return q

def delta(x):
    """time differences per channel (16 bit, wrapping): packs to about half"""
    x = x.reshape(len(x), -1); d = np.diff(x, axis=0, prepend=np.zeros((1, x.shape[1]), x.dtype)); return d.T.copy()

if __name__ == '__main__':
    SRC[:] = sys.argv[1].split(':'); out = sys.argv[2]; meta, Q, HP, RV, CT, BL, BS = [], [], [], [], [], [], []; at = 0; verbose = '-v' in sys.argv
    for name, a, b, tag, *opt in TAKES:
        if name.startswith('@'):
            q, hip, rv, L, R, o = globals()[name[1:]](); n = len(q); Q.append(knees(q)); HP.append(hip); RV.append(rv); CT.append((L*1+R*2).astype(np.uint8)); BL.append(np.zeros((n, 3))); BS.append(np.full(n, 4, np.uint8)); meta.append([name, at, n, tag, o]); at += n; continue
        o = dict(opt[0]) if opt else {}; c = mocap.load(find(name), fps=FPS, face=o.pop('yaw', None), cut=o.pop('cut', 9.0)); b = min(b or c.n, c.n); y = c.root[:, 2]; v = np.gradient(c.root[:, :2], 1/FPS, axis=0); w = np.gradient(y, 1/FPS); cy, sy = np.cos(y), np.sin(y)
        rv = np.stack([v[:, 0]*cy-v[:, 1]*sy, v[:, 0]*sy+v[:, 1]*cy, w], 1)[a:b]; L, R = contacts(c); n = b-a
        if tag == 'G':   # only the low part of a slide: he does not stand up again between two of them
            low = np.where((c.hip[:, 1] < .90) | (np.hypot(rv[:, 0], rv[:, 1]) > 1.6))[0]; a2, b2 = max(a, int(low[0])), min(b, int(low[-1])+1); rv = rv[a2-a:b2-a]; a, b = a2, b2; n = b-a
        if 'take' in o:   # the flight itself belongs to the game: take the rise of the whole body out of the hips
            T = (o['land']-o['take'])/FPS; t = np.clip((np.arange(c.n)-o['take'])/FPS, 0, T); lift = .5*(9.81/.95)*t*(T-t); air = lift > 0; toe = np.minimum(c.P['LeftToeBase'][:, 1], c.P['RightToeBase'][:, 1]); k = np.clip((toe[air].max()-.05)/lift.max(), .6, 1.7); c.hip[:, 1] -= lift*k; L[air] = R[air] = False; o['air'] = round(float(T), 3)
        for k in ('start', 'take', 'rel', 'land'):
            if k in o: o[k] -= a
        if tag == 'D':
            if verbose: print(name)
            bl, bs, _ = ball_track(name, a, b, verbose); m = min(n, len(bl)); bl = np.concatenate([bl[:m], np.repeat(bl[m-1:m], n-m, 0)]); bs = np.concatenate([bs[:m], np.repeat(bs[m-1:m], n-m)])
        else: bl, bs = np.zeros((n, 3)), np.full(n, 4)
        Q.append(knees(c.q[a:b])); HP.append(c.hip[a:b]); RV.append(rv); CT.append((L*1+R*2)[a:b].astype(np.uint8)); BL.append(bl); BS.append(bs.astype(np.uint8)); meta.append([name, at, n, tag, o]); at += n
    Q = np.concatenate(Q); P = Pack(fps=FPS, takes=meta)
    P.add('q', delta(np.round(np.clip(Q, -1, 1)*QS).astype(np.int16)), 'i2'); P.add('hip', delta(np.round(np.concatenate(HP)*8000).astype(np.int16)), 'i2'); P.add('rv', delta(np.round(np.concatenate(RV)*2000).astype(np.int16)), 'i2')
    P.add('con', np.concatenate(CT), 'u1'); P.add('ball', delta(np.round(np.concatenate(BL)*8000).astype(np.int16)), 'i2'); P.add('bs', np.concatenate(BS), 'u1')
    print('frames', at, 'takes', len(meta), 'bytes', P.save(os.path.join(out, 'motion.json')))
