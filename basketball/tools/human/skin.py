"""Skin textures: the CC0 photo skins of MakeHuman, cleaned for the game and given back the blood and the blotches of a living face, and the masks for beards and hair lines."""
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

def ripple(p, a=1.0):
    """hair never ends on a straight line: a wavy number (about -1..1) for every point, waves of 6 to 25 mm times a"""
    x, y, z = p[..., 0]/a, p[..., 1]/a, p[..., 2]/a; return .45*np.sin(251*y+187*z+1.3+2*np.sin(97*x))+.35*np.sin(433*z-377*y+2.1*np.sin(143*x+1))+.35*np.sin(719*x+611*y+.7+1.7*np.sin(211*z))
# what a man lets grow, 0..1: side = jaw and cheeks, must = moustache, chin = round the chin, patch = a spot under the lip. cheek, neck: metres by which the line down the cheek and the one across the throat are moved up
GROW = dict(side=0., must=0., chin=0., patch=0., cheek=0., neck=0.)
def beard_regions(p, L, grow={}):
    """p (...,3) points on the head and the neck -> how densely a beard grows there, 0..1: what this man lets grow, and wherever he would have to shave"""
    q = {**GROW, **grow}; k = L['k']; x, y, z = np.abs(p[..., 0])/k, (p[..., 1]-L['mouth'][1])/k, (p[..., 2]-L['chin'][2])/k; n = ripple(p)   # metres on the average head, from the mouth line / chin
    s = np.clip((z+.075)/.105, 0, 1)                         # 0 in front of the ear .. 1 at the corner of the mouth
    top = .078*(1-s)**2.2-.005+.018*s*(1-s); area = lambda up: np.maximum(sm(-.0025, .0085, top+up-y+.0016*n), burn)*sm(.066, .008, y)*back           # the line down the cheek, sparse at first; in front of the ear it runs up into the sideburn, shorter and shorter
    burn = sm(-.0405, -.0480, z+.0007*n)*sm(.066, .062, y); back = sm(-.085, -.071, z-.0165*sm(.010, .027, y))          # it ends in front of the ear and goes further back below it
    low = -.0605+.028*np.clip((-.030-z)/.045, 0, 1); neck = lambda up, soft: sm(-.003, soft, y-low-up+.0015*n)       # shaved below a line from the corner of the jaw to the fold under the chin
    lip = sm(1.02, 1.38, (x/.0290)**2+((y+.0052)/.0118)**2+.05*n)
    line = .0215-.0048*sm(.006, .013, x)-.0190*np.clip((x-.016)/.027, 0, 1.1)**1.5          # the moustache: under the nose, round its wings and down past the corners of the mouth
    must = sm(-.0012, .0048, line-y+.0006*n)*sm(-.010, .000, y+.004)*sm(-.001, .007, .0470-x)*sm(.008, .020, z)*(1-.40*np.exp(-(x/.0032)**2)*sm(.008, .013, y))
    ring = sm(1.14, .90, np.hypot(x/.0425, (y+.028)/.058)+.02*n)*sm(-.034, -.010, z+.018*sm(-.050, -.066, y)); thin = 1-.34*np.exp(-((x-.0160)/.0080)**2-((y+.0215)/.0060)**2)          # less grows beside the soul patch
    chin = ring*np.maximum(sm(.004, -.004, y), q['must']*sm(-.001, .005, line-y)); patch = sm(.0035, -.0035, x-np.interp(y, [-.033, -.018], [.0025, .0070])+.0008*n)*sm(-.0360, -.0270, y)*sm(-.012, -.0165, y)
    has = np.clip(np.maximum.reduce([area(q['cheek'])*neck(q['neck'], .009)*q['side'], must*q['must'], chin*neck(q['neck'], .009)*q['chin'], patch*q['patch']])*lip*thin, 0, 1)
    return has, np.clip(np.maximum.reduce([area(0)*neck(-.014, .022), must, ring*sm(.004, -.004, y)*neck(-.014, .022)])*lip*thin, 0, 1)

