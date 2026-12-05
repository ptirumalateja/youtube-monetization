# SFX-only mix for Brain vs AI (no music: Teja adds trending audio in-app). Output: output/sfx.wav (48 kHz stereo)
import numpy as np, subprocess, os
SR = 48000; DUR = 36.0; LIB = os.path.join(os.path.dirname(__file__), '../sfxlib/')
N = int(SR * DUR); L = np.zeros(N); R = np.zeros(N); rng = np.random.default_rng(1)
def load(name, start=0., dur=None):
    a = ['ffmpeg', '-v', 'error', '-ss', str(start)] + (['-t', str(dur)] if dur else []) + ['-i', LIB + name, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-']
    x = np.frombuffer(subprocess.run(a, capture_output=True, check=True).stdout, np.float32).astype(float)
    i = np.argmax(np.abs(x) > .02 * np.abs(x).max()); x = x[i:]; return x / (np.abs(x).max() + 1e-9)
def fade(x, fi=.005, fo=.05):
    n = len(x); a = np.ones(n); i = min(n, int(fi * SR)); o = min(n, int(fo * SR)); a[:i] = np.linspace(0, 1, i); a[n - o:] *= np.linspace(1, 0, o); return x * a
def put(x, t, db, pan=0.):
    x = fade(x) * 10 ** (db / 20); i = int(t * SR); n = min(len(x), N - i)
    if n <= 0: return
    L[i:i + n] += x[:n] * np.sqrt((1 - pan) / 2) * 1.414; R[i:i + n] += x[:n] * np.sqrt((1 + pan) / 2) * 1.414
def lp(x, k):  # one-pole low-pass, k in (0,1)
    y = np.zeros_like(x); s = 0.
    for j in range(len(x)): s += k * (x[j] - s); y[j] = s
    return y
def lpf(x, cut):  # FFT brick-ish low-pass
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); X[f > cut] *= np.exp(-(f[f > cut] - cut) / (cut * .3)); return np.fft.irfft(X, len(x))
def hpf(x, cut):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); X[f < cut] *= (f[f < cut] / cut) ** 2; return np.fft.irfft(X, len(x))
def env(n, a, d): t = np.arange(n) / SR; return (1 - np.exp(-t / a)) * np.exp(-t / d)
def noise(d): return rng.standard_normal(int(d * SR))
def click(d=.012): x = hpf(noise(d), 2500) * env(int(d * SR), .0005, .003); return x / np.abs(x).max()
def thump(d=.5, f0=140, f1=55):  # pitch-drop body (non-musical, very short)
    t = np.arange(int(d * SR)) / SR; ph = 2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t / .04)) / SR
    x = np.sin(ph) * env(len(t), .002, .12) + .3 * lpf(noise(d), 900) * env(len(t), .001, .05); return x / np.abs(x).max()
def hiss(d, cut=6000): x = hpf(lpf(noise(d), cut), 400); return x / np.abs(x).max()
def crackle(d, rate=60):
    x = np.zeros(int(d * SR)); c = click(.006)
    for _ in range(int(d * rate)): i = rng.integers(0, len(x) - len(c)); x[i:i + len(c)] += c * rng.uniform(.2, 1)
    return x / np.abs(x).max()
def whoosh(d=.5): # filtered noise swell
    n = int(d * SR); t = np.linspace(0, 1, n); x = lpf(noise(d), 2500) * np.sin(np.pi * t) ** 2; return x / np.abs(x).max()

