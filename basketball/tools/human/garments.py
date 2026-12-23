"""Basketball uniform: jersey (tucked in, bloused over the waistband) and shorts, draped on a body."""
import numpy as np
from scipy.spatial import cKDTree
from cloth import *

BAND = 0.0105      # how far the waistband of the shorts stands off the body: the tucked jersey is underneath
def kit_levels(J, H):
    """heights of the uniform on this body; J: joint name -> bind position"""
    k = H/1.98
    return dict(waist=J['spine05'][1]+0.052*k, hem=J['lowerleg01.L'][1]+0.105*k, crotch=J['upperleg01.L'][1]-0.165*k, k=k)

def smooth_rims(v, t, it=12, keep=lambda loop: True):
    """even out the open edges (each loop is smoothed along itself, the cloth next to it follows)"""
    v = v.copy(); d = np.zeros_like(v); w = np.zeros(len(v))
    for l in boundary_loops(t):
        if len(l) < 9 or not keep(v[l]): continue
        p = v[l].copy()
        for i in range(it*2): p += (0.5 if i % 2 == 0 else -0.52)*((np.roll(p, 1, 0)+np.roll(p, -1, 0))/2-p)
        d[l] = p-v[l]; w[l] = 1
    u, _, _ = edges_of(t); rim = w > 0
    for _ in range(3):                                        # spread the correction two or three rings inward
        s = np.zeros_like(d); c = np.zeros(len(v)); np.add.at(s, u[:, 0], d[u[:, 1]]); np.add.at(s, u[:, 1], d[u[:, 0]]); np.add.at(c, u[:, 0], 1); np.add.at(c, u[:, 1], 1)
        d = np.where(rim[:, None], d, 0.75*s/np.maximum(c, 1)[:, None])
    return v+d

def trim_distance(v, t, keep=lambda loop: True):
    """distance to the nearest open edge accepted by keep()"""
    pts = [v[l] for l in boundary_loops(t) if len(l) > 8 and keep(v[l])]
    P = np.concatenate([np.concatenate([p*(1-s)+np.roll(p, -1, 0)*s for s in (0, .25, .5, .75)]) for p in pts])
    return cKDTree(P).query(v)[0]

def jersey_pattern(bv, bt, J, L, size=0.011):
    k = L['k']; sh = J['upperarm01.L']; top = sh[1]+0.057*k; xo, xi = sh[0]*0.735, sh[0]*0.435
    bv0 = smooth(bv, bt, 2)
    v = bv0+vnormals(bv0, bt)*0.008
    x, y, z = np.abs(v[:, 0]), v[:, 1], v[:, 2]; zc = sh[2]
    front = sm(zc-0.045*k, zc+0.045*k, z)
    # arm hole: strap edge running down (cut in a little more on the chest), rounded into a level cut a hand's width below the armpit
    t = np.clip((top-y)/(0.25*k), 0, 1.4); yb = sh[1]-0.236*k
    xb = xo-(0.012+0.012*front)*k*np.sin(np.pi*np.clip(t*0.95, 0, 1)); a, b, kk = xb-x, yb-y, 0.105*k
    q = np.maximum(kk-np.abs(a-b), 0)/kk; f_arm = np.maximum(a, b)+q*q*kk/4
    yF, yB, yS = J['clavicle.L'][1]-0.018*k, J['neck01'][1]-0.047*k, top+0.035*k
    r = np.clip(x/xi, 0, 3); yc = front*(yF+(yS-yF)*r**2.5)+(1-front)*(yB+(yS-yB)*r**3.2)
    f_col = np.where(x > xi*1.6, 1.0, yc-y)
    f = np.minimum(np.minimum(f_arm, f_col), y-(L['waist']-0.008*k))
    hand = x > sh[0]*1.5; f = np.where(hand & (y < top), -1.0, f); f = np.where(y > J['neck02'][1], -1.0, f)
    v, t2 = clip(v, bt, f); v, t2 = largest(v, t2); v, t2 = remesh(v, t2, size)
    return largest(v, t2)

def drape_jersey(bv, bt, J, L, sdf, size=0.011, loose=1.12, blouse=1.034, g=1.9, steps=360, iters=40):
    v, t = jersey_pattern(bv, bt, J, L, size); k = L['k']; w = L['waist']
    lo = np.zeros(len(v), bool)
    for l in boundary_loops(t):
        if v[l][:, 1].mean() < w+0.03*k: lo[l] = True
    # bridge the hollows of the chest and back like cloth does, before gravity gets to work
    p = v.copy(); rim = np.zeros(len(v), bool); rim[np.concatenate(boundary_loops(t))] = True
    for _ in range(40):
        p = smooth(p, t, 1, 0.5, fixed=rim); d = sdf(p); m = d < 0.007; p[m] += sdf.grad(p[m])*(0.007-d[m])[:, None]
    ring = v[lo]; d = sdf(ring); p[lo] = ring+sdf.grad(ring)*(0.004-d)[:, None]
    def scale(mid, dr):
        y = mid[:, 1]; hor = 1-dr[:, 1]**2; body = sm(J['upperarm01.L'][1]-0.02*k, J['upperarm01.L'][1]-0.16*k, y)
        return 1+(loose-1)*body*hor+(blouse-1)*sm(w+0.24*k, w+0.08*k, y)*(1-hor)
    x = drape(p, t, sdf, lo, scale, eps=0.0055, kc=0.55, kb=0.10, g=g, steps=steps, iters=iters)
    x = smooth_rims(smooth(x, t, 2, 0.5, fixed=lo, keep=True), t, keep=lambda l: l[:, 1].mean() > w+0.05*k); least = 0.0045+0.0025*sm(J['upperarm01.L'][1]-0.06*k, J['upperarm01.L'][1], x[:, 1]); d = sdf(x); m = d < least; x[m] += sdf.grad(x[m])*(least-d)[m][:, None]
    # the end that is tucked in lies inside the waistband, the cloth that falls back over it lies outside
    far = np.full(len(x), 1.0); far[lo] = 0; e, _, _ = edges_of(t); el = np.linalg.norm(p[e[:, 0]]-p[e[:, 1]], axis=1)
    for _ in range(8): np.minimum.at(far, e[:, 0], far[e[:, 1]]+el); np.minimum.at(far, e[:, 1], far[e[:, 0]]+el)
    d = sdf(x); g0 = sdf.grad(x); tucked = far < 0.012*k; a = tucked & (d > 0.006); x[a] += g0[a]*(0.006-d[a])[:, None]; b = ~tucked & (x[:, 1] < w+0.006*k); lim = BAND+0.0035; b &= d < lim; x[b] += g0[b]*(lim-d[b])[:, None]
    return p, x, t

