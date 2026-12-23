"""Eyebrows of men, drawn hair by hair.

The brows that come with MakeHuman are plucked thin and have a hard outline. All of ours lie on its widest card (`eyebrows/eyebrow012`); a
picture has both brows of one style, the right one above, the left one below. A hair starts in the skin, stands up near the nose, lies down
towards the temple, and those from above and from below meet along the middle."""
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter
CARD, CELL, UP = 'eyebrow012', 512, 4
# centimetres from the middle of the face -> place on the card, and there 90 points are one centimetre up
X = [.64, 1.09, 1.41, 2.01, 2.38, 3.30, 3.88, 4.24, 4.76, 5.11, 5.24, 5.49, 5.68]
PX = [0, 36, 65, 112, 140, 215, 272, 316, 362, 402, 417, 455, 484]
LINE = (331, 478)          # height of the inner end of the eye socket on the two brows
# from the nose to the temple: (cm from the middle of the face, height of the middle, half the thickness), hairs, longest hair in mm, how wild
STYLES = dict(
    natural=([(1.08, .20, .20), (1.4, .28, .34), (2.0, .41, .35), (2.7, .53, .33), (3.4, .66, .30), (4.1, .75, .25), (4.7, .71, .19), (5.2, .55, .11), (5.6, .37, .05)], 430, 8.0, 7),
    straight=([(1.05, .15, .20), (1.4, .22, .33), (2.0, .37, .34), (2.7, .47, .32), (3.4, .55, .29), (4.1, .62, .25), (4.7, .62, .19), (5.2, .54, .12), (5.6, .44, .05)], 430, 7.6, 7),
    arched=([(1.12, .13, .18), (1.45, .22, .31), (2.0, .40, .31), (2.7, .60, .29), (3.4, .80, .26), (4.1, .91, .21), (4.7, .81, .16), (5.2, .57, .10), (5.55, .36, .05)], 400, 7.4, 6),
    bushy=([(0.95, .20, .22), (1.35, .27, .40), (2.0, .45, .40), (2.7, .57, .38), (3.4, .70, .36), (4.1, .78, .32), (4.7, .70, .25), (5.2, .52, .17), (5.6, .32, .08)], 600, 9.0, 11),
    thin=([(1.20, .16, .14), (1.5, .24, .25), (2.0, .39, .26), (2.7, .53, .25), (3.4, .67, .22), (4.1, .76, .18), (4.7, .70, .13), (5.2, .50, .08), (5.5, .35, .04)], 330, 7.0, 6),
    wild=([(0.98, .18, .20), (1.35, .26, .36), (2.0, .42, .37), (2.7, .53, .36), (3.4, .65, .35), (4.1, .72, .31), (4.7, .64, .25), (5.2, .46, .17), (5.6, .28, .08)], 380, 11.0, 18))
NAMES = list(STYLES)
FULL = 1.32          # all of them that much thicker than drawn above
# how steep a hair stands, from the nose to the temple: for those that start at the lower and at the upper edge
WAY, LOW, HIGH = [0, .08, .22, .5, .8, 1], [92, 70, 50, 32, 18, 8], [84, 46, 14, -8, -13, -8]

