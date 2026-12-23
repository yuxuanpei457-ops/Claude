"""成套穿着：皮肤、发型、袍服、裤靴、护甲、道具。每位角色先用这些工具搭好身形，再加自己的纹样和兵器。"""
import math, numpy as np
from scipy.spatial import cKDTree
import kit as K, paint as A, pat, wear as W, props as X
from kit import Part, TAU
from human import Human, ss, nrm, rot, SIDE
from face import Face
from rigx import Rig

NOSE = {'nose/nose-point-width-less': 0.6, 'nose/nose-width1-min': 0.5, 'nose/nose-width2-min': 0.4, 'nose/nose-width3-min': 0.4, 'nose/nose-flaring-decr': 0.5, 'mouth/mouth-trans-backward': 0.35}
NEXT = dict(arm='fore', fore='hand', leg='shin', shin='foot')
F_ = lambda x, *a: x(*a) if callable(x) else x
WO = np.array([-3.0, 1.0, 0.0]); OO = np.array([3.0, 1.0, 0.0])  # 右手、左手兵器的摆放原点


class Look:
    def __init__(s, sex=0, quick=False, skin='#f8dfd0', hum=None, face=None, paint=None, iris=None, lash='#2a2024', curl=(1.0, 0.35), skinfn=None, hands=True, targets=None, mold=None):
        h = dict(muscle=0.42, weight=0.36, height=1.76, head=1.18, legs=1.08, hand=1.02, neck=0.9, waist=0.9, abd=0.52, elbow=0.55, cup=0.22) if not sex else dict(muscle=0.60, weight=0.42, height=1.80, head=1.15, legs=1.06, hand=1.06, neck=0.9, waist=0.95, abd=0.52, elbow=0.50)
        fc = dict(NOSE); fc.update({'chin/chin-triangle': 0.5, 'head/head-oval': 0.4} if not sex else {'nose/nose-scale-horiz-decr': 0.5, 'chin/chin-triangle': 0.3, 'head/head-oval': 0.3}); fc.update(targets or {}); h.update(hum or {}); s.sex = sex; s.quick = quick; s.fr = 20 if quick else 48; s.P = []; s.skin = skin
        s.H = H = Human(sex, face=fc, **h); (mold(H) if mold else None); fk = dict(lift=0.0038, w=0.0212, hu=0.0122, hl=0.0058, jaw=0.83, nosey=0.17, mouthy=0.18, chin=0.004, nosew=0.70, cheek=0.99, smile=0.0042, mouthw=0.82, lipu=0.94, lipl=0.95) if not sex else dict(w=0.0188, hu=0.0088, hl=0.0046, lift=0.0034, nosew=0.78, mouthw=0.86, jaw=0.94, lipu=0.9, lipl=0.95, smile=0.0004, nosey=0.12, mouthy=0.12); fk.update(face or {}); s.f = f = Face(H, **fk); H.curl('R', curl[0]); H.curl('L', curl[1], 0.3 if curl[1] < 0.6 else 1.0); H.frames(); s.D = D = W.Doll(H); s.J = J = H.J; s.ny = J['neck'][1]; s.ey = f.c[1]; s.cz = D.axis(1.4)[2]
        pk = dict(skin=skin, lip='#d0707c', shadow='#b87a8a', liner='#2c2226', brow='#4a3a38', blushk=0.26, shadowk=0.5, browt=0.0021, crease=0.5) if not sex else dict(skin=skin, lip='#b8685a', shadow='#8a5040', liner='#241a18', brow='#2e221e', shadowk=0.25, blushk=0.10, browt=0.0036, browy=0.0165, browa=0.07, male=True, lipk=0.5, wing=0.4, linerk=0.8, lowk=0.2); pk.update(paint or {}); s.dec = f.paint(**pk); ir = f.iris(**(iris or {}))
        s.pskin = lambda g: (A.skin(g, skin, H), skinfn(g) if skinfn else None); fm = lambda g: np.clip((g.N[:, 2] + 0.05) / 0.25, 0, 1) * (g.P[:, 2] > J['head'][2] + 0.02)
        s.P.append(W.head_part(D, f, lambda g: (A.skin(g, skin, H, decal=s.dec, fuv=f.uv(g.P), fm=fm(g)), skinfn(g) if skinfn else None))); s.P += W.eyes(D, f, ir, lash)
        if hands: s.P += W.hands(D, s.pskin)
        u = D.used; lim, lg = D.limb[u], D.legw[u]; s.aw = lambda V: lim[D.tree.query(V, k=3)[1]].mean(1); s.lw = lambda V: lg[D.tree.query(V, k=3)[1]].mean(1); s.rig = Rig(H); s.hr = None

    def add(s, *ps):
        for p in ps: s.P += p if isinstance(p, list) else [p]
        return ps[0]
    def surf(s, *ps, base=None):
        """把身体和几件衣服合成一个表面，后面的东西贴在最外层"""
        D = s.D; q = [(D.V + D.N * 0.002, D.F)] if base is None else [base]
        for p in ps: q.append((p.V, p.F if p.F.shape[1] == 4 else np.concatenate([p.F, p.F[:, 2:]], 1)))
        b = 0; Vs, Fs = [], []
        for V, F in q: Vs.append(V); Fs.append(F + b); b += len(V)
        return K.Surf(np.concatenate(Vs), np.concatenate(Fs))
    def ang(s, V): return np.arctan2(V[:, 0], V[:, 2] - s.cz)

    # —— 贴身衣物 ——
    def top(s, name, lo, v=0.0, hw=0.05, arm=0.55, up=0.012, off=0.009, sub=1, sm=14, tris=900, paint=None, cut=None, **k):
        """上衣：lo 下摆高度；v 领口从颈根往下开多深，hw 领口半宽；arm 袖窿位置；cut 额外的裁剪场"""
        ny, cz = s.ny, s.cz
        def f(V):
            y = V[:, 1]; a = ny + up - y; g = np.minimum(a, y - F_(lo, V)); g = np.minimum(g, (arm - s.aw(V)) * 0.12)
            if v > 0: d = np.clip(1 - (ny + 0.02 - y) / v, 0, 1.5); g = np.where(V[:, 2] > cz, np.minimum(g, np.abs(V[:, 0]) - hw * d ** 0.8 - 0.0001 + (d <= 0) * 0.05), g)
            return np.minimum(g, cut(V)) if cut is not None else g
        p = W.shell(s.D, name, f, off=off, sm=sm, sub=sub, paint=paint, tris=tris, **k); s.P.append(p); return p
    def pants(s, name, y1, y0, off=0.010, bag=0.030, paint=None, tris=1500, sim=True, sub=1, full=0.05, sm=10, **k):
        """裤子：y1 裤腰，y0 裤脚；bag 蓬松量，布料解算后在裤脚堆出褶"""
        D = s.D; mid = lambda V: np.sin(np.clip((V[:, 1] - y0) / max(1e-3, min(y1, s.J['legL'][1]) - y0), 0, 1) * math.pi) ** 0.6 * ss(0.3, 0.9, s.lw(V))
        p = W.shell(D, name, lambda V: np.minimum(np.minimum(y1 - V[:, 1], V[:, 1] - y0), (0.3 - s.aw(V)) * 0.1), off=lambda V: off + bag * mid(V), sm=sm, sub=sub, paint=paint, tris=tris, **k)
        if sim and bag: pin = ss(0.030, 0.012, p.attrs['bd']); c = D.collider(0.003); p.V = K.cloth(p.V, p.F, pin, c, frames=s.fr, shrink=-full, thick=0.004, bend=0.3); [__import__('bpy').data.objects.remove(o) for o in c]
        p.W = {b: w for b, w in D.weights(p.V).items()}; s.P.append(p); return p
    def boots(s, top=0.30, paint=None, off=0.011, toe=0.012, sole='#2a2220', tris=420, shaft=None, name='boot', solep=None, **k):
        b, sh, so = W.boot(s.D, 'L', top=top, off=off, name=name, toe=toe, paint=paint, tris=tris, shaft=shaft, **k); so.paint = solep or (lambda g: A.leather(g, sole)); b.mir = sh.mir = so.mir = True; s.P += [b, sh, so]; return b
    def sleeve(s, sd, r, drop=None, t0=-0.02, t1=1.02, paint=None, full=0.10, tris=1100, wind=None, name='sleeve', sim=True, **k): p = W.sleeve(s.D, sd, name + sd, t0, t1, r=r, drop=drop, full=full, frames=s.fr, paint=paint, tris=tris, wind=wind, sim=sim, **k); s.P.append(p); return p
    def skirt(s, name, top, length, flare, th=(0, TAU), nu=130, nv=70, off=0.014, full=0.09, wav=8, coll=(), wind=None, paint=None, tris=1700, v0=0.10, **k): p = W.skirt(s.D, name, top, length, flare, th=th, nu=nu, nv=nv, off=off, full=full, frames=s.fr, wav=wav, coll=list(coll), wind=wind, paint=paint, tris=tris, **k); W.skirt_w(p, s.D, v0=v0); s.P.append(p); return p
    def belt(s, y, w=0.08, paint=None, surf=None, off=0.012, h=0.006, name='belt', tris=360, tilt=0.0, th=None, **k):
        """腰带、腰封；tilt 左右倾斜"""
        ra = np.linspace(0, TAU, 25)[:-1]; yy = y + tilt * np.sin(ra); p = s.D.bind(W.band(surf or s.D.trunk, s.D.ring(yy, ra, off=off), w=w, h=h, close=True, off=off, name=name, paint=paint, tris=tris, dens=1.2, **k)); s.P.append(p); return p
    def lapel(s, side, pts, w=0.036, paint=None, surf=None, off=0.006, name='lapel', tris=150, back=True, h=0.0035, up=0.0, **k):
        """领襟：从后颈绕到前面，pts 为 [(高度, 方位角)]"""
        D, ny, J = s.D, s.ny + up, s.J; P = ([D.ring(ny + 0.020, [math.pi])[0], D.ring(ny + 0.012, [side * 2.2])[0], D.ring(ny - 0.010, [side * 1.35])[0], D.ring(J['clavL'][1] + 0.005, [side * 0.55])[0]] if back else []) + [D.ring(y, [a])[0] for y, a in pts]; p = D.bind(W.band(surf or D.trunk, P, w=w, h=h, off=off, name=name, paint=paint, tris=tris, **k)); s.P.append(p); return p
    def collar(s, w=0.05, y=0.018, paint=None, off=0.012, name='collar', tris=220, surf=None, **k): p = s.D.bind(W.band(surf or s.D.trunk, s.D.ring(s.ny + y, np.linspace(0, TAU, 25)[:-1], off=off), w=w, h=0.004, close=True, off=off, name=name, paint=paint, tris=tris, **k)); s.P.append(p); return p

    def bare(s, name, fld, tris=1500, dens=1.0, paint=None):
        """露出来的皮肤：身体上 fld>0 的部分"""
        D = s.D; F = D.F; hv = (s.H.V[:, 1] > s.ny - 0.10) & (D.limb < 0.4); lo = (s.H.V[:, 1] > s.ny - 0.055) & (D.limb < 0.25); k = (fld(s.H.V) > 0)[F].any(1) & ~lo[F].all(1); u, iv = np.unique(F[k], return_inverse=True); V = s.H.V[u] - D.N[u] * (0.0007 * ss(0.0, 0.02, s.H.V[u, 1] - s.ny + 0.092) * hv[u])[:, None]; p = Part(name, V, iv.reshape(-1, 4), D.uv[k], paint=paint or s.pskin, tris=tris, dens=dens, cls=1); D.bind(p); s.P.append(p); return p
    def tab(s, name, y0, w, L, surf, a0=0.0, paint=None, tip=0.035, flare=0.15, off=0.012, tris=260, nu=14, nv=46, out=0.15, wave=0.0, v0=0.10, **k):
        """腰间垂下的长条（蔽膝、绶带、皮围裙）：a0 方位角，贴着下面的衣服垂"""
        D = s.D; d = np.array([math.sin(a0), 0, math.cos(a0)]); x = np.array([math.cos(a0), 0, -math.sin(a0)]); o = D.ring(y0, [a0], off=0.02)[0]
        def fn(u, v): X_ = (u - 0.5) * w * (1 + flare * v); y = -v * L - tip * (1 - np.abs(u * 2 - 1)) * ss(0.8, 1, v); return o + x * X_[:, None] + d * (out * v + wave * np.sin(v * 9 + u * 3) * v)[:, None] + np.array([0, 1.0, 0]) * y[:, None]
        p = W.sheet(fn, nu, nv, (w, L), name, flip=True, paint=paint, tris=tris, **k); V = p.V
        for i, q in enumerate(V):
            h = surf.t.ray_cast(tuple(q + d * 0.8), tuple(-d), 1.4)
            if h[0] is not None: r = float(np.dot(np.array(h[0]) - q, d)); V[i] = q + d * ((max(r, 0.0) if out else r) + off)
        p.V = W.smooth(V, p.F, 6, 0.5, pin_border=False); W.skirt_w(p, D, v0=v0); s.P.append(p); return p

    # —— 护甲 ——
    def wrap(s, bone, sd, t0, t1, off=0.008, th=(0.0, TAU), nu=36, nv=14, paint=None, name='wrap', tris=220, flare=(0.0, 0.0), lip=0.004, cls=0, mir=False, pro=None, edge=None, surf=None, bind=None, **k):
        """套在肢体上的筒或半片：t0..t1 沿骨头的位置；th 起止方位（0 朝前，正向朝外）；flare 两端外撇；pro(u,v) 额外凸起；edge(u) 下缘长短"""
        J, D = s.J, s.D; a, b = J[bone + sd], J[NEXT[bone] + sd]; R = s.H.R[bone + sd]; kx = 1 if sd == 'L' else -1; sf = surf or (D.tr if bone in ('arm', 'fore') else D.lg)[sd]; full = abs(th[1] - th[0] - TAU) < 1e-6; cu = nu if full else nu + 1; ua = th[0] + (th[1] - th[0]) * np.arange(cu) / nu; vs = np.linspace(0, 1, nv + 1); r = np.zeros((nv + 1, cu)); C = np.zeros((nv + 1, cu, 3)); dr = np.stack([R[:, 2] * math.cos(q) + R[:, 0] * math.sin(q) * kx for q in ua])
        for j, v in enumerate(vs):
            for i in range(cu):
                e = edge(ua[i]) if edge else 0.0; c = a + (b - a) * (t0 + (t1 + e - t0) * v); h = sf.out(c, dr[i], 0.16); r[j, i] = np.linalg.norm(h - c) if h is not None else np.nan; C[j, i] = c
        r = np.where(np.isnan(r), np.nanmedian(r, 1)[:, None], r)
        for _ in range(4): r = (r + np.roll(r, 1, 1) + np.roll(r, -1, 1)) / 3 if full else np.concatenate([r[:, :1], (r[:, :-2] + r[:, 1:-1] + r[:, 2:]) / 3, r[:, -1:]], 1); r[1:-1] = (r[:-2] + r[1:-1] * 2 + r[2:]) / 4
        U_, V_ = np.meshgrid(np.arange(cu) / nu, vs); o = off + flare[0] * (1 - V_) ** 3 + flare[1] * V_ ** 3 + (pro(U_, V_) if pro else 0); rr = r + o; P = C + dr[None] * rr[..., None]
        if lip: P = np.concatenate([(C[:1] + dr[None] * (rr[:1] - lip * 2)[..., None]), P, (C[-1:] + dr[None] * (rr[-1:] - lip * 2)[..., None])]); vs = np.concatenate([[-0.02], vs, [1.02]])
        m = len(P) - 1; V, F, uv = K.grid(lambda u, v: np.zeros((len(u), 3)), nu, m, closed=full); V = P.reshape(-1, 3); vv = np.clip(vs, 0, 1); uv[..., 1] = vv[np.round(uv[..., 1] * m).astype(int)]; L = float(np.linalg.norm(b - a) * abs(t1 - t0)); wd = float(np.mean(rr) * abs(th[1] - th[0]))
        c = V[F].mean(1); fn = np.cross(V[F[:, 2]] - V[F[:, 0]], V[F[:, 3]] - V[F[:, 1]]); ax = nrm(b - a); q = c - a; q = q - ax * (q @ ax)[:, None]
        if (fn * q).sum() < 0: F, uv = F[:, ::-1], uv[:, ::-1]
        p = Part(name, V, F, uv, (wd, L), paint, tris=tris, cls=cls, **k); p.W = bind or {bone + sd: np.ones(len(V))}; p.mir = mir; s.P.append(p); return p
    def pauldron(s, sd, n=3, r=(0.105, 0.085, 0.10), up=0.012, out=0.012, tilt=0.42, phi=(0.95, 1.75), drop=0.030, paint=None, tris=300, name='pauld', shrink=0.06, open_=0.72, edge=None, mir=False, cls=3, lift=0.0, **k):
        """层叠肩甲：r 外、上、前三向半径；phi 顶片和末片的包角；n 片，往下一片压一片；edge(a) 下缘花边"""
        J = s.J; kx = 1 if sd == 'L' else -1; c0 = J['arm' + sd] + np.array([kx * out, up, 0.0]); e = nrm(J['fore' + sd] - J['arm' + sd]); out_ = []; yy = nrm(np.array([kx * math.sin(tilt), math.cos(tilt), 0])); xx = nrm(np.cross(yy, [0, 0, 1.0]) * 1.0); xx = xx if xx[0] * kx > 0 else -xx; zz = np.array([0, 0, 1.0])
        for i in range(n):
            f = i / max(1, n - 1); c = c0 + e * drop * i; q = 1 - shrink * i; a1 = open_ * math.pi if i else math.pi; ph0 = 0.0 if i == 0 else phi[0] * 0.72 + 0.12 * i; ph1 = phi[0] + (phi[1] - phi[0]) * f
            def fn(u, v, c=c, q=q, a1=a1, ph0=ph0, ph1=ph1, i=i): a = (u * 2 - 1) * a1; ed = np.array([edge(x) for x in a]) if edge else 0.0; ph = ph0 + (ph1 + ed - ph0) * v; g_ = 1 + lift * ss(0.8, 1.0, v); return c + xx * (r[0] * q * np.sin(ph) * np.cos(a) * g_)[:, None] + yy * (r[1] * q * np.cos(ph))[:, None] + zz * (r[2] * q * np.sin(ph) * np.sin(a) * g_)[:, None]
            nu, nv = 40, 12; V, F, uv = K.grid(fn, nu, nv); p = Part(f'{name}{i}', V, F, uv, (float(r[0] + r[2]) * a1 * 0.85, float(r[0] * (ph1 - ph0))), paint, tris=tris, cls=cls, **k); m = V[F].mean(1); fn_ = np.cross(V[F[:, 2]] - V[F[:, 0]], V[F[:, 3]] - V[F[:, 1]])
            if (fn_ * (m - c)).sum() < 0: p.F, p.uv = F[:, ::-1], uv[:, ::-1]
            W.thick(p, 0.004); w = 0.42 + 0.5 * f; p.W = {'clav' + sd: np.full(len(p.V), 1 - w), 'arm' + sd: np.full(len(p.V), w)}; p.mir = mir; p.attrs['lame'] = np.full(len(p.V), float(i)); out_.append(p)
        s.P += out_; return out_
    def pad(s, name, c, r, off=0.014, paint=None, tris=260, sq=(1, 1, 1), th=0.005, bone=None, cls=0, sm=8, surf=None, **k):
        """贴着身体的一块软垫、软甲：以 c 为中心、半径 r 的范围，sq 各方向伸缩"""
        c = np.asarray(c, float); sq = np.asarray(sq, float); p = W.shell(s.D, name, lambda V: r - np.linalg.norm((V - c) * sq, axis=1), off=off, sm=sm, sub=1, paint=paint, tris=tris, cls=cls, **k); q = (p.V - c) * sq; p.attrs['r'] = np.linalg.norm(q, axis=1) / r; W.thick(p, th); (p.rigid(bone) if bone else None); s.P.append(p); return p
    def plate(s, name, pts, o, z=(0, 0, 1), y=(0, 1, 0), bulge=0.010, th=0.004, surf=None, off=0.004, m=9, n=72, paint=None, tris=160, cls=3, bone=None, two=False, dome=2.0, bend=0.0, W_=None, curve=True, low=None, raw=False, **k):
        """任意外形的片：pts 为二维轮廓（米，绕中心一圈），中间鼓起 bulge；surf 给出时贴着表面走；two 正反两面；bend 绕 y 轴弯曲"""
        q = np.asarray(pts, float); q = K.resample(q, n, True); c = np.array([(q[:, 0].min() + q[:, 0].max()) / 2, (q[:, 1].min() + q[:, 1].max()) / 2]); rows = [c + (q - c) * (j / m) ** 0.85 for j in range(m + 1)]; R2 = np.concatenate(rows); rr = np.repeat((np.arange(m + 1) / m) ** 0.85, n); hz = bulge * (1 - rr ** dome); zz = nrm(np.asarray(z, float)); yy = np.asarray(y, float); yy = nrm(yy - zz * np.dot(yy, zz)); xx = np.cross(yy, zz); o = np.asarray(o, float)
        def lay(h): X_ = R2[:, 0]; b = -bend * X_ ** 2; return o + xx * X_[:, None] + yy * R2[:, 1:] + zz * (h + b)[:, None]
        V = lay(hz)
        if surf is not None:
            B = lay(np.zeros(len(R2))); hit = [surf.t.ray_cast(tuple(p + zz * 0.25), tuple(-zz), 0.5) for p in B]; d = np.array([np.dot(np.array(h[0]) - p, zz) if h[0] is not None else np.nan for h, p in zip(hit, B)]); d = np.where(np.isnan(d), np.nanmedian(d) if (~np.isnan(d)).any() else 0, d); V = V + zz * (d + off)[:, None]
        i, j = np.meshgrid(np.arange(n), np.arange(m)); i, j = i.ravel(), j.ravel(); i1 = (i + 1) % n; F = np.stack([j * n + i, (j + 1) * n + i, (j + 1) * n + i1, j * n + i1], 1); lo, hi = q.min(0), q.max(0); sz = hi - lo; T2 = (R2 - lo) / sz; uv = T2[F]; fnz = (np.cross(V[F[:, 2]] - V[F[:, 0]], V[F[:, 3]] - V[F[:, 1]]) @ zz).sum()
        if fnz < 0: F, uv = F[:, ::-1], uv[:, ::-1]
        if two: Vb = V - zz * (2 * hz + 2 * th * (rr < 0.999))[:, None]; V = V + zz * (th * 0)[..., None] if False else V; nn = len(V); F = np.concatenate([F, F[:, ::-1] + nn]); uv = np.concatenate([uv, uv[:, ::-1]]); V = np.concatenate([V, Vb]); rr = np.concatenate([rr, rr]); p = Part(name, V, F, uv, tuple(sz), paint, tris=tris, cls=cls, **k); p.attrs['r'] = rr; p.attrs['bk'] = np.repeat([0.0, 1.0], nn)
        else:
            V2 = lay(-np.full(len(R2), th))[-n:]; V2 = V2 + (V[-n:] - lay(hz)[-n:]); nn = len(V); V = np.concatenate([V, V2]); a = np.arange(n); e = nn - n; Fe = np.stack([e + a, nn + a, nn + (a + 1) % n, e + (a + 1) % n], 1); ue = np.stack([T2[-n:][a], T2[-n:][a], T2[-n:][(a + 1) % n], T2[-n:][(a + 1) % n]], 1)
            if fnz < 0: Fe, ue = Fe[:, ::-1], ue[:, ::-1]
            F = np.concatenate([F, Fe]); uv = np.concatenate([uv, ue]); p = Part(name, V, F, uv, tuple(sz), paint, tris=tris, cls=cls, **k); p.attrs['r'] = np.concatenate([rr, np.ones(n)])
        if raw: return p
        if low:  # low=(圈数, 边数)：近处低模，轮廓不走样；远处再减半
            q0, q1 = (s.plate(name, pts, o, z, y, bulge, th, surf, off, max(1, int(low[0] * f)), max(6, int(low[1] * f)), None, 9999, cls, None, two, dome, bend, None, curve, None, True) for f in (1.0, 0.55)); nt = len(q0.tri()[0]); p.tris = nt; p.lo = lambda t: (lambda q: (q.V, q.F, q.uv))(q0 if t > nt * 0.75 else q1)
        if bone: p.rigid(bone)
        elif W_: p.W = {b: np.full(len(p.V), float(w)) for b, w in W_.items()}
        else: s.D.bind(p)
        s.P.append(p); return p
    def edge(s, p, *pts2, r=0.0022, paint=None, name='rim', tris=120, close=True, **k):
        """给片的外沿加一圈圆棱"""
        n = 72; V = p.V[-n:] if 'bk' not in p.attrs else p.V[len(p.V) // 2 - n:len(p.V) // 2]; q = Part(name, *K.tube(V, r, 6, close=True), (0.02, K.length(V)), paint, tris=tris, cls=3, **k); q.W = {b: np.full(len(q.V), float(np.mean(w))) for b, w in p.W.items()}; s.P.append(q); return q

    # —— 头发 ——
    def hair(s, c0, c1, c2=None, fr=0.060, vol=0.012, coll=(), rough=0.36, cap=True, low=-0.05, peak=0.005, roots=0.5, **k):
        s.hr = W.Hair(s.D, list(coll), fr=fr, vol=vol, peak=peak); s.dec = s.f.roots(s.dec, s.hr, c0, c1, a=roots) if roots else s.dec; s.ph = lambda g: A.hair(g, c0, c1, c2, rough=rough, **k)
        if cap: s.P.append(s.hr.cap('cap', lambda g: (A.hair(g, c0, c1, rough=0.45, hi=0.0), None), off=0.005, low=low).rigid('head'))
        s.hb = None; s.lk = {}; s.rng = np.random.default_rng(7); return s.hr
    def crown(s, at=(math.pi, 1.15), th=(-math.pi, math.pi), lift=0.010, tris=900, nu=150, freq=34, groove=0.0020, name='crown_', start=None, **k):
        """满头的发面：从发际线拢到头顶 at 处"""
        p = s.hr.sweep(name, th, s.hr.C + s.hr.dirv(*at) * 0.12, s.ph, start=start, lift=lift, nu=nu, tris=tris, freq=freq, groove=groove, **k); s.P.append(p); return p
    def bang(s, t0, p0, t1, L, w=0.016, h=0.005, out=0.35, fwd=0.35, keep=0.010, lift=0.024, tag='cap', grav=0.16, drop=0.12, curl=0.0, taper=(0.35, 0.95, 1, 0.72, 0.03), tw=0.0, n=9, pull=None):
        """一缕刘海或鬓发：从头顶 (t0,p0) 压到额头 t1 处，再往下垂 L"""
        hr = s.hr; sg = 1 if t1 >= 0 else -1; a = hr.on(t0, p0, 0.010); b = hr.on(t0 * 0.4 + t1 * 0.6, (p0 + hr.line(t1) + drop) / 2 + 0.12, lift * 0.8); c = hr.on(t1, hr.line(t1) + drop, lift); d = nrm(np.array([math.sin(t1) * (0.5 + out), -1.0, max(0.0, math.cos(t1)) * fwd])); g = hr.grow(c, d, L, n, grav=grav, keep=keep, curl=curl, ph=s.rng.random() * 6, pull=pull); hr.add(np.concatenate([[a, b], g]), w, h, tag, up=lambda q: nrm(q - hr.C + np.array([0, 0.02, 0])), taper=taper, col=s.rng.random(), twist=tw); return s
    def strand(s, pts, L=0.0, w=0.016, h=0.0055, d=None, tag='cap', grav=0.10, keep=0.010, curl=0.0, cf=6, n=10, pull=None, taper=(0.45, 0.95, 1.0, 0.72, 0.03), outw=0.0, tw=0.0):
        """沿头皮走 pts=[(方位, 仰角, 离头皮)]，再顺势垂下 L 米"""
        hr = s.hr; Q = K.curve(np.array([hr.on(*p) for p in pts]))(np.linspace(0, 1, len(pts) * 2)); dd = nrm(Q[-1] - Q[-2]) if d is None else nrm(np.asarray(d, float)); Q = np.concatenate([Q, hr.grow(Q[-1], dd, L, n, grav=grav, keep=keep, curl=curl, cf=cf, ph=s.rng.random() * 6, pull=pull, outw=outw)[1:]]) if L else Q; hr.add(Q, w, h, tag, up=lambda q: nrm(q - hr.C + np.array([0, 0.02, 0])) if tag == 'cap' else nrm(q - hr.C), taper=taper, col=s.rng.random(), twist=tw); return s
    def parted(s, k, w=0.019, L=0.16, side=0.0):
        """中分（或偏分）的刘海：从头缝斜着扫过额角，贴着脸颊垂下"""
        a = lambda t: side + k * t
        s.strand([(a(0.02), 1.20, 0.010), (a(0.24), 0.98, 0.021), (a(0.54), 0.66, 0.027), (a(0.86), 0.34, 0.026), (a(1.04), 0.06, 0.020)], L, w, grav=0.13, d=(k * 0.10, -1, 0.10), keep=0.010)
        s.strand([(a(0.01), 1.12, 0.014), (a(0.17), 0.90, 0.026), (a(0.40), 0.62, 0.031), (a(0.62), 0.38, 0.030), (a(0.74), 0.20, 0.026)], L * 0.62, w * 0.82, grav=0.16, d=(k * 0.45, -1, 0.32), keep=0.013); s.strand([(a(0.01), 1.05, 0.016), (a(0.10), 0.82, 0.028), (a(0.25), 0.58, 0.033), (a(0.40), 0.40, 0.033)], L * 0.42, w * 0.40, h=0.003, grav=0.14, d=(k * 0.75, -1, 0.45), keep=0.013); return s
    def fringe(s, n=7, span=0.62, L=0.055, w=0.0165, top=1.10, sweep=0.0, jag=0.35, lift=0.026, h=0.0055, seedless=False):
        """齐刘海：一排发束盖住额头，发梢长短错开；sweep 整体往一边斜"""
        for i in range(n):
            t = (i + 0.5) / n * 2 - 1; r = s.rng.random(); e = t * span; l = L * (1 + jag * (r - 0.5) + 0.35 * abs(t)); s.strand([(e * 0.25 - sweep * 0.8, top, 0.010), (e * 0.62 - sweep * 0.3, 0.84, 0.020), (e * 0.90 + sweep * 0.1, 0.60, lift), (e * 1.02 + sweep * 0.4, s.hr.line(e) + 0.02, lift + 0.003 * (i % 2))], l, w * (0.9 + 0.25 * r), h, grav=0.20, d=(math.sin(e) * 0.55 + sweep * 0.7, -1, 0.10), keep=0.0105, n=7)
        return s
    def lock(s, sd, t0, L, w=0.016, h=0.0055, p0=0.42, front=0.24, wide=0.085, pull=0.16, keep=0.012, curl=0.05, cf=7, taper=(0.55, 1, 0.92, 0.62, 0.03), y=0.75):
        """垂在胸前的鬓发，跟着 lockL / lockR 摆"""
        hr, J = s.hr, s.J; k = 1 if sd == 'L' else -1; a = hr.on(k * t0, p0, 0.010); b = hr.on(k * (t0 + 0.12), 0.06, 0.015); g = hr.grow(b, np.array([k * 0.02, -1, 0.26]), L, 20, grav=0.08, keep=keep, curl=curl, cf=cf, ph=s.rng.random() * 6, pull=(np.array([k * wide, b[1] - y, J['chest'][2] + front]), pull)); hr.add(np.concatenate([[a], g]), w, h, 'lock' + sd, taper=taper, col=s.rng.random()); s.lk[sd] = 1; return s
    def tail(s, o, n=7, L=0.75, w=0.022, h=0.009, up=0.35, back=-0.9, spread=0.35, rad=0.018, tag='back', grav=0.12, keep=0.03, curl=0.05, taper=(0.55, 1, 1.0, 0.78, 0.03), rag=0.25, side=0.0, cf=6, seg=24):
        """马尾：从 o 处束起，先扬后垂"""
        for i in range(n): a = i / n * TAU; r = s.rng.random(); d = nrm(np.array([math.sin(a) * spread + side, up + 0.25 * math.cos(a) * spread, back])); q = np.asarray(o, float) + np.array([math.sin(a) * rad, math.cos(a) * rad, 0]); g = s.hr.grow(q, d, L * (1 - rag * r), seg, grav=grav, keep=keep + 0.012 * r, curl=curl, cf=cf + 2 * r, ph=r * 6); s.hr.add(g, w * (0.8 + 0.4 * r), h, tag, taper=taper, col=r)
        return s
    def braid(s, P, w=0.026, h=0.017, step=0.034, tag='cap', end=0.09, taper=0.45):
        """麻花辫：沿 P 左右交替的发股，末端散开一小撮"""
        hr = s.hr; L = K.length(P); n = max(4, int(L / step)); Q = K.curve(np.asarray(P, float))(np.linspace(0, 1, n * 4 + 1)); T = np.gradient(Q, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; N = np.array([nrm((q - hr.body.near(q)[0]) + np.array([0, 0, 0.004])) for q in Q])
        for _ in range(12): N = np.concatenate([N[:1], (N[:-2] + N[1:-1] * 2 + N[2:]) / 4, N[-1:]])
        N -= T * (N * T).sum(1)[:, None]; N /= np.linalg.norm(N, axis=1)[:, None]; X_ = np.cross(T, N)
        for i in range(n):
            k = 1 if i % 2 else -1; a = i * 4; f = 1 - (1 - taper) * (i / n) ** 1.3; j = [min(len(Q) - 1, a + e) for e in (-2 if i else 0, 0, 2, 4, 6)]; j = [max(0, q) for q in j]; off = [(0.05, -0.35), (0.42, 0.35), (0.50, 0.70), (0.10, 0.72), (-0.34, 0.10)]; c = [Q[q] + X_[q] * (k * w * f * b) + N[q] * (h * f * e) for q, (b, e) in zip(j, off)]
            up = N[min(len(Q) - 1, a + 2)]; hr.add(c, w * f * 0.74, h * f * 0.80, tag, up=up, taper=(0.55, 0.95, 1.0, 0.92, 0.45), n=6, col=(i * 0.37) % 1, k=7)
        for i in range(5): r = s.rng.random(); d = nrm(T[-1] + X_[-1] * (i - 2) * 0.16 + N[-1] * (r - 0.4) * 0.4); hr.add([Q[-1] - T[-1] * 0.01, Q[-1] + d * end * 0.5 + N[-1] * 0.006, Q[-1] + d * end * (0.8 + 0.4 * r)], w * taper * 0.55, h * taper * 0.6, tag, up=N[-1], taper=(0.7, 1, 0.8, 0.03), n=5, col=r)
        return Q
    def hairdone(s, hb=None, seg=0.05, extra=(), variants=9, name='hair', tags=None, back=None):
        """收尾：分骨骼权重。hb 为背后三节发骨的位置，extra 是也跟着后发走的大片头发，tags 为 {标签: 骨骼}"""
        hr, J, ey = s.hr, s.J, s.ey; H = hb if hb is not None else [np.array([0, J['neck'][1] + 0.03 - 0.19 * i, J['head'][2] - 0.115 - 0.012 * i]) for i in range(3)]; s.hb = H; lk = {q: [np.array([k * 0.085, ey - 0.06, J['head'][2] + 0.045]), np.array([k * 0.095, ey - 0.26, J['head'][2] + 0.085])] for q, k in SIDE if q in s.lk}; ax = [np.asarray(H[i + 1]) - H[i] for i in range(2)]; ax.append(ax[-1]); ln = [np.linalg.norm(a) for a in ax]
        def bones(p):
            n = len(p.V); bk = p.tag == 'back'; t = [((p.V - H[i]) @ nrm(ax[i])) for i in range(3)]; s0 = ss(-0.05, 0.05, t[0]) * bk; s1 = ss(-0.06, 0.06, t[1]) * bk * (s0 > 0.5); s2 = ss(-0.06, 0.06, t[2]) * bk * (s1 > 0.5); Wd = {'head': 1 - s0, 'hair': s0 * (1 - s1), 'hair2': s1 * (1 - s2), 'hair3': s2}
            for q in lk: m = p.tag == 'lock' + q; y = p.V[:, 1]; a0 = ss(lk[q][0][1] + 0.03, lk[q][0][1] - 0.05, y) * m; a1 = ss(lk[q][1][1] + 0.06, lk[q][1][1] - 0.06, y) * m; Wd['lock' + q] = a0 * (1 - a1); Wd['lock' + q + '2'] = a1; Wd['head'] = np.where(m, 1 - a0, Wd['head'])
            for tg, b in (tags or {}).items(): m = (p.tag == tg) * 1.0; Wd[b] = Wd.get(b, 0) + m; Wd['head'] = Wd['head'] * (1 - m)
            return {b: w for b, w in W.norm(Wd).items() if np.max(w) > 0}
        al = list(hr.cl)
        for nm, pf, sel in ((name, s.ph, [c for c in al if back is None or c['tag'] != 'back']), (name + 'b', back, [c for c in al if back is not None and c['tag'] == 'back'])):  # back：马尾另用一套颜色
            if sel: hr.cl = sel; s.P.append(hr.build(nm, pf, bones, seg=seg, variants=variants if back is None else 6))
        hr.cl = al
        for q in extra: q.tag = np.array(['back'] * len(q.V)); q.W = bones(q)
        if extra or any(c['tag'] == 'back' for c in hr.cl): s.rig.chain(['hair', 'hair2', 'hair3'], 'head', H)
        [s.rig.chain(['lock' + q, 'lock' + q + '2'], 'head', lk[q]) for q in lk]; return s

    # —— 兵器：在 y 轴朝上的坐标里做，装到手里后 y 轴变成骨骼的前向 ——
    def weapon(s, bone='wep', sd='R', off=(0, 0, 0)): s.wo = WO if sd == 'R' else OO; s.wb = bone; s.rig.weapon(bone, sd, s.wo, off); return s
    def held(s, p, bone=None):
        wo = s.wo; s.moved(p, lambda V: np.asarray(V)[:, [0, 2, 1]] * [1, -1, 1] + wo); p.rigid(bone or s.wb); s.P.append(p); return p
    def moved(s, p, f):
        """整体变换一个部件，连同它自带的低模"""
        p.V = f(np.asarray(p.V)); lo = p.lo
        if lo is not None: p.lo = (lambda t: (lambda q: (f(np.asarray(q[0])), q[1], q[2]))(lo(t))) if callable(lo) else (f(np.asarray(lo[0])), lo[1], lo[2])
        return p
    def w(s, name, mesh, size, paint, tris=120, cls=3, **k): return s.held(Part(name, *mesh, size, paint, tris=tris, cls=cls, **k))
    def slv(s): [s.rig.add('slv' + q, 'fore' + q, s.J['fore' + q] * 0.35 + s.J['hand' + q] * 0.65) for q in 'LR']; return s
    def skirtbones(s, y0, y1=0.06, r0=0.13, r1=0.36): s.rig.skirt(8, y0, y1, r0, r1); return s
    def done(s, y=0.12, **k): return dict(parts=s.P, rig=s.rig, meta=dict(y=round(float(s.J['headtop'][1] + y), 3)), **k)


# —— 常用画法 ——
def edged(base, w, c, c2='#e8b450', img=None, iw=0.08, lc='#f0c860', sides='uv', metal=0.9, h=0.0009, only=None):
    """在底色 base(g) 外面沿边镶一圈"""
    def f(g):
        base(g); W_, L = g.part.size; d = np.full(g.n, 9.0); d = np.minimum(d, np.minimum(g.mu, W_ - g.mu)) if 'u' in sides else d; d = np.minimum(d, np.minimum(g.mv, L - g.mv)) if 'v' in sides else d; d = np.minimum(d, L - g.mv) if 'e' in sides else d; d = np.minimum(d, g.mv) if 's' in sides else d; A.trim(g, d, w, c, c2, img, iw, along=g.mu + g.mv, metal=metal, lc=lc, h=h)
    return f
def pat_on(base, img, w, c, k=1.0, metal=0.0, rough=0.4, h=0.0004, mask=None):
    def f(g): base(g); m = g.tile(img, w) * k; g.mix(m * (mask(g) if mask else 1.0), c, rough=rough, metal=metal, h=h)
    return f
def lacquer(c, c2=None, rough=0.18):
    """漆面护甲：底色深浅、边缘磨损"""
    def f(g): n = g.n3(14, 3, 4); g.fill(c if c2 is None else g.ramp(g.v, c, c2), rough); g.mul(0.82 + 0.3 * n); g.rough += 0.16 * (g.n3(50, 5, 3) - 0.45); g.metal[:] = 0.25; g.wear = 0.9
    return f
def steel(c='#aab4c2', **k): return lambda g: A.metal(g, c, **k)
def goldp(c='#e6b04a', **k): return lambda g: A.gold(g, c, **k)
def seams(g, *lines, c='#e8d8b0'):
    """缝线：lines 为 (坐标轴, 位置米)"""
    for ax, at in lines: A.stitch(g, g.mu if ax == 'u' else g.mv, at, g.mv if ax == 'u' else g.mu, c)
def folds(g, k=1.0, sc=10.0, ax=(0.35, 1.0, 0.35), seed=0):
    """贴身布料的牵扯褶皱"""
    from raster import noise
    q = g.P * np.array(ax) * sc; w = noise(g.P, 7, seed + 3, 2)[:, None] * 0.6; n = noise(q + w, 1.0, seed, 3); r = 1 - np.abs(n * 2 - 1); r = r ** 2.2; g.h += 0.0032 * k * r; g.mul(0.90 + 0.16 * r); return r
