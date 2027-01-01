"""播报的声音：把 lines.py 里的台词念出来，做成赛场广播的感觉，再打包进 assets/voice.js。

嗓子是调出来的，不是哪个真人：语音模型 Kokoro 82M（Apache-2.0）用一串数字描述“谁在说、怎么说”，前一半管嗓音，后一半管语调。
嗓音由三副男声调和成新的一副，中英文都用它；语调分开给，英文用英文的腔调，中文用中文的腔调，所以听起来是同一个人在说两种话。
另外在计算图里改了一处，念的时候就能定音高、放大起伏，连杀越多喊得越高（语气表在 lines.py）。

模型从 sherpa-onnx（Apache-2.0）官方发布页的 tts-models 下载：kokoro-multi-lang-v1_0，再加 kokoro-multi-lang-v1_1 里的 voices.bin。
用法：python make.py 配 v1_0目录 v1_1目录 新模型目录    改计算图，调嗓子
      python make.py 念 新模型目录 试音目录 [第几份/共几份]   每一句都换腔调、换快慢念好几遍
      python make.py 挑 试音目录 原声目录 中文识别 英文识别    用两个语音识别模型听写，挑咬字最准的一遍，接成整句
      python make.py 磨 原声目录 成品目录              压缩、加厚、加场馆混响、统一响度
      python make.py 装 成品目录 moba目录              压成 mp3，写进 assets/voice.js（要有 ffmpeg）
"""
import sys, os, glob, json, base64, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from lines import LINES, MOODS, MOOD

SR = 44100


# —————————————————— 调嗓子 ——————————————————
VOICE = {('0', 14): .42, ('0', 49): .42, ('0', 17): .16}                   # 嗓音：(哪个版本, 第几副): 占多少
TONE = {'en': ((('0', 14), 172), (('0', 16), 125), (('0', 18), 138)), 'zh': ((('1', 62), 129), (('1', 90), 140), (('0', 49), 126), (('0', 52), 127))}      # 语调：(哪一副, 它平时的音高)，排前面的优先
PACE = (1, .92, 1.07)                                                      # 每句试几种快慢


def patch(src):
    """让模型多认四个数：平时的音高、起伏倍数、整体升降、用力。有声的地方才改，清音不动"""
    import onnx
    from onnx import helper as H, numpy_helper as N
    m = onnx.load(f'{src}/model.onnx'); g = m.graph; old = list(g.node)
    def const(name, v, t=np.float32): g.initializer.append(N.from_array(np.array(v, t), name)); return name
    next(i for i in g.input if i.name == 'style').type.tensor_type.shape.dim[1].dim_value = 260
    ax = const('k_ax', [1], np.int64); shape = const('k_shape', [1, 1, 1], np.int64); new = [H.make_node('Slice', ['style', const('k_0', [0], np.int64), const('k_256', [256], np.int64), ax], ['style_in'])]
    for i, k in enumerate(('base', 'span', 'shift', 'push')): new += [H.make_node('Slice', ['style', const(f'k_{k}a', [256 + i], np.int64), const(f'k_{k}b', [257 + i], np.int64), ax], [f'k_{k}c']), H.make_node('Reshape', [f'k_{k}c', shape], [f'k_{k}'])]
    pitch = [H.make_node('Max', ['f0_raw', const('k_one', 1.0)], ['k_1']), H.make_node('Div', ['k_1', 'k_base'], ['k_2']), H.make_node('Pow', ['k_2', 'k_span'], ['k_3']), H.make_node('Mul', ['k_3', 'k_base'], ['k_4']), H.make_node('Mul', ['k_4', 'k_shift'], ['k_5']),
             H.make_node('Greater', ['f0_raw', const('k_40', 40.0)], ['k_v']), H.make_node('Where', ['k_v', 'k_5', 'f0_raw'], ['/F0_proj/Conv_output_0'])]
    push = [H.make_node('Add', ['n_raw', 'k_push'], ['/N_proj/Conv_output_0'])]
    for n in old:
        for j, x in enumerate(n.input):
            if x == 'style': n.input[j] = 'style_in'
        new.append(n)
        if n.name == '/F0_proj/Conv': n.output[0] = 'f0_raw'; new += pitch
        if n.name == '/N_proj/Conv': n.output[0] = 'n_raw'; new += push
    del g.node[:]; g.node.extend(new); return m


