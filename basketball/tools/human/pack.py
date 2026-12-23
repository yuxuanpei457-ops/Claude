"""Tiny binary container: u32 header length, JSON header, then the arrays (4-byte aligned), all gzipped, and written as {"gz": base64}:
the game also runs as an artifact inside Claude, where a page can load .json files but no bare binaries."""
import base64, gzip, json
import numpy as np
T = {'i1': 'Int8', 'u1': 'Uint8', 'i2': 'Int16', 'u2': 'Uint16', 'u4': 'Uint32', 'f4': 'Float32'}
def dense(a, n, kind):
    """whole numbers in the form in which gzip finds the most in them. 1: each as the step from the one before, 2: as they are, 3: triangles (first corner from the first of the last one, the other two from the first);
    always one column after the other, small steps of either sign as small numbers, and the low bytes apart from the high ones. Read by humDense in human.js"""
    w = a.dtype.itemsize; m = 1 << 8*w; x = a.astype(np.int64)
    if kind == 3: t = x.reshape(-1, 3); x = np.c_[np.diff(t[:, 0], prepend=0), t[:, 1]-t[:, 0], t[:, 2]-t[:, 0]]
    else: x = x.reshape(-1, n); x = np.diff(x, axis=0, prepend=0) if kind == 1 else x
    x = (x+m//2) % m-m//2; z = np.where(x < 0, -2*x-1, 2*x).T.ravel().astype('<u%d' % w); return np.frombuffer(z.tobytes(), np.uint8).reshape(-1, w).T.tobytes()
class Pack:
    tight = True
    def __init__(self, **meta): self.h = dict(meta=meta, a={}); self.d = []; self.o = 0
    def add(self, name, a, dt, n=1, scale=None):
        """scale: stored value = value / scale * max of the type (integers come back as value = i / max * scale)"""
        a = np.asarray(a); mx = None
        if scale is not None: mx = np.iinfo(dt).max; a = np.clip(np.round(a/scale*mx), np.iinfo(dt).min+1 if dt[0] == 'i' else 0, mx)
        a = np.ascontiguousarray(a.astype('<'+dt)); b = a.tobytes(); z = 0
        if self.tight and dt in ('i1', 'u1', 'i2', 'u2') and a.size and a.size % n == 0:
            best = len(gzip.compress(b, 9))*.97
            for kind in (1, 2, 3):
                if kind == 3 and (n != 1 or a.size % 3 or not (name.endswith('_i') or name.startswith('idx'))): continue
                d = dense(a, n, kind); l = len(gzip.compress(d, 9))
                if l < best: best, b, z = l, d, kind
        self.h['a'][name] = dict(t=T[dt], n=n, o=self.o, c=int(a.size), **({'s': scale} if scale is not None else {}), **({'z': z} if z else {})); b += b'\0'*(-len(b) % 4); self.d.append(b); self.o += len(b)
    def save(self, path):
        h = json.dumps(self.h, separators=(',', ':')).encode(); h += b' '*(-len(h) % 4); raw = np.uint32(len(h)).tobytes()+h+b''.join(self.d)
        z = b'{"gz":"'+base64.b64encode(gzip.compress(raw, 9, mtime=0))+b'"}\n'; open(path, 'wb').write(z); return len(raw), len(z)
def weights8(w):
    from people import top4
    i, x = top4(w); q = np.floor(x*255+.5).astype(int); q[:, 0] += 255-q.sum(1); return i.astype(np.uint8), np.clip(q, 0, 255).astype(np.uint8)
