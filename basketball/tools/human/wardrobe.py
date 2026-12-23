"""Street clothes, warm-ups and fan wear for everybody who is not playing.

A garment starts as a shell around the standing body (an offset of its distance field, cut open at neck, sleeves and hem). It sits
down together with the body and is then draped by the small cloth simulation in cloth.py: every fold comes from there."""
import numpy as np
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
import cloth
from cloth import SDF, sm, clip, largest, remesh, boundary_loops, vnormals, edges_of
from rig import DI, DEF

def lerp(a, b, t): return a+(b-a)*t
class Fit:
    """the standing body: its distance field and the places the cuts hang on"""
    def __init__(self, P, h=.008):
        self.P = P; self.J = P.J; lo, hi = P.bv.min(0)-.07, P.bv.max(0)+.07; self.k = P.H/1.74
        self.sdf = SDF(P.bv, P.bt, lo, hi, h); self.h, self.lo = h, lo
    def grid(self):
        s = self.sdf; return np.meshgrid(*[s.lo[i]+np.arange(s.dim[i])*s.h for i in range(3)], indexing='ij')
    def arm(self, x, y, z):
        """how far along the arm a point lies (0 shoulder, 1 elbow, 2 wrist) and its distance from the arm's axis"""
        J, p = self.J, np.stack([np.abs(x), y, z], -1); a, b, c = J['upperarm01.L'], J['lowerarm01.L'], J['wrist.L']; out = None
        for i, (u, v) in enumerate(((a, b), (b, c))):
            d = v-u; t = ((p-u)@d)/(d@d); tc = np.clip(t, -9 if i == 0 else 0, 1 if i == 0 else 9); r = np.linalg.norm(p-(u+tc[..., None]*d), axis=-1)
            out = (i+tc, r) if out is None else (np.where(r < out[1], i+tc, out[0]), np.minimum(r, out[1]))
        return out
    def leg(self, x, y, z):
        """0 hip, 1 knee, 2 ankle; distance from the axis"""
        J, p = self.J, np.stack([np.abs(x), y, z], -1); a, b, c = J['upperleg01.L'], J['lowerleg01.L'], J['foot.L']; out = None
        for i, (u, v) in enumerate(((a, b), (b, c))):
            d = v-u; t = ((p-u)@d)/(d@d); tc = np.clip(t, -9 if i == 0 else 0, 1 if i == 0 else 9); r = np.linalg.norm(p-(u+tc[..., None]*d), axis=-1)
            out = (i+tc, r) if out is None else (np.where(r < out[1], i+tc, out[0]), np.minimum(r, out[1]))
        return out

def iso(F, lo, h):
    from skimage.measure import marching_cubes
    v, t, _, _ = marching_cubes(F, 0.0, spacing=(h,)*3); v = v+lo; n = vnormals(v, t); g = cloth.sample(F.astype(np.float64), np.asarray(lo, float), h, v+n*.004)
    return v, (t[:, ::-1] if g.mean() < 0 else t)

