# The music of the hall, written for this game: a cue for the opening, a beat for each side of the ball (100 beats a minute, like the chants of the crowd), a loop for breaks, one for the menu, and a fanfare.
#   python music.py <folder with the NSynth notes> <work folder> [names]      -> <work folder>/mu_<name>.wav, 44.1 kHz, one channel
# Organ, brass, bass and piano are recorded notes from the NSynth dataset (J. Engel et al., Google, CC BY 4.0); the drums are made here.
import sys, glob, os, re
import numpy as np, scipy.signal as sg, soundfile as sf
FS = 44100; NOTES, WORK = sys.argv[1:3]; rng = np.random.default_rng(9)
T = lambda s: np.arange(int(s * FS)) / FS
sos = lambda x, k, c, o=2: sg.sosfilt(sg.butter(o, c, k, fs=FS, output='sos'), x)
nz = lambda n: rng.normal(0, 1, n)

# ---------- drums ----------
def kick(v=1): t = T(.34); return (np.sin(2 * np.pi * (47 * t + 95 * .034 * (1 - np.exp(-t / .034)))) * np.exp(-t / .095) * 1.25 + sos(nz(len(t)), 'low', 3500) * np.exp(-t / .003) * .25) * v
def snare(v=1): t = T(.26); return ((np.sin(2 * np.pi * 186 * t) * .5 + np.sin(2 * np.pi * 331 * t) * .3) * np.exp(-t / .045) + sos(nz(len(t)), 'band', [1400, 8000]) * np.exp(-t / .062) * .62) * v
def clap(v=1):
    t = T(.28); x = np.zeros(len(t)); b = sos(nz(len(t)), 'band', [800, 5200])
    for d, g in ((0, .7), (.011, .8), (.021, .75), (.032, 1)): k = int(d * FS); q = t[:len(t) - k]; x[k:] += b[:len(t) - k] * np.exp(-q / (.0045 if d < .03 else .055)) * g
    return x * .75 * v
def hat(v=1, d=.032): t = T(d * 6); x = sum(np.sign(np.sin(2 * np.pi * f * t)) for f in (3080, 4210, 5330, 6470, 7820, 9110)); return sos(x + nz(len(t)) * 2, 'high', 7000) * np.exp(-t / d) * .085 * v
def tom(f=110, v=1, d=.16): t = T(d * 5); return (np.sin(2 * np.pi * (f * t + f * .5 * .05 * (1 - np.exp(-t / .05)))) * np.exp(-t / d) + sos(nz(len(t)), 'band', [200, 2200]) * np.exp(-t / .012) * .3) * v
def boom(v=1): t = T(1.7); return (np.sin(2 * np.pi * (41 * t + 62 * .07 * (1 - np.exp(-t / .07)))) * np.exp(-t / .42) * 1.2 + np.sin(2 * np.pi * (82 * t + 60 * .05 * (1 - np.exp(-t / .05)))) * np.exp(-t / .22) * .55 + sos(nz(len(t)), 'low', 260) * np.exp(-t / .05) * .35 + sos(nz(len(t)), 'band', [500, 2600]) * np.exp(-t / .010) * .22) * v
def crash(v=1, d=.75): t = T(d * 4); x = sos(nz(len(t)), 'band', [2600, 13000], 1) + .35 * sum(np.sin(2 * np.pi * f * t + f) for f in (3137, 4211, 5279, 6353, 7717, 8839)); return x * np.exp(-t / d) * (1 - .5 * np.exp(-t / .02)) * .20 * v
def rise(sec, v=1): t = T(sec); u = t / sec; x = nz(len(t)); y = sum(sos(x, 'band', [a, a * 1.9], 1) * np.exp(-((u - c) / .22) ** 2) for a, c in ((520, .3), (1040, .5), (2080, .7), (4160, .88), (7000, 1.))); return y * u ** 2 * .10 * v   # air, hardly more than a breath
def lamp(k): t = T(.5); f = 210 * 2 ** (k * 2 / 12); return (sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t / d) for r, a, d in ((1, .5, .09), (2.76, .35, .06), (5.4, .2, .035), (.5, .7, .12))) + sos(nz(len(t)), 'band', [900, 6500]) * np.exp(-t / .006) * .7 + kick(.7)[:len(t)].sum() * 0) * .8

