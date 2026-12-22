"""The pictures of the three photo heads are islands on black, and a few corners of the ears are painted with the colour of the hair behind them.
This fills every gap with the colour of the nearest island and gives the ears their own skin everywhere.    python headfill.py <heads folder>"""
import glob, json, sys
import numpy as np
from PIL import Image
from scipy import ndimage as ni
from scipy.spatial import cKDTree
EAR = dict(curry=(.735, .14), wemby=(.72, .14), sga=(.70, .19))          # what stands further out than this at the height of the ears is ear; where they end at the top
def texels(q, W, H, grow):
    """the pixels of one triangle of the picture (and of a border of `grow` pixels) with their place in the triangle"""
    a = np.stack([q[:, 0]*W-.5, (1-q[:, 1])*H-.5], 1); M = np.array([a[1]-a[0], a[2]-a[0]]).T; d = abs(np.linalg.det(M))
    if d < 1e-6: return np.zeros((0, 2), int), np.zeros((0, 3))
    lo = np.floor(a.min(0)-grow).astype(int); hi = np.ceil(a.max(0)+grow).astype(int)+1; y, x = np.mgrid[lo[1]:hi[1], lo[0]:hi[0]]; r = np.linalg.solve(M, np.stack([x.ravel()-a[0, 0], y.ravel()-a[0, 1]])); b = np.stack([1-r.sum(0), r[0], r[1]], 1)
    e = np.minimum(grow*np.array([np.linalg.norm(a[2]-a[1]), np.linalg.norm(a[0]-a[2]), np.linalg.norm(a[1]-a[0])])/d, 2); ok = (b >= -e-1e-6).all(1); y, x = y.ravel()[ok], x.ravel()[ok]; i = (y >= 0) & (y < H) & (x >= 0) & (x < W); return np.stack([y, x], 1)[i], b[ok][i]
def ears(im, mesh, X, top):
    p = np.array(mesh['pos']).reshape(-1, 3); t = np.array(mesh['idx']).reshape(-1, 3); uv = np.array(mesh['uv']).reshape(-1, 2); H, W = im.shape[:2]; c = p[t].mean(1); n = 0
    ear = (np.abs(p[t][:, :, 0]).min(1) > X+.6*np.maximum(c[:, 1]-top+.06, 0)) & (c[:, 1] > -.36) & (c[:, 1] < top) & (c[:, 2] > -.45) & (c[:, 2] < .25); others = np.zeros((H, W), bool)
    for i in np.where(~ear)[0]: q, _ = texels(uv[t[i]], W, H, .5); others[q[:, 0], q[:, 1]] = True
    done = np.zeros((H, W), bool)
    for side in (1, -1):
        Q, S, inner = [], [], []
        for i in np.where(ear & (c[:, 0]*side > 0))[0]: q, b = texels(uv[t[i]], W, H, 3); Q.append(q); S.append(b @ p[t[i]]); inner.append((b > -.02).all(1))
        Q, S, inner = np.concatenate(Q), np.concatenate(S), np.concatenate(inner); L = im[Q[:, 0], Q[:, 1]].astype(float).mean(1); med = np.median(L[inner]); dark = L < med*.66; good = inner & ~dark & (L > med*.8)
        # the dark ones and the pixels right next to them, but nothing that the hair uses too
        near = cKDTree(S[inner & dark]).query(S)[0] < .010 if (inner & dark).any() else dark; bad = (near | dark) & (inner | ~others[Q[:, 0], Q[:, 1]]); d, j = cKDTree(S[good]).query(S[bad], k=24); w = 1/(d+.004)**2; col = im[Q[good][:, 0], Q[good][:, 1]].astype(float)
        im[Q[bad][:, 0], Q[bad][:, 1]] = ((col[j]*w[:, :, None]).sum(1)/w.sum(1)[:, None]).round().astype(np.uint8); n += int(bad.sum()); done[Q[bad][:, 0], Q[bad][:, 1]] = True
    # a few faces of the hair used the same bit of the picture: they get the bit of the face next to them
    use = [(i, texels(uv[t[i]], W, H, 0)[0]) for i in np.where(~ear)[0]]; share = np.zeros(len(t)); share[[i for i, q in use if len(q)]] = [done[q[:, 0], q[:, 1]].mean() for i, q in use if len(q)]; twice = np.where(share > .2)[0]; free = np.where(~ear & (share == 0))[0]
    for i in twice:
        j = free[np.linalg.norm(c[free]-c[i], axis=1).argmin()]; o = len(mesh['pos'])//3
        for a, b in zip(t[i], t[j]): mesh['pos'] += mesh['pos'][3*a:3*a+3]; mesh['nor'] += mesh['nor'][3*a:3*a+3]; mesh['uv'] += mesh['uv'][2*b:2*b+2]
        mesh['idx'][3*i:3*i+3] = [o, o+1, o+2]
    return im, n, len(twice)
if __name__ == '__main__':
    for f in sorted(glob.glob(sys.argv[1]+'/*_head.jpg')):
        im = np.asarray(Image.open(f).convert('RGB')); ok = ni.binary_erosion(im.max(2) > 16, iterations=2); ok &= ni.uniform_filter(ok.astype(np.float32), 5) > .3
        i = ni.distance_transform_edt(~ok, return_distances=False, return_indices=True); out = im[i[0], i[1]].astype(np.float32); soft = ni.gaussian_filter(out, (2.5, 2.5, 0))
        out = np.where(ok[:, :, None], out, soft).round().astype(np.uint8); key = f.split('/')[-1].split('_')[0]; m = json.load(open(f[:-4]+'.json')); out, n, tw = ears(out, m, *EAR[key]); json.dump(m, open(f[:-4]+'.json', 'w'), separators=(',', ':')); Image.fromarray(out).save(f, quality=93, subsampling=0, optimize=True); print(f, round(float(1-ok.mean()), 2), 'filled,', n, 'pixels of the ears,', tw, 'faces moved')
