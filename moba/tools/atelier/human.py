"""角色素体：体型 + 画风比例 + 游戏骨架 + 手型。"""
import math, numpy as np
import body as B

SIDE = (('L', 1), ('R', -1))
PARENT = dict(root=None, hip='root', spine='hip', chest='spine', neck='chest', head='neck')
for s, _ in SIDE:
    PARENT.update({f'clav{s}': 'chest', f'arm{s}': f'clav{s}', f'fore{s}': f'arm{s}', f'hand{s}': f'fore{s}', f'leg{s}': 'hip', f'shin{s}': f'leg{s}', f'foot{s}': f'shin{s}', f'toe{s}': f'foot{s}', f'thumb1{s}': f'hand{s}', f'thumb2{s}': f'thumb1{s}', f'thumb3{s}': f'thumb2{s}'})
    for i in '2345':
        PARENT.update({f'f{i}1{s}': f'hand{s}', f'f{i}2{s}': f'f{i}1{s}', f'f{i}3{s}': f'f{i}2{s}'})
_SRC = dict(hip='spine05', spine='spine04', chest='spine02', neck='neck01', head='head')
for s, _ in SIDE:
    _SRC.update({f'clav{s}': f'clavicle.{s}', f'arm{s}': f'upperarm01.{s}', f'fore{s}': f'lowerarm01.{s}', f'hand{s}': f'wrist.{s}', f'leg{s}': f'upperleg01.{s}', f'shin{s}': f'lowerleg01.{s}', f'foot{s}': f'foot.{s}', f'toe{s}': f'toe2-1.{s}'})
    for k in '123': _SRC[f'thumb{k}{s}'] = f'finger1-{k}.{s}'
    for i in '2345':
        for k in '123': _SRC[f'f{i}{k}{s}'] = f'finger{i}-{k}.{s}'

nrm = lambda v: v / max(1e-9, float(np.linalg.norm(v)))
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def rot(axis, a):
    x, y, z = nrm(np.asarray(axis, float)); c, s = math.cos(a), math.sin(a); C = 1 - c
    return np.array([[c + x * x * C, x * y * C - z * s, x * z * C + y * s], [y * x * C + z * s, c + y * y * C, y * z * C - x * s], [z * x * C - y * s, z * y * C + x * s, c + z * z * C]])
def frame(y, zhint):
    y = nrm(y); z = nrm(zhint - y * np.dot(zhint, y)); x = np.cross(y, z); return np.stack([x, y, z], 1)


