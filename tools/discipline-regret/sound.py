"""SFX-only mix for the Discipline vs Regret remake (no music, no tonal sweeps).
python3 sound.py out.wav  ->  48 kHz stereo, peak-normalised.
Whooshes: CC0 Freesound files from ../sfxlib (lucabia 276871, stewdio2003 238375, AudioPapkin 649445).
Everything else is synthesised noise (steps, stabs, scrapes, thuds, drips)."""
import sys, subprocess, numpy as np
SR = 48000; DUR = 10.05; N = int(SR * DUR)
out = np.zeros((N, 2)); R = np.random.default_rng(5)
LIB = __file__.rsplit('/', 1)[0] + '/../sfxlib/'

def load(name, t0=0, t1=None):
    cmd = ['ffmpeg', '-v', 'error', '-ss', str(t0)] + (['-t', str(t1 - t0)] if t1 else []) + ['-i', LIB + name, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-']
    a = np.frombuffer(subprocess.run(cmd, capture_output=True).stdout, dtype=np.float32).reshape(-1, 2).astype(float)
    return a / (np.abs(a).max() + 1e-9)

def add(sig, t, g=1.0, pan=0.0):
    if sig.ndim == 1: sig = np.stack([sig, sig], 1)
    sig = sig * g * np.array([1 - max(0, pan), 1 + min(0, pan)])
    i = int(t * SR); j = min(N, i + len(sig))
    if j > i: out[i:j] += sig[:j - i]

def env(n, a, d):
    t = np.arange(n) / SR; return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / d)

def lp(x, fc):
    a = np.exp(-2 * np.pi * fc / SR); y = np.zeros_like(x); s = 0.0
    for i in range(len(x)): s = (1 - a) * x[i] + a * s; y[i] = s
    return y

def hp(x, fc): return x - lp(x, fc)

def bp(x, lo, hi): return lp(hp(x, lo), hi)

def noise(sec): return R.standard_normal(int(sec * SR))

def step(t, g=0.35, pan=-0.2):  # foot on metal spike: tick + tiny low knock
    n = int(0.08 * SR); s = hp(noise(0.08), 2500) * env(n, 0.0005, 0.008) + lp(noise(0.08), 300) * env(n, 0.001, 0.02) * 2.5
    add(s, t, g, pan)

def stab(t, g=0.55, pan=-0.2):  # spike pierces foot: sharp hit + short wet squish (noise only)
    n = int(0.25 * SR)
    hit = hp(noise(0.25), 1800) * env(n, 0.0005, 0.012)
    wet = bp(noise(0.25), 400, 1600) * env(n, 0.01, 0.06) * (1 + 0.6 * np.sin(np.arange(n) / SR * 2 * np.pi * 23))
    thud = lp(noise(0.25), 160) * env(n, 0.002, 0.05) * 4
    add(hit + wet * 0.8 + thud, t, g, pan)

def scrape(t0, t1, speed_fn, g=0.35, pan=0.0):  # sliding friction, loudness follows speed
    n = int((t1 - t0) * SR); x = bp(noise(t1 - t0), 900, 5000) + 0.5 * bp(noise(t1 - t0), 200, 900)
    tt = t0 + np.arange(n) / SR; a = np.array([speed_fn(v) for v in tt])
    fade = np.minimum(1, np.minimum((tt - t0) / 0.05, (t1 - tt) / 0.06))
    add(x * a * fade, t0, g, pan)

def thump(t, g=0.8, fc=120, d=0.12, pan=0.0):
    n = int(0.6 * SR); add(lp(noise(0.6), fc) * env(n, 0.002, d) * 6, t, g, pan)

def drip(t, g=0.18, pan=0.25):  # non-tonal: noise tick + low thump (no pitched sweeps)
    n = int(0.06 * SR); add(bp(noise(0.06), 800, 3000) * env(n, 0.0005, 0.006) + lp(noise(0.06), 250) * env(n, 0.001, 0.015) * 2, t, g, pan)

sword = load('276871__lucabia__sword-in-air.wav')
subby = load('238375__stewdio2003__cp_subby_whoosh.aiff')
woosh = load('649445__audiopapkin__cinematic-woosh-sfx-015.wav')

def trim(a, sec): a = a[:int(sec * SR)].copy(); k = int(0.05 * SR); a[-k:] *= np.linspace(1, 0, k)[:, None]; return a

# --- Discipline (top, panned slightly left) ---
for t in (0.35, 1.00, 1.22, 2.22): step(t, 0.30, -0.15)
for t in (0.23, 0.70, 1.02, 1.90, 2.24, 4.07): stab(t, 0.50, -0.15)
add(bp(noise(0.4), 300, 2000) * env(int(0.4 * SR), 0.08, 0.12), 3.12, 0.12)          # crouch cloth rustle
add(trim(sword, 0.9), 4.18, 0.45, -0.1)                                                # jump
thump(5.13, 0.45, 140, 0.08, -0.1)                                                     # lands on slope
scrape(5.13, 5.60, lambda x: 0.5 + 0.5 * min(1, (x - 5.13) / 0.25), 0.30, -0.05)
add(trim(woosh, 1.3), 5.52, 0.40, 0.3)                                                 # launched off the end
# --- Regret (bottom) ---
add(bp(noise(0.3), 300, 1500) * env(int(0.3 * SR), 0.05, 0.08), 4.92, 0.10)            # shuffle to the edge
scrape(5.42, 6.56, lambda x: min(1, 0.25 + (x - 5.42) / 0.5), 0.32, 0.05)
add(trim(subby, 1.0), 6.45, 0.40, 0.1)                                                 # off the lip
# impale 7.33: thud + crunch + wet
stab(7.33, 1.0, 0.1); thump(7.33, 1.0, 110, 0.18, 0.1)
add(bp(noise(0.5), 500, 2500) * env(int(0.5 * SR), 0.01, 0.12) * (1 + 0.8 * np.sin(np.arange(int(0.5 * SR)) / SR * 2 * np.pi * 17)), 7.36, 0.45, 0.1)
for k, t in enumerate(np.sort(R.uniform(7.9, 9.8, 9))): drip(t, 0.16 + 0.04 * (k % 2), 0.2)
thump(9.45, 0.35, 90, 0.25, 0.1)                                                       # final slump
out /= np.abs(out).max() / 0.89
import wave
w = wave.open(sys.argv[1], 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
w.writeframes((np.clip(out, -1, 1) * 32767).astype('<i2').tobytes()); w.close()
