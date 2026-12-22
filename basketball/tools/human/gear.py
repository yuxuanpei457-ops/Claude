"""Shoes, socks, wristbands, sleeves, headbands: everything that is not skin, hair or the uniform."""
import numpy as np
from scipy.spatial import cKDTree
import cloth, skin
from cloth import sm
from people import Part, tri, split
from rig import DI
from stars import clip_all
SHOE_WHITE = (.985, .02)                                     # a plain spot of the shoe texture for knitted things

def shell(P, f, off, rgb, name, uvfun, rim=.004, kind=255):
    """copy of the skin where f(points) >= 0, lifted by `off`, cut exactly on f = 0, edges tucked down to the skin"""
    fv = f(P.bv); n = cloth.vnormals(P.bv, P.bt); t = P.bt[(fv[P.bt] > -.03).any(1)]; u, inv = np.unique(t, return_inverse=True)
    v, t, a = clip_all(P.bv[u], inv.reshape(t.shape), fv[u], dict(n=n[u], w=P.bw[u], f=fv[u])); n = a['n']/np.linalg.norm(a['n'], axis=1)[:, None]
    lift = off*(.45+.55*np.sqrt(np.clip(a['f']/rim, 0, 1))); v = v+n*lift[:, None]; w = a['w']/a['w'].sum(1)[:, None]
    return Part(name, v, n, uvfun(v), w, t, col=np.tile(np.r_[rgb, kind], (len(v), 1)), depth=fv)
def rgb(h): return np.array([int(h[i:i+2], 16) for i in (1, 3, 5)])

def along(P, a, b):
    """(position along the bone a->b in metres, angle round it)"""
    A, B = P.J[a], P.J[b]; d = (B-A)/np.linalg.norm(B-A); s = np.cross(d, [0, 0, 1]); s /= np.linalg.norm(s); u = np.cross(d, s)
    return lambda p: ((p-A)@d, np.arctan2((p-A)@s, (p-A)@u)), np.linalg.norm(B-A)

def limb_mask(P, names):
    return P.bw[:, [DI[n] for n in names]].sum(1)

def sock(P, S, top, colour, cuff=None):
    """crew sock from inside the shoe to `top` metres above the floor"""
    m = limb_mask(P, ['lowerleg01'+S, 'lowerleg02'+S, 'foot'+S, 'toe'+S]); fun, L = along(P, 'lowerleg01'+S, 'foot'+S); sd = 1 if S == '.L' else -1
    def f(p): return np.where(p[:, 0]*sd > 0, np.minimum(top-p[:, 1], p[:, 1]-.035*P.H/2), -1)
    def uv(p): s, a = fun(p); return np.stack([a*.055, s], 1)
    q = shell(P, f, .0028, rgb(colour), 'sock'+S, uv)
    if cuff: k = q.v[:, 1] > top-.030; k &= q.v[:, 1] < top-.012; q.tag['col'][k, :3] = rgb(cuff)
    return q
def leg_sleeve(P, S, colour):
    fun, L = along(P, 'lowerleg01'+S, 'foot'+S); sd = 1 if S == '.L' else -1; lo, hi = P.J['foot'+S][1]+.06, P.J['lowerleg01'+S][1]+.115*P.H/2
    def f(p): return np.where(p[:, 0]*sd > 0, np.minimum(hi-p[:, 1], p[:, 1]-lo), -1)
    def uv(p): s, a = fun(p); return np.stack([a*.055, s], 1)
    return shell(P, f, .0034, rgb(colour), 'legsleeve'+S, uv, kind=250)
def arm_band(P, S, a, b, colour, off=.0045, kind=255):
    """from a to b along the arm: 0 shoulder, 1 elbow, 2 wrist"""
    f1, L1 = along(P, 'upperarm01'+S, 'lowerarm01'+S); f2, L2 = along(P, 'lowerarm01'+S, 'wrist'+S); sd = 1 if S == '.L' else -1; E = P.J['lowerarm01'+S]
    d1 = E-P.J['upperarm01'+S]; d1 /= np.linalg.norm(d1); d2 = P.J['wrist'+S]-E; d2 /= np.linalg.norm(d2); bis = d1+d2; bis /= np.linalg.norm(bis)
    def s(p):
        lower = ((p-E)@bis) > 0; return np.where(lower, 1+f2(p)[0]/L2, f1(p)[0]/L1)
    arm = limb_mask(P, ['upperarm01'+S, 'upperarm02'+S, 'lowerarm01'+S, 'lowerarm02'+S, 'wrist'+S]); tr = cKDTree(P.bv)
    def f(p): t = s(p); g = np.minimum((t-a)*np.where(t < 1, L1, L2), (b-t)*np.where(t < 1, L1, L2)); return np.where((p[:, 0]*sd > 0) & (arm[tr.query(p)[1]] > .5), g, -1)
    def uv(p): l, an = f2(p); return np.stack([an*.04, l], 1)
    return shell(P, f, off, rgb(colour), 'band'+S, uv, kind=kind)

