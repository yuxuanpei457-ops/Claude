"""渲染图标。用法：python make.py 输出目录 [--size 384] [--spp 48] [名字 …]；不写名字就全做，已经有的跳过。"""
import sys, os, time, traceback
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image
from lib import *
import paint
import skills
try: import items
except ImportError: items = None

a = sys.argv[1:]; out = a.pop(0); size, spp = 384, 48; names = []
while a:
    k = a.pop(0)
    if k == '--size': size = int(a.pop(0))
    elif k == '--spp': spp = int(a.pop(0))
    else: names.append(k)
S = dict(skills.A); S.update(items.A if items else {}); os.makedirs(out, exist_ok=True)
for k in names or [k for k in S if not os.path.exists(f'{out}/{k}.png')]:
    t = time.time()
    try:
        clear(); np.random.seed(1); random.seed(1); o = S[k]() or {}; F = shoot(f'{out}/{k}.exr', size, spp); os.remove(f'{out}/{k}.exr'); np.save(f'{out}/{k}.npy', F.astype(np.float16)); fin = o.pop('fin', {}); Image.fromarray(paint.finish(F, paint.backdrop(size, seed=sum(map(ord, k)), **o), size // 2, front=paint.streaks(size, SPARK), **fin)).save(f'{out}/{k}.png'); print(k, round(time.time() - t, 1), flush=True)
    except Exception: print('出错', k); traceback.print_exc()
