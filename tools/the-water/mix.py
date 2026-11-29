"""Sound for The Water You're In (ElevenLabs sound effects in sfx/, generated for this reel).  python3 mix.py OUT.wav"""
import json, os, subprocess, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); TL = json.load(open(os.path.join(HERE, 'timeline.json')))
SR = 48000; N = int(TL['duration'] * SR); mix = np.zeros((N, 2), np.float32)
def load(n):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(HERE, 'sfx', n + '.mp3'), '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).reshape(-1, 2).copy(); return x / (np.abs(x).max() + 1e-9)
def place(n, t, g, dur=None, fi=0.02, fo=0.3, pan=0.0):
    x = load(n); x = x[:int(dur * SR)] if dur else x; m = len(x); a, b = int(fi * SR), int(fo * SR)
    if a: x[:a] *= np.linspace(0, 1, a)[:, None]
    if b and b < m: x[-b:] *= np.linspace(1, 0, b)[:, None]
    x[:, 0] *= 1 - max(0, pan); x[:, 1] *= 1 + min(0, pan)
    i0 = int(t * SR); k = min(m, N - i0)
    if k > 0: mix[i0:i0 + k] += x[:k] * g
sea = load('sea'); sea = np.tile(sea, (N // len(sea) + 1, 1))[:N]
env = np.interp(np.arange(N) / SR, [0, 0.3, TL['card'], TL['duration']], [0, 1, 1, 0.6])[:, None]; mix += sea * env * 0.35
place('rowing', 0.0, 0.5, dur=TL['flip0'] + 0.1, fo=0.15)
place('capsize', TL['wave0'] - 0.05, 0.9)
place('flail', TL['splash'] + 0.05, 0.55, dur=TL['headUnder'] - TL['splash'] + 0.3, pan=-0.3)
place('sink', TL['headUnder'] - 0.1, 0.5, pan=-0.3, fi=0.3, fo=1.0)
place('swim', TL['swim0'], 0.45, fo=0.4, pan=0.2); place('swim', TL['swim0'] + 2.6, 0.45, dur=TL['tug'] - TL['swim0'] - 2.6, fo=0.2, pan=0.2)
place('dread', TL['fin0'] - 0.3, 0.6, fi=0.8, fo=0.6)
place('tug', TL['tug'] - 0.05, 0.9)
place('engine', TL['boat0'] - 0.6, 0.9, fi=0.3, fo=0.5)
place('beach', TL['shore'] - 0.35, 0.7)
place('swell', TL['card'] - 0.2, 0.75, fi=0.4, fo=1.2)
mix = mix / (np.abs(mix).max() + 1e-9) * 0.89
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_s16le', sys.argv[1]], input=mix.astype(np.float32).tobytes(), check=True); print('mix ok')
