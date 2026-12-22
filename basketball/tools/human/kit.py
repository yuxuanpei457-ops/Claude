"""Uniform -> game mesh: panels, flat texture coordinates (metres on the cloth), distances to edges and seams, weights."""
import numpy as np
from scipy.spatial import cKDTree
import cloth
from cloth import sm
from garments import *
from people import Part, smooth_weights
from stars import clip_all
from rig import DI, DEF
ATLAS = (1.56, 1.30)                                         # metres covered by the kit texture at a body height of 1.98 m
# centre of each panel in the atlas and the height on the body that sits at its lower edge
BOX = dict(jf=(.39, .67), jb=(1.17, .67), sf=(.39, .10), sb=(1.17, .10))

def z_mid(v, y, dy=.02):
    out = [];
    for q in np.atleast_1d(y): s = v[np.abs(v[:, 1]-q) < dy]; out.append((s[:, 2].min()+s[:, 2].max())/2 if len(s) else np.nan)
    return np.array(out)

def flatten(v, t, uv0, axis_x):
    uv = cloth.arap_uv(v, t, uv0, 40); m = np.abs(v[:, 0]) < .12; a = np.stack([axis_x*v[m, 0], v[m, 1]], 1); b = uv[m]
    A, B = a-a.mean(0), b-b.mean(0); H = B.T@A; ang = np.arctan2(H[0, 1]-H[1, 0], H[0, 0]+H[1, 1]); R = np.array([[np.cos(ang), np.sin(ang)], [-np.sin(ang), np.cos(ang)]]); uv = uv@R
    e1, e2 = uv[t[:, 1]]-uv[t[:, 0]], uv[t[:, 2]]-uv[t[:, 0]]; area = e1[:, 0]*e2[:, 1]-e1[:, 1]*e2[:, 0]; c = np.abs(v[:, 0]) < .012; uv = uv-[uv[c, 0].mean() if c.any() else 0, 0]; return uv, area