def top(f, sleeve=.62, hem=-.055, ease=(.010, .024, .030), arm=.016, cuff=None, neck=(.012, .030), stand=0.0, hood=False, tank=False, size=.0125):
    """sleeve: where it ends (0 shoulder, 1 elbow, 2 wrist); hem: height below the hip joints; ease: chest, belly, hem; neck: how far the
    opening lies above the collar bones in front, above the neck joint behind; stand: height of a collar that stands up"""
    J, k = f.J, f.k; X, Y, Z = f.grid(); sh, hip, el = J['upperarm01.L'], J['upperleg01.L'], J['lowerarm01.L']; yh = hip[1]+hem*k; t, r = f.arm(X, Y, Z); onarm = (r < .105*k) & (t > .12)
    s = gaussian_filter(f.sdf.f, .013/f.h); s = np.maximum(s, f.sdf.f-.010)                 # the cloth bridges the small hollows of the body
    e = np.interp(Y, [yh, lerp(yh, sh[1], .42), lerp(yh, sh[1], .82), sh[1]+.02, sh[1]+.09*k], [ease[2], ease[1], ease[0], ease[0]*.75, .004])
    ea = np.interp(t, [0, .25, .9, 1.1, 1.8, 2.0], [ease[0], arm, arm*1.05, arm*1.05, arm if cuff is None else arm*1.1, arm if cuff is None else cuff]); w = sm(-.05, .22, t)*(r < .13*k); e = lerp(e, ea, w)*k
    F = s-e
    if hood:
        c = J['neck01']+np.array([0, .012, -.058])*k; q = np.sqrt((X/(.118*k))**2+((Y-c[1])/(.050*k))**2+((Z-c[2])/(.058*k))**2)-1; H = q*.055*k; b = .03*k; u = np.clip(.5+.5*(F-H)/b, 0, 1); F = F*(1-u)+H*u-b*u*(1-u)
    v, tr = iso(F, f.lo, f.h); x, y, z = v.T; t, r = f.arm(x, y, z)
    yF, yB = J['clavicle.L'][1]+neck[0]*k, J['neck01'][1]+neck[1]*k; zF, zB = J['clavicle.L'][2]+.030*k, J['neck01'][2]-.055*k; plane = lerp(yB, yF, np.clip((z-zB)/(zF-zB), 0, 1))+stand*k
    keep = np.minimum(y-yh, np.where((r < .15*k) & (t > .3), (sleeve-t)*.24*k, 1)); c = J['neck01']; ring = (np.sqrt((x/(.080+stand*.1))**2+((z-c[2]-.004)/.078)**2)/k-1)*.08*k; keep = np.minimum(keep, np.maximum(plane-y, np.where(y > sh[1]-.06*k, ring, 1))); keep = np.where(y > J['neck03'][1]+.02*k, -1, keep)
    if tank:        # an arm hole in place of sleeves
        up = sh[1]+.057*k; u = np.clip((up-y)/(.25*k), 0, 1.4); xb = sh[0]*.80-.020*k*np.sin(np.pi*np.clip(u*.95, 0, 1)); a, b = xb-np.abs(x), sh[1]-.215*k-y; q = np.maximum(.105*k-np.abs(a-b), 0)/(.105*k); keep = np.minimum(keep, np.maximum(a, b)+q*q*.105*k/4)
    v, tr = clip(v, tr, keep); v, tr = largest(v, tr); v, tr = remesh(v, tr, size); return largest(v, tr)

def bottom(f, end=1.93, ease=(.006, .016, .018), hemr=.068, waist=.045, crotch=0.0, size=.0125):
    """end: 1 knee, 2 ankle; ease: waist, seat, thigh; hemr: radius of the leg opening"""
    J, k = f.J, f.k; X, Y, Z = f.grid(); hip, kn, an = J['upperleg01.L'], J['lowerleg01.L'], J['foot.L']; yw = J['spine05'][1]+waist*k; t, r = f.leg(X, Y, Z)
    s = gaussian_filter(f.sdf.f, .012/f.h); s = np.maximum(s, f.sdf.f-.010); e = np.interp(Y, [kn[1], lerp(kn[1], hip[1], .75), hip[1], yw], [ease[2], ease[2], ease[1], ease[0]])*k; F = s-e
    R = np.interp(t, [.35, .8, 1.0, 1.35, 2.0], [0, hemr*.9, hemr*1.02, hemr*1.05, hemr])*k; R = np.where(t > .35, R, 0); F = np.minimum(F, np.where(R > 0, r-R, 9))     # the leg of the trousers is a tube, not a second skin
    F = np.where(np.abs(X) < .003, np.maximum(F, np.where(Y < hip[1]-(.075+crotch)*k, .004, -1)), F); F[(np.abs(X) > .30*k) & (Y > hip[1]-.12*k)] = 1; F = np.where((f.arm(X, Y, Z)[1] < .06*k) & (np.abs(X) > .2*k), 1, F)
    v, tr = iso(F, f.lo, f.h); x, y, z = v.T; t, r = f.leg(x, y, z); keep = np.minimum(yw-y, np.where(y < hip[1]-.05, (end-t)*.40*k, 1)); v, tr = clip(v, tr, keep); v, tr = largest(v, tr); v, tr = remesh(v, tr, size); return largest(v, tr)

