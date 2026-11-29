"""Sound for Planet Trip (ElevenLabs sound effects in sfx/): a soft space drone, the rockets launching together, a crystal
chime as each rocket lands (a little lower for each farther planet), a warm swell under the end card.
  python3 mix.py OUT.wav"""
import json, math, os, subprocess, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from overlay import TR, arrive_at
SR = 48000; N = int(TR['duration'] * SR)
def load(n, rate=1.0):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(HERE, 'sfx', n + '.mp3'), '-ac', '2', '-ar', str(int(SR / rate)), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).reshape(-1, 2).copy(); return x / (np.abs(x).max() + 1e-9)
mix = np.zeros((N, 2), np.float32)
def place(x, t, g, fi=0.01, fo=0.3):
    x = x.copy(); n = len(x); a, b = int(fi * SR), int(fo * SR)
    if a: x[:a] *= np.linspace(0, 1, a)[:, None]
    if b and b < n: x[-b:] *= np.linspace(1, 0, b)[:, None]
    i0 = int(t * SR); m = min(n, N - i0)
    if m > 0: mix[i0:i0 + m] += x[:m] * g
hum = load('hum'); hum = np.tile(hum, (N // len(hum) + 1, 1))[:N]
env = np.interp(np.arange(N) / SR, [0, 0.8, TR['card'], TR['duration']], [0, 1, 1, 0.7])[:, None]
mix += hum * env * 0.28
place(load('launch'), TR['launch'] - 0.15, 0.7, 0.02, 1.0)
for i, r in enumerate(TR['rows']):
    place(load('chime', rate=1.0 + 0.06 * (3.5 - i) / 3.5), arrive_at(r['hours']), 0.42, 0.005, 0.6)
place(load('final'), TR['card'] - 0.2, 0.75, 0.3, 1.2)
pk = np.abs(mix).max(); mix = mix / pk * 0.89
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_s16le', sys.argv[1]], input=mix.astype(np.float32).tobytes(), check=True)
print('mix', N / SR, 's')
