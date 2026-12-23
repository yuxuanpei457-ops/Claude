"""The head in proportion to the man: the sliders give tall men the heads of giants."""
import numpy as np
from cloth import sm
def wished(H): return .2375+.034*(H-1.88)          # metres from the chin to the top of the skull of a man between 1.8 and 2.2 m
def head(m, hv, H, low, want):
    """hv (decimetres, before the man is scaled to his height) with a head of the wished height; the neck under it gets slimmer or fuller to go with it"""
    for _ in range(5):
        J = m.joints(hv); top = hv[m.bodyv, 1].max(); s = H/(top-low); u = 1/s; chin, base = J['jaw____tail'], J['head____head']; k = want*u/(top-chin[1])
        if abs(k-1) < .002: break
        # height over the plane from under the chin to the base of the skull at the back
        a, b = np.array([chin[1]-.014*u, chin[2]]), np.array([base[1]-.030*u, base[2]-.075*u]); t = np.clip((a[1]-hv[:, 2])/(a[1]-b[1]), -.3, 1.2); d = hv[:, 1]-(a[0]+(b[0]-a[0])*t); r = np.hypot(hv[:, 0], hv[:, 2]-base[2]+.012*u)
        w = sm(-.050*u, .012*u, d)*np.where(d > 0, 1, sm(.125*u, .080*u, r)); pv = np.array([0, chin[1]-.045*u, base[2]-.010*u]); hv = hv+(hv-pv)*((k-1)*w)[:, None]
    return hv

def dome(m, hv, share):
    """a skull is a rounded box, not a flat one: from the brow upwards every point goes `share` of the way to an egg that is as wide, as long and a little higher than the head itself.
    hv: decimetres, before the man is scaled to his height"""
    if not share: return hv
    J = m.joints(hv); b = m.bodyv; v = hv[b]; top = v[:, 1].max(); chin = J['jaw____tail'][1]; h = top-chin; y0 = chin+.60*h; at = v[np.abs(v[:, 1]-(chin+.68*h)) < .05*h]
    rx = np.percentile(np.abs(at[:, 0]), 97); z0, z1 = np.percentile(at[:, 2], [1, 99]); c = np.array([0, y0, (z0+z1)/2-.01*h]); r = np.array([rx*1.01, (top-y0)*1.05, (z1-z0)/2*1.01]); near = hv[:, 1] > y0
    q = (hv-c)/r; p = 2.25; l = np.maximum((np.abs(q)**p).sum(1)**(1/p), 1e-6); up = sm(.12, .55, q[:, 1]); face = sm(.25, .75, q[:, 2])*sm(.75, .45, q[:, 1]); w = share*up*(1-face)*near          # the forehead over the brows stays the man's own
    o = hv+(q/l[:, None]*r+c-hv)*w[:, None]; k = (top-y0)/(o[b, 1].max()-y0); o[near, 1] = y0+(o[near, 1]-y0)*k; return o          # he stays as tall as he was