# ---------- recorded notes ----------
IDX = {}
for f in glob.glob(NOTES + '/*.wav'): m = re.match(r'(.+_\d{3})-(\d{3})-(\d{3})\.wav', os.path.basename(f)); IDX.setdefault(m[1], {}).setdefault(int(m[2]), {})[int(m[3])] = f
MEM = {}
def raw(ins, p):
    if (ins, p) not in MEM:
        v = IDX[ins][p]; x, r = sf.read(v[max(v)] if max(v) >= 75 else v[max(v)]); x = sg.resample_poly(x, 441, 160); e = np.sqrt(np.convolve(x * x, np.ones(400) / 400, 'same')); a = int(np.argmax(e > .10 * e.max())); x = x[max(0, a - 80):]; MEM[ins, p] = x / (np.sqrt(np.mean(x[:int(.9 * FS)] ** 2)) + 1e-9) * .12
    return MEM[ins, p]
def note(ins, p, sec, v=1, rel=.07, att=.004, bend=0, cents=0):
    q = min(IDX[ins], key=lambda k: abs(k - p) + (.4 if max(IDX[ins][k]) < 75 else 0)); x = raw(ins, q); n = int((sec + rel) * FS); t = np.arange(n) / FS; pos = np.cumsum(2 ** ((p - q + cents / 100 + bend * np.exp(-t / .05)) / 12)) - 1; pos = np.minimum(pos, len(x) - 2); i = pos.astype(int); f = pos - i; y = x[i] * (1 - f) + x[i + 1] * f
    return y * np.minimum(1, t / att) * np.where(t < sec, 1, np.exp(-(t - sec) / (rel / 4))) * v
TPT, TBN, HRN, ORG, BASS, SUB, PNO = 'brass_acoustic_046', 'brass_acoustic_006', 'brass_acoustic_059', 'organ_electronic_104', 'bass_synthetic_033', 'bass_synthetic_068', 'keyboard_electronic_003'
STR = 'string_acoustic_012'

class Song:
    """steps are sixteenths; a loop wraps whatever still sounds at its end round to its beginning"""
    def __init__(s, bpm, bars=None, sec=None, loop=True): s.st = 15 / bpm; s.N = int(round((bars * 16 * s.st if bars else sec) * FS)); s.loop = loop; s.b = {}
    def add(s, x, at, bus='d', g=1):   # at: seconds
        o = s.b.setdefault(bus, np.zeros(s.N)); a = int(round(at * FS)); i = np.arange(len(x)) + a
        if s.loop: np.add.at(o, i % s.N, x * g)
        else: m = (i >= 0) & (i < s.N); o[i[m]] += x[m] * g
    def pat(s, f, steps, bus='d', g=1, bars=(0,)):
        for b in bars:
            for k in steps: k, v = k if isinstance(k, tuple) else (k, 1); s.add(f(v * rng.uniform(.92, 1.04)), (b * 16 + k) * s.st + abs(rng.normal(0, .002)), bus, g)
    def play(s, ins, L, bus, g=1, bar=0, early=0., tight=.92, **kw):   # L: (step, length, notes)
        for k, d, P in L:
            for p in (P if isinstance(P, (list, tuple)) else [P]): s.add(note(ins, p, d * s.st * tight, **kw), (bar * 16 + k) * s.st - early, bus, g)
    def brass(s, L, bar=0, g=1):   # a section: two trumpets that are never quite together, trombones an octave below
        lo = [(k, d, [p - 12 for p in (P if isinstance(P, (list, tuple)) else [P])]) for k, d, P in L]
        for c, e in ((-8, .052), (7, .036)): s.play(TPT, L, 'br', .40 * g, bar, e, bend=-1., cents=c)
        for c, e in ((6, .055), (-6, .040)): s.play(TBN, lo, 'br', .50 * g, bar, e, bend=-.8, cents=c)
    def mix(s, w, pa=(75, 8200), echo=.16, drive=1.3):   # through the loudspeakers of the hall
        x = sum(s.b[k] * w.get(k, 1) for k in s.b); x = np.concatenate([x, x]) if s.loop else x; x = sos(sos(x, 'high', pa[0]), 'low', pa[1], 1); x = x - .42 * sos(x, 'low', 170, 1) + .75 * sos(x, 'band', [330, 1900], 1); y = x.copy()   # a hall and a telephone both need the middle more than the bottom
        for d, g in ((.083, 1), (.151, .6), (.233, .35)): k = int(d * FS); y[k:] += x[:-k] * echo * g
        y = y[-s.N:]; y = np.tanh(y / np.sqrt(np.mean(y * y)) * .16 * drive) / drive; return y / np.abs(y).max() * .92

