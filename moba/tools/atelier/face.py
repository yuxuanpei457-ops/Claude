"""脸：用薄板样条把五官调到设定的画风，再画眉眼唇妆。所有坐标为正面投影 (x, y)。"""
import math, numpy as np, skia
from scipy.interpolate import RBFInterpolator, PchipInterpolator
import body as B
from human import SIDE, ss, nrm

SPAN = 0.30; RES = 2048
LIP_U = [466, 7219, 7212, 7208, 7174, 10404]
LIP_L = [496, 7245, 7166, 7164, 10404]
LIP_M = [537, 7282, 7276, 7262, 11962, 7181, 7180, 10404]


def _rows(g):
    """睫毛辅助面片：返回根部一排顶点（离眼球最近的一圈），按 x 排好"""
    f, _ = B.faces_of(g); u = np.unique(f); n = {'1': (12, 5), '2': (13, 5)}[g[-1]]
    adj = {i: set() for i in u}
    for q in f:
        for a, b in zip(q, np.roll(q, -1)): adj[a].add(b); adj[b].add(a)
    corner = [i for i in u if len(adj[i]) == 2]; edge = {i for i in u if len(adj[i]) <= 3}; out = []
    for c in corner:
        for s in adj[c]:
            if s not in edge: continue
            path = [c, s]
            while len(adj[path[-1]]) != 2:
                nx = [i for i in adj[path[-1]] if i in edge and i not in path[-2:]]
                nx = [i for i in nx if i not in path]
                if not nx: break
                path.append(nx[0])
            if len(path) == n[0]: out.append(path)
    return out


def lash_roots(V, side):
    s = side.lower(); r = {}
    c = V[np.unique(B.faces_of(f'helper-{s}-eye')[0])].mean(0)
    for k in '12':
        ps = _rows(f'helper-{s}-eyelashes-{k}'); d = [np.linalg.norm(V[p] - c, axis=1).mean() for p in ps]; p = ps[int(np.argmin(d))]; p = sorted(p, key=lambda i: abs(V[i, 0])); r[k] = p
    return r['2'], r['1']  # 上、下


