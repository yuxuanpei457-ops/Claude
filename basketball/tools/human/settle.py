"""Skin and uniform must not cut through each other, whatever the player does.

poses.json holds joint rotations (22 joints, x y z w) taken from play. Body and uniform are bent for each of them exactly as the
game does it (humSolve in human.js); where skin comes close to the cloth or through it, the cloth is lifted a little and the
skin underneath is let in. All corrections are small, smooth and made once, on the standing model."""
import os, json
import numpy as np
from scipy.spatial import cKDTree
import cloth
from cloth import sm
from rig import DI, DEF, DPAR, CTRL, CPAR, CREP
from people import top4

HERE = os.path.dirname(os.path.abspath(__file__))
def poses(): return np.array(json.load(open(HERE+'/poses.json'))).reshape(-1, 22, 4)

# ---------- quaternions as three.js has them ----------
def mul(a, b):
    ax, ay, az, aw = a; bx, by, bz, bw = b
    return np.array([ax*bw+aw*bx+ay*bz-az*by, ay*bw+aw*by+az*bx-ax*bz, az*bw+aw*bz+ax*by-ay*bx, aw*bw-ax*bx-ay*by-az*bz])
def inv(a): return np.array([-a[0], -a[1], -a[2], a[3]])
ID = np.array([0, 0, 0, 1.])
def slerp(a, b, t):
    c = a@b
    if c < 0: b, c = -b, -c
    if c > .99999: q = a*(1-t)+b*t; return q/np.linalg.norm(q)
    w = np.arccos(c); return (a*np.sin((1-t)*w)+b*np.sin(t*w))/np.sin(w)
def mat(q):
    x, y, z, w = q; return np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
def twist(rel, ax):
    q = np.array([rel[0] if ax == 0 else 0, rel[1] if ax == 1 else 0, 0, rel[3]]); n = np.linalg.norm(q)
    if n < 1e-5: return ID.copy()
    q = q/n; return -q if q[3] < 0 else q

def solve(Q, rest):
    """22 joint rotations -> rotation and place of the 66 bones, body height 1 (the same steps as humSolve)"""
    r22 = rest[[DI[CREP[c]] for c in CTRL]]; pos = np.zeros((22, 3)); pos[0] = r22[0]
    for i in range(1, 22): pos[i] = pos[CPAR[i]]+mat(Q[CPAR[i]])@(r22[i]-r22[CPAR[i]])
    q = np.tile(ID, (66, 1)); P = np.zeros((66, 3)); off = np.array([rest[i]-rest[DPAR[i]] if DPAR[i] >= 0 else rest[i] for i in range(66)])
    def chain(i): P[i] = P[DPAR[i]]+mat(q[DPAR[i]])@off[i]
    q[0] = Q[0]; P[1] = pos[0]; q[1] = slerp(Q[0], Q[1], .5); P[0] = mat(Q[0])@(rest[0]-rest[1])+pos[0]; q[2], q[3], q[4], q[5] = Q[1], Q[2], Q[3], Q[3]; P[2], P[3], P[4] = pos[1], pos[2], pos[3]; chain(5)
    q[6], q[7], q[8], q[9] = slerp(Q[3], Q[5], .3), slerp(Q[3], Q[5], .58), slerp(Q[3], Q[5], .82), Q[5]; P[6] = pos[4]; chain(7); chain(8); chain(9)
    for s in range(2):
        c, b = (10, 32) if s else (6, 10); cl = q[b] = Q[c]; P[b] = pos[c]; rel = mul(inv(cl), Q[c+1]); tw = twist(rel, 0); sw = mul(rel, inv(tw))
        q[b+1] = mul(cl, slerp(ID, sw, .28)); chain(b+1); q[b+2] = mul(cl, mul(sw, slerp(ID, tw, .40))); P[b+2] = pos[c+1]; q[b+3] = Q[c+1]; P[b+3] = mat(Q[c+1])@off[b+3]+P[b+2]
        tw = twist(mul(inv(Q[c+2]), Q[c+3]), 0); q[b+4] = mul(Q[c+2], slerp(ID, tw, .18)); P[b+4] = pos[c+2]; q[b+5] = mul(Q[c+2], slerp(ID, tw, .72)); P[b+5] = mat(Q[c+2])@off[b+5]+P[b+4]; q[b+6] = Q[c+3]; P[b+6] = pos[c+3]
        for i in range(b+7, b+22): q[i] = q[DPAR[i]]; chain(i)
        l, d = (18, 60) if s else (14, 54); rel = mul(inv(Q[0]), Q[l]); t = twist(rel, 1); sw = mul(rel, inv(t)); q[d] = mul(Q[0], mul(sw, slerp(ID, t, .45))); P[d] = pos[l]; q[d+1] = Q[l]; P[d+1] = mat(Q[l])@off[d+1]+P[d]
        q[d+2] = Q[l+1]; P[d+2] = pos[l+1]; t = twist(mul(inv(Q[l+1]), Q[l+2]), 1); q[d+3] = mul(Q[l+1], slerp(ID, t, .5)); P[d+3] = mat(Q[l+1])@off[d+3]+P[d+2]; q[d+4] = Q[l+2]; P[d+4] = pos[l+2]; q[d+5] = Q[l+3]; P[d+5] = pos[l+3]
    return q, P
