"""The creases of the referees' clothes: ref_suit_n.jpg (MakeHuman's own, hardly more than a breath on the shirt) made deeper, with the creases a shirt gets that is tucked in and worn by somebody who runs:
folds that spread from the armpits, pleats that rise from the belt, long pulls across chest and back, short ones round the sleeve. RG: slope of the cloth, B: light that reaches it (.5 = as if it were flat, ridges above, valleys below).
Where two pieces of cloth are sewn together both lie level, and the seam is a fine line in the light: the old folds ran on in another direction beyond it, and the shoulder had a square on it.
usage: python3 refshirt.py ../../assets/human out.jpg"""
import sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, distance_transform_edt
from crowdlook import Un, raster
S, MM = 1024, 1.6   # points of the picture, millimetres of cloth to a point
rnd = np.random.default_rng(67)
Y, X = np.mgrid[0:S, 0:S].astype(np.float32)


def crease(H, a, b, high, wide, bow=0., head=.25, tail=.25):
    """one fold from a to b: high and wide in millimetres, bow: how far it bends to its left, head and tail: the share of its length over which it rises and dies away. One flank is steeper than the other"""
    a, b = np.array(a, float), np.array(b, float); d = b-a; L = np.hypot(*d); d /= L; n = np.array([d[1], -d[0]]); w = wide/MM
    m = int(4*w+abs(bow)+4); x0, y0 = np.floor(np.minimum(a, b)-m).astype(int); x1, y1 = np.ceil(np.maximum(a, b)+m).astype(int); x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, S), min(y1, S)
    if x1 <= x0 or y1 <= y0: return
    x, y = X[y0:y1, x0:x1]-a[0], Y[y0:y1, x0:x1]-a[1]; t = (x*d[0]+y*d[1])/L; q = x*n[0]+y*n[1]-bow*4*t*(1-t)
    ramp = lambda v: np.clip(v, 0, 1)**2*(3-2*np.clip(v, 0, 1)); k = ramp(t/head)*ramp((1-t)/tail)
    w2 = w*(.55+.45*k); p = np.where(q > 0, np.exp(-(q/(w2*.72))**2), np.exp(-(q/(w2*1.25))**2)) - .42*np.exp(-((q-1.55*w2)/w2)**2)
    H[y0:y1, x0:x1] += high*k*p


def pit(H, c, side, n=6, reach=(48, 118)):
    """folds that spread from an armpit; side: 1 = the cloth lies to the right of it"""
    for i in range(n):
        g = np.deg2rad(-22+i*96/(n-1)+rnd.uniform(-6, 6)); L = rnd.uniform(*reach)*(1.1-.35*abs(i/(n-1)-.45)); s = np.array(c, float)+np.array([np.cos(g)*side, np.sin(g)])*rnd.uniform(3, 9)
        crease(H, s, s+np.array([np.cos(g)*side, np.sin(g)])*L, rnd.uniform(2.0, 3.7), rnd.uniform(9, 14), rnd.uniform(-9, 9), .16, .60)


def waist(H, x0, x1, y):
    """the shirt is stuffed into the belt: pleats rise from there, and over the belt it hangs out a little"""
    x = x0
    while x < x1:
        L = rnd.uniform(26, 92); lean = rnd.uniform(-.42, .42)*L; crease(H, (x, y), (x+lean, y-L), rnd.uniform(2.4, 5.0), rnd.uniform(6.5, 11.5), rnd.uniform(-7, 7), .10, .62); x += rnd.uniform(11, 23)
    m = (X > x0-20) & (X < x1+20); w = 366+5*np.sin(X/31.)+4*np.sin(X/13.+1.); H += np.where(m, 5.5*np.exp(-((Y-w)/15.)**2), 0)