class Box:
    """distance to a box"""
    def __init__(self, lo, hi, tilt=0): self.c = (np.array(lo)+hi)/2.; self.h = (np.array(hi)-lo)/2.; self.a = tilt
    def __call__(self, p):
        q = p-self.c; c, s = np.cos(self.a), np.sin(self.a); q = np.stack([q[..., 0], q[..., 1]*c-q[..., 2]*s, q[..., 1]*s+q[..., 2]*c], -1); d = np.abs(q)-self.h
        return np.linalg.norm(np.maximum(d, 0), axis=-1)+np.minimum(d.max(-1), 0)

def around(meshes, boxes=(), pad=.09, h=.007, only=None):
    """distance field of posed surfaces and boxes, over the box `only` (lo, hi) or around everything"""
    V = np.concatenate([m[0] for m in meshes]); o, T = 0, []
    for v, t in meshes: T.append(t+o); o += len(v)
    T = np.concatenate(T); lo, hi = (V.min(0)-pad, V.max(0)+pad) if only is None else only; s = SDF(V, T, lo, hi, h)
    if boxes:
        G = np.stack(np.meshgrid(*[s.lo[i]+np.arange(s.dim[i])*h for i in range(3)], indexing='ij'), -1)
        for b in boxes: s.f = np.minimum(s.f, b(G))
    return s

def settle(v, t, rest, sdf, pin=None, scale=None, eps=.0055, kc=.75, kb=.05, g=7.0, steps=260, iters=16, noise=.0012, seed=0, polish=2):
    """the posed shell finds its folds"""
    eps = np.broadcast_to(np.asarray(eps, float), (len(v),)); p = v+np.random.default_rng(seed).normal(0, noise, v.shape); pin = np.zeros(len(v), bool) if pin is None else pin; p[pin] = v[pin]; 
    for _ in range(3): d = sdf(p); m = (d < eps) & ~pin; p[m] += sdf.grad(p[m])*(eps-d)[m][:, None]
    x = cloth.drape(p, t, sdf, pin, scale, eps=eps, kc=kc, kb=kb, g=g, steps=steps, iters=iters, damp=.97, rest_v=rest)
    if polish: x = cloth.smooth(x, t, polish, .5, fixed=pin, keep=True)
    d = sdf(x); m = (d < eps*.8) & ~pin; x[m] += sdf.grad(x[m])*(eps*.8-d)[m][:, None]; return x

# ---------------------------------------------------------------- what is on the cloth
def covered(body, suit, far=.09):
    """corners of the skin that lie under cloth, and the triangles that are well inside such an area"""
    import trimesh
    m = trimesh.Trimesh(suit[0], suit[1], process=False); I = m.ray; c = I.intersects_any(body.v-body.n*.006, body.n) & (cKDTree(suit[0]).query(body.v)[0] < far)
    _, inv = np.unique(np.round(body.v, 5), axis=0, return_inverse=True); inv = inv.ravel(); t = inv[body.t]; deep = np.ones(inv.max()+1, bool); np.logical_and.at(deep, inv, c)
    for _ in range(2):      # two rings stay along every edge
        ok = deep[t].all(1); deep[:] = True
        for k in range(3): np.logical_and.at(deep, t[:, k], ok)
    return c, deep[t].all(1)
def sink(body, c, thin):
    """how far covered skin steps back: the further in under the cloth, the deeper (thin: less, there is only a wrist). A sleeve slides over the arm when it is raised, and nothing may show through"""
    d = cKDTree(body.v[~c]).query(body.v)[0] if not c.all() else np.ones(len(body.v)); return np.where(c, np.clip(.010+.55*d, 0, np.where(thin, .013, .030)), 0)[:, None]

