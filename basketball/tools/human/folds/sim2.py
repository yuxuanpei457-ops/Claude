"""What the uniform does in a pose: bend body and cloth as the game does, then let the cloth settle around the bent body (small steps: the cloth does not stretch)."""
import sys, pickle, time, json, os
import numpy as np
sys.path.insert(0, os.environ.get('FOLDS','.')+'/')
from sim import *
from numba import njit
import garments
@njit(cache=True, fastmath=True)
def _s(f, lo, h, x, y, z):
    a = (x-lo[0])/h; b = (y-lo[1])/h; c = (z-lo[2])/h
    a = min(max(a, 0.0), f.shape[0]-1.001); b = min(max(b, 0.0), f.shape[1]-1.001); c = min(max(c, 0.0), f.shape[2]-1.001)
    i, j, k = int(a), int(b), int(c); a -= i; b -= j; c -= k
    return ((f[i,j,k]*(1-a)+f[i+1,j,k]*a)*(1-b)+(f[i,j+1,k]*(1-a)+f[i+1,j+1,k]*a)*b)*(1-c)+((f[i,j,k+1]*(1-a)+f[i+1,j,k+1]*a)*(1-b)+(f[i,j+1,k+1]*(1-a)+f[i+1,j+1,k+1]*a)*b)*c
@njit(cache=True, fastmath=True)
def settle2(x, w, e, el, b, bl, kc, kb, f, lo, h, eps, g, n, dt, damp, mu, vmax, x0, rm):
    N = len(x); v = np.zeros_like(x); p = x.copy(); q = .004
    for s in range(n):
        for i in range(N):
            if w[i] == 0: p[i] = x[i]; continue
            v[i, 1] -= g*dt; sp = (v[i,0]**2+v[i,1]**2+v[i,2]**2)**.5; m = damp if sp < vmax else damp*vmax/sp
            for k in range(3): v[i, k] *= m; p[i, k] = x[i, k]+v[i, k]*dt
        for it in range(2):
            for jj in range(len(e)):
                j = jj if (s+it) % 2 == 0 else len(e)-1-jj
                a, c = e[j, 0], e[j, 1]; wa, wc = w[a], w[c]
                if wa+wc == 0: continue
                dx, dy, dz = p[a,0]-p[c,0], p[a,1]-p[c,1], p[a,2]-p[c,2]; L = (dx*dx+dy*dy+dz*dz)**0.5+1e-12
                k = 1.0 if L > el[j] else kc
                t = k*(L-el[j])/L/(wa+wc)
                p[a,0] -= wa*t*dx; p[a,1] -= wa*t*dy; p[a,2] -= wa*t*dz; p[c,0] += wc*t*dx; p[c,1] += wc*t*dy; p[c,2] += wc*t*dz
        for j in range(len(b)):
            a, c = b[j, 0], b[j, 1]; wa, wc = w[a], w[c]
            if wa+wc == 0: continue
            dx, dy, dz = p[a,0]-p[c,0], p[a,1]-p[c,1], p[a,2]-p[c,2]; L = (dx*dx+dy*dy+dz*dz)**0.5+1e-12
            if L >= bl[j]: continue
            t = kb*(L-bl[j])/L/(wa+wc)
            p[a,0] -= wa*t*dx; p[a,1] -= wa*t*dy; p[a,2] -= wa*t*dz; p[c,0] += wc*t*dx; p[c,1] += wc*t*dy; p[c,2] += wc*t*dz
        for i in range(N):
            if w[i] == 0: continue
            d = _s(f, lo, h, p[i,0], p[i,1], p[i,2])
            if d < eps[i]:
                gx = _s(f,lo,h,p[i,0]+q,p[i,1],p[i,2])-_s(f,lo,h,p[i,0]-q,p[i,1],p[i,2]); gy = _s(f,lo,h,p[i,0],p[i,1]+q,p[i,2])-_s(f,lo,h,p[i,0],p[i,1]-q,p[i,2]); gz = _s(f,lo,h,p[i,0],p[i,1],p[i,2]+q)-_s(f,lo,h,p[i,0],p[i,1],p[i,2]-q)
                L = (gx*gx+gy*gy+gz*gz)**0.5+1e-12; gx /= L; gy /= L; gz /= L; c = eps[i]-d; p[i,0] += gx*c; p[i,1] += gy*c; p[i,2] += gz*c
                tx, ty, tz = p[i,0]-x[i,0], p[i,1]-x[i,1], p[i,2]-x[i,2]; nn = tx*gx+ty*gy+tz*gz; tx -= nn*gx; ty -= nn*gy; tz -= nn*gz; tl = (tx*tx+ty*ty+tz*tz)**.5+1e-12; r = min(1.0, mu*(c+g*dt*dt*1.5)/tl); p[i,0] -= tx*r; p[i,1] -= ty*r; p[i,2] -= tz*r
        for i in range(N):
            if w[i] == 0: continue
            dx, dy, dz = p[i,0]-x0[i,0], p[i,1]-x0[i,1], p[i,2]-x0[i,2]; L = (dx*dx+dy*dy+dz*dz)**.5+1e-12
            if L > rm[i]: c = rm[i]/L-1; p[i,0] += dx*c; p[i,1] += dy*c; p[i,2] += dz*c          # it stays near where the skeleton takes it
        for i in range(N):
            for k in range(3): v[i,k] = (p[i,k]-x[i,k])/dt; x[i,k] = p[i,k]
    return x