def shorts_pattern(bv, J, L, size=0.012, room=1.0, split=2.4):
    from skimage.measure import marching_cubes
    k = L['k']; w, hem, cr = L['waist'], L['hem'], L['crotch']; hip, knee = J['upperleg01.L'], J['lowerleg01.L']
    h = 0.007; lo = np.array([-0.36*k, hem-0.03, -0.24*k]); hi = np.array([0.36*k, w+0.03, 0.30*k]); dim = np.ceil((hi-lo)/h).astype(int)
    X, Y, Z = np.meshgrid(*[lo[i]+np.arange(dim[i])*h for i in range(3)], indexing='ij')
    ys = np.arange(cr, w+0.031, 0.01); torso = bv[(np.abs(bv[:, 0]) < 0.3*k)]
    ax, z0, z1 = [], [], []
    for y in ys:
        s = torso[np.abs(torso[:, 1]-y) < 0.014]; ax.append(np.abs(s[:, 0]).max()); z0.append(s[:, 2].min()); z1.append(s[:, 2].max())
    ax, z0, z1 = [np.convolve(np.pad(a, 3, mode='edge'), np.ones(7)/7, 'valid') for a in (np.array(ax), np.array(z0), np.array(z1))]
    ease = 0.004+0.026*k*room*sm(w-0.035*k, cr, ys); A = np.interp(Y, ys, ax+ease); C = np.interp(Y, ys, (z0+z1)/2); D = np.interp(Y, ys, (z1-z0)/2+ease*0.9)
    n = 2.3; F1 = ((np.abs(X/A)**n+np.abs((Z-C)/D)**n)**(1/n)-1)*np.minimum(A, D)+np.maximum(0, cr+0.055*k-Y)*split      # split: how soon the two legs part below the crotch
    s = np.clip((hip[1]-Y)/(hip[1]-knee[1]), -0.2, 1.1); cx = hip[0]+(knee[0]-hip[0])*s+0.006*k; cz = hip[2]+(knee[2]-hip[2])*s+0.022*k*(1-s)+0.006*k
    u = np.clip((Y-hem)/(cr-hem), 0, 1); rx, rz = (0.094+0.014*u)*k*room, (0.102+0.016*u)*k*room
    F2 = (np.sqrt(((np.abs(X)-cx)/rx)**2+((Z-cz)/rz)**2)-1)*np.minimum(rx, rz)+np.maximum(0, Y-hip[1])*1.5
    kk = 0.055*k; q = np.clip(0.5+0.5*(F2-F1)/kk, 0, 1); F = F2*(1-q)+F1*q-kk*q*(1-q)
    v, t, _, _ = marching_cubes(F, 0.0, spacing=(h, h, h)); v = v+lo; t = t[:, ::-1] if False else t
    nrm = vnormals(v, t); 
    if ((v-[0, 0, 0.03])*nrm)[:, [0, 2]].sum(1).mean() < 0: t = t[:, ::-1]
    v, t = clip(v, t, np.minimum(w-v[:, 1], v[:, 1]-hem)); v, t = largest(v, t); v, t = remesh(v, t, size)
    return largest(v, t)

def drape_shorts(bv, J, L, sdf, size=0.012, room=1.05, gather=1.09):
    v, t = shorts_pattern(bv, J, L, size, room); k = L['k']; w, cr = L['waist'], L['crotch']
    band = v[:, 1] > w-0.036*k; p = v.copy(); d = sdf(p[band]); p[band] += sdf.grad(p[band])*(BAND-d)[:, None]; pin = band
    d = sdf(p); m = d < 0.006; p[m] += sdf.grad(p[m])*(0.006-d[m])[:, None]
    side = np.where(v[:, 1] < cr-0.02*k, np.sign(v[:, 0]), 0)
    def scale(mid, dr):
        y = mid[:, 1]; hor = 1-dr[:, 1]**2; return 1+(gather-1)*hor*sm(w-0.03*k, w-0.10*k, y)*(1-0.6*sm(cr, L['hem'], y))
    x = drape(p, t, sdf, pin, scale, eps=0.006, side=side, kc=0.5, kb=0.24, steps=460, iters=14, rest_v=v)
    x = smooth_rims(smooth(x, t, 2, 0.5, fixed=pin, keep=True), t); d = sdf(x); m = d < 0.005; x[m] += sdf.grad(x[m])*(0.005-d[m])[:, None]
    return p, x, t
