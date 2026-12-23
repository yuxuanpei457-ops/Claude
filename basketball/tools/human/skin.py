"""Skin textures: the CC0 photo skins of MakeHuman, cleaned for the game, and the masks for beards and hair lines."""
import os
import numpy as np
from scipy.spatial import cKDTree
from PIL import Image
from scipy.ndimage import gaussian_filter, distance_transform_edt
SK = dict(dark='young_darkskinned_male_diffuse', light1='young_lightskinned_male_diffuse', light2='young_lightskinned_male_diffuse2', light3='young_lightskinned_male_diffuse3', mid1='middleage_lightskinned_male_diffuse', mid3='middleage_lightskinned_male_diffuse2', middark='middleage_darkskinned_male_diffuse',
          fdark='young_darkskinned_female_diffuse', flight1='young_lightskinned_female_diffuse', flight2='young_lightskinned_female_diffuse2', flight3='young_lightskinned_female_diffuse3', fold='old_lightskinned_female_diffuse', old1='old_lightskinned_male_diffuse', olddark='old_darkskinned_male_diffuse')
_c = {}
def raw(root, key, size=2048):
    if (key, size) not in _c:
        im = Image.open(os.path.join(root, 'skins/textures', SK[key]+'.png')).convert('RGB')
        if im.size[0] != size: im = im.resize((size, size), Image.LANCZOS)
        _c[key, size] = np.asarray(im)
    return _c[key, size]