class Garment:
    """a draped shell. v0, n0: standing; v: as it lies on the person; a: distances to its openings, place on arm or leg"""
    def __init__(self, name, f, v0, t, w, kind, **o):
        self.name, self.f, self.v0, self.t, self.w, self.kind, self.o = name, f, v0, t, w, kind, o; self.n0 = vnormals(v0, t); self.v = None
        L = [v0[l] for l in boundary_loops(t) if len(l) > 8]; mid = [l.mean(0) for l in L]; far = np.full(len(v0), 9.); self.a = {}
        dist = lambda ls: cKDTree(np.concatenate([np.concatenate([l*(1-s)+np.roll(l, -1, 0)*s for s in (0, .25, .5, .75)]) for l in ls])).query(v0)[0] if ls else far
        if name == 'top':
            up = [l for l, m in zip(L, mid) if abs(m[0]) < .06 and m[1] > f.J['upperarm01.L'][1]-.05]; low = [l for l, m in zip(L, mid) if abs(m[0]) < .06 and m[1] < f.J['spine03'][1]]; arm = [l for l, m in zip(L, mid) if abs(m[0]) > .10]
            self.a = dict(neck=dist(up), hem=dist(low), cuff=dist(arm)); self.a['t'], self.a['r'] = f.arm(*v0.T)
        else:
            up = [l for l, m in zip(L, mid) if abs(m[0]) < .04]; low = [l for l, m in zip(L, mid) if abs(m[0]) >= .04]; self.a = dict(waist=dist(up), hem=dist(low)); self.a['t'], self.a['r'] = f.leg(*v0.T)
    def tuck(self, over):
        """what the other garment hangs over gives way to it: a little deeper near its edge, gone further in"""
        self.n = vnormals(self.v, self.t); c, deep = covered(self, (over.v, over.t), .05); self.v = self.v-self.n*np.where(c, .014, 0)[:, None]; u, t = np.unique(self.t[~deep], return_inverse=True); self.t = t.reshape(-1, 3)
        for k in ('v0', 'n0', 'v', 'w', 'n'): setattr(self, k, getattr(self, k)[u])
        self.a = {k: x[u] for k, x in self.a.items()}
    def attr(self): self.keys = list(self.a); return np.concatenate([self.v0, self.n0, np.stack([self.a[k] for k in self.keys], 1)], 1)
    def paint(self, A): d = {k: A[:, 6+i] for i, k in enumerate(self.keys)}; return PAINT[self.kind](self.f, A[:, :3], A[:, 3:6]/np.maximum(np.linalg.norm(A[:, 3:6], axis=1), 1e-9)[:, None], d, self.o)

def line(d, at, w): return np.exp(-((d-at)/w)**2)
_nz = {}
def noise(p, s, seed=0):
    """soft bumps of size s, mean 0"""
    if seed not in _nz: _nz[seed] = np.random.default_rng(seed).normal(0, 1, (32, 32, 32))
    N = _nz[seed]; q = np.asarray(p)/s; i = np.floor(q).astype(int); f = q-i; f = f*f*(3-2*f); o = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): o = o+N[(i[:, 0]+a) % 32, (i[:, 1]+b) % 32, (i[:, 2]+c) % 32]*np.abs(1-a-f[:, 0])*np.abs(1-b-f[:, 1])*np.abs(1-c-f[:, 2])
    return o
_tx = {}
def words(text, bold=True, w=512):
    """the text as a picture (h, w), 0..1"""
    from PIL import Image, ImageDraw, ImageFont
    if text not in _tx:
        import glob
        fs = [x for n in ('LiberationSansNarrow-Bold', 'DejaVuSansCondensed-Bold', 'LiberationSans-Bold', 'DejaVuSans-Bold') for x in glob.glob('/usr/share/fonts/**/'+n+'.ttf', recursive=True)]; F = ImageFont.truetype(fs[0], 200); b = F.getbbox(text); im = Image.new('L', (b[2]-b[0]+8, b[3]-b[1]+8)); ImageDraw.Draw(im).text((4-b[0], 4-b[1]), text, font=F, fill=255); _tx[text] = np.asarray(im)/255.
    return _tx[text]