class Human:
    def __init__(self, sex=0, muscle=0.5, weight=0.45, face=None, height=1.78, head=1.16, legs=1.06, torso=1.0, arm=1.0, hand=1.08, foot=1.0, neck=0.86, waist=0.93, hips=1.0, shoulder=1.0, armr=1.0, legr=1.0, eye=1.32, nose=0.86, mouth=0.9, jaw=0.92, mix=0.45, brow=0.0, chest=1.0, neckr=None, cup=0.4, old=0.0, eyey=-0.004, eyex=1.0, tilt=0.0, abd=0.50, elbow=0.42, **kw):
        """head/hand/foot 等是相对写实比例的放大倍数"""
        kw_pose = (abd, elbow); A = B.build(sex, muscle, weight, 'asian', face=face, cup=cup, old=old, **kw); C = B.build(sex, muscle, weight, 'caucasian', face=face, cup=cup, old=old, **kw)
        V = (A * (1 - mix) + C * mix) * 0.1; self.names, self.W = B.weights(); self.ix = {n: i for i, n in enumerate(self.names)}; self.sex = sex
        J = {k: B.joint(V, v + '____head') for k, v in _SRC.items()}; J['root'] = np.zeros(3); J['headtop'] = np.array([0, V[np.unique(B.faces_of('body')[0])][:, 1].max(), J['head'][2]])
        J['eyeL'], J['eyeR'] = B.joint(V, 'eye.L____head'), B.joint(V, 'eye.R____head'); J['mouth'] = B.joint(V, 'oris05____head')
        self.V, self.J = V, J
        self._face(eye, nose, mouth, jaw, eyey, eyex, tilt)
        # 比例：每根骨头 (长度倍数, 粗细倍数)
        P = {n: (1.0, 1.0) for n in self.names}
        P['hip'] = (torso, hips); P['spine'] = (torso, waist); P['chest'] = (torso, chest); P['neck'] = (neck, neckr or 0.96); P['head'] = (head, head)
        for s, _ in SIDE:
            P[f'clav{s}'] = (shoulder, chest); P[f'arm{s}'] = (arm, armr); P[f'fore{s}'] = (arm, armr); P[f'leg{s}'] = (legs, legr); P[f'shin{s}'] = (legs, legr); P[f'foot{s}'] = (foot, foot); P[f'toe{s}'] = (foot, foot); P[f'hand{s}'] = (hand, hand)
            for n in self.names:
                if n.endswith(s) and (n.startswith('thumb') or (n[0] == 'f' and n[1].isdigit())): P[n] = (hand, hand)
        self._stretch(P); self._untwist()
        self.pose_arms(kw_pose[0], kw_pose[1])
        # 站到地面，缩放到指定身高
        k = height / (self.J['headtop'][1] - self.V[np.unique(B.faces_of('body')[0])][:, 1].min()); mn = self.V[np.unique(B.faces_of('body')[0])][:, 1].min()
        o = np.array([0, mn, 0]); self.V = (self.V - o) * k; self.J = {n: (p - o) * k for n, p in self.J.items()}; self.J['root'] = np.zeros(3); self.k = k; self._plain()
        self.frames()

    def _plain(self):
        """胸前两处细密的小凸起抹平，衣服贴上去才不会印出形状"""
        from scipy.sparse import coo_matrix
        F = B.faces_of('body')[0]; V = self.V; cy, cz = self.J['chest'][1:]; n = len(V); i, j = F.ravel(), np.roll(F, -1, 1).ravel(); A = coo_matrix((np.ones(len(i) * 2), (np.r_[i, j], np.r_[j, i])), shape=(n, n)).tocsr(); A.data[:] = 1; deg = np.maximum(np.asarray(A.sum(1)).ravel(), 1)
        el = np.linalg.norm(V[F] - V[np.roll(F, -1, 1)], axis=2).mean(1); c = V[F].mean(1)
        for _, k in SIDE:
            q = np.where((np.abs(c[:, 1] - cy) < 0.20) & (c[:, 0] * k > 0.03) & (c[:, 0] * k < 0.17) & (c[:, 2] > cz + 0.03))[0]; o = c[q[np.argsort(el[q])[:12]]].mean(0); w = ss(0.046, 0.022, np.linalg.norm(V - o, axis=1)) * (V[:, 2] > cz); u = np.where(w > 0)[0]; Au = A[u]; du = deg[u, None]
            for _ in range(400): V[u] += (Au @ V / du - V[u]) * w[u, None] * 0.8

    # —— 五官：眼睛放大、鼻子嘴巴收小、下颌收窄（平滑过渡，眼球和睫毛一起动）
    def _face(self, eye, nose, mouth, jaw, eyey, eyex, tilt):
        V, J = self.V, self.J; hw = self.W[:, self.ix['head']] + self.W[:, self.ix['neck']] * 0
        for s, k in SIDE:
            c = J[f'eye{s}'].copy(); d = V - c; r = np.sqrt((d[:, 0] / 1.15) ** 2 + (d[:, 1] / 1.0) ** 2 + (d[:, 2] / 2.2) ** 2); w = (1 - ss(0.016, 0.040, r)) * (V[:, 2] > c[2] - 0.03) * hw
            a = tilt * k; R = rot((0, 0, 1), a); q = d @ R.T; V += ((q * np.array([eye * eyex, eye, 1 + (eye - 1) * 0.75])) - d) * w[:, None]; V[:, 1] += eyey * w
        m = J['mouth']; d = V - m; w = (1 - ss(0.018, 0.045, np.sqrt((d[:, 0] / 1.2) ** 2 + d[:, 1] ** 2 + (d[:, 2] / 1.8) ** 2))) * hw * (V[:, 2] > m[2] - 0.03); V[:, 0] += d[:, 0] * (mouth - 1) * w; V[:, 1] += d[:, 1] * (mouth - 1) * 0.6 * w
        n = (J['eyeL'] + J['eyeR']) / 2 + np.array([0, -0.026, 0.035]); d = V - n; w = (1 - ss(0.010, 0.030, np.sqrt((d[:, 0] / 1.1) ** 2 + (d[:, 1] / 1.4) ** 2 + (d[:, 2] / 1.6) ** 2))) * hw; V[:, 0] += d[:, 0] * (nose - 1) * w; V[:, 2] += (np.minimum(d[:, 2], 0.02)) * (nose - 1) * 0.5 * w; V[:, 1] += d[:, 1] * (nose - 1) * 0.5 * w
        y0 = m[1] + 0.012; w = ss(y0 + 0.02, y0 - 0.045, V[:, 1]) * hw * ss(J['head'][2] - 0.05, J['head'][2] + 0.03, V[:, 2]); V[:, 0] *= 1 + (jaw - 1) * w

    def _stretch(self, P):
        V, J = self.V, self.J; D = {}
        kids = {}
        for c, p in PARENT.items(): kids.setdefault(p, []).append(c)
        main = dict(hip='spine', spine='chest', chest='neck', neck='head', head='headtop')
        for s, _ in SIDE:
            main.update({f'clav{s}': f'arm{s}', f'arm{s}': f'fore{s}', f'fore{s}': f'hand{s}', f'hand{s}': f'f31{s}', f'leg{s}': f'shin{s}', f'shin{s}': f'foot{s}', f'foot{s}': f'toe{s}', f'thumb1{s}': f'thumb2{s}', f'thumb2{s}': f'thumb3{s}'})
            for i in '2345': main.update({f'f{i}1{s}': f'f{i}2{s}', f'f{i}2{s}': f'f{i}3{s}'})
        N = {'root': J['root'].copy()}
        def mat(b):
            L, R = P.get(b, (1, 1)); c = main.get(b)
            if c is None:
                p = PARENT[b]; d = nrm(J[b] - J[p]) if p in J else np.array([0, 1., 0])
            else: d = nrm(J[c] - J[b])
            return np.eye(3) * R + (L - R) * np.outer(d, d)
        def go(b):
            for c in kids.get(b, []):
                N[c] = N[b] + (mat(b) if b != 'root' else np.eye(3)) @ (J[c] - J[b]); go(c)
        go('root'); O = np.zeros_like(V)
        for i, b in enumerate(self.names):
            w = self.W[:, i]; u = w > 0
            if u.any(): O[u] += ((V[u] - J[b]) @ mat(b).T + N[b]) * w[u, None]
        hm = mat('head'); self.V = O
        for k in ('headtop', 'eyeL', 'eyeR', 'mouth'): N[k] = N['head'] + hm @ (J[k] - J['head'])
        self.J = N

    def _untwist(self):
        """把手掌转到朝内（拇指朝前），扭转均匀分布在小臂上"""
        for s, k in SIDE:
            J = self.J; e, h = J[f'fore{s}'], J[f'hand{s}']; d = nrm(h - e); ux = nrm(np.cross(nrm(J[f'arm{s}'] - e), -d)); x = ux if ux[0] > 0 else -ux; z = nrm(np.cross(x, -d))  # 小臂的弯折轴为 x，-d 为 y
            t = J[f'f21{s}'] - J[f'f51{s}']; t = nrm(t - d * np.dot(t, d)); a = math.atan2(np.dot(np.cross(t, z), d), np.dot(t, z)); L = np.linalg.norm(h - e); V = self.V
            w = sum(self.W[:, i] for i, n in enumerate(self.names) if n == f'fore{s}' or n == f'hand{s}' or (n.endswith(s) and (n.startswith('thumb') or (n[0] == 'f' and n[1].isdigit())))); u = w > 1e-3
            f = np.clip((V[u] - e) @ d / L, 0, 1); f = f * f * (3 - 2 * f) * a; p = V[u] - e; ax = p @ d; r = p - ax[:, None] * d; q = np.cross(d, r); self.V[u] = V[u] * (1 - w[u, None]) + w[u, None] * (e + ax[:, None] * d + r * np.cos(f)[:, None] + q * np.sin(f)[:, None])
            R = rot(d, a)
            for n in list(J):
                if n.endswith(s) and (n.startswith('thumb') or (n[0] == 'f' and len(n) == 4 and n[1].isdigit())): J[n] = e + R @ (J[n] - e)

    def pose_arms(self, abd, elbow):
        """把上臂放低到和身体成 abd 弧度，肘部弯 elbow 弧度（绑定姿势，衣服照着这个姿势做）"""
        for s, k in SIDE:
            J = self.J; a, e, h = J[f'arm{s}'], J[f'fore{s}'], J[f'hand{s}']; du = nrm(e - a); want = nrm(np.array([k * math.sin(abd), -math.cos(abd), 0.06])); ax = np.cross(du, want); an = math.asin(min(1, np.linalg.norm(ax))); R1 = rot(ax, an) if an > 1e-5 else np.eye(3); df = R1 @ nrm(h - e); d1 = R1 @ du
            hinge = nrm(np.cross(d1, df)); cur = math.acos(np.clip(np.dot(d1, df), -1, 1)); R2 = rot(hinge, elbow - cur) @ R1; e2 = a + R1 @ (e - a); V = self.V; O = np.zeros_like(V); tot = np.zeros(len(V)); clav = rot((0, 0, 1), -k * 0.10 * 1.0)
            for i, n in enumerate(self.names):
                if not n.endswith(s) or n[:3] in ('leg', 'shi', 'foo', 'toe') and n[:4] != 'fore': continue
                w = self.W[:, i]; u = w > 0
                if not u.any(): continue
                if n.startswith('clav'): c = J[f'clav{s}']; O[u] += ((V[u] - c) @ clav.T + c) * w[u, None]
                elif n.startswith('arm'): O[u] += ((V[u] - a) @ R1.T + a) * w[u, None]
                else: O[u] += ((V[u] - e) @ R2.T + e2) * w[u, None]
                tot[u] += w[u]
            c = J[f'clav{s}']; a2 = clav @ (a - c) + c; sh = a2 - a
            for i, n in enumerate(self.names):
                if n.endswith(s) and not n.startswith('clav') and not (n[:3] in ('leg', 'shi', 'foo', 'toe') and n[:4] != 'fore'): O += sh * self.W[:, i][:, None]
            self.V = O + V * (1 - tot)[:, None]
            for n in list(J):
                if n == f'fore{s}': J[n] = e2 + sh
                elif n == f'arm{s}': J[n] = a2
                elif n == f'hand{s}' or (n.endswith(s) and (n.startswith('thumb') or (n[0] == 'f' and len(n) == 4 and n[1].isdigit()))): J[n] = e2 + R2 @ (J[n] - e) + sh

    def frames(self):
        """每根骨头在绑定姿势下的朝向矩阵；零旋转对应手臂、腿自然下垂"""
        J = self.J; I = np.eye(3); R = {b: I for b in ('root', 'hip', 'spine', 'chest', 'neck', 'head')}
        for s, k in SIDE:
            R[f'clav{s}'] = I; du = nrm(J[f'fore{s}'] - J[f'arm{s}']); df = nrm(J[f'hand{s}'] - J[f'fore{s}']); x = nrm(np.cross(du, df)); x = x if x[0] > 0 else -x
            R[f'arm{s}'] = np.stack([x, -du, np.cross(x, -du)], 1); R[f'fore{s}'] = np.stack([x, -df, np.cross(x, -df)], 1); dh = nrm(J[f'f31{s}'] - J[f'hand{s}']); R[f'hand{s}'] = frame(-dh, J[f'f21{s}'] - J[f'f51{s}'])
            for b, c in ((f'leg{s}', f'shin{s}'), (f'shin{s}', f'foot{s}')): R[b] = frame(J[b] - J[c], np.array([0, 0, 1.]))
            R[f'foot{s}'] = I; R[f'toe{s}'] = I
        self.R = R

    def curl(self, s, fist=1.0, thumb=1.0, spread=0.0, close=(1.15, 1.45, 0.95)):
        """握拳：fist 0 张开 1 握紧"""
        J = self.J; H = self.R[f'hand{s}']; k = 1 if s == 'L' else -1; ax = H[:, 2]; T = {}
        def chain(ns, axis, angs):
            M = np.eye(3); o = J[ns[0]].copy(); new = o.copy(); prev = None
            for n, a in zip(ns, angs):
                if prev is not None: new = new + M @ (J[n] - prev)
                M = M @ rot(axis, a) if prev is None else M @ rot(axis, a); T[n] = (M.copy(), J[n].copy(), new.copy()); prev = J[n].copy()
        for i in '2345':
            f = fist * (1 + (int(i) - 3) * 0.03); chain([f'f{i}{q}{s}' for q in '123'], ax, [-k * c * f + 0 for c in close])
        d = nrm(J[f'thumb2{s}'] - J[f'thumb1{s}']); pa = nrm(np.cross(d, -k * H[:, 0] * 0.75 - H[:, 2] * 0.15 - H[:, 1] * 0.5)); chain([f'thumb{q}{s}' for q in '123'], pa, [0.30 * thumb, 0.42 * thumb, 0.62 * thumb])
        O = self.V.copy(); w0 = np.zeros(len(O)); D = np.zeros_like(O)
        for n, (M, a, b) in T.items():
            w = self.W[:, self.ix[n]]; u = w > 0; D[u] += ((self.V[u] - a) @ M.T + b - self.V[u]) * w[u, None]
        self.V = O + D
        for n, (M, a, b) in T.items(): J[n] = b
        return self
