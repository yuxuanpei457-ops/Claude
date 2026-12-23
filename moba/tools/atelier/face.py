"""脸：保留 MakeHuman 自然的头型，只做温和的风格化。先把五官抹平得到一张平滑的“底子”，再按每个人的参数重排眼睑、鼻、嘴、下颌，
眼睑贴着眼球鼓起来，最后画上血色、眉眼和唇。坐标：x 向角色左侧，y 向上，z 朝前，以两眼连线中点为原点；
数值按“头关节到头顶 0.1715 米”的头来写，别的大小按比例缩放。"""
import math, numpy as np, skia
from scipy.interpolate import RBFInterpolator, PchipInterpolator
from scipy.ndimage import maximum_filter
from scipy.spatial import cKDTree
import body as B
from human import SIDE, ss, nrm

# 底模上的固定顶点：上唇、下唇、唇线（中间到左嘴角）；鼻子中线、鼻翼、鼻孔
LIP_U = [466, 7219, 7212, 7208, 7174, 10404]; LIP_L = [496, 7245, 7166, 7164, 10404]; LIP_M = [537, 7282, 7276, 7262, 11962, 7181, 7180, 10404]
NOSE_MID = [131, 164, 5054, 312, 343]; NOSE_SIDE = [7102, 7119, 11746, 6939]; NOSTRIL = [7150, 7141, 7149, 7157]
UNIT = 0.17145; SPAN = 0.30; RES = 2048; BODY = B.faces_of('body')[0]; _V0 = B.V0 * 0.1; RING = {}
smax = lambda a, b, k: 0.5 * (a + b + np.sqrt((a - b) ** 2 + k * k))
bump = lambda x, y, cx, cy, sx, sy: np.exp(-((x - cx) / sx) ** 2 - ((y - cy) / sy) ** 2)


def _rings(seed, n):
    vis = {seed}; cur = {seed}; out = [[seed]]
    for _ in range(n): m = np.isin(BODY, list(cur)).any(1); nx = set(BODY[m].reshape(-1).tolist()) - vis; vis |= nx; cur = nx; out.append(sorted(nx))
    return out
def _loop(ids):
    """把一圈顶点按相邻顺序排好"""
    S = set(ids); ad = {i: set() for i in ids}
    for q in BODY[np.isin(BODY, ids).sum(1) >= 2]:
        for a, b in zip(q, np.roll(q, -1)):
            if a in S and b in S and a != b: ad[a].add(int(b)); ad[b].add(int(a))
    o = [ids[0]]; pv = None
    while True:
        nx = [i for i in ad[o[-1]] if i != pv and i not in o]
        if not nx: return o
        pv = o[-1]; o.append(nx[0])
# 眼睛周围一圈圈的顶点，从眼眶底数起；第 12 圈是眼睑边缘
_fv = np.unique(BODY)
for _s, _k in SIDE: RING[_s] = _rings(int(_fv[np.argmin(np.linalg.norm(_V0[_fv] - _V0[11915] * [_k, 1, 1], axis=1))]), 23); RING[_s][12] = _loop(RING[_s][12])


def _visible(P, res=0.0009, tol=0.0045, n=340):
    """从正前方看得见的顶点（嘴里、鼻孔里的不算）"""
    F = BODY[(P[BODY, 2] > 0.0).all(1)]; T = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); zb = np.full((n, n), -1.0); w = np.array([(i, j, 6 - i - j) for i in range(7) for j in range(7 - i)]) / 6.0; q = np.einsum('kj,tjc->tkc', w, P[T]).reshape(-1, 3); at = lambda v: np.clip(np.round(v / res + n / 2).astype(int), 0, n - 1)
    np.maximum.at(zb, (at(q[:, 1]), at(q[:, 0])), q[:, 2]); return P[:, 2] > maximum_filter(zb, 3)[at(P[:, 1]), at(P[:, 0])] - tol


