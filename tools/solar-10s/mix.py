"""SFX-only sound for the two 10 s solar clips (no music: Teja adds trending audio in-app). Samples from tools/sfxlib.
    python3 mix.py A   ->  output/A/sound.wav      python3 mix.py B  ->  output/B/sound.wav
Events are placed by each sample's loudest moment so hits land on the picture beat."""
import subprocess, numpy as np, os, sys
CLIP = sys.argv[1] if len(sys.argv) > 1 else 'B'
HERE = os.path.dirname(os.path.abspath(__file__)); LIB = os.path.join(HERE, '..', 'sfxlib')
SR, DUR = 48000, (11.0 if CLIP == 'O' else 10.0)
def load(name):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(LIB, name), '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).copy()
def peak_time(a):
    env = np.convolve(np.abs(a).mean(1), np.ones(2400) / 2400, 'same'); return env.argmax() / SR
mix = np.zeros((int(SR * DUR), 2), np.float32)
def place(name, at, gain, seg=None, pre=None, post=None, fade=0.25):
    a = load(name)
    if seg: a = a[int(seg[0] * SR):int(seg[1] * SR)]
    pk = peak_time(a)
    s0 = 0 if pre is None else max(0, int((pk - pre) * SR)); s1 = len(a) if post is None else min(len(a), int((pk + post) * SR))
    a = a[s0:s1].copy(); pk -= s0 / SR
    n = len(a); f = min(n // 3, int(fade * SR)); a[:min(n, 240)] *= np.linspace(0, 1, min(n, 240))[:, None]
    if f > 0: a[-f:] *= np.linspace(1, 0, f)[:, None]
    start = int((at - pk) * SR)
    if start < 0: a = a[-start:]; start = 0
    end = min(len(mix), start + len(a)); mix[start:end] += a[:end - start] * gain
# bed: soft space wind (texture only, no tones)
w = load('22331__sleepcircle__wind.ogg')[int(SR * 3):int(SR * (3 + DUR))]; w = np.pad(w, ((0, max(0, len(mix) - len(w))), (0, 0)))[:len(mix)]
mix += w * 0.25
place('722633__chakong__cinematic-braaam.wav', 0.25, 0.7, pre=0.25, post=3.0, fade=1.6)          # hit on frame 0
if CLIP == 'B':   # one long push-in: rising air, a whoosh as Saturn and Jupiter pass, a deep swell as Earth fills the frame
    place('238375__stewdio2003__cp_subby_whoosh.aiff', 4.2, 0.55, pre=1.6, post=1.4, fade=0.8)
    place('649445__audiopapkin__cinematic-woosh-sfx-015.wav', 7.4, 0.75, pre=1.8, post=1.2, fade=0.8)
    place('768664__berkup__portal-gate-opening.wav', 9.3, 0.45, pre=1.4, post=0.7, fade=0.5)
else:             # slow drift over the dust: low swells and a soft plasma rush from the Sun
    place('850262__cvltiv8r__orbiting-plasma-burst-and-trail-fx.wav', 3.6, 0.5, pre=1.6, post=2.0, fade=1.2)
    place('238375__stewdio2003__cp_subby_whoosh.aiff', 6.8, 0.5, pre=1.6, post=1.6, fade=1.0)
    place('768664__berkup__portal-gate-opening.wav', 9.2, 0.4, pre=1.5, post=0.8, fade=0.6)
pk = np.abs(mix).max(); mix = np.tanh(mix / max(pk, 1e-6) * 1.6) / np.tanh(1.6) * 0.89
mix[-int(0.2 * SR):] *= np.linspace(1, 0, int(0.2 * SR))[:, None]
os.makedirs(os.path.join(HERE, 'output', CLIP), exist_ok=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_s16le', os.path.join(HERE, 'output', CLIP, 'sound.wav')],
               input=mix.astype(np.float32).tobytes(), check=True)
print(CLIP, 'sound.wav', len(mix) / SR, 's')