def blend(v0, v1, out):
    import onnx
    S = {k: np.fromfile(f'{d}/voices.bin', np.float32).reshape(-1, 510, 256) for k, d in (('0', v0), ('1', v1))}; os.makedirs(out, exist_ok=True)
    who = sum(w * S[k][i] for (k, i), w in VOICE.items())[:, :128]; rows = []
    for hz, span, *_ in MOODS.values():
        for (k, i), base in TONE['en'] + TONE['zh']: rows.append(np.concatenate([who, S[k][i][:, 128:], np.tile(np.array([base, span, hz / base, 0], np.float32), (510, 1))], 1))
    np.stack(rows).astype(np.float32).tofile(f'{out}/voices.bin'); m = patch(v0); meta = {'style_dim': '510,1,260', 'n_speakers': str(len(rows))}
    for p in m.metadata_props: p.value = meta.get(p.key, p.value)
    onnx.save(m, f'{out}/model.onnx')
    for f in os.listdir(v0):
        if not os.path.lexists(f'{out}/{f}'): os.symlink(os.path.abspath(f'{v0}/{f}'), f'{out}/{f}')


def parts():
    """每条台词拆成英文段和中文段"""
    for k, L in LINES.items():
        for i, t in enumerate(L):
            cut = next(j for j, c in enumerate(t) if ord(c) > 255)
            for lang, x in (('en', t[:cut].strip()), ('zh', t[cut:])):
                if x: yield f'{k}.{i}', lang, x, MOOD[k]


def speak(model, out, part='1/1'):
    import sherpa_onnx as so, soundfile as sf
    m = so.OfflineTtsKokoroModelConfig(model=f'{model}/model.onnx', voices=f'{model}/voices.bin', tokens=f'{model}/tokens.txt', data_dir=f'{model}/espeak-ng-data', lexicon=f'{model}/lexicon-us-en.txt,{model}/lexicon-zh.txt')
    T = so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(kokoro=m, num_threads=2), rule_fsts=f'{model}/date-zh.fst,{model}/phone-zh.fst', max_num_sentences=1)); os.makedirs(out, exist_ok=True); names, n0, n = list(MOODS), len(TONE['en']), len(TONE['en']) + len(TONE['zh']); a, b = map(int, part.split('/'))
    for q, (key, lang, text, mood) in enumerate(parts()):
        if q % b != a - 1: continue
        for v in range(len(TONE[lang])):
            for p in PACE:
                y = T.generate(text, sid=names.index(mood) * n + (n0 if lang == 'zh' else 0) + v, speed=MOODS[mood][3 if lang == 'zh' else 2] * p); x = np.array(y.samples, np.float32); sr = y.sample_rate; e = np.where(np.abs(x) > .012)[0]; x = x[max(0, e[0] - 240):e[-1] + 1400]; x[-1000:] *= np.linspace(1, 0, 1000); r = x[np.abs(x) > .02]
                x = x * .1 / np.sqrt((r ** 2).mean()); sf.write(f'{out}/{key}.{lang}.{v}.{p}.wav', x * min(1, .97 / np.abs(x).max()), sr)
        print(key, lang, text, flush=True)