class Face:
    def __init__(self, H, w=0.0224, hu=0.0142, hl=0.0092, ex=0.0390, ey=-0.001, lift=0.0030, peak=-0.05, round_=2.35, nosew=0.84, nosez=0.85, nosey=0.004, mouthw=0.84, mouthy=0.0045, liph=0.88, smile=0.0030, jaw=0.94, chin=0.006, cheek=0.0020, recess=0.0045, brow=0.0, lid=0.0017, detail=0.12, eyez=0.0, slim=1.0, lipz=0.80):
        """w 半眼宽，hu/hl 上下眼睑离眼睛中线多高，lift 外眼角上扬，peak 眼睑最高处偏内（负）还是偏外，round_ 越大眼睛越方圆；nosew/mouthw 宽度倍数，nosez 鼻子高低，nosey/mouthy/chin 往上收多少；
        cheek 苹果肌，recess 眼窝深浅，brow 眉骨，detail 保留多少原来的细小起伏，slim 颧骨以下的脸宽，lipz 嘴唇厚薄"""
        self.H = H; V = H.V; J = H.J; hw = H.W[:, H.ix['head']]; self.u = u = float(np.linalg.norm(J['headtop'] - J['head'])) / UNIT; self.O = O = np.array([0, (J['eyeL'][1] + J['eyeR'][1]) / 2, J['head'][2]]); self.c = np.array([0, O[1] + ey * u]); P = (V - O) / u; used = np.isin(np.arange(len(V)), _fv); X, Y = np.abs(P[:, 0]), P[:, 1]
        self.w, self.ex, self.ey, self.hu, self.hl, self.lift = w, ex, ey, hu, hl, lift; pk = lambda t: 1 + peak * 4 * t * (1 - t * t)
        self.lidc = lidc = lambda t, up: ey + lift * t * (0.55 + 0.45 * np.abs(t)) + (hu if up else -hl) * np.clip(1 - np.abs(t) ** round_, 0, 1) ** 0.78 * (pk(t) if up else 1 + 0.22 * t)
        inn = np.array(sorted({i for s, _ in SIDE for q in RING[s][:12] for i in q})); isin = np.zeros(len(V), bool); isin[inn] = True; nose = (X < 0.0245 * ss(0.020, -0.030, Y) + 0.004) & (Y > -0.064) & (Y < 0.016); vis = _visible(P)
        ear = (X > 0.079) & (P[:, 2] < 0.035); front = used & ~isin & (hw > 0.6) & (P[:, 2] > 0.030) & ~ear & (Y > -0.128) & (Y < 0.115) & (vis | (nose & (P[:, 2] > 0.085)))
        # 1 底子：去掉眼、鼻、唇之后的大形
        eye = np.hypot((X - 0.036) / 0.030, Y / 0.024) < 1; lm = P[LIP_M[0], 1]; lips = np.hypot(X / 0.034, (Y - lm) / 0.018) < 1; g = np.nonzero(front & vis & ~eye & ~nose & ~lips & (P[:, 0] >= -1e-6))[0]; g = np.random.default_rng(1).permutation(g)[:900]; Q = P[g]; Q = np.concatenate([Q, Q * [-1, 1, 1]]); zn = lambda y: np.interp(y, [P[343, 1], P[132, 1]], [P[343, 2] - 0.0045, P[132, 2] - 0.003]); a_ = np.array([[0.0, y, zn(y)] for y in np.linspace(P[343, 1], P[132, 1], 5)])
        Zs = RBFInterpolator(np.concatenate([Q[:, :2], a_[:, :2]]), np.concatenate([Q[:, 2], a_[:, 2]]), kernel='thin_plate_spline', smoothing=2e-6); det = np.zeros(len(V)); det[front] = P[front, 2] - Zs(P[front, :2])
        # 2 正面重排
        S, D = [], []
        def pin(p, q):
            for k in ((1, -1) if abs(p[0]) > 1e-4 else (1,)): S.append([p[0] * k, p[1]]); D.append([q[0] * k, q[1]])
        tr = {}
        for s, k in SIDE:
            r = np.array(RING[s][12]); r = np.roll(r, -int(np.argmin(P[r, 0] * k))); q = P[r]; i1 = int(np.argmax(q[:, 0] * k)); n = len(r); t = np.zeros(n); up = np.zeros(n, bool); A_, B_ = np.arange(0, i1 + 1), np.arange(i1, n + 1) % n
            for arc in (A_, B_): L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q[arc][:, :2], axis=0), axis=1))]); v = L / L[-1] * 2 - 1; v = v if arc is A_ else -v; t[arc] = v * 0.55 + 0.45 * np.sin(v * math.pi / 2); up[arc] = q[arc][:, 1].mean() > (q[A_][:, 1].mean() + q[B_][:, 1].mean()) / 2
            tr[s] = (r, t, up); S += q[:, :2].tolist(); D += np.stack([k * (ex + w * t), np.where(up, lidc(t, True), lidc(t, False))], 1).tolist()
        for a in np.linspace(0, 2 * math.pi, 16, endpoint=False): p = [0.037 + 0.034 * math.cos(a), 0.036 * math.sin(a)]; pin(p, p)
        for i in LIP_U + LIP_L[:-1] + LIP_M[:-1]: p = P[i]; pin(p, [p[0] * mouthw, lm + mouthy + (p[1] - lm) * liph + smile * (abs(p[0]) / 0.0278) ** 2])
        for i in NOSE_MID: p = P[i]; pin(p, [0, p[1] + nosey * ss(-0.010, -0.040, p[1])])
        for i in NOSE_SIDE: p = P[i]; pin(p, [p[0] * nosew, p[1] + nosey * ss(-0.010, -0.040, p[1])])
        for a, b, m in ((0, 0.030, 0), (0, 0.060, 0), (0.03, 0.062, 0), (0.06, 0.055, 0), (0, 0.095, 0), (0.05, 0.09, 0), (0.080, 0.02, 0), (0.081, -0.02, 0), (0.077, -0.045, 0), (0.070, -0.070, .35), (0.058, -0.092, .7), (0.044, -0.110, .9), (0.026, -0.122, 1), (0.010, -0.129, 1), (0, -0.131, 1), (0, -0.112, .8), (0.02, -0.108, .8), (0.050, -0.060, .2), (0.045, -0.085, .45)): pin([a, b], [a * (1 - (1 - jaw) * ss(-0.035, -0.10, b) - (1 - slim) * ss(0.035, -0.030, b) * ss(0.02, 0.06, a) * (1 - 0.5 * ss(-0.06, -0.12, b))), b + chin * m])
        S, D = np.array(S), np.array(D); _, q = np.unique(S.round(5), axis=0, return_index=True); W2 = RBFInterpolator(S[q], D[q] - S[q], kernel='thin_plate_spline', smoothing=1e-8); N = P.copy(); fi = np.nonzero(front | isin)[0]; N[fi, :2] += W2(P[fi, :2])
        # 3 纵深：底子加上眼窝、苹果肌、眉骨，眼睑包着眼球，鼻唇的细节再叠回去
        base = lambda x, y: Zs(np.stack([x, y], 1)) - recess * bump(np.abs(x), y, ex, ey + 0.001, 0.023, 0.0165) + cheek * bump(np.abs(x), y, 0.044, -0.040, 0.021, 0.021) + brow * bump(np.abs(x), y, 0.030, 0.026, 0.024, 0.008)
        ze = float(base(np.array([ex]), np.array([ey]))[0]) + recess * 0.35 + eyez; bq = lambda x, y: ((np.abs(x) - ex) / 0.0310) ** 2 + ((y - ey) / 0.0270) ** 2; self.ball = ball = lambda x, y: ze + 0.0215 * (np.sqrt(np.clip(1 - bq(x, y), 1e-3, None)) - 1) - 0.030 * np.maximum(0, bq(x, y) - 0.95) - 0.16 * (np.abs(x) - ex)
        fx, fy, lx, ly = N[front, 0], N[front, 1], X[front], Y[front]; kn = ss(0.030, 0.018, lx - 0.004 * ss(-0.02, -0.05, ly)) * ss(-0.068, -0.060, ly) * ss(0.020, 0.004, ly) * ss(0.75, 1.15, np.hypot((lx - 0.0365) / 0.0205, (ly + 0.001) / 0.0165)); kl = np.clip(1.25 - np.hypot(lx / 0.036, (ly - lm) / 0.0195), 0, 0.4) / 0.4
        z = smax(base(fx, fy), ball(fx, fy) + lid, 0.0060) + det[front] * np.maximum.reduce([kn * nosez, kl * lipz, np.full(len(lx), detail), ss(0.062, 0.078, lx)]); wf = ss(0.079, 0.058, lx) * ss(0.112, 0.090, ly) * ss(-0.128, -0.116, ly); N[front, 2] = P[front, 2] + (z - P[front, 2]) * wf
        for s, k in SIDE: r, t, up = tr[s]; N[r, 0] = k * (ex + w * t); N[r, 1] = np.where(up, lidc(t, True), lidc(t, False)); N[r, 2] = ball(N[r, 0], N[r, 1]) + lid * 0.95
        from kit import smooth
        mk = np.zeros(len(V))
        for s, _ in SIDE:
            for i, a in zip(range(13, 23), (0.0, 0.25, 0.5, 0.8, 1, 1, 1, 0.9, 0.6, 0.3)): mk[RING[s][i]] = np.maximum(mk[RING[s][i]], a)
        near = np.nonzero(front & (np.hypot((np.abs(N[:, 0]) - ex) / 0.040, (N[:, 1] - ey) / 0.036) < 1))[0]; bf = BODY[np.isin(BODY, near).all(1)]; un, iv = np.unique(bf, return_inverse=True); q = smooth(N[un], iv.reshape(-1, 4), 10, 0.5); N[un] += (q - N[un]) * mk[un, None]
        # 4 耳朵、颅骨、脖子、嘴里跟着平滑地走
        nb = np.nonzero(front)[0]; mv = np.nonzero(used & ~front & ~isin & (hw > 0.02))[0]; ds, ii = cKDTree(P[nb]).query(P[mv], k=12); wt = 1 / (ds + 1e-4) ** 2; wt /= wt.sum(1)[:, None]; N[mv] = P[mv] + ((N - P)[nb][ii] * wt[..., None]).sum(1) * (ss(0.055, 0.0, ds[:, 0]) * ss(0.0, 0.4, hw[mv]))[:, None]
        for s, k in SIDE:
            r = RING[s][12]; q = set(RING[s][11]); to = {}
            for f in BODY[np.isin(BODY, r).any(1) & np.isin(BODY, RING[s][11]).any(1)]:
                for a, b in zip(f, np.roll(f, -1)):
                    if a in q and b in r: to[int(a)] = int(b)
                    if b in q and a in r: to[int(b)] = int(a)
            for a in q: b = to.get(int(a)) or min(r, key=lambda i: np.linalg.norm(P[i] - P[a])); N[a] = [N[b, 0], N[b, 1], float(ball(N[b:b + 1, 0], N[b:b + 1, 1])[0]) - 0.0012]
        V[:] = N * u + O; H.V = V; self.drop = isin & ~np.isin(np.arange(len(V)), RING['L'][11] + RING['R'][11]); self.lips = {'u': N[LIP_U], 'l': N[LIP_L], 'm': N[LIP_M]}; self.nose = dict(tip=N[5054], base=N[312], low=N[343], ala=N[7102], hole=N[NOSTRIL].mean(0), top=N[131])

    # —— 眨眼、挑眉：顶点跟着哪根骨头走多少 ——
    def lidw(self, V):
        """上眼皮：边缘为 1，到双眼皮褶子外渐渐为 0；左右各一列"""
        p = (np.asarray(V, float) - self.O) / self.u; out = []
        for s, k in SIDE: t = (p[:, 0] * k - self.ex) / self.w; e = np.clip(1 - np.abs(t) ** 2.35, 0, 1) ** 0.78; tc = np.clip(t, -1, 1); y1, y0 = self.lidc(tc, True), self.lidc(tc, False); out.append(e * ss(0.0125, 0.0008, p[:, 1] - y1) * (p[:, 1] > (y1 + y0) / 2) * (p[:, 0] * k > 0) * (p[:, 2] > 0.05))
        return np.stack(out, 1)
    def browc(self, t, b):
        """眉毛中线：t 从眉头 0 到眉尾 1"""
        return np.stack([b['browin'] + b['browl'] * t, self.ey + b['browy'] - b['brown'] * (1 - ss(0, 0.6, t)) + b['browa'] * np.sin(np.clip(t / 0.66, 0, 1) * math.pi / 2) ** 1.5 - (b['browa'] * 1.05 + 0.0006) * ss(0.60, 1.05, t)], 1)
    def browk(self, V):
        p = (np.asarray(V, float) - self.O) / self.u; out = []
        for s, k in SIDE: x = p[:, 0] * k; t = np.clip((x - self.pb['browin']) / self.pb['browl'], 0, 1); y = self.browc(t, self.pb)[:, 1]; out.append(np.exp(-((p[:, 1] - y) / 0.0085) ** 2) * ss(-0.002, 0.014, x) * ss(0.074, 0.056, x) * (p[:, 2] > 0.04))
        return np.stack(out, 1)

    def eyeballs(self, n=26, m=16, pad=0.0035):
        """眼球露出的一片，边缘藏在眼睑下面"""
        Vs, Fs = [], []
        for s, k in SIDE:
            b = len(Vs); ex, w = self.ex, self.w
            for i in range(n + 1): t = -1 + 2 * i / n; x = ex + (w + pad) * t; tt = np.clip((x - ex) / w, -1, 1); u, l = float(self.lidc(tt, True)) + pad, float(self.lidc(tt, False)) - pad; y = np.linspace(l, u, m + 1); Vs += np.stack([np.full(m + 1, k * x), y, self.ball(np.full(m + 1, x), y)], 1).tolist()
            for i in range(n):
                for j in range(m): a = b + i * (m + 1) + j; q = (a, a + m + 1, a + m + 2, a + 1); Fs.append(q if k > 0 else q[::-1])
        return np.array(Vs) * self.u + self.O, np.array(Fs)

    def lashes(self, up=0.0062, lo=0.0016, wing=1.0, seg=40, spikes=5):
        """睫毛：贴着上眼睑的一条渐宽深色带，外侧分出几缕尖；lo 下睫毛长度，0 不要"""
        Vs, Fs, U, G = [], [], [], []; ex, w = self.ex, self.w
        def strip(k, R, E, z0, z1, row, T=None):
            b = len(Vs); n = len(R); zr = self.ball(R[:, 0], R[:, 1])
            for i in range(n):
                for j in range(row): v = j / (row - 1); q = R[i] * (1 - v) + E[i] * v; Vs.append([k * q[0], q[1], zr[i] + z0 + (z1 - z0) * v ** 0.8 - 0.35 * max(0.0, q[0] - ex - w) * v]); U.append([i / (n - 1), v]); e = 0.0 if T is None else max(0.0, 1 - abs(T[i]) ** 2.35) ** 0.78; G.append([e, 0.0] if k > 0 else [0.0, e])
            for i in range(n - 1):
                for j in range(row - 1): a = b + i * row + j; q = (a, a + row, a + row + 1, a + 1); Fs.append(q if k > 0 else q[::-1])
        for s, k in SIDE:
            T = np.linspace(-0.96, 1.0, seg); u = (T + 1) / 2; R = np.stack([ex + w * T, self.lidc(T, True) - 0.0005], 1); z = 0.5 + 0.5 * np.cos((u - 1) * spikes * 2 * math.pi); L = up * (0.16 + 0.34 * ss(0.0, 0.45, u) + 0.50 * ss(0.45, 1.0, u) * (0.55 + 0.45 * z ** 1.5)) * (0.55 + 0.45 * wing); d = np.stack([-0.35 + 1.25 * ss(0.25, 1.0, u), 0.95 - 0.35 * u], 1); d /= np.linalg.norm(d, axis=1)[:, None]; strip(k, R, R + d * L[:, None], 0.0016, 0.0050, 4, T)
            if lo > 0: T = np.linspace(0.05, 0.98, seg // 2); u = (T - 0.05) / 0.93; R = np.stack([ex + w * T, self.lidc(T, False) + 0.0002], 1); L = lo * (0.45 + 0.55 * (0.5 + 0.5 * np.cos(u * 8 * math.pi))) * ss(0, 0.4, u) * ss(1.05, 0.8, u) + 0.0002; strip(k, R, R + np.stack([0.25 + 0.5 * u, np.full(len(u), -0.9)], 1) * L[:, None], 0.0014, 0.0026, 3)
        return np.array(Vs) * self.u + self.O, np.array(Fs), np.array(U), np.array(G)

    # —— 画：SPAN 米见方的正面投影 ——
    def loc(self, P): return (np.asarray(P, float) - self.O) / self.u  # 换成脸上的坐标：两眼连线中点为原点，按头的大小归一
    def uv(self, P): q = self.loc(P); return np.stack([q[:, 0] / SPAN + 0.5, (q[:, 1] + 0.02) / SPAN + 0.5], 1)
    def px(self, x, y): return ((x / SPAN + 0.5) * RES, (0.5 - (y + 0.02) / SPAN) * RES)
    def _curve(self, pts, close=False):
        p = [self.px(*q[:2]) for q in pts]; path = skia.Path(); path.moveTo(*p[0]); n = len(p)
        for i in range(n - 1 + (1 if close else 0)): a, b, c, d = p[(i - 1) % n if close or i > 0 else 0], p[i % n], p[(i + 1) % n], p[(i + 2) % n if close or i + 2 < n else n - 1]; path.cubicTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1])
        if close: path.close()
        return path
    def _taper(self, pts, wid, n=64):
        """沿曲线的一条变宽笔触，wid 为沿途的半宽（米）"""
        p = np.asarray(pts, float)[:, :2]; L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]); tt = np.linspace(0, 1, n); q = PchipInterpolator(L / L[-1], p)(tt); w = PchipInterpolator(np.linspace(0, 1, len(wid)), wid)(tt); d = np.gradient(q, axis=0); d /= np.linalg.norm(d, axis=1)[:, None] + 1e-9; m = np.stack([-d[:, 1], d[:, 0]], 1); return self._curve(np.concatenate([q + m * w[:, None], (q - m * w[:, None])[::-1]]), True)

    def paint(self, lip='#cc6a68', lipk=0.75, liner='#2b1a18', linerk=1.0, shade='#b06a58', shadek=0.30, tint=None, tintk=0.0, brow='#4a3228', browk=0.85, browy=0.0268, browa=0.0062, browt=0.0031, browin=0.0135, browl=0.0475, brown=0.0, blush='#ee7f6c', blushk=0.30, crease=0.55, freck=0.0, wing=1.0, mark=None, line='#7a3630', nose=1.0, low=0.5, red='#b86a50', redk=1.0, strands=54):
        """返回直通 alpha 的 RGBA：叠在肤色上的血色和五官。browy 眉高，browa 眉峰，brown 眉头压低，browt 粗细；tint 眼影；freck 雀斑；red 脸颊外侧和额角的暖影"""
        S = RES / SPAN; sf = skia.Surface(RES, RES); c = sf.getCanvas(); c.clear(skia.Color4f(0, 0, 0, 0)); ex, w = self.ex, self.w; no = self.nose; self.pb = dict(browy=browy, browa=browa, browin=browin, browl=browl, brown=brown)
        def P(col, a=1.0, blur=0.0): p = skia.Paint(AntiAlias=True, Color=skia.ColorSetA(skia.Color(*(int(col[i:i + 2], 16) for i in (1, 3, 5))), int(255 * min(1, max(0, a))))); (p.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, blur * S)) if blur else None); return p
        def oval(x, y, rx, ry, p, rot=0.0): q = self.px(x, y); c.save(); c.translate(*q); c.rotate(rot); c.drawOval(skia.Rect.MakeXYWH(-rx * S, -ry * S, 2 * rx * S, 2 * ry * S), p); c.restore()
        draw = lambda pts, wid, p, n=64: c.drawPath(self._taper(pts, wid, n), p); self.oval = oval; self.draw = draw; rng = np.random.default_rng(11); ty = no['tip'][1]
        # 血色：苹果肌、鼻梁、鼻头、下巴；颧骨外侧和额角暗一点，脸才是圆的
        for k in (1, -1): oval(k * 0.047, -0.036, 0.0170, 0.0095, P(blush, blushk, 0.0105), -k * 16); oval(k * 0.043, -0.031, 0.0080, 0.0045, P(blush, blushk * 0.45, 0.0060), -k * 14); oval(k * 0.066, -0.060, 0.010, 0.022, P(red, 0.16 * redk, 0.0110), k * 24); oval(k * 0.072, 0.028, 0.012, 0.022, P(red, 0.11 * redk, 0.0120))
        oval(0, ty + 0.022, 0.016, 0.006, P(blush, blushk * 0.35, 0.0070)); oval(0, ty, 0.0060, 0.0050, P(blush, blushk * 0.95, 0.0046)); oval(0, -0.112, 0.012, 0.006, P(blush, blushk * 0.35, 0.0070)); oval(0, 0.052, 0.040, 0.016, P('#ffe6c4', 0.10, 0.0140))
        for i in range(int(56 * min(1, freck * 1.4))): x = rng.normal(0, 0.030); y = ty + 0.014 + rng.normal(0, 0.0075); r = 0.00045 + 0.0004 * rng.random(); oval(x, y, r, r * 0.9, P('#a85c3a', freck * (0.35 + 0.5 * rng.random()), 0.00025))
        # 鼻子：两侧淡影、鼻孔、鼻底、鼻头一点亮
        ax, ay = abs(no['ala'][0]), no['ala'][1]; hx, hy = abs(no['hole'][0]), no['hole'][1]; by = no['base'][1]
        for k in (1, -1): draw([(k * 0.0125, 0.012), (k * 0.0098, -0.004), (k * 0.0090, -0.018), (k * ax * 0.74, ay + 0.006)], [0.0006, 0.0016, 0.0016, 0.0008], P('#a8644c', 0.14 * nose, 0.0032)); oval(k * hx * 0.92, hy + 0.0004, 0.0027, 0.0012, P('#4a221c', 0.60 * nose, 0.0008), -k * 14); draw([(k * ax * 0.86, ay + 0.0035), (k * ax * 1.00, ay - 0.0010), (k * ax * 0.86, ay - 0.0060)], [0.0002, 0.0005, 0.0002], P('#9a5442', 0.26 * nose, 0.0008))
        draw([(-0.0080, by - 0.0010), (0, by - 0.0034), (0.0080, by - 0.0010)], [0.0004, 0.0014, 0.0004], P('#a05a48', 0.28 * nose, 0.0020)); oval(0, ty + 0.0028, 0.0022, 0.0018, P('#fff2e2', 0.30, 0.0016)); draw([(0, 0.002), (0, ty + 0.014)], [0.0006, 0.0013], P('#fff2e2', 0.18, 0.0018))
        # 眼睛周围
        T = np.linspace(-1, 1, 25); u = (T + 1) / 2; oy = float(self.lidc(1.0, True))
        for s, k in SIDE:
            U = np.stack([k * (ex + w * T), self.lidc(T, True)], 1); L = np.stack([k * (ex + w * T), self.lidc(T, False)], 1); a = lambda q, dy: np.stack([q[:, 0], q[:, 1] + dy], 1); lidm = a(U, 0.0026 + 0.0008 * u); draw(lidm, [0.0010, 0.0024, 0.0030, 0.0034, 0.0014], P(shade, shadek, 0.0022))
            if tint: draw(np.concatenate([lidm[8:], [[k * (ex + w + 0.0065), oy + 0.0060]]]), [0.0004, 0.0022, 0.0034, 0.0036, 0.0006], P(tint, tintk, 0.0022)); draw(a(L, -0.0018)[14:], [0.0003, 0.0013, 0.0016], P(tint, tintk * 0.55, 0.0014))
            cr = a(U, 0.0056 - 0.0024 * np.abs(T + 0.08) ** 2.6 + 0.0004 * T); draw(np.concatenate([cr[2:], [[k * (ex + w + 0.0028), oy + 0.0022]]]), [0.0001, 0.0004, 0.00055, 0.0005, 0.0001], P(line, crease, 0.00035)); draw(a(cr, 0.0014)[2:], [0.0003, 0.0012, 0.0014, 0.0006], P(line, crease * 0.22, 0.0018))
            ln = np.concatenate([a(U, 0.0006), [(k * (ex + w + 0.0058 * wing), oy + 0.0036 * wing)]]) if wing > 0.05 else a(U, 0.0006); draw(ln, np.array([0.0004, 0.0010, 0.0013, 0.0016, 0.0017, 0.0002]) * linerk, P(liner, 0.96, 0.0002)); draw(ln, np.array([0.0006, 0.0018, 0.0022, 0.0024, 0.0022, 0.0004]) * linerk, P(liner, 0.32, 0.0010))
            draw(a(L, -0.0003), [0.00015, 0.0002, 0.0004, 0.0007, 0.0008], P(line, 0.35 + 0.45 * low, 0.0003)); draw(a(L, -0.0044)[3:-3], [0.0002, 0.0007, 0.0002], P(line, 0.13, 0.0010)); draw(a(L, -0.0021)[4:-4], [0.0004, 0.0009, 0.0004], P('#fff0e2', 0.22, 0.0009)); oval(k * (ex - w - 0.0006), float(self.lidc(-1.0, True)), 0.0016, 0.0013, P('#d27a70', 0.55, 0.0008))
            # 眉：先铺一层软的，再一根根画
            tt = np.linspace(0, 1, 15); bw = lambda t: browt * (0.70 + 0.40 * ss(0, 0.35, t)) * (1 - 0.93 * ss(0.42, 1.0, t) ** 1.2) * ss(-0.10, 0.10, t); pp = self.browc(tt, self.pb) * [k, 1]; draw(pp, bw(tt), P(brow, browk * 0.62, 0.0008)); draw(pp[2:], bw(tt[2:]) * 0.62, P(brow, browk * 0.55, 0.0004)); ts = np.linspace(0.0, 0.97, strands)
            for t, (x0, y0) in zip(ts, self.browc(ts, self.pb)): an = math.radians(74 - 64 * t ** 0.8) + rng.normal(0, 0.12); h = float(bw(t)); y0 -= h * 0.92; l = h * 2.2 + 0.0010; draw([(k * x0, y0), (k * (x0 + math.cos(an) * l * 0.5), y0 + math.sin(an) * l * 0.56), (k * (x0 + math.cos(an) * l), y0 + math.sin(an) * l * 0.82)], [0.00034, 0.00026, 0.00006], P(brow, browk * 0.55, 0.0001), 12)
        # 嘴唇：边缘柔和，唇线处深，下唇一点润泽
        m1 = lambda q: [(-a[0], a[1]) for a in q[::-1]] + [(a[0], a[1]) for a in q[1:]]; u, l, m = (m1(self.lips[q]) for q in 'ulm'); shape = self._curve(u + l[::-1][1:-1], True); dk = '#%02x%02x%02x' % tuple(int(int(lip[i:i + 2], 16) * q) for i, q in ((1, 0.66), (3, 0.50), (5, 0.52))); ly = l[len(l) // 2][1]; mx, my = m[-1]
        c.drawPath(shape, P(lip, lipk * 0.50, 0.0014)); c.drawPath(shape, P(lip, lipk * 0.72, 0.0006)); c.save(); c.clipPath(shape, True); draw([(q[0] * 0.92, q[1] + 0.0012) for q in m], [0.0004, 0.0014, 0.0018, 0.0014, 0.0004], P(dk, 0.34 * lipk, 0.0014)); oval(0, ly + 0.0042, 0.0072, 0.0014, P('#fff0e8', 0.42 * lipk, 0.0012)); c.restore()
        me = [(-abs(mx) - 0.0020, my + 0.0013)] + m + [(abs(mx) + 0.0020, my + 0.0013)]; draw(me, [0.0001, 0.0005, 0.00055, 0.0005, 0.0001], P('#6a2a28', 0.82, 0.0003)); [oval(k * (abs(mx) + 0.0014), my + 0.0008, 0.0013, 0.0010, P('#7a3a30', 0.36, 0.0010)) for k in (1, -1)]; draw([(-0.0085, ly - 0.0036), (0, ly - 0.0046), (0.0085, ly - 0.0036)], [0.0004, 0.0014, 0.0004], P('#a05a48', 0.26, 0.0020))
        if mark: mark(self, c, P)
        return np.array(sf.toarray(colorType=skia.kRGBA_8888_ColorType))

    def roots(self, dec, hr, col, col2, n=300, a=0.62, span=1.5, L=0.30, seed=4):
        """发际线：在额头皮肤上画一圈细短的发根，让头发和脸自然衔接"""
        S = RES / SPAN; sf = skia.Surface(RES, RES); c = sf.getCanvas(); c.clear(skia.Color4f(0, 0, 0, 0)); rng = np.random.default_rng(seed); H = lambda s, q: skia.ColorSetA(skia.Color(*(int(s[i:i + 2], 16) for i in (1, 3, 5))), int(255 * q)); blur = lambda q: skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, q * S); on = lambda t, p: (hr.on(t, p) - self.O) / self.u
        ln = [on(t, hr.line(t) + 0.02)[:2] for t in np.linspace(-span, span, 60)]; c.drawPath(self._taper(ln, [0.004, 0.0065, 0.0065, 0.0065, 0.004], 200), skia.Paint(AntiAlias=True, Color=H(col, a * 0.75), MaskFilter=blur(0.0032)))
        for i in range(n): t = rng.uniform(-span, span); e = hr.line(t); l = L * (0.25 + 0.75 * rng.random() ** 2.0) * 0.32; b_ = 0.10 * math.sin(t * 1.2); j_ = rng.normal(0, 0.012); c.drawPath(self._taper([on(t, e + 0.05)[:2], on(t + j_ + b_ * 0.4, e - l * 0.55)[:2], on(t + j_ * 2 + b_, e - l)[:2]], [0.0009, 0.0006, 0.0001], 12), skia.Paint(AntiAlias=True, Color=H(col if i % 3 else col2, a), MaskFilter=blur(0.00012)))
        r = np.array(sf.toarray(colorType=skia.kRGBA_8888_ColorType)).astype(np.float32) / 255; d = dec.astype(np.float32) / 255; ra, da = r[..., 3:], d[..., 3:]; o = ra + da * (1 - ra); rgb = (r[..., :3] * ra + d[..., :3] * da * (1 - ra)) / np.maximum(o, 1e-5); return np.clip(np.concatenate([rgb, o], -1) * 255 + 0.5, 0, 255).astype(np.uint8)

    def iris(self, col=('#3a1c10', '#9a5426', '#f0a850'), r=0.0121, white='#f4eeea', look=(0.0, 0.0), pupil=0.40, hi=1.0, dy=0.0018):
        """眼白、虹膜、瞳孔、高光。col：外圈、主色、下方透光的亮色"""
        S = RES / SPAN; sf = skia.Surface(RES, RES); c = sf.getCanvas(); H = lambda s: skia.Color(*(int(s[i:i + 2], 16) for i in (1, 3, 5))); A = lambda s, a: skia.ColorSetA(H(s), int(255 * a)); Pt = lambda col, a, b=0: skia.Paint(AntiAlias=True, Color=A(col, a), MaskFilter=skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, b) if b else None); c.clear(H(white)); T = np.linspace(-1, 1, 25); ey, ex, w = self.ey, self.ex, self.w
        for s, k in SIDE:
            U = np.stack([k * (ex + w * T), self.lidc(T, True)], 1); L = np.stack([k * (ex + w * T), self.lidc(T, False)], 1); x, y = self.px(k * (ex - 0.0004) + look[0], ey + dy + look[1]); R = r * S
            for q, a in ((-1.12, 0.45), (1.12, 0.35)): c.drawCircle(*self.px(k * (ex + w * q), float(self.lidc(np.clip(q, -1, 1), True))), 0.0070 * S, Pt('#c98078', a, 0.0040 * S))
            c.drawPath(self._taper(np.stack([L[:, 0], L[:, 1] - 0.0002], 1), [0.0008, 0.0011, 0.0008]), Pt('#d8a098', 0.55, 0.0009 * S)); c.drawCircle(x, y, R * 1.02, Pt(col[0], 1, R * 0.045)); p = skia.Paint(AntiAlias=True); p.setShader(skia.GradientShader.MakeLinear([(x, y - R), (x, y + R)], [H(col[0]), H(col[1]), H(col[2])], [0.10, 0.56, 1.0])); c.drawCircle(x, y, R * 0.93, p); rng = np.random.default_rng(3); c.save(); path = skia.Path(); path.addCircle(x, y, R * 0.95); c.clipPath(path, True)
            for i in range(72): a = i / 72 * 2 * math.pi + rng.normal(0, 0.03); r0, r1 = R * (0.42 + 0.10 * rng.random()), R * (0.74 + 0.16 * rng.random()); c.drawLine(x + math.cos(a) * r0, y + math.sin(a) * r0, x + math.cos(a) * r1, y + math.sin(a) * r1, skia.Paint(AntiAlias=True, Color=A(col[2] if i % 2 else col[0], 0.26), StrokeWidth=R * 0.030))
            c.drawOval(skia.Rect.MakeXYWH(x - R * 0.62, y + R * 0.22, R * 1.24, R * 0.62), Pt(col[2], 0.55, R * 0.16)); p = skia.Paint(AntiAlias=True); p.setShader(skia.GradientShader.MakeRadial((x, y), R * 0.97, [A(col[0], 0), A(col[0], 0), A(col[0], 0.92)], [0, 0.74, 1])); c.drawCircle(x, y, R * 0.97, p); c.restore(); c.drawCircle(x, y, R * pupil, Pt('#120a0c', 1, R * 0.05)); c.drawCircle(x, y, R * pupil * 1.25, Pt(col[0], 0.45, R * 0.10))
            c.drawPath(self._taper(np.stack([U[:, 0], U[:, 1] - 0.0016], 1), [0.0024, 0.0042, 0.0046, 0.0044, 0.0026]), Pt('#4a3440', 0.60, 0.0022 * S)); c.drawOval(skia.Rect.MakeXYWH(x - R * 0.60, y - R * 0.60, R * 0.46, R * 0.50), Pt('#ffffff', hi, R * 0.035)); c.drawCircle(x + R * 0.40, y + R * 0.42, R * 0.13, Pt('#ffffff', 0.80 * hi, R * 0.04)); c.drawOval(skia.Rect.MakeXYWH(x - R * 0.10, y - R * 0.72, R * 0.56, R * 0.16), Pt('#ffffff', 0.22 * hi, R * 0.07))
        return np.array(sf.toarray(colorType=skia.kRGBA_8888_ColorType))
