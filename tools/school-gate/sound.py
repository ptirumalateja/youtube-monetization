"""SFX-only sound for the School Gate wishes reel (no music). numpy + ffmpeg.
Times mirror scene.html. Usage: python3 sound.py out.wav"""
import sys, wave, subprocess, os
import numpy as np

SR = 44100
DUR = 18.0
# old 24 s story time -> new 22 s timeline (inverse of WARP in scene.html)
WARP = [(-2,0),(0,1.9),(2.6,4.4),(3.0,5.0),(5.2,7.4),(5.6,8.0),(7.4,10.4),(7.8,11.0),(9.4,13.2),(9.8,13.8),(12.0,16.6),(12.7,17.3),(13.0,18.35),(18,23.35)]
def nt(T):
    for (a,A),(b,B) in zip(WARP,WARP[1:]):
        if T<=B: return a+(b-a)*(T-A)/(B-A)
    return 18.0
N = int(DUR * SR)
L = np.zeros(N); R = np.zeros(N)
rng = np.random.default_rng(11)
LIB = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'sfxlib')


def load(name, ss=0.0, d=None):
    cmd = ['ffmpeg', '-v', 'error', '-ss', str(ss)] + (['-t', str(d)] if d else []) + \
          ['-i', os.path.join(LIB, name), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-']
    y = np.frombuffer(subprocess.run(cmd, capture_output=True, check=True).stdout, np.float32).astype(float)
    return y / (np.abs(y).max() + 1e-9)


def tt(d): return np.arange(int(d * SR)) / SR


def place(sig, t, gain=1.0, pan=0.0):
    i = int(t * SR)
    if i >= N: return
    n = min(len(sig), N - i)
    if np.ndim(pan) == 0:
        pl, pr = np.sqrt(0.5 * (1 - pan)), np.sqrt(0.5 * (1 + pan))
    else:
        p = np.asarray(pan)[:n]; pl, pr = np.sqrt(0.5 * (1 - p)), np.sqrt(0.5 * (1 + p))
    L[i:i + n] += sig[:n] * gain * pl
    R[i:i + n] += sig[:n] * gain * pr


def bandnoise(n, lo, hi):
    X = np.fft.rfft(rng.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR)
    X[(f < lo) | (f > hi)] = 0
    y = np.fft.irfft(X, n); return y / (np.abs(y).max() + 1e-9)


def env(n, a, r):
    e = np.ones(n); ai = int(a * SR); ri = int(r * SR)
    if ai: e[:ai] = np.linspace(0, 1, ai)
    if ri: e[-ri:] *= np.linspace(1, 0, ri)
    return e


# 1) morning street bed: low traffic rumble + air, gentle
bed = bandnoise(N, 40, 400) * 0.5 + bandnoise(N, 800, 3000) * 0.12
bed *= 0.10 * (0.85 + 0.15 * np.sin(2 * np.pi * 0.13 * tt(DUR)))
place(bed, 0, 1.0)

# 2) jet pass overhead, left -> right, 0.0-4.8 s (audible by 0.1 s)
jet = load('115555__vartioh__synth_jet.wav', 1.2, 3.2)
jn = len(jet); jet *= env(jn, 0.05, 0.8)
place(jet, 0.0, 0.42, pan=np.linspace(-0.8, 0.8, jn))
# car drives in from the left and brakes at the gate (0 - 1.15 s)
d = 1.5; n = int(d * SR); x = tt(d)
eng = bandnoise(n, 50, 500) * (1 - 0.5 * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * (34 - 14 * np.minimum(x, 1.15) / 1.15) * x))))
eng *= np.interp(x, [0, 0.05, 0.5, 0.7, 1.5], [0.6, 1, 0.7, 0.3, 0.2])
place(eng, 0.0, 0.42, pan=np.interp(x, [0, 0.6, 1.5], [-0.4, 0.1, 0.1]))
tyre = bandnoise(int(0.4 * SR), 1500, 5000) * env(int(0.4 * SR), 0.12, 0.2)
place(tyre, 0.35, 0.10, 0.1)

