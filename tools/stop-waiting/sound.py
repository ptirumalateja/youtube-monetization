"""Sound for Don't Wait Too Long. SFX only, no music (Teja adds trending audio in-app).
  python3 sound.py EVENTS_JSON OUT.wav
Clips in sfx/ (ElevenLabs foley from tools/sorry-five-letters). Synthesised: lamp (click + short buzz), crickets.
Bed: evening wind that thins out as night falls; crickets take over from 4 s."""
import json, subprocess, sys, os, wave
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); SR = 48000
ev = json.load(open(sys.argv[1])); DUR = ev['dur']; N = int(DUR * SR); tt = np.arange(N) / SR
mix = np.zeros((N, 2)); rng = np.random.default_rng(3); cache = {}
def load(name, rate=1.0):
    k = (name, rate)
    if k not in cache:
        af = [] if rate == 1 else ['-af', f'asetrate={int(SR*rate)},aresample={SR}']
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(HERE, 'sfx', name + '.mp3'), *af, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
        s = np.frombuffer(raw, np.float32).astype(np.float64); s /= np.abs(s).max() + 1e-9; cache[k] = s
    return cache[k]
def lp(x, fc):
    a = np.exp(-2 * np.pi * fc / SR); y = np.empty_like(x); acc = 0.0
    for i in range(len(x)): acc = (1 - a) * x[i] + a * acc; y[i] = acc
    return y
def lamp():
    t = np.arange(int(0.45 * SR)) / SR
    click = rng.standard_normal(len(t)) * np.exp(-t / 0.004)
    buzz = (np.sign(np.sin(2 * np.pi * 100 * t)) * 0.3 + np.sin(2 * np.pi * 200 * t)) * np.exp(-t / 0.12) * np.minimum(1, t / 0.01) * 0.25
    s = click + buzz; return s / np.abs(s).max()
def crickets():
    s = np.zeros(N); carrier = np.sin(2 * np.pi * 4300 * tt) + 0.4 * np.sin(2 * np.pi * 4650 * tt)
    for rate, ph, g in [(2.6, 0.0, 1.0), (3.1, 0.4, 0.6), (2.2, 0.8, 0.45)]:
        burst = (np.sin(2 * np.pi * rate * tt + ph) > 0.55).astype(float)
        trill = 0.5 + 0.5 * np.sin(2 * np.pi * 38 * tt)
        s += g * carrier * burst * trill
    s = lp(s, 6000); return s / np.abs(s).max()
def place(s, t, g, pan=0.0):
    i = int(round(t * SR)); s = s[:max(0, N - i)]
    mix[i:i + len(s), 0] += s * g * np.sqrt((1 - pan) / 2); mix[i:i + len(s), 1] += s * g * np.sqrt((1 + pan) / 2)
onset = lambda s: int(np.argmax(np.abs(s) > 0.2))
for e in ev['events']:
    n, r = e['s'], e.get('rate', 1.0)
    if n == 'lamp': place(lamp(), e['t'], e['g'], 0.2); continue
    if n == 'crickets':
        c = crickets() * np.interp(tt, [0, 4.0, 5.5, 8.2, DUR], [0, 0, 0.09, 0.09, 0.05]); mix[:, 0] += c; mix[:, 1] += np.roll(c, 1500); continue
    s = load(n, r); place(s, e['t'] - (onset(s) / SR if n in ('step',) else 0), e['g'], e.get('pan', 0.0))
w = lp(np.resize(load('wind'), N), 900); w /= np.abs(w).max()
g = np.interp(tt, [0, 0.4, 3.5, 5.5, DUR], [0.1, 0.22, 0.2, 0.08, 0.06])
mix[:, 0] += w * g; mix[:, 1] += np.roll(w, 3000) * g
mix *= np.interp(tt, [0, 0.01, DUR - 0.4, DUR], [0, 1, 1, 0])[:, None]
mix *= 0.89 / (np.abs(mix).max() + 1e-9)
with wave.open(sys.argv[2], 'wb') as f:
    f.setnchannels(2); f.setsampwidth(2); f.setframerate(SR); f.writeframes((mix * 32767).astype('<i2').tobytes())
print('ok')
