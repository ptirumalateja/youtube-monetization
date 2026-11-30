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
pro = []; t, gap, k = TL['pro0'], 0.3, 0
while t < TL['pro1']: pro.append(t); t += gap; gap = max(0.012, gap * 0.82); k += 1
fl = {'P': 0.82, 'D': 0.82, 'C': 1.05}; pan = {'P': -0.35, 'D': 0.35, 'C': 0.5}
for j, (kk, tr, e) in enumerate(shots):
    ta = tr + fl[kk]
    if j == 1: place('rim', ta - 0.03, 1.0); place('board', ta - 0.02, 0.45); place('bounce', ta + 0.45, 0.45, dur=1.2, pan=pan[kk]); continue   # the hook: the first sound is a hard clank
    if abs(e) < 0.05: place('swish', ta - 0.05, 0.8, pan=pan[kk]); place('bounce', ta + 0.35, 0.3, dur=1.0, pan=pan[kk])
    elif e < 0: place('rim', ta - 0.03, 0.7, pan=pan[kk]); place('bounce', ta + 0.5, 0.35, dur=1.2, pan=pan[kk])
    else: place('board', ta - 0.03, 0.7, pan=pan[kk]); place('bounce', ta + 0.6, 0.35, dur=1.2, pan=pan[kk])
# Curry: every shot gets its own catch, release flick and swish (pitch and level varied), thinning as they pile up; a riser under the acceleration
def pitched(n, rate):
    x = load(n); m = len(x); idx = np.arange(0, m - 1, rate); i0 = idx.astype(int); f = (idx - i0)[:, None]
    return x[i0] * (1 - f) + x[np.minimum(i0 + 1, m - 1)] * f
def put(x, t, g, p=0.0):
    x = x.copy(); x[:, 0] *= 1 - max(0, p); x[:, 1] *= 1 + min(0, p); i0 = int(t * SR); k = min(len(x), N - i0)
    if k > 0 and i0 >= 0: mix[i0:i0 + k] += x[:k] * g
rng = np.random.default_rng(3)
for i, tr in enumerate(pro):
    gap = (pro[i + 1] - tr) if i + 1 < len(pro) else 0.02; dens = min(1.0, (gap / 0.25) ** 0.6)
    r = 0.92 + 0.16 * rng.random(); p = 0.35 + 0.3 * rng.random()
    if gap > 0.06: put(pitched('catch', r), tr - 0.12, 0.35 * dens, p)
    put(pitched('flick', r), tr - 0.02, 0.45 * dens + 0.08, p)
    if i % 31 != 17: put(pitched('swish2' if i % 2 else 'swish', r), tr + fl['C'] - 0.05, 0.6 * dens + 0.12, p)
    else: put(pitched('rim', r), tr + fl['C'] - 0.03, 0.4, p)
place('riser', TL['pro0'] + 0.3, 0.55, dur=TL['pro1'] - TL['pro0'] - 0.1, fi=0.4, fo=0.3, pan=0.3)
place('rapid', pro[0] + 1.6, 0.45, dur=TL['pro1'] + fl['C'] - pro[0] - 1.6, fi=0.6, fo=0.4, pan=0.4)
place('tick', 1.0, 0.35, dur=TL['perfRelease'] - 1.0, fi=0.4, fo=0.4, pan=-0.35)
# twenty years: one clock tick per year as the counter rolls, faster and higher as it goes
def tick(t, f, g):
    m = int(0.06 * SR); tt = np.arange(m) / SR; env = np.exp(-tt * 90)
    x = (np.sin(2 * np.pi * f * tt) * 0.6 + np.sin(2 * np.pi * f * 2.7 * tt) * 0.3 + np.random.default_rng(int(f)).normal(0, 0.25, m)) * env
    put(np.stack([x, x], 1).astype(np.float32), t, g)
y0, y1 = TL['years']; prev = None
for f in range(int(y0 * TL['fps']), int(y1 * TL['fps'])):
    tt = f / TL['fps']; u = min(1, max(0, (tt - y0) / (y1 - 0.3 - y0))); n = max(1, min(20, 1 + int(19 * u ** 0.6 + 1e-6)))
    if n != prev: tick(tt, 1500 + 60 * n, 0.5); prev = n
place('whoosh', TL['years'][1] - 0.25, 0.4, fi=0.05, fo=0.5)
# the arena wakes up: a clunk as each bank of lights comes on, a boom as twenty years land, then the crowd
y0, y1 = TL['years']; ons = [y0 + 0.15 + j * 0.12 for j in (2, 3)] + [y0 + r * (y1 - 0.3 - y0) / 6 for r in range(6)]
for i, ton in enumerate(sorted(ons)): put(pitched('clunk', 0.9 + 0.05 * i), ton, 0.32, -0.3 + 0.08 * i)
place('boom', y1 - 0.02, 0.85, fi=0.003, fo=1.0)
place('crowd', y1 - 0.3, 0.38, dur=TL['card'] - y1 + 1.2, fi=0.8, fo=1.0)
place('whoosh', TL['reveal0'] - 0.1, 0.6, fi=0.1, fo=0.6)
place('swell', TL['card'] - 0.2, 0.75, fi=0.4, fo=1.2)
place('swell', TL['card'] + 1.6, 0.4, fi=0.3, fo=1.0)   # lifts under '...of never skipping practice.'
mix = mix / (np.abs(mix).max() + 1e-9) * 0.89
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_s16le', sys.argv[1]], input=mix.astype(np.float32).tobytes(), check=True); print('mix ok', len(pro), 'pro shots')