# B flat minor: the crowd calls DE-FENSE on D flat and B flat
Bb, C, Db, Eb, E, F, Gb, Ab, A = 58, 60, 61, 63, 64, 65, 66, 68, 69
def offence():
    s = Song(100, 4); al = range(4); s.pat(kick, [0, 6, (10, .9)], g=.95, bars=(0, 2)); s.pat(kick, [0, (3, .7), 6, 10], g=.95, bars=(1, 3)); s.pat(snare, [4, 12], g=.55, bars=al); s.pat(clap, [4, 12], g=.75, bars=al); s.pat(clap, [(14, .6), (15, .8)], g=.7, bars=(3,)); s.pat(hat, [(i, 1 if i % 4 == 2 else .62 if i % 2 == 0 else .28) for i in range(16)], bars=al); s.pat(lambda v: hat(v, .12), [14], g=.8, bars=(1, 3))
    for b, r in enumerate((Bb - 24, Gb - 36, Bb - 24, Eb - 24)): s.play(BASS, [(0, 2.6, r), (3, 1, r), (6, 2, r), (10, 1.6, r + (3 if b != 1 else 2)), (13, 1, r + 5), (14, 1.6, r + (7 if b != 1 else 4))] if b < 3 else [(0, 3, r), (6, 2, r), (8, 3, F - 24), (12, 2, F - 24), (14, 2, A - 24)], 'ba', .85, b)
    for b, ch in enumerate(([Bb, Db, F], [Bb, Db, Gb], [Bb, Db, F])): s.brass([(0, 1.4, ch), (3, 1.8, ch), (10, 1, [n + 2 for n in ch[:1]] + ch[1:])], b)
    s.brass([(0, 1.4, [C, Eb, Ab]), (3, 1.8, [C, Eb, Ab]), (8, 3.4, [C, F, A]), (12, 3.2, [C, Eb, A])], 3); s.brass([(8, 1.6, F + 12), (11, 1, Eb + 12), (12, 1.6, Db + 12), (14, 1.6, Eb + 12)], 2, .8)
    s.play(ORG, [(b * 16 + k, 1.2, c) for b, c in enumerate(([Bb + 12, F + 12], [Bb + 12, Gb + 12], [Bb + 12, F + 12], [Ab + 12, Eb + 12])) for k in (2, 6, 7, 11)], 'or', .42); return s.mix({'d': .62, 'ba': .62, 'br': 1., 'or': .95})