def make(P, J, L, jx, jt, sx, st):
    """jersey (jx,jt) and shorts (sx,st) -> one Part 'kit'. tag k: (trim distance, seam distance, sway) in metres / 0..1"""
    k = L['k']; w, hem = L['waist'], L['hem']; parts = []; rep = []
    lw = lambda y: np.interp(y, [0, 1], [0, 1])
    # ---- jersey ----
    n = cloth.vnormals(jx, jt); raw = P.skin_transfer(jx); b = sm(J['upperarm01.L'][1]-.07*k, J['upperarm01.L'][1]+.01*k, jx[:, 1])[:, None]; wt = smooth_weights(raw, jt, 8)*(1-b)+smooth_weights(P.skin_under(jx), jt, 3)*b     # the straps move exactly like the skin under them
    tr = trim_distance(jx, jt, keep=lambda l: l[:, 1].mean() > w+.05*k)
    sh = J['upperarm01.L']; yA = sh[1]-.236*k; zA = z_mid(jx, yA-.03*k)[0]; zW = z_mid(jx, w+.02*k)[0]; zS = sh[2]-.004; zs = np.interp(jx[:, 1], [w, yA-.03*k, yA+.10*k, sh[1]+.05*k], [zW, zA, zA*.5+zS*.5, zS])
    sway = .30*sm(w+.02*k, w+.13*k, jx[:, 1])*sm(sh[1]-.10*k, sh[1]-.30*k, jx[:, 1])
    for nm, sg in (('jf', 1), ('jb', -1)):
        v, t, a = clip_all(jx, jt, sg*(jx[:, 2]-zs), dict(n=n, w=wt, tr=tr, sway=sway)); parts.append((nm, sg, v, t, a))
    # ---- shorts ----
    n = cloth.vnormals(sx, st); ww = P.skin_transfer(sx, k=10); L_ = [i for i, d in enumerate(DEF) if d.endswith('.L')]; R_ = [i for i, d in enumerate(DEF) if d.endswith('.R')]
    ww[np.ix_(sx[:, 0] > .012, R_)] = 0; ww[np.ix_(sx[:, 0] < -.012, L_)] = 0; bad = ww.sum(1) < 1e-3; ww[bad, DI['root']] = 1; ww /= ww.sum(1)[:, None]
    # below the crotch the cloth hangs from the thigh; the front and back fold where the leg meets the hip
    ww = smooth_weights(ww, st, 22, .7); tr = trim_distance(sx, st, keep=lambda l: l[:, 1].mean() < w-.10*k); zc = z_mid(sx, [w-.02*k, L['crotch'], hem+.02*k]); zs = np.interp(sx[:, 1], [hem, L['crotch'], w], [zc[2], zc[1], zc[0]]); sway = np.clip((w-.05*k-sx[:, 1])/(w-hem), 0, 1)**1.4
    for nm, sg in (('sf', 1), ('sb', -1)):
        v, t, a = clip_all(sx, st, sg*(sx[:, 2]-zs), dict(n=n, w=ww, tr=tr, sway=sway)); parts.append((nm, sg, v, t, a))
    out = []
    for nm, sg, v, t, a in parts:
        rim = np.unique(np.concatenate(cloth.boundary_loops(t))); zref = np.interp(v[:, 1], [hem, L['crotch'], w, yA, sh[1]], [zc[2], zc[1], zW, zA, zS]) if nm[0] == 's' else np.interp(v[:, 1], [w, yA-.03*k, yA+.10*k, sh[1]+.05*k], [zW, zA, zA*.5+zS*.5, zS])
        # points on the side seam: rim points that lie on the cutting surface, on the outside of the body
        seam = rim[(np.abs(v[rim, 2]-zref[rim]) < .004) & (np.abs(v[rim, 0]) > (.10*k if nm[0] == 'j' else .02))]; 
        if nm[0] == 's': seam = seam[np.abs(v[seam, 0]) > np.interp(v[seam, 1], [hem, L['crotch'], w], [J['lowerleg01.L'][0], J['upperleg01.L'][0], .05])]
        else: seam = seam[v[seam, 1] < yA+.03*k]
        sd = cKDTree(v[seam]).query(v)[0] if len(seam) else np.full(len(v), 1.)
        d = np.abs(v[:, 2]-zref)
        if nm[0] == 'j': u0 = np.sign(v[:, 0])*np.arctan2(np.abs(v[:, 0]), d*1.25+.03)*.175*k
        else: cx = np.interp(v[:, 1], [hem, L['crotch'], w], [J['lowerleg01.L'][0], J['upperleg01.L'][0], 0]); lx = np.abs(v[:, 0])-cx; r = np.interp(v[:, 1], [hem, L['crotch'], w], [.10, .11, .17])*k; u0 = np.sign(v[:, 0])*(np.maximum(cx, 0)*1.25+np.arctan2(lx, d*1.2+.02)*r)
        uv, area = flatten(v, t, np.stack([sg*u0, v[:, 1]], 1), sg); flip = (area*np.sign(np.median(area)) < 0).mean(); cxy = BOX[nm]
        base = w if nm[0] == 'j' else hem; low = np.abs(v[:, 0]) < .10; off = np.median(uv[low, 1]-v[low, 1]); uvm = np.stack([uv[:, 0]/k+cxy[0], (uv[:, 1]-off-base)/k+cxy[1]], 1); rep.append((nm, len(v), round(float(flip), 4), uvm.min(0).round(3).tolist(), uvm.max(0).round(3).tolist()))
        nn = a['n']/np.linalg.norm(a['n'], axis=1)[:, None]; ww = a['w']/a['w'].sum(1)[:, None]
        out.append(Part(nm, v, nn, uvm/ATLAS, ww, t, k=np.stack([a['tr']/k, sd/k, a['sway']], 1)))
    o = 0; T = []
    for q in out: T.append(q.t+o); o += len(q.v)
    kit = Part('kit', *[np.concatenate([getattr(q, a) for q in out]) for a in ('v', 'n', 'uv', 'w')], np.concatenate(T), k=np.concatenate([q.tag['k'] for q in out])); return kit, rep

def covered(P, J, L, jx, jt, sx, st):
    """skin points that never show: under the jersey away from its openings, inside the shorts above mid-thigh"""
    k = L['k']; v = P.bv; hid = np.zeros(len(v), bool); jn = cloth.vnormals(jx, jt); tr = trim_distance(jx, jt, keep=lambda l: l[:, 1].mean() > L['waist']+.05*k)
    d, i = cKDTree(jx).query(v); inside = ((jx[i]-v)*jn[i]).sum(1) > 0; arm = P.bw[:, [DI[a+s] for s in ('.L', '.R') for a in ('upperarm02', 'lowerarm01', 'lowerarm02', 'wrist')]].sum(1)
    edge = np.where(v[:, 1] > J['upperarm01.L'][1]-.10*k, .017*k, .034*k); hid |= (d < .09*k) & inside & (tr[i] > edge) & (arm < .1) & (v[:, 1] > L['waist']-.02*k)
    leg = (np.abs(v[:, 0]) < .30*k) & (arm < .1); hid |= leg & (v[:, 1] > L['hem']+.150*k) & (v[:, 1] < L['waist']+.05*k); return hid
