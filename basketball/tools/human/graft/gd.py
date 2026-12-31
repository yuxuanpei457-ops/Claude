import json,gzip,base64,numpy as np
D={'Int8':'i1','Uint8':'u1','Int16':'<i2','Uint16':'<u2','Uint32':'<u4','Float32':'<f4'}
MX={'Int8':127,'Uint8':255,'Int16':32767,'Uint16':65535}
class F:
    def __init__(s,p):
        r=gzip.decompress(base64.b64decode(json.load(open(p))['gz'])); n=int(np.frombuffer(r[:4],'<u4')[0]); s.h=json.loads(r[4:4+n]); s.b=r[4+n:]; s.meta=s.h['meta']
    def raw(s,k):
        a=s.h['a'][k]; t=np.dtype(D[a['t']]); w=t.itemsize; b=np.frombuffer(s.b,np.uint8,a['c']*w,a['o']); z=a.get('z',0); n=3 if z==3 else a['n']
        if not z: return np.frombuffer(b.tobytes(),t).reshape(-1,a['n'])
        assert z<4; N=a['c']; q=b[:N].astype(np.int64) if w==1 else b[:N].astype(np.int64)|(b[N:].astype(np.int64)<<8)
        x=np.where(q&1,-((q+1)>>1),q>>1).reshape(n,-1).T.copy()
        if z==1: x=np.cumsum(x,0)
        if z==3: x[:,0]=np.cumsum(x[:,0]); x[:,1]+=x[:,0]; x[:,2]+=x[:,0]
        return x.astype(t).reshape(-1,a['n'])
    def num(s,k): a=s.h['a'][k]; r=s.raw(k).astype(float); return r*a['s']/MX[a['t']] if 's' in a else r