def stamp(p, n, text, at, wide, back=False, arch=0.0):
    """how much of a printed text covers each point: at = (x, y) of its middle, wide in metres"""
    T = words(text); h, w = T.shape; u = .5+(-1 if back else 1)*(p[:, 0]-at[0])/wide          # seen from the front his left (+x) is on the right
    v = .5-(p[:, 1]-at[1]-arch*(1-(2*u-1)**2))/(wide*h/w); ok = (u > 0) & (u < 1) & (v > 0) & (v < 1) & ((n[:, 2] < -.1) if back else (n[:, 2] > .1)); o = np.zeros(len(p)); o[ok] = T[np.clip((v[ok]*h).astype(int), 0, h-1), np.clip((u[ok]*w).astype(int), 0, w-1)]; return o

B0 = .62        # brightness of tinted cloth; the colour comes with the instance
def _knit(f, p, d, o):
    b = B0*(1+.030*noise(p, .035, 1)+.02*noise(p, .012, 2)); rib = d['neck'] < .017; b = np.where(rib, b*.90, b); b = b*(1-.30*line(d['neck'], .0185, .0022))*(1-.22*line(d['hem'], .022, .0018))*(1-.22*line(d['cuff'], .020, .0018)); return b*(1-.16*line(d['t'], .06, .022)*(d['r'] < .16))
def _out(b, tint=1.0): b = np.asarray(b, float); return np.repeat(b[:, None], 3, 1), np.broadcast_to(np.asarray(tint, float), b.shape).copy()
def _print(rgb, tint, m, c=(.80, .79, .76)): return rgb*(1-m[:, None])+np.array(c)*m[:, None], tint*(1-m)
def p_tee(f, p, n, d, o):
    rgb, t = _out(_knit(f, p, d, o)); k = f.k; y = f.J['spine01'][1]
    if o.get('text'): rgb, t = _print(rgb, t, stamp(p, n, o['text'], (0, y-.005*k), .25*k, arch=.012)*.95)
    if o.get('num'): rgb, t = _print(rgb, t, stamp(p, n, o['num'], (0, y-.105*k), .15*k)*.95)
    return rgb, t
def p_jersey(f, p, n, d, o):
    """a fan's jersey over a T-shirt, or the uniform itself with bare arms"""
    b = _knit(f, p, d, o); k = f.k; bare = o.get('cut', {}).get('tank', False); tee = (d['r'] < .17*k) & (d['t'] > .13) & (not bare); edge = line(d['cuff'], .010, .008) if bare else line(d['t'], .115, .030)*(d['r'] < .17*k); ring = d['neck'] < .030; rgb, t = _out(np.where(tee, b*o.get('tee', 1.15), b), np.where(tee, 0, 1.0)); trim = np.clip(np.maximum(edge, line(d['neck'], .024, .008)), 0, 1)*~tee
    rgb, t = _print(rgb, t, trim*.9); y = f.J['spine01'][1]; word = o.get('text', 'BLAZE')
    if word: rgb, t = _print(rgb, t, stamp(p, n, word, (0, y+.022*k), .21*k, arch=.01)*.95)
    rgb, t = _print(rgb, t, stamp(p, n, o.get('num', '23'), (0, y-(.085 if word else .045)*k), (.15 if word else .19)*k)*.95); rgb, t = _print(rgb, t, stamp(p, n, o.get('num', '23'), (0, y+.015*k), .20*k, back=True)*.95); return rgb, t
