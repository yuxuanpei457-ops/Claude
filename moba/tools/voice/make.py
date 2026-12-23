"""播报的声音：把 lines.py 里的台词念出来，做成赛场广播的感觉，再打包进 assets/voice.js。

语音模型用 Kokoro 82M（Apache-2.0），经 sherpa-onnx（Apache-2.0）运行，模型文件从 sherpa-onnx 官方发布页的 tts-models 下载。
用法：python make.py 念 模型目录 输出目录 [--sid 52] [--speed 1.12]      念出原声，每条一个 wav
      python make.py 磨 原声目录 输出目录                               压低、加厚、加场馆混响、统一响度
      python make.py 装 成品目录 moba目录                               压成 mp3，写进 assets/voice.js（要有 ffmpeg）
"""
import sys, os, glob, json, base64, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from lines import LINES

SR = 44100


def speak(model, out, sid=52, speed=1.12):
    import sherpa_onnx as so, soundfile as sf
    m = so.OfflineTtsKokoroModelConfig(model=f'{model}/model.onnx', voices=f'{model}/voices.bin', tokens=f'{model}/tokens.txt', data_dir=f'{model}/espeak-ng-data', lexicon=f'{model}/lexicon-us-en.txt,{model}/lexicon-zh.txt')
    T = so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(kokoro=m, num_threads=3), rule_fsts=f'{model}/date-zh.fst,{model}/phone-zh.fst', max_num_sentences=1)); os.makedirs(out, exist_ok=True)
    for k, L in LINES.items():
        for i, t in enumerate(L): a = T.generate(t, sid=sid, speed=speed); sf.write(f'{out}/{k}.{i}.wav', np.array(a.samples, np.float32), a.sample_rate); print(k, i, t, round(len(a.samples) / a.sample_rate, 2), flush=True)


# —————————————————— 赛场广播 ——————————————————
def biquad(x, kind, f, g=0.0, q=.707):
    from scipy.signal import lfilter
    A, w = 10 ** (g / 40), 2 * np.pi * f / SR; c, al = np.cos(w), np.sin(w) / (2 * q); r = 2 * np.sqrt(A) * al
    b, a = {'peak': ([1 + al * A, -2 * c, 1 - al * A], [1 + al / A, -2 * c, 1 - al / A]), 'hp': ([(1 + c) / 2, -(1 + c), (1 + c) / 2], [1 + al, -2 * c, 1 - al]), 'lp': ([(1 - c) / 2, 1 - c, (1 - c) / 2], [1 + al, -2 * c, 1 - al]),
            'low': ([A * ((A + 1) - (A - 1) * c + r), 2 * A * ((A - 1) - (A + 1) * c), A * ((A + 1) - (A - 1) * c - r)], [(A + 1) + (A - 1) * c + r, -2 * ((A - 1) + (A + 1) * c), (A + 1) + (A - 1) * c - r]),
            'high': ([A * ((A + 1) + (A - 1) * c + r), -2 * A * ((A - 1) + (A + 1) * c), A * ((A + 1) + (A - 1) * c - r)], [(A + 1) - (A - 1) * c + r, 2 * ((A - 1) - (A + 1) * c), (A + 1) - (A - 1) * c - r])}[kind]; return lfilter(np.array(b) / a[0], np.array(a) / a[0], x)


def squash(x, th=-24, ratio=3.5, at=.004, rl=.11):
    """压缩：小声的抬起来，大声的按住"""
    e = np.abs(x); ka, kr = np.exp(-1 / (at * SR)), np.exp(-1 / (rl * SR)); s = np.empty_like(e); v = 0.0
    for i, q in enumerate(e): v = q + (v - q) * (ka if q > v else kr); s[i] = v
    return x * 10 ** (np.minimum(0, (th - 20 * np.log10(np.maximum(s, 1e-6))) * (1 - 1 / ratio)) / 20)