# 3) car idle (shot 1-2) and auto putt-putt (shot 2-3)
def idle(d, rate, lo, hi, depth):
    n = int(d * SR); x = bandnoise(n, lo, hi)
    m = 1 - depth + depth * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * rate * tt(d))))
    return x * m * env(n, 0.6, 0.8)
place(idle(3.5, 28, 40, 160, 0.3), 0.5, 0.22, 0.2)
place(idle(5.0, 11, 60, 700, 0.75), nt(4.6), 0.20, -0.1)

# 4) pan whooshes between shots (soft, from library) and a long pull-back air swell
wh = load('175183__tomlija__5-everyday-whooshes.wav', 2.5, 2.8)
for k, tp in enumerate([4.35, 7.35, 10.35, 13.15]):
    seg = wh[:int(1.2 * SR)] * env(int(1.2 * SR), 0.05, 0.5)
    place(seg, nt(tp), 0.30, pan=0.4 if k % 2 else -0.4)
pull = load('649445__audiopapkin__cinematic-woosh-sfx-015.wav')
place(pull * env(len(pull), 0.3, 1.5), nt(16.45), 0.32)

# 5) gaze line: tiny paper tick; gold reveal: soft non-tonal shimmer swell
def tick():
    n = int(0.05 * SR); return bandnoise(n, 2500, 7000) * np.exp(-tt(0.05) * 90)
def shimmer():
    d = 0.9; n = int(d * SR); x = bandnoise(n, 5000, 12000)
    e = np.minimum(1, tt(d) / 0.25) * np.exp(-np.maximum(0, tt(d) - 0.25) * 4)
    return x * e
for tg in [0.25, nt(5.15), nt(8.15), nt(11.15), nt(13.95)]:
    place(tick(), tg, 0.28)
for ts in [5.3, 8.3, 11.3, 14.1]:
    place(shimmer(), nt(ts), 0.16)

# 6) bicycle bell (two quick rings) when the cyclist shot lands
def bell(f0, d, partials=((1, 1), (2.76, .5), (5.4, .25), (8.9, .12))):
    t = tt(d); y = np.zeros(len(t))
    for r, a in partials:
        y += a * np.sin(2 * np.pi * f0 * r * t) * np.exp(-t * (6 + 3 * r))
    return y / np.abs(y).max()
for k in range(2):
    place(bell(2300, 0.6), nt(8.25) + k * 0.13, 0.12, -0.3)

# 7) kettle steam hiss at the tea stall
st = bandnoise(int(3.0 * SR), 3000, 9000) * env(int(3.0 * SR), 0.6, 0.8)
place(st * (0.7 + 0.3 * np.sin(2 * np.pi * 0.9 * tt(3.0))), nt(13.75), 0.07, -0.3)

# 8) school bell rings when everything turns gold (metal hand bell, inharmonic, swinging)
sb = np.zeros(int(3.2 * SR))
for k in range(9):
    b = bell(1180, 1.6, ((1, 1), (2.32, .7), (3.9, .45), (5.6, .25), (7.4, .12)))
    i = int(k * 0.155 * SR); a = 0.9 ** k
    n = min(len(b), len(sb) - i); sb[i:i + n] += b[:n] * a
place(sb / np.abs(sb).max(), nt(18.35), 0.30, 0.5)
# gate creak open
cr = bandnoise(int(1.2 * SR), 300, 1600) * (0.5 + 0.5 * np.sin(2 * np.pi * 23 * tt(1.2)) ** 8)
place(cr * env(len(cr), 0.2, 0.5), nt(18.6), 0.10, 0.6)

# end card punch: soft low thump when "IF ONLY." lands (15.0 s)
th = np.sin(2 * np.pi * 55 * tt(0.5)) * np.exp(-tt(0.5) * 9) + bandnoise(int(0.5 * SR), 40, 300) * np.exp(-tt(0.5) * 14) * 0.5
place(th, 15.0, 0.55)

# master: fade out tail, peak normalise
out = np.stack([L, R], 1)
fo = int(1.2 * SR); out[-fo:] *= np.linspace(1, 0, fo)[:, None]
out *= 0.89 / np.abs(out).max()
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((out * 32767).astype('<i2').tobytes())
print('ok')