def p_hoodie(f, p, n, d, o):
    b = B0*(1+.045*noise(p, .05, 1)+.03*noise(p, .015, 2)); k = f.k; a = np.arctan2(p[:, 0], p[:, 2]); rib = (d['hem'] < .05) | (d['cuff'] < .05); b = np.where(rib, b*(.86+.05*np.cos(a*90)), b)*(1-.30*line(d['hem'], .052, .003))*(1-.30*line(d['cuff'], .052, .003))
    x, y = np.abs(p[:, 0]), p[:, 1]; hem = f.J['upperleg01.L'][1]; fr = n[:, 2] > .1; h = y-hem; side = .135*k-.55*np.clip(h-.075*k, 0, 1); pk = fr & (h > .0) & (h < .175*k) & (x < side+.004); e = np.minimum(np.abs(x-side), np.abs(h-.172*k)); b = b*(1-.35*pk*line(e, 0, .004)); b = b*(1-.12*line(d['t'], .06, .02)*(d['r'] < .16))
    rgb, t = _out(b); s = fr*line(x, .030*k+.004*np.sin(y*40), .0045)*(y < f.J['clavicle.L'][1]-.01)*(y > f.J['clavicle.L'][1]-.105*k); rgb, t = _print(rgb, t, np.clip(s*1.3, 0, .9)); c = f.J['neck01']; dark = np.exp(-(((p[:, 0])/.075)**2+((p[:, 1]-c[1]-.035*k)/.03)**2+((p[:, 2]-c[2]+.03*k)/.05)**2)); rgb = rgb*(1-.45*np.clip(dark, 0, 1))[:, None]
    if o.get('text'): rgb, t = _print(rgb, t, stamp(p, n, o['text'], (0, f.J['spine01'][1]-.02*k), .24*k)*.92)
    return rgb, t
def _zip(p, n, y0, y1): return (n[:, 2] > .05)*line(p[:, 0], 0, .0045)*(p[:, 1] < y0)*(p[:, 1] > y1)
def _sign(p, n, x, y):
    """a small stitched mark on the chest: two slanting strokes"""
    u, v = p[:, 0]-x, p[:, 1]-y; return (n[:, 2] > .2)*.5*sum(np.exp(-(((u-.35*v-o)/.0035)**4+(v/.0085)**4)) for o in (-.006, .006))
def p_quarter(f, p, n, d, o):
    b = B0*(1+.025*noise(p, .06, 1)); k = f.k; c = f.J['clavicle.L'][1]; z = _zip(p, n, 9, c-.15*k); b = b*(1-.55*z)*(1-.18*line(d['neck'], .040, .003))*(1-.2*line(d['hem'], .03, .002))*(1-.2*line(d['cuff'], .035, .002))*(1-.15*line(d['t'], .05, .02)*(d['r'] < .16)); rgb, t = _out(b); return _print(rgb, t, _sign(p, n, .075*k, c-.075*k))
def p_warmup(f, p, n, d, o):
    """team jacket or shooting shirt: a light panel down the sleeve, side panels, a zip"""
    b = B0*(1+.02*noise(p, .06, 1)); k = f.k; J = f.J; on = (d['r'] < .13*k) & (d['t'] > .02); u = J['lowerarm01.L']-J['upperarm01.L']; u = u/np.linalg.norm(u); g = np.array([-u[1], u[0], 0]); q = p*[1, 1, 1]; m = np.stack([np.sign(p[:, 0])*n[:, 0], n[:, 1], n[:, 2]], 1)@g; pan = on*sm(.80, .90, m); s = (~on)*sm(.93, .98, np.abs(n[:, 0]))*(p[:, 1] < J['upperarm01.L'][1]-.08*k)
    b = b*(1-.2*line(d['hem'], .03, .002))*(1-.2*line(d['cuff'], .03, .002))*(1-.16*line(d['neck'], .040, .003)); 
    if o.get('zip'): b = b*(1-.6*_zip(p, n, 9, -9))
    rgb, t = _out(b); rgb, t = _print(rgb, t, np.clip(np.maximum(pan, s), 0, 1)*.94); y = J['spine01'][1]
    if o.get('text'): rgb, t = _print(rgb, t, stamp(p, n, o['text'], (0, y+.01*k), .24*k, arch=.012)*.95)
    if o.get('back'): rgb, t = _print(rgb, t, stamp(p, n, o['back'], (0, y+.03*k), .27*k, back=True)*.95)
    return rgb, t