def hall(n=1.5, seed=3):
    """场馆的混响：先几下清楚的反射，再一片越来越暗的尾巴"""
    g = np.random.default_rng(seed); N = int(n * SR); t = np.arange(N) / SR; h = np.zeros(N)
    for lo, hi, T in ((180, 700, .62), (700, 2400, .46), (2400, 6500, .26)): w = biquad(biquad(g.standard_normal(N), 'hp', lo), 'lp', hi); h += w * np.exp(-t / T * 2.2) * np.minimum(1, np.maximum(0, t - .034) / .03)
    h /= np.sqrt((h ** 2).sum())
    for d, a in ((.021, .5), (.034, -.42), (.047, .36), (.063, -.28), (.082, .22)): h[int(d * SR)] += a
    return h


def loud(x):
    """响度：只算有声音的地方"""
    y = biquad(biquad(x, 'high', 1500, 4), 'hp', 60); n = int(.1 * SR); p = np.array([(y[i:i + n * 4] ** 2).mean() for i in range(0, max(1, len(y) - n * 4), n)]); return 10 * np.log10(max(1e-9, p[p > p.max() * .1].mean()))


def master(x, sr, down=1.7, H=hall()):
    from scipy.signal import resample_poly, fftconvolve
    from fractions import Fraction
    # 压低：放慢一点点播，嗓子就更粗更沉；念的时候已经先快了一些，两下抵消
    r = Fraction(SR / sr * 2 ** (down / 12)).limit_denominator(400); x = resample_poly(x.astype(float), r.numerator, r.denominator); e = np.where(np.abs(x) > .01)[0]; x = x[max(0, e[0] - 300):e[-1] + 2600]; x[-1200:] *= np.linspace(1, 0, 1200)
    x = biquad(x, 'hp', 68); x /= np.abs(x).max(); x = squash(x); x /= np.abs(x).max()
    x = biquad(x, 'low', 150, 4.5); x = biquad(x, 'peak', 380, -3, 1.0); x = biquad(x, 'peak', 3100, 4, .8); x = biquad(x, 'high', 7500, 3)
    x = np.tanh(x / np.abs(x).max() * 1.9) / np.tanh(1.9); n = len(x); tail = int(.9 * SR); y = np.r_[x, np.zeros(tail)]
    # 叠两份差一点点的自己，声音变厚
    for d, c, a in ((.012, 7, .20), (.019, -8, .17)): k = 2 ** (c / 1200); q = np.interp(np.arange(n) * k, np.arange(n), x, right=0); i = int(d * SR); y[i:i + n] += q * a
    y += fftconvolve(biquad(y, 'hp', 220), H)[:len(y)] * .20; e = np.linspace(1, 0, tail) ** 1.5; y[-tail:] *= e; y *= 10 ** ((-13.5 - loud(y)) / 20); return np.tanh(y * 1.05) / 1.05


if __name__ == '__main__':
    a = sys.argv[1:]; o = {}
    while '--sid' in a or '--speed' in a: k = '--sid' if '--sid' in a else '--speed'; i = a.index(k); o[k[2:]] = (int if k == '--sid' else float)(a[i + 1]); del a[i:i + 2]
    if a[0] == '念': speak(a[1], a[2], **o)
    elif a[0] == '磨':
        import soundfile as sf
        os.makedirs(a[2], exist_ok=True)
        for p in sorted(glob.glob(f'{a[1]}/*.wav')): x, sr = sf.read(p); y = master(x, sr); sf.write(f'{a[2]}/{os.path.basename(p)}', y, SR); print(os.path.basename(p), round(len(y) / SR, 2), '秒 响度', round(loud(y), 1), '峰', round(float(np.abs(y).max()), 2))
    else:
        V = {}
        for k, L in LINES.items():
            for i in range(len(L)): m = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{a[1]}/{k}.{i}.wav', '-ac', '1', '-c:a', 'libmp3lame', '-q:a', '5', '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3', '-'], capture_output=True, check=True).stdout; V.setdefault(k, []).append(base64.b64encode(m).decode())
        p = f'{a[2]}/assets/voice.js'; open(p, 'w').write('// 播报，由 tools/voice 生成\n(window.M=window.M||{}).VOICE=' + json.dumps(V, separators=(',', ':')) + ';\n'); print(sum(map(len, V.values())), '条', os.path.getsize(p) // 1024, 'KB')
