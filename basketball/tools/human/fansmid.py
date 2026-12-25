"""The spectators once more, for the picture in which they are what one looks at (cutCrowd in cut.js, HOUSE in courtside.js): a shape between the fine one and the light one, whose hands and faces hold from five
metres away, and a very light one that only throws a shadow. And for every corner how much light there is in the picture at that place, so that the game can take it out again and light the people anew.

    python fansmid.py <makehuman data folder> <assets/human> <output folder> [number,number,...]
Everything comes out of the same tool as the spectators themselves (fans.py), so the pictures fit."""
import os, sys, pickle
import numpy as np
from scipy.ndimage import gaussian_filter
from scipy.spatial.transform import Rotation as Rot
import fans, bake
from fans import *
MID = dict(head=570, arms=440, top=440, low=120, shoes=44, eyes=44, teeth=32, cap=110); LOCKS = 270; PLAIN = crowd.plain; SHADE = dict(head=80, arms=170, top=130, low=60, cap=30); FULL = 1.05
def plain(v, t, n, edge):
    """crowd.plain, with a say in how much the open edges of a part count: the hem of a shirt must stay a straight line"""
    import pymeshlab as ml
    k, inv = np.unique(np.round(v, 4), axis=0, return_inverse=True); t = inv.ravel()[t]; t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]; ms = ml.MeshSet(verbose=False); ms.add_mesh(ml.Mesh(vertex_matrix=k, face_matrix=t))
    ms.meshing_decimation_quadric_edge_collapse(targetfacenum=int(n), qualitythr=.3, preserveboundary=False, boundaryweight=edge, optimalplacement=True, preservenormal=True, autoclean=True); m = ms.current_mesh(); return m.vertex_matrix(), m.face_matrix()
def shape(X, D, share, FAR, want):
    """one version of a person, as in person(): {places, directions, light} in both poses, picture places, joints, flags, triangles"""
    own = lambda v, n, uv: [np.clip(np.maximum(bake.lit(X.scenes[s], v[s]+n[s]*.004, n[s], 64), .10)/np.maximum(share(uv), .08), .45, 1.7) for s in (0, 1)]; L = []
    for (k, _), (ix, t, uv) in zip(X.jobs, X.U):
        if k not in FAR: continue
        q = X.lo[k]; v, n, W_ = [a[ix] for a in q['v']], [a[ix] for a in q['n']], q['w'][ix]; l = own(v, n, uv) if k not in ('teeth', 'eyes') else [np.ones(len(ix))]*2; o_, u_ = (q[z][ix] if z in q else np.zeros(len(ix)) for z in ('o', 'under')); l = [np.maximum(e, .95*sm(.4, .9, o_)) for e in l]; v = [a-b*(.007*u_)[:, None] for a, b in zip(v, n)]
        a = np.c_[W_, v[0], v[1], n[0], n[1], l[0], l[1], o_, u_]; crowd.plain = lambda v, t, n: plain(v, t, n, 8. if k in ('top', 'low') and X.w['top'][1] not in ('jacket', 'suit') else 1.); u2, b, t2 = coarse(swell(q['v0'][ix], X.c) if k == 'head' else q['v0'][ix], q['n0'][ix], uv, t, a, FAR[k]) if FAR[k] < len(t) else (uv, a, t); crowd.plain = PLAIN; m = [unit(b[:, 72:75]), unit(b[:, 75:78])]; sink = (.010 if FAR is MID else .016)*b[:, 81]
        L.append((k, [b[:, 66+3*s:69+3*s]-m[s]*sink[:, None] for s in (0, 1)], m, u2, b[:, :66], t2, [b[:, 78], b[:, 79]], np.where(b[:, 80] > .3, 3, 4) if k == 'head' else FLAG.get(k, 0), share(u2)))
    if 'hair' in D and want:
        h = fans.locks(X, D, X.scenes, (want,))[0]; L.append(('hair', h['v'], h['n'], None, h['w'], h['t'], h['l'], 3, np.ones(len(h['v0'])), h['uv']))
    return L