def p_flannel(f, p, n, d, o):
    a = np.arctan2(p[:, 0], p[:, 2])*.155; on = (d['r'] < .13) & (d['t'] > .1); u = np.where(on, d['t']*.25, a); v = np.where(on, np.arctan2(p[:, 2]-.02, p[:, 1])*.05, p[:, 1]); w = lambda x, s: (np.sin(x*2*np.pi/s) > .1)*1.; q = B0*(1.05-.38*w(u, .062)-.38*w(v, .062)); thin = np.maximum(line((u % .062), .047, .0022), line((v % .062), .047, .0022)); q = q*(1+.5*thin); k = f.k
    c = f.J['clavicle.L'][1]; gap = (n[:, 2] > .02)*(np.abs(p[:, 0]) < (.030+.020*np.clip((c-p[:, 1])/.4, 0, 1))*k)*(d['neck'] < 9); q = q*(1-.4*line(d['neck'], .035, .004))*(1-.5*(n[:, 2] > .02)*line(np.abs(p[:, 0]), (.034+.020*np.clip((c-p[:, 1])/.4, 0, 1))*k, .004)); rgb, t = _out(q); return _print(rgb, t, gap*1., (.66, .65, .62))
def p_polo(f, p, n, d, o):
    b = _knit(f, p, d, o); k = f.k; c = f.J['clavicle.L'][1]; fr = n[:, 2] > .05; col = d['neck'] < .042; b = b*(1-.35*line(d['neck'], .043, .0035))*(1-.35*fr*line(np.abs(p[:, 0]), .015*k, .0025)*(p[:, 1] > c-.14*k))*(1-.4*fr*line(p[:, 1], c-.14*k, .003)*(np.abs(p[:, 0]) < .016*k)); b = np.where(col, b*1.10, b); b = b*(1-.6*fr*col*np.clip(1-np.abs(p[:, 0])/(.004+.25*np.clip(.042-d['neck'], 0, 1)), 0, 1)); rgb, t = _out(b); return _print(rgb, t, _sign(p, n, .075*k, c-.09*k))
def p_blouse(f, p, n, d, o):
    b = B0*(1+.03*noise(p, .05, 4)); k = f.k; fr = n[:, 2] > .02; c = f.J['clavicle.L'][1]; b = b*(1-.35*fr*line(p[:, 0], .012, .0025))*(1-.2*line(d['hem'], .015, .002))*(1-.3*line(d['neck'], .035, .003))
    for i in range(7): b = b*(1-.6*fr*np.exp(-((p[:, 0]/.0045)**2+((p[:, 1]-c+.04+i*.075)/.0045)**2)))
    return _out(b)
def p_vest(f, p, n, d, o):
    """photographers: many pockets, the sleeves of the shirt below"""
    b = _knit(f, p, d, o); k = f.k; sl = (d['r'] < .17*k) & (d['t'] > .12); x, y = np.abs(p[:, 0]), p[:, 1]; c = f.J['spine02'][1]; fr = n[:, 2] > .05; e = 9*np.ones(len(p))
    for y0, y1 in ((c-.20*k, c-.05*k), (c+.02*k, c+.13*k)): q = np.maximum(np.abs(x-.085*k)-.055*k, np.abs(y-(y0+y1)/2)-(y1-y0)/2); e = np.minimum(e, np.abs(q)); e = np.minimum(e, np.where(q < 0, np.abs(y-y1+.03*k), 9))
    b = b*(1-.45*fr*line(e, 0, .004))*(1-.6*_zip(p, n, 9, -9)); return _out(np.where(sl, b*.55, b), np.where(sl, 0, 1.))

