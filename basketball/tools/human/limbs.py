"""What lies under the skin of arms, hands and legs: the edges of muscles, tendons and veins, one small picture for everybody.

    python limbs.py <makehuman data folder> <output file>      (after build.py, which leaves the bodies in its cache)

The body mesh carries the big shapes; a crease between two muscles or a vein is finer than its triangles. Each is drawn here as a line on the
surface, given by places (t, a) on a limb: t from joint to joint, a the angle round it in degrees, 0 = front, 90 = outside, 180 = back, -90 = inside.
R, G: slope of the surface along the picture (metres per picture width, .5 = level, RANGE at the ends), B: veins above .5, hollows below."""
import os, sys, pickle
import numpy as np
from PIL import Image
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import gaussian_filter, gaussian_filter1d, distance_transform_edt
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import skin
from people import *
SCALE, OVER, RANGE = 2600, 2, 2.4
# the picture holds four pieces cut from the skin's layout, SCALE pixels to its width; the other arm, leg and hand are the mirror image (about MID).
# (x0, y0, x1, y1 in the layout with y down, place in the picture, scale: throat and shoulders have only broad shapes and are stored half as fine). The same numbers stand in limbPlace() of human.js
SHEET, MID = (1024, 656), (.3805, .3805, .5622, .3805)
BOXES = [((.010, .100, .218, .268), (0, 0), 1), ((.120, .625, .306, .875), (540, 0), 1), ((.436, .876, .500, .948), (8, 448), 1), ((.212, .040, .3805, .200), (170, 448), .5)]
# limb: the two joints it runs between
LIMBS = {'up': ('upperarm01', 'lowerarm01'), 'fore': ('lowerarm01', 'wrist'), 'thigh': ('upperleg01', 'lowerleg01'), 'shin': ('lowerleg01', 'foot')}
# (limb, height in mm, half width in mm, places). Heights below zero are creases
FORMS = [
    # upper arm: the point of the deltoid, biceps against triceps on both sides, the heads of the triceps
    ('up', -2.0, 7, [(-.08, 10), (.02, 15), (.10, 22), (.24, 38), (.38, 60), (.47, 82)]), ('up', -2.0, 7, [(-.06, 168), (.03, 164), (.12, 158), (.26, 136), (.38, 112), (.47, 88)]),
    # the deltoid itself: three heads, with a shallow valley between each two that runs down to the point
    ('up', -1.9, 6, [(-.10, 62), (.02, 58), (.14, 62), (.28, 71), (.40, 81)]), ('up', -1.9, 6, [(-.10, 120), (.02, 124), (.14, 119), (.28, 106), (.40, 92)]),
    ('up', 1.6, 13, [(-.04, 91), (.10, 91), (.24, 89)]), ('up', 1.4, 12, [(-.03, 34), (.08, 38), (.20, 52)]), ('up', 1.4, 12, [(-.03, 146), (.08, 143), (.20, 128)]),
    ('up', -2.0, 6, [(.46, 84), (.60, 84), (.76, 78), (.92, 66)]), ('up', -1.8, 6, [(.30, -88), (.50, -86), (.70, -80), (.88, -66)]),
    ('up', 2.2, 17, [(.36, 8), (.55, 4), (.72, 2)]), ('up', -1.3, 8, [(.86, -26), (.90, 0), (.88, 28)]),
    ('up', 1.8, 12, [(.34, 142), (.48, 136), (.62, 134)]), ('up', 1.6, 12, [(.36, -148), (.52, -146), (.66, -146)]), ('up', -1.6, 9, [(.40, 176), (.56, 178), (.72, 180), (.90, 180)]), ('up', -1.2, 6, [(.62, 160), (.70, 146), (.78, 138)]), ('up', -1.2, 6, [(.70, -162), (.76, -150), (.84, -140)]),
    # forearm: brachioradialis, the extensors fanning out to the wrist, the edge of the ulna, the tendons of the palm side
    ('fore', 2.0, 12, [(-.10, 52), (.06, 42), (.22, 34), (.38, 24)]), ('fore', -1.8, 6, [(.02, 8), (.18, 2), (.34, -4), (.52, -8), (.70, -14)]), ('fore', -1.6, 5, [(-.02, 74), (.16, 66), (.34, 54), (.54, 40), (.68, 34)]),
    ('fore', -1.4, 5, [(.08, 104), (.26, 98), (.46, 88), (.66, 80), (.84, 76)]), ('fore', -1.5, 5, [(.04, 146), (.22, 144), (.44, 138), (.66, 128), (.84, 122)]), ('fore', 1.2, 4, [(.10, 166), (.36, 164), (.64, 154), (.90, 140)]), ('fore', -1.4, 6, [(.12, -172), (.34, -174), (.60, -182)]),
    ('fore', .9, 2.6, [(.62, -78), (.80, -80), (.97, -82)]), ('fore', .7, 2.4, [(.68, -58), (.84, -58), (.97, -58)]), ('fore', -1.2, 7, [(.18, -70), (.40, -74), (.60, -78)]),
    # thigh above the knee: the drop of the vastus medialis, the outer head, the tendon of the kneecap, the band outside
    ('thigh', 2.6, 15, [(.72, -44), (.82, -40), (.90, -42)]), ('thigh', 2.0, 15, [(.62, 40), (.74, 40), (.82, 40)]), ('thigh', -2.0, 8, [(.66, -14), (.78, -16), (.88, -22)]), ('thigh', -1.6, 8, [(.66, 16), (.78, 18), (.88, 26)]), ('thigh', -2.0, 8, [(.60, 78), (.76, 78), (.92, 72)]), ('thigh', -1.8, 8, [(.66, -84), (.80, -82), (.94, -76)]),
    ('thigh', 2.0, 5, [(.74, 128), (.86, 126), (.98, 120)]), ('thigh', 1.8, 5, [(.74, -136), (.86, -132), (.98, -124)]),
    # kneecap: its rim, the hollows beside it, the tendon below
    ('shin', -1.8, 5, [(-.09, -26), (-.03, -32), (.03, -27), (.07, -14)]), ('shin', -1.8, 5, [(-.09, 26), (-.03, 32), (.03, 27), (.07, 14)]), ('shin', 1.6, 6, [(.06, 0), (.11, 0), (.15, 0)]), ('shin', -1.0, 5, [(-.10, -16), (-.12, 0), (-.10, 16)]),
    # lower leg: edge of the shin bone, the muscle beside it, peroneus (all of it broad and shallow: drawn as fine lines down to the ankle it looked like bark), the two heads of the calf and where they end, soleus, hollows at the tendon of the heel
    ('shin', 1.1, 10, [(.14, 2), (.30, -5), (.50, -9), (.68, -12)]), ('shin', 1.9, 15, [(.12, 24), (.28, 21), (.46, 15)]), ('shin', -1.2, 9, [(.12, 50), (.28, 47), (.44, 42), (.58, 38)]), ('shin', -1.2, 9, [(.12, 84), (.30, 82), (.50, 80), (.68, 83)]),
    ('shin', -1.4, 9, [(.12, -58), (.28, -54), (.46, -50), (.60, -51)]), ('shin', 2.6, 19, [(.14, -140), (.26, -138), (.36, -138)]), ('shin', 2.4, 18, [(.14, 142), (.24, 140), (.33, 140)]), ('shin', -2.2, 7, [(.05, 180), (.16, 180), (.28, 180), (.40, 180)]),
    ('shin', -1.9, 9, [(.34, -80), (.43, -106), (.51, -128), (.52, -146), (.47, -162), (.40, -176)]), ('shin', -1.7, 9, [(.28, 94), (.37, 112), (.43, 130), (.445, 146), (.41, 162), (.35, 176)]), ('shin', -1.8, 9, [(.58, 142), (.74, 138), (.90, 132)]), ('shin', -1.8, 9, [(.60, -142), (.76, -138), (.92, -132)]), ('shin', 1.2, 6, [(.62, 180), (.78, 180), (.92, 180)])]
