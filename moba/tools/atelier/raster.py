"""参数空间光栅化：给每个贴图像素找到所在三角形和重心坐标"""
import numpy as np, numba as nb


@nb.njit(cache=True)
def _fill(T, tid, bx, by, W, H, base):
    for t in range(T.shape[0]):
        x0, y0, x1, y1, x2, y2 = T[t]; d = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2)
        if abs(d) < 1e-12: continue
        a = max(0, int(np.floor(min(x0, x1, x2) - 0.5))); b = min(W - 1, int(np.ceil(max(x0, x1, x2) - 0.5))); c = max(0, int(np.floor(min(y0, y1, y2) - 0.5))); e = min(H - 1, int(np.ceil(max(y0, y1, y2) - 0.5)))
        for y in range(c, e + 1):
            for x in range(a, b + 1):
                px, py = x + 0.5, y + 0.5; u = ((y1 - y2) * (px - x2) + (x2 - x1) * (py - y2)) / d; v = ((y2 - y0) * (px - x2) + (x0 - x2) * (py - y2)) / d
                if u >= -1e-6 and v >= -1e-6 and u + v <= 1 + 1e-6: tid[y, x] = base + t; bx[y, x] = u; by[y, x] = v


def raster(uvpx, W, H, tid=None, bx=None, by=None, base=0):
    """uvpx：三角形×3×2，像素坐标（y 向下）"""
    if tid is None: tid = np.full((H, W), -1, np.int32); bx = np.zeros((H, W), np.float32); by = np.zeros((H, W), np.float32)
    _fill(uvpx.reshape(-1, 6).astype(np.float64), tid, bx, by, W, H, base); return tid, bx, by


@nb.njit(cache=True)
def _noise3(P, seed):
    n = P.shape[0]; o = np.empty(n, np.float32)
    for k in range(n):
        x, y, z = P[k]; xi, yi, zi = np.floor(x), np.floor(y), np.floor(z); fx, fy, fz = x - xi, y - yi, z - zi; ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10); uy = fy * fy * fy * (fy * (fy * 6 - 15) + 10); uz = fz * fz * fz * (fz * (fz * 6 - 15) + 10); r = 0.0
        for i in range(2):
            for j in range(2):
                for l in range(2):
                    h = (int(xi) + i) * 374761393 + (int(yi) + j) * 668265263 + (int(zi) + l) * 2147483647 + seed * 1274126177; h = (h ^ (h >> 13)) * 1274126177 & 0xffffffff; h = (h ^ (h >> 16)) & 0xffff; g = h / 65535.0
                    r += g * (ux if i else 1 - ux) * (uy if j else 1 - uy) * (uz if l else 1 - uz)
        o[k] = r
    return o


def noise(P, scale=1.0, seed=0, oct=1, gain=0.5):
    P = np.asarray(P, np.float64)
    if P.shape[1] == 2: P = np.concatenate([P, np.zeros((len(P), 1))], 1)
    s = np.zeros(len(P), np.float32); a = 1.0; t = 0.0
    for i in range(oct): s += a * _noise3(P * scale, seed + i * 17); t += a; a *= gain; scale *= 2.03
    return s / t


@nb.njit(cache=True)
def _cell(P, seed):
    n = P.shape[0]; o = np.empty((n, 3), np.float32)
    for k in range(n):
        x, y, z = P[k]; xi, yi, zi = np.floor(x), np.floor(y), np.floor(z); d1 = d2 = 9.0; idv = 0.0
        for i in range(-1, 2):
            for j in range(-1, 2):
                for l in range(-1, 2):
                    h = (int(xi) + i) * 374761393 + (int(yi) + j) * 668265263 + (int(zi) + l) * 2147483647 + seed * 1274126177; h = (h ^ (h >> 13)) * 1274126177 & 0xffffffff; h = h ^ (h >> 16); a = (h & 0x3ff) / 1023.0; b = ((h >> 10) & 0x3ff) / 1023.0; c = ((h >> 20) & 0x3ff) / 1023.0
                    dx, dy, dz = xi + i + a - x, yi + j + b - y, zi + l + c - z; d = np.sqrt(dx * dx + dy * dy + dz * dz)
                    if d < d1: d2 = d1; d1 = d; idv = a
                    elif d < d2: d2 = d
        o[k, 0] = d1; o[k, 1] = d2; o[k, 2] = idv
    return o


def cells(P, scale=1.0, seed=0):
    P = np.asarray(P, np.float64) * scale
    if P.shape[1] == 2: P = np.concatenate([P, np.zeros((len(P), 1))], 1)
    return _cell(P, seed)