def _leg(p, n, f, d): return np.sign(p[:, 0])*n[:, 0]          # +1 outside of the leg, -1 inside
def _side(p, n, f, w):
    """a panel of half width w down the outer side of the leg"""
    a = [f.J[x] for x in ('foot.L', 'lowerleg01.L', 'upperleg01.L', 'spine05')]; y = [q[1] for q in a]; y[3] += .06; zc = np.interp(p[:, 1], y, [a[0][2], a[1][2], a[2][2]-.005, a[2][2]-.005]); xc = np.interp(p[:, 1], y, [a[0][0], a[1][0], a[2][0], .05]); return sm(w+.004, w-.004, np.abs(p[:, 2]-zc))*(np.abs(p[:, 0]) > xc)*(n[:, 0]*np.sign(p[:, 0]) > .2)
def p_jeans(f, p, n, d, o):
    k = f.k; s = _leg(p, n, f, d); t = d['t']; b = .50*(1+.07*noise(p, .045, 5)+.05*noise(p, .018, 6)); fr = np.clip(n[:, 2], 0, 1); wear = o.get('wear', 1.); b = b*(1+wear*(.55*fr*np.exp(-((t-.52)/.30)**2)+.38*fr*np.exp(-((t-1.02)/.13)**2)+.20*np.clip(-n[:, 2], 0, 1)*np.exp(-((t-.12)/.2)**2)))
    side = line(n[:, 2], 0, .10)*(np.abs(s) > .8); b = b*(1-.28*side)*(1-.30*line(d['hem'], .022, .002))*(1-.15*(d['hem'] < .02))*(1-.35*line(d['waist'], .038, .0025)); y, x = p[:, 1], np.abs(p[:, 0]); w = f.J['spine05'][1]+.045*k
    pk = line(np.hypot(x-.155*k, y-w), .085*k, .003)*(n[:, 2] > .1); bx, by = np.abs(x-.075*k), y-(w-.15*k); q = np.maximum(bx-.062*k, np.abs(by)-.072*k); bp = line(q, 0, .0035)*(n[:, 2] < -.1); fly = line(p[:, 0], .022*k, .003)*(n[:, 2] > .1)*(y > w-.17*k); return _out(b*(1-.38*np.clip(pk+bp+fly, 0, 1)))
def p_chino(f, p, n, d, o):
    k = f.k; b = B0*.92*(1+.03*noise(p, .06, 7)); y, x = p[:, 1], np.abs(p[:, 0]); w = f.J['spine05'][1]+.045*k; pk = line((x-.105*k)-(w-y)*.35, 0, .003)*(n[:, 2] > -.1)*(y > w-.17*k)*(y < w-.03*k); return _out(b*(1-.35*pk)*(1-.25*line(d['hem'], .03, .002))*(1-.35*line(d['waist'], .036, .0025))*(1+.10*o.get('crease', 1)*line(p[:, 0]*np.sign(p[:, 0])-f.J['upperleg01.L'][0], 0, .006)*(n[:, 2] > .3)*(d['t'] > .3)))
def p_track(f, p, n, d, o):
    b = B0*(1+.02*noise(p, .06, 8))*(1-.2*line(d['hem'], .03, .002)); rgb, t = _out(b); return _print(rgb, t, _side(p, n, f, .014*f.k)*(.92 if o.get('stripe', 1) else 0))
def p_tight(f, p, n, d, o): return _out(B0*.8*(1+.02*noise(p, .05, 9)))
def p_shorts(f, p, n, d, o):
    b = B0*(1+.02*noise(p, .06, 8))*(1-.25*line(d['hem'], .022, .002))*(1-.3*line(d['waist'], .036, .003)); rgb, t = _out(b); return _print(rgb, t, np.maximum(_side(p, n, f, .032*f.k), line(d['hem'], .010, .006))*.92)
PAINT = dict(tee=p_tee, jersey=p_jersey, hoodie=p_hoodie, quarter=p_quarter, warmup=p_warmup, flannel=p_flannel, polo=p_polo, blouse=p_blouse, vest=p_vest, jeans=p_jeans, chino=p_chino, track=p_track, tight=p_tight, shorts=p_shorts)