def defence():
    s = Song(100, 4)
    for b in range(4):
        s.add(boom(.9), b * 16 * s.st, 'd'); s.add(boom(.75), (b * 16 + 4) * s.st, 'd'); s.pat(lambda v: tom(92, v), [(1, .35), (2, .5), (3, .7), (6, .55), (7, .7)], g=.8, bars=(b,)); s.pat(clap, [8, 12], g=.8, bars=(b,)); s.pat(kick, [8, 12], g=.6, bars=(b,))
        s.play(ORG, [(0, 3.2, [Db, Db + 12, Gb]), (4, 3.2, [Bb - 12, Bb, Db, Bb + 12])], 'or', .8, b); s.play(BASS, [(0, 3.4, Gb - 24), (4, 3.4, Bb - 24)], 'ba', .8, b)
    s.play(ORG, [(56, 1, F), (57, 1, Gb), (58, 1, Ab), (59, 1, A), (60, 1, Bb), (61, 1, C + 12), (62, 1.8, Db + 12)], 'or', .7); s.pat(lambda v: tom(140, v), [(8, .6), (9, .6), (10, .8)], g=.7, bars=(3,)); s.pat(lambda v: tom(105, v), [(12, .8), (13, .8), (14, 1), (15, 1)], g=.8, bars=(3,)); s.brass([(8, 6, [F - 12, Bb - 12])], 3, .8); return s.mix({'d': .66, 'ba': .55, 'br': .95, 'or': 1.25})
def pause():
    s = Song(120, 8); al = range(8); s.pat(kick, [0, 4, 8, 12], g=.95, bars=al); s.pat(clap, [4, 12], g=.9, bars=al); s.pat(snare, [4, 12], g=.4, bars=al); s.pat(lambda v: hat(v, .10), [2, 6, 10, 14], g=.95, bars=al); s.pat(hat, [(i, .5) for i in range(16) if i % 4 != 2], bars=al); s.pat(snare, [(10, .5), (11, .6), (12, .7), (13, .8), (14, .9), (15, 1)], g=.5, bars=(7,)); s.add(crash(), 0, 'd', .8); s.add(crash(), 64 * s.st, 'd', .6)
    CH = [(Bb - 24, [Bb, Db, F]), (Bb - 24, [Bb, Db, F]), (Gb - 36, [Bb, Db, Gb]), (Gb - 36, [Bb, Db, Gb]), (Db - 24, [Ab, Db, F]), (Db - 24, [Ab, Db, F]), (Ab - 36, [Ab, C, Eb]), (F - 36, [A, C, Eb])]
    for b, (r, ch) in enumerate(CH): s.play(BASS, [(k, .9, r + (12 if k % 4 == 2 else 0) + (7 if k == 14 else 0)) for k in range(0, 16, 2)], 'ba', .8, b); s.play(ORG, [(k, 1.1, [n + 12 for n in ch]) for k in (2, 6, 10, 14)], 'or', .55, b)
    for b, M in enumerate(([(0, 2.6, F), (3, .9, F), (6, 1.8, Ab), (8, 1.8, F), (10, 1.8, Eb), (12, 1.8, Db), (14, 1.8, Eb)], [(0, 5.5, F), (10, 1.8, Db), (12, 1.8, Eb), (14, 1.8, F)], [(0, 2.6, Gb), (3, .9, Gb), (6, 1.8, Bb + 12), (8, 1.8, Gb), (10, 1.8, F), (12, 1.8, Eb), (14, 1.8, Db)], [(0, 5, Eb), (6, 6, Db)], [(0, 2.6, Ab), (3, .9, Ab), (6, 1.8, Db + 12), (8, 1.8, C + 12), (10, 1.8, Ab), (12, 1.8, F), (14, 1.8, Ab)], [(0, 7, F), (10, 1, F), (11, 1, F), (12, 1.8, Gb), (14, 1.8, F)], [(0, 3, Eb), (4, 3, Ab), (8, 3, C + 12), (12, 1.8, Bb + 12), (14, 1.8, Ab)], [(0, 6, A), (8, 1.6, F), (10, 1.6, A), (12, 3.6, C + 12)])): s.brass(M, b, .95); s.play(TBN, [(k, d, p - (4 if (p % 12) in (1, 6, 8, 5) else 3) - 12) for k, d, p in M], 'br', .4, b, .05)
    return s.mix({'d': .62, 'ba': .55, 'br': 1.1, 'or': .7})
