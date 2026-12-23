# The sounds of the ball, the rim, the shoes, the whistle and the horn, made from what makes them: bodies that ring, short bursts of noise, and the first echoes of a hall.
#   python effects.py <work folder>      -> <work folder>/fx_<name>.wav, 44.1 kHz, one channel
# The numbers below were found by search: a sound classifier (YAMNet) listened to a few thousand variants inside natural limits, and the ones it took for a real basketball court were kept.
import sys
import numpy as np, scipy.signal as sg, soundfile as sf
FS = 44100; WORK = sys.argv[1]; g = np.random.default_rng(1)
T = lambda s: np.arange(int(s * FS)) / FS
def filt(x, kind, c, o=2): return sg.sosfilt(sg.butter(o, c, kind, fs=FS, output='sos'), x)
low = lambda x, c, o=2: filt(x, 'low', c, o)
band = lambda x, a, b, o=2: filt(x, 'band', [a, b], o)
nz = lambda n: g.normal(0, 1, n)
def ring(t, M): return sum(a * np.sin(2 * np.pi * f * t + g.uniform(0, 6.28)) * np.exp(-6.91 * t / d) for f, a, d in M)   # (frequency, loudness, seconds to fade by 60 dB)
def gym(x, wet, rt, hf, seed):   # sixteen early echoes and a dark tail
    r = np.random.default_rng(seed); n = int((.5 + rt * .5) * FS); h = np.zeros(n); h[0] = 1; t = np.arange(n) / FS
    for d in r.uniform(.004, .09, 20): h[int(d * FS)] += r.uniform(.1, .4) * r.choice([-1, 1]) * np.exp(-d * 12) * wet * 2
    h += low(r.normal(0, 1, n), hf) * np.exp(-6.91 * t / rt) * np.minimum(1, t / .012) * wet * .10; N = len(x) + int(.20 * FS); y = sg.fftconvolve(np.pad(x, (0, N - len(x))), h)[:N]; m = int(.06 * FS); y[-m:] *= np.linspace(1, 0, m); return y

FLOOR = ((82, .5, .16), (118, .62, .13), (176, .55, .11), (243, .40, .09), (330, .22, .07)); AIR = ((954, .085, .20), (1532, .040, .16), (2065, .024, .13))   # the maple floor; the air inside a ball of 24 cm
def blow(p, sec=.30):   # leather, palms, glass, chests and soles: one kind of blow with other weights
    t = T(sec); v = g.uniform(.95, 1.06) * p['base']; c = p['c']; push = np.where(t < c, np.sin(np.pi * np.minimum(t / c, 1)) ** 1.5, 0)
    x = low(np.diff(np.concatenate([[0], push])) * 14, 900) * p['thud'] + ring(t, [(f * v, a, d * p['dec']) for f, a, d in FLOOR]) * np.minimum(1, t / .002) * p['tone']
    x += band(nz(len(t)), 600, 3800) * np.exp(-t / p['d1']) * p['s1'] + band(nz(len(t)), 250, 900) * np.exp(-t / p['d2']) * p['s2'] + ring(t, AIR) * np.minimum(1, t / .003) * p['air']
    for _ in range(6 if p.get('rattle') else 0): a = int(g.uniform(.015, .14) * FS); n = int(.02 * FS); x[a:a + n] += band(nz(n), 1000, 4200) * np.exp(-T(.02)[:n] / .004) * .22 * p['rattle']
    return x
P = dict(
    bounce=dict(tone=.954, dec=.669, base=.862, thud=1.053, c=.0045, s1=1.064, d1=.0062, s2=.101, d2=.0158, air=.80, hall=(.088, 1.35, 1719)),
    board=dict(tone=.50, dec=.952, base=1.102, thud=.241, c=.0114, s1=.588, d1=.0059, s2=.164, d2=.025, air=.429, rattle=.571, hall=(.10, 1.10, 1824)),
    block=dict(tone=.736, dec=.579, base=.80, thud=.622, c=.0065, s1=.70, d1=.0040, s2=.20, d2=.021, air=.22, hall=(.08, 2.24, 2749)),
    hands=dict(tone=.465, dec=.391, base=.90, thud=.084, c=.0038, s1=.448, d1=.0061, s2=.116, d2=.0093, air=.27, hall=(.05, 1.69, 2581)),
    body=dict(tone=.381, dec=.647, base=.60, thud=1.55, c=.0191, s1=.15, d1=.0047, s2=.10, d2=.0394, air=0, hall=(.05, 1.02, 3142)),
    step=dict(tone=.077, dec=.378, base=1.744, thud=1.50, c=.0126, s1=.066, d1=.0026, s2=.10, d2=.0075, air=0, hall=(.05, 1.33, 1841)))