# The edge of the hair on the average head, seen from the side: metres in front of the eye, metres above it. A line across the forehead, the corner at the temple,
# its point, the sideburn, round the ear, down behind it and across the nape
_FRONT = dict(
    line=[(.060, .0730), (.016, .0730), (.000, .0755), (-.016, .0745), (-.027, .0690), (-.0305, .0600), (-.0280, .0480), (-.0235, .0380), (-.0270, .0280)],          # drawn with the clippers
    round=[(.060, .0665), (.026, .0668), (.010, .0688), (-.004, .0700), (-.0150, .0668), (-.0222, .0590), (-.0245, .0490), (-.0232, .0385), (-.0275, .0275)],          # low and round, under full hair
    soft=[(.060, .0672), (.042, .0678), (.026, .0686), (.012, .0687), (-.0010, .0670), (-.0125, .0628), (-.0212, .0560), (-.0266, .0476), (-.0290, .0385), (-.0312, .0270)],          # as it grows: an arch without corners
    young=[(.060, .0622), (.042, .0628), (.026, .0636), (.012, .0638), (-.0010, .0622), (-.0120, .0582), (-.0205, .0520), (-.0258, .0442), (-.0284, .0360), (-.0310, .0260)],
    back=[(.060, .0715), (.036, .0722), (.020, .0745), (.006, .0785), (-.0085, .0805), (-.0215, .0775), (-.0305, .0700), (-.0348, .0600), (-.0350, .0500), (-.0335, .0415), (-.0322, .0345), (-.0330, .0275)])          # the temples have gone thin
_REST = [(-.0400, .0130), (-.0510, .0010), (-.0550, -.0140), (-.0560, -.0330), (-.0738, -.0350), (-.0734, -.0180), (-.0726, -.0040), (-.0752, .0048), (-.0820, .0100), (-.0915, .0112), (-.1010, .0076), (-.1082, -.0006), (-.1116, -.0120),
         (-.1120, -.0260), (-.1092, -.0400), (-.1080, -.0520), (-.1130, -.0680), (-.1270, -.0800), (-.1500, -.0860), (-.2600, -.0860), (-.2600, .2200), (.0600, .2200)]
def hairline(p, L, line='line'):
    """p (..., 3) on the head -> metres inside the edge of the hair (negative: bare skin) and how full the cut is there: 1 on top, faded out towards the ears and the nape"""
    k = L['k']; q = np.stack([(p[..., 2]-L['eye'][2])/k, (p[..., 1]-L['eye'][1])/k], -1).reshape(-1, 2); d = np.full(len(q), 9.); ins = np.zeros(len(q), bool); E = np.array(_FRONT[line]+_REST)
    for a, b in zip(E, np.roll(E, -1, 0)):
        e = b-a; w = q-a; h = np.clip((w@e)/(e@e), 0, 1); d = np.minimum(d, np.hypot(*(w-h[:, None]*e).T)); c = (a[1] <= q[:, 1]) != (b[1] <= q[:, 1]); ins ^= c & (q[:, 0] < (b[0]-a[0])*(q[:, 1]-a[1])/np.where(b[1] == a[1], 1, b[1]-a[1])+a[0])
    d = np.where(ins, d, -d)*k; low = -.036-.052*sm(-.118, -.165, q[:, 0]); return d.reshape(p.shape[:-1]), sm(low, low+.060, q[:, 1]).reshape(p.shape[:-1])

def average(root):
    """the head on which the hair line and the beards are drawn; the picture then fits every head"""
    from people import Person, load
    return Person(root, load(root).macro(muscle=.7, weight=.5, height=.6, proportions=.8, race=(.34, .33, .33)), 2.0)
NECK_BOX = (.285, .040, .481, .150)                         # the throat, which lies in the middle of the skin picture: half as fine, in a strip below the head
def layout(size=2048):
    """size of the picture of the masks: rows and columns of the head, first row and size of the throat"""
    h, w = int(round((HEAD_BOX[3]-HEAD_BOX[1])*size)), int(round((HEAD_BOX[2]-HEAD_BOX[0])*size)); return h, w, h+3, int(round((NECK_BOX[3]-NECK_BOX[1])*size/2)), int(round((NECK_BOX[2]-NECK_BOX[0])*size/2))
def mask_uv(uv, size=2048):
    """place in the skin picture -> place in the picture of the masks (both with v upwards)"""
    h, w, y0, nh, nw = layout(size); H = y0+nh; u, v = uv[..., 0], 1-uv[..., 1]; b, c = HEAD_BOX, NECK_BOX; neck = (u < c[2]) & (v < c[3]) & (u > c[0])
    x = np.where(neck, (u-c[0])/(c[2]-c[0])*nw/w, (u-b[0])/(b[2]-b[0])); y = np.where(neck, (y0+(v-c[1])/(c[3]-c[1])*nh)/H, (v-b[1])/(b[3]-b[1])*h/H); return np.stack([x, 1-y], -1)