# throat and shoulders: (height, half width, side: 1 front, -1 back, places). Places are metres sideways and up from the pit of the throat
THROAT = [(1.9, 9, 1, [(.016, .002), (.045, .004), (.080, .014), (.115, .026), (.150, .030)]), (-3.0, 14, 1, [(.045, .030), (.072, .036), (.100, .046)]), (-1.8, 11, 1, [(.045, -.020), (.080, -.012), (.115, -.002), (.140, .000)]),
    (2.2, 7, 1, [(.012, .006), (.022, .030), (.036, .056), (.050, .080)]), (-1.8, 8, 1, [(.004, .055), (.006, .030), (.004, .004), (.003, -.016)]), (-1.4, 9, 1, [(.001, -.020), (.001, -.060), (.001, -.110)]),
    (-1.8, 11, -1, [(.001, .070), (.001, .030), (.001, -.040), (.001, -.110)]), (1.6, 13, -1, [(.022, .060), (.030, .020), (.040, -.030)]), (-1.6, 10, -1, [(.050, -.030), (.085, -.020), (.120, -.004), (.150, .010)])]
# veins: (limb, height in mm, half width in mm, places). They run up the limb in long bows, meet in forks and dive under in places (see "under" in paint):
# drawn as even cords that wind from side to side they looked like worms on the arm
VEINS = [
    # forearm: up the side of the thumb; from the back of the hand round to it; the palm side; the link across the crook of the arm; two thin ones between
    ('fore', 1.0, 3.3, [(.98, 60), (.84, 51), (.68, 47), (.52, 39), (.36, 34), (.20, 27), (.04, 26)]), ('fore', .85, 3.0, [(.96, 116), (.82, 108), (.68, 97), (.56, 78), (.46, 56), (.37, 35)]),
    ('fore', .70, 2.8, [(.88, -70), (.72, -66), (.56, -60), (.38, -57), (.20, -50), (.05, -42)]), ('fore', .85, 3.0, [(.21, 27), (.13, 12), (.05, -8), (-.03, -28), (-.09, -42)]),
    ('fore', .50, 2.2, [(.53, 39), (.45, 20), (.37, 2), (.30, -20), (.24, -48)]), ('fore', .50, 2.2, [(.80, 107), (.66, 118), (.50, 121), (.36, 122), (.22, 116)]),
    # upper arm: along the outer edge of the biceps up to the shoulder, the inside, a thin one over the biceps
    ('up', .95, 3.2, [(1.02, 26), (.88, 35), (.72, 40), (.56, 43), (.40, 44), (.26, 38), (.13, 28)]), ('up', .75, 3.0, [(.93, -42), (.80, -52), (.66, -61), (.50, -70)]), ('up', .50, 2.2, [(.73, 40), (.64, 25), (.53, 14), (.40, 11)]),
    # leg: the long one up the inside of the calf, two that join it, one outside, one over the knee
    ('shin', .70, 3.0, [(.96, -58), (.80, -67), (.62, -74), (.44, -82), (.24, -94), (.04, -108)]), ('shin', .50, 2.4, [(.60, -75), (.50, -52), (.40, -38), (.30, -31)]), ('shin', .50, 2.4, [(.74, -70), (.64, -96), (.52, -114), (.36, -130)]), ('shin', .50, 2.4, [(.90, 62), (.72, 66), (.54, 78), (.40, 100), (.28, 116)]), ('thigh', .50, 2.6, [(1.0, 98), (.86, 95), (.70, 88)])]