def hit(kind, sec=.30): return lambda k: gym(blow(P[kind], sec), *P[kind]['hall'], 5 + k)
RIM = ((148, .5, .35), (212, .42, .42), (397, .50, .50), (561, .42, .46), (739, .34, .40), (1043, .30, .36), (1420, .22, .28), (1893, .16, .22), (2510, .10, .16), (3270, .06, .11))
def rimhit(sec=.55, dec=.38, n1=1.15):   # a steel ring on a sprung arm, then the hooks of the net
    t = T(sec); x = ring(t, [(f * .85 * g.uniform(.945, 1.055), a * (.60 if f > 1000 else 1), d * dec) for f, a, d in RIM]) * np.minimum(1, t / .002) * .65 + low(nz(len(t)), 700) * np.exp(-t / .012) * n1 + band(nz(len(t)), 900, 4000) * np.exp(-t / .007) * .70
    for _ in range(9): a = int(g.uniform(.012, .24) * FS); n = int(.03 * FS); x[a:a + n] += ring(T(.03)[:n], [(g.uniform(2600, 5600), g.uniform(.02, .07) * 2.4, .03)])
    return x
def rim(k): return gym(rimhit(), .117, .86, 4758, 5 + k)
def net(k):   # nylon: the ball drags it down, it snaps back
    t = T(.62); D = 1.297 * g.uniform(.9, 1.1); a = np.interp(t / D, [0, .018, .055, .11, .17, .235, .30, .5], [0, .75, 1, .55, .62, .24, .07, 0]); n = nz(len(t)); x = band(n, 607, 1736, 1) * .10 + band(n, 1736, 3992, 1) * .624 + band(n, 3992, 8244, 1) * .06
    x *= a * (.755 + .245 * low(np.abs(nz(len(t))), 70) * 1.25); x += low(nz(len(t)), 350) * np.exp(-((t - .05) / .03) ** 2) * .55
    for _ in range(26): q = int(abs(g.normal(.075, .055)) * FS); m = int(.006 * FS); x[q:q + m] += band(nz(m), 1500, 7000, 1) * np.exp(-np.arange(m) / 70) * g.uniform(.25, .9) * .49
    return gym(x, .45, 1.62, 2747, 5 + k)
SQ = (dict(f=3200, up=.323, d=.045, rough=1.3, rf=115, h=.835, jit=.58, fm=.004, br=1.55, st=.853, lp=7294, nz=.027), dict(f=3200, up=.388, d=.050, rough=.29, rf=78, h=.95, jit=.19, fm=.688, br=1.74, st=.295, lp=5583, nz=.037), dict(f=3036, up=.54, d=.054, rough=.78, rf=21, h=.905, jit=1.35, fm=.489, br=.58, st=.343, lp=3305, nz=.071))
def squeak(k):   # rubber that sticks and slips on varnish
    p = SQ[k % 3]; d = p['d'] * g.uniform(.75, 1.75); t = T(d + .05); u = np.clip(t / d, 0, 1); f = p['f'] * g.uniform(.66, 1.08) * (1 + p['up'] * u) * (1 + .144 * low(nz(len(t)), 160) * p['jit']); f = f * (1 + p['st'] * .25 * (np.sin(2 * np.pi * g.uniform(1.5, 4) * u) > 0)); ph = 2 * np.pi * np.cumsum(f) / FS
    mod = np.sin(2 * np.pi * p['rf'] * (1 + 2 * low(nz(len(t)), 40)) * t); x = sum(p['h'] ** (n - 1) * np.sin(n * ph + n + p['fm'] * n * mod * 3) for n in range(1, 6)); e = np.minimum(1, t / .004) * np.where(t < d, (1 - .35 * u) * (1 + p['br'] * 4.8 * low(nz(len(t)), 60)).clip(.05, 2), .65 * np.exp(-(t - d) / .006))
    return gym(low((x * (1 + p['rough'] * mod) * .3 + band(nz(len(t)), 1800, 7500) * p['nz']) * e, p['lp']), .25, 2.2, 3000, 5 + k)