def split4(x, t, extra=()):
    """every triangle into four; values at the corners go along"""
    e = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1); u, inv = np.unique(e, axis=0, return_inverse=True); inv = inv.ravel()+len(x); m = len(t); a, b, c = inv[:m], inv[m:2*m], inv[2*m:]
    f = lambda q: np.concatenate([q, (q[u[:, 0]]+q[u[:, 1]])/2]); t2 = np.concatenate([np.stack(s, 1) for s in ((t[:, 0], a, c), (a, t[:, 1], b), (c, b, t[:, 2]), (a, b, c))]); return f(x), t2, [f(q) for q in extra], u
class Suit2(Suit):
    def __init__(s, B, slack=(.05, .012), far=.030, fine=True, kb=(.004, .008), kc=(.80, .80)):
        super().__init__(B); s.kb, s.kc, s.far = kb, kc, far; k = s.k; w = B['L']['waist']
        for q in s.G:
            W = np.zeros((len(q['x']), 66)); np.put_along_axis(W, q['wi'], q['wx'], 1); x, t = q['x'], q['t']; pin = q['pin'].astype(float); q['x0'], q['t0'] = x, t
            if fine: x, t, (W, pin), _ = split4(x, t, (W, pin))
            pin = pin > .99; e, _, _ = edges_of(t); b = bends_of(t); rng = np.random.default_rng(3); e = e[rng.permutation(len(e))]; b = b[rng.permutation(len(b))]; top = B['J']['upperarm01.L'][1]
            def scale(a):
                m, d = (x[a[:, 0]]+x[a[:, 1]])/2, x[a[:, 1]]-x[a[:, 0]]; hor = 1-(d[:, 1]/np.maximum(np.linalg.norm(d, axis=1), 1e-9))**2
                f = sm(top-.02*k, top-.16*k, m[:, 1]) if q['nm'] == 'j' else sm(w-.03*k, w-.10*k, m[:, 1]); return 1+f*(slack[0]*hor+slack[1]*(1-hor))
            el = np.linalg.norm(x[e[:, 0]]-x[e[:, 1]], axis=1)*scale(e); bl = np.linalg.norm(x[b[:, 0]]-x[b[:, 1]], axis=1)*scale(b); wi, wx = top4(W)
            tr = garments.trim_distance(x, t, keep=(lambda l: l[:, 1].mean() > w+.05*k) if q['nm'] == 'j' else (lambda l: l[:, 1].mean() < w-.10*k)); q['rm'] = s.far*(.10+.90*sm(.006*k, .075*k, tr)) if q['nm'] == 'j' else s.far*1.15*(.15+.85*sm(w-.03*k, w-.13*k, x[:, 1]))
            q.update(x=x, t=t, wi=wi, wx=wx, e=e, el=el, b=b, bl=bl, pin=pin)
    def run(s, Q, n=900, g=1.5, res=.008, dt=1/300, damp=.975, mu=.35, noise=.0015):
        B = s.B; M, f = s.pose(Q); bv = f(B['bv'], s.bi, s.bx)[s.su]; o = {}; lb = [f(q['x'], q['wi'], q['wx']) for q in s.G]; A = np.concatenate(lb); lo, hi = A.min(0)-.06, A.max(0)+.06; sdf = SDF(bv, s.st, lo, hi, res, smooth=.004)
        for i, (q, x0) in enumerate(zip(s.G, lb)):
            n0 = vnormals(x0, q['t']); eps = np.full(len(x0), .0050 if q['nm'] == 'j' else .0060); w = np.where(q['pin'], 0., 1.); x = x0+n0*(np.random.default_rng(5).normal(0, noise, len(x0))*w)[:, None]; d = sdf(x); m = (d < eps) & ~q['pin']
            x[m] += sdf.grad(x[m])*(eps-d)[m][:, None]; x = settle2(x.copy(), w, q['e'], q['el'], q['b'], q['bl'], s.kc[i], s.kb[i], sdf.f, sdf.lo, sdf.h, eps, g, n, dt, damp, mu, 1.5, x0, q['rm'])
            x = cloth.smooth(x, q['t'], 2, .5, fixed=q['pin'], keep=True); o[q['nm']] = dict(lbs=x0, n=n0, x=x)
        return o, bv
REST = np.tile([0, 0, 0, 1.], (22, 1))
if __name__ == '__main__':
    from look import shade
    from PIL import Image
    B = base(); S = Suit2(B); PO = settle.poses(); rows = []
    for i in [int(i) for i in sys.argv[1].split(',')]:
        t0 = time.time(); o, bv = S.run(REST if i < 0 else PO[i]); t1 = time.time(); c = o['j']['lbs'].mean(0); c = (c[0], c[1]-.18, c[2]); r = []
        for which in ('lbs', 'x'):
            for az in (20, 200): r.append(shade([(bv, S.st, (190, 140, 115)), (o['j'][which], S.G[0]['t'], (190, 45, 55)), (o['s'][which], S.G[1]['t'], (190, 45, 55))], az, c=c, W=400, H=560))
        rows.append(np.concatenate(r, 1)); q = lambda a: ((o[a]['x']-o[a]['lbs'])*o[a]['n']).sum(1)*100; print(i, 'sim', round(t1-t0, 1), 's  jersey cm', np.percentile(q('j'), [1, 10, 50, 90, 99]).round(1), 'shorts', np.percentile(q('s'), [1, 10, 50, 90, 99]).round(1), flush=True)
    Image.fromarray(np.concatenate(rows, 0)).save(sys.argv[2], quality=90)