def main(folder, dst):
    old = np.asarray(Image.open(folder+'/ref_suit_n.jpg').convert('RGB'), np.float32)/127.5-1; H = np.zeros((S, S), np.float32)
    U = Un(folder+'/ref0.json'); uv = U.num('suit_uv').reshape(-1, 2); t = U.raw('suit_i').astype(int).reshape(-1, 3); px = np.stack([uv[:, 0]*S, (1-uv[:, 1])*S], 1); hit = np.zeros((S, S), np.uint8); raster(px[t], np.zeros((len(t), 3, 1)), np.zeros((S, S, 1)), hit); on = hit > 0   # where there is cloth
    # the front (17..355, 17..418), armpits at (74, 170) and (287, 170)
    pit(H, (76, 168), 1); pit(H, (286, 168), -1); waist(H, 18, 352, 414)
    for a, b, h, w, k in (((90, 232), (170, 338), 2.4, 17, 13), ((284, 246), (222, 384), 2.4, 15, -13), ((96, 300), (182, 372), 2.1, 14, 10), ((158, 330), (150, 398), 1.8, 13, 6), ((150, 96), (118, 190), 1.6, 15, 6), ((206, 98), (240, 192), 1.7, 15, -6), ((40, 206), (52, 372), 2.6, 11, 7), ((322, 206), (312, 372), 2.6, 11, -7)): crease(H, a, b, h, w, k, .35, .4)
    # the back (415..683, 45..418), armpits at (437, 172) and (655, 172)
    pit(H, (440, 170), 1, 5); pit(H, (652, 170), -1, 5); waist(H, 416, 682, 414)
    for a, b, h, w, k in (((492, 168), (478, 392), 3.4, 14, 10), ((516, 196), (520, 398), 2.6, 12, -8), ((600, 170), (612, 392), 3.4, 14, -10), ((574, 200), (566, 398), 2.4, 12, 7), ((452, 260), (560, 352), 2.2, 15, 12), ((642, 262), (548, 346), 2.2, 15, -11), ((470, 118), (620, 112), 2.0, 13, -9), ((482, 142), (606, 140), 1.6, 11, -8)): crease(H, a, b, h, w, k, .3, .4)
    # the sleeves: the seam under the arm lies at both ends
    for x0, x1, y in ((719, 942, 200), (728, 950, 362)):
        for s, x in ((1, x0+10), (-1, x1-10)):
            for i in range(5):
                g = np.deg2rad(-62+i*24+rnd.uniform(-7, 7)); L = rnd.uniform(42, 88); crease(H, (x, y), (x+s*np.cos(g)*L, y+np.sin(g)*L), rnd.uniform(2.2, 3.9), rnd.uniform(7, 11), rnd.uniform(-6, 6), .12, .55)
        c = (x0+x1)/2; crease(H, (c-34, y-44), (c-12, y+22), 2.0, 11, 5, .3, .4); crease(H, (c+38, y-40), (c+10, y+24), 2.0, 11, -5, .3, .4)
    H = gaussian_filter(H, .8); gy, gx = np.gradient(H/MM); shirt = np.clip((432-Y)/6, 0, 1)*np.clip((968-X)/6, 0, 1); hollow = gaussian_filter(H, 11)-H
    z = np.maximum(old[..., 2], .2); ox, oy = old[..., 0]/z*on, old[..., 1]/z*on; near = gaussian_filter(on.astype(np.float32), 20)+1e-4; ox -= gaussian_filter(ox, 20)/near*shirt*on; oy -= gaussian_filter(oy, 20)/near*shirt*on   # what leans over a whole hand's breadth is the shape of the man, and he has one
    edge = distance_transform_edt(on); level = np.clip((edge-1)/9, 0, 1); level = 1-(1-level*level*(3-2*level))*shirt; seam = .13*np.exp(-((edge-1.2)/1.1)**2)*shirt*on
    sx = (ox*(1.2+1.3*shirt)-gx*shirt)*level; sy = (oy*(1.2+1.3*shirt)+gy*shirt)*level
    # the old folds have no height, only slopes: their hollows come from the sum of both slopes over a short way
    div = gaussian_filter(np.gradient(ox, axis=1)-np.gradient(oy, axis=0), 2.2)
    k = 1/np.sqrt(1+sx*sx+sy*sy); light = np.clip(.5+(np.clip(-hollow*.055*shirt, -.24, .10)+np.clip(div*1.3, -.14, .08))*level-seam, .2, .7)
    im = np.stack([sx*k*.5+.5, sy*k*.5+.5, light], -1); far, (iy, ix) = distance_transform_edt(~on, return_indices=True); im = np.where(far[..., None] < 14, im[iy, ix], .5)   # beyond the edge the cloth goes on, or else the small pictures would mix it with nothing
    Image.fromarray(np.uint8(np.clip(im*255+.5, 0, 255))).save(dst, quality=88, subsampling=0); print(dst, 'slope at most', float(np.abs(sx).max()), float(np.abs(sy).max()))


if __name__ == '__main__': main(*sys.argv[1:3])