class Face:
    def __init__(self, H, w=0.0202, hu=0.0112, hl=0.0056, ex=0.0362, ey=0.0, lift=0.0036, peak=0.05, nosew=0.74, nosey=0.10, noseh=0.0, mouthw=0.84, mouthy=0.10, lipu=1.05, lipl=1.05, smile=0.0026, jaw=0.90, chin=0.0, cheek=1.0, depth=0.0012, inner=0.0014):
        """w 半眼宽 hu/hl 上下眼睑离中线高 lift 外眼角上扬 nosew/mouthw 宽度倍数；单位按 1.78 米身高"""
        self.H = H; self.nd = nosey * 0.03; V = H.V; J = H.J; self.c = np.array([0, (J['eyeL'][1] + J['eyeR'][1]) / 2 + ey]); hw = H.W[:, H.ix['head']]
        lids = {s: lash_roots(V, s) for s, _ in SIDE}; src = []; dst = []; self.lid = {}
        def lid(t, up):  # t -1 内眼角 1 外眼角
            base = lift * t; e = np.clip(1 - np.abs(t) ** 2.2, 0, 1) ** 0.8; sk = 1 + peak * 4 * t * (1 - t * t)
            return base + (hu * e * sk + 0 if up else -hl * e * (1 + 0.35 * t))
        T = np.linspace(-1, 1, 41)
        for s, k in SIDE:
            up, lo = lids[s]
            for ids, isup in ((up, True), (lo, False)):
                p = V[ids]; L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p[:, :2], axis=0), axis=1))]); t = L / L[-1] * 2 - 1; t = np.sin(t * math.pi / 2) * 0.35 + t * 0.65
                q = np.stack([k * (ex + w * t), self.c[1] + lid(t, isup)], 1); src += p[:, :2].tolist(); dst += q.tolist()
            # 眼窝外圈保持不动，上方双眼皮位置跟着抬
            for a in np.linspace(0, 2 * math.pi, 14, endpoint=False):
                o = np.array([k * (ex + 0.002), self.c[1]]) + np.array([k * 0.040 * math.cos(a), 0.036 * math.sin(a)]);
                if abs(o[0]) > 0.004: src.append(o); dst.append(o)
        m0 = V[LIP_M][:, :2]; mc = V[537][:2]
        def mir(ids): p = V[ids][:, :2]; return p
        for ids, kind in ((LIP_U, 'u'), (LIP_L, 'l'), (LIP_M, 'm')):
            for i in ids:
                p = V[i][:2]; q = p.copy(); q[0] *= mouthw; dy = p[1] - mc[1]; q[1] = mc[1] + mouthy * 0.03 + dy * (lipu if kind == 'u' else lipl if kind == 'l' else 1) + smile * (abs(p[0]) / 0.028) ** 2
                for k in (1, -1):
                    if k == -1 and abs(p[0]) < 1e-4: continue
                    src.append([p[0] * k, p[1]]); dst.append([q[0] * k, q[1]])
        # 鼻翼、鼻底、鼻尖
        z = V[:, 2]; near = lambda x, y: int(np.argmin(np.where(z > J['head'][2] + 0.05, (V[:, 0] - x) ** 2 + (V[:, 1] - y) ** 2, 9)))
        ny = self.c[1]; scale = 1.0
        for x, dy in ((0.0200, -0.047), (0.0150, -0.040), (0.0165, -0.054), (0.008, -0.056), (0.010, -0.036), (0.0075, -0.020)):
            for k in (1, -1): src.append([k * x, ny + dy]); dst.append([k * x * nosew, ny + dy + nosey * 0.03 * ss(-0.015, -0.045, dy)])
        for dy in (-0.036, -0.046, -0.055): src.append([0, ny + dy]); dst.append([0, ny + dy + nosey * 0.03 * ss(-0.015, -0.045, dy)])
        for x, y in ((0, 0.03), (0, 0.055), (0.06, 0.05), (0.085, 0.0), (0.082, -0.04), (0.07, -0.075), (0.05, -0.105), (0.02, -0.125), (0, -0.13), (0.045, -0.055), (0.06, -0.08), (0.03, 0.06), (0, 0.01), (0, -0.118)):
            for k in (1, -1):
                src.append([k * x, ny + y]); dst.append([k * x, ny + y])
        src = np.array(src); dst = np.array(dst); _, ui = np.unique(src.round(5), axis=0, return_index=True); src, dst = src[ui], dst[ui]
        f = RBFInterpolator(src, dst - src, kernel='thin_plate_spline', smoothing=1e-7)
        self._warp = f; idx = np.nonzero((hw > 0.02) & (np.abs(V[:, 0]) < 0.10) & (V[:, 1] > ny - 0.14) & (V[:, 1] < ny + 0.075) & (V[:, 2] > J['head'][2] - 0.01))[0]
        P = V[idx, :2]; D = f(P); edge = ss(0.095, 0.075, np.abs(P[:, 0])) * ss(ny - 0.135, ny - 0.115, P[:, 1]) * ss(ny + 0.072, ny + 0.045, P[:, 1]) * ss(J['head'][2] - 0.01, J['head'][2] + 0.03, V[idx, 2]) * hw[idx]
        D *= edge[:, None]; zc = J['head'][2]; el = lambda x, y: np.sqrt(np.clip(1 - (x / 0.098) ** 2 - ((y - ny) / 0.16) ** 2, 0.04, 1)) * 0.118
        Q = P + D; V[idx, 2] += el(Q[:, 0], Q[:, 1]) - el(P[:, 0], P[:, 1]); V[idx, 0] = Q[:, 0]; V[idx, 1] = Q[:, 1]
        # 下颌和脸颊
        y1 = V[LIP_M[-1]][1] + 0.015; wj = ss(y1 + 0.03, y1 - 0.045, V[:, 1]) * hw * ss(zc - 0.06, zc + 0.02, V[:, 2]); V[:, 0] *= 1 + (jaw - 1) * wj; V[:, 1] += chin * ss(y1 - 0.02, y1 - 0.05, V[:, 1]) * hw * ss(zc - 0.02, zc + 0.03, V[:, 2])
        wc = np.exp(-((V[:, 1] - (ny - 0.035)) / 0.03) ** 2) * hw * ss(zc - 0.02, zc + 0.05, V[:, 2]); V[:, 0] *= 1 + (cheek - 1) * wc
        # 眼下、颧骨、额头抹平，去掉变形留下的折痕
        from kit import smooth
        near_ = np.nonzero((hw > 0.3) & (V[:, 2] > zc + 0.02) & (np.abs(V[:, 0]) < 0.095) & (V[:, 1] > ny - 0.085) & (V[:, 1] < ny + 0.075))[0]; bf = B.faces_of('body')[0]; bf = bf[np.isin(bf, near_).all(1)]; un, iv = np.unique(bf, return_inverse=True); L_ = np.concatenate([np.concatenate([V[lids[s][0]], V[lids[s][1]]]) for s, _ in SIDE]); from scipy.spatial import cKDTree
        P_ = V[un]; dl = cKDTree(L_[:, :2]).query(P_[:, :2])[0]; ax_ = np.abs(P_[:, 0]); mk = ss(0.0045, 0.012, dl) * ss(0.011, 0.020, ax_ + np.maximum(0, P_[:, 1] - ny + 0.012) * 0.9) * np.where(P_[:, 1] < ny - 0.045, ss(0.020, 0.034, ax_), 1); q_ = smooth(P_, iv.reshape(-1, 4), 46, 0.5); q_ = P_ + (q_ - P_) * mk[:, None]
        # 鼻翼两侧和鼻底：收窄鼻子挤出来的细褶抹掉，鼻孔填浅
        yn = P_[:, 1] - ny - self.nd; k2 = np.exp(-((ax_ - 0.0185) / 0.0085) ** 2 - ((yn + 0.043) / 0.016) ** 2) + np.exp(-(ax_ / 0.0125) ** 2 - ((yn + 0.0565) / 0.0065) ** 2); q3 = smooth(q_, iv.reshape(-1, 4), 9, 0.5); V[un] = q_ + (q3 - q_) * np.clip(k2 * 1.15, 0, 1)[:, None]
        for s, k in SIDE: self.lid[s] = (V[lids[s][0]].copy(), V[lids[s][1]].copy())
        self.lips = {'u': V[LIP_U].copy(), 'l': V[LIP_L].copy(), 'm': V[LIP_M].copy()}
        # 眼球：贴着眼睑内缘拟合一个浅椭球
        self.ball = {}
        for s, k in SIDE:
            R = np.concatenate([self.lid[s][0], self.lid[s][1]]); cx = k * (ex + 0.0008); cy = self.c[1] + 0.001; rx = w * 1.42; ry = rx * 0.95
            q = np.sqrt(np.clip(1 - ((R[:, 0] - cx) / rx) ** 2 - ((R[:, 1] - cy) / ry) ** 2, 0.02, 1)); A = np.stack([np.ones(len(R)), q], 1); sol = np.linalg.lstsq(A, R[:, 2], rcond=None)[0]; rz = float(np.clip(sol[1], 0.008, 0.03)); z0 = float(np.mean(R[:, 2] - rz * q)) - depth; self.ball[s] = (np.array([cx, cy, z0]), np.array([rx, ry, rz]))
        self.p = dict(w=w, hu=hu, hl=hl, ex=ex, lift=lift); self.lidf = lid; self.ex = ex; self.w = w; H.V = V

    def eyeballs(self, n=16, m=10, bulge=0.0030, pad=0.0016, depth=0.0010):
        """眼球露出的那一片：由上下眼睑围成，中间略鼓，边缘藏在眼睑下面"""
        Vs, Fs = [], []
        for s, k in SIDE:
            U, L = self.lid[s]; g = lambda P: (lambda q, o: PchipInterpolator(q[o], P[o]))((P[:, 0] * k - U[0, 0] * k) / ((U[-1, 0] - U[0, 0]) * k), np.argsort(P[:, 0] * k)); fu, fl = g(U), g(L); b = len(Vs)
            for i in range(n + 1):
                t = i / n; tt = 0.0 + t; u, l = fu(min(tt, 1.0)), fl(min(tt, 1.0)); mid = (u + l) / 2; ext = (t * 2 - 1); u = u + np.array([ext * k * pad * 0.8, pad * 1.1, 0]); l = l + np.array([ext * k * pad * 0.8, -pad * 1.1, 0])
                for j in range(m + 1):
                    v = j / m; q = l * (1 - v) + u * v; q = q.copy(); q[2] = q[2] - depth + bulge * (1 - (2 * v - 1) ** 2) * (1 - abs(ext) ** 2.5) - 0.0016 * abs(2 * v - 1) ** 6; Vs.append(q)
            for i in range(n):
                for j in range(m):
                    a0 = b + i * (m + 1) + j; q = (a0, a0 + m + 1, a0 + m + 2, a0 + 1); Fs.append(q if k > 0 else q[::-1])
        return np.array(Vs), Fs

    def lashes(self, up=0.0058, lo=0.0016, wing=1.0, seg=18, thick=0.0009):
        """睫毛：贴眼睑外缘的渐尖实体，外眼角拉长上挑"""
        Vs, Fs, U = [], [], []
        for s, k in SIDE:
            for ids, L, sg in ((0, up, 1), (1, lo, -1)):
                if L <= 0: continue
                p = self.lid[s][ids]; t = np.linspace(0, 1, len(p)); tt = np.linspace(0, 1, seg + 1); q = PchipInterpolator(t, p)(tt); b = len(Vs)
                for i, u in enumerate(tt):
                    ln = L * ((0.22 + 0.55 * ss(0.05, 0.6, u) + 0.55 * wing * ss(0.70, 1.0, u)) if sg > 0 else (0.3 + 0.7 * ss(0.3, 0.85, u)) * ss(1.03, 0.9, u)) * (1 + (0.10 if i % 2 else -0.10) * ss(0.2, 0.6, u))
                    out = nrm(np.array([k * (-0.10 + 1.25 * ss(0.30, 1, u)), sg * (0.62 - 0.12 * u), 0.95 - 0.55 * u])); r = q[i] + np.array([0, -sg * 0.0002, 0.0003])
                    Vs += [r + np.array([0, sg * thick, -0.0004]), r + np.array([0, -sg * thick * 0.35, 0.0004]), r + out * ln * 0.55 + np.array([0, -sg * thick * 0.1 + 0.0002, 0]), r + out * ln + np.array([0, 0.0010 * sg * (0.3 + u), 0])]; U += [[u, 0], [u, 0.2], [u, 0.6], [u, 1]]
                for i in range(seg):
                    a, c = b + i * 4, b + i * 4 + 4
                    for j in range(3): Fs.append((a + j, c + j, c + j + 1, a + j + 1))
        return np.array(Vs), Fs, np.array(U)

    # —— 画 ——
    def uv(self, P): return np.stack([(P[:, 0]) / SPAN + 0.5, (P[:, 1] - self.c[1] + 0.02) / SPAN + 0.5], 1)
    def px(self, x, y): return ((x / SPAN + 0.5) * RES, (0.5 - (y - self.c[1] + 0.02) / SPAN) * RES)

    def _curve(self, pts, close=False):
        p = [self.px(*q[:2]) for q in pts]; path = skia.Path(); path.moveTo(*p[0]); n = len(p)
        for i in range(n - 1 + (1 if close else 0)):
            a, b, c, d = p[(i - 1) % n if close or i > 0 else 0], p[i % n], p[(i + 1) % n], p[(i + 2) % n if close or i + 2 < n else n - 1]
            path.cubicTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1])
        if close: path.close()
        return path

    def _taper(self, pts, wid):
        """沿曲线画一条变宽的笔触，wid 为逐点半宽（米）"""
        p = np.asarray(pts, float)[:, :2]; t = np.linspace(0, 1, len(p)); tt = np.linspace(0, 1, 48); q = PchipInterpolator(t, p)(tt); w = PchipInterpolator(np.linspace(0, 1, len(wid)), wid)(tt); d = np.gradient(q, axis=0); d /= np.linalg.norm(d, axis=1)[:, None] + 1e-9; n = np.stack([-d[:, 1], d[:, 0]], 1); a = q + n * w[:, None]; b = q - n * w[:, None]; return self._curve(np.concatenate([a, b[::-1]]), True)

    def paint(self, skin='#f3cbb0', lip='#c4525a', shadow='#b0505a', liner='#2a1414', brow='#3a2620', blush='#e8746a', blushk=0.30, shadowk=0.55, linerk=1.0, browt=0.0026, browa=0.10, browy=0.0205, browl=1.0, browin=0.0115, lipk=0.85, crease=0.5, mark=None, male=False, wing=1.0, lowk=0.5, nose=1.0, hair=None):
        """返回 RGBA（直通 alpha）的 2048 贴图：叠在肤色上"""
        sf = skia.Surface(RES, RES); c = sf.getCanvas(); c.clear(skia.Color4f(0, 0, 0, 0)); S = RES / SPAN
        def P(col, a=1.0, blur=0.0, mode=None):
            k = skia.Color(*(int(col[i:i + 2], 16) for i in (1, 3, 5))); p = skia.Paint(AntiAlias=True, Color=skia.ColorSetA(k, int(255 * a)))
            if blur: p.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, blur * S))
            if mode: p.setBlendMode(mode)
            return p
        cy = self.c[1]; mc = self.lips['m'][0]
        # 腮红、鼻侧、眼窝、下唇阴影
        for k in (1, -1):
            x, y = self.px(k * 0.050, cy - 0.030); c.save(); c.translate(x, y); c.rotate(-k * 24); c.drawOval(skia.Rect.MakeXYWH(-0.021 * S, -0.010 * S, 0.042 * S, 0.020 * S), P(blush, blushk, 0.0085)); c.restore()
            c.drawPath(self._taper([(k * 0.0125, cy + 0.012), (k * 0.0090, cy - 0.006), (k * 0.0085, cy - 0.024), (k * 0.0125, cy - 0.040)], [0.0008, 0.0022, 0.0020, 0.0010]), P('#8a4a38', 0.20 * nose, 0.0030))
            c.drawPath(self._taper([(k * 0.072, cy - 0.020), (k * 0.060, cy - 0.055), (k * 0.040, cy - 0.080)], [0.002, 0.007, 0.002]), P('#9a5644', 0.24, 0.0080))
        c.drawPath(self._taper([(0, cy + 0.006), (0, cy - 0.030)], [0.0012, 0.0018]), P('#fff4e6', 0.26 * nose, 0.0016)); c.drawPath(self._taper([(-0.002, cy - 0.041 + self.nd), (0.002, cy - 0.041 + self.nd)], [0.0022, 0.0022]), P('#fff4e6', 0.36 * nose, 0.0016))
        c.drawPath(self._taper([(-0.009, cy - 0.0545 + self.nd), (0, cy - 0.0570 + self.nd), (0.009, cy - 0.0545 + self.nd)], [0.0006, 0.0016, 0.0006]), P('#7a3c30', 0.42 * nose, 0.0014))
        # 眼影、双眼皮、眼线、卧蚕
        for s, k in SIDE:
            U, L = self.lid[s]; up = U.copy(); out = U[-1]; inn = U[0]; w = self.w
            sh = [(q[0], q[1] + 0.0034) for q in U] + [(out[0] + k * 0.0085 * wing, out[1] + 0.0065)]; c.drawPath(self._taper(sh, [0.0012, 0.0032, 0.0046, 0.0052, 0.0016]), P(shadow, shadowk, 0.0026)); c.drawPath(self._taper(sh[4:], [0.0010, 0.0022, 0.0030, 0.0008]), P(shadow, shadowk * 0.9, 0.0012))
            cr = [(q[0], q[1] + 0.0052 - 0.0022 * abs(i / (len(U) - 1) * 2 - 1.1) ** 2) for i, q in enumerate(U)]; c.drawPath(self._taper(cr[1:], [0.0002, 0.0005, 0.0006, 0.0002]), P('#6a3028', crease, 0.0003))
            ln = [(q[0], q[1] + 0.0004) for q in U] + [(out[0] + k * 0.0052 * wing, out[1] + 0.0032 * wing + 0.0004)]; c.drawPath(self._taper(ln, [0.0005 * linerk, 0.0010 * linerk, 0.0013 * linerk, 0.0015 * linerk, 0.0002]), P(liner, 1.0, 0.0002)); c.drawPath(self._taper(ln, [0.0010 * linerk, 0.0018 * linerk, 0.0022 * linerk, 0.0020 * linerk, 0.0004]), P(liner, 0.45, 0.0010))
            c.drawPath(self._taper([(q[0], q[1] - 0.0004) for q in L], [0.0002, 0.0004, 0.0007, 0.0009]), P(liner, 0.55 * lowk + 0.2, 0.0003)); c.drawPath(self._taper([(q[0], q[1] - 0.0022) for q in L[4:]], [0.0008, 0.0015, 0.0018]), P(shadow, shadowk * lowk, 0.0014))
            c.drawPath(self._taper([(q[0], q[1] - 0.0030) for q in L[1:-1]], [0.0008, 0.0014, 0.0008]), P('#fff0e0', 0.24, 0.0010)); c.drawPath(self._taper([(q[0], q[1] - 0.0056) for q in L[1:-1]], [0.0004, 0.0010, 0.0004]), P('#8a4038', 0.16, 0.0012))
            # 眉毛：底色加一根根眉丝
            bx = lambda t: k * (browin + (0.0465 * browl) * t); byy = lambda t: cy + browy + browa * 0.05 * (t * 1.55 - 1.45 * max(0, t - 0.62) * 2.1) + 0.0012; bw = lambda t: browt * (0.62 + 0.75 * ss(0, 0.3, t)) * (1 - ss(0.45, 1.0, t) * 0.92)
            tt = np.linspace(0, 1, 9); c.drawPath(self._taper([(bx(t), byy(t)) for t in tt], [bw(t) for t in tt]), P(brow, 0.62 if not male else 0.74, 0.0007)); rng = np.random.default_rng(5)
            for t in np.linspace(0.01, 0.97, 46):
                a = math.radians(70 - 62 * t) + rng.normal(0, 0.10); h = bw(t); x0, y0 = bx(t), byy(t) - h * 0.95; ll = h * 2.3 + 0.0012; c.drawPath(self._taper([(x0, y0), (x0 + k * math.cos(a) * ll * 0.5, y0 + math.sin(a) * ll * 0.55), (x0 + k * math.cos(a) * ll, y0 + math.sin(a) * ll * 0.8)], [0.00042, 0.00034, 0.0001]), P(brow, 0.62, 0.0001))
        # 嘴唇
        lp = self.lips; m1 = lambda a: [(-q[0], q[1]) for q in a[::-1]] + [(q[0], q[1]) for q in a[1:]]
        u, l, m = m1(lp['u']), m1(lp['l']), m1(lp['m']); shape = self._curve(u + l[::-1][1:-1], True); c.drawPath(shape, P(lip, lipk * 0.55, 0.0012)); c.drawPath(shape, P(lip, lipk, 0.0004))
        dark = '#%02x%02x%02x' % tuple(int(int(lip[i:i + 2], 16) * 0.55) for i in (1, 3, 5)); c.save(); c.clipPath(shape, True); c.drawPath(self._taper([(q[0], q[1] + 0.0026) for q in m], [0.0010, 0.0030, 0.0034, 0.0030, 0.0010]), P(dark, 0.42 * lipk, 0.0016)); c.drawPath(self._taper([(-0.008, l[len(l) // 2][1] + 0.0046), (0.008, l[len(l) // 2][1] + 0.0046)], [0.0006, 0.0016, 0.0006]), P('#fff2ea', 0.40 * lipk, 0.0012)); c.restore()
        c.drawPath(self._taper(m, [0.0003, 0.0005, 0.0005, 0.0005, 0.0003]), P('#4a1a1c', 0.85, 0.0004)); lx, ly = l[len(l) // 2]; c.drawPath(self._taper([(-0.009, ly - 0.0035), (0, ly - 0.0045), (0.009, ly - 0.0035)], [0.0006, 0.0016, 0.0006]), P('#8a4038', 0.30, 0.0018))
        if mark: mark(self, c, P)
        a = np.array(sf.makeImageSnapshot().toarray(colorType=skia.kRGBA_8888_ColorType, alphaType=skia.kUnpremul_AlphaType) if False else sf.toarray(colorType=skia.kRGBA_8888_ColorType)); return a

    def roots(self, dec, hr, col, col2, n=300, a=0.62, span=1.5, L=0.30, seed=4):
        """发际线：在额头皮肤上画一圈细短的发根，让头发和脸自然衔接"""
        sf = skia.Surface(RES, RES); c = sf.getCanvas(); c.clear(skia.Color4f(0, 0, 0, 0)); S = RES / SPAN; rng = np.random.default_rng(seed); H = lambda s, q: skia.ColorSetA(skia.Color(*(int(s[i:i + 2], 16) for i in (1, 3, 5))), int(255 * q))
        tt = np.linspace(-span, span, 60); ln = [hr.on(t, hr.line(t) + 0.02)[:2] for t in tt]; c.drawPath(self._taper(ln, [0.004, 0.0065, 0.0065, 0.0065, 0.004]), skia.Paint(AntiAlias=True, Color=H(col, a * 0.75), MaskFilter=skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 0.0032 * S)))
        for i in range(n):
            t = rng.uniform(-span, span); e = hr.line(t); l = L * (0.25 + 0.75 * rng.random() ** 2.0) * 0.32; b_ = 0.10 * math.sin(t * 1.2); j_ = rng.normal(0, 0.012); q0 = hr.on(t, e + 0.05)[:2]; q1 = hr.on(t + j_ + b_ * 0.4, e - l * 0.55)[:2]; q2 = hr.on(t + j_ * 2 + b_, e - l)[:2]; c.drawPath(self._taper([q0, q1, q2], [0.0009, 0.0006, 0.0001]), skia.Paint(AntiAlias=True, Color=H(col if i % 3 else col2, a), MaskFilter=skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 0.00012 * S)))
        r = np.array(sf.toarray(colorType=skia.kRGBA_8888_ColorType)).astype(np.float32) / 255; d = dec.astype(np.float32) / 255; ra, da = r[..., 3:], d[..., 3:]; o = ra + da * (1 - ra); rgb = (r[..., :3] * ra + d[..., :3] * da * (1 - ra)) / np.maximum(o, 1e-5); return np.clip(np.concatenate([rgb, o], -1) * 255 + 0.5, 0, 255).astype(np.uint8)

    def iris(self, col=('#3a1c10', '#a8602c', '#f0b060'), r=0.0098, white='#f4eee8', look=(0.0, 0.0), pupil=0.42, glow=0.0, hi=1.0):
        """眼白、虹膜、瞳孔、高光。col：外圈、主色、下方亮色"""
        sf = skia.Surface(RES, RES); c = sf.getCanvas(); S = RES / SPAN; H = lambda s: skia.Color(*(int(s[i:i + 2], 16) for i in (1, 3, 5))); c.clear(H(white)); A = lambda s, a: skia.ColorSetA(H(s), int(255 * a))
        for s, k in SIDE:
            U, L = self.lid[s]; b = self.ball[s][0]; x, y = self.px(b[0] + look[0] - k * 0.0006, self.c[1] + (self.p['hu'] - self.p['hl']) * 0.36 + look[1]); R = r * S
            c.drawPath(self._taper([(q[0], q[1] - 0.001) for q in U], [0.0030, 0.0044, 0.0046, 0.0036]), skia.Paint(AntiAlias=True, Color=A('#6a5866', 0.75), MaskFilter=skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 0.0018 * S)))
            for q in (U[0],): qx, qy = self.px(q[0], q[1] - 0.0008); c.drawCircle(qx, qy, 0.0022 * S, skia.Paint(AntiAlias=True, Color=A('#d08078', 0.8), MaskFilter=skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 0.0009 * S)))
            c.drawCircle(x, y, R * 1.03, skia.Paint(AntiAlias=True, Color=A(col[0], 1), MaskFilter=skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, R * 0.035)))
            p = skia.Paint(AntiAlias=True); p.setShader(skia.GradientShader.MakeLinear([(x, y - R), (x, y + R)], [H(col[0]), H(col[1]), H(col[2])], [0.12, 0.60, 1.0])); c.drawCircle(x, y, R * 0.90, p); rng = np.random.default_rng(3)
            for i in range(64):
                a = i / 64 * 2 * math.pi + rng.normal(0, 0.03); r0, r1 = R * (0.46 + 0.1 * rng.random()), R * (0.76 + 0.12 * rng.random()); c.drawLine(x + math.cos(a) * r0, y + math.sin(a) * r0, x + math.cos(a) * r1, y + math.sin(a) * r1, skia.Paint(AntiAlias=True, Color=A(col[2] if i % 2 else col[0], 0.30), StrokeWidth=R * 0.035))
            p = skia.Paint(AntiAlias=True); p.setShader(skia.GradientShader.MakeRadial((x, y), R * 0.94, [A(col[0], 0), A(col[0], 0), A(col[0], 0.95)], [0, 0.70, 1])); c.drawCircle(x, y, R * 0.95, p)
            c.drawCircle(x, y, R * pupil, skia.Paint(AntiAlias=True, Color=A('#0c0608', 1), MaskFilter=skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, R * 0.04)))
            c.drawOval(skia.Rect.MakeXYWH(x - R, y - R * 1.02, R * 2, R * 0.95), skia.Paint(AntiAlias=True, Color=A('#0a0610', 0.45), MaskFilter=skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, R * 0.16)))
            c.drawOval(skia.Rect.MakeXYWH(x - R * 0.62, y - R * 0.62, R * 0.44, R * 0.52), skia.Paint(AntiAlias=True, Color=A('#ffffff', hi), MaskFilter=skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, R * 0.03))); c.drawCircle(x + R * 0.38, y + R * 0.44, R * 0.15, skia.Paint(AntiAlias=True, Color=A('#ffffff', 0.85 * hi), MaskFilter=skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, R * 0.04)))
        return np.array(sf.toarray(colorType=skia.kRGBA_8888_ColorType))