def matrices(Q, bind, rest, tR):
    q, P = solve(Q, rest); M = np.zeros((66, 3, 4))
    for i in range(66): R = mat(q[i])@tR[i]; M[i, :, :3] = R; M[i, :, 3] = P[i]-R@bind[i]
    return M
def bend(v, wi, wx, M):
    A = (M[wi]*wx[:, :, None, None]).sum(1); return np.einsum('nij,nj->ni', A[:, :, :3], v)+A[:, :, 3]

def bary(n=4):
    return np.array([(i, j, n-i-j) for i in range(n+1) for j in range(n+1-i)])/n

def settle(P, kit, L, hid, it=6, clear=.0034, k_near=24):
    """moves kit.v outward (at most a few mm); returns for every skin point how far it is let in (metres, along its normal) and
    how far it steps back in depth when it is drawn"""
    H = P.H; t = P.bt; hem, waist = L['hem'], L['waist']; arm = P.bw[:, [DI[a+s] for s in ('.L', '.R') for a in ('upperarm02', 'lowerarm01', 'lowerarm02', 'wrist')]].sum(1); v0 = P.bv; k = L['k']
    zone = (v0[:, 1] > hem-.03*k) & (v0[:, 1] < P.J['neck02'][1]+.02*k) & (arm < .6)
    seen = np.zeros(len(v0), bool); u = t[~hid[t].all(1)]; seen[u] = True; T = t[zone[t].all(1) & seen[t].any(1)]; B = bary(4)            # hidden skin may go where it likes
    smp = (v0[T][:, None]*B[None, :, :, None]).sum(2).reshape(-1, 3); st = np.repeat(np.arange(len(T)), len(B)); sb = np.tile(B, (len(T), 1))
    d, near = cKDTree(smp).query(kit.v, k=k_near); ok = (d < .055*k) & ~((smp[near, 0]*kit.v[:, None, 0] < 0) & (kit.v[:, None, 1] < L['crotch']+.05*k))      # one trouser leg has nothing to do with the other thigh
    wi, wx = top4(P.bw); ki, kx = top4(kit.w); used = np.unique(T); mp = -np.ones(len(v0), int); mp[used] = np.arange(len(used)); Tu = mp[T]; n0 = cloth.vnormals(v0, t); push = np.zeros(len(v0)); lift = np.zeros(len(kit.v)); kn = kit.n
    Ms = [matrices(Q, P.bind/H, P.rest/H, P.tR) for Q in poses()]; short = np.zeros(len(kit.v), bool); short[kit.v[:, 1] < waist+.001] = True
    # skin that shows: outside the openings of the jersey, below the hem of the shorts
    jv = ~short; tr = kit.tag['k'][:, 0]*k; e = np.arange(len(kit.v)); dv, iv = cKDTree(kit.v).query(v0[used]); inside = ((kit.v[iv]-v0[used])*kn[iv]).sum(1) > -.004; depth = np.where(inside, tr[iv], -dv); depth = np.where((v0[used][:, 1] < hem+.01*k), -1, depth)
    lim = np.where(depth > 0, .004+.007*sm(.0, .020*k, depth), .004*sm(-.020*k, -.002, depth)); lim = np.where(v0[used][:, 1] < hem+.06*k, np.minimum(lim, .02*sm(hem+.004, hem+.05*k, v0[used][:, 1])), lim); lim = np.where((v0[used][:, 1] < L['crotch']+.05*k), lim+.022*sm(hem+.05*k, hem+.12*k, v0[used][:, 1]), lim)
    base = np.where(depth > 0, .0075*sm(.003, .022*k, depth), 0)*(v0[used][:, 1] > waist); push[used] = base; worst = []
    ed = np.unique(np.sort(np.concatenate([Tu[:, [0, 1]], Tu[:, [1, 2]], Tu[:, [2, 0]]]), 1), axis=0); ke = np.unique(np.sort(np.concatenate([kit.t[:, [0, 1]], kit.t[:, [1, 2]], kit.t[:, [2, 0]]]), 1), axis=0)
    def avg(x, e, n): s = np.zeros(n); c = np.zeros(n); np.add.at(s, e[:, 0], x[e[:, 1]]); np.add.at(s, e[:, 1], x[e[:, 0]]); np.add.at(c, e[:, 0], 1); np.add.at(c, e[:, 1], 1); return s/np.maximum(c, 1)
    for r in range(it):
        sv = (v0-n0*push[:, None])[used]/H; kv = (kit.v+kn*lift[:, None])/H; ps = np.zeros(len(used)); pc = np.zeros(len(kit.v)); bad = 0; big = 0
        for M in Ms:
            S = bend(sv, wi[used], wx[used], M)*H; C = bend(kv, ki, kx, M)*H; tri = S[Tu]; fn = np.cross(tri[:, 1]-tri[:, 0], tri[:, 2]-tri[:, 0]); fn /= np.maximum(np.linalg.norm(fn, axis=1), 1e-9)[:, None]
            pt = (tri[st]*sb[:, :, None]).sum(1); dd = C[:, None]-pt[near]; dist = np.where(ok, (dd**2).sum(2), 9); j = dist.argmin(1); q = near[e, j]; g = ((C-pt[q])*fn[st[q]]).sum(1); far = dist[e, j] > .06**2; need = np.where(far, 0, np.clip(clear-g, 0, .05)); bad += (need > clear).sum(); big = max(big, need.max())
            np.maximum.at(pc, e, need); m = need > 0; a = T[st[q[m]]]
            for c in range(3): np.maximum.at(ps, mp[a[:, c]], need[m]*np.minimum(1, sb[q[m]][:, c]*2.2))
        worst.append((int(bad), round(float(big)*1000, 1)))
        # share: cloth up to 3.5 mm (shorts 9 mm), the rest is taken from the skin
        cap = np.where(short, .012, .0040); dl = np.minimum(lift+pc*(.6 if r < 3 else .35), cap)
        for _ in range(3): dl = np.maximum(dl*.5, avg(dl, ke, len(dl))*.5+dl*.5)
        lift = np.minimum(np.maximum(lift, dl), cap); p = push[used]+ps*.75
        for _ in range(2): p = np.maximum(p, avg(p, ed, len(p))*.72)
        push[used] = np.minimum(p, np.maximum(lim, base))
    # front and back are separate pieces: along their seams both move together
    _, g = np.unique(np.round(kit.v*20000).astype(np.int64), axis=0, return_inverse=True); g = g.ravel(); n = g.max()+1; top = np.zeros(n); np.maximum.at(top, g, lift); m = np.zeros((n, 3)); np.add.at(m, g, kn); m = m[g]; m /= np.maximum(np.linalg.norm(m, axis=1), 1e-9)[:, None]
    kit.v = kit.v+m*top[g][:, None]
    # how far the skin steps back from the eye (never sideways) when it is drawn: under cloth the cloth always wins
    leg = v0[used][:, 1] < waist-.03*k; step = np.zeros(len(v0)); step[used] = np.where(leg, .024*sm(.0, .035*k, v0[used][:, 1]-hem), .026*sm(-.004, .014*k, depth)); return push, step, worst
