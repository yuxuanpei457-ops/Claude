# Builds the sounds of the stands out of takes.npz (voices.py): murmur, buzz, cheers, "oh", "aww", boos, applause and two chants.
#   python crowd.py <work folder> [names]      -> <work folder>/<name>.wav, 44.1 kHz stereo; run voices.py first
import sys, zlib
import numpy as np, scipy.signal as sg, pyworld as pw, soundfile as sf
from multiprocessing import Pool
FS16, FS, STEP, NF = 16000, 44100, .005, 1024
BF = np.arange(NF // 2 + 1) * FS16 / NF
WORK = sys.argv[1]; T = None

def takes():
    global T
    if T is None:
        z = np.load(f'{WORK}/takes.npz'); T = {}
        for k in z.files:
            w, i, n = k.split('/'); T.setdefault(w, {}).setdefault(int(i), {})[n] = z[k]
    return T
db = lambda x: 10 ** (x / 20)
def smooth(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def call(rng, take, segs, f0, amp, warp=1.05, shout=6., breath=.15):
    """one voice: segs = [(from, to, seconds)] in parts of the voiced stretch of the word (below 0 / above 1 = the sound before and after it), f0 and amp = curves over 0..1"""
    v0, v1 = take['v']; P = [];
    for a, b, s in segs:
        n = max(2, int(s / STEP)); p = np.linspace(a, b, n)
        if a == b: w = np.cumsum(rng.normal(0, 1, n)); w -= np.linspace(w[0], w[-1], n); p = p + w / (np.abs(w).max() + 1e-6) * .05   # a held vowel wanders a little
        P.append(p)
    P = np.concatenate(P); n = len(P); idx = np.clip(v0 + P * (v1 - v0), 0, len(take['f']) - 1.001); i0 = idx.astype(int); k = (idx - i0)[:, None]
    sp = pw.decode_spectral_envelope(np.ascontiguousarray((take['sp'][i0] * (1 - k) + take['sp'][i0 + 1] * k).astype(np.float64)), FS16, NF)
    ap = pw.decode_aperiodicity(np.ascontiguousarray(take['ap'][i0].astype(np.float64)), FS16, NF)
    src = np.clip(BF / warp, 0, FS16 / 2) / (FS16 / NF); j = np.minimum(src.astype(int), NF // 2 - 1); fr = src - j; sp = sp[:, j] * (1 - fr) + sp[:, j + 1] * fr
    H = -9 * (1 - smooth(BF, 120, 420)) + shout * smooth(BF, 500, 1500) - 4 * smooth(BF, 3800, 7500); sp = sp * db(H) ** 2
    e = np.sqrt(sp.mean(1)) + 1e-9; u = np.linspace(0, 1, n); g = amp(u) / e if amp else 1 / e.max(); sp = sp * (g ** 2 if amp else g * g)[..., None] if amp else sp * g * g
    voiced = (take['f'][i0] > 0) & (P > -.02) & (P < 1.04); jit = sg.lfilter([.12], [1, -.88], rng.normal(0, 1, n)) * .035 + rng.normal(0, .006, n); F = np.where(voiced, np.clip(f0(u) * (1 + jit), 75, 760), 0.)
    ap = np.clip(ap + breath * smooth(BF, 800, 4500), 1e-3, 1 - 1e-3); ap[~voiced] = 1 - 1e-3
    y = pw.synthesize(np.ascontiguousarray(F), np.ascontiguousarray(sp), np.ascontiguousarray(ap), FS16, STEP * 1000); return y

def pitch(rng, take, lo=1.7, hi=2.6):   # how high somebody calls: low voices go up by more than an octave, high ones by less
    b = float(np.median(take['f'][take['f'] > 0])); r = rng.uniform(lo, hi) * (1.12 if b < 150 else .84); return np.clip(b * r, 165, 640)
def tune(rng, take, f, spread):   # what many call out at the same time lies near one note, women and children an octave higher
    return f * (1 if np.median(take['f'][take['f'] > 0]) < 165 else 2) * 2 ** (rng.normal(0, spread) / 12)
def curve(*pts): x, y = zip(*pts); return lambda u: np.interp(u, x, y)

def one(job):
    """(kind, seed) -> a voice at 16 kHz with level 1"""
    kind, seed = job; rng = np.random.default_rng(seed); W = takes(); pick = lambda w: W[w][int(rng.integers(len(W[w])))]; r = rng.uniform
    fade = lambda a, d: curve((0, .05), (a, 1), (1 - d, r(.75, 1)), (1, .02))
    if kind == 'yeah': t = pick('yes'); p = pitch(rng, t); D = r(.45, 1.5); y = call(rng, t, [(0, .42, r(.09, .15)), (.46, .46, D)], curve((0, p * .82), (.15, p), (.6, p * r(.92, 1.04)), (1, p * r(.72, .9))), fade(.08, .35), r(1.02, 1.14), r(5, 10), r(.1, .35))
    elif kind == 'woo': t = pick('wow'); p = pitch(rng, t, 2., 3.); D = r(.5, 1.8); y = call(rng, t, [(0, .10, r(.05, .1)), (.12, .12, D)], curve((0, p * .7), (.2, p), (.75, p * r(.95, 1.12)), (1, p * r(.7, 1.))), fade(.10, .30), r(1., 1.12), r(3, 7), r(.05, .3))
    elif kind == 'waa': t = pick('wow'); p = pitch(rng, t); D = r(.4, 1.3); y = call(rng, t, [(0, .45, r(.10, .16)), (.48, .48, D)], curve((0, p * .8), (.2, p), (1, p * r(.7, .9))), fade(.10, .35), r(1.02, 1.14), r(5, 10), r(.1, .35))
    elif kind == 'oh': t = pick('go' if r() < .5 else 'no'); p = tune(rng, t, 262, 2.4); D = r(.5, 1.2); y = call(rng, t, [(.18, .40, .06), (.42, .42, D), (.42, .85, r(.1, .3))], curve((0, p * .84), (.18, p * 1.04), (.45, p), (1, p * r(.62, .8))), fade(.07, .45), r(1.02, 1.12), r(4, 9), r(.1, .3))
    elif kind == 'aww': t = pick('go' if r() < .4 else 'wow'); p = tune(rng, t, 220, 2.); D = r(.6, 1.1); y = call(rng, t, [(.35, .46, .06), (.46, .46, D), (.46, .8, .2)], curve((0, p), (.2, p * 1.03), (1, p * r(.60, .72))), curve((0, .05), (.12, 1), (.5, .8), (1, .02)), r(1., 1.08), r(1, 5), r(.1, .3))
    elif kind == 'boo': t = pick('go' if r() < .6 else 'no'); p = tune(rng, t, 147, 1.8); D = r(1.0, 2.2); y = call(rng, t, [(.80, .80, D)], curve((0, p * .95), (.2, p), (1, p * r(.8, .92))), curve((0, .02), (.15, 1), (.7, .9), (1, .02)), r(.94, 1.04), r(0, 4), r(.05, .2))
    elif kind == 'talk':   # somebody chatting: a few words in a row
        w = ['wow', 'go', 'no', 'yes', 'three', 'five', 'seven', 'left']; Y = []; b = None
        for _ in range(int(rng.integers(3, 8))):
            t = pick(w[int(rng.integers(8))]); m = float(np.median(t['f'][t['f'] > 0])); b = b or m; q = np.clip(b * r(.92, 1.16), 85, 330); L = (t['v'][1] - t['v'][0]) * STEP * r(.55, .85)
            Y += [call(rng, t, [(-.12, 1.12, L * 1.2)], curve((0, q * r(.95, 1.12)), (1, q * r(.8, 1.))), None, 1., 1.5, .05), np.zeros(int(FS16 * max(0, r(-.06, .12))))]
        y = np.concatenate(Y)
    elif kind in ('de', 'fense', 'lets', 'go'):   # chants, the same person on every syllable as far as the seed allows
        t3, t5, ty, ts, tg = (W[w][seed * 7919 % len(W[w])] for w in ('three', 'five', 'yes', 'seven', 'go')); b0 = float(np.median(ty['f'][ty['f'] > 0])); q = np.random.default_rng(seed * 31).normal(0, .75); p = (233 if b0 < 165 else 466) * 2 ** ((q + dict(de=3, fense=0, lets=0, go=3)[kind]) / 12); wp, sh = r(1.02, 1.10), r(5, 9); cv = curve((0, p * .95), (.2, p), (1, p * .97))
        if kind == 'de': y = call(rng, t3, [(.55, .72, .05), (.74, .74, r(.22, .30))], cv, curve((0, .1), (.10, 1), (.7, .9), (1, .03)), wp, sh, .15)
        elif kind == 'fense':
            f = call(rng, t5, [(-.22, -.03, .07)], cv, curve((0, .2), (.5, .30), (1, .25)), 1., 2, .2); e = call(rng, ty, [(.38, .46, .04), (.47, .47, r(.15, .21))], cv, curve((0, .3), (.15, 1), (1, .8)), wp, sh, .15)
            n = call(rng, ts, [(.86, .95, .07)], cv, curve((0, .7), (1, .35)), 1., 2, .1); s = call(rng, ty, [(1.12, 1.45, .13)], cv, curve((0, .3), (.3, .42), (1, .02)), 1., 3, .2); y = np.concatenate([f, e, n, s])
        elif kind == 'lets': e = call(rng, W['left'][seed * 7919 % len(W['left'])], [(0, .45, .08), (.5, .5, .10)], cv, curve((0, .5), (.4, 1), (1, .7)), wp, sh, .15); s = call(rng, ty, [(1.12, 1.4, .09)], cv, curve((0, .3), (.4, .4), (1, .05)), 1., 3, .2); y = np.concatenate([e, np.zeros(400), s])
        else: y = call(rng, tg, [(-.10, .10, .04), (.10, .42, .06), (.44, .44, r(.20, .30)), (.44, .85, .10)], cv, curve((0, .2), (.15, 1), (.7, .9), (1, .03)), wp, sh, .15)
    return y / (np.sqrt(np.mean(y * y)) + 1e-9) * .1

def ir(seed, rt=(2.7, 2.5, 2.2, 2.0, 1.6, 1.1, .6), sec=2.4, direct=.0):   # a full arena: long and dark; people swallow the high notes
    rng = np.random.default_rng(seed); n = int(sec * FS); t = np.arange(n) / FS; o = np.zeros((n, 2)); f = [125, 250, 500, 1000, 2000, 4000, 8000]
    for i, (c, r) in enumerate(zip(f, rt)):
        b = sg.butter(2, [c / 1.42, min(c * 1.42, FS / 2 * .98)], 'band', fs=FS, output='sos')
        for ch in range(2): o[:, ch] += sg.sosfilt(b, rng.normal(0, 1, n)) * np.exp(-6.91 * t / r) * smooth(t, 0, .03)
    o /= np.sqrt((o ** 2).sum(0)); 
    for d in rng.uniform(.004, .075, 14): k = int(d * FS); o[k] += rng.uniform(.03, .10, 2) * rng.choice([-1, 1])
    o[0] += direct; return o

SECT = 6
def stands(L, sec, loop=False, wet=.9, dry=.8, seed=1):
    """L = [(start in s, voice 16 kHz, level)] -> stereo: everybody gets a seat (side, distance), six blocks of seats with an echo of their own"""
    rng = np.random.default_rng(seed); n16 = int(sec * FS16); S = np.zeros((SECT, n16)); F = [sg.butter(1, c, 'low', fs=FS16) for c in (2600, 3600, 5000, 7000)]
    for at, y, lv in L:
        d = 14 + 34 * rng.random() ** .7; s = int(rng.integers(SECT)); y = sg.lfilter(*F[int(np.clip((48 - d) / 9, 0, 3))], y) * lv * (14 / d) ** .8; a = int((at + d / 343) * FS16)
        if loop: i = (a + np.arange(len(y))) % n16; np.add.at(S[s], i, y)
        else: m = min(len(y), n16 - a); S[s, a:a + m] += y[:m] if m > 0 else 0
    N = int(round(sec * FS)); o = np.zeros((N + int(2.4 * FS), 2))
    for s in range(SECT):
        x = sg.resample(S[s], N) if loop else sg.resample_poly(S[s], 441, 160)[:N]; x = np.pad(x, (0, N - len(x))); p = (s + .5) / SECT * np.pi / 2; g = np.array([np.cos(p), np.sin(p)]) * .75 + .25
        h = ir(100 + s); w = np.stack([sg.fftconvolve(x, h[:, c]) for c in range(2)], 1); m = min(len(w), len(o)); o[:m] += w[:m] * wet; o[:N] += x[:, None] * g * dry
    if loop: t = o[N:]; o = o[:N]; o[:len(t)] += t
    return o

CLAP = [6.149, 5.680, 5.808, 5.628, 5.456, 5.859, 6.050, 5.955, 5.320, 6.300]   # where single pairs of hands can be heard in rec_applause.wav
def claps(sec, people, seed, on, loop=True):
    """hands that clap together, at the times in 'on'"""
    rng = np.random.default_rng(seed); N = int(round(sec * FS)); x = sg.sosfilt(sg.butter(2, 500, 'high', fs=FS, output='sos'), rec('applause').mean(1)); n = int(.050 * FS); S = np.zeros((SECT, N)); w = np.minimum(1, np.arange(n) / 90) * np.minimum(1, (n - np.arange(n)) / 1300); K = [x[int(c * FS) - 160:][:n] * w for c in CLAP]; K = [k / np.sqrt((k * k).sum()) for k in K]
    for p in range(people):
        v = rng.uniform(.84, 1.2); k = K[int(rng.integers(len(K)))]; k = np.interp(np.arange(0, n - 1, v), np.arange(n), k); d = 14 + 34 * rng.random() ** .7; g = (14 / d) ** .8 * rng.uniform(.5, 1.2) * (2.2 if p < 6 else 1); s = int(rng.integers(SECT)); late = rng.normal(0, .018)
        for c in on: a = int((c + late + rng.normal(0, .008) + d / 343 - .06) * FS); np.add.at(S[s], (a + np.arange(len(k))) % N, k * g * rng.uniform(.7, 1.1))
    o = np.zeros((N, 2))
    for s in range(SECT): q = (s + .5) / SECT * np.pi / 2; o += S[s][:, None] * (np.array([np.cos(q), np.sin(q)]) * .75 + .25)
    return hall(o, .3, loop)

def whistle(rng):   # two fingers in the mouth, 16 kHz
    f = rng.uniform(1500, 2300); D = rng.uniform(.35, .8); u = np.linspace(0, 1, int(D * FS16)); c = curve((0, f), (.25, f * 1.45), (.45, f * 1.5), (.62, f * 1.1), (1, f * rng.uniform(1.5, 1.8))) if rng.random() < .6 else curve((0, f), (.3, f * 1.5), (1, f * 1.55))
    a = curve((0, 0), (.08, 1), (.5, .8), (.56, .35), (.64, 1), (.9, .8), (1, 0))(u); ph = 2 * np.pi * np.cumsum(c(u) * (1 + .004 * sg.lfilter([.2], [1, -.8], rng.normal(0, 1, len(u))))) / FS16
    return (np.sin(ph) + .08 * sg.lfilter(*sg.butter(1, [1500, 4000], 'band', fs=FS16), rng.normal(0, 1, len(u)))) * a * .1

def gather(po, spec, seed):   # spec = [(kind, how many)] -> voices in random order
    rng = np.random.default_rng(seed); J = [(k, seed * 100000 + i * 101 + zlib.crc32(k.encode()) % 97) for k, n in spec for i in range(n)]; V = po.map(one, J, 8); return [(k, v) for (k, _), v in zip(J, V)], rng

# ---------- two recordings of real crowds make the loud sounds ----------
# rec_applause.wav: sg_cheers.mp3 from C-evo (Steffen Gerlach, CC BY 3.0), a hall that cheers and claps. rec_crowd.wav: cheer1.ogg from the examples of ClanLib (zlib licence), people who shout.
# Both are short and come from small places: long pieces of them lie on top of each other, each from another moment, a little faster or slower and from another side, until thousands of people are there.
REC = {}
def rec(name):
    if name not in REC:
        x, r = sf.read(f'{WORK}/rec_{name}.wav', always_2d=True); x = sg.resample_poly(x, FS, r, axis=0) if r != FS else x; REC[name] = np.repeat(x, 2, 1)[:, :2] if x.shape[1] == 1 else x
    return REC[name]
def layers(rng, name, part, sec, w, env=lambda t: 1., loop=False, speed=(.93, 1.09), low=None, late=.0):
    """w = how loud each layer is: one leads and stays recognisable, the others only widen it (many equal ones are nothing but noise)"""
    x = rec(name); a0, a1 = int(part[0] * FS), int(part[1] * FS); N = int(round(sec * FS)); o = np.zeros((N, 2)); q = np.arange(N) / FS
    for j, g in enumerate(w):
        v = rng.uniform(*speed); K = max(2, round(sec / rng.uniform(1.25, 1.5))) if loop else int(sec / 1.35) + 2; hop = N / K if loop else 1.35 * FS; n = int(hop * 2); win = np.sqrt(np.hanning(n + 1)[:n]); sh = rng.uniform(0, hop); L = np.zeros((N, 2))
        for k in range(0 if loop else -1, K):
            m = int(n * v) + 2; st = int(rng.integers(a0, max(a0 + 1, a1 - m))); t = np.arange(n) * v; i = t.astype(int); f = (t - i)[:, None]; y = (x[np.minimum(st + i, len(x) - 1)] * (1 - f) + x[np.minimum(st + i + 1, len(x) - 1)] * f) * win[:, None]; p = int(k * hop + sh)
            if loop: np.add.at(L, (p + np.arange(n)) % N, y)
            else: u, z = max(0, p), min(N, p + n); L[u:z] += y[u - p:z - p] if z > u else 0
        if j % 2: L = L[:, ::-1]
        pan = rng.uniform(-1, 1) * (0 if j == 0 else 1); d = rng.uniform(0, late) if j else 0; o += L * g * np.array([1 - .5 * max(0, pan), 1 + .5 * min(0, pan)]) * np.vectorize(env)(q - d)[:, None]
    if low: o = sg.sosfilt(sg.butter(1, low, 'low', fs=FS, output='sos'), np.concatenate([o, o]) if loop else o, axis=0)[-N:]
    return o
def straight(name, at, sec, v=1., swap=False):   # a stretch of a recording as it is
    x = rec(name); t = np.arange(int(sec * FS)) * v + at * FS; i = np.minimum(t.astype(int), len(x) - 2); f = (t - i).clip(0, 1)[:, None]; y = (x[i] * (1 - f) + x[i + 1] * f) * (t < len(x) - 2)[:, None]; return y[:, ::-1] if swap else y
def hall(o, wet=.5, loop=False, seed=100):   # the echo of the arena
    h = ir(seed); N = len(o); w = np.stack([sg.fftconvolve(o[:, c], h[:, c]) for c in range(2)], 1); w[:N] += o / max(wet, 1e-6) * .8; w *= wet
    if loop: t = w[N:]; w = w[:N]; w[:len(t)] += t
    return w
def cheer(seed, sec, at, v, swap, crowd, clap, first=.10, hold=1.6, wet=.28):   # a basket: shouts first, hands with them, then it dies away. at: where in the recording it begins
    rng = np.random.default_rng(seed); N = int(sec * FS); t = np.arange(N) / FS; up = smooth(t, 0, first) * (1 - .8 * smooth(t, hold, sec * .9)) * (1 - smooth(t, sec * .82, sec)); cl = smooth(t, 0, first * 2) * (1 - smooth(t, sec * .72, sec))
    o = norm(straight('applause', at[0], sec, v, swap), .13 * clap) * cl[:, None] + norm(straight('crowd', at[1], sec, v * .97, not swap), .13 * crowd) * up[:, None]
    o += norm(layers(rng, 'crowd', (0, 7.2), sec, [.6, .5], low=3000), .06 * crowd) * up[:, None] + norm(layers(rng, 'applause', (2.4, 6.1), sec, [.6, .5]), .045 * clap) * cl[:, None]; return norm(hall(o, wet), .17)[:int((sec + .6) * FS)]
def norm(o, r):   # loudness of the loudest second
    c = np.concatenate([[0], np.cumsum((o ** 2).mean(1))]); w = min(FS, len(o)); return o * r / np.sqrt((c[w:] - c[:-w]).max() / w)

def build(po, name):
    if name in ('murmur', 'buzz'):   # loops
        sec = 10.; hot = name == 'buzz'; V, rng = gather(po, [('talk', 330 if hot else 300)] + ([('yeah', 26), ('waa', 14), ('woo', 12), ('oh', 14)] if hot else [('waa', 2), ('woo', 2)]), 11 if hot else 7)
        L = [(rng.uniform(0, sec), v, rng.uniform(.4, 1.2) * (1. if k == 'talk' else rng.uniform(.5, 1.3) if hot else .5)) for k, v in V]
        o = norm(stands(L, sec, True, .45, 1., 3), .10); return o + norm(hall(layers(rng, 'crowd', (0, 7.2), sec, [1, .5], loop=True, low=2600), .6, True), .040 if hot else .010) + norm(hall(layers(rng, 'applause', (2.4, 6.0), sec, [1, .4], loop=True, low=6000), .6, True), .016 if hot else .004)
    if name == 'roar': rng = np.random.default_rng(51); return norm(hall(norm(layers(rng, 'crowd', (0, 7.3), 10., [1, .45, .35], loop=True), .15) + norm(layers(rng, 'applause', (.2, 5.9), 10., [1, .4], loop=True), .10), .28, True), .16)
    if name == 'cheer1': return cheer(61, 5.2, (.05, 0.), 1., False, 1., 1.)
    if name == 'cheer2': return cheer(62, 4.8, (.25, 1.75), 1.07, True, 1.2, .8, .16, 2.0)
    if name == 'cheer3': return cheer(63, 3.4, (1.1, 3.35), .96, True, .9, 1., .08, 1.0)
    if name == 'cheer4': return cheer(64, 3.0, (2.2, 5.0), 1.04, False, 1.2, .8, .12, 1.0)
    if name in ('oh1', 'oh2', 'aww', 'boo'):   # a few people close by lead, the hall follows; a little of the real crowd underneath
        k = name[:2] if name[:2] == 'oh' else name; sec = dict(oh=2.0, aww=1.9, boo=2.8)[k]; V, rng = gather(po, [(k, 70)], dict(oh1=31, oh2=32, aww=33, boo=34)[name]); s = dict(oh=.07, aww=.13, boo=.35)[k]
        L = [(min(abs(rng.normal(.05, s)), .9), v, rng.uniform(1.8, 3.) if i < 10 else rng.uniform(.3, .9)) for i, (_, v) in enumerate(V)]; o = norm(stands(L, sec, False, .30, 1., 9), .14)[:int((sec + .6) * FS)]; t = np.arange(len(o)) / FS
        o = o + norm(hall(layers(rng, 'crowd', (0, 7.3), sec, [1, .5], low=2600), .3), .06 if k == 'oh' else .03)[:len(o)] * (smooth(t, 0, .2) * (1 - smooth(t, sec * .6, sec)))[:, None]; return o * (1 - smooth(t, sec * .75, sec + .4))[:, None]
    if name == 'applause': return norm(hall(layers(np.random.default_rng(71), 'applause', (2.4, 6.1), 6., [1, .4, .3], loop=True), .25, True), .10)
    if name in ('defense', 'letsgo'):   # one bar of four beats, a loop: two words, two (or five) claps. All of them near the same tune: that is what makes words out of a noise
        beat = .60; sec = beat * 4; n = 150; two = name == 'defense'; J = [(k, 5000 + i) for i in range(n) for k in (('de', 'fense') if two else ('lets', 'go'))]; V = po.map(one, J, 8); rng = np.random.default_rng(6); L = []; late = rng.normal(0, .026, n); lv = np.where(np.arange(n) < 12, rng.uniform(1.8, 2.8, n), rng.uniform(.4, 1., n))
        for i in range(n): L += [(late[i] + .05, V[2 * i], lv[i]), (late[i] + .05 + beat * (1 if two else .60), V[2 * i + 1], lv[i])]
        on = [2 * beat, 3 * beat] if two else [2 * beat, 2.5 * beat, 3 * beat, 3.25 * beat, 3.5 * beat]; return norm(stands(L, sec, True, .28, 1., 4), .13) + norm(claps(sec, 90, 8, [x + .05 for x in on]), .055)
ALL = ['murmur', 'buzz', 'roar', 'cheer1', 'cheer2', 'cheer3', 'cheer4', 'oh1', 'oh2', 'aww', 'boo', 'applause', 'defense', 'letsgo']
if __name__ == '__main__':
    takes()
    with Pool(4) as po:
        for n in sys.argv[2:] or ALL:
            o = build(po, n); sf.write(f'{WORK}/{n}.wav', np.clip(o, -.99, .99), FS, subtype='PCM_16'); print(n, round(len(o) / FS, 2), 's peak', round(float(np.abs(o).max()), 2), flush=True)
