"""The three star players keep their own head models (assets/heads); here they are fitted onto the new neck."""
import json, os
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree
import cloth, skin
from cloth import sm
from people import Part
from rig import DI
# landmarks read off the head models (their own units): eye line, chin, eye depth, neck cut (height at the front and at the back)
FIT = dict(curry=dict(eye=.03, chin=-1.06, ze=.80, cut=(-1.10, -.80), size=1.0), sga=dict(eye=.15, chin=-1.05, ze=.78, cut=(-1.04, -.92), size=1.0), wemby=dict(eye=.01, chin=-1.08, ze=.80, cut=(-1.10, -.92), size=1.0))
def head(P, key, folder):
    d = json.load(open(os.path.join(folder, key+'_head.json'))); F = FIT[key]; p = np.array(d['pos']).reshape(-1, 3); n = np.array(d['nor']).reshape(-1, 3); uv = np.array(d['uv']).reshape(-1, 2); t = np.array(d['idx']).reshape(-1, 3)
    L = skin.landmarks(P); s = (L['eye'][1]-L['chin'][1])/(F['eye']-F['chin'])*F['size']
    off = np.array([0, L['eye'][1]-F['eye']*s, L['eye'][2]+.026*L['k']-F['ze']*s]); v = p*s+off
    # the lower rim: everything below the tilted cut goes, the band above it melts into the body's own neck
    z0, z1 = -.45, .55; yc = F['cut'][1]+(F['cut'][0]-F['cut'][1])*np.clip((p[:, 2]-z0)/(z1-z0), 0, 1); h = (p[:, 1]-yc)*s
    v0, t0, extra = clip_all(v, t, h, dict(n=n, uv=uv, h=h)); n, uv, h = extra['n'], extra['uv'], extra['h']
    tr = cKDTree(P.bv); dd, i = tr.query(v0, k=6); g = 1/np.maximum(dd, 1e-4)**2; g /= g.sum(1)[:, None]; bn = cloth.vnormals(P.bv, P.bt)
    q = (P.bv[i]*g[:, :, None]).sum(1); qn = (bn[i]*g[:, :, None]).sum(1); qn /= np.linalg.norm(qn, axis=1)[:, None]; onb = v0-qn*((v0-q)*qn).sum(1)[:, None]+qn*.0008
    a = sm(.0, .030*L['k'], h)[:, None]; v1 = onb*(1-a)+v0*a; nn = qn*(1-a)+n*a; nn /= np.linalg.norm(nn, axis=1)[:, None]
    w = (P.bw[i]*g[:, :, None]).sum(1); hd = np.zeros(w.shape[1]); hd[DI['head']] = 1; b = sm(L['chin'][1]-.015, L['chin'][1]+.05, v1[:, 1])[:, None]; w = w*(1-b)+hd*b
    # tone of the neck in the photo -> the body gets the same
    im = skin.lin(np.asarray(Image.open(os.path.join(folder, key+'_head.jpg')).convert('RGB'))/255); H, W = im.shape[:2]; m = (h > .012) & (h < .05) & (p_front(v1, L) > 0) ; px = im[np.clip(((1-uv[m, 1])*H).astype(int), 0, H-1), np.clip((uv[m, 0]*W).astype(int), 0, W-1)]; tone = np.median(px, 0)
    return Part('star', v1, nn, uv, w, t0, fade=sm(.004*L['k'], .030*L['k'], h)), tone, dict(cut=lambda pt: (pt[:, 1]-off[1])/s-(F['cut'][1]+(F['cut'][0]-F['cut'][1])*np.clip(((pt[:, 2]-off[2])/s-z0)/(z1-z0), 0, 1)), s=s)
def p_front(v, L): return v[:, 2]-L['eye'][2]+.09
def clip_all(v, t, f, attrs):
    """clip on f >= 0, interpolating every attribute"""
    keys = list(attrs); A = np.concatenate([v]+[attrs[k].reshape(len(v), -1) for k in keys], 1); B, tt = cloth.clip(A, t, f); o = 3; out = {}
    for k in keys: c = attrs[k].reshape(len(v), -1).shape[1]; out[k] = B[:, o:o+c]; o += c; out[k] = out[k][:, 0] if attrs[k].ndim == 1 else out[k]
    return B[:, :3], tt, out
