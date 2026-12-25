"""The pictures of where hair and beard grow (mask_<key>.jpg of build.py) end where the skin's own picture ends. Looked at unsharp, as the game does for the soft edge of the hair, that end showed as a pale line down the back of the head.
Here their values go on beyond it: every point outside takes the value of the nearest point inside.
   python3 maskfill.py <folder with shared.json and the pictures> <number of the version>   -> mask_<key>_<number>.jpg next to them (a new name each time, see humMask in human.js)"""
import base64, glob, gzip, json, os, struct, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import binary_dilation, distance_transform_edt, label

def shared(path):
    """the corners of the skin's picture and the triangles between them, out of the container of pack.py"""
    b = gzip.decompress(base64.b64decode(json.load(open(path))['gz'])); n = struct.unpack('<I', b[:4])[0]; h = json.loads(b[4:4+n]); types = dict(Uint16='u2', Int16='i2', Uint32='u4', Uint8='u1', Int8='i1')
    def raw(k):
        a = h['a'][k]; t = np.dtype(types[a['t']]); c = a['c']; z = a.get('z'); o = 4+n+a['o']
        if not z: return np.frombuffer(b, t, c, o).reshape(-1, a['n'])
        u = np.frombuffer(b, 'u1', c*t.itemsize, o).astype(np.int64); u = u[:c] | u[c:] << 8 if t.itemsize == 2 else u; x = np.where(u & 1, -((u+1) >> 1), u >> 1); m = 3 if z == 3 else a['n']; x = x.reshape(m, -1)          # dense() backwards
        if z == 1: x = np.cumsum(x, 1)
        elif z == 3: x = np.stack([np.cumsum(x[0]), x[1], x[2]]); x[1] += x[0]; x[2] += x[1]
        return x.T.astype(t).reshape(-1, a['n'])
    return raw('uv')/65535, raw('idx_player').reshape(-1, 3).astype(int), h['meta']

def island(uv, tri, meta, w, h, q=4):
    """which points of a mask picture of w x h points the skin covers. The head lies on top, the throat below it (skin.layout)"""
    H, W, y0, nh, nw = meta['masks']; im = Image.new('L', (w*q, h*q), 0); g = ImageDraw.Draw(im); u = np.stack([uv[:, 0], 1-uv[:, 1]], 1)
    for box, sx, sy, o, slack in ((meta['headbox'], 1, H/(y0+nh), 0, .001), (meta['neckbox'], nw/W, nh/(y0+nh), y0/(y0+nh), .05)):
        p = (u-box[:2])/[box[2]-box[0], box[3]-box[1]]
        for t in tri[((p[tri] > -slack) & (p[tri] < 1+slack)).all((1, 2))]: g.polygon([(x*sx*w*q, (o+y*sy)*h*q) for x, y in p[t]], fill=255)
    return np.asarray(im.resize((w, h), Image.BOX)) > 250, int(round(y0/(y0+nh)*h))

if __name__ == '__main__':
    d, version = sys.argv[1:3]; uv, tri, meta = shared(f'{d}/shared.json')
    for f in sorted(glob.glob(f'{d}/mask_*.jpg')):
        key = os.path.basename(f)[5:-4]
        if '_' in key: continue
        a = np.asarray(Image.open(f).convert('RGB')); s, cut = island(uv, tri, meta, a.shape[1], a.shape[0]); out = a.copy()
        for lo, hi in ((0, cut-1), (cut-1, a.shape[0])):
            m, v = s[lo:hi], a[lo:hi]; part = label(m)[0]; big = part == 1+np.argmax(np.bincount(part.ravel())[1:]); i = distance_transform_edt(~big, return_distances=False, return_indices=True); r = v[i[0], i[1]]
            r[binary_dilation(m & ~big, iterations=2) & ~big] = 0; r[m & ~big] = v[m & ~big]; out[lo:hi] = r          # small pieces of other parts of the body lie in the corners: there grows nothing
        Image.fromarray(out).save(f'{d}/mask_{key}_{version}.jpg', quality=90, subsampling=0)