def menu():
    s = Song(88, 8); al = range(8); s.pat(kick, [0, (7, .8), (10, .9)], g=.9, bars=(0, 2, 4, 6)); s.pat(kick, [0, (3, .7), 10], g=.9, bars=(1, 3, 5, 7)); s.pat(snare, [8], g=.42, bars=al); s.pat(clap, [8], g=.55, bars=al); s.pat(hat, [(i, .85 if i % 4 == 0 else .55) for i in range(0, 16, 2)], bars=al)
    for b in (1, 3, 5, 7): s.pat(hat, [(12 + i / 1.5, .4 + i * .07) for i in range(6)], bars=(b,))
    CH = [(Bb - 24, [Bb - 12, F, Ab, C + 12, Db + 12]), (Gb - 36, [Gb - 12, Db, F, Bb + 12]), (Db - 24, [Ab - 12, Eb, F, C + 12]), (Ab - 36, [Ab - 12, C, Eb, Bb + 12])]
    for b in al: r, ch = CH[b % 4]; s.play(PNO, [(0, 9, ch), (10, 5, ch[1:])], 'pn', .55, b, rel=.4); s.play(SUB, [(0, 5, r + 12), (7, 2.4, r + 12), (10, 4, r + (12 if b % 2 else 19))], 'ba', .9, b, rel=.15)
    for b, M in ((4, [(4, 3, F + 12), (8, 3, Eb + 12), (12, 4, Db + 12)]), (5, [(4, 6, Bb + 12), (12, 4, Db + 12)]), (6, [(4, 3, Eb + 12), (8, 3, F + 12), (12, 4, Ab + 12)]), (7, [(2, 10, Eb + 12)])): s.play('reed_acoustic_037', [(k, d, p - 12) for k, d, p in M], 'ld', .5, b, .03, rel=.25)
    return s.mix({'d': .72, 'ba': .62, 'pn': 1.1, 'ld': .85}, pa=(45, 9000), echo=.12, drive=1.)
def opening():   # to the light show of look.js: down on the floor at 2.25, the red side at 2.4, the blue at 3.2, six rows of lamps from 4.45 on, .21 apart, tip-off at 6.35
    s = Song(120, sec=8.6, loop=False); d = 'd'
    for at, v in ((0., 1), (.62, .6), (.80, .8), (1.24, .9)): s.add(tom(62, v, .24), at, d, .9)
    for i in range(14): s.add(tom(74 + i, .18 + .055 * i, .10), 1.35 + i * .072, d, .8)   # a roll on the drums that runs into the first light
    s.add(boom(1), 0, d); s.add(rise(2.35), .05, 'fx'); X = lambda ins, at, sec, P, g, **k: [s.add(note(ins, p, sec, **k), at - .045, 'br', g) for p in P]
    X(STR, 0, 2.3, [Bb - 24, F - 12, Bb - 12, Db], .60, att=1.2); X(HRN, .6, .55, [Bb - 24, F - 24], .8, att=.05); X(TBN, 1.24, .95, [Bb - 24, F - 12, Ab - 12], .7, att=.30, bend=-1)
    for at, P, top in ((2.4, [Bb - 24, F - 12, Bb - 12, Db, F], [Bb + 12, F + 12]), (3.2, [Gb - 24, Db - 12, Gb - 12, Bb, Db], [Bb + 12, Gb + 12])): s.add(boom(1.1), at, d, 1.1); s.add(crash(1), at, 'fx', .75); X(HRN, at, .72, P[:2], .9); X(TBN, at, .72, P[1:4], .8, bend=-1); X(TPT, at, .70, P[3:] + top[:1], .6, bend=-1)
    for at, v in ((2.8, .5), (3., .7), (3.6, .5), (3.8, .7), (4.0, .8), (4.2, .9)): s.add(tom(78, v, .2), at, d, .8)
    s.add(rise(1.35, 1.1), 4.35, 'fx')
    for k in range(6): at = 4.45 + k * .21; s.add(lamp(k), at, d, .9); s.add(kick(1), at, d, .8); X(TBN, at, .13, [[Gb - 12, Ab - 12, Bb, C, Db, Eb][k]], .8); X(TPT, at, .13, [[Gb, Ab, Bb + 12, C + 12, Db + 12, Eb + 12][k]], .6)
    at = 5.72; s.add(boom(1.2), at, d, 1.2); s.add(crash(1, 1.), at, 'fx', 1.); s.add(kick(1), at, d); X(HRN, at, 1.5, [Bb - 24, F - 24], 1.); X(TBN, at, 1.5, [Bb - 12, F - 12, Bb], .8, bend=-1); X(TPT, at, 1.5, [62, F, Bb + 12, 74], .62, bend=-1)   # B flat major: the lights are on
    n = s.N; o = s.mix({'d': .85, 'br': 1.15, 'fx': .8}, pa=(38, 11000), echo=.20, drive=1.5); t = np.arange(n) / FS; return o * np.where(t > 7.4, np.clip((8.6 - t) / 1.2, 0, 1) ** 1.5, 1)
