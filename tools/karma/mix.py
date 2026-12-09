"""Sound for Karma: a synthesized wooden clack for every domino (pitch and level varied, panned round the ring), a riser as the chain
comes back toward him, a body-and-stool thud when it lands, a boom and a warm swell; room tone under it all. Re-used sound effects in
sfx/ (ElevenLabs, generated for earlier reels).   python3 mix.py OUT.wav"""
import json, math, os, subprocess, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); TL = json.load(open(os.path.join(HERE, 'timeline.json')))
SR = 48000; N = int(TL['duration'] * SR); mix = np.zeros((N, 2), np.float32); _c = {}
def load(n):
    if n not in _c:
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(HERE, 'sfx', n + '.mp3'), '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
        x = np.frombuffer(raw, np.float32).reshape(-1, 2).copy(); _c[n] = x / (np.abs(x).max() + 1e-9)
    return _c[n].copy()
def put(x, t, g):
    i0 = int(t * SR); k = min(len(x), N - i0)
    if k > 0 and i0 >= 0: mix[i0:i0 + k] += x[:k] * g
def place(n, t, g, dur=None, fi=0.005, fo=0.2, loop=False, rate=1.0):
    x = load(n)
    if rate != 1.0: m = len(x); idx = np.arange(0, m - 1, rate); i0 = idx.astype(int); f = (idx - i0)[:, None]; x = x[i0] * (1 - f) + x[np.minimum(i0 + 1, m - 1)] * f
    if loop and dur: x = np.tile(x, (int(dur * SR) // len(x) + 1, 1))
    x = x[:int(dur * SR)] if dur else x; m = len(x); a, b = int(fi * SR), int(fo * SR)
    if a: x[:a] *= np.linspace(0, 1, min(a, m))[:, None]
    if b and b < m: x[-b:] *= np.linspace(1, 0, b)[:, None]
    put(x, t, g)
rng = np.random.default_rng(4)
def clack(f0, dur=0.09):   # hollow wooden knock: a damped resonance plus a click of noise
    m = int(dur * SR); t = np.arange(m) / SR
    x = (np.sin(2 * np.pi * f0 * t) * 0.7 + np.sin(2 * np.pi * f0 * 2.31 * t) * 0.35 + np.sin(2 * np.pi * f0 * 3.9 * t) * 0.15) * np.exp(-t * 55)
    x += rng.normal(0, 1, m) * np.exp(-t * 400) * 0.6; return x
n = TL['n']; hitT = TL['hit']
place('room', 0, 0.35, dur=TL['duration'], fi=0.3, fo=1.0, loop=True)
for i, (tf, d) in enumerate(zip(TL['fall'], TL['tf'])):
    land = tf + d * math.sqrt(0.24 / 1.15) * 1.6   # when it knocks the next / hits the floor pile
    ph = math.pi / 2 + i / n * 2 * math.pi; pan = math.cos(ph) * 0.7
    x = clack(380 + 140 * rng.random()) * (0.75 + 0.25 * rng.random()); L, R = x * (1 - max(0, pan)), x * (1 + min(0, pan))
    put(np.stack([L, R], 1).astype(np.float32), tf + 0.02, 0.55 if i else 0.75)
    x = clack(220 + 60 * rng.random(), 0.14) * 0.6; put(np.stack([x * (1 - max(0, pan)), x * (1 + min(0, pan))], 1).astype(np.float32), land, 0.4)
place('riser', TL['fall'][-10], 0.5, dur=hitT - TL['fall'][-10] + 0.1, fi=0.5, fo=0.1)
place('bounce', hitT + 0.55, 0.8, rate=0.7, fo=0.4)
place('boom', hitT + 0.5, 0.6, fo=1.4)
place('whoosh', hitT + 0.1, 0.3, fi=0.05, fo=0.3)
place('swell', hitT + 0.8, 0.7, fi=0.6, fo=1.8)
mix = mix / (np.abs(mix).max() + 1e-9) * 0.89
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_s16le', sys.argv[1]], input=mix.astype(np.float32).tobytes(), check=True); print('mix ok')