def hairs(name, seed):
    """-> list of (points of the hair on the lower brow, thickness, brightness)"""
    line, count, longest, wild = STYLES[name]; count = int(count*1.5); r = np.random.default_rng(seed); line = np.array(line); line[:, 2] *= FULL; u0, u1 = np.interp(line[[0, -1], 0], X, PX); cu = np.interp(line[:, 0], X, PX); out = []
    wave = gaussian_filter(r.normal(size=(40, 400)), (3, 7)); wave /= np.abs(wave).max(); L = longest/.123
    while len(out) < count:
        f = r.random(); t = r.random()*2-1; u = u0+(u1-u0)*f; mid, half = np.interp(u, cu, line[:, 1])*90, np.interp(u, cu, line[:, 2])*90
        if r.random() > np.interp(abs(t), [.6, 1], [1, .35])*np.interp(f, [0, .06, .85, 1], [.45, 1, 1, .7])*(.86+.34*wave[int((t+1)*19), int(f*399)])*half/32: continue
        du = 4; slope = np.degrees(np.arctan2((np.interp(u+du, cu, line[:, 1])-np.interp(u-du, cu, line[:, 1]))*90, 2*du)); k = (t+1)/2
        a = np.interp(f, WAY, LOW)*(1-k)+np.interp(f, WAY, HIGH)*k+r.normal()*wild; bend = r.normal()*9-np.interp(f, [0, .3, 1], [26, 16, 6])*np.sign(a); l = L*(.62+.38*r.random())*np.interp(f, [0, .1, .7, 1], [.72, 1, .92, .62])
        # what would stand far out of the brow is shorter
        over = t*half+l*np.sin(np.radians(a+bend*.4))*.92-half*(1+.22*r.random()*(wild/7))
        if over > 0: l *= max(.35, 1-over/max(l*np.sin(np.radians(max(a, 4))), 1e-3))
        n = 9; ang = np.radians(slope+a+bend*np.linspace(0, 1, n)); p = np.c_[u, mid+t*half]+np.r_[[[0, 0]], np.cumsum(np.c_[np.cos(ang), np.sin(ang)][:-1]*l/(n-1), 0)]
        out.append((p, r.uniform(.95, 1.45), r.uniform(.42, 1)))
    out.sort(key=lambda h: h[2]+r.random()*.5); return out

def cell(name, seed=0):
    """-> the picture of one style: brightness of the hair, alpha"""
    n = CELL*UP; grey, cover = Image.new('L', (n, n), 0), Image.new('L', (n, n), 0); G, C = ImageDraw.Draw(grey), ImageDraw.Draw(cover); skin = np.zeros((CELL, CELL), np.float32); yy, xx = np.mgrid[0:CELL, 0:CELL]
    line = np.array(STYLES[name][0]); line[:, 2] *= FULL; cu = np.interp(line[:, 0], X, PX)
    for b, y0 in enumerate(LINE):
        for p, w, g in hairs(name, seed*2+b+11):
            x, y = p[:, 0], y0-p[:, 1]; x = CELL-x if b == 0 else x; d = np.gradient(np.c_[x, y], axis=0); d /= np.linalg.norm(d, axis=1)[:, None]+1e-9; s = np.linspace(0, 1, len(x)); h = (w*np.where(s < .25, .75+s, 1.0-(s-.25)*1.05)/2)[:, None]; o = np.c_[-d[:, 1], d[:, 0]]*h; c = np.c_[x, y]; q = [tuple(v) for v in np.concatenate([c+o, (c-o)[::-1]])*UP]
            G.polygon(q, fill=int(255*g)); C.polygon(q, fill=255)
        x = CELL-1-xx if b == 0 else xx; t = np.abs((y0-yy)-np.interp(x, cu, line[:, 1])*90-7)/np.maximum(np.interp(x, cu, line[:, 2])*90, 1); skin = np.maximum(skin, np.clip(1.15-t, 0, 1)**.8*(x > cu[0])*(x < cu[-1]))          # so many roots darken the skin a little
    f = lambda im: np.asarray(im.resize((CELL, CELL), Image.BOX)).astype(np.float32)/255
    a, g = f(cover), f(grey); g = g/np.maximum(a, 1e-3); under = gaussian_filter(skin, 6)*.42; al = a+(1-a)*under; g = (g*a+.55*(1-a)*under)/np.maximum(al, 1e-3)
    m = al > .02; e = gaussian_filter(np.where(m, g*al, 0), 4)/np.maximum(gaussian_filter(np.where(m, al, 0), 4), 1e-4); return np.where(m, g, np.where(e > 0, e, .7)), al
