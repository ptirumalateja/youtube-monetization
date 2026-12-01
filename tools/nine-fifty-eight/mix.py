"""Sound for 9.58 (ElevenLabs sound effects in sfx/): the crowd hushes, the gun, spikes on the track under a rising roar, shutters and a
boom at 9.58; then the stadium is sucked away into a quiet night track, one runner's footsteps, a warm swell.   python3 mix.py OUT.wav"""
import json, os, subprocess, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); TL = json.load(open(os.path.join(HERE, 'timeline.json')))
SR = 48000; N = int(TL['duration'] * SR); mix = np.zeros((N, 2), np.float32); _c = {}
def load(n):
    if n not in _c:
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(HERE, 'sfx', n + '.mp3'), '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
        x = np.frombuffer(raw, np.float32).reshape(-1, 2).copy(); _c[n] = x / (np.abs(x).max() + 1e-9)
    return _c[n].copy()
def place(n, t, g, dur=None, fi=0.005, fo=0.2, loop=False):
    x = load(n)
    if loop and dur: x = np.tile(x, (int(dur * SR) // len(x) + 1, 1))
    x = x[:int(dur * SR)] if dur else x; m = len(x); a, b = int(fi * SR), int(fo * SR)
    if a: x[:a] *= np.linspace(0, 1, a)[:, None]
    if b and b < m: x[-b:] *= np.linspace(1, 0, b)[:, None]
    i0 = int(t * SR); k = min(m, N - i0)
    if k > 0 and i0 >= 0: mix[i0:i0 + k] += x[:k] * g
def pitched(n, rate):
    x = load(n); m = len(x); idx = np.arange(0, m - 1, rate); i0 = idx.astype(int); f = (idx - i0)[:, None]
    return x[i0] * (1 - f) + x[np.minimum(i0 + 1, m - 1)] * f
def put(x, t, g):
    i0 = int(t * SR); k = min(len(x), N - i0)
    if k > 0 and i0 >= 0: mix[i0:i0 + k] += x[:k] * g
# race time, as scene.js: faster than life, slowing through the finish
g = TL['gun']; r0, r1, lo = TL['slow']; rt = 0; fin = None; dt = 1 / 600; tt = g
while fin is None: rate = TL['rate'] if rt < r0 else TL['rate'] + (lo - TL['rate']) * min(1, (rt - r0) / (r1 - r0)); rt += rate * dt; tt += dt; fin = tt if rt >= 9.58 else None
d0, d1 = TL['dark']; f0, f1 = TL['fly']; b0, b1 = TL['back']
env = np.ones(N, np.float32); ts = np.arange(N) / SR
slowm = np.clip((ts - (fin - 0.9)) / 0.5, 0, 1) * 0.55; env -= slowm; env *= np.clip(1 - (ts - d0) / (d1 - d0), 0, 1)   # muffled through the slow motion, cut by the dark
race = np.zeros((N, 2), np.float32); keep = mix; mix = race
place('roar', g + 0.25, 0.6, dur=d1 - g, fi=1.0, fo=0.1, loop=True)
x = pitched('spikes', 1.45); x = np.tile(x, (int((fin - g) * SR) // len(x) + 2, 1)); put(x[:int((d1 - g) * SR)], g + 0.15, 0.55)
mix = keep + race * env[:, None]
place('hush', 0.0, 0.45, dur=g + 0.05, fi=0.0, fo=0.05)
place('gun', g - 0.01, 0.6, fo=0.8)
place('flash', fin - 0.5, 0.5, fo=0.6); place('flash', fin + 0.3, 0.4, fo=0.6)
place('boom', fin - 0.02, 0.75, fo=1.2)
# the years: a quiet night, one soft clock tick per lamp passed, distant footsteps
place('night', d1, 0.5, dur=b1 - d1 + 0.3, fi=0.6, fo=0.6, loop=True)
place('lone', f0, 0.28, dur=f1 - f0, fi=0.6, fo=0.5, loop=True)
def tick(t, f, gn):
    m = int(0.06 * SR); tt_ = np.arange(m) / SR; e = np.exp(-tt_ * 90)
    x = (np.sin(2 * np.pi * f * tt_) * 0.6 + np.sin(2 * np.pi * f * 2.7 * tt_) * 0.3) * e; put(np.stack([x, x], 1).astype(np.float32), t, gn)
x0, x1, GAP = -22 - (TL['years'] + 1.2) * 12, -46, 12; prev = None
for k in range(int(f0 * 600), int(f1 * 600)):
    t_ = k / 600; u = min(1, max(0, (t_ - f0) / (f1 - f0))); u = (u * u * (3 - 2 * u)) ** 1.25; cx = x0 + (x1 - x0) * u
    yr = next((2009 - j for j in range(10, 0, -1) if -22 - j * GAP > cx + 1), None)
    if yr and yr != prev: tick(t_, 1400 + 60 * (yr - 1999), 0.45); prev = yr
place('whoosh', b0 - 0.2, 0.4, fi=0.05, fo=0.6)
place('flash', b0 + 0.5, 0.25, fo=0.6)
place('hush', b0 + 0.2, 0.35, dur=TL['duration'] - b0 - 0.2, fi=0.4, fo=0.3)
place('swell', TL['capD'][0] - 0.3, 0.6, fi=0.5, fo=1.5)
mix = mix / (np.abs(mix).max() + 1e-9) * 0.89
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_s16le', sys.argv[1]], input=mix.astype(np.float32).tobytes(), check=True); print('mix ok')