_at = {}
def places(root, size=2048):
    """the average head under the picture of the masks. For the head and for the throat: first row, size, points, whether the skin picture is used there, whether it is close to that"""
    if size not in _at:
        P = average(root); m = P.m; t = np.concatenate([m.bq[:, [0, 1, 2]], m.bq[:, [0, 2, 3]]]); tu = np.concatenate([m.bquv[:, [0, 1, 2]], m.bquv[:, [0, 2, 3]]]); h, w, y0, nh, nw = layout(size); out = []
        for box, sc, r0, rows in ((HEAD_BOX, size, 0, h), (NECK_BOX, size/2, y0, nh)):
            pm, hit = posmap(m.base.uv, tu, P.v, t, sc, box); H, W = hit.shape; far = distance_transform_edt(~hit, return_distances=False, return_indices=True); out.append((r0, min(rows, H), min(W, w), pm[far[0], far[1]], hit, np.linalg.norm(np.stack(np.mgrid[0:H, 0:W])-far, axis=0) < 14))          # the seams between the pieces are no edges: the picture goes on beyond them
        _at[size] = landmarks(P), out
    return _at[size]
def make_masks(root, grow=dict(side=1, must=1, chin=1), line='line', size=2048):
    """how densely hair grows on the head and the throat of one man, smooth, without single hairs (those come from the shader). R his beard, G where he shaves, B hair of the head"""
    L, at = places(root, size); h, w, y0, nh, nw = layout(size); out = np.zeros((y0+nh, w, 3)); hits = np.zeros((y0+nh, w), bool); rise = np.zeros((y0+nh, w)); wavy = .0006 if line in ('line', 'round') else .0014
    for r0, H, W, pm, hit, own in at:
        has, shave = beard_regions(pm, L, grow); edge, fade = hairline(pm, L, line); ear = np.abs(pm[..., 0])/L['k'] > .083
        y, z = (pm[..., 1]-L['eye'][1])/L['k'], (pm[..., 2]-L['eye'][2])/L['k']; tp = sm(.066, .046, y)*sm(-.064, -.050, z)*(line != 'line')          # at the temples it does not begin at an edge: over a centimetre it grows denser and denser
        fr = sm(-.030, -.006, z)*sm(.050, .060, y)*(line != 'line')          # over the forehead too: thin at first, full after a centimetre, and in little points instead of a drawn curve
        hairs = sm(-.0010-.0012*(wavy > .001)-.0010*tp-.0012*fr, .0030+.0032*(wavy > .001)+.0110*tp+.0062*fr*(1-tp), edge+(wavy+.0012*fr)*ripple(pm))*fade if r0 == 0 else 0*has; a = np.stack([has*~ear, shave*~ear, hairs], 2)*own[..., None]
        rise[r0:r0+H, :W] = np.clip(gaussian_filter(a[..., 2], 13)*2-1, 0, 1)[:H, :W]
        for i in range(3): a[..., i] = gaussian_filter(a[..., i], 1.0)
        out[r0:r0+H, :W] = a[:H, :W]; hits[r0:r0+H, :W] = hit[:H, :W]
    return out, dict(beard=out[..., 0], shave=out[..., 1], scalp=out[..., 2], rise=rise, hit=hits)
