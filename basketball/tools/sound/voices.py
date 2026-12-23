# The people in the stands. Real voices: single words from the Speech Commands data set (P. Warden, Google, CC BY 4.0, thousands of speakers) are taken apart
# with the WORLD vocoder and called out again, longer, higher and louder than they were spoken; hundreds of them from different seats make a crowd.
#   python voices.py analyse <folder with wow/ go/ no/ yes/ ...> <work folder>      -> takes.npz (about two minutes)
import sys, os, glob, hashlib
import numpy as np, scipy.signal as sg
from scipy.io import wavfile
from multiprocessing import Pool
FS16, STEP = 16000, 5.0

def load(p):
    r, x = wavfile.read(p); return x.astype(np.float64) / 32768
def good(p):   # quiet room, no clipping, a word of normal length: (score, start, end)
    x = load(p)
    if len(x) < 8000 or np.abs(x).max() > .985: return None
    e = np.sqrt(np.convolve(x * x, np.ones(320) / 320, 'same'))[::80] + 1e-7; pk = e.max(); fl = np.percentile(e, 12); snr = 20 * np.log10(pk / fl)
    on = np.where(e > pk * .07)[0]; a, b = on[0] * 80 - 320, on[-1] * 80 + 480
    return None if snr < 32 or pk < .02 or not .18 < (b - a) / FS16 < .85 else (snr, max(0, a), min(len(x), b))
def analyse(job):
    import pyworld as pw
    w, p = job; g = good(p)
    if not g: return None
    x = load(p)[g[1]:g[2]]; x = np.ascontiguousarray(x / np.sqrt(np.mean(x * x)) * .1)
    f, t = pw.dio(x, FS16, f0_floor=70, f0_ceil=480, frame_period=STEP); f = pw.stonemask(x, f, t, FS16); sp = pw.cheaptrick(x, f, t, FS16); ap = pw.d4c(x, f, t, FS16)
    v = np.where(f > 0)[0]
    if len(v) < 16: return None
    c = lambda m: pw.code_spectral_envelope(m, FS16, 40).astype(np.float32)
    return w, os.path.basename(p)[:8], f.astype(np.float32), c(sp), pw.code_aperiodicity(ap, FS16).astype(np.float32), (int(v[0]), int(v[-1])), np.log(np.mean(sp, 1) + 1e-12).astype(np.float32)

if __name__ == '__main__' and sys.argv[1] == 'analyse':
    src, work = sys.argv[2:4]; want = dict(wow=520, go=520, no=420, yes=620, three=420, five=300, seven=420, left=300); jobs = []; rng = np.random.default_rng(5)
    for w, n in want.items():
        seen = {}; fs = sorted(glob.glob(f'{src}/{w}/*.wav')); rng.shuffle(fs)
        for p in fs: seen.setdefault(os.path.basename(p)[:8], p)
        jobs += [(w, p) for p in list(seen.values())[:int(n * 1.9)]]
    with Pool(4) as po: R = [r for r in po.imap_unordered(analyse, jobs, 8) if r]
    out = {}; k = {}
    for w, who, f, sp, ap, v, en in R:
        i = k.get(w, 0)
        if i >= want[w]: continue
        k[w] = i + 1
        for n, a in dict(f=f, sp=sp, ap=ap, v=np.array(v), en=en).items(): out[f'{w}/{i}/{n}'] = a
        out[f'{w}/{i}/who'] = np.array(int(who, 16) if all(c in '0123456789abcdef' for c in who) else 0)
    np.savez(f'{work}/takes.npz', **out); print(k)
