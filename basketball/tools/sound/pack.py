# Puts all sounds into three MP3 strips and one JSON file (the artifact host takes no audio files).
#   python pack.py <work folder> <out.json>
# A decoder may add a little silence in front, and not every browser adds the same amount: each strip begins with a tick at 0.1 s, and the game measures from there.
# A loop is written with a piece of its end in front and a piece of its beginning behind, so that the jump back is never near a seam.
import sys, os, json, base64, subprocess, tempfile
import numpy as np, scipy.signal as sg, soundfile as sf
WORK, OUT = sys.argv[1:3]; RATE = 32000; GAP = .06; WRAP = .15; MARK = .1
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import crowd
def load(n, ch): x, r = sf.read(f'{WORK}/{n}.wav', always_2d=True); x = x if x.shape[1] == ch else np.repeat(x.mean(1, keepdims=True), ch, 1); return sg.resample_poly(x, RATE, r, axis=0) if r != RATE else x
names = lambda p: sorted(f[:-4] for f in os.listdir(WORK) if f.startswith(p) and f.endswith('.wav'))
ir = crowd.ir(77, rt=(1.9, 1.8, 1.7, 1.5, 1.2, .8, .4), sec=1.7); sf.write(f'{WORK}/ir.wav', ir / np.abs(ir).max() * .9, crowd.FS, subtype='FLOAT')
STRIPS = dict(fx=(1, 88, [(n, 0) for n in names('fx_')]), mu=(1, 88, [('mu_opening', 0), ('mu_fanfare', 0)] + [(f'mu_{n}', 1) for n in ('offence', 'defence', 'pause', 'menu')]),
              cr=(2, 112, [(n, 1) for n in ('murmur', 'buzz', 'roar', 'applause', 'defense', 'letsgo')] + [(n, 0) for n in ('cheer1', 'cheer2', 'cheer3', 'cheer4', 'oh1', 'oh2', 'aww', 'boo', 'ir')]))
at, mp3 = {}, {}; tick = lambda ch: np.repeat((np.exp(-((np.arange(int(.3 * RATE)) / RATE - MARK) / .0012) ** 2) * np.cos(2 * np.pi * 1600 * (np.arange(int(.3 * RATE)) / RATE - MARK)) * .9)[:, None], ch, 1)
for s, (ch, kbps, L) in STRIPS.items():
    X = [tick(ch)]; pos = len(X[0]); z = lambda sec: np.zeros((int(sec * RATE), ch))
    for n, loop in L:
        x = load(n, ch); w = int(WRAP * RATE)
        if loop: X += [x[-w:], x, x[:w], z(GAP)]; a = pos + w
        else: X += [x, z(GAP)]; a = pos
        pk = float(np.abs(x).max()); at[n.replace('fx_', '').replace('mu_', '')] = [s, round((a / RATE) - MARK, 5), round(len(x) / RATE, 5)] + ([1] if loop else []); pos += sum(len(q) for q in X[-4 if loop else -2:])
    x = np.concatenate(X)
    with tempfile.TemporaryDirectory() as d:
        sf.write(f'{d}/a.wav', x, RATE, subtype='PCM_16'); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{d}/a.wav', '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', '-compression_level', '0', '-map_metadata', '-1', f'{d}/a.mp3'], check=True)
        b = open(f'{d}/a.mp3', 'rb').read(); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{d}/a.mp3', f'{d}/b.wav'], check=True); y, _ = sf.read(f'{d}/b.wav', always_2d=True); m = int(np.argmax(np.abs(y[:int(.24 * RATE), 0]))) - int(MARK * RATE)
        k = min(len(x), len(y) - m); err = 10 * np.log10(((x[:k] - y[m:m + k]) ** 2).mean() / (x ** 2).mean()); print(f'{s}: {len(x) / RATE:.1f} s, {len(b) / 1e3:.0f} KB, tick found {m} samples late, error {err:.1f} dB')
    mp3[s] = base64.b64encode(b).decode()
json.dump(dict(rate=RATE, mark=MARK, at=at, mp3=mp3), open(OUT, 'w'), separators=(',', ':')); print(OUT, round(os.path.getsize(OUT) / 1e6, 2), 'MB', len(at), 'sounds')
