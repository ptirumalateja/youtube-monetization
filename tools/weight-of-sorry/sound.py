"""Sound for The Weight of Sorry. SFX only, no music bed (Teja adds trending audio in-app).
  python3 sound.py EVENTS_JSON OUT.wav
Foley: ElevenLabs clips in sfx/*.mp3 (from tools/sorry-five-letters). Synthesised here:
  metal  - inharmonic bronze ring under the big impacts
  rumble - low filtered noise that swells while the word grows into a wall
  piano  - one soft piano note at the final line (a single sting, not a melody)
Bed: low air/wind tension 1.0-6.4 s, then almost nothing while he reaches out."""
import json, subprocess, sys, os, wave
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); SR = 48000
ev = json.load(open(sys.argv[1])); DUR = ev['dur']; N = int(DUR * SR)
mix = np.zeros((N, 2)); cache = {}; rng = np.random.default_rng(7)

def load(name, rate=1.0):
    k = (name, rate)
    if k not in cache:
        af = [] if rate == 1 else ['-af', f'asetrate={int(SR*rate)},aresample={SR}']
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(HERE, 'sfx', name + '.mp3'), *af, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
        s = np.frombuffer(raw, np.float32).astype(np.float64); s /= np.abs(s).max() + 1e-9; cache[k] = s
    return cache[k]

def lowpass(x, fc):
    a = np.exp(-2 * np.pi * fc / SR); y = np.zeros_like(x); acc = 0.0
    for i in range(len(x)): acc = (1 - a) * x[i] + a * acc; y[i] = acc
    return y

def metal(rate=1.0):
    t = np.arange(int(2.6 * SR)) / SR; s = np.zeros_like(t)
    for f, a, d in [(97, 1, 1.6), (151, .7, 1.3), (263, .5, 1.0), (418, .35, .8), (611, .25, .6), (887, .15, .45), (1290, .08, .3)]:
        s += a * np.sin(2 * np.pi * f * rate * t + rng.uniform(0, 6)) * np.exp(-t / d) * (1 + 0.15 * np.sin(2 * np.pi * 3.1 * t))
    return s * np.minimum(1, t / 0.004) / np.abs(s).max()

def rumble(dur):
    n = int((dur + 0.6) * SR); t = np.arange(n) / SR
    x = lowpass(lowpass(rng.standard_normal(n), 90), 140)
    env = np.minimum(1, t / dur) ** 1.6 * np.where(t > dur, np.exp(-(t - dur) * 8), 1)
    s = x * env; return s / (np.abs(s).max() + 1e-9)

def piano(f=329.63):  # E4, soft felt-ish
    t = np.arange(int(2.2 * SR)) / SR; s = np.zeros_like(t); B = 0.0004
    for n in range(1, 9):
        fn = n * f * np.sqrt(1 + B * n * n); a = (0.9 ** n) / n ** 0.7
        s += a * np.sin(2 * np.pi * fn * t) * (0.6 * np.exp(-t / (1.4 / n ** 0.6)) + 0.4 * np.exp(-t / 0.25))
    ham = lowpass(rng.standard_normal(len(t)), 1800) * np.exp(-t / 0.012) * 0.15
    s = (s + ham) * np.minimum(1, t / 0.006) * np.where(t > 1.7, np.exp(-(t - 1.7) * 6), 1)
    return s / np.abs(s).max()

def place(s, t, g, pan=0.0):
    i = int(round(t * SR))
    if i < 0: s = s[-i:]; i = 0
    s = s[:max(0, N - i)]
    l, r = np.sqrt((1 - pan) / 2), np.sqrt((1 + pan) / 2)
    mix[i:i + len(s), 0] += s * g * l; mix[i:i + len(s), 1] += s * g * r

onset = lambda s: int(np.argmax(np.abs(s) > 0.2))
for e in ev['events']:
    name, rate = e['s'], e.get('rate', 1.0)
    if name == 'metal': s = metal(rate)
    elif name == 'rumble': s = rumble(e['dur'])
    elif name == 'piano': s = piano()
    else: s = load(name, rate)
    t = e['t'] - (onset(s) / SR if name in ('slam', 'thud', 'crack', 'brick1', 'brick2', 'sub', 'step') else 0)
    place(s, t, e['g'], e.get('pan', 0.0))

# low tension bed (air, no pitch), ducked before each big hit, gone at the reach
tt = np.arange(N) / SR; w = load('wind'); bed = lowpass(np.resize(w, N), 500)
bed /= np.abs(bed).max() + 1e-9
gain = np.interp(tt, [0, 0.5, 1.1, 4.4, 5.3, 6.3, 6.75, DUR], [0, 0.06, 0.26, 0.3, 0.32, 0.26, 0.02, 0.0])
for e in ev['events']:
    if e['s'] == 'sub' and e['t'] > 1: gain *= 1 - 0.85 * np.interp(tt, [e['t'] - 0.25, e['t'] - 0.15, e['t'] + 0.02, e['t'] + 0.3], [0, 1, 1, 0], left=0, right=0)
mix[:, 0] += bed * gain; mix[:, 1] += np.roll(bed, 2400) * gain
mix *= np.interp(tt, [0, 0.005, DUR - 0.35, DUR], [0, 1, 1, 0])[:, None]
mix *= 0.89 / (np.abs(mix).max() + 1e-9)
with wave.open(sys.argv[2], 'wb') as f:
    f.setnchannels(2); f.setsampwidth(2); f.setframerate(SR); f.writeframes((mix * 32767).astype('<i2').tobytes())
print('ok', sys.argv[2])