def fanfare():   # the home side has won
    s = Song(126, sec=10.4, loop=False); k = s.st; s.add(crash(1, 1.), 0, 'fx'); s.add(boom(1), 0, 'd')
    for b in range(5): s.pat(kick, [0, 4, 8, 12] if b < 4 else [0], g=.95, bars=(b,)); s.pat(clap, [4, 12] if b < 4 else [], g=.9, bars=(b,)); s.pat(snare, [4, 12] if b < 3 else [4, 8, 10, 12, 13, 14, 15] if b == 3 else [], g=.45, bars=(b,)); s.pat(lambda v: hat(v, .1), [2, 6, 10, 14] if b < 4 else [], bars=(b,))
    for b, (r, ch) in enumerate(((Db - 24, [Ab, Db + 12, F + 12]), (Bb - 24, [Bb, Db + 12, F + 12]), (Gb - 36, [Bb, Db + 12, Gb + 12]), (Ab - 36, [Ab, C + 12, Eb + 12]))): s.play(BASS, [(q, .9, r + (12 if q % 4 == 2 else 0)) for q in range(0, 16, 2)], 'ba', .8, b); s.play(ORG, [(q, 1.2, ch) for q in (0, 3, 6, 10, 14)], 'or', .5, b)
    for b, M in enumerate(([(0, 1.6, Db), (2, 1.6, Db), (4, 3.4, Ab), (8, 1.6, Ab), (10, 1.6, Bb + 12), (12, 3.6, C + 12)], [(0, 5.4, Db + 12), (6, 1.6, C + 12), (8, 3.4, Bb + 12), (12, 3.4, F)], [(0, 1.6, Gb), (2, 1.6, Gb), (4, 3.4, Bb + 12), (8, 1.6, Bb + 12), (10, 1.6, C + 12), (12, 3.6, Db + 12)], [(0, 5.4, Eb + 12), (6, 1.6, Db + 12), (8, 3.4, C + 12), (12, 3.4, Ab)])): s.brass(M, b); s.play(TBN, [(a, d, p - 12 - (3 if p % 12 in (1, 6, 8) else 4)) for a, d, p in M], 'br', .45, b, .05)
    s.brass([(0, 9, [Ab, Db + 12, F + 12])], 4); s.play(HRN, [(0, 9, [Db - 24, Ab - 24])], 'br', .8, 4); s.add(boom(1.1), 64 * k, 'd'); s.add(crash(1, 1.), 64 * k, 'fx'); o = s.mix({'d': .62, 'ba': .55, 'br': 1.1, 'or': .45, 'fx': .7}); t = np.arange(s.N) / FS; return o * np.where(t > 9, np.clip((10.4 - t) / 1.4, 0, 1) ** 1.5, 1)
ALL = dict(offence=offence, defence=defence, pause=pause, menu=menu, opening=opening, fanfare=fanfare)
if __name__ == '__main__':
    for n in sys.argv[3:] or ALL: x = ALL[n](); sf.write(f'{WORK}/mu_{n}.wav', x, FS, subtype='PCM_16'); print(n, round(len(x) / FS, 2), 's', flush=True)
