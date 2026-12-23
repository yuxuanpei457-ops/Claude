"""人体：读取公有领域（CC0）的 MakeHuman 底模和变形目标，捏出体型和五官，再按画风夸张比例。
坐标统一用游戏里的约定：y 向上，z 朝前，角色的左手在 +x，单位是米。"""
import json, os
import numpy as np

DATA = os.environ.get('ATELIER_DATA', '/tmp/forge')
_z = np.load(f'{DATA}/mh.npz'); _T = np.load(f'{DATA}/targets.npy', mmap_mode='r'); _J = json.load(open(f'{DATA}/mh.json'))
V0 = _z['V'].astype(np.float64); UV = _z['UV'].astype(np.float64); F = _z['F']; FM = _z['FM']; FU = _z['FU']; SW = _z['SW']; SI = _z['SI']
NAMES = [n.replace('data/targets/', '').replace('.target', '') for n in _J['names']]; IDX = {n: i for i, n in enumerate(NAMES)}
MATS = _J['mats']; JOINTS = _J['joints']


def tgt(name):
    return np.asarray(_T[IDX[name]], np.float64).reshape(-1, 3) * 1e-3


def _find(n):
    if n in IDX: return [n]
    if '/' in n:
        d, b = n.split('/', 1); c = [f'{d}/l-{b}', f'{d}/r-{b}']
        if all(x in IDX for x in c): return c
    raise KeyError(n)


def build(sex=0.0, muscle=0.5, weight=0.5, race='asian', age='young', height=0.0, ideal=1.0, cup=0.4, firm=0.7, face=None, old=0.0):
    """sex 0 女 1 男；muscle、weight 0..1。face：{目标名: 强度}。返回分米单位的顶点"""
    V = V0.copy(); face = face or {}
    ages = [(age, 1 - old)] + ([('old', old)] if old > 0 else [])
    def tri(x, lo, mid, hi):
        return ((lo, max(0, 1 - 2 * x)), (mid, 1 - abs(2 * x - 1)), (hi, max(0, 2 * x - 1)))
    for g, gw in (('female', 1 - sex), ('male', sex)):
        if gw <= 0: continue
        for a, aw in ages:
            V += tgt(f'macrodetails/{race}-{g}-{a}') * gw * aw
            for m, mw in tri(muscle, 'minmuscle', 'averagemuscle', 'maxmuscle'):
                for w, ww in tri(weight, 'minweight', 'averageweight', 'maxweight'):
                    k = gw * aw * mw * ww
                    if k <= 1e-6: continue
                    n = f'macrodetails/universal-{g}-{a}-{m}-{w}'
                    if n in IDX: V += tgt(n) * k
                    n = f'macrodetails/proportions/{g}-{a}-{m}-{w}-idealproportions'
                    if n in IDX: V += tgt(n) * k * ideal
                    if height:
                        n = f'macrodetails/height/{g}-{a}-{m}-{w}-' + ('maxheight' if height > 0 else 'minheight')
                        if n in IDX: V += tgt(n) * k * abs(height)
                    if g == 'female':
                        for c, cw in tri(cup, 'mincup', 'averagecup', 'maxcup'):
                            for f, fw in tri(firm, 'minfirmness', 'averagefirmness', 'maxfirmness'):
                                n = f'breast/{g}-{a}-{m}-{w}-{c}-{f}'
                                if n in IDX and cw * fw > 0: V += tgt(n) * k * cw * fw
    for n, k in face.items():
        for m in _find(n): V += tgt(m) * k
    return V


# —— 骨骼：把 MakeHuman 的 163 根骨头归并成游戏用的几十根 ——
_BN = [b[0] for b in _J['bones']]
HEADS = {b[0][:-6]: i for i, b in enumerate(_J['bones']) if b[0].endswith('____head')}


def joint(V, name):
    ix = JOINTS[name]; return V[np.array(ix)].mean(0)


def merge(name):
    """MakeHuman 骨头名 -> 游戏骨头名"""
    n = name; s = 'L' if n.endswith('.L') else 'R' if n.endswith('.R') else ''; b = n[:-2] if s else n
    if b.startswith(('spine05', 'pelvis')) or b == 'root': return 'hip'
    if b.startswith(('spine04', 'spine03')): return 'spine'
    if b.startswith(('spine02', 'spine01', 'breast')): return 'chest'
    if b.startswith('clavicle') or b.startswith('shoulder01'): return 'clav' + s
    if b.startswith('upperarm'): return 'arm' + s
    if b.startswith('lowerarm'): return 'fore' + s
    if b.startswith(('wrist', 'metacarpal')): return 'hand' + s
    if b.startswith('finger'):
        i, j = b[6:].split('-'); return ('thumb' if i == '1' else 'fing') + j + s if i == '1' else f'f{i}{j}{s}'
    if b.startswith('upperleg'): return 'leg' + s
    if b.startswith('lowerleg'): return 'shin' + s
    if b.startswith('foot'): return 'foot' + s
    if b.startswith('toe'): return 'toe' + s
    if b.startswith('neck'): return 'neck'
    return 'head'


def weights():
    """返回 (骨头名列表, N×B 权重矩阵)"""
    # 每个骨头对应 head/tail 两个条目，权重索引指向骨骼序号
    names = []
    for b in _J['bones']:
        n = b[0].rsplit('____', 1)[0]
        names.append(n)
    uniq = sorted(set(merge(n) for n in names)); ix = {n: i for i, n in enumerate(uniq)}; m = np.array([ix[merge(n)] for n in names])
    W = np.zeros((len(V0), len(uniq)), np.float64)
    for k in range(4): np.add.at(W, (np.arange(len(V0)), m[SI[:, k]]), SW[:, k])
    s = W.sum(1, keepdims=True); W = W / np.maximum(s, 1e-9); return uniq, W


GROUPS = {n: i for i, n in enumerate(MATS)}


def faces_of(*groups):
    ids = [GROUPS[g] for g in groups]; m = np.isin(FM, ids); return F[m], FU[m]
