"""做一组静态件或小兵野怪：python makekit.py tower|props|beast [--quick] [--only=名字,名字] [--view=名字:远近:仰角:方位:高度,…] [--out=目录]"""
import sys, os, time, json, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, scene as S, bake


def run(kid, out='/tmp/at/out', quick=False, only=None, views=()):
    t = time.time(); S.reset(); S.studio((0.32, 0.33, 0.38)); mod = __import__(dict(tower='structures', beast='beasts').get(kid, 'stuff')); items = [i for i in mod.KITS[kid]() if not only or i.name in only]; parts = [p for i in items for p in i.P]; bones = {}; print('build %.0fs items %d parts %d' % (time.time() - t, len(items), len(parts))); os.makedirs(out, exist_ok=True)
    for i in items:
        for p in i.P:
            for b in p.W:
                bones.setdefault(b, [float(x) for x in i.o])
                if p.mir: a, _, c = b.partition('|'); bones.setdefault(a[:-1] + dict(L='R', R='L').get(a[-1], a[-1]) + '|' + c, [float(x) for x in i.o])
    S_ = 1024 if quick else 2048; tex, lows, A = bake.assemble(parts, S_, S_, lods=(1.0,) if quick else (1.0, 0.45), aodist=0.6, floor=12.0, samples=20 if quick else 40, cull=False)
    nt = {}
    for q in lows[0]: k = list(q.p.W)[0].split('|')[0]; nt[k] = nt.get(k, 0) + len(q.T) * q.p.sym[0] * (2 if q.p.mir else 1)
    print('unique tris', [sum(len(q.T) for q in L) for L in lows], 'placed', nt); sz, lods = bake.export(f'{out}/{kid}', lows, [dict(n=n, p=-1, t=o, b=[1, 0, 0, o[0], 0, 1, 0, o[1], 0, 0, 1, o[2]]) for n, o in bones.items()], tex, dict(kit=1, **({'rig': {i.name: dict(i.meta, bones=i.rig) for i in items}} if hasattr(items[0], 'rig') else {})), S_, kid); print(sz, [(a, b // 3) for a, b in lods]); bake.preview(lows[0], tex, S_); at = {i.name: i.o for i in items}
    for v in views:
        n, d, el, az, h = (v.split(':') + ['6', '0.35', '0.3', '1.5'])[:5] if v.count(':') < 4 else v.split(':'); o = at[n]; S.camera((o[0], float(h), o[2]), float(d), float(az), float(el), 26); S.shoot(f'{out}/{kid}_{n}.jpg', 760, 900, 24)
    print('total %.0fs' % (time.time() - t))


if __name__ == '__main__':
    a = [x for x in sys.argv[1:] if not x.startswith('--')]; g = lambda k: next((x[len(k) + 3:].split(',') for x in sys.argv if x.startswith(f'--{k}=')), []); run(a[0], quick='--quick' in sys.argv, only=g('only') or None, views=g('view'), **({'out': g('out')[0]} if g('out') else {}))