def frame(J, limb, S):
    a, b = (J[x+S] for x in LIMBS[limb]); ax = b-a; L = np.linalg.norm(ax); ax = ax/L; f = np.array([0, 0, 1.]); f = f-(f@ax)*ax; f /= np.linalg.norm(f); o = np.cross(ax, f); o *= np.sign(o[0]*(1 if S == '.L' else -1)); return a, ax, L, f, o
def seat(P, tree, n, J, limb, S, places, step=.0012):
    """the line through the places, laid onto the skin"""
    a, ax, L, f, o = frame(J, limb, S); p = np.array(places, float); s = np.r_[0, np.cumsum(np.hypot(np.diff(p[:, 0])*L, np.radians(np.diff(p[:, 1]))*.045))]; u = np.linspace(0, s[-1], max(int(s[-1]/step), 4)); t, g = PchipInterpolator(s, p[:, 0])(u), np.radians(PchipInterpolator(s, p[:, 1])(u))
    c = a+ax*(t*L)[:, None]; d = f*np.cos(g)[:, None]+o*np.sin(g)[:, None]; q = np.zeros_like(c); r = np.full(len(u), .045)
    for _ in range(12):                   # out along the ray until it meets the skin
        q = c+d*r[:, None]; k = tree.query(q)[1]; r = np.clip(r-(((q-P[k])*n[k]).sum(1))/np.maximum((d*n[k]).sum(1), .35), .012, .13)
    r = gaussian_filter1d(r, .006/step, mode='nearest'); return c+d*r[:, None], u/s[-1]