def headband(P, pts, colour, press=(), share=92, width=.047, tilt=-.20, flare=.0035):
    """ring round the forehead that lies on `pts` (the skull); hair and head models in `press` are pressed flat underneath it.
    flare: how much wider than its middle an edge may be (the back of a bare skull bulges below the band)"""
    L = skin.landmarks(P); k = L['k']; c = np.array([0, L['eye'][1]+.064*k, L['eye'][2]-.062*k]); ct, st = np.cos(tilt), np.sin(tilt)
    ax = np.array([0, ct, st]); fw = np.array([0, -st, ct]); bare = flare > .01
    if bare: x = (pts[P.bt]-c)@ax; b = np.array([(i, j, 6-i-j) for i in range(7) for j in range(7-i)])/6; pts = np.einsum('kj,tjc->tkc', b, pts[P.bt[(np.abs(x) < width).any(1) & (pts[P.bt][:, :, 1] > c[1]-.09).all(1)]]).reshape(-1, 3)          # the skull itself, a point every two millimetres
    q = pts-c; h = q@ax; m = np.abs(h) < width*.62; q = q[m]; h = h[m]; an = np.arctan2(q[:, 0], q@fw); r = np.hypot(q[:, 0], q@fw); N = 72; rows = np.linspace(-.5, .5, 7); V, nn, uv = [], [], []
    A = np.arange(N)/N*2*np.pi; prof = []
    for j, s in enumerate(rows):
        R = np.zeros(N)
        for i in range(N):
            d = np.abs((an-A[i]+np.pi) % (2*np.pi)-np.pi); mm = (d < (.07 if bare else .13)) & (np.abs(h-s*width) < (.0025 if bare else .010)); R[i] = np.percentile(r[mm], 40 if bare and abs(abs((A[i]+np.pi) % (2*np.pi)-np.pi)-np.pi/2) < .55 else share) if mm.sum() > 2 else np.nan
        prof.append(R)
    from scipy.ndimage import median_filter, uniform_filter1d
    prof = np.array(prof)
    for R in prof: bad = np.isnan(R); R[bad] = np.interp(A[bad], A[~bad], R[~bad], period=2*np.pi) if (~bad).any() else .09
    # single strands of hair must not pull the band out: median, even curve, and the two edges stay close to the middle
    prof = np.stack([uniform_filter1d(median_filter(R, 13, mode='wrap'), 9, mode='wrap') for R in prof]); mid = np.median(prof[1:-1], 0); mid = uniform_filter1d(mid, 7, mode='wrap'); k0 = np.abs(rows)[:, None]*2; prof = np.clip(prof, mid-(.034 if bare else .012)*k0-.001, mid+flare*k0+.001)
    for _ in range(3): prof[1:-1] = prof[1:-1]*.5+(prof[:-2]+prof[2:])*.25
    if bare:            # bare skull: nothing of it may stand out of the band
        top = np.array([[max([0, *r[(np.abs((an-x+np.pi) % (2*np.pi)-np.pi) < .06) & (np.abs(h-y*width) < .0025)]]) for x in A] for y in rows]); ear = np.abs(np.abs((A+np.pi) % (2*np.pi)-np.pi)-np.pi/2) < .55; top[:, ear] = 0; prof = np.maximum(prof, top+.0008); prof = np.maximum(prof, uniform_filter1d(prof, 5, axis=1, mode='wrap'))
    for j, s in enumerate(rows):
        bulge = .0010+.0034*np.sqrt(np.clip(1-(2*s)**2, 0, 1)); R = prof[j]+bulge; A1 = np.r_[A, 2*np.pi]+np.pi; R = np.roll(R, -N//2); R = np.r_[R, R[0]]; d = np.sin(A1)[:, None]*np.array([1, 0, 0])+np.cos(A1)[:, None]*fw       # the seam is at the back
        V.append(c+d*R[:, None]+ax*(s*width)); nn.append(d*np.sqrt(np.clip(1-(1.7*s)**2, .1, 1))+ax*1.7*s); uv.append(np.stack([A1*.1, np.full(N+1, s*width)], 1))
    t = [];
    for j in range(len(rows)-1):
        for i in range(N): a, b = j*(N+1)+i, j*(N+1)+i+1; t += [(a, b, a+N+1), (b, b+N+1, a+N+1)]
    for p in press:
        q = p.v-c; h = q@ax; x, z = q[:, 0], q@fw; r = np.hypot(x, z); a = np.arctan2(x, z) % (2*np.pi)*N/(2*np.pi); i0 = a.astype(int) % N; f = a-np.floor(a); g = np.clip(h/width+.5, 0, 1)*6; j0 = np.minimum(g.astype(int), 5); e = g-j0
        R = (prof[j0, i0]*(1-f)+prof[j0, (i0+1) % N]*f)*(1-e)+(prof[j0+1, i0]*(1-f)+prof[j0+1, (i0+1) % N]*f)*e-.0012; on = 1-sm(width*.5+(.002 if bare else -.004), width*.5+.011, np.abs(h)); nr = np.minimum(r, R*on+r*(1-on)); m = nr < r-1e-6
        p.v = p.v.copy(); p.v[m] += (np.array([1, 0, 0])*x[m, None]+fw*z[m, None])*(nr[m]/r[m]-1)[:, None]
    V, nn = np.concatenate(V), np.concatenate(nn); nn /= np.linalg.norm(nn, axis=1)[:, None]; w = np.zeros((len(V), P.bw.shape[1])); w[:, DI['head']] = 1
    return Part('headband', V, nn, np.concatenate(uv), w, np.array(t), col=np.tile(np.r_[rgb(colour), 255], (len(V), 1)))

def under(P, q, edge=.012):
    """skin points that lie under a sleeve or sock, away from its ends"""
    from garments import trim_distance
    d, i = cKDTree(q.v).query(P.bv); return (d < .009) & (trim_distance(q.v, q.t)[i] > edge)

def shoes(P, rel, upper, accent, scale=1.05):
    """fitted shoes, a little larger and with a thicker sole than the running shoe they come from"""
    q = P.wear(rel); u = q.uv[q.t]; q = q.sub(~((u[:, :, 0] > .76) & (u[:, :, 1] < .16)).all(1)); v = q.v.copy()                       # without the sock that comes with the shoe
    for S, sd in (('.L', 1), ('.R', -1)):
        m = v[:, 0]*sd > 0; c = np.array([P.J['foot'+S][0], 0, P.J['foot'+S][2]+.045*P.H/2]); d = v[m]-c; low = 1-sm(.05, .11, v[m][:, 1])
        d[:, 0] *= 1+(scale+.03-1)*low; d[:, 2] *= 1+(scale-1)*low; v[m] = c+d
    q.v = v; q.n = cloth.vnormals(v, q.t); q.tag = dict(col=np.tile(np.r_[rgb(upper), 0], (len(v), 1)), accent=accent); return weld_normals(q)
def weld_normals(q):
    """UV seams must not show in the shading: average the normals of vertices at the same place"""
    key = np.round(q.v*20000).astype(np.int64); _, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.ravel(); a = np.zeros((inv.max()+1, 3)); np.add.at(a, inv, q.n); n = a[inv]; q.n = n/np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]; return q
