"""Sound for The shots nobody remembers (sound effects re-used from The Doer, ElevenLabs): an empty gym; every early shot its own
release flick and a clank, backboard or swish, the ball bouncing away; through the time-lapse the shots run into a rapid stream
under a riser while the crowd swells in; silence for the last shot (a heartbeat of air), the swish, the crowd erupts, a warm swell.
python3 mix.py OUT.wav"""
import json, os, subprocess, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); TL = json.load(open(os.path.join(HERE, 'timeline.json')))
SR = 48000; N = int(TL['duration'] * SR); mix = np.zeros((N, 2), np.float32); _c = {}
def load(n):
    if n not in _c:
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(HERE, 'sfx', n + '.mp3'), '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
        x = np.frombuffer(raw, np.float32).reshape(-1, 2).copy(); _c[n] = x / (np.abs(x).max() + 1e-9)
    return _c[n].copy()
def put(x, t, g):
    i0 = int(t * SR); k = min(len(x), N - i0); s = max(0, -i0)
    if k > s: mix[i0 + s:i0 + k] += x[s:k] * g
def place(n, t, g, dur=None, fi=0.005, fo=0.2, loop=False, rate=1.0):
    x = load(n)
    if rate != 1.0: m = len(x); idx = np.arange(0, m - 1, rate); i0 = idx.astype(int); f = (idx - i0)[:, None]; x = x[i0] * (1 - f) + x[np.minimum(i0 + 1, m - 1)] * f
    if loop and dur: x = np.tile(x, (int(dur * SR) // len(x) + 1, 1))
    x = x[:int(dur * SR)] if dur else x; m = len(x); a, b = int(fi * SR), int(fo * SR)
    if a: x[:a] *= np.linspace(0, 1, min(a, m))[:, None]
    if b and b < m: x[-b:] *= np.linspace(1, 0, b)[:, None]
    put(x, t, g)
rng = np.random.default_rng(3)
lap0, lap1 = TL['lapse']; fin = TL['final']; land = fin + TL['finalFlight']
gym = load('gym'); gym = np.tile(gym, (N // len(gym) + 1, 1))[:N]; mix += gym * 0.3
shots = TL['shots']
for i, (tr, e) in enumerate(shots):
    gap = shots[i + 1][0] - tr if i + 1 < len(shots) else 1; dens = min(1.0, (gap / 0.4) ** 0.7); ta = tr + 0.95; r = 0.92 + 0.16 * rng.random()
    if gap < 0.06 and i % 3: continue
    place('flick', tr - 0.02, 0.35 * dens + 0.05, rate=r)
    if abs(e) < 0.05: place('swish' if i % 2 else 'swish2', ta - 0.05, 0.6 * dens + 0.1, rate=r)
    elif e < 0: place('rim', ta - 0.03, 0.75 * dens + 0.12, rate=r)
    else: place('board', ta - 0.03, 0.7 * dens + 0.1, rate=r)
    if dens > 0.3: place('bounce', ta + 0.45, 0.3 * dens, dur=1.1, rate=r)
place('rapid', lap0 + 1.2, 0.45, dur=lap1 - lap0 - 1.0, fi=0.6, fo=0.5)
place('riser', lap0 + 0.5, 0.45, dur=lap1 - lap0, fi=0.6, fo=0.4)
place('crowd', TL['fill'][0] + 1.5, 0.3, dur=fin - TL['fill'][0] - 1.4, fi=1.5, fo=0.6, loop=True)
# the last shot: hush, release, a long breath of air, the swish, the arena
place('whoosh', fin - 0.05, 0.35, fi=0.1, fo=0.6)
place('flick', fin - 0.02, 0.5)
place('swish', land - 0.05, 0.95)
place('crowd', land + 0.02, 0.75, dur=TL['duration'] - land, fi=0.05, fo=1.2, loop=True)
place('boom', land, 0.5, fo=1.2)
place('swell', land + 0.4, 0.65, fi=0.6, fo=1.8)
mix = mix / (np.abs(mix).max() + 1e-9) * 0.89
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_s16le', sys.argv[1]], input=mix.astype(np.float32).tobytes(), check=True); print('mix ok')
