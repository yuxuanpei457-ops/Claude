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