def merge(name, ps):
    o = 0; t = []
    for p in ps: t.append(p.t+o); o += len(p.v)
    return Part(name, *[np.concatenate([getattr(p, a) for p in ps]) for a in ('v', 'n', 'uv', 'w')], np.concatenate(t), col=np.concatenate([p.tag['col'] for p in ps]))

def shoe_texture(root, size=1024):
    """photo of the shoe -> R: brightness, G: how much the team colour tints it. The maker's mark on the toe is painted out"""
    from PIL import Image
    im = np.asarray(Image.open(root+'/clothes/shoes06/shoes06_diffuse.png').convert('RGB')).astype(np.float64)/255; s = im.shape[0]
    y0, y1, x0, x1 = [int(a*s) for a in (.785, .835, .450, .520)]; dy = int(.055*s); w = np.zeros((y1-y0, x1-x0)); yy, xx = np.mgrid[0:y1-y0, 0:x1-x0]; w = np.clip(np.minimum.reduce([yy, y1-y0-1-yy, xx, x1-x0-1-xx])/8, 0, 1)[..., None]; im[y0:y1, x0:x1] = im[y0:y1, x0:x1]*(1-w)+im[y0-dy:y1-dy, x0:x1]*w
    l = (im*[.3, .55, .15]).sum(2); b = np.clip((im[..., 2]-im[..., 0]*1.15-.03)/.12, 0, 1); L = np.where(b > .5, np.clip(l*2.55, 0, 1), np.clip(l*1.12, 0, 1)); from scipy.ndimage import gaussian_filter; b = gaussian_filter(b, .8); L = L*(1-0)
    out = np.stack([L, b, np.zeros_like(L)], 2); out[:int(.05*s), int(.955*s):] = [1, 0, 0]; return (np.clip(out, 0, 1)*255).astype(np.uint8)
