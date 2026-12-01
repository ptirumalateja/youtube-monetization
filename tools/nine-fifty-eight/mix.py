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
g, fin, f0, f1 = TL['gun'], TL['gun'] + 9.58, TL['fade'][0], TL['fade'][1]
place('hush', 0.0, 0.45, dur=g + 0.05, fi=0.0, fo=0.05)
place('gun', g - 0.01, 0.6, fo=0.8)
place('roar', g + 0.25, 0.6, dur=f1 - g - 0.25, fi=1.2, fo=f1 - f0 + 0.4, loop=True)
place('spikes', g + 0.15, 0.55, dur=fin - g + 0.6, fi=0.1, fo=0.8, loop=True)
place('flash', fin - 0.35, 0.45, fo=0.6); place('flash', fin + 0.5, 0.35, fo=0.6)
place('boom', fin - 0.02, 0.7, fo=1.2)
place('whoosh', f0 - 0.1, 0.45, fi=0.05, fo=0.6)
place('night', f0 + 0.3, 0.5, dur=TL['duration'] - f0 - 0.3, fi=1.0, fo=0.8, loop=True)
place('lone', f1 - 0.2, 0.35, dur=TL['duration'] - f1 + 0.2, fi=0.8, fo=0.8, loop=True)
place('swell', TL['capD'][0] - 0.3, 0.6, fi=0.5, fo=1.5)
mix = mix / (np.abs(mix).max() + 1e-9) * 0.89
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_s16le', sys.argv[1]], input=mix.astype(np.float32).tobytes(), check=True); print('mix ok')
