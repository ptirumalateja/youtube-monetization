"""Sound for The Doer (ElevenLabs sound effects in sfx/). Every shot lands its own sound at the rim (swish / clank / backboard),
misses bounce on the floor; a soft clock while the perfectionist calculates; a whoosh as the camera pulls back; the pro's shots
start one by one and run into a continuous stream of swishes; a warm swell under the end card.   python3 mix.py OUT.wav"""
import json, os, subprocess, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); TL = json.load(open(os.path.join(HERE, 'timeline.json')))
SR = 48000; N = int(TL['duration'] * SR); mix = np.zeros((N, 2), np.float32); _c = {}
def load(n):
    if n not in _c:
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(HERE, 'sfx', n + '.mp3'), '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
        x = np.frombuffer(raw, np.float32).reshape(-1, 2).copy(); _c[n] = x / (np.abs(x).max() + 1e-9)
    return _c[n].copy()
def place(n, t, g, dur=None, fi=0.005, fo=0.2, pan=0.0):
    x = load(n); x = x[:int(dur * SR)] if dur else x; m = len(x); a, b = int(fi * SR), int(fo * SR)
    if a: x[:a] *= np.linspace(0, 1, a)[:, None]
    if b and b < m: x[-b:] *= np.linspace(1, 0, b)[:, None]
    x[:, 0] *= 1 - max(0, pan); x[:, 1] *= 1 + min(0, pan)
    i0 = int(t * SR); k = min(m, N - i0)
    if k > 0 and i0 >= 0: mix[i0:i0 + k] += x[:k] * g
gym = load('gym'); gym = np.tile(gym, (N // len(gym) + 1, 1))[:N]; mix += gym * 0.3
# shots (same schedule as scene.js)
shots = [('P', TL['perfRelease'], 0.0)] + [('D', TL['doer0'] + i * TL['doerGap'], e) for i, e in enumerate(TL['doerErr'])]
pro = []; t, gap, k = TL['pro0'], 0.42, 0
while t < TL['pro1']: pro.append(t); t += gap; gap = max(0.045, gap * 0.86); k += 1
fl = {'P': 0.82, 'D': 0.82, 'C': 1.05}; pan = {'P': -0.35, 'D': 0.35, 'C': 0.5}
for kk, tr, e in shots:
    ta = tr + fl[kk]
    if abs(e) < 0.05: place('swish', ta - 0.05, 0.8, pan=pan[kk]); place('bounce', ta + 0.35, 0.3, dur=1.0, pan=pan[kk])
    elif e < 0: place('rim', ta - 0.03, 0.7, pan=pan[kk]); place('bounce', ta + 0.5, 0.35, dur=1.2, pan=pan[kk])
    else: place('board', ta - 0.03, 0.7, pan=pan[kk]); place('bounce', ta + 0.6, 0.35, dur=1.2, pan=pan[kk])
for i, tr in enumerate(pro[:9]): place('swish', tr + fl['C'] - 0.05, 0.6, pan=0.5)
place('rapid', pro[9] + fl['C'] - 0.1, 0.75, dur=TL['pro1'] + fl['C'] - pro[9], fi=0.3, fo=0.4, pan=0.4)
place('tick', 0.8, 0.35, dur=TL['perfRelease'] - 0.8, fi=0.4, fo=0.4, pan=-0.35)
place('whoosh', TL['reveal0'] - 0.1, 0.6, fi=0.1, fo=0.6)
place('swell', TL['card'] - 0.2, 0.75, fi=0.4, fo=1.2)
mix = mix / (np.abs(mix).max() + 1e-9) * 0.89
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_s16le', sys.argv[1]], input=mix.astype(np.float32).tobytes(), check=True); print('mix ok', len(pro), 'pro shots')