def single_hairs(M, size=2048):
    """the head part of the masks with single hairs painted into them, for pictures that are baked"""
    h, w = layout(size)[:2]; H, W = h, w; F, G, S = [M[:h, :w, i] for i in range(3)]; rep = lambda tile: np.tile(tile, (H//tile.shape[0]+1, W//tile.shape[1]+1))[:H, :W]; sb = rep(strokes(512, 15000, 15, 1.6, .75, 3)); ss = rep(strokes(512, 26000, 7, .8, 1.2, 5))
    return np.stack([np.clip(F*1.25, 0, 1)*np.clip(sb*1.5+F*.35, 0, 1), np.clip(G*1.25, 0, 1)*np.clip(sb*1.5+G*.35, 0, 1), S*np.clip(ss*(.95-.35*S)+.18+.62*S, 0, 1)], 2)
def sample_mask(a, uv, size=2048):
    from scipy.ndimage import map_coordinates
    q = mask_uv(uv, size); u, v = uv[:, 0], 1-uv[:, 1]; own = np.any([(u > c[0]) & (u < c[2]) & (v > c[1]) & (v < c[3]) for c in (HEAD_BOX, NECK_BOX)], 0)          # the palms lie right below the head: nothing grows there
    return map_coordinates(a, [(1-q[:, 1])*a.shape[0]-.5, q[:, 0]*a.shape[1]-.5], order=1, mode='constant')*own

REF = np.array([.36, .205, .135])                            # every stored skin has cheeks of this colour (linear); the game multiplies by target / REF
def neutral(root, key, size=2048):
    k = ('n', key, size)
    if k not in _c: im = raw(root, key, size); _c[k] = np.clip(lin(im/255)*(REF/cheek(im)), 0, 1).astype(np.float32)
    return _c[k]
KEEP = dict(dark=(.38, .22), mid1=(.70, .60))                # how much of the differences in brightness and in colour from one part of the body to the next is left; the others: .70, .70
def clean(root, key, size=2048):
    """a skin for a player: the light of the photo and its blotches are evened out (the face of the dark one is orange in the middle and grey at the edge), and the shaved hair is off the scalp.
    Pores, folds and veins stay"""
    k = ('c', key, size)
    if k in _c: return _c[k]
    from people import load
    im = neutral(root, key, size).astype(np.float32); m = load(root); g = lambda q: np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]); f = size/2048; blur = lambda a, s: gaussian_filter(a, (s*f, s*f)+(0,)*(a.ndim-2), truncate=2.5)
    _, hit = posmap(m.base.uv, g(m.bquv), np.ones((len(m.base.v), 1)), g(m.bq), size); L, at = places(root); r0, H, W, pm, _, own = at[0]; x0, y0 = int(round(HEAD_BOX[0]*2048)), int(round(HEAD_BOX[1]*2048)); inside = hairline(pm, L)[0]; hairy = np.zeros((2048, 2048), np.float32); part = hairy[y0:y0+H, x0:x0+W]; part[:] = (sm(-.020, -.005, inside)*own)[:part.shape[0], :part.shape[1]]
    ear = np.abs(pm[..., 0])/L['k'] > .083; part[ear[:part.shape[0], :part.shape[1]]] = 0
    if size != 2048: hairy = np.asarray(Image.fromarray(hairy).resize((size, size), Image.BILINEAR))
    lum = im@np.float32([.3, .6, .1]); lips = (im[..., 0]/np.maximum(im[..., 1], .01) > 2.6).astype(np.float32); ok = hit*(1-hairy)*(1-np.clip(blur(lips, 3), 0, 1)); ok = ok*(lum > .06)          # nostrils, lips and brows do not count
    # what the skin is like around every point, there where it is hidden by hair taken from ever further away
    low = np.zeros_like(im); left = np.ones(im.shape[:2], np.float32)
    for sg in (26, 60, 140, 300):
        n = blur(ok.astype(np.float32), sg); a = blur(im*ok[..., None], sg)/np.maximum(n, 1e-4)[..., None]; w = left*np.clip(n*2.2, 0, 1); low += a*w[..., None]; left -= w
    low += REF.astype(np.float32)*left[..., None]; r = np.log(np.maximum(low, 1e-3)/REF); b = r.mean(-1, keepdims=True); kb, kc = KEEP.get(key, (.70, .70)); want = np.float32(b*kb+(r-b)*kc)
    hands = np.zeros((size, size), np.float32); hands[int(.79*size):, int(.34*size):int(.775*size)] = 1; hands = (blur(hands, 6)*(1-hairy))[..., None]; bald = REF*np.exp(want)*(1+.12*blur(np.random.default_rng(3).normal(0, 1, im.shape[:2]).astype(np.float32), 1.6)[..., None])
    out = im*np.exp(want-r); out = out*(1-hairy[..., None])+bald*hairy[..., None]; _c[k] = np.clip(out*(1-hands)+im*hands, 0, 1).astype(np.float32); return _c[k]

# ---- a living face ----
# A cleaned skin is one even colour, and a face of one even colour is a wax face. In a face blood shows where the skin is thin (cheeks, nose, ears, chin), in blotches and never evenly;
# pigment lies in clouds and in small spots; every pore is a little darker than the skin round it; under the eyes the skin is thin enough to look bluish; lips have fine creases across them.
_vol = {}
def cloud(p, wave, seed):
    """a number for every point in space (mean 0, deviation 1) that changes over `wave` metres: drawn on the head itself, so no seam of the picture shows in it"""
    from scipy.ndimage import map_coordinates
    if seed not in _vol: v = gaussian_filter(np.random.default_rng(seed).normal(size=(64, 64, 64)), 1.0, mode='wrap'); _vol[seed] = (v-v.mean())/v.std()
    return map_coordinates(_vol[seed], (p/wave*2.6).reshape(-1, 3).T, order=1, mode='grid-wrap').reshape(p.shape[:-1])
