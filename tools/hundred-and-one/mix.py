"""Sound for 101 (ElevenLabs sound effects in sfx/): a clang for every blow, running into continuous hammering; his breath when he
stops; the rock creaking inside while we look; a slow lift, the 101st clang, the split, a boom and a warm swell.   python3 mix.py OUT.wav"""
import json, os, subprocess, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); TL = json.load(open(os.path.join(HERE, 'timeline.json')))
SR = 48000; N = int(TL['duration'] * SR); mix = np.zeros((N, 2), np.float32); _c = {}
def load(n):
    if n not in _c:
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(HERE, 'sfx', n + '.mp3'), '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
        x = np.frombuffer(raw, np.float32).reshape(-1, 2).copy(); _c[n] = x / (np.abs(x).max() + 1e-9)
    return _c[n].copy()
def env(x, fi, fo):
    m = len(x); a, b = int(fi * SR), int(fo * SR)
    if a: x[:a] *= np.linspace(0, 1, min(a, m))[:, None]
    if b and b < m: x[-b:] *= np.linspace(1, 0, b)[:, None]
    return x
def put(x, t, g):
    i0 = int(t * SR); k = min(len(x), N - i0)
    if k > 0 and i0 >= 0: mix[i0:i0 + k] += x[:k] * g
def place(n, t, g, dur=None, fi=0.005, fo=0.2, loop=False):
    x = load(n)
    if loop and dur: x = np.tile(x, (int(dur * SR) // len(x) + 1, 1))
    x = x[:int(dur * SR)] if dur else x; put(env(x, fi, fo), t, g)
def pitched(n, rate):
    x = load(n); m = len(x); idx = np.arange(0, m - 1, rate); i0 = idx.astype(int); f = (idx - i0)[:, None]
    return x[i0] * (1 - f) + x[np.minimum(i0 + 1, m - 1)] * f
S = TL['strikes']; last = TL['last']; r0, r1 = TL['rest']; x0, x1 = TL['xray']
place('room', 0, 0.35, dur=TL['duration'], fi=0.3, fo=1.0, loop=True)
rng = np.random.default_rng(5)
for i, t in enumerate(S):
    gap = S[i + 1] - t if i + 1 < len(S) else 1
    if gap > 0.09 or i % 4 == 0:   # every blow while you can count them; a sparse layer once it's a blur
        x = pitched('clang' if i % 2 else 'clang2', 0.9 + 0.2 * rng.random()); put(env(x[:int(0.9 * SR)], 0.002, 0.3), t - 0.01, 0.8 if gap > 0.09 else 0.35)
fast0 = next(t for i, t in enumerate(S) if i + 1 < len(S) and S[i + 1] - t < 0.09); fast1 = S[-8]
place('hammering', fast0, 0.75, dur=fast1 - fast0 + 0.2, fi=0.15, fo=0.25, loop=True)
place('breath', r0, 0.5, dur=x1 - r0 + 0.3, fi=0.2, fo=0.6, loop=True)
place('creak', x0 + 0.1, 0.6, dur=x1 - x0, fi=0.3, fo=0.5)
place('shimmer', x0 + 0.2, 0.35, dur=x1 - x0, fi=0.5, fo=0.6)
place('whoosh', last - 0.45, 0.35, fi=0.1, fo=0.3)
put(env(pitched('clang', 0.8)[:int(1.2 * SR)], 0.002, 0.5), last - 0.01, 1.0)
place('split', last + 0.02, 0.95, fo=0.8)
place('boom', last, 0.7, fo=1.4)
place('swell', last + 0.3, 0.7, fi=0.5, fo=1.8)
mix = mix / (np.abs(mix).max() + 1e-9) * 0.89
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_s16le', sys.argv[1]], input=mix.astype(np.float32).tobytes(), check=True); print('mix ok')