# 0-2.6 hook: the electric seam (visual cause: lightning between chip and brain)
put(load('849772__mikiko850__electric-sparks.wav', 0, 2.6), 0.0, -16)
put(crackle(2.5, 30), 0.0, -26)
# 2.6 into the server hall
put(load('649445__audiopapkin__cinematic-woosh-sfx-015.wav'), 2.45, -12)
put(lpf(noise(.9), 700) / 3, 2.6, -14); put(crackle(.85, 40), 2.6, -30)
# 3.45 power plant: low boom + steam hiss
put(lpf(load('814046__qubodup__explosion-from-another-dimension.wav', 0, 2.5), 1800), 3.42, -9)
put(hiss(1.3, 5000), 3.45, -24)
# burger: current pulses, bulb on
put(load('276871__lucabia__sword-in-air.wav', 0, .6), 4.6, -18)
put(load('849772__mikiko850__electric-sparks.wav', 3.0, .45), 4.95, -14, -.4)
put(click(.02), 5.37, -8, .4); put(thump(.35, 120, 60), 5.37, -14, .4)
put(load('238375__stewdio2003__cp_subby_whoosh.aiff'), 6.15, -12)
# galaxy -> neuron
put(load('850262__cvltiv8r__orbiting-plasma-burst-and-trail-fx.wav', 0, 2.2), 7.45, -14)
put(load('735062__gammagool__fast-warp-in.wav'), 8.7, -12)
# packed into 1.3 kg
put(load('814047__qubodup__fantasy-implosion.wav', 0, 1.4), 10.2, -12)
put(thump(.6, 150, 50), 11.6, -6); put(click(.03), 11.6, -12)
for k in range(13): put(click(.008), 11.65 + k * .042, -22)
# zoom into one tiny piece
put(load('649445__audiopapkin__cinematic-woosh-sfx-015.wav'), 13.7, -14)
put(hiss(1.6, 3000) * np.linspace(0, 1, int(1.6 * SR)), 14.0, -26)
# cube of wires + hard-drive tower
put(load('752034__bachsambora__sci-fi-gateway.wav'), 15.8, -16)
put(crackle(1.0, 80), 15.85, -26)
for k in range(28): put(click(.01), 16.97 + .75 * (1 - (1 - k / 28) ** 1.6), -20 + k * .2)
put(thump(.7, 160, 45), 17.75, -8)
# the brain's wires around the Earth
put(load('115555__vartioh__synth_jet.wav', 0, 1.0), 18.65, -16)
wh = load('175183__tomlija__5-everyday-whooshes.wav')
for k, t0 in enumerate([19.55, 20.05, 20.55, 21.05]): put(whoosh(.45), t0, -16 + k, [-.5, .5, -.3, .3][k]); put(click(.02), t0 + .4, -16)
put(thump(.6, 140, 50), 21.15, -9)
# 1 neuron = 1,000 AI neurons: ticks speed up as the grid fills
put(whoosh(.5), 22.4, -18)
ts = 23.2 + 1.6 * np.sqrt(np.linspace(0, 1, 60))
for t0 in ts: put(click(.006), t0, -24, rng.uniform(-.3, .3))
# learning: synapse spark, brain lights up
put(whoosh(.45), 25.5, -18)
put(load('849772__mikiko850__electric-sparks.wav', 1.0, .5), 26.45, -12)
put(load('768664__berkup__portal-gate-opening.wav', 0, 1.6), 26.8, -18)
# AI can't: freeze crackle + padlock clunk
put(crackle(.5, 220) * np.linspace(1, .2, int(.5 * SR)), 27.83, -12)
put(hiss(.4, 9000), 27.83, -22)
put(click(.03), 28.27, -6); put(thump(.5, 110, 50), 28.27, -8)
# rewiring
put(load('238375__stewdio2003__cp_subby_whoosh.aiff'), 29.3, -14)
put(crackle(1.8, 50), 29.45, -28)
# finale
put(whoosh(.6), 31.0, -16)
put(lpf(load('814046__qubodup__explosion-from-another-dimension.wav', 0, 3.0), 1200), 32.98, -8)
w = load('22331__sleepcircle__wind.ogg', 2, 4.0); put(w * np.linspace(0, 1, len(w)) ** .5, 32.2, -26)

mx = np.stack([L, R], 1); mx = np.tanh(mx * 1.2) / np.tanh(1.2)
mx *= .89 / np.abs(mx).max()
os.makedirs('output', exist_ok=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f64le', '-ar', str(SR), '-ac', '2', '-i', '-', 'output/sfx_raw.wav'], input=mx.astype(np.float64).tobytes(), check=True)
print('ok')