ALIVE = dict(light1=11, light3=23, mid1=37)                  # the skins that get it (stored as skin_<key>_49.jpg), and the number that makes the blotches of each its own. The dark one kept more of its photo and needs none
BLOOD, PIGMENT = np.array([.02, .16, .11]), np.array([.60, .85, 1.0])          # what more blood and more pigment take away from red, green and blue
def alive(root, key, im, zone=1.5, blotch=.40, stray=.14, pigment=.045, freckle=.18, pore=.028, under=.75, lip=.07):
    """im: a cleaned skin (2048, linear). zone: how red cheeks, nose, ears and chin are; blotch: how uneven that red is; stray: red blotches anywhere in the face; freckle: how dark the small spots are;
    under: the shade below the eyes; lip: the creases of the lips. The face as a whole keeps its colour (the game tints by it), and nothing changes below the jaw or on the body."""
    from scipy.ndimage import binary_dilation
    L, at = places(root); r0, H, W, pm, hit, own = at[0]; S = im.shape[0]; x0, y0 = int(round(HEAD_BOX[0]*S)), int(round(HEAD_BOX[1]*S)); out = im.astype(np.float32).copy(); c = out[y0:y0+H, x0:x0+W].astype(np.float64); H, W = c.shape[:2]; p = pm[:H, :W]; hit = hit[:H, :W]; s = ALIVE[key]
    k = L['k']; X, Y, Z = p[..., 0]/k, (p[..., 1]-L['eye'][1])/k, (p[..., 2]-L['eye'][2])/k; A = np.abs(X); g = lambda x, y, z, rx, ry, rz: np.exp(-((A-x)/rx)**2-((Y-y)/ry)**2-((Z-z)/rz)**2)          # metres on the average head: to the side, above the eyes, in front of them
    head = sm(-.168, -.128, Y)*(A < .13)*gaussian_filter(binary_dilation(hit, iterations=10).astype(float), 2); front = sm(-.05, -.01, Z)          # a little past the edge of the piece, for the smaller copies of the picture that are made for far away
    cheek = g(.046, -.045, .000, .030, .028, .040); nose = np.exp(-(A/.016)**2-((Y+.040)/.020)**2)*sm(.020, .040, Z); ear = sm(.080, .086, A)*sm(-.14, -.11, Z)*sm(-.045, -.025, Y)*sm(.05, .035, Y); chin = np.exp(-(A/.022)**2-((Y+.118)/.016)**2)*sm(-.03, .0, Z)
    bn = .7*cloud(p, .009, s+1)+.3*cloud(p, .004, s+2); blood = np.clip((cheek+.9*nose+1.4*ear+.5*chin+.10*front)*(1+blotch*bn)+stray*bn*front, 0, None)*zone
    pg = .55*cloud(p, .016, s+3)+.35*cloud(p, .006, s+4)+.25*cloud(p, .0022, s+5)
    fr = sm(1.45, 2.0, cloud(p, .0021, s+6)+.5*cloud(p, .009, s+7))*(np.exp(-((Y+.032)/.024)**2)*sm(.070, .045, A)*front*.9+.22)*sm(.060, .040, Y)          # most of them across the nose and the cheeks, none high on the forehead
    po = cloud(p, .0011, s+8)*(.5+.9*np.maximum(nose, cheek))
    lips = np.clip(gaussian_filter(((c[..., 0]/np.maximum(c[..., 1], .01) > 2.2) & (A < .035) & (np.abs(Y+.076) < .02)).astype(float), 2.5)*1.5, 0, 1); crease = cloud(p*np.array([1, .09, .09]), .0011, s+9)*lips          # narrow from side to side, long from top to bottom
    f = np.exp(-(blood*(1-lips))[..., None]*BLOOD-pigment*pg[..., None]*PIGMENT-freckle*fr[..., None]*np.array([.45, .85, 1.05])-under*g(.031, -.020, .010, .014, .0075, .03)[..., None]*np.array([.09, .10, .03]))*(1-pore*(po*(1-lips))[..., None]-lip*crease[..., None])
    w = (head*front*hit)[..., None]; f *= (c*w).sum((0, 1))/np.maximum((c*f*w).sum((0, 1)), 1e-9)
    out[y0:y0+H, x0:x0+W] = np.clip(c*(1+(f-1)*head[..., None]), 0, 1); return out