def packed(X, L, i, hair, bare=False):
    V, N, U, I, B, F, T, E, S = [], [], [], [], [], [], [], [], []; o = 0; x0, y0 = i % GRID*CELL, i//GRID*CELL
    for q in L:
        k, v, n, uv, W_, t, l, f, e = q[:9]; a, b, j, x = unskin(X, v, n, W_)
        if k == 'hair': u0, v0 = HAIRS.index(hair)*LOCK, ROWS*CELL; uv = np.stack([(u0+3+q[9][:, 0]*(LOCK-6))/WIDE, (v0+3+(1-q[9][:, 1])*(LOCK-6))/TALL], 1)
        else: uv = np.stack([(x0+uv[:, 0]*CELL)/WIDE, (y0+(1-uv[:, 1])*CELL)/TALL], 1)
        V.append(np.stack(a, 1)); N.append(np.stack(b, 1)); U.append(uv); I.append(j); B.append(x); F.append(np.broadcast_to(f, len(uv))); T.append(t+o); E.append(np.stack(l, 1)); S.append(e); o += len(uv)
    V, N, U, I, B, F, T, E, S = (np.concatenate(a) for a in (V, N, U, I, B, F, T, E, S))
    if bare: _, i, z = np.unique(np.round(np.c_[V.reshape(len(V), -1)*2000, I, B*255]), axis=0, return_index=True, return_inverse=True); V, N, U, I, B, F, E, S = (q[i] for q in (V, N, U, I, B, F, E, S)); T = z.ravel()[T]          # a shadow has no picture and no light: corners that only differ in these are one
    u, first = np.unique(T.ravel(), return_index=True); o = u[np.argsort(first)]; inv = np.zeros(len(V), int); inv[o] = np.arange(len(o)); T = inv[T.ravel()]
    return [z[o] for z in (V, N, U, I, B, F, E, S)]+[T]
def one(root, i, C, base):
    w = WHO[i]; X, D, A, tin = make(root, w, C, rays=22); G = gaussian_filter(X.E, 2.5)
    def share(uv): y, x = np.clip((1-uv[:, 1])*CELL, 0, CELL-1).astype(int), np.clip(uv[:, 0]*CELL, 0, CELL-1).astype(int); return G[y, x]
    out = dict(mid=packed(X, shape(X, D, share, MID, LOCKS), i, w['hair']), shade=packed(X, shape(X, D, share, SHADE, 90), i, w['hair'], True)); x0, y0 = i % GRID, i//GRID
    for l in (0, 1):          # the light in the picture at the corners of the two shapes there are already
        u = base[f'{i+8}_{l}_uv'].reshape(-1, 2)/65535.*[WIDE/CELL, TALL/CELL]; hair = u[:, 1] > ROWS; out[l] = np.where(hair, 1., share(np.stack([u[:, 0]-x0, 1-(u[:, 1]-y0)], 1)))
    print(i, {k: len(out[k][8])//3 for k in ('mid', 'shade')}, {k: len(out[k][0]) for k in ('mid', 'shade')}, 'light %.2f to %.2f' % (out[0].min(), out[0].max()), flush=True); return out
def write(parts, dst, name):
    K = Pack(full=FULL); r = lambda v, s, n: np.round(v/s*n)/n*s
    for i, P in sorted(parts.items()):
        for l in (0, 1): K.add(f'{i+8}_{l}_e', np.round(np.clip(P[l]/FULL, 0, 1)*85)*3, 'u1', 1)
        for l, k in ((3, 'mid'), (4, 'shade')):
            V, N, U, I, B, F, E, S, T = P[k]; T = np.maximum.accumulate(np.r_[-1, T[:-1]])+1-T; n = f'{i+8}_{l}_'; K.add(n+'p', r(V[:, 0], 1.5, 4096 if l == 3 else 512), 'i2', 3, 1.5); K.add(n+'d', r(V[:, 1]-V[:, 0], .5, 1024 if l == 3 else 170), 'i2', 3, .5); K.add(n+'w', np.stack([I[:, 0], I[:, 1], np.round(B*255), F], 1), 'u1', 4); K.add(n+'i', T, 'u2', 1)
            if l == 3:
                for z, m in ((0, 'n'), (1, 'm')): K.add(n+m, np.concatenate([np.round(N[:, z]*32)/32, np.round(E[:, z:z+1]*32)/64], 1), 'i1', 4, 1.0)
                K.add(n+'uv', np.round(U*[WIDE*8, TALL*8])/[WIDE*8, TALL*8], 'u2', 2, 1.0); K.add(n+'e', np.round(np.clip(S/FULL, 0, 1)*85)*3, 'u1', 1)
    print('bytes', K.save(f'{dst}/{name}.json'))
def main():
    from multiprocessing import Pool
    root, src, dst = sys.argv[1:4]; C = stage(src+'/staff_60.json'); raw = unpack(src+'/fans_60.json')[1]; base = {f'{i+8}_{l}_uv': raw(f'{i+8}_{l}_uv') for i in range(len(WHO)) for l in (0, 1)}; only = [int(x) for x in sys.argv[4].split(',')] if len(sys.argv) > 4 else range(len(WHO)); tmp = dst+'/fansmid_parts'; os.makedirs(tmp, exist_ok=True); global _go
    def _go(i): pickle.dump(one(root, i, C, base), open(f'{tmp}/{i}.pkl', 'wb'))
    with Pool(4) as p: p.map(_go, only, chunksize=1)
    write({i: pickle.load(open(f'{tmp}/{i}.pkl', 'rb')) for i in range(len(WHO)) if os.path.exists(f'{tmp}/{i}.pkl')}, dst, 'fansmid_71')
if __name__ == '__main__': main()