def pick(src, out, zh, en):
    """听写一遍，和原文比：中文比拼音（声调错算小错），英文比单词。同样准的，选排在前面的腔调和正常快慢"""
    import sherpa_onnx as so, soundfile as sf, difflib, re
    from pypinyin import lazy_pinyin, Style
    Z = so.OfflineRecognizer.from_sense_voice(model=f'{zh}/model.int8.onnx', tokens=f'{zh}/tokens.txt', language='zh', num_threads=2); w = glob.glob(f'{en}/*-encoder.int8.onnx')[0][:-len('encoder.int8.onnx')]
    E = so.OfflineRecognizer.from_whisper(encoder=w + 'encoder.int8.onnx', decoder=w + 'decoder.int8.onnx', tokens=w + 'tokens.txt', num_threads=2, tail_paddings=200); os.makedirs(out, exist_ok=True); done = {}
    def hear(R, x, sr): s = R.create_stream(); s.accept_waveform(sr, x); R.decode_stream(s); return s.result.text
    def far(a, b): return 1 - difflib.SequenceMatcher(None, a, b, autojunk=False).ratio()
    han = lambda t: ''.join(c for c in t if '\u4e00' <= c <= '\u9fff')
    for key, lang, text, mood in parts():
        best = None
        for v in range(len(TONE[lang])):
            for j, p in enumerate(PACE):
                f = f'{src}/{key}.{lang}.{v}.{p}.wav'
                if not os.path.exists(f): continue
                x, sr = sf.read(f, dtype='float32')
                if lang == 'zh': t = hear(Z, x, sr); a, b = han(text), han(t); d = far(lazy_pinyin(a), lazy_pinyin(b)) + .3 * far(lazy_pinyin(a, style=Style.TONE3), lazy_pinyin(b, style=Style.TONE3))
                else: t = hear(E, x, sr); g = lambda q: re.sub('[^a-z]', '', q.lower()); d = far(g(text), g(t))
                c = (round(d + .012 * v + .006 * j, 4), v, p, t.strip(), x, sr)
                if best is None or c[:3] < best[:3]: best = c
        print(key, lang, text, '→', best[3], best[:3], flush=True); done.setdefault(key, []).append(best)
    for key, c in done.items():
        sr = c[0][5]; w = []
        for q in c: y = q[4].copy(); y[:140] *= np.linspace(0, 1, 140); w += [y, np.zeros(int(.11 * sr), np.float32)]      # 开头淡入一点点，接缝处才没有“嗒”的一声
        sf.write(f'{out}/{key}.wav', np.concatenate(w[:-1]), sr)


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


def master(x, sr, down=.8, H=hall()):
    from scipy.signal import resample_poly, fftconvolve
    from fractions import Fraction
    # 稍微放慢一点点播，嗓子更粗更沉
    r = Fraction(SR / sr * 2 ** (down / 12)).limit_denominator(400); x = resample_poly(x.astype(float), r.numerator, r.denominator); e = np.where(np.abs(x) > .01)[0]; x = x[max(0, e[0] - 300):e[-1] + 2600]; x[-1200:] *= np.linspace(1, 0, 1200)
    x = biquad(x, 'hp', 68); x /= np.abs(x).max(); x = squash(x); x /= np.abs(x).max()
    x = biquad(x, 'low', 150, 4.5); x = biquad(x, 'peak', 380, -3, 1.0); x = biquad(x, 'peak', 3100, 4, .8); x = biquad(x, 'high', 7500, 3)
    x = np.tanh(x / np.abs(x).max() * 1.9) / np.tanh(1.9); n = len(x); tail = int(.9 * SR); y = np.r_[x, np.zeros(tail)]
    # 叠两份差一点点的自己，声音变厚
    for d, c, a in ((.012, 7, .20), (.019, -8, .17)): k = 2 ** (c / 1200); q = np.interp(np.arange(n) * k, np.arange(n), x, right=0); i = int(d * SR); y[i:i + n] += q * a
    y += fftconvolve(biquad(y, 'hp', 220), H)[:len(y)] * .16; e = np.linspace(1, 0, tail) ** 1.5; y[-tail:] *= e; y *= 10 ** ((-13.5 - loud(y)) / 20); return np.tanh(y * 1.05) / 1.05


if __name__ == '__main__':
    a = sys.argv[1:]
    if a[0] == '配': blend(a[1], a[2], a[3])
    elif a[0] == '念': speak(*a[1:4])
    elif a[0] == '挑': pick(*a[1:5])
    elif a[0] == '磨':
        import soundfile as sf
        os.makedirs(a[2], exist_ok=True)
        for p in sorted(glob.glob(f'{a[1]}/*.wav')): x, sr = sf.read(p); y = master(x, sr); sf.write(f'{a[2]}/{os.path.basename(p)}', y, SR); print(os.path.basename(p), round(len(y) / SR, 2), '秒 响度', round(loud(y), 1), '峰', round(float(np.abs(y).max()), 2))
    elif a[0] == '装':
        V = {}
        for k, L in LINES.items():
            for i in range(len(L)): m = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{a[1]}/{k}.{i}.wav', '-ac', '1', '-c:a', 'libmp3lame', '-q:a', '5', '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3', '-'], capture_output=True, check=True).stdout; V.setdefault(k, []).append(base64.b64encode(m).decode())
        p = f'{a[2]}/assets/voice.js'; open(p, 'w').write('// 播报，由 tools/voice 生成\n(window.M=window.M||{}).VOICE=' + json.dumps(V, separators=(',', ':')) + ';\n'); print(sum(map(len, V.values())), '条', os.path.getsize(p) // 1024, 'KB')