def paint(root):
    m = load(root); W = pickle.load(open(CACHE+'/chars.pkl', 'rb'))['maxiao']['P']; t, tu = tri(m.bq), tri(m.bquv); w = lambda a: sum(W.m.W[:, DI[x+s]] for x in a for s in ('.L', '.R'))
    zone = np.clip(w(['shoulder01', 'upperarm01', 'upperarm02', 'lowerarm01', 'lowerarm02', 'wrist', 'upperleg01', 'upperleg02', 'lowerleg01', 'lowerleg02', 'foot'] + [f'finger{f}-1' for f in range(2, 6)])+sum(W.m.W[:, DI[x]] for x in ('spine01', 'spine02', 'neck01', 'neck02'))+w(['clavicle']), 0, 1)
    at = np.concatenate([W.v, W.nrm, zone[:, None]], 1); cells = []; size = SCALE*OVER; grid = lambda q: round(q*SCALE/2)/SCALE*2
    for (x0, y0, x1, y1), _, k in BOXES: A, hit = skin.posmap(m.base.uv, tu, at, t, size*k, (grid(x0), grid(y0), grid(x1), grid(y1))); z = hit & (A[..., 6] > .02); cells.append((z, A[z]))
    a = np.concatenate([c[1] for c in cells]); P, n = a[:, :3], a[:, 3:6]; n = n/np.linalg.norm(n, axis=1)[:, None]; vt = cKDTree(W.bv); vn = W.nrm[m.bodyv]
    H = np.zeros(len(P)); V = np.zeros(len(P)); J = W.J; r = np.random.default_rng(4); waves = [(r.normal(0, 1, 3)*k, r.uniform(0, 6.28)) for k in (45, 45, 60, 80, 110, 150)]; wob = lambda q: sum(np.sin(q@k+f) for k, f in waves)/3
    deep = [(r.normal(0, 1, 3)*k, r.uniform(0, 6.28)) for k in (28, 36, 48, 62)]; under = lambda q: .16+.84*np.clip(.62+.55*sum(np.sin(q@k+f) for k, f in deep)/2, 0, 1)          # how far a vein stands out: every hand's breadth or so it runs deeper for a while
    def line(q, u, h, wd, F, ends=.16):
        ends = min(.5, max(ends, wd*2e-3/np.linalg.norm(np.diff(q, axis=0), axis=1).sum()))
        d, k = cKDTree(q).query(P, distance_upper_bound=wd*.0032); ok = np.isfinite(d); i = np.nonzero(ok)[0]; k = k[ok]; d = d[ok]; e = np.clip(np.minimum(u[k], 1-u[k])/ends, 0, 1); e = e*e*(3-2*e); g = np.exp(-(d/(wd*.001))**2)*e*(under(q[k]) if F is V else 1+.35*wob(q[k]))
        if F is V: V[i] = np.maximum(V[i], g*h)
        else: H[i] += g*h
    for S in SIDES:
        for limb, h, wd, pl in FORMS: line(*seat(W.bv, vt, vn, J, limb, S, pl), h*1.15e-3, wd*(1.5 if h < 0 else 1.15), H)
        for limb, h, wd, pl in VEINS:
            sh = 1 if S == '.L' else -1; q, u = seat(W.bv, vt, vn, J, limb, S, pl); e = np.minimum(1, np.minimum(u, 1-u)*8)[:, None]; q = q+e*np.stack([sum(np.sin(q@k*w+f) for k, f in waves[:3])*b for w, b in ((1, .0011), (2.6, .0005))]).sum(0)[:, None]*np.cross(np.gradient(q, axis=0)/np.linalg.norm(np.gradient(q, axis=0), axis=1)[:, None], vn[vt.query(q)[1]]); line(q, u, h*1e-3, wd, V, .14)
        for h, wd, z, pl in THROAT:
            o = J['clavicle'+S]*[0, 1, 0]+[0, -.012, 0]; q = np.array(pl); l = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]; u = np.linspace(0, l[-1], int(l[-1]/.0012)+4); q = o+np.stack([(1 if S == '.L' else -1)*PchipInterpolator(l, q[:, 0])(u), PchipInterpolator(l, q[:, 1])(u), 0*u+z*.12], 1); d = np.array([0, 0, z])
            for _ in range(12): k = vt.query(q)[1]; q = q-d*np.clip(((q-W.bv[k])*vn[k]).sum(1)/np.maximum(vn[k]@d, .3), -.04, .04)[:, None]
            q[:, 2] = gaussian_filter1d(q[:, 2], 5, mode='nearest'); line(q, u/l[-1], h*1e-3, wd, H)
        # back of the hand: a tendon to every knuckle, veins between them
        wr = J['wrist'+S]; K = [J[f'finger{f}-1'+S] for f in range(2, 6)]; pa = np.cross(K[0]-wr, K[3]-wr); pa /= np.linalg.norm(pa); out = np.array([1. if S == '.L' else -1., 0, 0]); pa *= np.sign(pa@out)
        def back(pts):
            q = np.array(pts); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; u = np.linspace(0, s[-1], int(s[-1]/.001)+4); q = np.stack([PchipInterpolator(s, q[:, j])(u) for j in range(3)], 1)+pa*.012
            for _ in range(6): k = vt.query(q)[1]; q = q-pa*(((q-W.bv[k])*vn[k]).sum(1)/np.maximum(vn[k]@pa, .4))[:, None]
            return q, u/s[-1]
        for i, k in enumerate(K): line(*back([wr+(k-wr)*.12, wr+(k-wr)*.5, k]), 1.1e-3, 2.4, H, .2)
        for i in range(3):
            g = (K[i]+K[i+1])/2; b = wr+(K[min(i+1, 3)]-wr)*.45+(K[0]-K[3])*.04*(i-1); line(*back([g, wr+(g-wr)*.75+(K[0]-K[3])*.06*(-1)**i, b, wr+(K[1 if i < 2 else 3]-wr)*.10]), .9e-3, 2.0, V, .10)
    H *= np.clip(a[:, 6], 0, 1); V *= np.clip(a[:, 6], 0, 1); out = np.full((SHEET[1], SHEET[0], 3), .5); o = 0
    for (z, c), (_, (px, py), k) in zip(cells, BOXES):
        h, v = np.zeros((2, *z.shape)); h[z] = H[o:o+len(c)]; v[z] = V[o:o+len(c)]; o += len(c); i = tuple(distance_transform_edt(~z, return_distances=False, return_indices=True)); h, v = gaussian_filter(h[i], 1), gaussian_filter(v[i], .8)
        gy, gx = np.gradient(h+v, 1/(size*k)); h0, w0 = z.shape[0]//OVER, z.shape[1]//OVER; q = np.stack([gx, -gy, h, v], 2).reshape(h0, OVER, w0, OVER, 4).mean((1, 3)); print('slope 99%', np.percentile(np.abs(q[..., :2]), 99), q[..., :2].max())
        out[py:py+h0, px:px+w0] = np.stack([.5+q[..., 0]/RANGE/2, .5+q[..., 1]/RANGE/2, .5+q[..., 3]/.0010*.5+np.minimum(q[..., 2], 0)/.0025*.5], 2)
    return out
SIDES = ('.R',)          # the half of the layout that BOXES cut out
CACHE = os.environ.get('HUMAN_CACHE', '/tmp/human_cache')
if __name__ == '__main__': Image.fromarray((np.clip(paint(sys.argv[1]), 0, 1)*255+.5).astype(np.uint8)).save(sys.argv[2], quality=88, subsampling=0); print(os.path.getsize(sys.argv[2])//1024, 'kB')
