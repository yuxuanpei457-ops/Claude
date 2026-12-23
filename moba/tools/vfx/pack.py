"""把画好的特效图拼成四张图集，每张拆成三张灰度图（覆盖、明暗、先后或噪声）存进 assets/vfx.js。
分开存是因为有损压缩会把颜色通道混在一起；进游戏后在显卡上再合成一张。
用法：python pack.py 中间文件目录 输出.js
"""
import sys, io, base64
import numpy as np
from PIL import Image

D, OUT = sys.argv[1], sys.argv[2]


def ss(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


# 动画：爆炸 16 格，火苗、尘团、水花、气旋各 12 格，8×8 排开
F = np.concatenate([np.load(f'{D}/{k}.npy') for k in ('boom', 'fire', 'puff', 'splash', 'swirl')]); n = 256; i = np.arange(n) + .5; e = np.minimum(i, n - i); m = ss(np.minimum.outer(e, e), 2, 12)[..., None]; fly = np.zeros((2048, 2048, 3), np.float32)
for k in range(64): fly[k // 8 * n:(k // 8 + 1) * n, k % 8 * n:(k % 8 + 1) * n] = F[k] * m
# 小图 8×8，每格 128
P = np.load(f'{D}/sprites.npy'); q = 128
puff = np.load(f'{D}/puff.npy'); s = puff[5].reshape(q, 2, q, 2, 3).mean((1, 3)); P[9, ..., 0] = s[..., 0]; P[9, ..., 1] = s[..., 2]  # 小烟团用流体算出来的
spr = np.zeros((1024, 1024, 3), np.float32)
for k in range(64): spr[k // 8 * q:(k // 8 + 1) * q, k % 8 * q:(k % 8 + 1) * q] = P[k]
# 地面图案：上面三排大图 512，最后一排是 16 张 256
Z = np.load(f'{D}/marks.npz'); mark = np.zeros((2048, 2048, 3), np.float32)
for k in range(12): mark[k // 4 * 512:(k // 4 + 1) * 512, k % 4 * 512:(k % 4 + 1) * 512] = np.nan_to_num(Z[str(k)])
for k in range(16): y, x = 1536 + k // 8 * 256, k % 8 * 256; mark[y:y + 256, x:x + 256] = np.nan_to_num(Z[str(k + 12)])
# 长条：烟带用尘团一朵朵叠出来
B = np.load(f'{D}/strips.npy'); r = np.random.default_rng(5); A = np.zeros((128, 1024 * 3)); L = np.zeros_like(A)
for j in range(64):
    f = puff[r.integers(4, 8)]; k = int(r.uniform(64, 150)); im = [np.asarray(Image.fromarray(f[..., c].astype(np.float32)).resize((k, k), Image.LANCZOS)).clip(0, 1) for c in (0, 2)]; x = int(j / 64 * 1024 + r.uniform(-10, 10)); y = int(r.normal(34, 16) - k / 2); al = im[0] * .9
    if r.random() < .5: im = [t[:, ::-1] for t in im]
    for o in (0, 1024, 2048):
        y0, y1 = max(0, y), min(128, y + k); x0, x1 = max(0, x + o), min(3072, x + o + k); a = im[0][::-1][y0 - y:y1 - y, x0 - x - o:x1 - x - o]; l = im[1][::-1][y0 - y:y1 - y, x0 - x - o:x1 - x - o]; A[y0:y1, x0:x1] = A[y0:y1, x0:x1] * (1 - a) + a; L[y0:y1, x0:x1] = L[y0:y1, x0:x1] * (1 - a) + l
v = (np.arange(128) + .5)[:, None] / 128; B[12, ..., 0] = (A[:, 1024:2048] * ss(v, 0, .06) * ss(1 - v, 0, .12)).clip(0, 1); B[12, ..., 1] = L[:, 1024:2048] * ss(v, 0, .06) * ss(1 - v, 0, .12)
band = np.zeros((2048, 1024, 3), np.float32)
for k in range(16):  # 上下各留 4 像素，缩小时不会串到隔壁
    t = np.stack([np.asarray(Image.fromarray(B[k][..., c].astype(np.float32)).resize((1024, 120), Image.BOX)) for c in range(3)], -1); band[k * 128:(k + 1) * 128] = np.concatenate([np.repeat(t[:1], 4, 0), t, np.repeat(t[-1:], 4, 0)])


def webp(a, q):
    b = io.BytesIO(); Image.fromarray((a.clip(0, 1) * 255 + .5).astype(np.uint8), 'L').convert('RGB').save(b, 'WEBP', quality=q, method=6); return base64.b64encode(b.getvalue()).decode()


def half(a): return a.reshape(a.shape[0] // 2, 2, a.shape[1] // 2, 2).mean((1, 3))


O = {'fly': [webp(fly[..., 0], 78), webp(fly[..., 1], 74), webp(fly[..., 2], 74)], 'spr': [webp(spr[..., 0], 84), webp(spr[..., 1], 80), webp(half(spr[..., 2]), 60)], 'mark': [webp(mark[..., 0], 64), webp(mark[..., 1], 58), webp(half(mark[..., 2]), 70)], 'band': [webp(band[..., 0], 68), webp(band[..., 1], 60), webp(half(band[..., 2]), 64)]}
js = 'M.VFX={' + ',\n'.join(k + ':[' + ',\n'.join("'" + t + "'" for t in v) + ']' for k, v in O.items()) + '};\n'; open(OUT, 'w').write(js); print({k: [len(t) // 1024 for t in v] for k, v in O.items()}, round(len(js) / 1e6, 2), 'MB')
