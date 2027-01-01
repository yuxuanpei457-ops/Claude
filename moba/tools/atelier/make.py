"""做一个角色：python make.py 名字 [--quick] [--view=full,back,bust] [--out=目录]；--view= 留空就不出图"""
import sys, os, time, importlib, json, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, scene as S, bake
from paint import hx


def run(hid, out='/tmp/at/out', quick=False, views=('full', 'back', 'bust')):
    t = time.time(); S.reset(); S.studio((0.32, 0.33, 0.38)); mod = importlib.import_module('heroes.' + hid); r = mod.build(quick); parts, rig = r['parts'], r['rig']; print('build %.0fs parts %d' % (time.time() - t, len(parts))); os.makedirs(out, exist_ok=True)
    names = [b['n'] for b in rig.b]
    for p in parts:
        bad = [b for b in p.W if b not in names]
        if not p.W or bad: raise SystemExit(f'{p.name}: 权重缺失或骨头不存在 {bad}')
    S_ = 1024 if quick else 2048; tex, lows, A = bake.assemble(parts, S_, S_ // 2, lods=(1.0,) if quick else (1.0, r.get('lod', 0.45)))
    print('tris', [sum(len(q.T) * (2 if q.p.mir else 1) for q in L) for L in lows], sorted([(len(q.T), q.p.name) for q in lows[0]], reverse=True)[:14])
    sz, lods = bake.export(f'{out}/{hid}', lows, rig.json(), tex, {**r.get('meta', {}), 'eu': A['eu']}, S_, hid); print(sz, [(a, b // 3) for a, b in lods])
    if not views: return print('total %.0fs' % (time.time() - t))
    bake.preview(lows[0], tex, S_)
    H = rig.H; y = H.J['headtop'][1]; eye = H.J['eyeL'][1]; from PIL import Image; ims = []
    for v in views:
        if v == 'full': S.camera((0, y * 0.50, 0), 4.7, 0.35, 0.06, 26); wh = (620, 860)
        elif v == 'front': S.camera((0, y * 0.50, 0), 4.7, 0.0, 0.06, 26); wh = (620, 860)
        elif v == 'back': S.camera((0, y * 0.50, 0), 4.7, 3.5, 0.06, 26); wh = (620, 860)
        elif v == 'bust': S.camera((0, eye - 0.14, 0), 1.75, 0.35, 0.03, 26); wh = (700, 860)
        elif v == 'face': S.camera((0, eye - 0.03, 0), 0.95, 0.2, 0.0, 24); wh = (700, 860)
        elif v == 'side': S.camera((0, eye - 0.14, 0), 1.75, 1.6, 0.03, 26); wh = (700, 860)
        elif v == 'low': S.camera((0, 0.5, 0), 2.3, 0.35, 0.06, 26); wh = (700, 860)
        elif v == 'wep': S.camera((-3.0, 1.0, r.get('wz', 0.15)), 4.6, -1.35, 0.12, 26); wh = (1000, 860)
        elif v == 'off': S.camera((3.0, 1.0, r.get('wz', 0.15)), 4.6, 1.35, 0.12, 26); wh = (1000, 860)
        S.shoot(f'{out}/{hid}_{v}.jpg', *wh, 20); ims.append(Image.open(f'{out}/{hid}_{v}.jpg'))
    W = sum(i.width for i in ims); im = Image.new('RGB', (W, max(i.height for i in ims))); x = 0
    for i in ims: im.paste(i, (x, 0)); x += i.width
    im.save(f'{out}/{hid}.jpg', quality=88); Image.fromarray((np.concatenate([tex['col'], np.repeat(np.stack([tex['nx'], tex['ny'], tex['rough']], -1) * [.5, .5, 1] + [.5, .5, 0], 1, -1)], 1).clip(0, 1) * 255).astype(np.uint8)).save(f'{out}/{hid}_atlas.jpg', quality=85); print('total %.0fs' % (time.time() - t))


if __name__ == '__main__':
    opt = lambda k, d: next((x[len(k) + 3:] for x in sys.argv if x.startswith(f'--{k}=')), d); run(next(x for x in sys.argv[1:] if not x.startswith('--')), opt('out', '/tmp/at/out'), '--quick' in sys.argv, [v for v in opt('view', 'full,back,bust').split(',') if v])