def whistle(sec):   # a pea that runs round in the whistle, and breath
    t = T(sec + .06); a = np.minimum(1, t / .018) * np.where(t < sec, 1, np.exp(-(t - sec) / .016)); w = 1 + .12 * low(nz(len(t)), 9); ph = np.cumsum(w * (1 - .0855 * np.exp(-t / .02)) * (1 + .047 * np.sin(2 * np.pi * 23.1 * t))) / FS * 2 * np.pi * 2750
    x = np.tanh((np.sin(ph) + .092 * np.sin(1.04 * ph + 1) + .068 * np.sin(1.166 * ph + 2)) * .8) * (1 - .566 * (.5 + .5 * np.sin(2 * np.pi * 23.1 * t + 1))); return gym((x * .34 + band(nz(len(t)), 2200, 8000) * .0926) * a, .30, 1.4, 2400, 5)
def horn(sec=1.35):   # the horn of the clock
    t = T(sec + .15); a = np.minimum(1, t / .025) * np.where(t < sec, 1, np.exp(-(t - sec) / .04)); x = 0
    for r, v in ((1, 1), (1.189, .9), (1., .7)): f = 223.8 * r; x = x + v * sum(np.sin(n * 2 * np.pi * f * t + n * n * .7) / n ** .6 * np.exp(-((n * f - 3444) / 921) ** 2) for n in range(1, int(7000 / f) + 1)); x = x + v * .10 * sum(np.sin(n * 2 * np.pi * f * t) / n for n in range(1, 7))
    return gym(np.tanh(x * .18) * (1 - .31 * (.5 + .5 * np.sin(2 * np.pi * 66.7 * t))) * a, .25, 2.2, 2562, 5)
def slam(k):   # both hands on the ring: it gives way, springs back and rattles, and the arm behind it booms
    x = np.zeros(int(1.0 * FS)); t = T(1.0); r = rimhit(.6, .5, 1.5); x[:len(r)] += r * 1.1; x += (ring(t, [(61, .9, .30), (88, .9, .28), (133, .7, .24), (190, .4, .20)]) * np.minimum(1, t / .003)) * .9
    for at, v in ((.09, .6), (.19, .4), (.31, .22)): q = rimhit(.4, .3, .7); p = int(at * FS * g.uniform(.94, 1.06)); x[p:p + len(q)] += q[:len(x) - p] * v
    n = net(9 + k); x[int(.05 * FS):int(.05 * FS) + len(n)] += n / np.abs(n).max() * .35; return gym(x, .16, 1.5, 3000, 5 + k)
def whoosh(_): t = T(.62); n = nz(len(t)); return band(n, 300, 1100, 1) * np.exp(-((t - .27) / .115) ** 2) * .5 + band(n, 1100, 4200, 1) * np.exp(-((t - .30) / .085) ** 2) * .6 + band(n, 4200, 9000, 1) * np.exp(-((t - .32) / .06) ** 2) * .3   # between two pictures of a replay
def fire(_):   # gas that catches fire, roars and goes out
    t = T(1.5); a = np.minimum(1, t / .03) * np.where(t < .75, 1, np.exp(-(t - .75) / .16)); fl = (1 + 6 * low(nz(len(t)), 22)).clip(.3, 2); return gym((low(nz(len(t)), 240) * 1.6 + band(nz(len(t)), 240, 1300, 1) * .75 * fl + band(nz(len(t)), 1300, 5000, 1) * .20 * fl) * a + ring(t, [(48, 1.2, .5), (71, .8, .4)]) * np.minimum(1, t / .01), .2, 1.8, 2200, 5)
ALL = {}
for name, f, n, peak in (('bounce', hit('bounce'), 6, .95), ('rim', rim, 4, .85), ('board', hit('board', .34), 2, .85), ('net', net, 3, .8), ('squeak', squeak, 12, .7), ('step', hit('step', .16), 3, .7), ('hands', hit('hands', .22), 3, .8), ('block', hit('block'), 2, .95), ('body', hit('body', .26), 2, .85), ('slam', slam, 2, .97)):
    for i in range(n): ALL[f'{name}{i}'] = (f, i, peak)
ALL.update(whistle=(whistle, .45, .8), whistle2=(whistle, 1.0, .8), horn=(horn, 1.35, .85), whoosh=(whoosh, 0, .8), fire=(fire, 0, .95))
if __name__ == '__main__':
    for i, (n, (f, k, pk)) in enumerate(ALL.items()): g = np.random.default_rng(3000 + i); x = filt(f(k), 'high', 40, 1); m = int(.03 * FS); x[-m:] *= np.linspace(1, 0, m); sf.write(f'{WORK}/fx_{n}.wav', x / np.abs(x).max() * pk, FS, subtype='PCM_16')
    print(len(ALL), 'sounds')
