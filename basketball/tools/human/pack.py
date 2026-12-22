"""Tiny binary container: u32 header length, JSON header, then the arrays (4-byte aligned), all gzipped, and written as {"gz": base64}:
the game also runs as an artifact inside Claude, where a page can load .json files but no bare binaries."""
import base64, gzip, json
import numpy as np
T = {'i1': 'Int8', 'u1': 'Uint8', 'i2': 'Int16', 'u2': 'Uint16', 'u4': 'Uint32', 'f4': 'Float32'}
class Pack:
    def __init__(self, **meta): self.h = dict(meta=meta, a={}); self.d = []; self.o = 0
    def add(self, name, a, dt, n=1, scale=None):
        """scale: stored value = value / scale * max of the type (integers come back as value = i / max * scale)"""
        a = np.asarray(a); mx = None
        if scale is not None: mx = np.iinfo(dt).max; a = np.clip(np.round(a/scale*mx), np.iinfo(dt).min+1 if dt[0] == 'i' else 0, mx)
        b = np.ascontiguousarray(a.astype('<'+dt)).tobytes(); self.h['a'][name] = dict(t=T[dt], n=n, o=self.o, c=int(a.size), **({'s': scale} if scale is not None else {})); b += b'\0'*(-len(b) % 4); self.d.append(b); self.o += len(b)
    def save(self, path):
        h = json.dumps(self.h, separators=(',', ':')).encode(); h += b' '*(-len(h) % 4); raw = np.uint32(len(h)).tobytes()+h+b''.join(self.d)
        z = b'{"gz":"'+base64.b64encode(gzip.compress(raw, 9, mtime=0))+b'"}\n'; open(path, 'wb').write(z); return len(raw), len(z)
def weights8(w):
    from people import top4
    i, x = top4(w); q = np.floor(x*255+.5).astype(int); q[:, 0] += 255-q.sum(1); return i.astype(np.uint8), np.clip(q, 0, 255).astype(np.uint8)
