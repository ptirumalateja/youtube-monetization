"""Sound for Will this pattern ever close? (all synthesized here): a soft glass bell at every bounce, its note from a pentatonic scale
chosen by where on the ring it lands, quieter as the bounces crowd together; a slow two-note drone underneath that opens up as the
web fills in.   python3 mix.py OUT.wav"""
import math, subprocess, sys
import numpy as np
SR, DUR = 48000, 31.2
T0, RATE0, K = 0.25, 0.9, 0.097
GOLD = math.pi * (3 - math.sqrt(5))
N = int(DUR * SR); mix = np.zeros((N, 2), np.float32); rng = np.random.default_rng(7)
def bounce_time(k): return T0 + math.log(1 + k * K / RATE0) / K
def bell(f, dur=1.6):
    t = np.arange(int(dur * SR)) / SR
    x = (np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 6) + 0.18 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t * 12))
    return (x * np.exp(-t * 3.2) * np.minimum(1, t * 400)).astype(np.float32)
SCALE = [0, 2, 4, 7, 9]   # major pentatonic
def note(k):
    a = (k * GOLD) % (2 * math.pi); step = int(a / (2 * math.pi) * 10); return 392 * 2 ** ((SCALE[step % 5] + 12 * (step // 5)) / 12)
k = 0
while True:
    t = bounce_time(k)
    if t > DUR - 0.05: break
    rate = RATE0 * math.exp(K * (t - T0)); g = 0.32 / max(1, rate / 1.5) ** 0.75
    x = bell(note(k)) * g; pan = math.sin(k * GOLD) * 0.6; i0 = int(t * SR); m = min(len(x), N - i0)
    mix[i0:i0 + m, 0] += x[:m] * (1 - max(0, pan)); mix[i0:i0 + m, 1] += x[:m] * (1 + min(0, pan)); k += 1
# the start: one bell for the bounce the video opens on
t = np.arange(N) / SR
pad = (np.sin(2 * np.pi * 98 * t) * 0.5 + np.sin(2 * np.pi * 146.8 * t) * 0.35 + np.sin(2 * np.pi * 196 * t + np.sin(t * 0.3)) * 0.2 * np.clip(t / DUR * 1.5, 0, 1))
pad *= (0.5 + 0.5 * np.sin(2 * np.pi * t / 7.0) ** 2) * np.clip(t / 1.5, 0, 1) * np.clip((DUR - t) / 0.4, 0, 1) * 0.11
mix += np.stack([pad, pad * 0.97], 1).astype(np.float32)
# a little room: two short echoes
for d, g in ((0.11, 0.25), (0.23, 0.12)): s = int(d * SR); mix[s:] += mix[:-s] * g
mix = mix / (np.abs(mix).max() + 1e-9) * 0.89
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_s16le', sys.argv[1]], input=mix.astype(np.float32).tobytes(), check=True); print('mix ok', k, 'bells')