lin = lambda s: np.where(np.asarray(s, float) <= .04045, np.asarray(s, float)/12.92, ((np.asarray(s, float)+.055)/1.055)**2.4)
srgb = lambda l: np.where(l <= .0031308, l*12.92, 1.055*np.maximum(l, 1e-9)**(1/2.4)-.055)
hexc = lambda h: np.array([int(h[i:i+2], 16) for i in (1, 3, 5)])/255
def cheek(im):
    """mean colour (linear) of both cheeks and the forehead"""
    s = im.shape[0]; b = [(.885, .455), (.885, .58), (.845, .515)]
    return np.mean([lin(im[int(v*s)-s//90:int(v*s)+s//90, int(u*s)-s//90:int(u*s)+s//90].reshape(-1, 3)/255).mean(0) for u, v in b], axis=0)

# ---- position map: where on the (average) head every texel of the skin texture lies ----
from numba import njit
@njit(cache=True)
def _raster(uvp, val, out, hit):
    H, W, C = out.shape
    for t in range(len(uvp)):
        a, b, c = uvp[t]; den = (b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
        if abs(den) < 1e-12: continue
        x0, x1 = max(0, int(min(a[0], b[0], c[0]))-1), min(W-1, int(max(a[0], b[0], c[0]))+2); y0, y1 = max(0, int(min(a[1], b[1], c[1]))-1), min(H-1, int(max(a[1], b[1], c[1]))+2)
        for y in range(y0, y1+1):
            for x in range(x0, x1+1):
                px, py = x+.5, y+.5; l0 = ((b[1]-c[1])*(px-c[0])+(c[0]-b[0])*(py-c[1]))/den; l1 = ((c[1]-a[1])*(px-c[0])+(a[0]-c[0])*(py-c[1]))/den; l2 = 1-l0-l1
                if l0 < -.02 or l1 < -.02 or l2 < -.02: continue
                hit[y, x] = 1
                for k in range(C): out[y, x, k] = val[t, 0, k]*l0+val[t, 1, k]*l1+val[t, 2, k]*l2
def posmap(uv, tuv, v, t, size, box=(0, 0, 1, 1)):
    """values v (per position vertex) painted over the texture; tuv/t: triangles into uv / v. Returns (h,w,c), covered mask"""
    u0, v0, u1, v1 = box; W, H = int(round((u1-u0)*size)), int(round((v1-v0)*size)); p = np.stack([(uv[:, 0]-u0)*size, (1-uv[:, 1]-v0)*size], 1)
    out = np.zeros((H, W, v.shape[1])); hit = np.zeros((H, W), np.uint8); _raster(p[tuv], v[t].astype(np.float64), out, hit); return out, hit > 0

def strokes(size, n, length, curl, jitter, seed=1, width=1, along=0.0, dark=(120, 255)):
    """tileable layer of short curved hairs, 0..255"""
    from PIL import ImageDraw
    r = np.random.default_rng(seed); S = 2; im = Image.new('L', (size*S, size*S), 0); d = ImageDraw.Draw(im)
    for _ in range(n):
        x, y = r.random(2)*size; a = along+r.normal(0, jitter); k = r.normal(0, curl); L = length*r.uniform(.6, 1.3); p = [(x, y)]
        for i in range(6): a += k/6; x += np.cos(a)*L/6; y += np.sin(a)*L/6; p.append((x, y))
        c = int(r.integers(*dark))
        for ox in (-size, 0, size):
            for oy in (-size, 0, size):
                q = [((px+ox)*S, (py+oy)*S) for px, py in p]
                if max(a[0] for a in q) < 0 or min(a[0] for a in q) > size*S or max(a[1] for a in q) < 0 or min(a[1] for a in q) > size*S: continue
                d.line(q, fill=c, width=width*S if width >= 1 else 1)
    return np.asarray(im.resize((size, size), Image.LANCZOS)).astype(np.float64)/255

HEAD_BOX = (.634, .170, 1.0, .864)                          # part of the skin texture that holds the head
sm = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))
def landmarks(P):
    """the few face heights the beard and the hair line hang on"""
    m = P.m; J = {k: P.N(v) for k, v in m.joints(P.hv).items()}; B = m.skel['bones']; h = lambda b: J[B[b]['head']]; t = lambda b: J[B[b]['tail']]
    return dict(eye=h('eye.L'), chin=t('jaw'), mouth=(h('oris01')*.45+h('oris04.L')*.55), nose=h('levator06.L'), top=P.headtop, k=(P.headtop[1]-t('jaw')[1])/.261)

def beard_regions(p, L):
    """p (...,3) points on the head -> soft masks: full beard, goatee + moustache"""
    k = L['k']; x, y, z = np.abs(p[..., 0])/k, (p[..., 1]-L['mouth'][1])/k, (p[..., 2]-L['chin'][2])/k; w = .004   # metres on the average head, from the mouth line / chin
    s = np.clip((z+.075)/.105, 0, 1)                         # 0 in front of the ear .. 1 at the corner of the mouth
    top = .078*(1-s)**2.2-.004+.018*s*(1-s)
    low = np.where(z > -.03, -.082, -.082+(-.03-z)*1.15)
    top = np.maximum(top, .070*sm(-.0415, -.0465, z))          # in front of the ear it runs on into the sideburn
    cheek = sm(-w, w, top-y)*sm(-w, w, y-low)*sm(-.082, -.072, z-.0165*sm(.012, .026, y))          # it ends in front of the ear and goes further back below it
    lips = ((x/.030)**2+((y-.000)/.0125)**2); lip = sm(.8, 1.25, lips)
    must = sm(-w, w, .024-y)*sm(-w, w, y+.002)*sm(-.004, .004, .036+.012*np.clip(-y/.02+.6, 0, 1)-x)*sm(0.012, .024, z)
    bare = 1-.85*np.exp(-((x-.017)/.007)**2-((y+.022)/.007)**2)     # the two bare spots beside the soul patch
    full = np.clip(np.maximum(cheek, must)*lip*bare, 0, 1)
    ring = sm(1.12, .92, np.hypot(x/.043, (y+.028)/.058))*sm(.0, .012, z+.03)
    goat = np.clip(np.maximum(ring*sm(-w, w, .024-y), must)*lip*bare, 0, 1)
    return full, goat

# The edge of short hair on the average head, seen from the side: metres in front of the eye, metres above it. A line across the forehead, the corner at the temple,
# its point, the sideburn, round the ear, down behind it and across the nape
EDGE = np.array([(.060, .073), (.016, .073), (.000, .0755), (-.016, .0745), (-.027, .0690), (-.0305, .0600), (-.0280, .0480), (-.0235, .0380), (-.0270, .0280), (-.0400, .0130), (-.0510, .0010), (-.0550, -.0140), (-.0560, -.0330), (-.0738, -.0350), (-.0734, -.0180), (-.0726, -.0040),
                 (-.0752, .0048), (-.0820, .0100), (-.0915, .0112), (-.1010, .0076), (-.1082, -.0006), (-.1116, -.0120), (-.1120, -.0260), (-.1092, -.0400), (-.1080, -.0520), (-.1130, -.0680), (-.1270, -.0800), (-.1500, -.0860), (-.2600, -.0860), (-.2600, .2200), (.0600, .2200)])
def hairline(p, L):
    """p (..., 3) on the head -> metres inside the edge of the hair (negative: bare skin) and how full the cut is there: 1 on top, faded towards ears and nape"""
    k = L['k']; q = np.stack([(p[..., 2]-L['eye'][2])/k, (p[..., 1]-L['eye'][1])/k], -1).reshape(-1, 2); d = np.full(len(q), 9.); ins = np.zeros(len(q), bool)
    for a, b in zip(EDGE, np.roll(EDGE, -1, 0)):
        e = b-a; w = q-a; h = np.clip((w@e)/(e@e), 0, 1); d = np.minimum(d, np.hypot(*(w-h[:, None]*e).T)); c = (a[1] <= q[:, 1]) != (b[1] <= q[:, 1]); ins ^= c & (q[:, 0] < (b[0]-a[0])*(q[:, 1]-a[1])/np.where(b[1] == a[1], 1, b[1]-a[1])+a[0])
    d = np.where(ins, d, -d)*k; low = -.044-.046*sm(-.118, -.165, q[:, 0]); return d.reshape(p.shape[:-1]), (.50+.50*sm(low, low+.066, q[:, 1])).reshape(p.shape[:-1])

def average(root):
    """the head on which the hair line and the beards are drawn; the picture then fits every head"""
    from people import Person, load
    return Person(root, load(root).macro(muscle=.7, weight=.5, height=.6, proportions=.8, race=(.34, .33, .33)), 2.0)
def make_masks(root, P, size=2048):
    """R full beard, G goatee, B shaved hair (all with single hairs) for the head part of the skin texture; plus smooth versions for the fur"""
    m = P.m; t = np.concatenate([m.bq[:, [0, 1, 2]], m.bq[:, [0, 2, 3]]]); tu = np.concatenate([m.bquv[:, [0, 1, 2]], m.bquv[:, [0, 2, 3]]])
    pm, hit = posmap(m.base.uv, tu, P.v, t, size, HEAD_BOX); L = landmarks(P); full, goat = beard_regions(pm, L)
    x0, y0 = int(round(HEAD_BOX[0]*size)), int(round(HEAD_BOX[1]*size)); H, W = hit.shape
    line, full_ = hairline(pm, L); sc = np.where(hit, sm(-.0009, .0016, line)*full_, 0)          # the seam down the back of the head is no edge: the picture goes on beyond it
    far = distance_transform_edt(~hit, return_distances=False, return_indices=True); sc = np.where(hit, sc, sc[far[0], far[1]]*(gaussian_filter(hit.astype(float), 6) > .001)); line = line[far[0], far[1]]
    rep = lambda tile: np.tile(tile, (H//tile.shape[0]+1, W//tile.shape[1]+1))[:H, :W]
    sb = rep(strokes(512, 15000, 15, 1.6, .75, 3)); ss = rep(strokes(512, 26000, 7, .8, 1.2, 5))
    q = lambda a: gaussian_filter(np.where(hit, a, 0), 1.2)
    F, G = q(full), q(goat); fr = np.clip(F*1.25, 0, 1)*np.clip(sb*1.5+F*.35, 0, 1); gr = np.clip(G*1.25, 0, 1)*np.clip(sb*1.5+G*.35, 0, 1); br = sc*np.clip(ss*(.95-.35*sc)+.18+.62*sc, 0, 1)          # where the cut is short the skin shows through evenly
    return np.stack([fr, gr, br], 2), dict(full=F, goat=G, scalp=np.where(gaussian_filter(hit.astype(float), 4) > .02, gaussian_filter(sc, 4)/np.maximum(gaussian_filter(hit.astype(float), 4), .02), 0), hit=hit, size=size, pos=pm, line=line, fade=full_[far[0], far[1]])
def sample_mask(a, uv, size=2048):
    from scipy.ndimage import map_coordinates
    return map_coordinates(a, [(1-uv[:, 1]-HEAD_BOX[1])*size-.5, (uv[:, 0]-HEAD_BOX[0])*size-.5], order=1, mode='constant')

REF = np.array([.36, .205, .135])                            # every stored skin has cheeks of this colour (linear); the game multiplies by target / REF
def neutral(root, key, size=2048):
    k = ('n', key, size)
    if k not in _c: im = raw(root, key, size); _c[k] = np.clip(lin(im/255)*(REF/cheek(im)), 0, 1).astype(np.float32)
    return _c[k]
def compose(root, look, masks, size=2048, tone=None):
    """what the shader does, on the CPU (for previews and for baked low-detail versions)"""
    a, b, k, c = look['skin']; A = neutral(root, a, size); B = neutral(root, b, size); t = lin(hexc(c)) if tone is None else tone; col = (A*(1-k)+B*k)*(t/REF)
    M, S = masks; f = size/2048; H, W = M.shape[:2]; x0, y0 = int(round(HEAD_BOX[0]*2048)), int(round(HEAD_BOX[1]*2048)); q = look.get('beard', (0, 0, 0)); hc = lin(hexc(look.get('haircol', '#120d0a')))
    m = np.clip(M[..., 0]*q[0]+M[..., 1]*q[1]+gaussian_filter(M[..., 0], .8)*q[2]*.55, 0, 1); h = look['hair'][0]; m = np.maximum(m, M[..., 2]*dict(fur=1, twists=1, card=.9, bald=.18, photo=0)[h])*.93
    if f != 1: m = np.asarray(Image.fromarray((m*255).astype(np.uint8)).resize((int(round(W*f)), int(round(H*f))), Image.LANCZOS))/255.
    x0, y0 = int(round(x0*f)), int(round(y0*f)); r = col[y0:y0+m.shape[0], x0:x0+m.shape[1]]; r[:] = r*(1-m[:r.shape[0], :r.shape[1], None])+hc*m[:r.shape[0], :r.shape[1], None]
    return srgb(np.clip(col, 0, 1))
